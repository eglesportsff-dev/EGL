package com.freefire.tournament.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "lobby_point_rules")
public class LobbyPointRule {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "min_total_points", nullable = false, precision = 12, scale = 2)
    private BigDecimal minTotalPoints;

    @Column(name = "min_entry_fee", nullable = false, precision = 12, scale = 2)
    private BigDecimal minEntryFee;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public Long getId() {
        return id;
    }

    public BigDecimal getMinTotalPoints() {
        return minTotalPoints;
    }

    public void setMinTotalPoints(BigDecimal minTotalPoints) {
        this.minTotalPoints = minTotalPoints;
    }

    public BigDecimal getMinEntryFee() {
        return minEntryFee;
    }

    public void setMinEntryFee(BigDecimal minEntryFee) {
        this.minEntryFee = minEntryFee;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
