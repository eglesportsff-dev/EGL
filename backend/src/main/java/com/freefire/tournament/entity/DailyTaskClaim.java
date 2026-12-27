package com.freefire.tournament.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(
        name = "daily_task_claims",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_daily_task_claim_user_date_key",
                columnNames = { "user_id", "claim_date", "task_key" }
        ),
        indexes = {
                @Index(name = "idx_daily_task_claims_claimed_at", columnList = "claimed_at"),
                @Index(name = "idx_daily_task_claims_user_date", columnList = "user_id,claim_date")
        }
)
public class DailyTaskClaim {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "claim_date", nullable = false, length = 10)
    private String claimDate;

    @Column(name = "task_key", nullable = false, length = 32)
    private String taskKey;

    @Column(name = "reward_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal rewardAmount;

    @Column(name = "claimed_at", nullable = false)
    private Instant claimedAt = Instant.now();

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getClaimDate() {
        return claimDate;
    }

    public void setClaimDate(String claimDate) {
        this.claimDate = claimDate;
    }

    public String getTaskKey() {
        return taskKey;
    }

    public void setTaskKey(String taskKey) {
        this.taskKey = taskKey;
    }

    public BigDecimal getRewardAmount() {
        return rewardAmount;
    }

    public void setRewardAmount(BigDecimal rewardAmount) {
        this.rewardAmount = rewardAmount;
    }

    public Instant getClaimedAt() {
        return claimedAt;
    }

    public void setClaimedAt(Instant claimedAt) {
        this.claimedAt = claimedAt;
    }
}
