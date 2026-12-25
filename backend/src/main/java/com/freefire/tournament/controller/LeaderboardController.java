package com.freefire.tournament.controller;

import com.freefire.tournament.dto.AppDtos.LeaderboardClaimResponse;
import com.freefire.tournament.dto.AppDtos.LeaderboardCycleState;
import com.freefire.tournament.dto.AppDtos.LeaderboardPlayerProfile;
import com.freefire.tournament.dto.AppDtos.LeaderboardRow;
import com.freefire.tournament.dto.AppDtos.UpdateSummary;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.repository.TournamentUpdateRepository;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.service.CurrentUserService;
import com.freefire.tournament.service.LeaderboardService;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class LeaderboardController {
    private final LeaderboardService leaderboardService;
    private final TournamentUpdateRepository updates;
    private final CurrentUserService currentUser;
    private final UserRepository users;

    public LeaderboardController(LeaderboardService leaderboardService,
                                 TournamentUpdateRepository updates,
                                 CurrentUserService currentUser,
                                 UserRepository users) {
        this.leaderboardService = leaderboardService;
        this.updates = updates;
        this.currentUser = currentUser;
        this.users = users;
    }

    @GetMapping("/api/leaderboard")
    public List<LeaderboardRow> leaderboard(@RequestParam(defaultValue = "50") int limit) {
        return leaderboardService.global(limit);
    }

    @GetMapping("/api/leaderboard/state")
    public LeaderboardCycleState state() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        User optionalUser = null;
        if (auth != null && auth.isAuthenticated() && auth.getName() != null
                && !"anonymousUser".equals(auth.getName())) {
            optionalUser = users.findByEmail(auth.getName()).orElse(null);
        }
        return leaderboardService.cycleState(optionalUser);
    }

    @GetMapping("/api/leaderboard/player/{userId}")
    public LeaderboardPlayerProfile topPlayerProfile(@PathVariable Long userId) {
        return leaderboardService.playerProfile(userId);
    }

    @PostMapping("/api/leaderboard/claim")
    public LeaderboardClaimResponse claim() {
        return leaderboardService.submitClaim(currentUser.get());
    }

    @GetMapping("/api/tournament/{id}/point-table")
    public List<LeaderboardRow> pointTable(@PathVariable Long id) {
        return leaderboardService.teamGlobal(20);
    }

    @GetMapping("/api/tournaments/updates")
    public List<UpdateSummary> updates() {
        return updates.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 5)).stream()
                .map(u -> new UpdateSummary(u.getId(), u.getTitle(), u.getMessage(), u.getCreatedAt()))
                .toList();
    }
}
