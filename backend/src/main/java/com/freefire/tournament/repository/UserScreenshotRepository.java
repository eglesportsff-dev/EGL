package com.freefire.tournament.repository;

import com.freefire.tournament.entity.UserScreenshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Set;

public interface UserScreenshotRepository extends JpaRepository<UserScreenshot, Long> {
    interface ScreenshotSizeView {
        Long getUserId();
        Long getCharLength();
    }

    void deleteByUserId(Long userId);

    @Query("SELECT us.userId FROM UserScreenshot us WHERE us.userId IN :userIds")
    Set<Long> findUserIdsWithScreenshot(@Param("userIds") Collection<Long> userIds);

    @Query("SELECT us.userId AS userId, LENGTH(us.screenshotUrl) AS charLength FROM UserScreenshot us WHERE us.userId IN :userIds")
    List<ScreenshotSizeView> findScreenshotSizes(@Param("userIds") Collection<Long> userIds);
}
