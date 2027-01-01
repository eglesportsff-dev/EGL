package com.freefire.tournament.dto;

import com.freefire.tournament.entity.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public class AppDtos {
        public record MatchSummary(Long id, String title, GameType gameType, MatchVariant variant, BigDecimal entryFee,
                        BigDecimal firstReward, BigDecimal secondReward, BigDecimal thirdReward,
                        BigDecimal fourthReward, BigDecimal fifthReward, BigDecimal perKillReward,
                        Integer roomSize, Instant matchTime, Instant registerBefore, boolean registrationOpen,
                        boolean active,
                        boolean teamOnly,
                        long currentParticipants, int seatsLeft, long pendingInvites) {
        }

        public record RegisteredMatchSummary(Long id, String title, GameType gameType, MatchVariant variant,
                        BigDecimal entryFee,
                        BigDecimal firstReward, BigDecimal secondReward, BigDecimal thirdReward,
                        BigDecimal fourthReward, BigDecimal fifthReward, BigDecimal perKillReward,
                        Integer roomSize, Instant matchTime, Instant registerBefore, boolean registrationOpen,
                        boolean active,
                        boolean teamOnly,
                        long currentParticipants, int seatsLeft, long pendingInvites,
                        String roomId, String roomPassword) {
        }

        public record CreateMatchRequest(@NotBlank String title, @NotNull GameType gameType,
                        @NotNull MatchVariant variant,
                        @DecimalMin("0.00") BigDecimal entryFee, @DecimalMin("0.00") BigDecimal firstReward,
                        @DecimalMin("0.00") BigDecimal secondReward, @DecimalMin("0.00") BigDecimal thirdReward,
                        @DecimalMin("0.00") BigDecimal fourthReward, @DecimalMin("0.00") BigDecimal fifthReward,
                        @DecimalMin("0.00") BigDecimal perKillReward,
                        @Min(2) Integer roomSize, Instant matchTime, @NotNull Instant registerBefore,
                        boolean teamOnly) {
        }

        public record UpdatePrizePoolRequest(@NotNull @DecimalMin("0.00") BigDecimal firstReward,
                        @DecimalMin("0.00") BigDecimal secondReward,
                        @DecimalMin("0.00") BigDecimal thirdReward,
                        @DecimalMin("0.00") BigDecimal fourthReward,
                        @DecimalMin("0.00") BigDecimal fifthReward,
                        @DecimalMin("0.00") BigDecimal perKillReward) {
        }

        public record JoinMatchRequest(@NotNull Long matchId) {
        }

        public record TeamJoinRequest(@NotNull Long matchId, @NotBlank String teamName,
                        @NotNull List<@NotBlank String> playerUids,
                        boolean confirm,
                        @Size(max = 240) String note) {
        }

        public record TeamValidationResult(boolean valid, List<String> missingUids, String message) {
        }

        public record AcceptInviteRequest(@NotNull Long matchId) {
        }

        public record ControllerDashboardOverview(long activeMatches, long matchesManaged,
                        BigDecimal rewardsDistributed, long pointUpdates,
                        long upcomingMatches) {
        }

        public record WalletSummary(BigDecimal walletBalance, BigDecimal winningPoints) {
        }

        public record DepositRequestDto(@DecimalMin("12.00") @DecimalMax("2000.00") BigDecimal amount,
                        @NotBlank String utrNumber) {
        }

        public record WithdrawRequestDto(@NotBlank String upiId, @NotBlank String userUid,
                        @DecimalMin("1.00") BigDecimal amount) {
        }

        public record UserProfile(Long id, String uid, String username, String gameUid, String profileScreenshotUrl,
                        String upiId, String email, Role role, BigDecimal walletBalance,
                        BigDecimal winningPoints, boolean emailVerified, String passwordStatus,
                        Instant lastUsernameUpdatedAt, Instant nextUsernameEditAt, boolean canEditUsername,
                        BigDecimal cycleWinningPoints, String cyclePeriodLabel, String cycleEndsAtLabel,
                        long cycleDaysLeft) {
        }

        public record UpdateProfileRequest(
                        @NotBlank @Size(min = 3, max = 80) String upiId,
                        @Size(min = 3, max = 40) String username) {
        }

        public record RequestAction(@NotNull Long requestId, String note, String rejectionReason,
                        String transferReference) {
        }

        public record ParticipantSummary(Long userId, String uid, String username, String gameUid,
                        String teamName, BigDecimal walletBalance, BigDecimal winningPoints) {
        }

        public record MatchPlayerRow(String username, String gameUid, String teamName) {
        }

        public record AwardPointsRequest(@NotNull Long matchId, @NotBlank String userUid,
                        @DecimalMin("0.00") BigDecimal walletReward,
                        @DecimalMin("0.00") BigDecimal winningPoints,
                        String note) {
        }

        public record MatchResultRequest(String firstUid,
                        String secondUid,
                        String thirdUid,
                        String fourthUid,
                        String fifthUid,
                        Map<String, Integer> killsByUid) {
        }

        public record RoomDetailsRequest(@NotBlank @Size(max = 80) String roomId,
                        @NotBlank @Size(max = 80) String roomPassword) {
        }

        public record MatchTimingRequest(@NotNull Instant matchTime) {
        }

        public record PendingDepositRow(Long id, String username, String uid, String email,
                        BigDecimal amount, String utrNumber, Instant createdAt) {
        }

        public record PendingWithdrawRow(Long id, String username, String uid, String email,
                        String upiId, BigDecimal amount, RequestStatus status, Instant createdAt) {
        }

        public record QrRequest(@NotBlank String qrCodeUrl) {
        }

        public record QrResponse(String qrCodeUrl) {
        }

        public record MasterMatchRow(Long id, String title, GameType gameType, MatchVariant variant,
                        Instant matchTime, Instant registerBefore, long players,
                        BigDecimal entryFeeTotal, BigDecimal rewardTotal, BigDecimal savedTotal,
                        boolean active) {
        }

        public record ControllerMatchRecord(Long id, String title, GameType gameType, MatchVariant variant,
                        Instant matchTime, Instant registerBefore, long players,
                        BigDecimal entryFeeTotal, BigDecimal rewardTotal, BigDecimal savedTotal,
                        boolean active) {
        }

        public record ControllerOverviewRow(Long controllerProfileId, Long userId, String uid, String username,
                        String gameUid, String email, boolean active, Instant createdAt,
                        long totalMatches, long activeMatches, long totalPlayers,
                        BigDecimal entryFeeTotal, BigDecimal rewardTotal, BigDecimal savedTotal,
                        List<ControllerMatchRecord> matches) {
        }

        public record SeasonResetSummary(long usersReset, long teamsReset, long matchesDeleted,
                        long participantsDeleted, long matchTransactionsDeleted,
                        long controllerReviewsDeleted,
                        String message) {
        }

        public record ManualPointsRequest(@NotBlank String playerUid,
                        @DecimalMin("0.00") BigDecimal points) {
        }

        public record LeaderboardRow(Integer rank, Long teamId, String teamName, BigDecimal cyclePoints,
                        BigDecimal totalWinningPoints, boolean qualified, Long playerId, String playerName,
                        String playerUid, String gameUid, BigDecimal claimRewardAmount) {
        }

        public record LeaderboardCycleState(String cycleKey, String cyclePeriodLabel, String cycleEndsLabel,
                        String nextCycleEndsLabel, long daysRemaining, BigDecimal targetPoints,
                        BigDecimal firstPlaceReward, BigDecimal secondPlaceReward, List<LeaderboardRow> players,
                        Integer myRank, BigDecimal myCyclePoints, BigDecimal myTotalWinningPoints,
                        boolean canClaim, Integer claimableRank, BigDecimal claimableAmount,
                        String myClaimStatus, BigDecimal myClaimAmount, String myClaimRejectionReason) {
        }

        public record LeaderboardPlayerProfile(Long id, String uid, String username, String gameUid,
                        Integer rank, BigDecimal cyclePoints, BigDecimal totalWinningPoints,
                        String cyclePeriodLabel, String cycleEndsLabel, String profileScreenshotUrl) {
        }

        public record LeaderboardClaimResponse(String message, String status, Integer rank, BigDecimal rewardAmount) {
        }

        public record MasterLeaderboardClaimRow(Long id, Long userId, String uid, String username, String gameUid,
                        String cycleKey, String cycleLabel, Integer claimedRank, BigDecimal rewardAmount,
                        BigDecimal cyclePointsAtClaim, BigDecimal currentCyclePoints, BigDecimal totalWinningPoints,
                        RequestStatus status, String rejectionReason, Instant createdAt, Instant reviewedAt) {
        }

        public record MasterLeaderboardClaimOverview(long pendingCount, long approvedCount, long rejectedCount,
                        PagedResponse<MasterLeaderboardClaimRow> rows) {
        }

        public record ControllerReviewRow(Long id, Long matchId, String matchTitle, GameType gameType,
                        MatchVariant variant, String controllerUsername,
                        String winnerSummary, BigDecimal rewardsUpdated,
                        BigDecimal pointsUpdated, int positionsUpdated,
                        Instant reviewedAt) {
        }

        public record ControllerReviewSummary(long totalReviews, BigDecimal rewardsUpdated,
                        BigDecimal pointsUpdated, int positionsUpdated,
                        Instant since, List<ControllerReviewRow> items) {
        }

        public record UpdateSummary(Long id, String title, String message, Instant createdAt) {
        }

        public record TransactionSummary(Long id, TransactionType type, BigDecimal amount, String note,
                        Instant createdAt) {
        }

        public record RequestUpdate(Long id, String type, RequestStatus status, BigDecimal amount,
                        String reference, String message, Instant createdAt) {
        }

        public record UserDashboard(WalletSummary wallet, List<MatchSummary> lastMatches,
                        List<TransactionSummary> lastTransactions, List<UpdateSummary> updates,
                        List<RequestUpdate> requestUpdates, String qualificationStatus, Integer teamRank) {
        }

        public record DashboardStats(long totalUsers, long totalControllers, long totalMasterControllers,
                        long activeMatches,
                        BigDecimal totalDeposits, BigDecimal totalWithdrawals, BigDecimal platformRevenue,
                        BigDecimal rewardDistribution, BigDecimal freeClaimsDistributed,
                        long totalStarsDistributed, long totalWheelSpins, BigDecimal starRupeesConverted) {
        }

        public record NotificationSummary(Long id, NotificationType type, String title, String message,
                        boolean seen, Instant createdAt, Long referenceId) {
        }

        public record CreateStaffRequest(@NotBlank String username, @Email @NotBlank String email,
                        @NotBlank @Size(min = 8) String password) {
        }

        public record AdminUserRow(Long id, String uid, String username, String gameUid, String email,
                        String upiId, Role role, BigDecimal walletBalance, BigDecimal winningPoints,
                        boolean emailVerified) {
        }

        public record PagedResponse<T>(List<T> items, int page, int size, long totalElements, int totalPages) {
        }

        public record HelpTicketRequest(@NotBlank @Size(max = 120) String subject,
                        @NotBlank @Size(max = 2000) String message) {
        }

        public record HelpReplyRequest(@NotNull Long ticketId,
                        @NotBlank @Size(max = 2000) String response,
                        HelpTicketStatus status) {
        }

        public record HelpTicketResponse(Long id, String username, String uid, String email,
                        String subject, String message, HelpTicketStatus status,
                        String masterResponse, Instant createdAt, Instant updatedAt,
                        Instant respondedAt) {
        }

        public record PlayerUpdateRequest(@NotBlank @Size(max = 120) String title,
                        @NotBlank @Size(max = 4000) String message) {
        }

        public record NotificationCenter(List<NotificationSummary> notifications, long unreadCount) {
        }

        public record NotificationPollResponse(long unreadCount, Long latestId,
                        List<NotificationSummary> newNotifications) {
        }

        public record ActivePlayerRow(Long userId, String username, String gameUid, String profileScreenshotUrl,
                        BigDecimal winningPoints, String status, Instant lastActivityAt) {
        }

        public record PushSubscriptionRequest(String endpoint, String p256dh, String auth) {
        }

        public record VapidPublicKeyResponse(String publicKey) {
        }

        public record GlobalMessageRow(Long id, Long senderId, String senderUsername, String senderGameUid,
                        String senderProfileScreenshotUrl, BigDecimal senderWinningPoints,
                        String senderStatus, String content, Instant createdAt) {
        }

        public record PollOptionDto(Long id, String optionText, long votesCount) {
        }

        public record PollDto(Long id, String question, String createdByUsername, Instant createdAt,
                        boolean active, List<PollOptionDto> options, Long userVotedOptionId) {
        }

        public record CreatePollRequest(@NotBlank String question, @NotEmpty List<String> options) {
        }

        public record CreateCollabRequest(@NotBlank @Size(min = 2, max = 40) String username,
                        @Email @NotBlank String email,
                        @NotBlank @Size(min = 6, max = 80) String password,
                        @NotBlank @Size(min = 2, max = 40) String referralCode) {
        }

        public record CollabInfluencerSummary(Long id, Long userId, String username, String email,
                        String referralCode, boolean active, Instant createdAt,
                        long totalUsers, long loggedInUsers, long last1DayUsers,
                        long last7DaysUsers, long last30DaysUsers) {
        }

        public record CollabReferredPlayerRow(Long id, String uid, String username, String gameUid,
                        String referralCode, boolean loggedInOnce, Instant registeredAt, Instant lastLoginAt) {
        }

        public record CollabDashboardResponse(String influencerName, String referralCode, boolean active,
                        long totalUsers, long loggedInUsers, long last1DayUsers,
                        long last7DaysUsers, long last30DaysUsers, long filteredCount,
                        String range, PagedResponse<CollabReferredPlayerRow> users) {
        }

        public record PlayerReferralItem(Long id, String referredUsername, String referredUid,
                        BigDecimal rewardAmount, String status, Instant registeredAt,
                        Instant loggedInAt, Instant collectedAt) {
        }

        public record PlayerReferralSummary(String myReferralCode, String sharePath,
                        boolean hasWelcomeClaimAvailable, BigDecimal welcomeBonusAmount,
                        String referredByUsername, long totalReferred, long pendingLoginCount,
                        long pendingApprovalCount, long readyToCollectCount, long collectedCount,
                        BigDecimal collectableAmount, BigDecimal lockedAmount,
                        BigDecimal totalEarned, List<PlayerReferralItem> referrals) {
        }

        public record ReferralClaimResponse(String message, BigDecimal amountAdded, BigDecimal walletBalance) {
        }

        public record MasterReferralSheetRow(Long id, String referralCodeUsed,
                        Long referrerId, String referrerUid, String referrerUsername, String referrerGameUid,
                        Long referredId, String referredUid, String referredUsername, String referredGameUid,
                        BigDecimal refereeRewardAmount, boolean refereeClaimed,
                        BigDecimal referrerRewardAmount, boolean referrerCollectAvailable, boolean referrerCollected,
                        boolean masterApproved, boolean masterRejected, boolean hasScreenshot,
                        Instant registeredAt, Instant referredLoggedInAt, Instant masterApprovedAt) {
        }

        public record MasterReferralOverview(long totalReferrals, long pendingApprovalCount,
                        long loggedInUnlocked, long referrerCollectedCount, long refereeClaimedCount,
                        long rejectedCount, PagedResponse<MasterReferralSheetRow> rows) {
        }

        public record MasterReferrerGroupRow(Long referrerId, String referrerUid, String referrerUsername,
                        String referrerGameUid, long totalReferred, long waitingLoginCount,
                        long pendingApprovalCount, long approvedPendingCollectCount, long collectedCount,
                        long rejectedCount, Instant latestReferralAt) {
        }

        public record MasterReferrerGroupOverview(long totalReferrers, long totalReferrals,
                        long pendingApprovalCount, long approvedUnlockedCount, long collectedCount,
                        long refereeClaimedCount, PagedResponse<MasterReferrerGroupRow> groups) {
        }

        public record MasterReferrerDetailResponse(Long referrerId, String referrerUid, String referrerUsername,
                        String referrerGameUid, long totalReferred, long waitingLoginCount,
                        long pendingApprovalCount, long approvedPendingCollectCount, long collectedCount,
                        long rejectedCount, List<MasterReferralSheetRow> referrals) {
        }

        public record MasterReferralPlayerProfile(Long id, String uid, String username, String gameUid,
                        String email, String upiId, BigDecimal walletBalance, BigDecimal winningPoints,
                        boolean emailVerified, boolean loggedInOnce, Instant createdAt, Instant lastLoginAt,
                        String referredByUid, String referredByUsername, String referralCodeUsed,
                        boolean hasScreenshot) {
        }

        public record MasterManagedPlayerRow(Long id, String uid, String username, String gameUid, String email,
                        BigDecimal walletBalance, BigDecimal winningPoints, boolean emailVerified,
                        boolean loggedInOnce, Instant createdAt, Instant lastLoginAt, Instant lastActivityAt,
                        long inactiveDays, String activityStatus, boolean hasScreenshot, long screenshotKb) {
        }

        public record MasterManagedPlayersOverview(long totalPlayers, long active7dCount,
                        long inactive7dCount, long inactive15dCount, long inactive30dCount,
                        long neverLoggedInCount, long unverifiedPendingCount,
                        PagedResponse<MasterManagedPlayerRow> players) {
        }

        public record MasterBulkDeleteRequest(@NotEmpty List<Long> playerIds) {
        }

        public record MasterCleanupResponse(String message, long deletedCount) {
        }

        public record DailyTaskRow(String taskKey, String category, String title, String subtitle,
                        String progressHint, long current, long target, long remaining, int percent,
                        BigDecimal rewardAmount, boolean claimed, boolean claimable, String status) {
        }

        public record DailyRewardsSummary(String claimDate, Instant resetAt, long secondsUntilReset,
                        long paidMatchesJoinedToday, long pendingPaidMatchesToday, BigDecimal approvedDepositsToday,
                        BigDecimal claimedTodayAmount, int claimableCount, List<DailyTaskRow> tasks) {
        }

        public record DailyClaimRequest(@NotBlank String taskKey) {
        }

        public record DailyClaimResponse(String message, String taskKey, BigDecimal rewardAmount,
                        BigDecimal walletBalance) {
        }

        public record MasterFreeClaimTaskStat(String taskKey, String title, BigDecimal rewardAmount,
                        long claimCount, BigDecimal totalAmount) {
        }

        public record MasterFreeClaimsOverview(String range, Instant rangeStart, Instant rangeEnd,
                        BigDecimal totalFreeClaimsDistributed, long totalFreeClaimsCount,
                        BigDecimal dailyTasksTotal, long dailyTasksCount,
                        BigDecimal dailyMatchTasksTotal, long dailyMatchTasksCount,
                        BigDecimal dailyDepositTasksTotal, long dailyDepositTasksCount,
                        BigDecimal referralBonusTotal, long referralBonusCount,
                        BigDecimal leaderboardBonusTotal, long leaderboardBonusCount,
                        long starsDistributed, long wheelSpinsCount, BigDecimal starWalletTotal,
                        List<MasterFreeClaimTaskStat> taskBreakdown) {
        }

        public record LobbyPointRuleDto(Long id, BigDecimal minTotalPoints, BigDecimal minEntryFee,
                        boolean active, Instant updatedAt) {
        }

        public record LobbyPointRuleRequest(@NotNull @DecimalMin("0.00") BigDecimal minTotalPoints,
                        @NotNull @DecimalMin("0.00") BigDecimal minEntryFee,
                        Boolean active) {
        }

        public record RewardWheelState(List<Integer> segments, long starBalance, int starsPerRupee,
                        BigDecimal convertibleRupees, long starsNeededForNextRupee, boolean canSpinToday,
                        Integer todaysStarsWon, Instant nextResetAt, long secondsUntilNextSpin, String todayDate) {
        }

        public record WheelSpinResponse(int starsWon, int segmentIndex, long starBalance,
                        BigDecimal convertibleRupees, Instant nextResetAt, long secondsUntilNextSpin,
                        String message) {
        }

        public record ConvertStarsResponse(long starsConverted, BigDecimal rupeesAdded, long remainingStars,
                        BigDecimal walletBalance, String message) {
        }
}
