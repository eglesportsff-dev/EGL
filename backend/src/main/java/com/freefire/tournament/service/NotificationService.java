package com.freefire.tournament.service;

import com.freefire.tournament.dto.AppDtos.NotificationCenter;
import com.freefire.tournament.dto.AppDtos.NotificationPollResponse;
import com.freefire.tournament.dto.AppDtos.NotificationSummary;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.entity.UserNotification;
import com.freefire.tournament.repository.UserNotificationRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.SqlParameterValue;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.sql.Types;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class NotificationService {
    private static final int MAX_GENERAL_NOTIFICATIONS_PER_USER = 20;
    private static final int MAX_CHAT_NOTIFICATIONS_PER_USER = 10;
    private static final int MAX_TITLE_LENGTH = 120;
    private static final int MAX_MESSAGE_LENGTH = 4000;
    private static final int MAX_POLL_BURST = 8;

    private final UserNotificationRepository notifications;
    private final PushNotificationService pushNotificationService;
    private final JdbcTemplate jdbc;

    public NotificationService(UserNotificationRepository notifications, PushNotificationService pushNotificationService, JdbcTemplate jdbc) {
        this.notifications = notifications;
        this.pushNotificationService = pushNotificationService;
        this.jdbc = jdbc;
    }

    @Transactional
    public void notifyUser(User user, NotificationType type, String title, String message) {
        notifyUser(user, type, title, message, null);
    }

    @Transactional
    public void notifyUser(User user, NotificationType type, String title, String message, Long referenceId) {
        if (!isPlayer(user)) {
            return;
        }
        NotificationType safeType = type == null ? NotificationType.UPDATE : type;
        UserNotification notification = buildNotification(user, safeType, title, message, referenceId);
        notifications.save(notification);
        trim(user.getId());
        Long userId = user.getId();
        String safeTitle = notification.getTitle();
        String safeMessage = notification.getMessage();
        afterCommit(() -> pushNotificationService.sendToUserAsync(userId, safeType, safeTitle, safeMessage, referenceId));
    }

    @Transactional
    public void notifyUsers(Collection<User> users, NotificationType type, String title, String message) {
        notifyUsers(users, type, title, message, null);
    }

    @Transactional
    public void notifyUsers(Collection<User> users, NotificationType type, String title, String message, Long referenceId) {
        if (users == null || users.isEmpty()) {
            return;
        }
        NotificationType safeType = type == null ? NotificationType.UPDATE : type;
        Map<Long, User> uniquePlayers = new LinkedHashMap<>();
        for (User user : users) {
            if (isPlayer(user)) {
                uniquePlayers.putIfAbsent(user.getId(), user);
            }
        }
        if (uniquePlayers.isEmpty()) {
            return;
        }
        List<UserNotification> batch = uniquePlayers.values().stream()
                .map(player -> buildNotification(player, safeType, title, message, referenceId))
                .toList();
        notifications.saveAll(batch);
        uniquePlayers.keySet().forEach(this::trim);
        String safeTitle = truncate(title, MAX_TITLE_LENGTH, "Notification");
        String safeMessage = truncate(message, MAX_MESSAGE_LENGTH, "");
        List<Long> targetIds = List.copyOf(uniquePlayers.keySet());
        afterCommit(() -> pushNotificationService.sendToUsersAsync(targetIds, safeType, safeTitle, safeMessage, referenceId));
    }

    @Transactional
    public void notifyAllPlayers(NotificationType type, String title, String message, Long referenceId) {
        notifyAllPlayersExcept(null, type, title, message, referenceId);
    }

    @Transactional
    public void notifyAllPlayersExcept(Long excludeUserId, NotificationType type, String title, String message, Long referenceId) {
        String safeTitle = truncate(title, MAX_TITLE_LENGTH, "Notification");
        String safeMessage = truncate(message, MAX_MESSAGE_LENGTH, "");
        NotificationType resolvedType = type == null ? NotificationType.UPDATE : type;
        String safeType = resolvedType.name();

        if (excludeUserId == null) {
            jdbc.update("""
                    INSERT INTO user_notifications (user_id, type, title, message, reference_id, seen, created_at)
                    SELECT id, CAST(? AS varchar(60)), CAST(? AS varchar(120)), CAST(? AS varchar(4000)), CAST(? AS bigint), false, CURRENT_TIMESTAMP
                    FROM users
                    WHERE role = 'USER' AND email_verified = true
                    """,
                    new SqlParameterValue(Types.VARCHAR, safeType),
                    new SqlParameterValue(Types.VARCHAR, safeTitle),
                    new SqlParameterValue(Types.VARCHAR, safeMessage),
                    new SqlParameterValue(Types.BIGINT, referenceId));
        } else {
            jdbc.update("""
                    INSERT INTO user_notifications (user_id, type, title, message, reference_id, seen, created_at)
                    SELECT id, CAST(? AS varchar(60)), CAST(? AS varchar(120)), CAST(? AS varchar(4000)), CAST(? AS bigint), false, CURRENT_TIMESTAMP
                    FROM users
                    WHERE role = 'USER' AND email_verified = true AND id <> ?
                    """,
                    new SqlParameterValue(Types.VARCHAR, safeType),
                    new SqlParameterValue(Types.VARCHAR, safeTitle),
                    new SqlParameterValue(Types.VARCHAR, safeMessage),
                    new SqlParameterValue(Types.BIGINT, referenceId),
                    new SqlParameterValue(Types.BIGINT, excludeUserId));
        }

        pruneBroadcastBucket(resolvedType);
        afterCommit(() -> pushNotificationService.sendToAllPlayersAsync(excludeUserId, resolvedType, safeTitle, safeMessage, referenceId));
    }

    private void afterCommit(Runnable task) {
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
    public NotificationCenter center(User user) {
        if (!isPlayer(user)) {
            return new NotificationCenter(List.of(), 0);
        }
        return new NotificationCenter(latest(user.getId()), notifications.countByUserIdAndSeenFalse(user.getId()));
    }

    @Transactional(readOnly = true)
    public NotificationPollResponse poll(User user, Long afterId) {
        if (!isPlayer(user)) {
            return new NotificationPollResponse(0, null, List.of());
        }
        long unreadCount = notifications.countByUserIdAndSeenFalse(user.getId());
        Long latestId = notifications.findTop1ByUserIdOrderByIdDesc(user.getId())
                .map(UserNotification::getId)
                .orElse(null);

        List<NotificationSummary> fresh = List.of();
        if (afterId != null && latestId != null && latestId > afterId) {
            List<UserNotification> unseenAfter = notifications.findByUserIdAndIdGreaterThanOrderByCreatedAtAscIdAsc(user.getId(), afterId);
            if (unseenAfter.size() > MAX_POLL_BURST) {
                unseenAfter = unseenAfter.subList(unseenAfter.size() - MAX_POLL_BURST, unseenAfter.size());
            }
            fresh = unseenAfter.stream().map(this::summary).toList();
        }
        return new NotificationPollResponse(unreadCount, latestId, fresh);
    }

    @Transactional
    public void markAllSeen(User user) {
        if (!isPlayer(user)) {
            return;
        }
        List<UserNotification> unseen = notifications.findByUserIdAndSeenFalse(user.getId());
        unseen.forEach(notification -> notification.setSeen(true));
        if (!unseen.isEmpty()) {
            notifications.saveAll(unseen);
        }
    }

    private boolean isPlayer(User user) {
        return user != null && user.getId() != null && user.getRole() == Role.USER;
    }

    private UserNotification buildNotification(User user, NotificationType type, String title, String message, Long referenceId) {
        UserNotification notification = new UserNotification();
        notification.setUser(user);
        notification.setType(type == null ? NotificationType.UPDATE : type);
        notification.setTitle(truncate(title, MAX_TITLE_LENGTH, "Notification"));
        notification.setMessage(truncate(message, MAX_MESSAGE_LENGTH, ""));
        notification.setReferenceId(referenceId);
        return notification;
    }

    private List<NotificationSummary> latest(Long userId) {
        return notifications.findTop25ByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                .map(this::summary)
                .toList();
    }

    private NotificationSummary summary(UserNotification notification) {
        return new NotificationSummary(notification.getId(), notification.getType(), notification.getTitle(),
                notification.getMessage(), notification.isSeen(), notification.getCreatedAt(), notification.getReferenceId());
    }

    private void trim(Long userId) {
        List<UserNotification> all = notifications.findByUserIdOrderByCreatedAtDescIdDesc(userId);
        int generalCount = 0;
        int chatCount = 0;
        List<UserNotification> toDelete = new ArrayList<>();
        for (UserNotification item : all) {
            if (item.getType() == NotificationType.MESSAGE) {
                chatCount++;
                if (chatCount > MAX_CHAT_NOTIFICATIONS_PER_USER) {
                    toDelete.add(item);
                }
            } else {
                generalCount++;
                if (generalCount > MAX_GENERAL_NOTIFICATIONS_PER_USER) {
                    toDelete.add(item);
                }
            }
        }
        if (!toDelete.isEmpty()) {
            notifications.deleteAllInBatch(toDelete);
        }
    }

    private void pruneBroadcastBucket(NotificationType type) {
        if (type == NotificationType.MESSAGE) {
            jdbc.update("""
                    DELETE FROM user_notifications
                    WHERE id IN (
                        SELECT id FROM (
                            SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS rn
                            FROM user_notifications
                            WHERE type = 'MESSAGE'
                        ) ranked
                        WHERE rn > ?
                    )
                    """, MAX_CHAT_NOTIFICATIONS_PER_USER);
        } else {
            jdbc.update("""
                    DELETE FROM user_notifications
                    WHERE id IN (
                        SELECT id FROM (
                            SELECT id, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS rn
                            FROM user_notifications
                            WHERE type <> 'MESSAGE'
                        ) ranked
                        WHERE rn > ?
                    )
                    """, MAX_GENERAL_NOTIFICATIONS_PER_USER);
        }
    }

    private String truncate(String value, int maxLength, String fallback) {
        String text = value == null ? "" : value.trim();
        if (text.isEmpty()) {
            return fallback;
        }
        if (text.length() <= maxLength) {
            return text;
        }
        return text.substring(0, Math.max(1, maxLength - 3)) + "...";
    }
}
