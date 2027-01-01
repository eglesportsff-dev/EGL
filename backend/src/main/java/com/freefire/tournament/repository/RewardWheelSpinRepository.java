package com.freefire.tournament.repository;

import com.freefire.tournament.entity.RewardWheelSpin;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface RewardWheelSpinRepository extends JpaRepository<RewardWheelSpin, Long> {
    Optional<RewardWheelSpin> findByUserIdAndSpinDate(Long userId, String spinDate);

    boolean existsByUserIdAndSpinDate(Long userId, String spinDate);

    @Query("SELECT COALESCE(SUM(r.starsWon), 0) FROM RewardWheelSpin r")
    long sumAllStarsDistributed();

    @Query("SELECT COALESCE(SUM(r.starsWon), 0) FROM RewardWheelSpin r WHERE r.spunAt >= :start AND r.spunAt < :end")
    long sumStarsBetween(@Param("start") Instant start, @Param("end") Instant end);

    @Query("SELECT COUNT(r) FROM RewardWheelSpin r WHERE r.spunAt >= :start AND r.spunAt < :end")
    long countSpinsBetween(@Param("start") Instant start, @Param("end") Instant end);
}
