package com.freefire.tournament.util;

import com.freefire.tournament.entity.User;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

public final class LeaderboardCycleUtil {
    public static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    public static final long CYCLE_DAYS = 10L;
    public static final BigDecimal CLAIM_MIN_POINTS = new BigDecimal("1500");
    public static final BigDecimal FIRST_PLACE_REWARD = new BigDecimal("500.00");
    public static final BigDecimal SECOND_PLACE_REWARD = new BigDecimal("350.00");

    // Anchored so Cycle 0 runs 23 Dec 2026 -> 01 Jan 2027 (ending 01 Jan 23:59 IST),
    // Cycle 1 runs 02 Jan 2027 -> 11 Jan 2027 (ending 11 Jan 23:59 IST), repeating every 10 days.
    private static final LocalDate ANCHOR_START_DATE = LocalDate.of(2026, 12, 23);
    private static final DateTimeFormatter SHORT_DAY_FMT = DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH);
    private static final DateTimeFormatter FULL_DAY_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    private LeaderboardCycleUtil() {
    }

    public record CycleInfo(
            long cycleIndex,
            String cycleKey,
            LocalDate startDate,
            LocalDate endDate,
            LocalDate nextEndDate,
            Instant resetAtExclusive,
            long daysRemaining,
            String periodLabel,
            String endsLabel,
            String nextEndsLabel) {
    }

    public static CycleInfo currentCycle() {
        return cycleAt(Instant.now());
    }

    public static CycleInfo cycleAt(Instant instant) {
        LocalDate today = instant.atZone(IST).toLocalDate();
        long daysSinceAnchor = ChronoUnit.DAYS.between(ANCHOR_START_DATE, today);
        long cycleIndex = Math.floorDiv(daysSinceAnchor, CYCLE_DAYS);

        LocalDate startDate = ANCHOR_START_DATE.plusDays(cycleIndex * CYCLE_DAYS);
        LocalDate endDate = startDate.plusDays(CYCLE_DAYS - 1L);
        LocalDate nextEndDate = endDate.plusDays(CYCLE_DAYS);
        Instant resetAtExclusive = endDate.plusDays(1L).atStartOfDay(IST).toInstant();
        long daysRemaining = Math.max(1L, ChronoUnit.DAYS.between(today, endDate.plusDays(1L)));

        return new CycleInfo(
                cycleIndex,
                endDate.toString(),
                startDate,
                endDate,
                nextEndDate,
                resetAtExclusive,
                daysRemaining,
                SHORT_DAY_FMT.format(startDate) + " – " + SHORT_DAY_FMT.format(endDate),
                FULL_DAY_FMT.format(endDate),
                FULL_DAY_FMT.format(nextEndDate));
    }

    public static void syncUserCycle(User user) {
        if (user == null) {
            return;
        }
        String currentKey = currentCycle().cycleKey();
        if (!currentKey.equals(user.getPointsCycleKey())) {
            user.setPointsCycleKey(currentKey);
            user.setCycleWinningPoints(BigDecimal.ZERO);
        } else if (user.getCycleWinningPoints() == null) {
            user.setCycleWinningPoints(BigDecimal.ZERO);
        }
    }

    public static BigDecimal effectiveCyclePoints(User user) {
        if (user == null) {
            return BigDecimal.ZERO;
        }
        String currentKey = currentCycle().cycleKey();
        if (!currentKey.equals(user.getPointsCycleKey()) || user.getCycleWinningPoints() == null) {
            return BigDecimal.ZERO;
        }
        return user.getCycleWinningPoints();
    }

    public static void awardPoints(User user, BigDecimal delta) {
        if (user == null || delta == null || delta.signum() <= 0) {
            return;
        }
        syncUserCycle(user);
        BigDecimal total = user.getWinningPoints() == null ? BigDecimal.ZERO : user.getWinningPoints();
        BigDecimal cycle = user.getCycleWinningPoints() == null ? BigDecimal.ZERO : user.getCycleWinningPoints();
        user.setWinningPoints(total.add(delta));
        user.setCycleWinningPoints(cycle.add(delta));
    }
}
