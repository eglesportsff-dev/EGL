package com.freefire.tournament.repository;

import com.freefire.tournament.entity.UserScreenshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.Set;

public interface UserScreenshotRepository extends JpaRepository<UserScreenshot, Long> {
    void deleteByUserId(Long userId);

    @Query("SELECT us.userId FROM UserScreenshot us WHERE us.userId IN :userIds")
    Set<Long> findUserIdsWithScreenshot(@Param("userIds") Collection<Long> userIds);
}
