package com.freefire.tournament.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "users", indexes = {
        @Index(name = "idx_users_email", columnList = "email", unique = true),
        @Index(name = "idx_users_uid", columnList = "uid", unique = true),
        @Index(name = "idx_users_role", columnList = "role"),
        @Index(name = "idx_users_referred_promo_code", columnList = "referred_promo_code"),
        @Index(name = "idx_users_created_at", columnList = "created_at")
})
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true)
    private String uid;
    @Column(nullable = false)
    private String username;
    @Column(unique = true)
    private String gameUid;
    private String upiId;
    @Column(nullable = false, unique = true)
    private String email;
    @Column(nullable = false)
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role = Role.USER;
    @Column(nullable = false)
    private boolean emailVerified = false;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal walletBalance = BigDecimal.ZERO;
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal winningPoints = BigDecimal.ZERO;
    @Column(name = "cycle_winning_points", nullable = false, precision = 12, scale = 2, columnDefinition = "numeric(12,2) not null default 0")
    private BigDecimal cycleWinningPoints = BigDecimal.ZERO;
    @Column(name = "star_balance", nullable = false, columnDefinition = "bigint not null default 0")
    private long starBalance = 0L;
    @Column(name = "points_cycle_key", length = 20)
    private String pointsCycleKey;
    private String otpHash;
    private Instant otpExpiresAt;
    @Column(nullable = false)
    private Instant createdAt = Instant.now();
    private Instant lastActivityAt;
    private Instant lastUsernameUpdatedAt;
    @Column(name = "referred_promo_code", length = 40)
    private String referredPromoCode;
    @Column(name = "logged_in_once", nullable = false, columnDefinition = "boolean not null default false")
    private boolean loggedInOnce = false;
    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    public Long getId() {
        return id;
    }

    public String getUid() {
        return uid;
    }

    public void setUid(String uid) {
        this.uid = uid;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getGameUid() {
        return gameUid;
    }

    public void setGameUid(String gameUid) {
        this.gameUid = gameUid;
    }

    public String getUpiId() {
        return upiId;
    }

    public void setUpiId(String upiId) {
        this.upiId = upiId;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public boolean isEmailVerified() {
        return emailVerified;
    }

    public void setEmailVerified(boolean emailVerified) {
        this.emailVerified = emailVerified;
    }

    public BigDecimal getWalletBalance() {
        return walletBalance;
    }

    public void setWalletBalance(BigDecimal walletBalance) {
        this.walletBalance = walletBalance;
    }

    public BigDecimal getWinningPoints() {
        return winningPoints;
    }

    public void setWinningPoints(BigDecimal winningPoints) {
        this.winningPoints = winningPoints;
    }

    public BigDecimal getCycleWinningPoints() {
        return cycleWinningPoints;
    }

    public void setCycleWinningPoints(BigDecimal cycleWinningPoints) {
        this.cycleWinningPoints = cycleWinningPoints;
    }

    public String getPointsCycleKey() {
        return pointsCycleKey;
    }

    public void setPointsCycleKey(String pointsCycleKey) {
        this.pointsCycleKey = pointsCycleKey;
    }

    public String getOtpHash() {
        return otpHash;
    }

    public void setOtpHash(String otpHash) {
        this.otpHash = otpHash;
    }

    public Instant getOtpExpiresAt() {
        return otpExpiresAt;
    }

    public void setOtpExpiresAt(Instant otpExpiresAt) {
        this.otpExpiresAt = otpExpiresAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getLastActivityAt() {
        return lastActivityAt;
    }

    public void setLastActivityAt(Instant lastActivityAt) {
        this.lastActivityAt = lastActivityAt;
    }

    public Instant getLastUsernameUpdatedAt() {
        return lastUsernameUpdatedAt;
    }

    public void setLastUsernameUpdatedAt(Instant lastUsernameUpdatedAt) {
        this.lastUsernameUpdatedAt = lastUsernameUpdatedAt;
    }

    public String getReferredPromoCode() {
        return referredPromoCode;
    }

    public void setReferredPromoCode(String referredPromoCode) {
        this.referredPromoCode = referredPromoCode;
    }

    public boolean isLoggedInOnce() {
        return loggedInOnce;
    }

    public void setLoggedInOnce(boolean loggedInOnce) {
        this.loggedInOnce = loggedInOnce;
    }

    public Instant getLastLoginAt() {
        return lastLoginAt;
    }

    public void setLastLoginAt(Instant lastLoginAt) {
        this.lastLoginAt = lastLoginAt;
    }

    public long getStarBalance() {
        return starBalance;
    }

    public void setStarBalance(long starBalance) {
        this.starBalance = starBalance;
    }
}
