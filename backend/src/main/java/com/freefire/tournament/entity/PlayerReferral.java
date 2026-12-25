package com.freefire.tournament.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "player_referrals", indexes = {
        @Index(name = "idx_player_ref_referrer", columnList = "referrer_user_id"),
        @Index(name = "idx_player_ref_referred", columnList = "referred_user_id", unique = true),
        @Index(name = "idx_player_ref_created", columnList = "created_at")
})
public class PlayerReferral {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "referrer_user_id", nullable = false)
    private User referrer;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "referred_user_id", nullable = false, unique = true)
    private User referred;

    @Column(name = "referral_code_used", nullable = false, length = 40)
    private String referralCodeUsed;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal referrerRewardAmount = new BigDecimal("8.00");

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal refereeRewardAmount = new BigDecimal("5.00");

    @Column(nullable = false)
    private boolean refereeClaimAvailable = true;

    @Column(nullable = false)
    private boolean refereeClaimed = false;

    private Instant refereeClaimedAt;

    @Column(nullable = false)
    private boolean referrerCollectAvailable = false;

    @Column(nullable = false)
    private boolean masterApproved = false;

    private Instant masterApprovedAt;

    @Column(nullable = false)
    private boolean masterRejected = false;

    private Instant masterRejectedAt;

    @Column(nullable = false)
    private boolean referrerCollected = false;

    private Instant referrerCollectedAt;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    private Instant referredLoggedInAt;

    public Long getId() {
        return id;
    }

    public User getReferrer() {
        return referrer;
    }

    public void setReferrer(User referrer) {
        this.referrer = referrer;
    }

    public User getReferred() {
        return referred;
    }

    public void setReferred(User referred) {
        this.referred = referred;
    }

    public String getReferralCodeUsed() {
        return referralCodeUsed;
    }

    public void setReferralCodeUsed(String referralCodeUsed) {
        this.referralCodeUsed = referralCodeUsed;
    }

    public BigDecimal getReferrerRewardAmount() {
        return referrerRewardAmount;
    }

    public void setReferrerRewardAmount(BigDecimal referrerRewardAmount) {
        this.referrerRewardAmount = referrerRewardAmount;
    }

    public BigDecimal getRefereeRewardAmount() {
        return refereeRewardAmount;
    }

    public void setRefereeRewardAmount(BigDecimal refereeRewardAmount) {
        this.refereeRewardAmount = refereeRewardAmount;
    }

    public boolean isRefereeClaimAvailable() {
        return refereeClaimAvailable;
    }

    public void setRefereeClaimAvailable(boolean refereeClaimAvailable) {
        this.refereeClaimAvailable = refereeClaimAvailable;
    }

    public boolean isRefereeClaimed() {
        return refereeClaimed;
    }

    public void setRefereeClaimed(boolean refereeClaimed) {
        this.refereeClaimed = refereeClaimed;
    }

    public Instant getRefereeClaimedAt() {
        return refereeClaimedAt;
    }

    public void setRefereeClaimedAt(Instant refereeClaimedAt) {
        this.refereeClaimedAt = refereeClaimedAt;
    }

    public boolean isReferrerCollectAvailable() {
        return referrerCollectAvailable;
    }

    public void setReferrerCollectAvailable(boolean referrerCollectAvailable) {
        this.referrerCollectAvailable = referrerCollectAvailable;
    }

    public boolean isMasterApproved() {
        return masterApproved;
    }

    public void setMasterApproved(boolean masterApproved) {
        this.masterApproved = masterApproved;
    }

    public Instant getMasterApprovedAt() {
        return masterApprovedAt;
    }

    public void setMasterApprovedAt(Instant masterApprovedAt) {
        this.masterApprovedAt = masterApprovedAt;
    }

    public boolean isMasterRejected() {
        return masterRejected;
    }

    public void setMasterRejected(boolean masterRejected) {
        this.masterRejected = masterRejected;
    }

    public Instant getMasterRejectedAt() {
        return masterRejectedAt;
    }

    public void setMasterRejectedAt(Instant masterRejectedAt) {
        this.masterRejectedAt = masterRejectedAt;
    }

    public boolean isReferrerCollected() {
        return referrerCollected;
    }

    public void setReferrerCollected(boolean referrerCollected) {
        this.referrerCollected = referrerCollected;
    }

    public Instant getReferrerCollectedAt() {
        return referrerCollectedAt;
    }

    public void setReferrerCollectedAt(Instant referrerCollectedAt) {
        this.referrerCollectedAt = referrerCollectedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getReferredLoggedInAt() {
        return referredLoggedInAt;
    }

    public void setReferredLoggedInAt(Instant referredLoggedInAt) {
        this.referredLoggedInAt = referredLoggedInAt;
    }
}

