package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.MasterReferralOverview;
import com.freefire.tournament.dto.AppDtos.MasterReferralPlayerProfile;
import com.freefire.tournament.dto.AppDtos.MasterReferralSheetRow;
import com.freefire.tournament.dto.AppDtos.MasterReferrerDetailResponse;
import com.freefire.tournament.dto.AppDtos.MasterReferrerGroupOverview;
import com.freefire.tournament.dto.AppDtos.MasterReferrerGroupRow;
import com.freefire.tournament.dto.AppDtos.PagedResponse;
import com.freefire.tournament.dto.AppDtos.PlayerReferralItem;
import com.freefire.tournament.dto.AppDtos.PlayerReferralSummary;
import com.freefire.tournament.dto.AppDtos.ReferralClaimResponse;
import com.freefire.tournament.dto.AuthDtos.MessageResponse;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.PlayerReferral;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.TransactionType;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.entity.WalletTransaction;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.PlayerReferralRepository;
import com.freefire.tournament.repository.PlayerReferralRepository.MasterReferralSheetView;
import com.freefire.tournament.repository.PlayerReferralRepository.MasterReferralStatsView;
import com.freefire.tournament.repository.PlayerReferralRepository.MasterReferrerGroupView;
import com.freefire.tournament.repository.PlayerReferralRepository.PlayerReferralListView;
import com.freefire.tournament.repository.PlayerReferralRepository.WelcomeReferralView;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.UserScreenshotRepository;
import com.freefire.tournament.repository.WalletTransactionRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class PlayerReferralService {
    public static final BigDecimal REFERRER_REWARD = new BigDecimal("8.00");
    public static final BigDecimal REFEREE_REWARD = new BigDecimal("5.00");

    private final PlayerReferralRepository referrals;
    private final UserRepository users;
    private final UserScreenshotRepository userScreenshots;
    private final WalletTransactionRepository transactions;
    private final NotificationService notifications;

    public PlayerReferralService(PlayerReferralRepository referrals,
                                 UserRepository users,
                                 UserScreenshotRepository userScreenshots,
                                 WalletTransactionRepository transactions,
                                 NotificationService notifications) {
        this.referrals = referrals;
        this.users = users;
        this.userScreenshots = userScreenshots;
        this.transactions = transactions;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public PlayerReferralSummary summary(User player) {
        if (player == null || player.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Player account required");
        }

        WelcomeReferralView welcome = referrals.findWelcomeReferral(player.getId()).orElse(null);
        boolean hasWelcomeClaimAvailable = welcome != null && welcome.isRefereeClaimAvailable() && !welcome.isRefereeClaimed();
        boolean refereeClaimed = welcome != null && welcome.isRefereeClaimed();

        List<PlayerReferralListView> rows = referrals.findPlayerReferrals(player.getId());
        long pendingLoginCount = 0;
        long pendingApprovalCount = 0;
        long readyToCollectCount = 0;
        long collectedCount = 0;

        List<PlayerReferralItem> items = new java.util.ArrayList<>(rows.size());
        for (PlayerReferralListView row : rows) {
            String status;
            if (row.isReferrerCollected()) {
                status = "COLLECTED";
                collectedCount++;
            } else if (row.isMasterRejected()) {
                status = "REJECTED";
            } else if (row.isMasterApproved() && row.isReferrerCollectAvailable()) {
                status = "READY_TO_COLLECT";
                readyToCollectCount++;
            } else if (row.getReferredLoggedInAt() != null) {
                status = "LOCKED_APPROVAL";
                pendingApprovalCount++;
            } else {
                status = "PENDING_LOGIN";
                pendingLoginCount++;
            }
            items.add(new PlayerReferralItem(
                    row.getId(),
                    row.getReferredUsername(),
                    row.getReferredUid(),
                    row.getReferrerRewardAmount(),
                    status,
                    row.getCreatedAt(),
                    row.getReferredLoggedInAt(),
                    row.getReferrerCollectedAt()));
        }

        BigDecimal collectableAmount = REFERRER_REWARD.multiply(BigDecimal.valueOf(readyToCollectCount));
        BigDecimal lockedAmount = REFERRER_REWARD.multiply(BigDecimal.valueOf(pendingApprovalCount + pendingLoginCount));
        BigDecimal totalEarned = REFERRER_REWARD.multiply(BigDecimal.valueOf(collectedCount))
                .add(refereeClaimed ? REFEREE_REWARD : BigDecimal.ZERO);

        String code = player.getUid() == null ? "" : player.getUid().trim().toUpperCase(Locale.ROOT);
        return new PlayerReferralSummary(
                code,
                "/register?ref=" + code,
                hasWelcomeClaimAvailable,
                REFEREE_REWARD,
                welcome == null ? null : welcome.getReferrerUsername(),
                rows.size(),
                pendingLoginCount,
                pendingApprovalCount,
                readyToCollectCount,
                collectedCount,
                collectableAmount,
                lockedAmount,
                totalEarned,
                items);
    }

    @Transactional
    public ReferralClaimResponse claimWelcomeBonus(User player) {
        if (player == null || player.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Player account required");
        }
        int updated = referrals.markWelcomeClaimed(player.getId(), Instant.now());
        if (updated == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Welcome referral bonus is not available or has already been claimed.");
        }

        User freshUser = users.findById(player.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player not found"));
        freshUser.setWalletBalance(freshUser.getWalletBalance().add(REFEREE_REWARD));
        users.save(freshUser);

        WalletTransaction tx = new WalletTransaction();
        tx.setUser(freshUser);
        tx.setType(TransactionType.REFERRAL_BONUS);
        tx.setAmount(REFEREE_REWARD);
        tx.setNote("Referral welcome bonus claimed (Rs 5)");
        transactions.save(tx);

        notifications.notifyUser(freshUser, NotificationType.PAYMENT,
                "₹5 Referral Bonus Added",
                "₹5.00 referral welcome bonus has been credited to your wallet.");

        return new ReferralClaimResponse(
                "₹5.00 welcome referral bonus added to your wallet!",
                REFEREE_REWARD,
                freshUser.getWalletBalance());
    }

    @Transactional
    public ReferralClaimResponse collectReward(Long referralId, User player) {
        if (player == null || player.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Player account required");
        }
        int updated = referrals.markReferrerCollected(referralId, player.getId(), Instant.now());
        if (updated == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Reward is locked until confirmed by the Master Controller, or it has already been collected.");
        }

        User freshUser = users.findById(player.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player not found"));
        freshUser.setWalletBalance(freshUser.getWalletBalance().add(REFERRER_REWARD));
        users.save(freshUser);

        WalletTransaction tx = new WalletTransaction();
        tx.setUser(freshUser);
        tx.setType(TransactionType.REFERRAL_REWARD);
        tx.setAmount(REFERRER_REWARD);
        tx.setNote("Referral reward collected (Rs 8)");
        transactions.save(tx);

        notifications.notifyUser(freshUser, NotificationType.PAYMENT,
                "₹8 Referral Reward Collected",
                "₹8.00 referral reward has been added to your wallet.",
                referralId);

        return new ReferralClaimResponse(
                "₹8.00 referral reward added to your wallet!",
                REFERRER_REWARD,
                freshUser.getWalletBalance());
    }

    @Transactional
    public ReferralClaimResponse collectAll(User player) {
        if (player == null || player.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Player account required");
        }
        int count = referrals.markAllReferrerCollected(player.getId(), Instant.now());
        if (count <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "No approved referral rewards available to collect yet. Rewards unlock after Master Controller confirmation.");
        }

        BigDecimal totalAdded = REFERRER_REWARD.multiply(BigDecimal.valueOf(count));
        User freshUser = users.findById(player.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player not found"));
        freshUser.setWalletBalance(freshUser.getWalletBalance().add(totalAdded));
        users.save(freshUser);

        WalletTransaction tx = new WalletTransaction();
        tx.setUser(freshUser);
        tx.setType(TransactionType.REFERRAL_REWARD);
        tx.setAmount(totalAdded);
        tx.setNote("Collected " + count + " referral rewards (Rs 8 each)");
        transactions.save(tx);

        notifications.notifyUser(freshUser, NotificationType.PAYMENT,
                "Referral Rewards Collected",
                "₹" + totalAdded + " (" + count + " referrals) added to your wallet.");

        return new ReferralClaimResponse(
                "Collected ₹" + totalAdded + " across " + count + " referral" + (count == 1 ? "" : "s") + " into your wallet!",
                totalAdded,
                freshUser.getWalletBalance());
    }

    @Transactional(readOnly = true)
    public MasterReferralOverview masterSheet(String status, String search, int page, int size) {
        String cleanStatus = normalizeMasterStatus(status);
        String cleanSearch = search == null ? "" : search.trim();
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);

        MasterReferralStatsView stats = referrals.summarizeMasterReferrals();
        Page<MasterReferralSheetView> sheetPage = referrals.findMasterReferralSheet(
                cleanStatus, cleanSearch, PageRequest.of(safePage, safeSize));

        List<MasterReferralSheetRow> items = toSheetRows(sheetPage.getContent());

        return new MasterReferralOverview(
                stats == null ? 0L : stats.getTotalReferrals(),
                stats == null ? 0L : stats.getPendingApprovalCount(),
                stats == null ? 0L : stats.getLoggedInUnlocked(),
                stats == null ? 0L : stats.getReferrerCollectedCount(),
                stats == null ? 0L : stats.getRefereeClaimedCount(),
                stats == null ? 0L : stats.getRejectedCount(),
                new PagedResponse<>(items, sheetPage.getNumber(), sheetPage.getSize(),
                        sheetPage.getTotalElements(), sheetPage.getTotalPages()));
    }

    @Transactional(readOnly = true)
    public MasterReferrerGroupOverview masterReferrerGroups(String filter, String search, int page, int size) {
        String cleanFilter = normalizeGroupFilter(filter);
        String cleanSearch = search == null ? "" : search.trim();
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);

        MasterReferralStatsView stats = referrals.summarizeMasterReferrals();
        Page<MasterReferrerGroupView> groupPage = referrals.findMasterReferrerGroups(
                cleanFilter, cleanSearch, PageRequest.of(safePage, safeSize));

        List<MasterReferrerGroupRow> items = groupPage.getContent().stream()
                .map(row -> new MasterReferrerGroupRow(
                        row.getReferrerId(),
                        row.getReferrerUid(),
                        row.getReferrerUsername(),
                        row.getReferrerGameUid(),
                        row.getTotalReferred(),
                        row.getWaitingLoginCount(),
                        row.getPendingApprovalCount(),
                        row.getApprovedPendingCollectCount(),
                        row.getCollectedCount(),
                        row.getRejectedCount(),
                        row.getLatestReferralAt()))
                .toList();

        return new MasterReferrerGroupOverview(
                stats == null ? 0L : stats.getTotalReferrers(),
                stats == null ? 0L : stats.getTotalReferrals(),
                stats == null ? 0L : stats.getPendingApprovalCount(),
                stats == null ? 0L : stats.getLoggedInUnlocked(),
                stats == null ? 0L : stats.getReferrerCollectedCount(),
                stats == null ? 0L : stats.getRefereeClaimedCount(),
                new PagedResponse<>(items, groupPage.getNumber(), groupPage.getSize(),
                        groupPage.getTotalElements(), groupPage.getTotalPages()));
    }

    @Transactional(readOnly = true)
    public MasterReferrerDetailResponse masterReferrerDetail(Long referrerId) {
        User referrer = users.findById(referrerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Referrer player not found"));

        List<MasterReferralSheetRow> rows = toSheetRows(referrals.findMasterReferralsByReferrer(referrerId));
        long waitingLoginCount = 0;
        long pendingApprovalCount = 0;
        long approvedPendingCollectCount = 0;
        long collectedCount = 0;
        long rejectedCount = 0;

        for (MasterReferralSheetRow row : rows) {
            if (row.referrerCollected()) {
                collectedCount++;
            } else if (row.masterRejected()) {
                rejectedCount++;
            } else if (row.masterApproved()) {
                approvedPendingCollectCount++;
            } else if (row.referredLoggedInAt() != null) {
                pendingApprovalCount++;
            } else {
                waitingLoginCount++;
            }
        }

        return new MasterReferrerDetailResponse(
                referrer.getId(),
                referrer.getUid(),
                referrer.getUsername(),
                referrer.getGameUid(),
                rows.size(),
                waitingLoginCount,
                pendingApprovalCount,
                approvedPendingCollectCount,
                collectedCount,
                rejectedCount,
                rows);
    }

    @Transactional
    public MessageResponse approveReferral(Long referralId) {
        PlayerReferral pr = referrals.findWithUsersById(referralId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Referral record not found"));

        if (pr.isReferrerCollected()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Referral reward has already been collected.");
        }
        if (pr.isMasterApproved() && pr.isReferrerCollectAvailable() && !pr.isMasterRejected()) {
            return new MessageResponse("Referral reward is already approved.");
        }

        Instant now = Instant.now();
        if (pr.getReferredLoggedInAt() == null) {
            if (pr.getReferred().isLoggedInOnce()) {
                pr.setReferredLoggedInAt(pr.getReferred().getLastLoginAt() != null
                        ? pr.getReferred().getLastLoginAt()
                        : now);
            } else {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Referred player has not logged in yet. Wait for them to log in before approving.");
            }
        }

        pr.setMasterRejected(false);
        pr.setMasterRejectedAt(null);
        pr.setMasterApproved(true);
        pr.setMasterApprovedAt(now);
        pr.setReferrerCollectAvailable(true);
        referrals.save(pr);

        notifications.notifyUser(pr.getReferrer(), NotificationType.PAYMENT,
                "₹8 Referral Reward Unlocked!",
                "Master Controller approved your referral for " + pr.getReferred().getUsername()
                        + ". Open Wallet or Refer & Earn to collect ₹8!",
                pr.getId());

        return new MessageResponse("Approved ₹8 reward for " + pr.getReferrer().getUsername()
                + " (referred " + pr.getReferred().getUsername() + ").");
    }

    @Transactional
    public MessageResponse approveAllForReferrer(Long referrerId) {
        User referrer = users.findById(referrerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Referrer player not found"));

        List<PlayerReferral> list = referrals.findWithUsersByReferrerId(referrerId);
        Instant now = Instant.now();
        List<PlayerReferral> toApprove = new java.util.ArrayList<>();

        for (PlayerReferral pr : list) {
            if (pr.isReferrerCollected() || pr.isMasterApproved() || pr.isMasterRejected()) {
                continue;
            }
            if (pr.getReferredLoggedInAt() == null && !pr.getReferred().isLoggedInOnce()) {
                continue;
            }
            if (pr.getReferredLoggedInAt() == null) {
                pr.setReferredLoggedInAt(pr.getReferred().getLastLoginAt() != null
                        ? pr.getReferred().getLastLoginAt()
                        : now);
            }
            pr.setMasterApproved(true);
            pr.setMasterApprovedAt(now);
            pr.setReferrerCollectAvailable(true);
            toApprove.add(pr);
        }

        if (toApprove.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "No logged-in referrals are waiting for approval under this player.");
        }

        referrals.saveAll(toApprove);
        BigDecimal unlockedTotal = REFERRER_REWARD.multiply(BigDecimal.valueOf(toApprove.size()));
        notifications.notifyUser(referrer, NotificationType.PAYMENT,
                "₹" + unlockedTotal + " Referral Rewards Unlocked!",
                "Master Controller approved " + toApprove.size() + " referral"
                        + (toApprove.size() == 1 ? "" : "s") + ". Open Wallet or Refer & Earn to collect!");

        return new MessageResponse("Approved " + toApprove.size() + " referral"
                + (toApprove.size() == 1 ? "" : "s") + " (₹" + unlockedTotal + ") for " + referrer.getUsername() + ".");
    }

    @Transactional
    public MessageResponse rejectReferral(Long referralId) {
        PlayerReferral pr = referrals.findWithUsersById(referralId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Referral record not found"));

        if (pr.isReferrerCollected()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Referral reward has already been collected.");
        }

        pr.setMasterApproved(false);
        pr.setMasterApprovedAt(null);
        pr.setReferrerCollectAvailable(false);
        pr.setMasterRejected(true);
        pr.setMasterRejectedAt(Instant.now());
        referrals.save(pr);

        notifications.notifyUser(pr.getReferrer(), NotificationType.PAYMENT,
                "Referral Not Approved",
                "Your referral for " + pr.getReferred().getUsername()
                        + " could not be approved by Master Controller.",
                pr.getId());

        return new MessageResponse("Marked referral for " + pr.getReferred().getUsername() + " as not approved.");
    }

    private List<MasterReferralSheetRow> toSheetRows(List<MasterReferralSheetView> rows) {
        if (rows == null || rows.isEmpty()) {
            return Collections.emptyList();
        }
        List<Long> referredIds = rows.stream()
                .map(MasterReferralSheetView::getReferredId)
                .distinct()
                .toList();
        Set<Long> screenshotUserIds = referredIds.isEmpty()
                ? Collections.emptySet()
                : userScreenshots.findUserIdsWithScreenshot(referredIds);

        return rows.stream()
                .map(row -> new MasterReferralSheetRow(
                        row.getId(),
                        row.getReferralCodeUsed(),
                        row.getReferrerId(),
                        row.getReferrerUid(),
                        row.getReferrerUsername(),
                        row.getReferrerGameUid(),
                        row.getReferredId(),
                        row.getReferredUid(),
                        row.getReferredUsername(),
                        row.getReferredGameUid(),
                        row.getRefereeRewardAmount(),
                        row.isRefereeClaimed(),
                        row.getReferrerRewardAmount(),
                        row.isReferrerCollectAvailable(),
                        row.isReferrerCollected(),
                        row.isMasterApproved(),
                        row.isMasterRejected(),
                        screenshotUserIds.contains(row.getReferredId()),
                        row.getCreatedAt(),
                        row.getReferredLoggedInAt(),
                        row.getMasterApprovedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public MasterReferralPlayerProfile masterPlayerProfile(Long userId) {
        User target = users.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player not found"));

        PlayerReferral pr = referrals.findWithUsersByReferredId(userId).orElse(null);
        boolean hasScreenshot = userScreenshots.existsById(userId);

        return new MasterReferralPlayerProfile(
                target.getId(),
                target.getUid(),
                target.getUsername(),
                target.getGameUid(),
                target.getEmail(),
                target.getUpiId(),
                target.getWalletBalance(),
                target.getWinningPoints(),
                target.isEmailVerified(),
                target.isLoggedInOnce(),
                target.getCreatedAt(),
                target.getLastLoginAt(),
                pr == null ? null : pr.getReferrer().getUid(),
                pr == null ? null : pr.getReferrer().getUsername(),
                pr == null ? target.getReferredPromoCode() : pr.getReferralCodeUsed(),
                hasScreenshot);
    }

    private String normalizeMasterStatus(String raw) {
        if (raw == null) return "ALL";
        return switch (raw.trim().toUpperCase(Locale.ROOT)) {
            case "PENDING_APPROVAL", "WAITING", "READY", "COLLECTED", "REJECTED" -> raw.trim().toUpperCase(Locale.ROOT);
            default -> "ALL";
        };
    }

    private String normalizeGroupFilter(String raw) {
        if (raw == null) return "ALL";
        return switch (raw.trim().toUpperCase(Locale.ROOT)) {
            case "PENDING_APPROVAL", "WAITING", "READY", "COLLECTED" -> raw.trim().toUpperCase(Locale.ROOT);
            default -> "ALL";
        };
    }
}

