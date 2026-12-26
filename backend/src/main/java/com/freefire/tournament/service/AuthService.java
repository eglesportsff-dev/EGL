package com.freefire.tournament.service;

import com.freefire.tournament.dto.AuthDtos.*;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.entity.PendingRegistration;
import com.freefire.tournament.entity.PlayerReferral;
import com.freefire.tournament.entity.UserScreenshot;
import com.freefire.tournament.repository.CollabInfluencerRepository;
import com.freefire.tournament.repository.PendingRegistrationRepository;
import com.freefire.tournament.repository.PlayerReferralRepository;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.UserScreenshotRepository;
import com.freefire.tournament.security.JwtService;
import com.freefire.tournament.security.UserPrincipalService;
import com.freefire.tournament.util.CodeGenerator;
import com.freefire.tournament.util.ImageCompressionUtil;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Service
public class AuthService {
    private final UserRepository users;
    private final UserScreenshotRepository userScreenshots;
    private final PendingRegistrationRepository pendingRegistrations;
    private final CollabInfluencerRepository collabInfluencers;
    private final PlayerReferralRepository playerReferrals;
    private final PasswordEncoder encoder;
    private final EmailService emailService;
    private final JwtService jwtService;
    private final NotificationService notifications;
    private final UserPrincipalService userPrincipals;
    private final long otpTtlMinutes;

    public AuthService(UserRepository users, UserScreenshotRepository userScreenshots,
            PendingRegistrationRepository pendingRegistrations,
            CollabInfluencerRepository collabInfluencers,
            PlayerReferralRepository playerReferrals,
            PasswordEncoder encoder, EmailService emailService,
            JwtService jwtService, NotificationService notifications,
            UserPrincipalService userPrincipals,
            @Value("${app.otp.ttl-minutes}") long otpTtlMinutes) {
        this.users = users;
        this.userScreenshots = userScreenshots;
        this.pendingRegistrations = pendingRegistrations;
        this.collabInfluencers = collabInfluencers;
        this.playerReferrals = playerReferrals;
        this.encoder = encoder;
        this.emailService = emailService;
        this.jwtService = jwtService;
        this.notifications = notifications;
        this.userPrincipals = userPrincipals;
        this.otpTtlMinutes = otpTtlMinutes;
    }

    @Transactional
    public MessageResponse register(RegisterRequest request) {
        String emailLower = request.email().toLowerCase();

        // 1. Check if email is already registered in the users table
        if (users.existsByEmail(emailLower)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email already registered");
        }

        // 2. Check if gaming UID is already registered in the users table
        if (users.existsByGameUid(request.gameUid())) {
            throw new ApiException(HttpStatus.CONFLICT, "Gaming UID already registered");
        }

        String promoCode = request.referralCode() == null ? "" : request.referralCode().trim().toUpperCase(Locale.ROOT);
        if (!promoCode.isBlank()) {
            var collabOpt = collabInfluencers.findByReferralCodeIgnoreCaseAndActiveTrue(promoCode);
            if (collabOpt.isPresent()) {
                promoCode = collabOpt.get().getReferralCode().toUpperCase(Locale.ROOT);
            } else {
                User referrer = resolvePlayerReferrer(promoCode)
                        .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST,
                                "Invalid or inactive referral code. Leave blank if you do not have one."));
                promoCode = referrer.getUid().toUpperCase(Locale.ROOT);
            }
        }

        // 3. Generate new OTP
        String otp = CodeGenerator.otp();

        // Check if there is an existing pending registration for this email
        PendingRegistration pending = pendingRegistrations.findByEmail(emailLower).orElse(null);
        if (pending == null) {
            pending = new PendingRegistration();
            pending.setEmail(emailLower);
        }

        pending.setUsername(request.username());
        pending.setGameUid(request.gameUid());
        pending.setProfileScreenshotUrl(
                ImageCompressionUtil.compressDataUrlIfOversized(request.profileScreenshotUrl()));
        pending.setUpiId(request.upiId());
        pending.setPromoCode(promoCode.isBlank() ? null : promoCode);
        pending.setPasswordHash(encoder.encode(request.password()));
        pending.setOtpHash(otp); // Plain text storage for temporary OTP
        pending.setOtpExpiresAt(Instant.now().plusSeconds(otpTtlMinutes * 60));

        pendingRegistrations.save(pending);

        emailService.sendOtp(pending.getEmail(), otp);
        return new MessageResponse("Registration started. Verify OTP sent to email.");
    }

    @Transactional
    public MessageResponse verifyOtp(VerifyOtpRequest request) {
        String emailLower = request.email().toLowerCase();

        // Check if user is already in the main users table (already verified)
        if (users.existsByEmail(emailLower)) {
            return new MessageResponse("Email already verified");
        }

        // Find the pending registration
        PendingRegistration pending = pendingRegistrations.findByEmail(emailLower)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No registration pending for this email"));

        // Verify OTP
        if (pending.getOtpExpiresAt() == null || pending.getOtpExpiresAt().isBefore(Instant.now())
                || !pending.getOtpHash().equals(request.otp())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid or expired OTP");
        }

        // Create the actual user
        User user = new User();
        user.setUid(CodeGenerator.uid());
        user.setUsername(pending.getUsername());
        user.setGameUid(pending.getGameUid());
        user.setUpiId(pending.getUpiId());
        String pendingPromo = pending.getPromoCode();
        boolean matchedCollab = pendingPromo != null && !pendingPromo.isBlank()
                && collabInfluencers.findByReferralCodeIgnoreCaseAndActiveTrue(pendingPromo).isPresent();
        user.setReferredPromoCode(matchedCollab ? pendingPromo : null);
        user.setEmail(pending.getEmail());
        user.setPasswordHash(pending.getPasswordHash());
        user.setEmailVerified(true);

        User savedUser = users.save(user);
        String screenshot = ImageCompressionUtil.compressDataUrlIfOversized(pending.getProfileScreenshotUrl());
        if (screenshot != null && !screenshot.isBlank()) {
            userScreenshots.save(new UserScreenshot(savedUser.getId(), screenshot));
        }
        userPrincipals.evict(savedUser.getEmail());

        boolean createdPlayerReferral = false;
        User referrerAccount = null;
        if (!matchedCollab && pendingPromo != null && !pendingPromo.isBlank()) {
            referrerAccount = resolvePlayerReferrer(pendingPromo)
                    .filter(ref -> !ref.getId().equals(savedUser.getId()))
                    .orElse(null);
            if (referrerAccount != null && !playerReferrals.existsByReferredId(savedUser.getId())) {
                PlayerReferral referral = new PlayerReferral();
                referral.setReferrer(referrerAccount);
                referral.setReferred(savedUser);
                referral.setReferralCodeUsed(referrerAccount.getUid().toUpperCase(Locale.ROOT));
                referral.setRefereeClaimAvailable(true);
                referral.setRefereeClaimed(false);
                referral.setReferrerCollectAvailable(false);
                referral.setReferrerCollected(false);
                playerReferrals.save(referral);
                createdPlayerReferral = true;
            }
        }

        // Delete the pending registration record
        pendingRegistrations.delete(pending);

        if (createdPlayerReferral && referrerAccount != null) {
            notifications.notifyUser(savedUser, NotificationType.PAYMENT,
                    "₹5 Referral Bonus Unlocked!",
                    "You joined via " + referrerAccount.getUsername()
                            + "'s referral code! Open Wallet or Refer & Earn to claim ₹5.",
                    savedUser.getId());
        } else {
            notifications.notifyUser(savedUser, NotificationType.ACCOUNT,
                    "Welcome to Nexus eSports",
                    "Your email is verified. Explore live tournaments and fund your wallet to join matches.");
        }

        return new MessageResponse("Email verified. Login with email and password.");
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        User user = users.findByEmail(request.email().toLowerCase())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "No account found with this email"));
        if (!user.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Verify registration OTP before login");
        }
        if (!encoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Password is incorrect");
        }
        if (user.getRole() == Role.INFLUENCER) {
            var collab = collabInfluencers.findByUserId(user.getId()).orElse(null);
            if (collab != null && !collab.isActive()) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "Your collab account has been paused by the Master Controller.");
            }
        }
        Instant now = Instant.now();
        boolean firstLogin = !user.isLoggedInOnce();
        if (firstLogin || user.getLastLoginAt() == null
                || user.getLastLoginAt().isBefore(now.minusSeconds(3600))) {
            user.setLoggedInOnce(true);
            user.setLastLoginAt(now);
            users.save(user);
        }
        if (firstLogin && user.getRole() == Role.USER) {
            playerReferrals.findWithUsersByReferredId(user.getId()).ifPresent(referral -> {
                if (referral.getReferredLoggedInAt() == null) {
                    referral.setReferredLoggedInAt(now);
                    playerReferrals.save(referral);
                    notifications.notifyUser(referral.getReferrer(), NotificationType.PAYMENT,
                            "Referral Pending Master Confirmation",
                            user.getUsername()
                                    + " logged in using your referral code. Your ₹8 reward is locked until confirmed by the Master Controller.",
                            referral.getId());
                }
            });
        }
        return response(user);
    }

    @Transactional
    public MessageResponse forgotPassword(ForgotPasswordRequest request) {
        String emailLower = request.email().toLowerCase().trim();
        User user = users.findByEmail(emailLower)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No account found with this email"));

        if (!user.isEmailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Account email is not verified yet. Please register or verify first.");
        }

        String otp = CodeGenerator.otp();
        user.setOtpHash(otp);
        user.setOtpExpiresAt(Instant.now().plusSeconds(otpTtlMinutes * 60));
        users.save(user);

        emailService.sendPasswordResetOtp(user.getEmail(), otp);
        return new MessageResponse("Password reset OTP sent to your registered email.");
    }

    @Transactional
    public MessageResponse resetPassword(ResetPasswordRequest request) {
        String emailLower = request.email().toLowerCase().trim();
        User user = users.findByEmail(emailLower)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No account found with this email"));

        if (user.getOtpExpiresAt() == null || user.getOtpExpiresAt().isBefore(Instant.now())
                || user.getOtpHash() == null || !user.getOtpHash().equals(request.otp().trim())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid or expired OTP");
        }

        user.setPasswordHash(encoder.encode(request.newPassword()));
        user.setOtpHash(null);
        user.setOtpExpiresAt(null);
        users.save(user);
        userPrincipals.evict(user.getEmail());

        notifications.notifyUser(user, NotificationType.ACCOUNT,
                "Password reset successful",
                "Your account password has been updated successfully.");

        return new MessageResponse("Password reset successfully. You can now login with your new password.");
    }

    @Transactional
    public User createStaff(String username, String email, String password, Role role) {
        if (role == Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Admin accounts are managed by backend startup only");
        }
        if (users.existsByEmail(email.toLowerCase())) {
            throw new ApiException(HttpStatus.CONFLICT, "Email already registered");
        }
        User user = new User();
        user.setUid(CodeGenerator.uid());
        user.setUsername(username);
        user.setGameUid((role == Role.INFLUENCER ? "COLLAB-" : "STAFF-") + CodeGenerator.uid());
        user.setUpiId(role == Role.INFLUENCER ? "collab@partner" : "staff@upi");
        user.setEmail(email.toLowerCase());
        user.setPasswordHash(encoder.encode(password));
        user.setRole(role);
        user.setEmailVerified(true);
        return users.save(user);
    }

    public AuthResponse refresh(User user) {
        return response(user);
    }

    private AuthResponse response(User user) {
        return new AuthResponse(jwtService.createToken(user), user.getId(), user.getUid(),
                user.getUsername(), user.getGameUid(), "", user.getUpiId(),
                user.getEmail(), user.getRole());
    }

    public java.util.Map<String, Object> getEmailStatus() {
        return emailService.getStatus();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> checkReferralCode(String code) {
        String clean = code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
        if (clean.isBlank()) {
            return Map.of("valid", false, "type", "", "label", "");
        }
        var collabOpt = collabInfluencers.findByReferralCodeIgnoreCaseAndActiveTrue(clean);
        if (collabOpt.isPresent()) {
            return Map.of("valid", true, "type", "COLLAB", "label", "Promo code verified");
        }
        var playerOpt = resolvePlayerReferrer(clean);
        if (playerOpt.isPresent()) {
            return Map.of(
                    "valid", true,
                    "type", "PLAYER",
                    "label", "Referred by " + playerOpt.get().getUsername() + " — ₹5 welcome bonus ready!");
        }
        return Map.of("valid", false, "type", "", "label", "Code not found — check spelling or leave blank");
    }

    private Optional<User> resolvePlayerReferrer(String code) {
        if (code == null || code.isBlank()) {
            return Optional.empty();
        }
        String trimmed = code.trim();
        return users.findByUidIgnoreCase(trimmed)
                .or(() -> users.findByGameUidIgnoreCase(trimmed))
                .filter(ref -> ref.getRole() == Role.USER && ref.isEmailVerified());
    }
}
