package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.ConvertStarsResponse;
import com.freefire.tournament.dto.AppDtos.RewardWheelState;
import com.freefire.tournament.dto.AppDtos.WheelSpinResponse;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.RewardWheelSpin;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.TransactionType;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.entity.WalletTransaction;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.RewardWheelSpinRepository;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.WalletTransactionRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Service
public class RewardWheelService {
    public static final int STARS_PER_RUPEE = 10;
    public static final List<Integer> WHEEL_SEGMENTS = List.of(1, 2, 5, 8, 15, 50, 100);

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final RewardWheelSpinRepository spins;
    private final UserRepository users;
    private final WalletTransactionRepository transactions;
    private final NotificationService notifications;

    public RewardWheelService(
            RewardWheelSpinRepository spins,
            UserRepository users,
            WalletTransactionRepository transactions,
            NotificationService notifications) {
        this.spins = spins;
        this.users = users;
        this.transactions = transactions;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public RewardWheelState getWheelState(User authUser) {
        User user = users.findById(authUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player account not found"));

        Instant now = Instant.now();
        LocalDate today = now.atZone(DailyRewardService.IST).toLocalDate();
        String todayKey = today.toString();
        Instant nextResetAt = today.plusDays(1L).atStartOfDay(DailyRewardService.IST).toInstant();
        long secondsUntilNextSpin = Math.max(0L, Duration.between(now, nextResetAt).getSeconds());

        RewardWheelSpin todaysSpin = spins.findByUserIdAndSpinDate(user.getId(), todayKey).orElse(null);
        boolean canSpinToday = todaysSpin == null;
        Integer todaysStarsWon = todaysSpin == null ? null : todaysSpin.getStarsWon();

        long starBalance = Math.max(0L, user.getStarBalance());
        long convertibleRupeesInt = starBalance / STARS_PER_RUPEE;
        BigDecimal convertibleRupees = BigDecimal.valueOf(convertibleRupeesInt).setScale(2, RoundingMode.HALF_UP);
        long remainder = starBalance % STARS_PER_RUPEE;
        long starsNeededForNextRupee = remainder == 0L ? STARS_PER_RUPEE : (STARS_PER_RUPEE - remainder);

        return new RewardWheelState(
                WHEEL_SEGMENTS,
                starBalance,
                STARS_PER_RUPEE,
                convertibleRupees,
                starsNeededForNextRupee,
                canSpinToday,
                todaysStarsWon,
                nextResetAt,
                secondsUntilNextSpin,
                todayKey);
    }

    @Transactional
    public WheelSpinResponse spin(User authUser) {
        if (authUser.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only players can spin the reward wheel");
        }

        User user = users.findLockedById(authUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player account not found"));

        Instant now = Instant.now();
        LocalDate today = now.atZone(DailyRewardService.IST).toLocalDate();
        String todayKey = today.toString();
        Instant nextResetAt = today.plusDays(1L).atStartOfDay(DailyRewardService.IST).toInstant();
        long secondsUntilNextSpin = Math.max(0L, Duration.between(now, nextResetAt).getSeconds());

        if (spins.existsByUserIdAndSpinDate(user.getId(), todayKey)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "You have already used today's free spin. Come back after 12:00 AM IST.");
        }

        // Weighted outcome: mostly 2 stars (~70%), 1 star (~20%), 5 stars (~10%); never > 5 stars
        int roll = SECURE_RANDOM.nextInt(100);
        int starsWon;
        if (roll < 70) {
            starsWon = 2;
        } else if (roll < 90) {
            starsWon = 1;
        } else {
            starsWon = 5;
        }
        int segmentIndex = WHEEL_SEGMENTS.indexOf(starsWon);

        RewardWheelSpin record = new RewardWheelSpin();
        record.setUser(user);
        record.setSpinDate(todayKey);
        record.setStarsWon(starsWon);
        record.setSpunAt(now);

        try {
            spins.saveAndFlush(record);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "You have already used today's free spin. Come back after 12:00 AM IST.");
        }

        long nextStarBalance = Math.max(0L, user.getStarBalance()) + starsWon;
        user.setStarBalance(nextStarBalance);
        users.save(user);

        BigDecimal convertibleRupees = BigDecimal.valueOf(nextStarBalance / STARS_PER_RUPEE)
                .setScale(2, RoundingMode.HALF_UP);

        notifications.notifyUser(user, NotificationType.PAYMENT,
                "Reward Wheel: +" + starsWon + " Star" + (starsWon == 1 ? "" : "s"),
                "You won " + starsWon + " star" + (starsWon == 1 ? "" : "s")
                        + " on the daily wheel! Total stars: " + nextStarBalance
                        + " (10 stars = Rs 1).");

        return new WheelSpinResponse(
                starsWon,
                segmentIndex,
                nextStarBalance,
                convertibleRupees,
                nextResetAt,
                secondsUntilNextSpin,
                "You won " + starsWon + " star" + (starsWon == 1 ? "" : "s") + "!");
    }

    @Transactional
    public ConvertStarsResponse convertStars(User authUser) {
        if (authUser.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only players can convert stars");
        }

        User user = users.findLockedById(authUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player account not found"));

        long currentStars = Math.max(0L, user.getStarBalance());
        long packs = currentStars / STARS_PER_RUPEE;
        if (packs <= 0L) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "You need at least " + STARS_PER_RUPEE + " stars to convert to Rs 1 wallet cash.");
        }

        long starsConverted = packs * STARS_PER_RUPEE;
        long remainingStars = currentStars - starsConverted;
        BigDecimal rupeesAdded = BigDecimal.valueOf(packs).setScale(2, RoundingMode.HALF_UP);
        BigDecimal nextWallet = (user.getWalletBalance() == null ? BigDecimal.ZERO : user.getWalletBalance())
                .add(rupeesAdded);

        user.setStarBalance(remainingStars);
        user.setWalletBalance(nextWallet);
        users.save(user);

        WalletTransaction tx = new WalletTransaction();
        tx.setUser(user);
        tx.setType(TransactionType.STAR_REWARD);
        tx.setAmount(rupeesAdded);
        tx.setNote("Converted " + starsConverted + " Stars to Rs " + packs);
        transactions.save(tx);

        notifications.notifyUser(user, NotificationType.PAYMENT,
                "Converted " + starsConverted + " Stars → Rs " + packs,
                starsConverted + " stars converted to Rs " + packs + " directly in your wallet!");

        return new ConvertStarsResponse(
                starsConverted,
                rupeesAdded,
                remainingStars,
                nextWallet,
                "Converted " + starsConverted + " stars to ₹" + packs + " directly into your wallet!");
    }
}
