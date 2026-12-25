package com.freefire.tournament.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "leaderboard_claims", indexes = {
        @Index(name = "idx_lb_claims_cycle_status", columnList = "cycle_key, status"),
        @Index(name = "idx_lb_claims_user_cycle", columnList = "user_id, cycle_key")
})
public class LeaderboardClaimRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "cycle_key", nullable = false, length = 20)
    private String cycleKey;

    @Column(name = "cycle_label", nullable = false, length = 60)
    private String cycleLabel;

    @Column(name = "claimed_rank", nullable = false)
    private Integer claimedRank;

    @Column(name = "reward_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal rewardAmount;

    @Column(name = "cycle_points", nullable = false, precision = 12, scale = 2)
    private BigDecimal cyclePoints;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RequestStatus status = RequestStatus.PENDING;

    @Column(name = "rejection_reason", length = 250)
    private String rejectionReason;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by_id")
    private User reviewedBy;

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getCycleKey() {
        return cycleKey;
    }

    public void setCycleKey(String cycleKey) {
        this.cycleKey = cycleKey;
    }

    public String getCycleLabel() {
        return cycleLabel;
    }

    public void setCycleLabel(String cycleLabel) {
        this.cycleLabel = cycleLabel;
    }

    public Integer getClaimedRank() {
        return claimedRank;
    }

    public void setClaimedRank(Integer claimedRank) {
        this.claimedRank = claimedRank;
    }

    public BigDecimal getRewardAmount() {
        return rewardAmount;
    }

    public void setRewardAmount(BigDecimal rewardAmount) {
        this.rewardAmount = rewardAmount;
    }

    public BigDecimal getCyclePoints() {
        return cyclePoints;
    }

    public void setCyclePoints(BigDecimal cyclePoints) {
        this.cyclePoints = cyclePoints;
    }

    public RequestStatus getStatus() {
        return status;
    }

    public void setStatus(RequestStatus status) {
        this.status = status;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getReviewedAt() {
        return reviewedAt;
    }

    public void setReviewedAt(Instant reviewedAt) {
        this.reviewedAt = reviewedAt;
    }

    public User getReviewedBy() {
        return reviewedBy;
    }

    public void setReviewedBy(User reviewedBy) {
        this.reviewedBy = reviewedBy;
    }
}
