package com.freefire.tournament.controller;

import com.freefire.tournament.dto.AppDtos.CollabDashboardResponse;
import com.freefire.tournament.dto.AppDtos.CollabInfluencerSummary;
import com.freefire.tournament.dto.AppDtos.CreateCollabRequest;
import com.freefire.tournament.dto.AppDtos.CreateStaffRequest;
import com.freefire.tournament.dto.AppDtos.ControllerOverviewRow;
import com.freefire.tournament.dto.AppDtos.LobbyPointRuleDto;
import com.freefire.tournament.dto.AppDtos.LobbyPointRuleRequest;
import com.freefire.tournament.dto.AppDtos.MasterBulkDeleteRequest;
import com.freefire.tournament.dto.AppDtos.MasterCleanupResponse;
import com.freefire.tournament.dto.AppDtos.MasterFreeClaimsOverview;
import com.freefire.tournament.dto.AppDtos.MasterLeaderboardClaimOverview;
import com.freefire.tournament.dto.AppDtos.MasterManagedPlayersOverview;
import com.freefire.tournament.dto.AppDtos.MasterMatchRow;
import com.freefire.tournament.dto.AppDtos.MasterReferralOverview;
import com.freefire.tournament.dto.AppDtos.MasterReferralPlayerProfile;
import com.freefire.tournament.dto.AppDtos.MasterReferrerDetailResponse;
import com.freefire.tournament.dto.AppDtos.MasterReferrerGroupOverview;
import com.freefire.tournament.dto.AppDtos.ManualPointsRequest;
import com.freefire.tournament.dto.AppDtos.PendingDepositRow;
import com.freefire.tournament.dto.AppDtos.PendingWithdrawRow;
import com.freefire.tournament.dto.AppDtos.QrRequest;
import com.freefire.tournament.dto.AppDtos.QrResponse;
import com.freefire.tournament.dto.AppDtos.PagedResponse;
import com.freefire.tournament.dto.AppDtos.RequestAction;
import com.freefire.tournament.dto.AppDtos.SeasonResetSummary;
import com.freefire.tournament.dto.AuthDtos.MessageResponse;
import com.freefire.tournament.service.AdminService;
import com.freefire.tournament.service.CollabService;
import com.freefire.tournament.service.CurrentUserService;
import com.freefire.tournament.service.LeaderboardService;
import com.freefire.tournament.service.LobbyRuleService;
import com.freefire.tournament.service.MasterService;
import com.freefire.tournament.service.MatchService;
import com.freefire.tournament.service.PlayerReferralService;
import com.freefire.tournament.service.PlayerService;
import com.freefire.tournament.service.StaffService;
import com.freefire.tournament.service.WalletService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/master")
public class MasterController {
    private final WalletService walletService;
    private final StaffService staffService;
    private final MasterService masterService;
    private final MatchService matchService;
    private final CollabService collabService;
    private final PlayerReferralService playerReferralService;
    private final PlayerService playerService;
    private final AdminService adminService;
    private final LeaderboardService leaderboardService;
    private final LobbyRuleService lobbyRuleService;
    private final CurrentUserService currentUser;

    public MasterController(WalletService walletService, StaffService staffService, MasterService masterService,
            MatchService matchService, CollabService collabService,
            PlayerReferralService playerReferralService, PlayerService playerService,
            AdminService adminService, LeaderboardService leaderboardService,
            LobbyRuleService lobbyRuleService,
            CurrentUserService currentUser) {
        this.walletService = walletService;
        this.staffService = staffService;
        this.masterService = masterService;
        this.matchService = matchService;
        this.collabService = collabService;
        this.playerReferralService = playerReferralService;
        this.playerService = playerService;
        this.adminService = adminService;
        this.leaderboardService = leaderboardService;
        this.lobbyRuleService = lobbyRuleService;
        this.currentUser = currentUser;
    }

    @PostMapping("/controllers")
    public Map<String, Long> createController(@Valid @RequestBody CreateStaffRequest request) {
        return Map.of("controllerProfileId", staffService.createController(request));
    }

    @GetMapping("/controllers")
    public List<ControllerOverviewRow> controllers() {
        return masterService.controllerOverview();
    }

    @PostMapping("/withdraw/complete")
    public MessageResponse completeWithdraw(@Valid @RequestBody RequestAction action) {
        walletService.completeWithdraw(action);
        return new MessageResponse("Withdrawal completed and wallet deducted");
    }

    @PostMapping("/withdraw/reject")
    public MessageResponse rejectWithdraw(@Valid @RequestBody RequestAction action) {
        walletService.rejectWithdraw(action);
        return new MessageResponse("Withdrawal rejected");
    }

    @PostMapping("/deposit/approve")
    public MessageResponse approveDeposit(@Valid @RequestBody RequestAction action) {
        walletService.approveDeposit(action);
        return new MessageResponse("Deposit approved and wallet updated");
    }

    @PostMapping("/deposit/reject")
    public MessageResponse rejectDeposit(@Valid @RequestBody RequestAction action) {
        walletService.rejectDeposit(action);
        return new MessageResponse("Deposit rejected");
    }

    @GetMapping("/deposits/pending")
    public PagedResponse<PendingDepositRow> pendingDeposits(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {
        return masterService.pendingDeposits(page, size);
    }

    @GetMapping("/withdraws/pending")
    public PagedResponse<PendingWithdrawRow> pendingWithdraws(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {
        return masterService.pendingWithdraws(page, size);
    }

    @PostMapping("/qr")
    public QrResponse updateQr(@Valid @RequestBody QrRequest request) {
        return masterService.updateQr(currentUser.get(), request);
    }

    @GetMapping("/matches")
    public List<MasterMatchRow> matches(@RequestParam(defaultValue = "live") String status) {
        return matchService.masterMatches(status);
    }

    @GetMapping("/free-claims")
    public MasterFreeClaimsOverview freeClaims(@RequestParam(defaultValue = "ALL") String range) {
        return masterService.freeClaimsOverview(range);
    }

    @PostMapping("/reset-season")
    public SeasonResetSummary resetSeason() {
        return masterService.resetSeasonData();
    }

    @PostMapping("/manual-points")
    public MessageResponse manualPoints(@Valid @RequestBody ManualPointsRequest request) {
        return masterService.updateManualPoints(request);
    }

    @PostMapping("/collabs")
    public CollabInfluencerSummary createCollab(@Valid @RequestBody CreateCollabRequest request) {
        return collabService.createInfluencer(request);
    }

    @GetMapping("/collabs")
    public List<CollabInfluencerSummary> listCollabs() {
        return collabService.listInfluencers();
    }

    @GetMapping("/collabs/referrals")
    public CollabDashboardResponse referralReport(@RequestParam(required = false) String code,
            @RequestParam(defaultValue = "all") String range,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return collabService.getMasterReferralReport(code, range, q, page, size);
    }

    @PostMapping("/collabs/{id}/toggle")
    public MessageResponse toggleCollab(@PathVariable Long id) {
        return collabService.toggleInfluencer(id);
    }

    @DeleteMapping("/collabs/{id}")
    public MessageResponse deleteCollab(@PathVariable Long id) {
        return collabService.deleteInfluencer(id);
    }

    @GetMapping("/referrals")
    public MasterReferralOverview playerReferrals(@RequestParam(defaultValue = "ALL") String status,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return playerReferralService.masterSheet(status, q, page, size);
    }

    @GetMapping("/referrals/groups")
    public MasterReferrerGroupOverview referralGroups(@RequestParam(defaultValue = "ALL") String filter,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return playerReferralService.masterReferrerGroups(filter, q, page, size);
    }

    @GetMapping("/referrals/referrer/{referrerId}")
    public MasterReferrerDetailResponse referralGroupDetail(@PathVariable Long referrerId) {
        return playerReferralService.masterReferrerDetail(referrerId);
    }

    @PostMapping("/referrals/{referralId}/approve")
    public MessageResponse approveReferral(@PathVariable Long referralId) {
        return playerReferralService.approveReferral(referralId);
    }

    @PostMapping("/referrals/{referralId}/reject")
    public MessageResponse rejectReferral(@PathVariable Long referralId) {
        return playerReferralService.rejectReferral(referralId);
    }

    @PostMapping("/referrals/referrer/{referrerId}/approve-all")
    public MessageResponse approveAllReferralsForReferrer(@PathVariable Long referrerId) {
        return playerReferralService.approveAllForReferrer(referrerId);
    }

    @GetMapping("/referrals/player/{userId}")
    public MasterReferralPlayerProfile referralPlayerProfile(@PathVariable Long userId) {
        return playerReferralService.masterPlayerProfile(userId);
    }

    @GetMapping("/referrals/player/{userId}/screenshot")
    public ResponseEntity<Map<String, String>> referralPlayerScreenshot(@PathVariable Long userId) {
        String url = playerService.getPlayerScreenshot(userId);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(24)).cachePublic())
                .body(Map.of("screenshotUrl", url));
    }

    @GetMapping("/players")
    public MasterManagedPlayersOverview players(@RequestParam(defaultValue = "ALL") String filter,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return playerService.masterPlayers(filter, q, page, size);
    }

    @DeleteMapping("/players/{id}")
    public MessageResponse deletePlayer(@PathVariable Long id) {
        adminService.deletePlayerAsMaster(id);
        return new MessageResponse("Inactive player and all associated data deleted cleanly.");
    }

    @PostMapping("/players/bulk-delete")
    public MasterCleanupResponse bulkDeletePlayers(@Valid @RequestBody MasterBulkDeleteRequest request) {
        int deleted = adminService.deletePlayersAsMaster(request.playerIds());
        return new MasterCleanupResponse(
                "Deleted " + deleted + " player" + (deleted == 1 ? "" : "s") + " and freed database space.",
                deleted);
    }

    @PostMapping("/players/cleanup-pending")
    public MasterCleanupResponse cleanupPendingSignups() {
        return playerService.cleanupExpiredPendingRegistrations();
    }

    @GetMapping("/leaderboard-claims")
    public MasterLeaderboardClaimOverview leaderboardClaims(@RequestParam(defaultValue = "PENDING") String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return leaderboardService.masterClaims(status, page, size);
    }

    @PostMapping("/leaderboard-claims/{id}/approve")
    public MessageResponse approveLeaderboardClaim(@PathVariable Long id) {
        return leaderboardService.approveClaim(id, currentUser.get());
    }

    @PostMapping("/leaderboard-claims/{id}/reject")
    public MessageResponse rejectLeaderboardClaim(@PathVariable Long id,
            @RequestBody(required = false) RequestAction action) {
        return leaderboardService.rejectClaim(id, action, currentUser.get());
    }

    @GetMapping("/lobby-rules")
    public List<LobbyPointRuleDto> lobbyRules() {
        return lobbyRuleService.getAllRules();
    }

    @PostMapping("/lobby-rules")
    public List<LobbyPointRuleDto> createLobbyRule(@Valid @RequestBody LobbyPointRuleRequest request) {
        return lobbyRuleService.createRule(request);
    }

    @PutMapping("/lobby-rules/{id}")
    public List<LobbyPointRuleDto> updateLobbyRule(@PathVariable Long id,
            @Valid @RequestBody LobbyPointRuleRequest request) {
        return lobbyRuleService.updateRule(id, request);
    }

    @PostMapping("/lobby-rules/{id}/toggle")
    public List<LobbyPointRuleDto> toggleLobbyRule(@PathVariable Long id) {
        return lobbyRuleService.toggleRule(id);
    }

    @DeleteMapping("/lobby-rules/{id}")
    public List<LobbyPointRuleDto> deleteLobbyRule(@PathVariable Long id) {
        return lobbyRuleService.deleteRule(id);
    }
}
