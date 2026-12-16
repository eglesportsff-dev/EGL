package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.ActivePlayerRow;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class PlayerService {
    private final UserRepository users;

    public PlayerService(UserRepository users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public List<ActivePlayerRow> getActivePlayers(int page, int size, String search, User loggedInUser) {
        Instant oneWeekAgo = Instant.now().minusSeconds(7 * 24 * 60 * 60);
        Instant oneMonthAgo = Instant.now().minusSeconds(30 * 24 * 60 * 60);
        String normalizedSearch = search == null ? "" : search.trim();
        Long excludeId = loggedInUser != null ? loggedInUser.getId() : -1L;

        Page<User> playerPage = users.findPlayers(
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
                            u.getProfileScreenshotUrl(), u.getWinningPoints(),
                            status, u.getLastActivityAt());
                })
                .toList();
    }
}
