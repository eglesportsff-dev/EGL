package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.LeaderboardClaimResponse;
import com.freefire.tournament.dto.AppDtos.LeaderboardCycleState;
import com.freefire.tournament.dto.AppDtos.LeaderboardPlayerProfile;
import com.freefire.tournament.dto.AppDtos.LeaderboardRow;
import com.freefire.tournament.dto.AppDtos.MasterLeaderboardClaimOverview;
import com.freefire.tournament.dto.AppDtos.MasterLeaderboardClaimRow;
import com.freefire.tournament.dto.AppDtos.PagedResponse;
import com.freefire.tournament.dto.AppDtos.RequestAction;
import com.freefire.tournament.dto.AuthDtos.MessageResponse;
import com.freefire.tournament.entity.LeaderboardClaimRequest;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.RequestStatus;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.TransactionType;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.entity.WalletTransaction;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.LeaderboardClaimRepository;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.UserRepository.UserCycleLeaderboardView;
import com.freefire.tournament.repository.WalletTransactionRepository;
import com.freefire.tournament.util.LeaderboardCycleUtil;
import com.freefire.tournament.util.LeaderboardCycleUtil.CycleInfo;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
public class LeaderboardService {
    private static final long CACHE_TTL_MS = 60_000L; // 60 seconds

    private record CachedBoard(String cycleKey, int limit, List<LeaderboardRow> rows, long expiresAtMs) {}

    private final UserRepository users;
    private final LeaderboardClaimRepository claims;
    private final PlayerService playerService;
    private final WalletTransactionRepository transactions;
    private final NotificationService notifications;
    private volatile CachedBoard cachedBoard;

    public LeaderboardService(UserRepository users,
                              LeaderboardClaimRepository claims,
                              PlayerService playerService,
                              WalletTransactionRepository transactions,
                              NotificationService notifications) {
        this.users = users;
        this.claims = claims;
        this.playerService = playerService;
        this.transactions = transactions;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<LeaderboardRow> global(int limit) {
        CycleInfo cycle = LeaderboardCycleUtil.currentCycle();
        int clampedLimit = Math.min(Math.max(limit, 1), 100);
        long now = System.currentTimeMillis();
        CachedBoard hit = cachedBoard;
        if (hit != null
                && cycle.cycleKey().equals(hit.cycleKey())
                && hit.limit() == clampedLimit
                && hit.expiresAtMs() > now) {
            return hit.rows();
        }

        List<UserCycleLeaderboardView> rows = users.findCycleLeaderboardRows(
                Role.USER, cycle.cycleKey(), PageRequest.of(0, clampedLimit));
        List<LeaderboardRow> result = buildRows(rows);
        List<LeaderboardRow> immutable = List.copyOf(result);
        cachedBoard = new CachedBoard(cycle.cycleKey(), clampedLimit, immutable, now + CACHE_TTL_MS);
        return immutable;
    }

    public List<LeaderboardRow> teamGlobal(int limit) {
        return global(limit);
    }

    @Transactional(readOnly = true)
    public LeaderboardCycleState cycleState(User authenticatedUser) {
        CycleInfo cycle = LeaderboardCycleUtil.currentCycle();
        List<LeaderboardRow> players = global(50);

        Integer myRank = null;
        BigDecimal myCyclePoints = BigDecimal.ZERO;
        BigDecimal myTotalWinningPoints = BigDecimal.ZERO;
        boolean canClaim = false;
        Integer claimableRank = null;
        BigDecimal claimableAmount = BigDecimal.ZERO;
        String myClaimStatus = "NONE";
        BigDecimal myClaimAmount = BigDecimal.ZERO;
        String myClaimRejectionReason = null;

        if (authenticatedUser != null && authenticatedUser.getRole() == Role.USER) {
            User fresh = authenticatedUser.getId() != null
                    ? authenticatedUser
                    : users.findById(authenticatedUser.getId()).orElse(authenticatedUser);
            myCyclePoints = LeaderboardCycleUtil.effectiveCyclePoints(fresh);
            myTotalWinningPoints = fresh.getWinningPoints() == null ? BigDecimal.ZERO : fresh.getWinningPoints();

            for (LeaderboardRow row : players) {
                if (fresh.getId().equals(row.playerId())) {
                    myRank = row.rank();
                    break;
                }
            }

            LeaderboardClaimRequest latestClaim = claims
                    .findTopByUserIdAndCycleKeyOrderByCreatedAtDesc(fresh.getId(), cycle.cycleKey())
                    .orElse(null);

            if (latestClaim != null) {
                myClaimStatus = latestClaim.getStatus().name();
                myClaimAmount = latestClaim.getRewardAmount();
                myClaimRejectionReason = latestClaim.getRejectionReason();
            }

            if (myRank != null && (myRank == 1 || myRank == 2)
                    && myCyclePoints.compareTo(LeaderboardCycleUtil.CLAIM_MIN_POINTS) >= 0) {
                BigDecimal rankPrize = myRank == 1
                        ? LeaderboardCycleUtil.FIRST_PLACE_REWARD
                        : LeaderboardCycleUtil.SECOND_PLACE_REWARD;
                claimableRank = myRank;
                claimableAmount = rankPrize;

                boolean userAlreadyActiveClaim = "PENDING".equals(myClaimStatus) || "APPROVED".equals(myClaimStatus);
                boolean rankAlreadyClaimed = claims.existsByCycleKeyAndClaimedRankAndStatusIn(
                        cycle.cycleKey(), myRank, List.of(RequestStatus.PENDING, RequestStatus.APPROVED));
                canClaim = !userAlreadyActiveClaim && !rankAlreadyClaimed;
            }
        }

        return new LeaderboardCycleState(
                cycle.cycleKey(),
                cycle.periodLabel(),
                cycle.endsLabel(),
                cycle.nextEndsLabel(),
                cycle.daysRemaining(),
                LeaderboardCycleUtil.CLAIM_MIN_POINTS,
                LeaderboardCycleUtil.FIRST_PLACE_REWARD,
                LeaderboardCycleUtil.SECOND_PLACE_REWARD,
                players,
                myRank,
                myCyclePoints,
                myTotalWinningPoints,
                canClaim,
                claimableRank,
                claimableAmount,
                myClaimStatus,
                myClaimAmount,
                myClaimRejectionReason);
    }

    @Transactional(readOnly = true)
    public LeaderboardPlayerProfile playerProfile(Long userId) {
        if (userId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Player ID required");
        }
        CycleInfo cycle = LeaderboardCycleUtil.currentCycle();
        List<LeaderboardRow> top = global(50);

        Integer foundRank = null;
        for (LeaderboardRow row : top) {
            if (userId.equals(row.playerId())) {
                foundRank = row.rank();
                break;
            }
        }
        if (foundRank == null || (foundRank != 1 && foundRank != 2)) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Only Rank #1 and Rank #2 profiles can be inspected from the leaderboard.");
        }

        User target = users.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player not found"));
        if (target.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Invalid player account");
        }

        String screenshot = playerService.getPlayerScreenshot(target.getId());
        return new LeaderboardPlayerProfile(
                target.getId(),
                target.getUid(),
                target.getUsername(),
                target.getGameUid(),
                foundRank,
                LeaderboardCycleUtil.effectiveCyclePoints(target),
                target.getWinningPoints() == null ? BigDecimal.ZERO : target.getWinningPoints(),
                cycle.periodLabel(),
                cycle.endsLabel(),
                screenshot);
    }

    @Transactional
    public LeaderboardClaimResponse submitClaim(User player) {
        if (player == null || player.getRole() != Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Player account required");
        }

        CycleInfo cycle = LeaderboardCycleUtil.currentCycle();
        User fresh = users.findById(player.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Player not found"));

        List<UserCycleLeaderboardView> freshTop = users.findCycleLeaderboardRows(
                Role.USER, cycle.cycleKey(), PageRequest.of(0, 10));

        Integer currentRank = null;
        BigDecimal currentPoints = LeaderboardCycleUtil.effectiveCyclePoints(fresh);
        for (int i = 0; i < freshTop.size(); i++) {
            if (fresh.getId().equals(freshTop.get(i).getId())) {
                currentRank = i + 1;
                currentPoints = freshTop.get(i).getCyclePoints() == null
                        ? BigDecimal.ZERO
                        : freshTop.get(i).getCyclePoints();
                break;
            }
        }

        if (currentRank == null || (currentRank != 1 && currentRank != 2)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Only Rank #1 and Rank #2 players in the current cycle can claim this reward.");
        }
        if (currentPoints.compareTo(LeaderboardCycleUtil.CLAIM_MIN_POINTS) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "You need at least 1500 points in the current 10-day cycle to claim.");
        }

        if (claims.existsByUserIdAndCycleKeyAndStatusIn(
                fresh.getId(), cycle.cycleKey(), List.of(RequestStatus.PENDING, RequestStatus.APPROVED))) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "You have already submitted or received a claim for this 10-day cycle.");
        }
        if (claims.existsByCycleKeyAndClaimedRankAndStatusIn(
                cycle.cycleKey(), currentRank, List.of(RequestStatus.PENDING, RequestStatus.APPROVED))) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Rank #" + currentRank + " prize claim for this cycle is already pending or approved.");
        }

        BigDecimal reward = currentRank == 1
                ? LeaderboardCycleUtil.FIRST_PLACE_REWARD
                : LeaderboardCycleUtil.SECOND_PLACE_REWARD;

        LeaderboardClaimRequest claim = new LeaderboardClaimRequest();
        claim.setUser(fresh);
        claim.setCycleKey(cycle.cycleKey());
        claim.setCycleLabel(cycle.periodLabel());
        claim.setClaimedRank(currentRank);
        claim.setRewardAmount(reward);
        claim.setCyclePoints(currentPoints);
        claim.setStatus(RequestStatus.PENDING);
        claims.save(claim);

        notifications.notifyUser(fresh, NotificationType.UPDATE,
                "Leaderboard Claim Requested",
                "Your Rank #" + currentRank + " claim request (₹" + reward + ") has been sent to the Master Controller for approval.");

        return new LeaderboardClaimResponse(
                "Claim request for ₹" + reward + " submitted! Waiting for Master Controller approval.",
                RequestStatus.PENDING.name(),
                currentRank,
                reward);
    }

    @Transactional(readOnly = true)
    public MasterLeaderboardClaimOverview masterClaims(String status, int page, int size) {
        RequestStatus parsedStatus = parseMasterStatus(status);
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);

        Page<LeaderboardClaimRequest> claimPage = claims.findAllForMaster(
                parsedStatus, PageRequest.of(safePage, safeSize));

        List<MasterLeaderboardClaimRow> items = claimPage.getContent().stream().map(c -> {
            User u = c.getUser();
            return new MasterLeaderboardClaimRow(
                    c.getId(),
                    u.getId(),
                    u.getUid(),
                    u.getUsername(),
                    u.getGameUid(),
                    c.getCycleKey(),
                    c.getCycleLabel(),
                    c.getClaimedRank(),
                    c.getRewardAmount(),
                    c.getCyclePoints(),
                    LeaderboardCycleUtil.effectiveCyclePoints(u),
                    u.getWinningPoints() == null ? BigDecimal.ZERO : u.getWinningPoints(),
                    c.getStatus(),
                    c.getRejectionReason(),
                    c.getCreatedAt(),
                    c.getReviewedAt());
        }).toList();

        return new MasterLeaderboardClaimOverview(
                claims.countByStatus(RequestStatus.PENDING),
                claims.countByStatus(RequestStatus.APPROVED),
                claims.countByStatus(RequestStatus.REJECTED),
                new PagedResponse<>(items, claimPage.getNumber(), claimPage.getSize(),
                        claimPage.getTotalElements(), claimPage.getTotalPages()));
    }

    @Transactional
    public MessageResponse approveClaim(Long claimId, User master) {
        LeaderboardClaimRequest claim = claims.findWithUserById(claimId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Leaderboard claim not found"));
        if (claim.getStatus() != RequestStatus.PENDING) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only pending claim requests can be approved");
        }

        User recipient = claim.getUser();
        BigDecimal reward = claim.getRewardAmount();
        recipient.setWalletBalance(recipient.getWalletBalance().add(reward));
        users.save(recipient);

        WalletTransaction tx = new WalletTransaction();
        tx.setUser(recipient);
        tx.setType(TransactionType.REWARD);
        tx.setAmount(reward);
        tx.setNote("Leaderboard Rank #" + claim.getClaimedRank() + " reward (" + claim.getCycleLabel() + ")");
        transactions.save(tx);

        claim.setStatus(RequestStatus.APPROVED);
        claim.setReviewedAt(Instant.now());
        claim.setReviewedBy(master);
        claims.save(claim);

        notifications.notifyUser(recipient, NotificationType.PAYMENT,
                "₹" + reward + " Leaderboard Reward Approved!",
                "Master Controller approved your Rank #" + claim.getClaimedRank()
                        + " leaderboard claim! ₹" + reward + " has been credited to your wallet.");

        return new MessageResponse("Approved Rank #" + claim.getClaimedRank() + " claim and credited ₹"
                + reward + " to " + recipient.getUsername() + ".");
    }

    @Transactional
    public MessageResponse rejectClaim(Long claimId, RequestAction action, User master) {
        LeaderboardClaimRequest claim = claims.findWithUserById(claimId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Leaderboard claim not found"));
        if (claim.getStatus() != RequestStatus.PENDING) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only pending claim requests can be rejected");
        }

        String reason = action != null && action.rejectionReason() != null && !action.rejectionReason().isBlank()
                ? action.rejectionReason().trim()
                : "Claim did not meet Master verification criteria.";

        claim.setStatus(RequestStatus.REJECTED);
        claim.setRejectionReason(reason);
        claim.setReviewedAt(Instant.now());
        claim.setReviewedBy(master);
        claims.save(claim);

        notifications.notifyUser(claim.getUser(), NotificationType.PAYMENT,
                "Leaderboard Claim Rejected",
                "Your Rank #" + claim.getClaimedRank() + " claim request was not approved: " + reason);

        return new MessageResponse("Rejected leaderboard claim for " + claim.getUser().getUsername() + ".");
    }

    public void evict() {
        cachedBoard = null;
    }

    private List<LeaderboardRow> buildRows(List<UserCycleLeaderboardView> rows) {
        List<LeaderboardRow> result = new ArrayList<>();
        for (UserCycleLeaderboardView user : rows) {
            BigDecimal cyclePts = user.getCyclePoints();
            if (cyclePts == null || cyclePts.signum() <= 0) {
                continue;
            }
            int rank = result.size() + 1;
            BigDecimal totalPts = user.getTotalWinningPoints() == null
                    ? BigDecimal.ZERO
                    : user.getTotalWinningPoints();
            boolean qualified = cyclePts.compareTo(LeaderboardCycleUtil.CLAIM_MIN_POINTS) >= 0;
            BigDecimal prizeAmount = rank == 1
                    ? LeaderboardCycleUtil.FIRST_PLACE_REWARD
                    : rank == 2
                            ? LeaderboardCycleUtil.SECOND_PLACE_REWARD
                            : BigDecimal.ZERO;

            result.add(new LeaderboardRow(
                    rank,
                    null,
                    null,
                    cyclePts,
                    totalPts,
                    qualified,
                    user.getId(),
                    user.getUsername(),
                    user.getUid(),
                    user.getGameUid(),
                    prizeAmount));
        }
        return result;
    }

    private RequestStatus parseMasterStatus(String raw) {
        if (raw == null || raw.isBlank()) {
            return RequestStatus.PENDING;
        }
        return switch (raw.trim().toUpperCase(Locale.ROOT)) {
            case "ALL" -> null;
            case "APPROVED" -> RequestStatus.APPROVED;
            case "REJECTED" -> RequestStatus.REJECTED;
            default -> RequestStatus.PENDING;
        };
    }
}
