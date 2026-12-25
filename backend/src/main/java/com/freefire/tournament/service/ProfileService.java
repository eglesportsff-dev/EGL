package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.UpdateProfileRequest;
import com.freefire.tournament.dto.AppDtos.UserProfile;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.entity.UserScreenshot;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.UserScreenshotRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

@Service
public class ProfileService {
    private static final long USERNAME_COOLDOWN_DAYS = 14L;
    private static final DateTimeFormatter IST_DATE_FORMATTER = DateTimeFormatter
            .ofPattern("dd MMM yyyy, hh:mm a 'IST'", Locale.ENGLISH)
            .withZone(ZoneId.of("Asia/Kolkata"));

    private final UserRepository users;
    private final UserScreenshotRepository userScreenshots;
    private final NotificationService notifications;
    private final LeaderboardService leaderboardService;
    private final CommunityService communityService;

    public ProfileService(UserRepository users,
            UserScreenshotRepository userScreenshots,
            NotificationService notifications,
            LeaderboardService leaderboardService,
            CommunityService communityService) {
        this.users = users;
        this.userScreenshots = userScreenshots;
        this.notifications = notifications;
        this.leaderboardService = leaderboardService;
        this.communityService = communityService;
    }

    @Transactional(readOnly = true)
    public UserProfile profile(User user) {
        User freshUser = users.findById(user.getId()).orElse(user);
        String screenshot = userScreenshots.findById(freshUser.getId())
                .map(UserScreenshot::getScreenshotUrl)
                .orElse("");
        Instant lastChange = freshUser.getLastUsernameUpdatedAt();
        Instant nextEdit = lastChange == null ? null : lastChange.plus(USERNAME_COOLDOWN_DAYS, ChronoUnit.DAYS);
        boolean canEditUsername = nextEdit == null || !Instant.now().isBefore(nextEdit);

        var cycle = com.freefire.tournament.util.LeaderboardCycleUtil.currentCycle();
        java.math.BigDecimal cyclePoints = com.freefire.tournament.util.LeaderboardCycleUtil
                .effectiveCyclePoints(freshUser);

        return new UserProfile(freshUser.getId(), freshUser.getUid(), freshUser.getUsername(), freshUser.getGameUid(),
                screenshot, freshUser.getUpiId(), freshUser.getEmail(), freshUser.getRole(),
                freshUser.getWalletBalance(), freshUser.getWinningPoints(), freshUser.isEmailVerified(),
                "Password is encrypted and cannot be displayed. Keep your password safe.",
                lastChange, nextEdit, canEditUsername,
                cyclePoints, cycle.periodLabel(), cycle.endsLabel(), cycle.daysRemaining());
    }

    @Transactional
    public UserProfile update(UpdateProfileRequest request, User user) {
        User freshUser = users.findById(user.getId()).orElse(user);
        String nextUpi = request.upiId() != null ? request.upiId().trim() : "";
        boolean upiChanged = !nextUpi.equals(freshUser.getUpiId() == null ? "" : freshUser.getUpiId());
        boolean usernameChanged = false;

        if (request.username() != null) {
            String requestedUsername = request.username().trim();
            if (requestedUsername.length() < 3 || requestedUsername.length() > 40) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Username must be between 3 and 40 characters");
            }
            if (!requestedUsername.equals(freshUser.getUsername())) {
                Instant lastChange = freshUser.getLastUsernameUpdatedAt();
                Instant now = Instant.now();
                if (lastChange != null) {
                    Instant nextAllowed = lastChange.plus(USERNAME_COOLDOWN_DAYS, ChronoUnit.DAYS);
                    if (now.isBefore(nextAllowed)) {
                        throw new ApiException(HttpStatus.BAD_REQUEST,
                                "You can edit your username only once every 14 days. Next edit allowed on "
                                        + IST_DATE_FORMATTER.format(nextAllowed) + ".");
                    }
                }
                freshUser.setUsername(requestedUsername);
                freshUser.setLastUsernameUpdatedAt(now);
                usernameChanged = true;
            }
        }

        freshUser.setUpiId(nextUpi);
        User saved = users.save(freshUser);

        if (usernameChanged) {
            leaderboardService.evict();
            communityService.evictMessageCache();
        }

        if (usernameChanged && upiChanged) {
            notifications.notifyUser(saved, NotificationType.ACCOUNT,
                    "Profile updated",
                    "Your username was updated to " + saved.getUsername() + " and payout UPI ID to " + saved.getUpiId()
                            + ".");
        } else if (usernameChanged) {
            notifications.notifyUser(saved, NotificationType.ACCOUNT,
                    "Username updated",
                    "Your username was updated to " + saved.getUsername() + ". You can edit it again after 14 days.");
        } else if (upiChanged) {
            notifications.notifyUser(saved, NotificationType.ACCOUNT,
                    "UPI ID updated",
                    "Your payout UPI ID was updated to " + saved.getUpiId() + ".");
        }

        return profile(saved);
    }
}
