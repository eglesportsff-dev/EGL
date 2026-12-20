package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.ActivePlayerRow;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.entity.UserScreenshot;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.UserRepository.UserPlayerSummaryView;
import com.freefire.tournament.repository.UserScreenshotRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class PlayerService {
    private static final long SCREENSHOT_CACHE_TTL_MS = 600_000L; // 10 minutes
    private static final int MAX_CACHED_SCREENSHOTS = 150;

    private record CachedScreenshot(String url, long expiresAtMs) {}

    private final UserRepository users;
    private final UserScreenshotRepository userScreenshots;
    private final Map<Long, CachedScreenshot> screenshotCache = new ConcurrentHashMap<>();

    public PlayerService(UserRepository users, UserScreenshotRepository userScreenshots) {
        this.users = users;
        this.userScreenshots = userScreenshots;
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
}
