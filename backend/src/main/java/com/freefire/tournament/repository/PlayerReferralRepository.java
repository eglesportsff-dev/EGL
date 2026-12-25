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
        boolean isMasterApproved();
        boolean isMasterRejected();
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
        boolean isMasterApproved();
        boolean isMasterRejected();
        Instant getCreatedAt();
        Instant getReferredLoggedInAt();
        Instant getMasterApprovedAt();
    }

    interface MasterReferralStatsView {
        long getTotalReferrers();
        long getTotalReferrals();
        long getPendingApprovalCount();
        long getLoggedInUnlocked();
        long getReferrerCollectedCount();
        long getRefereeClaimedCount();
        long getRejectedCount();
    }

    interface MasterReferrerGroupView {
        Long getReferrerId();
        String getReferrerUid();
        String getReferrerUsername();
        String getReferrerGameUid();
        long getTotalReferred();
        long getWaitingLoginCount();
        long getPendingApprovalCount();
        long getApprovedPendingCollectCount();
        long getCollectedCount();
        long getRejectedCount();
        Instant getLatestReferralAt();
    }

    boolean existsByReferredId(Long referredUserId);

    @Query("SELECT pr FROM PlayerReferral pr JOIN FETCH pr.referrer JOIN FETCH pr.referred WHERE pr.id = :id")
    Optional<PlayerReferral> findWithUsersById(@Param("id") Long id);

    @Query("SELECT pr FROM PlayerReferral pr JOIN FETCH pr.referrer JOIN FETCH pr.referred WHERE pr.referred.id = :referredUserId")
    Optional<PlayerReferral> findWithUsersByReferredId(@Param("referredUserId") Long referredUserId);

    @Query("SELECT pr FROM PlayerReferral pr JOIN FETCH pr.referrer JOIN FETCH pr.referred " +
           "WHERE pr.referrer.id = :referrerId ORDER BY pr.createdAt DESC")
    List<PlayerReferral> findWithUsersByReferrerId(@Param("referrerId") Long referrerId);

    @Query("SELECT pr.id AS id, r.username AS referredUsername, r.uid AS referredUid, " +
           "pr.referrerRewardAmount AS referrerRewardAmount, pr.referrerCollectAvailable AS referrerCollectAvailable, " +
           "pr.masterApproved AS masterApproved, pr.masterRejected AS masterRejected, " +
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
           "AND pr.masterApproved = true AND pr.masterRejected = false " +
           "AND pr.referrerCollectAvailable = true AND pr.referrerCollected = false")
    int markReferrerCollected(@Param("referralId") Long referralId,
                              @Param("referrerId") Long referrerId,
                              @Param("now") Instant now);

    @Modifying
    @Query("UPDATE PlayerReferral pr SET pr.referrerCollected = true, pr.referrerCollectedAt = :now " +
           "WHERE pr.referrer.id = :referrerId " +
           "AND pr.masterApproved = true AND pr.masterRejected = false " +
           "AND pr.referrerCollectAvailable = true AND pr.referrerCollected = false")
    int markAllReferrerCollected(@Param("referrerId") Long referrerId, @Param("now") Instant now);

    @Query("SELECT COUNT(DISTINCT pr.referrer.id) AS totalReferrers, " +
           "COUNT(pr) AS totalReferrals, " +
           "COALESCE(SUM(CASE WHEN pr.referredLoggedInAt IS NOT NULL AND pr.masterApproved = false AND pr.masterRejected = false AND pr.referrerCollected = false THEN 1 ELSE 0 END), 0) AS pendingApprovalCount, " +
           "COALESCE(SUM(CASE WHEN pr.masterApproved = true AND pr.masterRejected = false AND pr.referrerCollected = false THEN 1 ELSE 0 END), 0) AS loggedInUnlocked, " +
           "COALESCE(SUM(CASE WHEN pr.referrerCollected = true THEN 1 ELSE 0 END), 0) AS referrerCollectedCount, " +
           "COALESCE(SUM(CASE WHEN pr.refereeClaimed = true THEN 1 ELSE 0 END), 0) AS refereeClaimedCount, " +
           "COALESCE(SUM(CASE WHEN pr.masterRejected = true THEN 1 ELSE 0 END), 0) AS rejectedCount " +
           "FROM PlayerReferral pr")
    MasterReferralStatsView summarizeMasterReferrals();

    @Query(value = "SELECT ref.id AS referrerId, ref.uid AS referrerUid, ref.username AS referrerUsername, ref.gameUid AS referrerGameUid, " +
           "COUNT(pr) AS totalReferred, " +
           "COALESCE(SUM(CASE WHEN pr.referredLoggedInAt IS NULL AND pr.masterApproved = false AND pr.masterRejected = false AND pr.referrerCollected = false THEN 1 ELSE 0 END), 0) AS waitingLoginCount, " +
           "COALESCE(SUM(CASE WHEN pr.referredLoggedInAt IS NOT NULL AND pr.masterApproved = false AND pr.masterRejected = false AND pr.referrerCollected = false THEN 1 ELSE 0 END), 0) AS pendingApprovalCount, " +
           "COALESCE(SUM(CASE WHEN pr.masterApproved = true AND pr.masterRejected = false AND pr.referrerCollected = false THEN 1 ELSE 0 END), 0) AS approvedPendingCollectCount, " +
           "COALESCE(SUM(CASE WHEN pr.referrerCollected = true THEN 1 ELSE 0 END), 0) AS collectedCount, " +
           "COALESCE(SUM(CASE WHEN pr.masterRejected = true THEN 1 ELSE 0 END), 0) AS rejectedCount, " +
           "MAX(pr.createdAt) AS latestReferralAt " +
           "FROM PlayerReferral pr JOIN pr.referrer ref " +
           "WHERE (:search = '' " +
           "  OR LOWER(ref.username) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(ref.uid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(COALESCE(ref.gameUid, '')) LIKE LOWER(CONCAT('%', :search, '%'))) " +
           "AND (:filter = 'ALL' " +
           "  OR (:filter = 'PENDING_APPROVAL' AND EXISTS (SELECT 1 FROM PlayerReferral sub WHERE sub.referrer.id = ref.id AND sub.referredLoggedInAt IS NOT NULL AND sub.masterApproved = false AND sub.masterRejected = false AND sub.referrerCollected = false)) " +
           "  OR (:filter = 'WAITING' AND EXISTS (SELECT 1 FROM PlayerReferral sub WHERE sub.referrer.id = ref.id AND sub.referredLoggedInAt IS NULL AND sub.masterApproved = false AND sub.masterRejected = false AND sub.referrerCollected = false)) " +
           "  OR (:filter = 'READY' AND EXISTS (SELECT 1 FROM PlayerReferral sub WHERE sub.referrer.id = ref.id AND sub.masterApproved = true AND sub.masterRejected = false AND sub.referrerCollected = false)) " +
           "  OR (:filter = 'COLLECTED' AND EXISTS (SELECT 1 FROM PlayerReferral sub WHERE sub.referrer.id = ref.id AND sub.referrerCollected = true))) " +
           "GROUP BY ref.id, ref.uid, ref.username, ref.gameUid " +
           "ORDER BY SUM(CASE WHEN pr.referredLoggedInAt IS NOT NULL AND pr.masterApproved = false AND pr.masterRejected = false AND pr.referrerCollected = false THEN 1 ELSE 0 END) DESC, MAX(pr.createdAt) DESC",
           countQuery = "SELECT COUNT(DISTINCT ref.id) FROM PlayerReferral pr JOIN pr.referrer ref " +
           "WHERE (:search = '' " +
           "  OR LOWER(ref.username) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(ref.uid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(COALESCE(ref.gameUid, '')) LIKE LOWER(CONCAT('%', :search, '%'))) " +
           "AND (:filter = 'ALL' " +
           "  OR (:filter = 'PENDING_APPROVAL' AND EXISTS (SELECT 1 FROM PlayerReferral sub WHERE sub.referrer.id = ref.id AND sub.referredLoggedInAt IS NOT NULL AND sub.masterApproved = false AND sub.masterRejected = false AND sub.referrerCollected = false)) " +
           "  OR (:filter = 'WAITING' AND EXISTS (SELECT 1 FROM PlayerReferral sub WHERE sub.referrer.id = ref.id AND sub.referredLoggedInAt IS NULL AND sub.masterApproved = false AND sub.masterRejected = false AND sub.referrerCollected = false)) " +
           "  OR (:filter = 'READY' AND EXISTS (SELECT 1 FROM PlayerReferral sub WHERE sub.referrer.id = ref.id AND sub.masterApproved = true AND sub.masterRejected = false AND sub.referrerCollected = false)) " +
           "  OR (:filter = 'COLLECTED' AND EXISTS (SELECT 1 FROM PlayerReferral sub WHERE sub.referrer.id = ref.id AND sub.referrerCollected = true)))")
    Page<MasterReferrerGroupView> findMasterReferrerGroups(@Param("filter") String filter,
                                                           @Param("search") String search,
                                                           Pageable pageable);

    @Query("SELECT pr.id AS id, pr.referralCodeUsed AS referralCodeUsed, " +
           "ref.id AS referrerId, ref.uid AS referrerUid, ref.username AS referrerUsername, ref.gameUid AS referrerGameUid, " +
           "r.id AS referredId, r.uid AS referredUid, r.username AS referredUsername, r.gameUid AS referredGameUid, " +
           "pr.refereeRewardAmount AS refereeRewardAmount, pr.refereeClaimed AS refereeClaimed, " +
           "pr.referrerRewardAmount AS referrerRewardAmount, pr.referrerCollectAvailable AS referrerCollectAvailable, " +
           "pr.referrerCollected AS referrerCollected, pr.masterApproved AS masterApproved, " +
           "pr.masterRejected AS masterRejected, pr.createdAt AS createdAt, " +
           "pr.referredLoggedInAt AS referredLoggedInAt, pr.masterApprovedAt AS masterApprovedAt " +
           "FROM PlayerReferral pr JOIN pr.referrer ref JOIN pr.referred r " +
           "WHERE ref.id = :referrerId " +
           "ORDER BY CASE " +
           "  WHEN pr.referredLoggedInAt IS NOT NULL AND pr.masterApproved = false AND pr.masterRejected = false AND pr.referrerCollected = false THEN 0 " +
           "  WHEN pr.referredLoggedInAt IS NULL AND pr.masterApproved = false AND pr.masterRejected = false AND pr.referrerCollected = false THEN 1 " +
           "  WHEN pr.masterApproved = true AND pr.referrerCollected = false THEN 2 " +
           "  WHEN pr.referrerCollected = true THEN 3 " +
           "  ELSE 4 END ASC, pr.createdAt DESC")
    List<MasterReferralSheetView> findMasterReferralsByReferrer(@Param("referrerId") Long referrerId);

    @Query("SELECT pr.id AS id, pr.referralCodeUsed AS referralCodeUsed, " +
           "ref.id AS referrerId, ref.uid AS referrerUid, ref.username AS referrerUsername, ref.gameUid AS referrerGameUid, " +
           "r.id AS referredId, r.uid AS referredUid, r.username AS referredUsername, r.gameUid AS referredGameUid, " +
           "pr.refereeRewardAmount AS refereeRewardAmount, pr.refereeClaimed AS refereeClaimed, " +
           "pr.referrerRewardAmount AS referrerRewardAmount, pr.referrerCollectAvailable AS referrerCollectAvailable, " +
           "pr.referrerCollected AS referrerCollected, pr.masterApproved AS masterApproved, " +
           "pr.masterRejected AS masterRejected, pr.createdAt AS createdAt, " +
           "pr.referredLoggedInAt AS referredLoggedInAt, pr.masterApprovedAt AS masterApprovedAt " +
           "FROM PlayerReferral pr JOIN pr.referrer ref JOIN pr.referred r " +
           "WHERE (:status = 'ALL' " +
           "  OR (:status = 'PENDING_APPROVAL' AND pr.referredLoggedInAt IS NOT NULL AND pr.masterApproved = false AND pr.masterRejected = false AND pr.referrerCollected = false) " +
           "  OR (:status = 'WAITING' AND pr.referredLoggedInAt IS NULL AND pr.masterApproved = false AND pr.masterRejected = false AND pr.referrerCollected = false) " +
           "  OR (:status = 'READY' AND pr.masterApproved = true AND pr.masterRejected = false AND pr.referrerCollected = false) " +
           "  OR (:status = 'COLLECTED' AND pr.referrerCollected = true) " +
           "  OR (:status = 'REJECTED' AND pr.masterRejected = true)) " +
           "AND (:search = '' " +
           "  OR LOWER(ref.username) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(ref.uid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(COALESCE(ref.gameUid, '')) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(r.username) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(r.uid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(COALESCE(r.gameUid, '')) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(pr.referralCodeUsed) LIKE LOWER(CONCAT('%', :search, '%'))) " +
           "ORDER BY CASE " +
           "  WHEN pr.referredLoggedInAt IS NOT NULL AND pr.masterApproved = false AND pr.masterRejected = false AND pr.referrerCollected = false THEN 0 " +
           "  ELSE 1 END ASC, pr.createdAt DESC")
    Page<MasterReferralSheetView> findMasterReferralSheet(@Param("status") String status,
                                                          @Param("search") String search,
                                                          Pageable pageable);
}

