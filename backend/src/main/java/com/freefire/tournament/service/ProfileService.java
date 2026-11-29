package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.ReferralFriendRow;
import com.freefire.tournament.dto.AppDtos.ReferralSummaryDto;
import com.freefire.tournament.dto.AppDtos.UpdateProfileRequest;
import com.freefire.tournament.dto.AppDtos.UserProfile;
import com.freefire.tournament.entity.TransactionType;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.WalletTransactionRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
public class ProfileService {
    private final UserRepository users;
    private final WalletTransactionRepository transactions;
    private final String frontendOrigin;

    public ProfileService(UserRepository users, WalletTransactionRepository transactions,
                          @Value("${app.frontend-origin:http://localhost:5173}") String frontendOrigin) {
        this.users = users;
        this.transactions = transactions;
        this.frontendOrigin = frontendOrigin;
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

    @Transactional(readOnly = true)
    public ReferralSummaryDto referralSummary(User user) {
        User freshUser = users.findById(user.getId()).orElse(user);
        String code = freshUser.getUid();
        String link = frontendOrigin + "/register?ref=" + code;

        List<User> friends = users.findByReferredByIdOrderByCreatedAtDesc(freshUser.getId());
        long totalReferred = friends.size();
        long rewardsPaidCount = friends.stream().filter(User::isReferralPaid).count();
        BigDecimal totalEarned = transactions.sumByUserIdAndType(freshUser.getId(), TransactionType.REFERRAL_REWARD);
        if (totalEarned == null) {
            totalEarned = BigDecimal.ZERO;
        }

        List<ReferralFriendRow> rows = friends.stream()
                .map(f -> new ReferralFriendRow(f.getUsername(), f.getGameUid(), f.getCreatedAt(), f.isReferralPaid()))
                .toList();

        return new ReferralSummaryDto(code, link, totalReferred, rewardsPaidCount, totalEarned, rows);
    }
}
