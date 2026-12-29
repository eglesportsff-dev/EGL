package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.*;
import com.freefire.tournament.dto.AuthDtos.MessageResponse;
import com.freefire.tournament.entity.*;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.MatchRepository;
import com.freefire.tournament.repository.MatchParticipantRepository;
import com.freefire.tournament.repository.ControllerReviewRepository;
import com.freefire.tournament.repository.TeamInviteRepository;
import com.freefire.tournament.repository.TeamMemberRepository;
import com.freefire.tournament.repository.TeamRepository;
import com.freefire.tournament.repository.UserRepository;
import com.freefire.tournament.repository.WalletTransactionRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.math.BigDecimal;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class MatchService {
    private static final Logger log = LoggerFactory.getLogger(MatchService.class);
    private static final long ACTIVE_MATCHES_CACHE_TTL_MS = 30_000L; // 30 seconds

    private record CachedActiveMatches(int limit, List<MatchSummary> rows, long expiresAtMs) {
    }

    private final MatchRepository matches;
    private final ControllerReviewRepository controllerReviews;
    private final WalletTransactionRepository transactions;
    private final MatchParticipantRepository participants;
    private final TeamInviteRepository invites;
    private final TeamMemberRepository teamMembers;
    private final TeamRepository teams;
    private final UserRepository users;
    private final NotificationService notifications;
    private final LeaderboardService leaderboardService;
    private final LobbyRuleService lobbyRules;
    private volatile CachedActiveMatches cachedActiveMatches;

    public MatchService(MatchRepository matches, ControllerReviewRepository controllerReviews,
            WalletTransactionRepository transactions,
            MatchParticipantRepository participants, TeamInviteRepository invites,
            TeamMemberRepository teamMembers, TeamRepository teams,
            UserRepository users, NotificationService notifications,
            LeaderboardService leaderboardService, LobbyRuleService lobbyRules) {
        this.matches = matches;
        this.controllerReviews = controllerReviews;
        this.transactions = transactions;
        this.participants = participants;
        this.invites = invites;
        this.teamMembers = teamMembers;
        this.teams = teams;
        this.users = users;
        this.notifications = notifications;
        this.leaderboardService = leaderboardService;
        this.lobbyRules = lobbyRules;
    }

    @Transactional(readOnly = true)
    public List<MatchSummary> activeMatches(int limit) {
        int clampedLimit = Math.min(Math.max(limit, 1), 30);
        long now = System.currentTimeMillis();
        CachedActiveMatches hit = cachedActiveMatches;
        if (hit != null && hit.limit() == clampedLimit && hit.expiresAtMs() > now) {
            return hit.rows();
        }
        List<GameMatch> active = matches.findByActiveTrueOrderByMatchTimeAsc(PageRequest.of(0, clampedLimit));
        List<MatchSummary> list = List.copyOf(summaries(active));
        cachedActiveMatches = new CachedActiveMatches(clampedLimit, list, now + ACTIVE_MATCHES_CACHE_TTL_MS);
        return list;
    }

    private void evictActiveMatches() {
        cachedActiveMatches = null;
    }

    @Transactional(readOnly = true)
    public List<RegisteredMatchSummary> controllerMatches(User controller, int limit) {
        List<GameMatch> list = matches.findByCreatedByIdAndActiveTrueOrderByMatchTimeDesc(controller.getId()).stream()
                .limit(Math.min(limit, 30))
                .toList();
        return registeredSummaries(list);
    }

    @Transactional(readOnly = true)
    public List<RegisteredMatchSummary> upcomingMatchesForUser(User user) {
        List<GameMatch> list = participants.findUpcomingByUserId(user.getId()).stream()
                .map(MatchParticipant::getMatch)
                .toList();
        return registeredSummaries(list);
    }

    @Transactional(readOnly = true)
    public List<MasterMatchRow> masterMatches(String status) {
        Instant now = Instant.now();
        List<GameMatch> matchList = switch (status == null ? "live" : status) {
            case "history" -> matches.findHistoryMatches(now);
            case "upcoming" -> matches.findUpcomingMatches(now);
            default -> matches.findLiveMatches(now.plusSeconds(86400));
        };
        return masterRows(matchList);
    }

    @Transactional
    public MatchSummary create(CreateMatchRequest request, User creator) {
        if (request.matchTime() != null && !request.registerBefore().isBefore(request.matchTime())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Register before time must be before match time");
        }
        GameMatch match = new GameMatch();
        match.setTitle(request.title());
        match.setGameType(request.gameType());
        match.setVariant(request.variant());
        match.setEntryFee(safeAmount(request.entryFee()));
        match.setFirstReward(safeAmount(request.firstReward()));
        boolean battleRoyale = isBattleRoyale(match);
        boolean winnerOnly = usesWinnerOnlyResult(match);
        if (battleRoyale) {
            match.setPerKillReward(safeAmount(request.perKillReward()));
            match.setSecondReward(BigDecimal.ZERO);
            match.setThirdReward(BigDecimal.ZERO);
            match.setFourthReward(BigDecimal.ZERO);
            match.setFifthReward(BigDecimal.ZERO);
        } else {
            match.setPerKillReward(BigDecimal.ZERO);
            match.setSecondReward(winnerOnly ? BigDecimal.ZERO : safeAmount(request.secondReward()));
            match.setThirdReward(winnerOnly ? BigDecimal.ZERO : safeAmount(request.thirdReward()));
            match.setFourthReward(winnerOnly ? BigDecimal.ZERO : safeAmount(request.fourthReward()));
            match.setFifthReward(winnerOnly ? BigDecimal.ZERO : safeAmount(request.fifthReward()));
        }
        match.setRoomSize(request.roomSize());
        match.setMatchTime(request.matchTime());
        evictActiveMatches();
        match.setRegisterBefore(request.registerBefore());
        match.setTeamOnly(request.teamOnly());
        match.setCreatedBy(creator);
        GameMatch saved = matches.save(match);
        evictActiveMatches();
        String whenText = saved.getMatchTime() != null ? " · Time: " + formatIst(saved.getMatchTime()) : "";
        String rewardDetailsText = battleRoyale
                ? " · Per Kill: Rs " + saved.getPerKillReward() + " · Booyah: +Rs " + saved.getFirstReward() + "."
                : " · 1st Prize: Rs " + saved.getFirstReward() + ".";
        notifications.notifyAllPlayers(NotificationType.MATCH, "New match: " + saved.getTitle(),
                "Open for registration" + whenText + " · Entry: Rs " + saved.getEntryFee() + rewardDetailsText,
                saved.getId());
        return summary(saved);
    }

    @Transactional
    public MessageResponse deleteMatch(Long matchId, User controller) {
        GameMatch match = matches.findById(matchId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        if (controller.getRole() != Role.CONTROLLER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only controllers can delete matches");
        }
        if (match.getCreatedBy() == null || !match.getCreatedBy().getId().equals(controller.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can delete only matches created by you");
        }

        List<MatchParticipant> registeredPlayers = participants.findByMatchIdOrderByJoinedAtAsc(matchId);
        registeredPlayers.forEach(participant -> refundDeletedMatchEntry(match, participant.getUser()));
        invites.deleteByMatchId(matchId);
        participants.deleteByMatchId(matchId);
        matches.delete(match);
        evictActiveMatches();
        return new MessageResponse("Match deleted successfully.");
    }

    private void refundDeletedMatchEntry(GameMatch match, User user) {
        if (match.getEntryFee().signum() <= 0) {
            notifications.notifyUser(user, NotificationType.MATCH,
                    "Match deleted",
                    match.getTitle() + " was deleted by the match controller.");
            return;
        }
        user.setWalletBalance(user.getWalletBalance().add(match.getEntryFee()));
        users.save(user);
        WalletTransaction tx = new WalletTransaction();
        tx.setUser(user);
        tx.setType(TransactionType.REFUND);
        tx.setAmount(match.getEntryFee());
        tx.setNote("Refund for deleted match: " + match.getTitle());
        transactions.save(tx);
        notifications.notifyUser(user, NotificationType.MATCH,
                "Match deleted",
                match.getTitle() + " was deleted. Your entry fee has been refunded.");
    }

    @Transactional
    public void join(Long matchId, User user) {
        GameMatch match = matches.findById(matchId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        if (!match.isActive() || !Instant.now().isBefore(match.getRegisterBefore())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Registration Closed");
        }
        if (match.isTeamOnly()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This match requires team invite registration.");
        }
        ensureSeatsAvailable(match, 1);
        if (user.getWalletBalance().compareTo(match.getEntryFee()) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient wallet balance");
        }
        if (participants.existsByMatchIdAndUserId(matchId, user.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, alreadyRegisteredMessage(matchId, user.getId()));
        }
        lobbyRules.validatePlayerForMatch(match, user, true);
        deductEntryFee(match, user, "Entry fee: " + match.getTitle());
        MatchParticipant participant = new MatchParticipant();
        participant.setMatch(match);
        participant.setUser(user);
        participants.save(participant);
        evictActiveMatches();
        notifications.notifyUser(user, NotificationType.MATCH, "Match joined",
                "You are registered for " + match.getTitle() + ". Entry fee has been deducted.",
                match.getId());
    }

    @Transactional
    public TeamValidationResult validateTeamJoin(TeamJoinRequest request, User requester) {
        GameMatch match = matches.findById(request.matchId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        if (!match.isActive() || !Instant.now().isBefore(match.getRegisterBefore())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Registration Closed");
        }
        if (!match.isTeamOnly()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "This match is open registration. Register directly without player UIDs.");
        }
        int requiredTeamSize = teamSize(match.getVariant());
        if (requiredTeamSize <= 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This match cannot be joined as a team.");
        }
        ensureSeatsAvailable(match, requiredTeamSize);
        if (participants.existsByMatchIdAndUserId(match.getId(), requester.getId())) {
            return new TeamValidationResult(false, List.of(),
                    alreadyRegisteredMessage(match.getId(), requester.getId()));
        }
        try {
            lobbyRules.validatePlayerForMatch(match, requester, true);
        } catch (ApiException ex) {
            return new TeamValidationResult(false, List.of(), ex.getMessage());
        }
        int requiredInvitees = requiredTeamSize - 1;
        List<String> otherUids = normalizedUids(request.playerUids());
        log.info("validateTeamJoin: matchId={}, requesterGameUid={}, otherUids={}", match.getId(),
                requester.getGameUid(), otherUids);
        otherUids.forEach(uid -> {
            var present = users.findByGameUid(uid).isPresent();
            log.info("validateTeamJoin: lookup gameUid='{}' present={}", uid, present);
        });
        if (otherUids.size() != requiredInvitees) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This match requires exactly " + requiredInvitees
                    + " other player UID" + (requiredInvitees == 1 ? "." : "s."));
        }
        if (new LinkedHashSet<>(otherUids).size() != otherUids.size()) {
            return new TeamValidationResult(false, List.of(), "Each invited player UID must be unique.");
        }
        if (otherUids.stream().anyMatch(uid -> uid.equalsIgnoreCase(requester.getGameUid()))) {
            return new TeamValidationResult(false, List.of(requester.getGameUid()),
                    "Do not enter your own Gaming UID. You are added as the team leader automatically.");
        }
        List<String> missing = otherUids.stream()
                .filter(uid -> users.findByGameUid(uid).isEmpty() && users.findByUid(uid).isEmpty())
                .toList();
        if (!missing.isEmpty()) {
            return new TeamValidationResult(false, missing,
                    "The following player UIDs are not registered: " + String.join(", ", missing));
        }
        List<String> alreadyApplied = otherUids.stream()
                .map(uid -> users.findByGameUid(uid).or(() -> users.findByUid(uid)).get())
                .filter(user -> participants.existsByMatchIdAndUserId(match.getId(), user.getId()))
                .map(user -> user.getGameUid() == null ? user.getUid() : user.getGameUid())
                .toList();
        if (!alreadyApplied.isEmpty()) {
            return new TeamValidationResult(false, alreadyApplied,
                    "Already applied in this match: " + String.join(", ", alreadyApplied));
        }
        List<String> pendingInvites = otherUids.stream()
                .map(uid -> users.findByGameUid(uid).or(() -> users.findByUid(uid)).get())
                .filter(user -> invites
                        .findByMatchIdAndInviteeIdAndAcceptedFalseAndRejectedFalse(match.getId(), user.getId())
                        .isPresent())
                .map(user -> user.getGameUid() == null ? user.getUid() : user.getGameUid())
                .toList();
        if (!pendingInvites.isEmpty()) {
            return new TeamValidationResult(false, pendingInvites,
                    "Invite already pending for this match: " + String.join(", ", pendingInvites));
        }
        for (String uid : otherUids) {
            User invited = users.findByGameUid(uid).or(() -> users.findByUid(uid)).get();
            try {
                lobbyRules.validatePlayerForMatch(match, invited, false);
            } catch (ApiException ex) {
                return new TeamValidationResult(false, List.of(uid), ex.getMessage());
            }
        }
        return new TeamValidationResult(true, List.of(),
                "All player UIDs are registered. Send invite requests to continue.");
    }

    @Transactional
    public MessageResponse joinTeam(TeamJoinRequest request, User requester) {
        TeamValidationResult validation = validateTeamJoin(request, requester);
        if (!validation.valid()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, validation.message());
        }
        return inviteTeamMembers(request, requester);
    }

    private MessageResponse inviteTeamMembers(TeamJoinRequest request, User requester) {
        GameMatch match = matches.findById(request.matchId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        if (!match.isActive() || !Instant.now().isBefore(match.getRegisterBefore())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Registration Closed");
        }
        ensureSeatsAvailable(match, teamSize(match.getVariant()));
        Team team = teams.findByName(request.teamName().trim()).orElseGet(() -> {
            Team created = new Team();
            created.setName(request.teamName().trim());
            return teams.save(created);
        });
        List<User> invitees = normalizedUids(request.playerUids()).stream()
                .map(uid -> users.findByGameUid(uid)
                        .or(() -> users.findByUid(uid))
                        .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Player UID not found: " + uid)))
                .toList();
        var leader = requester;
        if (participants.existsByMatchIdAndUserId(match.getId(), leader.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, alreadyRegisteredMessage(match.getId(), leader.getId()));
        }
        if (leader.getWalletBalance().compareTo(match.getEntryFee()) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient wallet balance for team leader");
        }
        invitees.forEach(player -> {
            if (participants.existsByMatchIdAndUserId(match.getId(), player.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, alreadyRegisteredMessage(match.getId(), player.getId()));
            }
        });
        invitees.forEach(player -> invites.findByMatchIdAndInviteeId(match.getId(), player.getId())
                .filter(existingInvite -> !existingInvite.isRejected())
                .ifPresent(existingInvite -> {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "Invite already exists for this player. Ask them to accept from Notifications.");
                }));
        deductEntryFee(match, leader, "Team entry fee: " + match.getTitle() + " (" + team.getName() + ")");
        ensureTeamMember(team, leader);
        MatchParticipant leaderParticipant = new MatchParticipant();
        leaderParticipant.setMatch(match);
        leaderParticipant.setUser(leader);
        leaderParticipant.setTeam(team);
        participants.save(leaderParticipant);

        TeamInvite leaderInvite = findOrCreateTeamInvite(match, team, leader, leader);
        leaderInvite.setAccepted(true);
        leaderInvite.setRejected(false);
        leaderInvite.setAcceptedAt(Instant.now());
        leaderInvite.setRejectedAt(null);
        leaderInvite.setNote(cleanNote(request.note()));
        leaderInvite.setResponseNote("");
        invites.save(leaderInvite);

        invitees.forEach(player -> {
            TeamInvite invite = findOrCreateTeamInvite(match, team, leader, player);
            invite.setAccepted(false);
            invite.setRejected(false);
            invite.setAcceptedAt(null);
            invite.setRejectedAt(null);
            invite.setNote(cleanNote(request.note()));
            invite.setResponseNote("");
            invites.save(invite);
            evictActiveMatches();
            String noteText = cleanNote(request.note()).isBlank() ? "" : " Note: " + cleanNote(request.note());
            notifications.notifyUser(player, NotificationType.MATCH,
                    "Team Match Invitation",
                    leader.getUsername() + " invited you to team '" + team.getName() + "' for match '"
                            + match.getTitle() + "'." + noteText,
                    match.getId());
        });
        notifications.notifyUser(leader, NotificationType.MATCH,
                "Team invitations sent",
                "Your team invitation for '" + team.getName()
                        + "' has been sent. Members can accept from Notifications.",
                match.getId());
        return new MessageResponse(
                "Team invitations sent. Each invited player must accept from notifications to complete registration.");
    }

    private MessageResponse registerTeamMembers(TeamJoinRequest request, User requester) {
        GameMatch match = matches.findById(request.matchId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        List<User> teamPlayers = request.playerUids().stream()
                .map(uid -> users.findByGameUid(uid)
                        .or(() -> users.findByUid(uid))
                        .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Player UID not found: " + uid)))
                .toList();
        teamPlayers.forEach(user -> {
            String resolvedUid = user.getGameUid() == null ? user.getUid() : user.getGameUid();
            if (participants.existsByMatchIdAndUserId(match.getId(), user.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Player already registered for this match: " + resolvedUid);
            }
            if (user.getWalletBalance().compareTo(match.getEntryFee()) < 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "The following players have insufficient wallet balance: " + resolvedUid);
            }
        });
        teamPlayers.forEach(user -> {
            user.setWalletBalance(user.getWalletBalance().subtract(match.getEntryFee()));
            users.save(user);
            WalletTransaction tx = new WalletTransaction();
            tx.setUser(user);
            tx.setType(TransactionType.ENTRY_FEE);
            tx.setAmount(match.getEntryFee().negate());
            tx.setNote("Team entry fee: " + match.getTitle() + " (" + request.teamName() + ")");
            transactions.save(tx);
            MatchParticipant participant = new MatchParticipant();
            participant.setMatch(match);
            participant.setUser(user);
            participants.save(participant);
            evictActiveMatches();
        });
        notifications.notifyUsers(teamPlayers, NotificationType.MATCH,
                "Team Registered",
                "Your team '" + request.teamName() + "' has been registered for " + match.getTitle()
                        + ". Entry fees have been deducted.",
                match.getId());
        return new MessageResponse("Team registered successfully. Entry fees have been deducted from all players.");
    }

    private int teamSize(MatchVariant variant) {
        return switch (variant) {
            case BR_DUO, LONE_WOLF_2V2 -> 2;
            case BR_SQUAD, CS_SQUAD -> 4;
            default -> 1;
        };
    }

    @Transactional
    public MessageResponse acceptTeamInvite(Long matchId, User invitee) {
        TeamInvite invite = invites
                .findTopByMatchIdAndInviteeIdAndAcceptedFalseAndRejectedFalseOrderByCreatedAtDesc(matchId,
                        invitee.getId())
                .orElseThrow(
                        () -> new ApiException(HttpStatus.NOT_FOUND, "No pending team invite found for this match."));
        return acceptTeamInvite(invite, invitee, null);
    }

    private MessageResponse acceptTeamInvite(TeamInvite invite, User invitee, String responseNote) {
        if (invite.isAccepted()) {
            return new MessageResponse("Invite already accepted.");
        }
        if (invite.isRejected()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This invite was already rejected.");
        }
        GameMatch match = invite.getMatch();
        if (!match.isActive() || !Instant.now().isBefore(match.getRegisterBefore())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Registration Closed");
        }
        ensureSeatsAvailable(match, 1);
        if (invitee.getWalletBalance().compareTo(match.getEntryFee()) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Insufficient wallet balance to accept the invite.");
        }
        if (participants.existsByMatchIdAndUserId(match.getId(), invitee.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, alreadyRegisteredMessage(match.getId(), invitee.getId()));
        }
        lobbyRules.validatePlayerForMatch(match, invitee, true);
        deductEntryFee(match, invitee,
                "Team entry fee accepted: " + match.getTitle() + " (" + invite.getTeam().getName() + ")");
        ensureTeamMember(invite.getTeam(), invitee);
        MatchParticipant participant = new MatchParticipant();
        participant.setMatch(match);
        participant.setUser(invitee);
        participant.setTeam(invite.getTeam());
        participants.save(participant);
        evictActiveMatches();
        invite.setAccepted(true);
        invite.setAcceptedAt(Instant.now());
        invite.setResponseNote(cleanNote(responseNote));
        invites.save(invite);
        evictActiveMatches();
        notifications.notifyUser(invite.getInviter(), NotificationType.MATCH,
                "Team member accepted",
                invitee.getUsername() + " accepted your team invite for " + match.getTitle() + ".",
                match.getId());
        long pending = invites.countByMatchIdAndTeamIdAndAcceptedFalseAndRejectedFalse(match.getId(),
                invite.getTeam().getId());
        if (pending == 0) {
            List<User> allTeam = invites.findByMatchIdAndTeamId(match.getId(), invite.getTeam().getId()).stream()
                    .filter(TeamInvite::isAccepted)
                    .map(TeamInvite::getInvitee)
                    .toList();
            notifications.notifyUser(invite.getInviter(), NotificationType.MATCH,
                    "Team registration complete",
                    "All team members have accepted. Your team is now registered for " + match.getTitle() + ".",
                    match.getId());
            notifications.notifyUsers(allTeam, NotificationType.MATCH,
                    "Team registration successful",
                    "Your team is registered for " + match.getTitle() + " and entry fees have been paid.",
                    match.getId());
        }
        return new MessageResponse("Invite accepted and your entry fee has been deducted.");
    }

    private List<String> normalizedUids(List<String> rawUids) {
        return rawUids == null ? List.of()
                : rawUids.stream()
                        .map(uid -> uid == null ? "" : uid.trim())
                        .filter(uid -> !uid.isBlank())
                        .toList();
    }

    private String cleanNote(String note) {
        return note == null ? "" : note.trim();
    }

    private void deductEntryFee(GameMatch match, User user, String note) {
        user.setWalletBalance(user.getWalletBalance().subtract(match.getEntryFee()));
        users.save(user);
        WalletTransaction tx = new WalletTransaction();
        tx.setUser(user);
        tx.setType(TransactionType.ENTRY_FEE);
        tx.setAmount(match.getEntryFee().negate());
        tx.setNote(note);
        transactions.save(tx);
    }

    private void ensureSeatsAvailable(GameMatch match, int seatsNeeded) {
        long currentParticipants = participants.countByMatchId(match.getId());
        if (currentParticipants + seatsNeeded > match.getRoomSize()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Seat full");
        }
    }

    private TeamInvite findOrCreateTeamInvite(GameMatch match, Team team, User inviter, User invitee) {
        TeamInvite invite = invites.findByMatchIdAndInviteeId(match.getId(), invitee.getId())
                .orElseGet(TeamInvite::new);
        invite.setMatch(match);
        invite.setTeam(team);
        invite.setInviter(inviter);
        invite.setInvitee(invitee);
        return invite;
    }

    private String participantResultUid(MatchParticipant participant) {
        String gameUid = participant.getUser().getGameUid();
        return gameUid == null || gameUid.isBlank() ? participant.getUser().getUid() : gameUid;
    }

    private void ensureTeamMember(Team team, User user) {
        teamMembers.findByTeamIdAndUserId(team.getId(), user.getId()).orElseGet(() -> {
            TeamMember member = new TeamMember();
            member.setTeam(team);
            member.setUser(user);
            return teamMembers.save(member);
        });
    }

    private String alreadyRegisteredMessage(Long matchId, Long userId) {
        return participants.findByMatchIdAndUserId(matchId, userId)
                .map(participant -> participant.getTeam() == null
                        ? "Already registered for this match."
                        : "Already applied in this match with team " + participant.getTeam().getName() + ".")
                .orElse("Already registered for this match.");
    }

    public ControllerDashboardOverview controllerOverview(User controller) {
        long activeMatches = matches.countByActiveTrue();
        long matchesManaged = matches.countByCreatedById(controller.getId());
        BigDecimal rewardsDistributed = transactions.sumByType(TransactionType.REWARD);
        if (rewardsDistributed == null) {
            rewardsDistributed = BigDecimal.ZERO;
        }
        long pointUpdates = transactions.countByTypeIn(List.of(TransactionType.REWARD));
        long upcomingMatches = matches.countByActiveTrueAndMatchTimeAfter(Instant.now());
        return new ControllerDashboardOverview(activeMatches, matchesManaged, rewardsDistributed, pointUpdates,
                upcomingMatches);
    }

    @Transactional
    public void closeMatch(Long matchId) {
        GameMatch match = matches.findById(matchId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        match.setActive(false);
        evictActiveMatches();
        List<User> registeredPlayers = participants.findByMatchIdOrderByJoinedAtAsc(matchId).stream()
                .map(MatchParticipant::getUser)
                .toList();
        notifications.notifyUsers(registeredPlayers, NotificationType.MATCH,
                "Match closed",
                match.getTitle() + " has been closed by the controller.",
                match.getId());
    }

    @Transactional
    public MessageResponse updateRoomDetails(Long matchId, RoomDetailsRequest request) {
        GameMatch match = matches.findById(matchId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        match.setRoomId(request.roomId().trim());
        match.setRoomPassword(request.roomPassword().trim());
        evictActiveMatches();

        List<User> registeredPlayers = participants.findByMatchIdOrderByJoinedAtAsc(matchId).stream()
                .map(MatchParticipant::getUser)
                .toList();

        notifications.notifyUsers(registeredPlayers, NotificationType.MATCH,
                "Room details shared",
                "Room ID: " + match.getRoomId() + ". Password: " + match.getRoomPassword() + ".",
                match.getId());

        if (registeredPlayers.isEmpty()) {
            return new MessageResponse("Room details saved. No registered players yet.");
        }
        return new MessageResponse("Room details sent to " + registeredPlayers.size() + " registered player"
                + (registeredPlayers.size() == 1 ? "." : "s."));
    }

    @Transactional
    public MessageResponse updateMatchTime(Long matchId, MatchTimingRequest request) {
        GameMatch match = matches.findById(matchId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        if (!match.getRegisterBefore().isBefore(request.matchTime())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Register before time must be before match time");
        }
        match.setMatchTime(request.matchTime());
        evictActiveMatches();
        List<User> registeredPlayers = participants.findByMatchIdOrderByJoinedAtAsc(matchId).stream()
                .map(MatchParticipant::getUser)
                .toList();
        notifications.notifyUsers(registeredPlayers, NotificationType.MATCH,
                "Match schedule updated",
                match.getTitle() + " moved to " + formatIst(request.matchTime()) + ". Check Upcoming Matches.",
                match.getId());
        return new MessageResponse("Match time updated successfully.");
    }

    @Transactional
    public MessageResponse updatePrizePool(Long matchId, UpdatePrizePoolRequest request, User controller) {
        GameMatch match = matches.findById(matchId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        if (controller.getRole() != Role.CONTROLLER
                || match.getCreatedBy() == null
                || !match.getCreatedBy().getId().equals(controller.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can edit prize pools only for matches created by you");
        }
        if (!match.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot edit prize pool after match results are recorded");
        }

        boolean battleRoyale = isBattleRoyale(match);
        boolean winnerOnly = usesWinnerOnlyResult(match);
        match.setFirstReward(safeAmount(request.firstReward()));
        if (battleRoyale) {
            match.setPerKillReward(safeAmount(request.perKillReward()));
            match.setSecondReward(BigDecimal.ZERO);
            match.setThirdReward(BigDecimal.ZERO);
            match.setFourthReward(BigDecimal.ZERO);
            match.setFifthReward(BigDecimal.ZERO);
        } else {
            match.setPerKillReward(BigDecimal.ZERO);
            match.setSecondReward(winnerOnly ? BigDecimal.ZERO : safeAmount(request.secondReward()));
            match.setThirdReward(winnerOnly ? BigDecimal.ZERO : safeAmount(request.thirdReward()));
            match.setFourthReward(winnerOnly ? BigDecimal.ZERO : safeAmount(request.fourthReward()));
            match.setFifthReward(winnerOnly ? BigDecimal.ZERO : safeAmount(request.fifthReward()));
        }
        matches.save(match);
        evictActiveMatches();

        List<User> registeredPlayers = participants.findByMatchIdOrderByJoinedAtAsc(matchId).stream()
                .map(MatchParticipant::getUser)
                .toList();
        if (!registeredPlayers.isEmpty()) {
            String prizeSummary = battleRoyale
                    ? "Per Kill: Rs " + match.getPerKillReward() + ", Booyah: +Rs " + match.getFirstReward()
                    : winnerOnly
                            ? "Winner Prize: Rs " + match.getFirstReward()
                            : formatRankedPrizeSummary(match);
            notifications.notifyUsers(registeredPlayers, NotificationType.MATCH,
                    "Prize pool updated: " + match.getTitle(),
                    match.getTitle() + " rewards updated (" + prizeSummary + ").",
                    match.getId());
        }
        return new MessageResponse("Prize pool updated successfully.");
    }

    private String formatRankedPrizeSummary(GameMatch match) {
        java.util.List<String> parts = new java.util.ArrayList<>();
        parts.add("1st: Rs " + safeAmount(match.getFirstReward()));
        if (safeAmount(match.getSecondReward()).signum() > 0)
            parts.add("2nd: Rs " + safeAmount(match.getSecondReward()));
        if (safeAmount(match.getThirdReward()).signum() > 0)
            parts.add("3rd: Rs " + safeAmount(match.getThirdReward()));
        if (safeAmount(match.getFourthReward()).signum() > 0)
            parts.add("4th: Rs " + safeAmount(match.getFourthReward()));
        if (safeAmount(match.getFifthReward()).signum() > 0)
            parts.add("5th: Rs " + safeAmount(match.getFifthReward()));
        return String.join(", ", parts);
    }

    private BigDecimal safeAmount(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private static final DateTimeFormatter IST_FORMATTER = DateTimeFormatter
            .ofPattern("dd MMM, hh:mm a 'IST'", Locale.ENGLISH)
            .withZone(ZoneId.of("Asia/Kolkata"));

    private String formatIst(Instant instant) {
        return instant == null ? "TBA" : IST_FORMATTER.format(instant);
    }

    @Transactional(readOnly = true)
    public List<ParticipantSummary> participants(Long matchId) {
        return participants.findByMatchIdOrderByJoinedAtAsc(matchId).stream()
                .map(p -> {
                    String teamName = p.getTeam() == null ? "Solo" : p.getTeam().getName();
                    String gamingUid = p.getUser().getGameUid() == null || p.getUser().getGameUid().isBlank()
                            ? p.getUser().getUid()
                            : p.getUser().getGameUid();
                    return new ParticipantSummary(p.getUser().getId(), gamingUid, p.getUser().getUsername(),
                            gamingUid, teamName, p.getUser().getWalletBalance(), p.getUser().getWinningPoints());
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MatchPlayerRow> publicPlayers(Long matchId) {
        return participants.findByMatchIdOrderByJoinedAtAsc(matchId).stream()
                .map(p -> {
                    String teamName = p.getTeam() == null ? "Solo" : p.getTeam().getName();
                    String gamingUid = p.getUser().getGameUid() == null || p.getUser().getGameUid().isBlank()
                            ? p.getUser().getUid()
                            : p.getUser().getGameUid();
                    return new MatchPlayerRow(p.getUser().getUsername(), gamingUid, teamName);
                })
                .toList();
    }

    @Transactional
    public void awardMatchResults(Long matchId, MatchResultRequest request, User controller) {
        GameMatch match = matches.findById(matchId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Match not found"));
        if (match.getCreatedBy() == null || !match.getCreatedBy().getId().equals(controller.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You can submit results only for matches created by you");
        }
        if (!match.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Match results have already been recorded");
        }
        var enrollments = participants.findByMatchIdOrderByJoinedAtAsc(matchId);
        if (enrollments.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No participants registered for this match yet");
        }
        Map<String, MatchParticipant> participantByUid = enrollments.stream()
                .collect(Collectors.toMap(p -> participantResultUid(p), p -> p));
        Map<String, String> entryKeyByUid = enrollments.stream()
                .collect(Collectors.toMap(p -> participantResultUid(p), this::resultEntryKey));
        BigDecimal rewardsUpdated = BigDecimal.ZERO;
        BigDecimal pointsUpdated = BigDecimal.ZERO;
        int positionsUpdated = 0;
        String winnerSummary;

        if (isBattleRoyale(match)) {
            awardBattleRoyaleResults(match, enrollments, participantByUid, entryKeyByUid, request, controller);
            return;
        }

        if (usesWinnerOnlyResult(match)) {
            int maxWinners = Math.max(1, getWinnerCount(match));
            java.util.List<String> candidateUids = java.util.stream.Stream.of(
                    request.firstUid(), request.secondUid(), request.thirdUid(), request.fourthUid(),
                    request.fifthUid())
                    .filter(uid -> uid != null && !uid.isBlank())
                    .map(String::trim)
                    .toList();

            if (candidateUids.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Select at least one winner before submitting");
            }
            if (candidateUids.size() > maxWinners) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Selected winners exceed maximum allowed winners (" + maxWinners + ")");
            }
            if (new java.util.HashSet<>(candidateUids).size() < candidateUids.size()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Selected winners must be distinct");
            }

            java.util.List<MatchParticipant> winners = new java.util.ArrayList<>();
            java.util.Set<String> seenKeys = new java.util.HashSet<>();
            for (String uid : candidateUids) {
                MatchParticipant p = participantByUid.get(uid);
                if (p == null) {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "Selected winner is not registered in this match: " + uid);
                }
                if (!seenKeys.add(entryKeyByUid.get(uid))) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "One team or player can only be selected once");
                }
                winners.add(p);
            }

            BigDecimal winnerReward = safeAmount(match.getFirstReward());
            for (MatchParticipant winner : winners) {
                String msg = winnerReward.signum() > 0
                        ? "Congratulations! You won and Rs " + winnerReward + " has been added to your wallet."
                        : "Congratulations! You won " + match.getTitle() + ".";
                AwardTotals totals = awardPlacement(enrollments, winner, winnerReward, winnerReward,
                        "Congratulations! You won.",
                        msg);
                rewardsUpdated = rewardsUpdated.add(totals.rewardsUpdated());
                pointsUpdated = pointsUpdated.add(totals.pointsUpdated());
                positionsUpdated += 1;
            }

            winnerSummary = "Winners: "
                    + winners.stream().map(this::participantLabel).collect(Collectors.joining(" | "));
            Set<String> winningEntryKeys = winners.stream().map(this::resultEntryKey).collect(Collectors.toSet());

            enrollments.stream()
                    .filter(participant -> !winningEntryKeys.contains(resultEntryKey(participant)))
                    .map(MatchParticipant::getUser)
                    .forEach(user -> notifications.notifyUser(user, NotificationType.MATCH,
                            "Match completed",
                            "You can be better next time."));
            match.setActive(false);
            matches.saveAndFlush(match);
            evictActiveMatches();
            leaderboardService.evict();
            recordReview(match, controller, winnerSummary, rewardsUpdated, pointsUpdated, positionsUpdated);
            return;
        }

        record RankedSlot(int rank, String label, String uid, BigDecimal reward, String title, String msgPrefix) {
        }
        java.util.List<RankedSlot> allSlots = List.of(
                new RankedSlot(1, "1st", request.firstUid(), safeAmount(match.getFirstReward()),
                        "Congratulations! You won.", "Congratulations! You won and "),
                new RankedSlot(2, "2nd", request.secondUid(), safeAmount(match.getSecondReward()),
                        "Well done! You finished 2nd.", "You finished 2nd and "),
                new RankedSlot(3, "3rd", request.thirdUid(), safeAmount(match.getThirdReward()),
                        "Good effort! You finished 3rd.", "You finished 3rd and "),
                new RankedSlot(4, "4th", request.fourthUid(), safeAmount(match.getFourthReward()),
                        "Great performance! You finished 4th.", "You finished 4th and "),
                new RankedSlot(5, "5th", request.fifthUid(), safeAmount(match.getFifthReward()),
                        "Nice effort! You finished 5th.", "You finished 5th and "));

        java.util.List<RankedSlot> selectedSlots = allSlots.stream()
                .filter(slot -> slot.uid() != null && !slot.uid().isBlank())
                .map(slot -> new RankedSlot(slot.rank(), slot.label(), slot.uid().trim(), slot.reward(), slot.title(),
                        slot.msgPrefix()))
                .toList();

        if (selectedSlots.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select at least 1st winner before submitting results");
        }

        java.util.Set<String> winningEntryKeys = new java.util.HashSet<>();
        java.util.List<String> summaryParts = new java.util.ArrayList<>();
        java.util.List<java.util.Map.Entry<RankedSlot, MatchParticipant>> resolvedAwards = new java.util.ArrayList<>();

        for (RankedSlot slot : selectedSlots) {
            MatchParticipant participant = participantByUid.get(slot.uid());
            if (participant == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Selected winner (" + slot.label() + ") is not registered in this match");
            }
            if (!winningEntryKeys.add(entryKeyByUid.get(slot.uid()))) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "One team or player can only be selected for one prize position");
            }
            resolvedAwards.add(java.util.Map.entry(slot, participant));
        }

        for (var entry : resolvedAwards) {
            RankedSlot slot = entry.getKey();
            MatchParticipant participant = entry.getValue();
            String msg = slot.reward().signum() > 0
                    ? slot.msgPrefix() + "Rs " + slot.reward() + " has been added to your wallet."
                    : "You placed " + slot.label() + " in " + match.getTitle() + ".";
            AwardTotals totals = awardPlacement(enrollments, participant, slot.reward(), slot.reward(),
                    slot.title(), msg);
            rewardsUpdated = rewardsUpdated.add(totals.rewardsUpdated());
            pointsUpdated = pointsUpdated.add(totals.pointsUpdated());
            positionsUpdated += 1;
            summaryParts.add(slot.label() + ": " + participantLabel(participant));
        }

        winnerSummary = String.join(" | ", summaryParts);

        enrollments.stream()
                .filter(participant -> !winningEntryKeys.contains(resultEntryKey(participant)))
                .map(MatchParticipant::getUser)
                .forEach(user -> notifications.notifyUser(user, NotificationType.MATCH,
                        "Match completed",
                        "You can be better next time."));

        match.setActive(false);
        matches.saveAndFlush(match);
        evictActiveMatches();
        leaderboardService.evict();
        recordReview(match, controller, winnerSummary, rewardsUpdated, pointsUpdated, positionsUpdated);
    }

    private void awardBattleRoyaleResults(
            GameMatch match,
            List<MatchParticipant> enrollments,
            Map<String, MatchParticipant> participantByUid,
            Map<String, String> entryKeyByUid,
            MatchResultRequest request,
            User controller) {
        List<String> candidateUids = java.util.stream.Stream.of(
                request.firstUid(), request.secondUid(), request.thirdUid(), request.fourthUid(), request.fifthUid())
                .filter(uid -> uid != null && !uid.isBlank())
                .map(String::trim)
                .toList();

        if (candidateUids.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Select the Booyah winning team or player before submitting");
        }
        if (new java.util.HashSet<>(candidateUids).size() < candidateUids.size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Selected Booyah winners must be distinct");
        }

        Set<String> winningEntryKeys = new LinkedHashSet<>();
        for (String uid : candidateUids) {
            if (!participantByUid.containsKey(uid)) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Selected Booyah winner is not registered in this match: " + uid);
            }
            winningEntryKeys.add(entryKeyByUid.get(uid));
        }

        int maxWinners = match.isTeamOnly() ? 1 : Math.max(1, teamSize(match.getVariant()));
        if (match.isTeamOnly() && winningEntryKeys.size() > 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Select only one winning team for Booyah");
        }
        if (!match.isTeamOnly() && candidateUids.size() > maxWinners) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "You can select at most " + maxWinners + " Booyah winner" + (maxWinners == 1 ? "" : "s"));
        }

        Map<String, Integer> rawKills = request.killsByUid() != null ? request.killsByUid() : Collections.emptyMap();
        BigDecimal perKillReward = safeAmount(match.getPerKillReward());
        BigDecimal booyahBonus = safeAmount(match.getFirstReward());
        BigDecimal rewardsUpdated = BigDecimal.ZERO;
        BigDecimal pointsUpdated = BigDecimal.ZERO;
        int positionsUpdated = 0;
        int totalKillsCount = 0;
        List<String> booyahLabels = new java.util.ArrayList<>();

        for (MatchParticipant participant : enrollments) {
            String uid = participantResultUid(participant);
            Integer killsObj = rawKills.get(uid);
            int kills = killsObj == null ? 0 : killsObj;
            if (kills < 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Kills cannot be negative for player: " + uid);
            }
            totalKillsCount += kills;

            boolean isBooyahWinner = winningEntryKeys.contains(resultEntryKey(participant));
            if (isBooyahWinner) {
                booyahLabels.add(participantLabel(participant));
            }

            BigDecimal killPayout = perKillReward.multiply(BigDecimal.valueOf(kills));
            BigDecimal winPayout = isBooyahWinner ? booyahBonus : BigDecimal.ZERO;
            BigDecimal totalPayout = killPayout.add(winPayout);

            User recipient = participant.getUser();
            if (totalPayout.signum() > 0) {
                recipient.setWalletBalance(recipient.getWalletBalance().add(totalPayout));
                LeaderboardCycleUtilCheck: {
                    com.freefire.tournament.util.LeaderboardCycleUtil.awardPoints(recipient, totalPayout);
                }
                users.save(recipient);

                if (participant.getTeam() != null) {
                    participant.getTeam().setTotalWinningPoints(
                            participant.getTeam().getTotalWinningPoints().add(totalPayout));
                } else {
                    teamMembers.findFirstByUserId(recipient.getId()).ifPresent(member -> member.getTeam()
                            .setTotalWinningPoints(member.getTeam().getTotalWinningPoints().add(totalPayout)));
                }

                String note = "BR Result (" + match.getTitle() + "): " + kills + " kill" + (kills == 1 ? "" : "s")
                        + " (Rs " + killPayout + ")" + (isBooyahWinner ? " + Booyah Rs " + winPayout : "");
                WalletTransaction tx = new WalletTransaction();
                tx.setUser(recipient);
                tx.setType(TransactionType.REWARD);
                tx.setAmount(totalPayout);
                tx.setNote(note);
                transactions.save(tx);

                notifications.notifyUser(recipient, NotificationType.MATCH,
                        isBooyahWinner ? "BOOYAH! Match Reward Credited" : "Match Reward Credited",
                        (isBooyahWinner ? "Congratulations on Booyah! " : "")
                                + "You got " + kills + " kill" + (kills == 1 ? "" : "s")
                                + " (Rs " + killPayout + ")"
                                + (isBooyahWinner && winPayout.signum() > 0 ? " + Booyah Rs " + winPayout : "")
                                + ". Total Rs " + totalPayout + " added to your wallet.",
                        match.getId());

                rewardsUpdated = rewardsUpdated.add(totalPayout);
                pointsUpdated = pointsUpdated.add(totalPayout);
                positionsUpdated += 1;
            } else if (isBooyahWinner) {
                notifications.notifyUser(recipient, NotificationType.MATCH,
                        "BOOYAH! Match Won",
                        "Congratulations! You won " + match.getTitle() + " with " + kills + " kill"
                                + (kills == 1 ? "" : "s") + ".",
                        match.getId());
                positionsUpdated += 1;
            } else {
                notifications.notifyUser(recipient, NotificationType.MATCH,
                        "Match completed",
                        "You finished with " + kills + " kill" + (kills == 1 ? "" : "s")
                                + ". You can be better next time.");
            }
        }

        String winnerSummary = "Booyah: " + String.join(" | ", booyahLabels) + " | Total Kills: " + totalKillsCount;
        match.setActive(false);
        matches.saveAndFlush(match);
        evictActiveMatches();
        leaderboardService.evict();
        recordReview(match, controller, winnerSummary, rewardsUpdated, pointsUpdated, positionsUpdated);
    }

    private boolean isBattleRoyale(GameMatch match) {
        return match.getGameType() == GameType.BATTLE_ROYALE;
    }

    private boolean usesWinnerOnlyResult(GameMatch match) {
        return match.getGameType() == GameType.CLASH_SQUAD || match.getGameType() == GameType.LONE_WOLF;
    }

    private int getWinnerCount(GameMatch match) {
        if (match.isTeamOnly()) {
            return 1;
        }
        return teamSize(match.getVariant());
    }

    private AwardTotals awardPlacement(List<MatchParticipant> enrollments, MatchParticipant selected,
            BigDecimal reward, BigDecimal points, String title, String message) {
        User user = selected.getUser();
        List<MatchParticipant> recipients = selected.getTeam() == null
                ? List.of(selected)
                : enrollments.stream()
                        .filter(participant -> participant.getTeam() != null
                                && participant.getTeam().getId().equals(selected.getTeam().getId()))
                        .toList();

        if (reward.signum() > 0) {
            recipients.forEach(participant -> {
                User recipient = participant.getUser();
                recipient.setWalletBalance(recipient.getWalletBalance().add(reward));
                users.save(recipient);
                WalletTransaction tx = new WalletTransaction();
                tx.setUser(recipient);
                tx.setType(TransactionType.REWARD);
                tx.setAmount(reward);
                tx.setNote(message);
                transactions.save(tx);
            });
        }

        if (points.signum() > 0) {
            recipients.forEach(participant -> {
                User recipient = participant.getUser();
                com.freefire.tournament.util.LeaderboardCycleUtil.awardPoints(recipient, points);
                users.save(recipient);
            });
            BigDecimal teamPoints = points.multiply(BigDecimal.valueOf(recipients.size()));
            if (selected.getTeam() != null) {
                selected.getTeam().setTotalWinningPoints(selected.getTeam().getTotalWinningPoints().add(teamPoints));
            } else {
                teamMembers.findFirstByUserId(user.getId()).ifPresent(member -> member.getTeam()
                        .setTotalWinningPoints(member.getTeam().getTotalWinningPoints().add(points)));
            }
        }

        notifications.notifyUser(user, NotificationType.MATCH, title, message);
        recipients.stream()
                .map(MatchParticipant::getUser)
                .filter(recipient -> !recipient.getId().equals(user.getId()))
                .forEach(recipient -> {
                    String msg;
                    if (reward.signum() > 0) {
                        msg = message;
                    } else {
                        msg = "Your team result was approved and " + points + " winning points were added.";
                    }
                    notifications.notifyUser(recipient, NotificationType.MATCH, title, msg);
                });

        return new AwardTotals(
                reward.multiply(BigDecimal.valueOf(recipients.size())),
                points.multiply(BigDecimal.valueOf(recipients.size())));
    }

    private void recordReview(GameMatch match, User controller, String winnerSummary,
            BigDecimal rewardsUpdated, BigDecimal pointsUpdated, int positionsUpdated) {
        ControllerReview review = new ControllerReview();
        review.setMatchId(match.getId());
        review.setMatchTitle(match.getTitle());
        review.setGameType(match.getGameType());
        review.setVariant(match.getVariant());
        review.setController(controller);
        review.setWinnerSummary(winnerSummary);
        review.setRewardsUpdated(rewardsUpdated);
        review.setPointsUpdated(pointsUpdated);
        review.setPositionsUpdated(positionsUpdated);
        review.setReviewedAt(Instant.now());
        controllerReviews.save(review);
    }

    private String participantLabel(MatchParticipant participant) {
        String teamName = participant.getTeam() == null ? "Solo" : participant.getTeam().getName();
        return participant.getUser().getUsername() + " (" + teamName + ")";
    }

    private String resultEntryKey(MatchParticipant participant) {
        return participant.getTeam() == null ? "solo:" + participant.getUser().getId()
                : "team:" + participant.getTeam().getId();
    }

    private record AwardTotals(BigDecimal rewardsUpdated, BigDecimal pointsUpdated) {
    }

    @Transactional
    public void award(AwardPointsRequest request) {
        User user = participants.findByMatchIdOrderByJoinedAtAsc(request.matchId()).stream()
                .map(MatchParticipant::getUser)
                .filter(u -> u.getUid().equals(request.userUid()))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Participant not found in this match"));
        BigDecimal winningPoints = request.walletReward().signum() > 0 ? request.walletReward()
                : request.winningPoints();
        if (request.walletReward().signum() > 0) {
            user.setWalletBalance(user.getWalletBalance().add(request.walletReward()));
            users.save(user);
            WalletTransaction tx = new WalletTransaction();
            tx.setUser(user);
            tx.setType(TransactionType.REWARD);
            tx.setAmount(request.walletReward());
            tx.setNote(request.note() == null ? "Match wallet reward" : request.note());
            transactions.save(tx);
        }
        if (winningPoints.signum() > 0) {
            com.freefire.tournament.util.LeaderboardCycleUtil.awardPoints(user, winningPoints);
            users.save(user);
            teamMembers.findFirstByUserId(user.getId()).ifPresent(member -> member.getTeam()
                    .setTotalWinningPoints(member.getTeam().getTotalWinningPoints().add(winningPoints)));
            leaderboardService.evict();
        }
        String rewardMsg = (request.walletReward().signum() > 0 ? "Rs " + request.walletReward() + " added to wallet"
                : "")
                + (request.walletReward().signum() > 0 && winningPoints.signum() > 0 ? " and " : "")
                + (winningPoints.signum() > 0 ? winningPoints + " winning points awarded" : "");
        if (!rewardMsg.isBlank()) {
            notifications.notifyUser(user, NotificationType.MATCH,
                    "Match reward awarded",
                    rewardMsg + (request.note() != null && !request.note().isBlank() ? ". " + request.note() : "."),
                    request.matchId());
        }
    }

    public MatchSummary summary(GameMatch match) {
        long currentParticipants = participants.countByMatchId(match.getId());
        long pendingInvites = invites.countByMatchIdAndAcceptedFalseAndRejectedFalse(match.getId());
        return summaryWithCounts(match, currentParticipants, pendingInvites);
    }

    private List<MatchSummary> summaries(List<GameMatch> matchList) {
        if (matchList == null || matchList.isEmpty()) {
            return List.of();
        }
        List<Long> matchIds = matchList.stream().map(GameMatch::getId).toList();
        Map<Long, Long> participantCounts = participantCountMap(matchIds);
        Map<Long, Long> inviteCounts = pendingInviteCountMap(matchIds);
        return matchList.stream()
                .map(match -> summaryWithCounts(
                        match,
                        participantCounts.getOrDefault(match.getId(), 0L),
                        inviteCounts.getOrDefault(match.getId(), 0L)))
                .toList();
    }

    private List<RegisteredMatchSummary> registeredSummaries(List<GameMatch> matchList) {
        if (matchList == null || matchList.isEmpty()) {
            return List.of();
        }
        List<Long> matchIds = matchList.stream().map(GameMatch::getId).toList();
        Map<Long, Long> participantCounts = participantCountMap(matchIds);
        Map<Long, Long> inviteCounts = pendingInviteCountMap(matchIds);
        return matchList.stream()
                .map(match -> {
                    MatchSummary summary = summaryWithCounts(
                            match,
                            participantCounts.getOrDefault(match.getId(), 0L),
                            inviteCounts.getOrDefault(match.getId(), 0L));
                    return new RegisteredMatchSummary(summary.id(), summary.title(), summary.gameType(),
                            summary.variant(), summary.entryFee(), summary.firstReward(), summary.secondReward(),
                            summary.thirdReward(), summary.fourthReward(), summary.fifthReward(),
                            summary.perKillReward(),
                            summary.roomSize(), summary.matchTime(), summary.registerBefore(),
                            summary.registrationOpen(), summary.active(), summary.teamOnly(),
                            summary.currentParticipants(), summary.seatsLeft(), summary.pendingInvites(),
                            match.getRoomId(), match.getRoomPassword());
                })
                .toList();
    }

    private List<MasterMatchRow> masterRows(List<GameMatch> matchList) {
        if (matchList == null || matchList.isEmpty()) {
            return List.of();
        }
        List<Long> matchIds = matchList.stream().map(GameMatch::getId).toList();
        Map<Long, Long> participantCounts = participantCountMap(matchIds);
        return matchList.stream()
                .map(match -> masterRowWithCount(match, participantCounts.getOrDefault(match.getId(), 0L)))
                .toList();
    }

    private Map<Long, Long> participantCountMap(List<Long> matchIds) {
        if (matchIds.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<Long, Long> counts = new HashMap<>();
        participants.countByMatchIds(matchIds).forEach(row -> counts.put(row.getMatchId(), row.getCnt()));
        return counts;
    }

    private Map<Long, Long> pendingInviteCountMap(List<Long> matchIds) {
        if (matchIds.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<Long, Long> counts = new HashMap<>();
        invites.countPendingByMatchIds(matchIds).forEach(row -> counts.put(row.getMatchId(), row.getCnt()));
        return counts;
    }

    private MatchSummary summaryWithCounts(GameMatch match, long currentParticipants, long pendingInvites) {
        int seatsLeft = Math.max(0, match.getRoomSize() - (int) currentParticipants);
        return new MatchSummary(match.getId(), match.getTitle(), match.getGameType(), match.getVariant(),
                safeAmount(match.getEntryFee()), safeAmount(match.getFirstReward()),
                safeAmount(match.getSecondReward()),
                safeAmount(match.getThirdReward()), safeAmount(match.getFourthReward()),
                safeAmount(match.getFifthReward()), safeAmount(match.getPerKillReward()),
                match.getRoomSize(), match.getMatchTime(), match.getRegisterBefore(),
                match.isActive() && Instant.now().isBefore(match.getRegisterBefore()), match.isActive(),
                match.isTeamOnly(),
                currentParticipants, seatsLeft, pendingInvites);
    }

    public RegisteredMatchSummary registeredSummary(GameMatch match) {
        MatchSummary summary = summary(match);
        return new RegisteredMatchSummary(summary.id(), summary.title(), summary.gameType(), summary.variant(),
                summary.entryFee(), summary.firstReward(), summary.secondReward(), summary.thirdReward(),
                summary.fourthReward(), summary.fifthReward(), summary.perKillReward(),
                summary.roomSize(), summary.matchTime(), summary.registerBefore(), summary.registrationOpen(),
                summary.active(), summary.teamOnly(), summary.currentParticipants(), summary.seatsLeft(),
                summary.pendingInvites(), match.getRoomId(), match.getRoomPassword());
    }

    private MasterMatchRow masterRowWithCount(GameMatch match, long players) {
        BigDecimal entryTotal = safeAmount(match.getEntryFee()).multiply(BigDecimal.valueOf(players));
        int size = teamSize(match.getVariant());
        BigDecimal rewardTotal;
        if (isBattleRoyale(match)) {
            rewardTotal = safeAmount(match.getFirstReward()).multiply(BigDecimal.valueOf(size))
                    .add(safeAmount(match.getPerKillReward()).multiply(BigDecimal.valueOf(players)));
        } else if (usesWinnerOnlyResult(match)) {
            rewardTotal = safeAmount(match.getFirstReward()).multiply(BigDecimal.valueOf(size));
        } else {
            rewardTotal = safeAmount(match.getFirstReward())
                    .add(safeAmount(match.getSecondReward()))
                    .add(safeAmount(match.getThirdReward()))
                    .add(safeAmount(match.getFourthReward()))
                    .add(safeAmount(match.getFifthReward()))
                    .multiply(BigDecimal.valueOf(size));
        }
        return new MasterMatchRow(match.getId(), match.getTitle(), match.getGameType(), match.getVariant(),
                match.getMatchTime(), match.getRegisterBefore(), players, entryTotal, rewardTotal,
                entryTotal.subtract(rewardTotal), match.isActive());
    }
}
