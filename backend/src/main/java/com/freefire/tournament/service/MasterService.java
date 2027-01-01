package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.*;
import com.freefire.tournament.entity.ControllerProfile;
import com.freefire.tournament.entity.GameMatch;
import com.freefire.tournament.entity.GameType;
import com.freefire.tournament.entity.MatchVariant;
import com.freefire.tournament.entity.MasterControllerProfile;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.RequestStatus;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.TransactionType;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.ControllerProfileRepository;
import com.freefire.tournament.repository.ControllerReviewRepository;
import com.freefire.tournament.repository.DailyTaskClaimRepository;
import com.freefire.tournament.repository.DepositRequestRepository;
import com.freefire.tournament.repository.LeaderboardClaimRepository;
import com.freefire.tournament.repository.MatchParticipantRepository;
import com.freefire.tournament.repository.MatchRepository;
import com.freefire.tournament.repository.MasterControllerProfileRepository;
import com.freefire.tournament.repository.RewardWheelSpinRepository;
import com.freefire.tournament.repository.TeamRepository;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.WalletTransactionRepository;
import com.freefire.tournament.repository.WithdrawRequestRepository;
import com.freefire.tournament.dto.AuthDtos.MessageResponse;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class MasterService {
        private final DepositRequestRepository deposits;
        private final WithdrawRequestRepository withdrawals;
        private final MasterControllerProfileRepository masters;
        private final ControllerProfileRepository controllers;
        private final ControllerReviewRepository controllerReviews;
        private final MatchRepository matches;
        private final MatchParticipantRepository participants;
        private final UserRepository users;
        private final TeamRepository teams;
        private final WalletTransactionRepository transactions;
        private final DailyTaskClaimRepository dailyTaskClaims;
        private final LeaderboardClaimRepository leaderboardClaims;
        private final RewardWheelSpinRepository rewardWheelSpins;
        private final NotificationService notifications;
        private final LeaderboardService leaderboardService;
        private volatile String cachedActiveQr;

        public MasterService(DepositRequestRepository deposits, WithdrawRequestRepository withdrawals,
                        MasterControllerProfileRepository masters, ControllerProfileRepository controllers,
                        ControllerReviewRepository controllerReviews, MatchRepository matches,
                        MatchParticipantRepository participants, UserRepository users,
                        TeamRepository teams, WalletTransactionRepository transactions,
                        DailyTaskClaimRepository dailyTaskClaims, LeaderboardClaimRepository leaderboardClaims,
                        RewardWheelSpinRepository rewardWheelSpins,
                        NotificationService notifications, LeaderboardService leaderboardService) {
                this.deposits = deposits;
                this.withdrawals = withdrawals;
                this.masters = masters;
                this.controllers = controllers;
                this.controllerReviews = controllerReviews;
                this.matches = matches;
                this.participants = participants;
                this.users = users;
                this.teams = teams;
                this.transactions = transactions;
                this.dailyTaskClaims = dailyTaskClaims;
                this.leaderboardClaims = leaderboardClaims;
                this.rewardWheelSpins = rewardWheelSpins;
                this.notifications = notifications;
                this.leaderboardService = leaderboardService;
        }

        @Transactional(readOnly = true)
        public PagedResponse<PendingDepositRow> pendingDeposits(int page, int size) {
                var result = deposits.findByStatusOrderByCreatedAtAsc(RequestStatus.PENDING,
                                PageRequest.of(Math.max(page, 0), Math.min(size, 20)));
                return new PagedResponse<>(result.getContent().stream()
                                .map(d -> new PendingDepositRow(d.getId(), d.getUser().getUsername(),
                                                d.getUser().getUid(),
                                                d.getUser().getEmail(), d.getAmount(), d.getUtrNumber(),
                                                d.getCreatedAt()))
                                .toList(), result.getNumber(), result.getSize(), result.getTotalElements(),
                                result.getTotalPages());
        }

        @Transactional(readOnly = true)
        public PagedResponse<PendingWithdrawRow> pendingWithdraws(int page, int size) {
                var result = withdrawals.findByStatusInOrderByCreatedAtAsc(
                                List.of(RequestStatus.PENDING, RequestStatus.FORWARDED),
                                PageRequest.of(Math.max(page, 0), Math.min(size, 20)));
                return new PagedResponse<>(result.getContent().stream()
                                .map(w -> new PendingWithdrawRow(w.getId(), w.getUser().getUsername(),
                                                w.getUser().getUid(),
                                                w.getUser().getEmail(), w.getUpiId(), w.getAmount(), w.getStatus(),
                                                w.getCreatedAt()))
                                .toList(), result.getNumber(), result.getSize(), result.getTotalElements(),
                                result.getTotalPages());
        }

        @Transactional
        public QrResponse updateQr(User user, QrRequest request) {
                MasterControllerProfile profile = masters.findByUserId(user.getId()).orElseGet(() -> {
                        MasterControllerProfile created = new MasterControllerProfile();
                        created.setUser(user);
                        return masters.save(created);
                });
                profile.setQrCodeUrl(request.qrCodeUrl());
                cachedActiveQr = request.qrCodeUrl();
                notifications.notifyAllPlayers(NotificationType.PAYMENT,
                                "Deposit QR updated",
                                "Master Controller updated the UPI payment QR code for wallet deposits.",
                                null);
                return new QrResponse(profile.getQrCodeUrl());
        }

        @Transactional(readOnly = true)
        public QrResponse activeQr() {
                String cached = cachedActiveQr;
                if (cached != null) {
                        return new QrResponse(cached);
                }
                String loaded = masters.findFirstByActiveTrueAndQrCodeUrlIsNotNullAndQrCodeUrlNotOrderByIdDesc("")
                                .map(MasterControllerProfile::getQrCodeUrl)
                                .orElse("");
                cachedActiveQr = loaded;
                return new QrResponse(loaded);
        }

        @Transactional(readOnly = true)
        public List<ControllerOverviewRow> controllerOverview() {
                return controllers.findByActiveTrueOrderByCreatedAtDesc().stream()
                                .map(this::controllerRow)
                                .toList();
        }

        private ControllerOverviewRow controllerRow(ControllerProfile profile) {
                User user = profile.getUser();
                List<ControllerMatchRecord> records = matches.findByCreatedByIdOrderByMatchTimeDesc(user.getId())
                                .stream()
                                .map(this::controllerMatchRecord)
                                .toList();
                long activeMatches = records.stream().filter(ControllerMatchRecord::active).count();
                long totalPlayers = records.stream().mapToLong(ControllerMatchRecord::players).sum();
                BigDecimal entryTotal = records.stream().map(ControllerMatchRecord::entryFeeTotal)
                                .reduce(BigDecimal.ZERO, BigDecimal::add);
                BigDecimal rewardTotal = records.stream().map(ControllerMatchRecord::rewardTotal)
                                .reduce(BigDecimal.ZERO, BigDecimal::add);
                BigDecimal savedTotal = records.stream().map(ControllerMatchRecord::savedTotal)
                                .reduce(BigDecimal.ZERO, BigDecimal::add);
                return new ControllerOverviewRow(profile.getId(), user.getId(), user.getUid(), user.getUsername(),
                                user.getGameUid(), user.getEmail(), profile.isActive(), profile.getCreatedAt(),
                                records.size(),
                                activeMatches, totalPlayers, entryTotal, rewardTotal, savedTotal, records);
        }

        private int teamSize(MatchVariant variant) {
                return switch (variant) {
                        case BR_DUO, LONE_WOLF_2V2 -> 2;
                        case BR_SQUAD, CS_SQUAD -> 4;
                        default -> 1;
                };
        }

        private boolean usesWinnerOnlyResult(GameMatch match) {
                return match.getGameType() == GameType.CLASH_SQUAD || match.getGameType() == GameType.LONE_WOLF;
        }

        private ControllerMatchRecord controllerMatchRecord(GameMatch match) {
                long players = participants.countByMatchId(match.getId());
                BigDecimal entryTotal = match.getEntryFee().multiply(BigDecimal.valueOf(players));
                int size = teamSize(match.getVariant());
                BigDecimal perKill = match.getPerKillReward() != null ? match.getPerKillReward() : BigDecimal.ZERO;
                BigDecimal rewardTotal = match.getGameType() == GameType.BATTLE_ROYALE
                                ? match.getFirstReward().multiply(BigDecimal.valueOf(size))
                                                .add(perKill.multiply(BigDecimal.valueOf(players)))
                                : usesWinnerOnlyResult(match)
                                                ? match.getFirstReward().multiply(BigDecimal.valueOf(size))
                                                : match.getFirstReward()
                                                                .add(match.getSecondReward())
                                                                .add(match.getThirdReward())
                                                                .add(match.getFourthReward() != null
                                                                                ? match.getFourthReward()
                                                                                : BigDecimal.ZERO)
                                                                .add(match.getFifthReward() != null
                                                                                ? match.getFifthReward()
                                                                                : BigDecimal.ZERO)
                                                                .multiply(BigDecimal.valueOf(size));
                return new ControllerMatchRecord(match.getId(), match.getTitle(), match.getGameType(),
                                match.getVariant(),
                                match.getMatchTime(), match.getRegisterBefore(), players, entryTotal, rewardTotal,
                                entryTotal.subtract(rewardTotal), match.isActive());
        }

        @Transactional
        public SeasonResetSummary resetSeasonData() {
                String currentCycleKey = com.freefire.tournament.util.LeaderboardCycleUtil.currentCycle().cycleKey();
                var playerUsers = users.findByRole(Role.USER);
                playerUsers.forEach(user -> {
                        user.setCycleWinningPoints(BigDecimal.ZERO);
                        user.setPointsCycleKey(currentCycleKey);
                });

                var allTeams = teams.findAll();
                allTeams.forEach(team -> team.setTotalWinningPoints(BigDecimal.ZERO));
                leaderboardService.evict();

                notifications.notifyAllPlayers(NotificationType.UPDATE,
                                "Season leaderboard reset",
                                "Master Controller started a fresh leaderboard cycle. Your total winning points remain saved on your profile.",
                                null);

                return new SeasonResetSummary(playerUsers.size(), allTeams.size(), 0, 0,
                                0, 0,
                                "Current leaderboard cycle points reset cleanly. All-time total winning points remain preserved on player profiles.");
        }

        @Transactional
        public MessageResponse updateManualPoints(ManualPointsRequest request) {
                User user = users.findByGameUid(request.playerUid().trim())
                                .or(() -> users.findByUid(request.playerUid().trim()))
                                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player not found"));
                if (user.getRole() != Role.USER) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "Only player points can be updated");
                }
                com.freefire.tournament.util.LeaderboardCycleUtil.syncUserCycle(user);
                BigDecimal previousCycle = user.getCycleWinningPoints() == null
                                ? BigDecimal.ZERO
                                : user.getCycleWinningPoints();
                BigDecimal diff = request.points().subtract(previousCycle);
                BigDecimal currentTotal = user.getWinningPoints() == null ? BigDecimal.ZERO : user.getWinningPoints();
                BigDecimal nextTotal = currentTotal.add(diff).max(BigDecimal.ZERO);

                user.setCycleWinningPoints(request.points());
                user.setWinningPoints(nextTotal);
                users.save(user);
                leaderboardService.evict();
                notifications.notifyUser(user, NotificationType.UPDATE,
                                "Winning points updated",
                                "Master Controller updated your current cycle leaderboard points to "
                                                + request.points() + ".");
                return new MessageResponse("Player cycle points updated successfully.");
        }

        @Transactional(readOnly = true)
        public MasterFreeClaimsOverview freeClaimsOverview(String rawRange) {
                Instant now = Instant.now();
                LocalDate today = now.atZone(DailyRewardService.IST).toLocalDate();
                String normalized = rawRange == null ? "ALL" : rawRange.trim().toUpperCase(Locale.ROOT);

                String range;
                Instant start;
                Instant end;
                switch (normalized) {
                        case "TODAY" -> {
                                range = "TODAY";
                                start = today.atStartOfDay(DailyRewardService.IST).toInstant();
                                end = now.plusSeconds(1);
                        }
                        case "YESTERDAY" -> {
                                range = "YESTERDAY";
                                start = today.minusDays(1L).atStartOfDay(DailyRewardService.IST).toInstant();
                                end = today.atStartOfDay(DailyRewardService.IST).toInstant();
                        }
                        case "WEEK", "1W", "7D" -> {
                                range = "WEEK";
                                start = today.minusDays(6L).atStartOfDay(DailyRewardService.IST).toInstant();
                                end = now.plusSeconds(1);
                        }
                        case "MONTH", "1M", "30D" -> {
                                range = "MONTH";
                                start = today.minusDays(29L).atStartOfDay(DailyRewardService.IST).toInstant();
                                end = now.plusSeconds(1);
                        }
                        default -> {
                                range = "ALL";
                                start = Instant.EPOCH;
                                end = now.plusSeconds(86400);
                        }
                }

                Map<String, DailyTaskClaimRepository.TaskBreakdownView> grouped = new HashMap<>();
                for (var row : dailyTaskClaims.summarizeByTaskBetween(start, end)) {
                        grouped.put(row.getTaskKey(), row);
                }

                BigDecimal dailyMatchTotal = BigDecimal.ZERO;
                long dailyMatchCount = 0L;
                BigDecimal dailyDepositTotal = BigDecimal.ZERO;
                long dailyDepositCount = 0L;

                List<MasterFreeClaimTaskStat> breakdown = new java.util.ArrayList<>();
                for (var def : DailyRewardService.TASK_DEFINITIONS) {
                        var stat = grouped.get(def.taskKey());
                        long count = stat == null ? 0L : stat.getClaimCount();
                        BigDecimal amount = stat == null || stat.getTotalAmount() == null ? BigDecimal.ZERO : stat.getTotalAmount();
                        breakdown.add(new MasterFreeClaimTaskStat(def.taskKey(), def.title(), def.rewardAmount(), count, amount));
                        if ("MATCH".equals(def.category())) {
                                dailyMatchTotal = dailyMatchTotal.add(amount);
                                dailyMatchCount += count;
                        } else {
                                dailyDepositTotal = dailyDepositTotal.add(amount);
                                dailyDepositCount += count;
                        }
                }

                BigDecimal dailyTasksTotal = dailyMatchTotal.add(dailyDepositTotal);
                long dailyTasksCount = dailyMatchCount + dailyDepositCount;

                BigDecimal refWelcomeAmt = nonNull(transactions.sumByTypeBetween(TransactionType.REFERRAL_BONUS, start, end));
                long refWelcomeCnt = transactions.countByTypeBetween(TransactionType.REFERRAL_BONUS, start, end);
                BigDecimal refShareAmt = nonNull(transactions.sumByTypeBetween(TransactionType.REFERRAL_REWARD, start, end));
                long refShareCnt = transactions.countByTypeBetween(TransactionType.REFERRAL_REWARD, start, end);
                BigDecimal referralBonusTotal = refWelcomeAmt.add(refShareAmt);
                long referralBonusCount = refWelcomeCnt + refShareCnt;

                BigDecimal leaderboardBonusTotal = nonNull(leaderboardClaims.sumByStatusBetween(RequestStatus.APPROVED, start, end));
                long leaderboardBonusCount = leaderboardClaims.countByStatusBetween(RequestStatus.APPROVED, start, end);

                long starsDistributed = rewardWheelSpins.sumStarsBetween(start, end);
                long wheelSpinsCount = rewardWheelSpins.countSpinsBetween(start, end);
                BigDecimal starWalletTotal = nonNull(transactions.sumByTypeBetween(TransactionType.STAR_REWARD, start, end));
                long starConvertCount = transactions.countByTypeBetween(TransactionType.STAR_REWARD, start, end);

                BigDecimal totalFreeClaimsDistributed = dailyTasksTotal
                                .add(referralBonusTotal)
                                .add(leaderboardBonusTotal)
                                .add(starWalletTotal);
                long totalFreeClaimsCount = dailyTasksCount
                                + referralBonusCount
                                + leaderboardBonusCount
                                + starConvertCount;

                return new MasterFreeClaimsOverview(
                                range,
                                start,
                                end,
                                totalFreeClaimsDistributed,
                                totalFreeClaimsCount,
                                dailyTasksTotal,
                                dailyTasksCount,
                                dailyMatchTotal,
                                dailyMatchCount,
                                dailyDepositTotal,
                                dailyDepositCount,
                                referralBonusTotal,
                                referralBonusCount,
                                leaderboardBonusTotal,
                                leaderboardBonusCount,
                                starsDistributed,
                                wheelSpinsCount,
                                starWalletTotal,
                                breakdown);
        }

        private BigDecimal nonNull(BigDecimal value) {
                return value == null ? BigDecimal.ZERO : value;
        }
}
