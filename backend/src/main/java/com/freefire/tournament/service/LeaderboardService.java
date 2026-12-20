package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.LeaderboardRow;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.UserRepository.UserLeaderboardView;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
public class LeaderboardService {
    private static final long CACHE_TTL_MS = 30_000L; // 30 seconds

    private record CachedBoard(int limit, List<LeaderboardRow> rows, long expiresAtMs) {}

    private final UserRepository users;
    private volatile CachedBoard cachedBoard;

    public LeaderboardService(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public List<LeaderboardRow> global(int limit) {
        int clampedLimit = Math.min(Math.max(limit, 1), 100);
        long now = System.currentTimeMillis();
        CachedBoard hit = cachedBoard;
        if (hit != null && hit.limit() == clampedLimit && hit.expiresAtMs() > now) {
            return hit.rows();
        }

        List<UserLeaderboardView> rows = users.findLeaderboardRows(Role.USER, PageRequest.of(0, clampedLimit));
        List<LeaderboardRow> result = new ArrayList<>();
        BigDecimal threshold = new BigDecimal("500");
        for (UserLeaderboardView user : rows) {
            BigDecimal points = user.getWinningPoints();
            if (points == null || points.signum() <= 0) {
                continue;
            }
            int rank = result.size() + 1;
            boolean qualified = points.compareTo(threshold) >= 0;
            result.add(new LeaderboardRow(rank, null, null, points, qualified,
                    user.getId(), user.getUsername(), user.getUid(), user.getGameUid()));
        }
        List<LeaderboardRow> immutable = List.copyOf(result);
        cachedBoard = new CachedBoard(clampedLimit, immutable, now + CACHE_TTL_MS);
        return immutable;
    }

    public List<LeaderboardRow> teamGlobal(int limit) {
        return global(limit);
    }

    public void evict() {
        cachedBoard = null;
    }
}
