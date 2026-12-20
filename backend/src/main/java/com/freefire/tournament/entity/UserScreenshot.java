package com.freefire.tournament.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "user_screenshots")
public class UserScreenshot {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "screenshot_url", columnDefinition = "text", nullable = false)
    private String screenshotUrl;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UserScreenshot() {
    }

    public UserScreenshot(Long userId, String screenshotUrl) {
        this.userId = userId;
        this.screenshotUrl = screenshotUrl;
        this.updatedAt = Instant.now();
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getScreenshotUrl() {
        return screenshotUrl;
    }

    public void setScreenshotUrl(String screenshotUrl) {
        this.screenshotUrl = screenshotUrl;
        this.updatedAt = Instant.now();
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
