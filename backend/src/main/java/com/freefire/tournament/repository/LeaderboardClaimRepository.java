package com.freefire.tournament.repository;

import com.freefire.tournament.entity.LeaderboardClaimRequest;
import com.freefire.tournament.entity.RequestStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.Optional;

public interface LeaderboardClaimRepository extends JpaRepository<LeaderboardClaimRequest, Long> {
    @Query("SELECT lc FROM LeaderboardClaimRequest lc JOIN FETCH lc.user WHERE lc.id = :id")
    Optional<LeaderboardClaimRequest> findWithUserById(@Param("id") Long id);

    Optional<LeaderboardClaimRequest> findTopByUserIdAndCycleKeyOrderByCreatedAtDesc(Long userId, String cycleKey);

    boolean existsByUserIdAndCycleKeyAndStatusIn(Long userId, String cycleKey, Collection<RequestStatus> statuses);

    boolean existsByCycleKeyAndClaimedRankAndStatusIn(String cycleKey, Integer claimedRank, Collection<RequestStatus> statuses);

    long countByStatus(RequestStatus status);

    @Query("""
            SELECT COALESCE(SUM(lc.rewardAmount), 0) FROM LeaderboardClaimRequest lc
            WHERE lc.status = :status
              AND COALESCE(lc.reviewedAt, lc.createdAt) >= :start
              AND COALESCE(lc.reviewedAt, lc.createdAt) < :end
            """)
    BigDecimal sumByStatusBetween(@Param("status") RequestStatus status, @Param("start") Instant start, @Param("end") Instant end);

    @Query("""
            SELECT COUNT(lc) FROM LeaderboardClaimRequest lc
            WHERE lc.status = :status
              AND COALESCE(lc.reviewedAt, lc.createdAt) >= :start
              AND COALESCE(lc.reviewedAt, lc.createdAt) < :end
            """)
    long countByStatusBetween(@Param("status") RequestStatus status, @Param("start") Instant start, @Param("end") Instant end);

    @Query(value = "SELECT lc FROM LeaderboardClaimRequest lc JOIN FETCH lc.user u " +
           "WHERE (:status IS NULL OR lc.status = :status) " +
           "ORDER BY lc.createdAt DESC",
           countQuery = "SELECT COUNT(lc) FROM LeaderboardClaimRequest lc WHERE (:status IS NULL OR lc.status = :status)")
    Page<LeaderboardClaimRequest> findAllForMaster(@Param("status") RequestStatus status, Pageable pageable);
}
