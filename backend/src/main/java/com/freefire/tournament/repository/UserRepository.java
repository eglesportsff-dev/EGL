package com.freefire.tournament.repository;

import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    interface UserAuthView {
        String getEmail();
        String getPasswordHash();
        boolean isEmailVerified();
        Role getRole();
    }

    interface UserPlayerSummaryView {
        Long getId();
        String getUsername();
        String getGameUid();
        BigDecimal getWinningPoints();
        Instant getLastActivityAt();
    }

    interface UserLeaderboardView {
        Long getId();
        String getUid();
        String getUsername();
        String getGameUid();
        BigDecimal getWinningPoints();
    }

    interface UserCycleLeaderboardView {
        Long getId();
        String getUid();
        String getUsername();
        String getGameUid();
        BigDecimal getCyclePoints();
        BigDecimal getTotalWinningPoints();
    }

    interface CollabCodeStatsView {
        String getReferralCode();
        long getTotalUsers();
        long getLoggedInUsers();
        long getLast1DayUsers();
        long getLast7DaysUsers();
        long getLast30DaysUsers();
    }

    interface CollabReferredUserView {
        Long getId();
        String getUid();
        String getUsername();
        String getGameUid();
        String getReferredPromoCode();
        boolean isLoggedInOnce();
        Instant getCreatedAt();
        Instant getLastLoginAt();
    }

    interface MasterPlayerStatsView {
        long getTotalPlayers();
        long getActive7dCount();
        long getInactive7dCount();
        long getInactive15dCount();
        long getInactive30dCount();
        long getNeverLoggedInCount();
    }

    interface MasterManagedPlayerView {
        Long getId();
        String getUid();
        String getUsername();
        String getGameUid();
        String getEmail();
        BigDecimal getWalletBalance();
        BigDecimal getWinningPoints();
        boolean isEmailVerified();
        boolean isLoggedInOnce();
        Instant getCreatedAt();
        Instant getLastLoginAt();
        Instant getLastActivityAt();
    }

    Optional<User> findByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.id = :id")
    Optional<User> findLockedById(@Param("id") Long id);

    @Query("SELECT u.email AS email, u.passwordHash AS passwordHash, u.emailVerified AS emailVerified, u.role AS role FROM User u WHERE u.email = :email")
    Optional<UserAuthView> findAuthViewByEmail(@Param("email") String email);

    @Query("SELECT u.email FROM User u WHERE u.id = :id")
    Optional<String> findEmailById(@Param("id") Long id);

    Optional<User> findByUid(String uid);
    Optional<User> findByUidIgnoreCase(String uid);
    Optional<User> findByGameUid(String gameUid);
    Optional<User> findByGameUidIgnoreCase(String gameUid);
    Optional<User> findByUsernameIgnoreCase(String username);
    boolean existsByEmail(String email);
    boolean existsByGameUid(String gameUid);
    long countByRole(Role role);
    List<User> findByRole(Role role);
    Page<User> findByRoleOrderByCreatedAtDesc(Role role, Pageable pageable);
    List<User> findByRoleOrderByWinningPointsDesc(Role role, Pageable pageable);

    @Query("SELECT u.id AS id, u.uid AS uid, u.username AS username, u.gameUid AS gameUid, u.winningPoints AS winningPoints " +
           "FROM User u WHERE u.role = :role AND u.winningPoints > 0 ORDER BY u.winningPoints DESC")
    List<UserLeaderboardView> findLeaderboardRows(@Param("role") Role role, Pageable pageable);

    @Query("SELECT u.id AS id, u.uid AS uid, u.username AS username, u.gameUid AS gameUid, " +
           "u.cycleWinningPoints AS cyclePoints, u.winningPoints AS totalWinningPoints " +
           "FROM User u WHERE u.role = :role AND u.pointsCycleKey = :cycleKey AND u.cycleWinningPoints > 0 " +
           "ORDER BY u.cycleWinningPoints DESC, u.winningPoints DESC, u.id ASC")
    List<UserCycleLeaderboardView> findCycleLeaderboardRows(@Param("role") Role role,
                                                          @Param("cycleKey") String cycleKey,
                                                          Pageable pageable);

    @Query("SELECT u.id AS id, u.username AS username, u.gameUid AS gameUid, u.winningPoints AS winningPoints, u.lastActivityAt AS lastActivityAt " +
           "FROM User u WHERE u.role = :role AND u.id <> :excludeId " +
           "AND (:search = '' OR LOWER(u.username) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(u.gameUid) LIKE LOWER(CONCAT('%', :search, '%'))) " +
           "ORDER BY u.lastActivityAt DESC NULLS LAST")
    Page<UserPlayerSummaryView> findPlayerSummaries(@Param("role") Role role,
                                                    @Param("excludeId") Long excludeId,
                                                    @Param("search") String search,
                                                    Pageable pageable);

    @Query("SELECT u FROM User u WHERE u.role = :role AND u.id <> :excludeId " +
           "AND (:search = '' OR LOWER(u.username) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(u.gameUid) LIKE LOWER(CONCAT('%', :search, '%'))) " +
           "ORDER BY u.lastActivityAt DESC NULLS LAST")
    Page<User> findPlayers(@Param("role") Role role,
                          @Param("excludeId") Long excludeId,
                          @Param("search") String search,
                          Pageable pageable);

    @Modifying
    @Query("UPDATE User u SET u.lastActivityAt = :now WHERE u.id = :userId")
    int updateLastActivityAt(@Param("userId") Long userId, @Param("now") Instant now);

    @Query("SELECT UPPER(u.referredPromoCode) AS referralCode, " +
           "COUNT(u) AS totalUsers, " +
           "COALESCE(SUM(CASE WHEN u.loggedInOnce = true THEN 1 ELSE 0 END), 0) AS loggedInUsers, " +
           "COALESCE(SUM(CASE WHEN u.createdAt >= :since1d THEN 1 ELSE 0 END), 0) AS last1DayUsers, " +
           "COALESCE(SUM(CASE WHEN u.createdAt >= :since7d THEN 1 ELSE 0 END), 0) AS last7DaysUsers, " +
           "COALESCE(SUM(CASE WHEN u.createdAt >= :since30d THEN 1 ELSE 0 END), 0) AS last30DaysUsers " +
           "FROM User u " +
           "WHERE u.role = :role AND u.referredPromoCode IS NOT NULL " +
           "GROUP BY UPPER(u.referredPromoCode)")
    List<CollabCodeStatsView> summarizeCollabStats(@Param("role") Role role,
                                                   @Param("since1d") Instant since1d,
                                                   @Param("since7d") Instant since7d,
                                                   @Param("since30d") Instant since30d);

    @Query("SELECT u.id AS id, u.uid AS uid, u.username AS username, u.gameUid AS gameUid, " +
           "u.referredPromoCode AS referredPromoCode, u.loggedInOnce AS loggedInOnce, " +
           "u.createdAt AS createdAt, u.lastLoginAt AS lastLoginAt " +
           "FROM User u " +
           "WHERE u.role = :role " +
           "AND ((:code = '' AND u.referredPromoCode IS NOT NULL) OR UPPER(u.referredPromoCode) = :code) " +
           "AND u.createdAt >= :since " +
           "AND (:search = '' OR LOWER(u.username) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "     OR LOWER(u.uid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "     OR LOWER(u.gameUid) LIKE LOWER(CONCAT('%', :search, '%'))) " +
           "ORDER BY u.createdAt DESC")
    Page<CollabReferredUserView> findReferredUsers(@Param("role") Role role,
                                                   @Param("code") String code,
                                                   @Param("since") Instant since,
                                                   @Param("search") String search,
                                                   Pageable pageable);

    @Query("SELECT COUNT(u) AS totalPlayers, " +
           "COALESCE(SUM(CASE WHEN u.loggedInOnce = true AND COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) >= :cutoff7d THEN 1 ELSE 0 END), 0) AS active7dCount, " +
           "COALESCE(SUM(CASE WHEN COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) < :cutoff7d THEN 1 ELSE 0 END), 0) AS inactive7dCount, " +
           "COALESCE(SUM(CASE WHEN COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) < :cutoff15d THEN 1 ELSE 0 END), 0) AS inactive15dCount, " +
           "COALESCE(SUM(CASE WHEN COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) < :cutoff30d THEN 1 ELSE 0 END), 0) AS inactive30dCount, " +
           "COALESCE(SUM(CASE WHEN u.loggedInOnce = false THEN 1 ELSE 0 END), 0) AS neverLoggedInCount " +
           "FROM User u WHERE u.role = :role")
    MasterPlayerStatsView summarizeMasterPlayers(@Param("role") Role role,
                                                 @Param("cutoff7d") Instant cutoff7d,
                                                 @Param("cutoff15d") Instant cutoff15d,
                                                 @Param("cutoff30d") Instant cutoff30d);

    @Query("SELECT u.id AS id, u.uid AS uid, u.username AS username, u.gameUid AS gameUid, u.email AS email, " +
           "u.walletBalance AS walletBalance, u.winningPoints AS winningPoints, " +
           "u.emailVerified AS emailVerified, u.loggedInOnce AS loggedInOnce, " +
           "u.createdAt AS createdAt, u.lastLoginAt AS lastLoginAt, u.lastActivityAt AS lastActivityAt " +
           "FROM User u WHERE u.role = :role " +
           "AND (:filter = 'ALL' " +
           "  OR (:filter = 'INACTIVE_7D' AND COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) < :cutoff7d) " +
           "  OR (:filter = 'INACTIVE_15D' AND COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) < :cutoff15d) " +
           "  OR (:filter = 'INACTIVE_30D' AND COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) < :cutoff30d) " +
           "  OR (:filter = 'NEVER_LOGGED_IN' AND u.loggedInOnce = false) " +
           "  OR (:filter = 'ACTIVE' AND u.loggedInOnce = true AND COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) >= :cutoff7d)) " +
           "AND (:search = '' " +
           "  OR LOWER(u.username) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(u.uid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(COALESCE(u.gameUid, '')) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(u.email) LIKE LOWER(CONCAT('%', :search, '%'))) " +
           "ORDER BY COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) ASC")
    Page<MasterManagedPlayerView> findMasterPlayersOldestFirst(@Param("role") Role role,
                                                               @Param("filter") String filter,
                                                               @Param("cutoff7d") Instant cutoff7d,
                                                               @Param("cutoff15d") Instant cutoff15d,
                                                               @Param("cutoff30d") Instant cutoff30d,
                                                               @Param("search") String search,
                                                               Pageable pageable);

    @Query("SELECT u.id AS id, u.uid AS uid, u.username AS username, u.gameUid AS gameUid, u.email AS email, " +
           "u.walletBalance AS walletBalance, u.winningPoints AS winningPoints, " +
           "u.emailVerified AS emailVerified, u.loggedInOnce AS loggedInOnce, " +
           "u.createdAt AS createdAt, u.lastLoginAt AS lastLoginAt, u.lastActivityAt AS lastActivityAt " +
           "FROM User u WHERE u.role = :role " +
           "AND (:filter = 'ALL' " +
           "  OR (:filter = 'ACTIVE' AND u.loggedInOnce = true AND COALESCE(u.lastActivityAt, u.lastLoginAt, u.createdAt) >= :cutoff7d)) " +
           "AND (:search = '' " +
           "  OR LOWER(u.username) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(u.uid) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(COALESCE(u.gameUid, '')) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "  OR LOWER(u.email) LIKE LOWER(CONCAT('%', :search, '%'))) " +
           "ORDER BY u.createdAt DESC")
    Page<MasterManagedPlayerView> findMasterPlayersNewestFirst(@Param("role") Role role,
                                                               @Param("filter") String filter,
                                                               @Param("cutoff7d") Instant cutoff7d,
                                                               @Param("search") String search,
                                                               Pageable pageable);
}
