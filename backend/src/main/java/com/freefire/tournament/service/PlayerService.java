package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.ActivePlayerRow;
import com.freefire.tournament.dto.AppDtos.MasterCleanupResponse;
import com.freefire.tournament.dto.AppDtos.MasterManagedPlayerRow;
import com.freefire.tournament.dto.AppDtos.MasterManagedPlayersOverview;
import com.freefire.tournament.dto.AppDtos.PagedResponse;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.entity.UserScreenshot;
import com.freefire.tournament.repository.PendingRegistrationRepository;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.UserRepository.MasterManagedPlayerView;
import com.freefire.tournament.repository.UserRepository.MasterPlayerStatsView;
import com.freefire.tournament.repository.UserRepository.UserPlayerSummaryView;
import com.freefire.tournament.repository.UserScreenshotRepository;
import com.freefire.tournament.repository.UserScreenshotRepository.ScreenshotSizeView;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class PlayerService {
    private static final long SCREENSHOT_CACHE_TTL_MS = 600_000L; // 10 minutes
    private static final int MAX_CACHED_SCREENSHOTS = 150;

    private record CachedScreenshot(String url, long expiresAtMs) {
    }

    private final UserRepository users;
    private final UserScreenshotRepository userScreenshots;
    private final PendingRegistrationRepository pendingRegistrations;
    private final Map<Long, CachedScreenshot> screenshotCache = new ConcurrentHashMap<>();

    public PlayerService(UserRepository users,
            UserScreenshotRepository userScreenshots,
            PendingRegistrationRepository pendingRegistrations) {
        this.users = users;
        this.userScreenshots = userScreenshots;
        this.pendingRegistrations = pendingRegistrations;
    }

    @Transactional(readOnly = true)
    public List<ActivePlayerRow> getActivePlayers(int page, int size, String search, User loggedInUser) {
        Instant oneWeekAgo = Instant.now().minusSeconds(7 * 24 * 60 * 60);
        Instant oneMonthAgo = Instant.now().minusSeconds(30 * 24 * 60 * 60);
        String normalizedSearch = search == null ? "" : search.trim();
        Long excludeId = loggedInUser != null ? loggedInUser.getId() : -1L;

        Page<UserPlayerSummaryView> playerPage = users.findPlayerSummaries(
                Role.USER,
                excludeId,
                normalizedSearch,
                PageRequest.of(page, size));

        return playerPage.stream()
                .map(u -> {
                    String status;
                    if (u.getLastActivityAt() != null && u.getLastActivityAt().isAfter(oneWeekAgo)) {
                        status = "ACTIVE";
                    } else if (u.getLastActivityAt() != null && u.getLastActivityAt().isAfter(oneMonthAgo)) {
                        status = "RECENT";
                    } else {
                        status = "INACTIVE";
                    }
                    return new ActivePlayerRow(u.getId(), u.getUsername(), u.getGameUid(),
                            "", u.getWinningPoints(),
                            status, u.getLastActivityAt());
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public String getPlayerScreenshot(Long userId) {
        if (userId == null) {
            return "";
        }
        long now = System.currentTimeMillis();
        CachedScreenshot hit = screenshotCache.get(userId);
        if (hit != null && hit.expiresAtMs() > now) {
            return hit.url();
        }
        String url = userScreenshots.findById(userId)
                .map(UserScreenshot::getScreenshotUrl)
                .orElse("");
        if (screenshotCache.size() >= MAX_CACHED_SCREENSHOTS) {
            screenshotCache.clear();
        }
        screenshotCache.put(userId, new CachedScreenshot(url, now + SCREENSHOT_CACHE_TTL_MS));
        return url;
    }

    public void evictScreenshot(Long userId) {
        if (userId != null) {
            screenshotCache.remove(userId);
        }
    }

    @Transactional(readOnly = true)
    public MasterManagedPlayersOverview masterPlayers(String filter, String search, int page, int size) {
        String cleanFilter = normalizeMasterPlayerFilter(filter);
        String cleanSearch = search == null ? "" : search.trim();
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);

        Instant now = Instant.now();
        Instant cutoff7d = now.minusSeconds(7L * 24 * 60 * 60);
        Instant cutoff15d = now.minusSeconds(15L * 24 * 60 * 60);
        Instant cutoff30d = now.minusSeconds(30L * 24 * 60 * 60);

        MasterPlayerStatsView stats = users.summarizeMasterPlayers(Role.USER, cutoff7d, cutoff15d, cutoff30d);
        long expiredPending = pendingRegistrations.countByOtpExpiresAtBefore(now);

        Page<MasterManagedPlayerView> playerPage = ("ALL".equals(cleanFilter) || "ACTIVE".equals(cleanFilter))
                ? users.findMasterPlayersNewestFirst(Role.USER, cleanFilter, cutoff7d, cleanSearch,
                        PageRequest.of(safePage, safeSize))
                : users.findMasterPlayersOldestFirst(Role.USER, cleanFilter, cutoff7d, cutoff15d, cutoff30d,
                        cleanSearch,
                        PageRequest.of(safePage, safeSize));

        List<Long> userIds = playerPage.getContent().stream().map(MasterManagedPlayerView::getId).toList();
        Map<Long, Long> sizeKbMap = new HashMap<>();
        if (!userIds.isEmpty()) {
            for (ScreenshotSizeView sv : userScreenshots.findScreenshotSizes(userIds)) {
                long chars = sv.getCharLength() == null ? 0L : sv.getCharLength();
                long approxKb = chars <= 0 ? 0L : Math.max(1L, Math.round((chars * 0.75d) / 1024.0d));
                sizeKbMap.put(sv.getUserId(), approxKb);
            }
        }

        List<MasterManagedPlayerRow> items = playerPage.getContent().stream().map(u -> {
            Instant effectiveLast = u.getLastActivityAt() != null
                    ? u.getLastActivityAt()
                    : (u.getLastLoginAt() != null ? u.getLastLoginAt() : u.getCreatedAt());
            long inactiveDays = effectiveLast == null ? 0L : Math.max(0L, ChronoUnit.DAYS.between(effectiveLast, now));
            String status;
            if (!u.isLoggedInOnce()) {
                status = "NEVER_LOGGED_IN";
            } else if (effectiveLast != null && !effectiveLast.isBefore(cutoff7d)) {
                status = "ACTIVE";
            } else if (effectiveLast != null && !effectiveLast.isBefore(cutoff30d)) {
                status = "INACTIVE_RECENT";
            } else {
                status = "INACTIVE";
            }
            Long kb = sizeKbMap.get(u.getId());
            return new MasterManagedPlayerRow(
                    u.getId(),
                    u.getUid(),
                    u.getUsername(),
                    u.getGameUid(),
                    u.getEmail(),
                    u.getWalletBalance(),
                    u.getWinningPoints(),
                    u.isEmailVerified(),
                    u.isLoggedInOnce(),
                    u.getCreatedAt(),
                    u.getLastLoginAt(),
                    u.getLastActivityAt(),
                    inactiveDays,
                    status,
                    kb != null,
                    kb == null ? 0L : kb);
        }).toList();

        return new MasterManagedPlayersOverview(
                stats == null ? 0L : stats.getTotalPlayers(),
                stats == null ? 0L : stats.getActive7dCount(),
                stats == null ? 0L : stats.getInactive7dCount(),
                stats == null ? 0L : stats.getInactive15dCount(),
                stats == null ? 0L : stats.getInactive30dCount(),
                stats == null ? 0L : stats.getNeverLoggedInCount(),
                expiredPending,
                new PagedResponse<>(items, playerPage.getNumber(), playerPage.getSize(),
                        playerPage.getTotalElements(), playerPage.getTotalPages()));
    }

    @Transactional
    public MasterCleanupResponse cleanupExpiredPendingRegistrations() {
        int removed = pendingRegistrations.deleteExpiredBefore(Instant.now());
        return new MasterCleanupResponse(
                "Removed " + removed + " expired unverified signup" + (removed == 1 ? "" : "s") + ".",
                removed);
    }

    private String normalizeMasterPlayerFilter(String raw) {
        if (raw == null)
            return "ALL";
        return switch (raw.trim().toUpperCase(Locale.ROOT)) {
            case "INACTIVE_7D", "INACTIVE_15D", "INACTIVE_30D", "NEVER_LOGGED_IN", "ACTIVE" ->
                raw.trim().toUpperCase(Locale.ROOT);
            default -> "ALL";
        };
    }
}
