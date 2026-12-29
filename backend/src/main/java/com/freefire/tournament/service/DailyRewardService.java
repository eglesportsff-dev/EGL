package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.DailyClaimResponse;
import com.freefire.tournament.dto.AppDtos.DailyRewardsSummary;
import com.freefire.tournament.dto.AppDtos.DailyTaskRow;
import com.freefire.tournament.entity.DailyTaskClaim;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.TransactionType;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.entity.WalletTransaction;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.DailyTaskClaimRepository;
import com.freefire.tournament.repository.MatchParticipantRepository;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.WalletTransactionRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class DailyRewardService {
    public static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    public record DailyTaskDefinition(
            String taskKey,
            String category,
            String title,
            String subtitle,
            long target,
            BigDecimal rewardAmount) {
    }

    public static final List<DailyTaskDefinition> TASK_DEFINITIONS = List.of(
            new DailyTaskDefinition(
                    "JOIN_3",
                    "MATCH",
                    "Complete 3 Paid Matches Today",
                    "3 paid matches completed with results (cancelled excluded)",
                    3L,
                    new BigDecimal("8.00")),
            new DailyTaskDefinition(
                    "JOIN_5",
                    "MATCH",
                    "Complete 5 Paid Matches Today",
                    "5 paid matches completed with results (cancelled excluded)",
                    5L,
                    new BigDecimal("12.00")),
            new DailyTaskDefinition(
                    "JOIN_8",
                    "MATCH",
                    "Complete 8 Paid Matches Today",
                    "8 paid matches completed with results (cancelled excluded)",
                    8L,
                    new BigDecimal("20.00")),
            new DailyTaskDefinition(
                    "DEPOSIT_100",
                    "DEPOSIT",
                    "Deposit ₹100 To Claim ₹10 Reward",
                    "Deposit required approved amount today",
                    100L,
                    new BigDecimal("10.00")),
            new DailyTaskDefinition(
                    "DEPOSIT_200",
                    "DEPOSIT",
                    "Deposit ₹200 To Claim ₹25 Bonus",
                    "Deposit required approved amount today",
                    200L,
                    new BigDecimal("25.00")),
            new DailyTaskDefinition(
                    "DEPOSIT_500",
                    "DEPOSIT",
                    "Deposit ₹500 To Claim ₹65 Reward",
                    "Deposit required approved amount today",
                    500L,
                    new BigDecimal("65.00")));

    private static final Map<String, DailyTaskDefinition> TASK_MAP = TASK_DEFINITIONS.stream()
            .collect(Collectors.toUnmodifiableMap(DailyTaskDefinition::taskKey, Function.identity()));

    private final DailyTaskClaimRepository claims;
    private final MatchParticipantRepository participants;
    private final WalletTransactionRepository transactions;
    private final UserRepository users;
    private final NotificationService notifications;

    public DailyRewardService(
            DailyTaskClaimRepository claims,
            MatchParticipantRepository participants,
            WalletTransactionRepository transactions,
            UserRepository users,
            NotificationService notifications) {
        this.claims = claims;
        this.participants = participants;
        this.transactions = transactions;
        this.users = users;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public DailyRewardsSummary getDailyRewards(User authUser) {
        Instant now = Instant.now();
        LocalDate today = now.atZone(IST).toLocalDate();
        String todayKey = today.toString();
        Instant startOfToday = today.atStartOfDay(IST).toInstant();
        Instant startOfTomorrow = today.plusDays(1L).atStartOfDay(IST).toInstant();
        long secondsUntilReset = Math.max(0L, Duration.between(now, startOfTomorrow).getSeconds());

        long completedPaidMatchesToday = participants.countCompletedPaidMatchesBetween(
                authUser.getId(), startOfToday, startOfTomorrow);
        long pendingPaidMatchesToday = participants.countPendingPaidMatchesBetween(
                authUser.getId(), startOfToday, startOfTomorrow);
        BigDecimal approvedDepositsToday = safeAmount(transactions.sumByUserIdAndTypeBetween(
                authUser.getId(), TransactionType.DEPOSIT, startOfToday, startOfTomorrow));

        List<DailyTaskClaim> todaysClaims = claims.findByUserIdAndClaimDate(authUser.getId(), todayKey);
        Set<String> claimedKeys = todaysClaims.stream()
                .map(DailyTaskClaim::getTaskKey)
                .collect(Collectors.toSet());
        BigDecimal claimedTodayAmount = todaysClaims.stream()
                .map(DailyTaskClaim::getRewardAmount)
                .map(this::safeAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<DailyTaskRow> rows = TASK_DEFINITIONS.stream()
                .map(def -> buildTaskRow(def, completedPaidMatchesToday, pendingPaidMatchesToday,
                        approvedDepositsToday, claimedKeys.contains(def.taskKey())))
                .toList();

        int claimableCount = (int) rows.stream().filter(DailyTaskRow::claimable).count();

        return new DailyRewardsSummary(
                todayKey,
                startOfTomorrow,
                secondsUntilReset,
                completedPaidMatchesToday,
                pendingPaidMatchesToday,
                approvedDepositsToday,
                claimedTodayAmount,
                claimableCount,
                rows);
    }

    @Transactional
    public DailyClaimResponse claimTask(User authUser, String rawTaskKey) {
        if (authUser.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only player accounts can claim daily tasks");
        }
        String normalizedKey = rawTaskKey == null ? "" : rawTaskKey.trim().toUpperCase(Locale.ROOT);
        DailyTaskDefinition def = TASK_MAP.get(normalizedKey);
        if (def == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unknown daily task: " + rawTaskKey);
        }

        User user = users.findLockedById(authUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player account not found"));

        Instant now = Instant.now();
        LocalDate today = now.atZone(IST).toLocalDate();
        String todayKey = today.toString();
        Instant startOfToday = today.atStartOfDay(IST).toInstant();
        Instant startOfTomorrow = today.plusDays(1L).atStartOfDay(IST).toInstant();

        if (claims.existsByUserIdAndClaimDateAndTaskKey(user.getId(), todayKey, def.taskKey())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You have already claimed this reward today.");
        }

        if ("MATCH".equals(def.category())) {
            long completedPaidMatches = participants.countCompletedPaidMatchesBetween(
                    user.getId(), startOfToday, startOfTomorrow);
            if (completedPaidMatches < def.target()) {
                long remaining = def.target() - completedPaidMatches;
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        remaining + " more completed paid match" + (remaining == 1 ? "" : "es")
                                + " (with result declared) required to claim Rs "
                                + def.rewardAmount().intValue());
            }
        } else {
            BigDecimal deposits = safeAmount(transactions.sumByUserIdAndTypeBetween(
                    user.getId(), TransactionType.DEPOSIT, startOfToday, startOfTomorrow));
            if (deposits.compareTo(BigDecimal.valueOf(def.target())) < 0) {
                long remaining = BigDecimal.valueOf(def.target()).subtract(deposits)
                        .setScale(0, RoundingMode.CEILING).longValue();
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Deposit Rs " + remaining + " more today to claim Rs " + def.rewardAmount().intValue());
            }
        }

        DailyTaskClaim claim = new DailyTaskClaim();
        claim.setUser(user);
        claim.setClaimDate(todayKey);
        claim.setTaskKey(def.taskKey());
        claim.setRewardAmount(def.rewardAmount());
        claim.setClaimedAt(now);

        try {
            claims.saveAndFlush(claim);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You have already claimed this reward today.");
        }

        BigDecimal nextBalance = safeAmount(user.getWalletBalance()).add(def.rewardAmount());
        user.setWalletBalance(nextBalance);
        users.save(user);

        WalletTransaction tx = new WalletTransaction();
        tx.setUser(user);
        tx.setType(TransactionType.DAILY_TASK_REWARD);
        tx.setAmount(def.rewardAmount());
        tx.setNote("Daily Task Reward: " + def.title() + " (" + todayKey + ")");
        transactions.save(tx);

        notifications.notifyUser(user, NotificationType.PAYMENT,
                "Daily Reward Claimed: Rs " + def.rewardAmount().intValue(),
                "Rs " + def.rewardAmount().intValue() + " from '" + def.title()
                        + "' was added directly to your wallet.");

        return new DailyClaimResponse(
                "Claimed Rs " + def.rewardAmount().intValue() + " directly into your wallet!",
                def.taskKey(),
                def.rewardAmount(),
                nextBalance);
    }

    private DailyTaskRow buildTaskRow(
            DailyTaskDefinition def,
            long completedPaidMatchesToday,
            long pendingPaidMatchesToday,
            BigDecimal approvedDepositsToday,
            boolean claimed) {
        int rewardInt = def.rewardAmount().intValue();
        boolean isMatch = "MATCH".equals(def.category());

        long currentRaw;
        long remaining;
        boolean met;
        if (isMatch) {
            currentRaw = Math.max(0L, completedPaidMatchesToday);
            remaining = Math.max(0L, def.target() - currentRaw);
            met = currentRaw >= def.target();
        } else {
            BigDecimal safeDep = safeAmount(approvedDepositsToday);
            met = safeDep.compareTo(BigDecimal.valueOf(def.target())) >= 0;
            currentRaw = Math.max(0L, safeDep.setScale(0, RoundingMode.FLOOR).longValue());
            remaining = met
                    ? 0L
                    : BigDecimal.valueOf(def.target()).subtract(safeDep).setScale(0, RoundingMode.CEILING).longValue();
        }

        long currentCapped = Math.min(currentRaw, def.target());
        int percent = (int) Math.min(100L, Math.round((currentCapped * 100.0d) / def.target()));
        boolean claimable = met && !claimed;
        String status = claimed ? "CLAIMED" : claimable ? "CLAIMABLE" : "IN_PROGRESS";

        String progressHint;
        if (claimed) {
            progressHint = "Claimed ₹" + rewardInt + " today";
        } else if (claimable) {
            progressHint = "Target reached! Tap Claim ₹" + rewardInt + " to credit your wallet";
        } else if (isMatch) {
            String base = remaining + " completed match" + (remaining == 1 ? "" : "es") + " remaining to claim ₹" + rewardInt;
            progressHint = pendingPaidMatchesToday > 0
                    ? base + " (" + pendingPaidMatchesToday + " awaiting result)"
                    : base;
        } else {
            progressHint = "Deposit ₹" + remaining + " more today to claim ₹" + rewardInt;
        }

        return new DailyTaskRow(
                def.taskKey(),
                def.category(),
                def.title(),
                def.subtitle(),
                progressHint,
                currentCapped,
                def.target(),
                remaining,
                percent,
                def.rewardAmount(),
                claimed,
                claimable,
                status);
    }

    private BigDecimal safeAmount(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
