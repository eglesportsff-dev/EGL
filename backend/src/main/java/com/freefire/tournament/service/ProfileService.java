package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.UpdateProfileRequest;
import com.freefire.tournament.dto.AppDtos.UserProfile;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProfileService {
    private final UserRepository users;

    public ProfileService(UserRepository users) {
        this.users = users;
    }

    public UserProfile profile(User user) {
        User freshUser = users.findById(user.getId()).orElse(user);
        return new UserProfile(freshUser.getId(), freshUser.getUid(), freshUser.getUsername(), freshUser.getGameUid(),
                freshUser.getProfileScreenshotUrl(), freshUser.getUpiId(), freshUser.getEmail(), freshUser.getRole(),
                freshUser.getWalletBalance(), freshUser.getWinningPoints(), freshUser.isEmailVerified(),
                "Password is encrypted and cannot be displayed. Keep your password safe.");
    }

    @Transactional
    public UserProfile update(UpdateProfileRequest request, User user) {
        User freshUser = users.findById(user.getId()).orElse(user);
        freshUser.setUpiId(request.upiId() != null ? request.upiId().trim() : "");
        User saved = users.save(freshUser);
        return profile(saved);
    }
}
