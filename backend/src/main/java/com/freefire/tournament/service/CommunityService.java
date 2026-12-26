package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.*;
import com.freefire.tournament.dto.AuthDtos.MessageResponse;
import com.freefire.tournament.entity.*;
import com.freefire.tournament.exception.ApiException;
import com.freefire.tournament.repository.*;
import jakarta.annotation.PreDestroy;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Stream;

@Service
public class CommunityService {
    private static final long MESSAGE_CACHE_TTL_MS = 60_000L; // 60 seconds (evicted on send)
    private static final long POLL_CACHE_TTL_MS = 12_000L; // 12 seconds (evicted on create/vote/close)
    private static final long PRUNE_COOLDOWN_MS = 45_000L;

    private record CachedMessages(List<GlobalMessageRow> rows, long expiresAtMs) {}
    private record CachedPollSnapshot(List<Poll> polls, Map<Long, Long> optionCounts, long expiresAtMs) {}

    private final GlobalMessageRepository globalMessages;
    private final PollRepository polls;
    private final PollOptionRepository pollOptions;
    private final PollVoteRepository pollVotes;
    private final NotificationService notifications;
    private final TransactionTemplate transactionTemplate;
    private final AtomicLong lastPruneAtMs = new AtomicLong(0L);
    private final ExecutorService chatAsyncExecutor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "nexus-chat-prune");
        t.setDaemon(true);
        return t;
    });
    private volatile CachedMessages cachedMessages;
    private volatile CachedPollSnapshot cachedPolls;

    public CommunityService(GlobalMessageRepository globalMessages, PollRepository polls,
                            PollOptionRepository pollOptions, PollVoteRepository pollVotes,
                            NotificationService notifications,
                            PlatformTransactionManager transactionManager) {
        this.globalMessages = globalMessages;
        this.polls = polls;
        this.pollOptions = pollOptions;
        this.pollVotes = pollVotes;
        this.notifications = notifications;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @PreDestroy
    public void shutdown() {
        chatAsyncExecutor.shutdownNow();
    }

    @Transactional
    public MessageResponse sendGlobalMessage(String content, User sender) {
        if (content == null || content.trim().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message content cannot be empty");
        }
        if (content.length() > 1000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message content is too long");
        }

        // EMOJI CHECK: Players cannot use emojis, staff can
        if (sender.getRole() == Role.USER && containsEmoji(content)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Players are not allowed to use emojis in community chat");
        }

        GlobalMessage message = new GlobalMessage();
        message.setUser(sender);
        message.setContent(content.trim());
        message.setCreatedAt(Instant.now());
        GlobalMessage saved = globalMessages.save(message);

        // Append into RAM cache immediately so polling clients don't hit DB unnecessarily
        appendMessageToCache(toMessageRow(saved), sender.getRole() == Role.USER);
        scheduleAsyncPrune();

        String senderLabel = sender.getRole() == Role.USER
                ? sender.getUsername()
                : sender.getUsername() + " (Staff)";
        notifications.notifyAllPlayersExcept(sender.getId(), NotificationType.MESSAGE,
                "Chat: " + senderLabel,
                saved.getContent(),
                saved.getId());

        return new MessageResponse("Message sent successfully");
    }

    private void appendMessageToCache(GlobalMessageRow newRow, boolean fromPlayer) {
        CachedMessages hit = cachedMessages;
        if (hit == null) {
            return;
        }
        long now = System.currentTimeMillis();
        List<GlobalMessageRow> next = new ArrayList<>(hit.rows());
        next.add(newRow);
        if (fromPlayer) {
            long playerMsgCount = next.stream().filter(r -> !isStaffStatus(r.senderStatus())).count();
            if (playerMsgCount > 10) {
                for (int i = 0; i < next.size(); i++) {
                    if (!isStaffStatus(next.get(i).senderStatus())) {
                        next.remove(i);
                        break;
                    }
                }
            }
        }
        cachedMessages = new CachedMessages(List.copyOf(next), now + MESSAGE_CACHE_TTL_MS);
    }

    private boolean isStaffStatus(String status) {
        return "ADMIN".equals(status) || "CONTROLLER".equals(status) || "MASTER_CONTROLLER".equals(status);
    }

    private void scheduleAsyncPrune() {
        long now = System.currentTimeMillis();
        long prev = lastPruneAtMs.get();
        if (now - prev < PRUNE_COOLDOWN_MS || !lastPruneAtMs.compareAndSet(prev, now)) {
            return;
        }
        Runnable task = () -> chatAsyncExecutor.execute(() -> {
            try {
                transactionTemplate.executeWithoutResult(status -> pruneMessages());
            } catch (Exception ignored) {
                // Non-fatal background pruning
            }
        });
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
        } else {
            task.run();
        }
    }

    @Transactional(readOnly = true)
    public List<GlobalMessageRow> getGlobalMessages() {
        long now = System.currentTimeMillis();
        CachedMessages hit = cachedMessages;
        if (hit != null && hit.expiresAtMs() > now) {
            return hit.rows();
        }

        // 1. Get the last 10 player messages
        List<GlobalMessage> playersMsgs = globalMessages.findRecentPlayerMessages(
                Role.USER, PageRequest.of(0, 10));

        // 2. Get all staff messages from the last 24 hours
        Instant since24h = Instant.now().minusSeconds(24 * 60 * 60);
        List<GlobalMessage> staffMsgs = globalMessages.findRecentStaffMessages(
                List.of(Role.ADMIN, Role.CONTROLLER, Role.MASTER_CONTROLLER), since24h);

        // 3. Merge and sort chronologically (oldest first) for the chat room view
        List<GlobalMessageRow> rows = Stream.concat(playersMsgs.stream(), staffMsgs.stream())
                .sorted(Comparator.comparing(GlobalMessage::getCreatedAt))
                .map(this::toMessageRow)
                .toList();
        cachedMessages = new CachedMessages(rows, now + MESSAGE_CACHE_TTL_MS);
        return rows;
    }

    public void evictMessageCache() {
        cachedMessages = null;
    }

    private GlobalMessageRow toMessageRow(GlobalMessage msg) {
        User u = msg.getUser();
        Instant oneWeekAgo = Instant.now().minusSeconds(7 * 24 * 60 * 60);
        Instant oneMonthAgo = Instant.now().minusSeconds(30 * 24 * 60 * 60);

        String status;
        if (u.getLastActivityAt() != null && u.getLastActivityAt().isAfter(oneWeekAgo)) {
            status = "ACTIVE";
        } else if (u.getLastActivityAt() != null && u.getLastActivityAt().isAfter(oneMonthAgo)) {
            status = "RECENT";
        } else {
            status = "INACTIVE";
        }

        return new GlobalMessageRow(
                msg.getId(),
                u.getId(),
                u.getUsername(),
                u.getGameUid(),
                "",
                u.getWinningPoints(),
                status,
                msg.getContent(),
                msg.getCreatedAt()
        );
    }

    @Transactional
    public void pruneMessages() {
        // 1. Find the 10th player message's timestamp to prune older ones
        List<GlobalMessage> playersMsgs = globalMessages.findRecentPlayerMessages(
                Role.USER, PageRequest.of(0, 10));
        if (playersMsgs.size() >= 10) {
            Instant oldestAllowedPlayerTime = playersMsgs.get(playersMsgs.size() - 1).getCreatedAt();
            globalMessages.deleteOldPlayerMessages(Role.USER, oldestAllowedPlayerTime);
        }

        // 2. Delete staff messages older than 24 hours
        Instant threshold24h = Instant.now().minusSeconds(24 * 60 * 60);
        globalMessages.deleteOldStaffMessages(
                List.of(Role.ADMIN, Role.CONTROLLER, Role.MASTER_CONTROLLER), threshold24h);
    }

    @Transactional
    public MessageResponse createPoll(CreatePollRequest request, User creator) {
        if (creator.getRole() == Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only admins and controllers can create polls");
        }
        if (request.options().size() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Poll must have at least 2 options");
        }

        Poll poll = new Poll();
        poll.setQuestion(request.question().trim());
        poll.setCreatedBy(creator);
        poll.setCreatedAt(Instant.now());
        poll.setActive(true);

        List<PollOption> options = new ArrayList<>();
        for (String optText : request.options()) {
            if (optText == null || optText.trim().isBlank()) continue;
            PollOption option = new PollOption();
            option.setPoll(poll);
            option.setOptionText(optText.trim());
            options.add(option);
        }
        poll.setOptions(options);

        Poll saved = polls.save(poll);
        cachedPolls = null;
        notifications.notifyAllPlayersExcept(creator.getId(), NotificationType.MESSAGE,
                "New Community Poll",
                saved.getQuestion(),
                saved.getId());
        return new MessageResponse("Poll created successfully");
    }

    @Transactional(readOnly = true)
    public List<PollDto> getActivePolls(User currentUser) {
        long now = System.currentTimeMillis();
        CachedPollSnapshot snapshot = cachedPolls;
        if (snapshot == null || snapshot.expiresAtMs() <= now) {
            List<Poll> activePolls = polls.findByActiveTrueOrderByCreatedAtDesc();
            Map<Long, Long> counts = new java.util.HashMap<>();
            if (!activePolls.isEmpty()) {
                List<Long> pollIds = activePolls.stream().map(Poll::getId).toList();
                for (Object[] row : pollVotes.countVotesByOptionIds(pollIds)) {
                    counts.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
                }
            }
            snapshot = new CachedPollSnapshot(activePolls, counts, now + POLL_CACHE_TTL_MS);
            cachedPolls = snapshot;
        }

        List<Poll> activePolls = snapshot.polls();
        if (activePolls.isEmpty()) {
            return List.of();
        }

        List<Long> pollIds = activePolls.stream().map(Poll::getId).toList();
        Map<Long, Long> votedByPoll = new java.util.HashMap<>();
        if (currentUser != null && currentUser.getId() != null) {
            for (Object[] row : pollVotes.findVotedOptionsForUser(pollIds, currentUser.getId())) {
                votedByPoll.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
            }
        }

        Map<Long, Long> optionCounts = snapshot.optionCounts();
        List<PollDto> result = new ArrayList<>();
        for (Poll poll : activePolls) {
            List<PollOptionDto> optionsList = new ArrayList<>();
            for (PollOption opt : poll.getOptions()) {
                long votesCount = optionCounts.getOrDefault(opt.getId(), 0L);
                optionsList.add(new PollOptionDto(opt.getId(), opt.getOptionText(), votesCount));
            }
            result.add(new PollDto(
                    poll.getId(),
                    poll.getQuestion(),
                    poll.getCreatedBy().getUsername(),
                    poll.getCreatedAt(),
                    poll.isActive(),
                    optionsList,
                    votedByPoll.get(poll.getId())
            ));
        }
        return result;
    }

    @Transactional
    public MessageResponse voteInPoll(Long pollId, Long optionId, User voter) {
        Poll poll = polls.findById(pollId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Poll not found"));

        if (!poll.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This poll is closed");
        }

        // Check if user has already voted
        if (pollVotes.findByPollIdAndUserId(pollId, voter.getId()).isPresent()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You have already voted in this poll");
        }

        PollOption option = poll.getOptions().stream()
                .filter(opt -> opt.getId().equals(optionId))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Invalid option for this poll"));

        PollVote vote = new PollVote();
        vote.setPoll(poll);
        vote.setOption(option);
        vote.setUser(voter);
        pollVotes.save(vote);
        cachedPolls = null;
        notifications.notifyUser(voter, NotificationType.MESSAGE,
                "Poll vote recorded",
                "You voted '" + option.getOptionText() + "' on: " + poll.getQuestion(),
                poll.getId());

        return new MessageResponse("Vote recorded successfully");
    }

    @Transactional
    public MessageResponse closePoll(Long pollId, User closer) {
        if (closer.getRole() == Role.USER) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only admins and controllers can close polls");
        }

        Poll poll = polls.findById(pollId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Poll not found"));

        poll.setActive(false);
        polls.save(poll);
        cachedPolls = null;
        notifications.notifyAllPlayersExcept(closer.getId(), NotificationType.MESSAGE,
                "Community Poll Closed",
                "Voting ended for: " + poll.getQuestion(),
                poll.getId());

        return new MessageResponse("Poll closed successfully");
    }

    private boolean containsEmoji(String text) {
        return text.codePoints().anyMatch(cp -> 
            (cp >= 0x1F300 && cp <= 0x1F9FF) || 
            (cp >= 0x2600 && cp <= 0x27BF)
        );
    }
}
