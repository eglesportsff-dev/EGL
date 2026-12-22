package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.CollabDashboardResponse;
import com.freefire.tournament.dto.AppDtos.CollabInfluencerSummary;
import com.freefire.tournament.dto.AppDtos.CollabReferredPlayerRow;
import com.freefire.tournament.dto.AppDtos.CreateCollabRequest;
import com.freefire.tournament.dto.AppDtos.PagedResponse;
import com.freefire.tournament.dto.AuthDtos.MessageResponse;
import com.freefire.tournament.entity.CollabInfluencer;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.CollabInfluencerRepository;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.UserRepository.CollabCodeStatsView;
import com.freefire.tournament.security.UserPrincipalService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class CollabService {
    private final CollabInfluencerRepository collabInfluencers;
    private final UserRepository users;
    private final AuthService authService;
    private final UserPrincipalService userPrincipals;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    public CollabService(CollabInfluencerRepository collabInfluencers,
                         UserRepository users,
                         AuthService authService,
                         UserPrincipalService userPrincipals,
                         org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.collabInfluencers = collabInfluencers;
        this.users = users;
        this.authService = authService;
        this.userPrincipals = userPrincipals;
        this.jdbc = jdbc;
    }

    @Transactional
    public CollabInfluencerSummary createInfluencer(CreateCollabRequest request) {
        String cleanCode = normalizeCode(request.referralCode());
        if (!cleanCode.matches("^[A-Z0-9_-]{2,40}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Referral code must be 2–40 letters, numbers, '-' or '_' (no spaces).");
        }
        if (collabInfluencers.existsByReferralCodeIgnoreCase(cleanCode)) {
            throw new ApiException(HttpStatus.CONFLICT, "Referral code already exists: " + cleanCode);
        }

        User user = authService.createStaff(
                request.username().trim(),
                request.email().trim().toLowerCase(Locale.ROOT),
                request.password(),
                Role.INFLUENCER);

        CollabInfluencer collab = new CollabInfluencer();
        collab.setUser(user);
        collab.setReferralCode(cleanCode);
        collab.setActive(true);
        CollabInfluencer saved = collabInfluencers.save(collab);

        Map<String, CollabCodeStatsView> statsMap = loadStatsMap();
        return toSummary(saved, statsMap.get(cleanCode));
    }

    @Transactional(readOnly = true)
    public List<CollabInfluencerSummary> listInfluencers() {
        Map<String, CollabCodeStatsView> statsMap = loadStatsMap();
        return collabInfluencers.findAllWithUserOrderByCreatedAtDesc().stream()
                .map(collab -> toSummary(collab, statsMap.get(collab.getReferralCode().toUpperCase(Locale.ROOT))))
                .toList();
    }

    @Transactional
    public MessageResponse toggleInfluencer(Long id) {
        CollabInfluencer collab = collabInfluencers.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Collab influencer not found"));
        collab.setActive(!collab.isActive());
        collabInfluencers.save(collab);
        return new MessageResponse(collab.isActive()
                ? "Collab code " + collab.getReferralCode() + " enabled."
                : "Collab code " + collab.getReferralCode() + " paused.");
    }

    @Transactional
    public MessageResponse deleteInfluencer(Long id) {
        CollabInfluencer collab = collabInfluencers.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Collab influencer not found"));
        Long userId = collab.getUser().getId();
        String email = collab.getUser().getEmail();
        String code = collab.getReferralCode();
        collabInfluencers.delete(collab);
        userPrincipals.evict(email);
        jdbc.update("DELETE FROM users WHERE id = ? AND role = 'INFLUENCER'", userId);
        return new MessageResponse("Collab login removed for code " + code + ". Referred player history was kept.");
    }

    @Transactional(readOnly = true)
    public CollabDashboardResponse getMasterReferralReport(String referralCode, String range, String search, int page, int size) {
        String cleanCode = referralCode == null ? "" : referralCode.trim().toUpperCase(Locale.ROOT);
        if ("ALL".equals(cleanCode)) {
            cleanCode = "";
        }
        String normalizedRange = normalizeRange(range);
        Instant since = sinceForRange(normalizedRange);
        String normalizedSearch = search == null ? "" : search.trim();
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);

        Map<String, CollabCodeStatsView> statsMap = loadStatsMap();
        long totalUsers;
        long loggedInUsers;
        long last1DayUsers;
        long last7DaysUsers;
        long last30DaysUsers;
        if (cleanCode.isEmpty()) {
            totalUsers = statsMap.values().stream().mapToLong(CollabCodeStatsView::getTotalUsers).sum();
            loggedInUsers = statsMap.values().stream().mapToLong(CollabCodeStatsView::getLoggedInUsers).sum();
            last1DayUsers = statsMap.values().stream().mapToLong(CollabCodeStatsView::getLast1DayUsers).sum();
            last7DaysUsers = statsMap.values().stream().mapToLong(CollabCodeStatsView::getLast7DaysUsers).sum();
            last30DaysUsers = statsMap.values().stream().mapToLong(CollabCodeStatsView::getLast30DaysUsers).sum();
        } else {
            CollabCodeStatsView row = statsMap.get(cleanCode);
            totalUsers = row == null ? 0L : row.getTotalUsers();
            loggedInUsers = row == null ? 0L : row.getLoggedInUsers();
            last1DayUsers = row == null ? 0L : row.getLast1DayUsers();
            last7DaysUsers = row == null ? 0L : row.getLast7DaysUsers();
            last30DaysUsers = row == null ? 0L : row.getLast30DaysUsers();
        }

        Page<UserRepository.CollabReferredUserView> result = users.findReferredUsers(
                Role.USER, cleanCode, since, normalizedSearch, PageRequest.of(safePage, safeSize));

        List<CollabReferredPlayerRow> items = result.getContent().stream()
                .map(u -> new CollabReferredPlayerRow(
                        u.getId(),
                        u.getUid(),
                        u.getUsername(),
                        u.getGameUid(),
                        u.getReferredPromoCode(),
                        u.isLoggedInOnce(),
                        u.getCreatedAt(),
                        u.getLastLoginAt()))
                .toList();

        return new CollabDashboardResponse(
                "All Collaborations",
                cleanCode.isEmpty() ? "ALL" : cleanCode,
                true,
                totalUsers,
                loggedInUsers,
                last1DayUsers,
                last7DaysUsers,
                last30DaysUsers,
                result.getTotalElements(),
                normalizedRange,
                new PagedResponse<>(items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages()));
    }

    @Transactional(readOnly = true)
    public CollabDashboardResponse getMyDashboard(User influencer, String range, String search, int page, int size) {
        if (influencer == null || influencer.getRole() != Role.INFLUENCER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Collab partner access required");
        }
        CollabInfluencer collab = collabInfluencers.findByUserId(influencer.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Collab profile not found for this account"));
        if (!collab.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your collab partner account is currently paused.");
        }

        String code = collab.getReferralCode().toUpperCase(Locale.ROOT);
        String normalizedRange = normalizeRange(range);
        Instant since = sinceForRange(normalizedRange);
        String normalizedSearch = search == null ? "" : search.trim();
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);

        CollabCodeStatsView row = loadStatsMap().get(code);
        long totalUsers = row == null ? 0L : row.getTotalUsers();
        long loggedInUsers = row == null ? 0L : row.getLoggedInUsers();
        long last1DayUsers = row == null ? 0L : row.getLast1DayUsers();
        long last7DaysUsers = row == null ? 0L : row.getLast7DaysUsers();
        long last30DaysUsers = row == null ? 0L : row.getLast30DaysUsers();

        Page<UserRepository.CollabReferredUserView> result = users.findReferredUsers(
                Role.USER, code, since, normalizedSearch, PageRequest.of(safePage, safeSize));

        List<CollabReferredPlayerRow> items = result.getContent().stream()
                .map(u -> new CollabReferredPlayerRow(
                        u.getId(),
                        u.getUid(),
                        u.getUsername(),
                        u.getGameUid(),
                        u.getReferredPromoCode(),
                        u.isLoggedInOnce(),
                        u.getCreatedAt(),
                        u.getLastLoginAt()))
                .toList();

        return new CollabDashboardResponse(
                influencer.getUsername(),
                code,
                collab.isActive(),
                totalUsers,
                loggedInUsers,
                last1DayUsers,
                last7DaysUsers,
                last30DaysUsers,
                result.getTotalElements(),
                normalizedRange,
                new PagedResponse<>(items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages()));
    }

    private Map<String, CollabCodeStatsView> loadStatsMap() {
        Instant now = Instant.now();
        return users.summarizeCollabStats(
                Role.USER,
                now.minus(1, ChronoUnit.DAYS),
                now.minus(7, ChronoUnit.DAYS),
                now.minus(30, ChronoUnit.DAYS))
                .stream()
                .collect(Collectors.toMap(
                        row -> row.getReferralCode().toUpperCase(Locale.ROOT),
                        Function.identity(),
                        (a, b) -> a));
    }

    private CollabInfluencerSummary toSummary(CollabInfluencer collab, CollabCodeStatsView stats) {
        return new CollabInfluencerSummary(
                collab.getId(),
                collab.getUser().getId(),
                collab.getUser().getUsername(),
                collab.getUser().getEmail(),
                collab.getReferralCode(),
                collab.isActive(),
                collab.getCreatedAt(),
                stats == null ? 0L : stats.getTotalUsers(),
                stats == null ? 0L : stats.getLoggedInUsers(),
                stats == null ? 0L : stats.getLast1DayUsers(),
                stats == null ? 0L : stats.getLast7DaysUsers(),
                stats == null ? 0L : stats.getLast30DaysUsers());
    }

    private String normalizeCode(String raw) {
        return raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT);
    }

    private String normalizeRange(String raw) {
        if (raw == null) return "all";
        return switch (raw.trim().toLowerCase(Locale.ROOT)) {
            case "1d", "today", "24h" -> "1d";
            case "7d", "week" -> "7d";
            case "30d", "1m", "month" -> "30d";
            default -> "all";
        };
    }

    private Instant sinceForRange(String range) {
        Instant now = Instant.now();
        return switch (range) {
            case "1d" -> now.minus(1, ChronoUnit.DAYS);
            case "7d" -> now.minus(7, ChronoUnit.DAYS);
            case "30d" -> now.minus(30, ChronoUnit.DAYS);
            default -> Instant.EPOCH;
        };
    }
}
