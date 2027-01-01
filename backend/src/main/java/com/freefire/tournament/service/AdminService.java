package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.AdminUserRow;
import com.freefire.tournament.dto.AppDtos.PagedResponse;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.security.UserPrincipalService;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AdminService {
    private final UserRepository users;
    private final UserPrincipalService userPrincipals;
    private final LeaderboardService leaderboardService;
    private final PlayerService playerService;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    public AdminService(UserRepository users,
            UserPrincipalService userPrincipals,
            LeaderboardService leaderboardService,
            PlayerService playerService,
            org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.users = users;
        this.userPrincipals = userPrincipals;
        this.leaderboardService = leaderboardService;
        this.playerService = playerService;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PagedResponse<AdminUserRow> users(Role role, int page, int size) {
        var result = users.findByRoleOrderByCreatedAtDesc(role, PageRequest.of(Math.max(page, 0), Math.min(size, 50)));
        return new PagedResponse<>(
                result.getContent().stream().map(this::row).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages());
    }

    @Transactional
    public void deleteUser(Long id) {
        users.findEmailById(id).ifPresent(userPrincipals::evict);
        playerService.evictScreenshot(id);
        jdbc.update("UPDATE matches SET created_by_id = NULL WHERE created_by_id = ?", id);
        jdbc.update("DELETE FROM controller_reviews WHERE controller_id = ?", id);
        jdbc.update("DELETE FROM controllers WHERE user_id = ?", id);
        jdbc.update("DELETE FROM master_controllers WHERE user_id = ?", id);
        jdbc.update("DELETE FROM deposit_requests WHERE user_id = ?", id);
        jdbc.update("DELETE FROM withdraw_requests WHERE user_id = ?", id);
        jdbc.update("DELETE FROM wallet_transactions WHERE user_id = ?", id);
        jdbc.update("DELETE FROM user_notifications WHERE user_id = ?", id);
        jdbc.update("DELETE FROM match_participants WHERE user_id = ?", id);
        jdbc.update("DELETE FROM team_members WHERE user_id = ?", id);
        jdbc.update("DELETE FROM team_invites WHERE inviter_id = ? OR invitee_id = ?", id, id);
        jdbc.update("DELETE FROM help_tickets WHERE user_id = ? OR reviewed_by_id = ?", id, id);
        jdbc.update("DELETE FROM push_subscriptions WHERE user_id = ?", id);
        jdbc.update("DELETE FROM user_screenshots WHERE user_id = ?", id);
        jdbc.update("DELETE FROM player_referrals WHERE referrer_user_id = ? OR referred_user_id = ?", id, id);
        jdbc.update("DELETE FROM leaderboard_claims WHERE user_id = ? OR reviewed_by_id = ?", id, id);
        jdbc.update("DELETE FROM daily_task_claims WHERE user_id = ?", id);
        jdbc.update("DELETE FROM reward_wheel_spins WHERE user_id = ?", id);
        jdbc.update("DELETE FROM collab_influencers WHERE user_id = ?", id);
        jdbc.update("DELETE FROM global_messages WHERE user_id = ?", id);
        jdbc.update("DELETE FROM poll_votes WHERE user_id = ?", id);
        jdbc.update("DELETE FROM poll_votes WHERE poll_id IN (SELECT id FROM polls WHERE created_by_id = ?)", id);
        jdbc.update("DELETE FROM poll_options WHERE poll_id IN (SELECT id FROM polls WHERE created_by_id = ?)", id);
        jdbc.update("DELETE FROM polls WHERE created_by_id = ?", id);
        jdbc.update("DELETE FROM users WHERE id = ?", id);
        leaderboardService.evict();
    }

    @Transactional
    public void deletePlayerAsMaster(Long id) {
        User target = users.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player not found"));
        if (target.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Master can only delete player accounts");
        }
        deleteUser(target.getId());
    }

    @Transactional
    public int deletePlayersAsMaster(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return 0;
        }
        List<Long> cleanIds = ids.stream().filter(java.util.Objects::nonNull).distinct().limit(100).toList();
        int deleted = 0;
        for (Long id : cleanIds) {
            User target = users.findById(id).orElse(null);
            if (target == null) {
                continue;
            }
            if (target.getRole() != Role.USER) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Master can only delete player accounts");
            }
            deleteUser(id);
            deleted++;
        }
        return deleted;
    }

    private AdminUserRow row(User user) {
        return new AdminUserRow(user.getId(), user.getUid(), user.getUsername(), user.getGameUid(),
                user.getEmail(), user.getUpiId(), user.getRole(), user.getWalletBalance(),
                user.getWinningPoints(), user.isEmailVerified());
    }
}
