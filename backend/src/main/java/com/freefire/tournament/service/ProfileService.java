package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.UpdateProfileRequest;
import com.freefire.tournament.dto.AppDtos.UserProfile;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.entity.UserScreenshot;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.UserScreenshotRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProfileService {
    private final UserRepository users;
    private final UserScreenshotRepository userScreenshots;
    private final NotificationService notifications;

    public ProfileService(UserRepository users, UserScreenshotRepository userScreenshots, NotificationService notifications) {
        this.users = users;
        this.userScreenshots = userScreenshots;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public UserProfile profile(User user) {
        User freshUser = users.findById(user.getId()).orElse(user);
        String screenshot = userScreenshots.findById(freshUser.getId())
                .map(UserScreenshot::getScreenshotUrl)
                .orElse("");
        return new UserProfile(freshUser.getId(), freshUser.getUid(), freshUser.getUsername(), freshUser.getGameUid(),
                screenshot, freshUser.getUpiId(), freshUser.getEmail(), freshUser.getRole(),
                freshUser.getWalletBalance(), freshUser.getWinningPoints(), freshUser.isEmailVerified(),
                "Password is encrypted and cannot be displayed. Keep your password safe.");
    }

    @Transactional
    public UserProfile update(UpdateProfileRequest request, User user) {
        User freshUser = users.findById(user.getId()).orElse(user);
        freshUser.setUpiId(request.upiId() != null ? request.upiId().trim() : "");
        User saved = users.save(freshUser);
        notifications.notifyUser(saved, NotificationType.ACCOUNT,
                "UPI ID updated",
                "Your payout UPI ID was updated to " + saved.getUpiId() + ".");
        return profile(saved);
    }
}
