package com.freefire.tournament.repository;

import com.freefire.tournament.entity.DailyTaskClaim;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public interface DailyTaskClaimRepository extends JpaRepository<DailyTaskClaim, Long> {
    interface TaskBreakdownView {
        String getTaskKey();
        long getClaimCount();
        BigDecimal getTotalAmount();
    }

    List<DailyTaskClaim> findByUserIdAndClaimDate(Long userId, String claimDate);

    boolean existsByUserIdAndClaimDateAndTaskKey(Long userId, String claimDate, String taskKey);

    @Query("SELECT COALESCE(SUM(c.rewardAmount), 0) FROM DailyTaskClaim c WHERE c.claimedAt >= :start AND c.claimedAt < :end")
    BigDecimal sumRewardBetween(@Param("start") Instant start, @Param("end") Instant end);

    @Query("SELECT COUNT(c) FROM DailyTaskClaim c WHERE c.claimedAt >= :start AND c.claimedAt < :end")
    long countClaimedBetween(@Param("start") Instant start, @Param("end") Instant end);

    @Query("""
            SELECT c.taskKey AS taskKey, COUNT(c) AS claimCount, COALESCE(SUM(c.rewardAmount), 0) AS totalAmount
            FROM DailyTaskClaim c
            WHERE c.claimedAt >= :start AND c.claimedAt < :end
            GROUP BY c.taskKey
            """)
    List<TaskBreakdownView> summarizeByTaskBetween(@Param("start") Instant start, @Param("end") Instant end);
}
