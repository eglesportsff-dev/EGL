package com.freefire.tournament.repository;

import com.freefire.tournament.entity.PlayerReferral;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface PlayerReferralRepository extends JpaRepository<PlayerReferral, Long> {
    interface PlayerReferralListView {
        Long getId();
        String getReferredUsername();
        String getReferredUid();
        BigDecimal getReferrerRewardAmount();
        boolean isReferrerCollectAvailable();
        boolean isReferrerCollected();
        Instant getCreatedAt();
        Instant getReferredLoggedInAt();
        Instant getReferrerCollectedAt();
    }

    interface WelcomeReferralView {
        Long getId();
        String getReferrerUsername();
        BigDecimal getRefereeRewardAmount();
        boolean isRefereeClaimAvailable();
        boolean isRefereeClaimed();
    }

    interface MasterReferralSheetView {
        Long getId();
        String getReferralCodeUsed();
        Long getReferrerId();
        String getReferrerUid();
        String getReferrerUsername();
        String getReferrerGameUid();
        Long getReferredId();
        String getReferredUid();
        String getReferredUsername();
        String getReferredGameUid();
        BigDecimal getRefereeRewardAmount();
        boolean isRefereeClaimed();
        BigDecimal getReferrerRewardAmount();
        boolean isReferrerCollectAvailable();
        boolean isReferrerCollected();
        Instant getCreatedAt();
        Instant getReferredLoggedInAt();
    }

    interface MasterReferralStatsView {
        long getTotalReferrals();
        long getLoggedInUnlocked();
        long getReferrerCollectedCount();
        long getRefereeClaimedCount();
    }

    boolean existsByReferredId(Long referredUserId);

    @Query("SELECT pr FROM PlayerReferral pr JOIN FETCH pr.referrer JOIN FETCH pr.referred WHERE pr.referred.id = :referredUserId")
    Optional<PlayerReferral> findWithUsersByReferredId(@Param("referredUserId") Long referredUserId);

    @Query("SELECT pr.id AS id, r.username AS referredUsername, r.uid AS referredUid, " +
           "pr.referrerRewardAmount AS referrerRewardAmount, pr.referrerCollectAvailable AS referrerCollectAvailable, " +
           "pr.referrerCollected AS referrerCollected, pr.createdAt AS createdAt, " +
           "pr.referredLoggedInAt AS referredLoggedInAt, pr.referrerCollectedAt AS referrerCollectedAt " +
           "FROM PlayerReferral pr JOIN pr.referred r " +
           "WHERE pr.referrer.id = :referrerId ORDER BY pr.createdAt DESC")
    List<PlayerReferralListView> findPlayerReferrals(@Param("referrerId") Long referrerId);

    @Query("SELECT pr.id AS id, ref.username AS referrerUsername, pr.refereeRewardAmount AS refereeRewardAmount, " +
           "pr.refereeClaimAvailable AS refereeClaimAvailable, pr.refereeClaimed AS refereeClaimed " +
           "FROM PlayerReferral pr JOIN pr.referrer ref WHERE pr.referred.id = :userId")
    Optional<WelcomeReferralView> findWelcomeReferral(@Param("userId") Long userId);

    @Modifying
    @Query("UPDATE PlayerReferral pr SET pr.refereeClaimed = true, pr.refereeClaimedAt = :now " +
           "WHERE pr.referred.id = :userId AND pr.refereeClaimAvailable = true AND pr.refereeClaimed = false")
    int markWelcomeClaimed(@Param("userId") Long userId, @Param("now") Instant now);

    @Modifying
    @Query("UPDATE PlayerReferral pr SET pr.referrerCollected = true, pr.referrerCollectedAt = :now " +
           "WHERE pr.id = :referralId AND pr.referrer.id = :referrerId " +
           "AND pr.referrerCollectAvailable = true AND pr.referrerCollected = false")
    int markReferrerCollected(@Param("referralId") Long referralId,
                              @Param("referrerId") Long referrerId,
                              @Param("now") Instant now);

    @Modifying
    @Query("UPDATE PlayerReferral pr SET pr.referrerCollected = true, pr.referrerCollectedAt = :now " +
           "WHERE pr.referrer.id = :referrerId AND pr.referrerCollectAvailable = true AND pr.referrerCollected = false")
    int markAllReferrerCollected(@Param("referrerId") Long referrerId, @Param("now") Instant now);

    @Query("SELECT COUNT(pr) AS totalReferrals, " +
           "COALESCE(SUM(CASE WHEN pr.referrerCollectAvailable = true THEN 1 ELSE 0 END), 0) AS loggedInUnlocked, " +
           "COALESCE(SUM(CASE WHEN pr.referrerCollected = true THEN 1 ELSE 0 END), 0) AS referrerCollectedCount, " +
           "COALESCE(SUM(CASE WHEN pr.refereeClaimed = true THEN 1 ELSE 0 END), 0) AS refereeClaimedCount " +
           "FROM PlayerReferral pr")
    MasterReferralStatsView summarizeMasterReferrals();

    @Query("SELECT pr.id AS id, pr.referralCodeUsed AS referralCodeUsed, " +
           "ref.id AS referrerId, ref.uid AS referrerUid, ref.username AS referrerUsername, ref.gameUid AS referrerGameUid, " +
           "r.id AS referredId, r.uid AS referredUid, r.username AS referredUsername, r.gameUid AS referredGameUid, " +
           "pr.refereeRewardAmount AS refereeRewardAmount, pr.refereeClaimed AS refereeClaimed, " +
           "pr.referrerRewardAmount AS referrerRewardAmount, pr.referrerCollectAvailable AS referrerCollectAvailable, " +
           "pr.referrerCollected AS referrerCollected, pr.createdAt AS createdAt, pr.referredLoggedInAt AS referredLoggedInAt " +
           "FROM PlayerReferral pr JOIN pr.referrer ref JOIN pr.referred r " +
           "WHERE (:status = 'ALL' " +
           "  OR (:status = 'WAITING' AND pr.referrerCollectAvailable = false) " +
           "  OR (:status = 'READY' AND pr.referrerCollectAvailable = true AND pr.referrerCollected = false) " +
           "  OR (:status = 'COLLECTED' AND pr.referrerCollected = true)) " +
           "AND (:search = '' " +
           "  OR LOWER(ref.username) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(ref.uid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(ref.gameUid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(r.username) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(r.uid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(r.gameUid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(pr.referralCodeUsed) LIKE LOWER(CONCAT('%', :search, '%'))) " +
           "ORDER BY pr.createdAt DESC")
    Page<MasterReferralSheetView> findMasterReferralSheet(@Param("status") String status,
                                                          @Param("search") String search,
                                                          Pageable pageable);
}
