package com.freefire.tournament.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
        name = "reward_wheel_spins",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_reward_wheel_user_date",
                columnNames = { "user_id", "spin_date" }
        ),
        indexes = {
                @Index(name = "idx_reward_wheel_spun_at", columnList = "spun_at"),
                @Index(name = "idx_reward_wheel_user_date", columnList = "user_id,spin_date")
        }
)
public class RewardWheelSpin {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "spin_date", nullable = false, length = 10)
    private String spinDate;

    @Column(name = "stars_won", nullable = false)
    private int starsWon;

    @Column(name = "spun_at", nullable = false)
    private Instant spunAt = Instant.now();

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getSpinDate() {
        return spinDate;
    }

    public void setSpinDate(String spinDate) {
        this.spinDate = spinDate;
    }

    public int getStarsWon() {
        return starsWon;
    }

    public void setStarsWon(int starsWon) {
        this.starsWon = starsWon;
    }

    public Instant getSpunAt() {
        return spunAt;
    }

    public void setSpunAt(Instant spunAt) {
        this.spunAt = spunAt;
    }
}
