package com.freefire.tournament.repository;

import com.freefire.tournament.entity.UserScreenshot;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserScreenshotRepository extends JpaRepository<UserScreenshot, Long> {
    void deleteByUserId(Long userId);
}
