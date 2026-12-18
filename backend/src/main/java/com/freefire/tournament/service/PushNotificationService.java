package com.freefire.tournament.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.freefire.tournament.entity.NotificationType;
import com.freefire.tournament.entity.PushSubscription;
import com.freefire.tournament.entity.Role;
import com.freefire.tournament.entity.User;
import com.freefire.tournament.repository.PushSubscriptionRepository;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import nl.martijndwars.webpush.Subscription;
import org.apache.http.HttpResponse;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Security;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECPoint;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

@Service
public class PushNotificationService {
    private final PushSubscriptionRepository repository;
    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final String mailTo;
    private final ExecutorService pushExecutor = Executors.newFixedThreadPool(4, runnable -> {
        Thread thread = new Thread(runnable, "nexus-webpush");
        thread.setDaemon(true);
        return thread;
    });

    private String publicKey;
    private String privateKey;
    private PushService pushService;

    public PushNotificationService(
            PushSubscriptionRepository repository,
            JdbcTemplate jdbc,
            ObjectMapper objectMapper,
            @Value("${app.vapid.mailto:mailto:eglesportsff@gmail.com}") String mailTo,
            @Value("${app.vapid.public-key:}") String publicKey,
            @Value("${app.vapid.private-key:}") String privateKey) {
        this.repository = repository;
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
        this.mailTo = mailTo;
        this.publicKey = publicKey;
        this.privateKey = privateKey;
    }

    @PostConstruct
    public void init() {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }

        if (publicKey == null || publicKey.isBlank() || privateKey == null || privateKey.isBlank()) {
            loadOrGenerateKeys();
        }

        try {
            this.pushService = new PushService(publicKey, privateKey, mailTo);
            System.out.println("PushNotificationService: Initialized successfully with VAPID Public Key: " + publicKey);
        } catch (Exception e) {
            System.err.println("PushNotificationService: Failed to initialize PushService: " + e.getMessage());
        }
    }

    @PreDestroy
    public void shutdown() {
        pushExecutor.shutdownNow();
    }

    private void loadOrGenerateKeys() {
        // 1. Prefer persistent DB storage so keys survive Render restarts/redeploys
        try {
            jdbc.execute("""
                    CREATE TABLE IF NOT EXISTS vapid_config (
                        id INTEGER PRIMARY KEY,
                        public_key VARCHAR(255) NOT NULL,
                        private_key VARCHAR(255) NOT NULL,
                        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
                    )
                    """);
            List<Map<String, Object>> rows = jdbc.queryForList("SELECT public_key, private_key FROM vapid_config WHERE id = 1");
            if (!rows.isEmpty()) {
                String dbPub = String.valueOf(rows.get(0).get("public_key")).trim();
                String dbPriv = String.valueOf(rows.get(0).get("private_key")).trim();
                if (!dbPub.isBlank() && !dbPriv.isBlank()) {
                    this.publicKey = dbPub;
                    this.privateKey = dbPriv;
                    System.out.println("PushNotificationService: Loaded persistent VAPID keys from database");
                    return;
                }
            }
        } catch (Exception e) {
            System.err.println("PushNotificationService: Could not read vapid_config from DB: " + e.getMessage());
        }

        // 2. Fallback: migrate existing local vapid.keys file if present
        File keyFile = new File("vapid.keys");
        if (keyFile.exists()) {
            try {
                List<String> lines = Files.readAllLines(keyFile.toPath());
                if (lines.size() >= 2) {
                    this.publicKey = lines.get(0).trim();
                    this.privateKey = lines.get(1).trim();
                    persistKeysToDatabase(this.publicKey, this.privateKey);
                    System.out.println("PushNotificationService: Loaded VAPID keys from vapid.keys file");
                    return;
                }
            } catch (IOException e) {
                System.err.println("Failed to read vapid.keys file: " + e.getMessage());
            }
        }

        // 3. Generate brand new VAPID keys and persist to DB + file
        try {
            KeyPairGenerator kpg = KeyPairGenerator.getInstance("EC", BouncyCastleProvider.PROVIDER_NAME);
            ECGenParameterSpec ecsp = new ECGenParameterSpec("secp256r1");
            kpg.initialize(ecsp);
            KeyPair kp = kpg.generateKeyPair();
            ECPrivateKey priv = (ECPrivateKey) kp.getPrivate();
            ECPublicKey pub = (ECPublicKey) kp.getPublic();

            byte[] privBytes = priv.getS().toByteArray();
            byte[] privateKeyBytes = new byte[32];
            if (privBytes.length > 32) {
                System.arraycopy(privBytes, privBytes.length - 32, privateKeyBytes, 0, 32);
            } else {
                System.arraycopy(privBytes, 0, privateKeyBytes, 32 - privBytes.length, privBytes.length);
            }

            ECPoint w = pub.getW();
            byte[] xBytes = w.getAffineX().toByteArray();
            byte[] yBytes = w.getAffineY().toByteArray();

            byte[] publicKeyBytes = new byte[65];
            publicKeyBytes[0] = 0x04;
            int xLen = xBytes.length;
            if (xLen > 32) {
                System.arraycopy(xBytes, xLen - 32, publicKeyBytes, 1, 32);
            } else {
                System.arraycopy(xBytes, 0, publicKeyBytes, 1 + 32 - xLen, xLen);
            }
            int yLen = yBytes.length;
            if (yLen > 32) {
                System.arraycopy(yBytes, yLen - 32, publicKeyBytes, 33, 32);
            } else {
                System.arraycopy(yBytes, 0, publicKeyBytes, 33 + 32 - yLen, yLen);
            }

            this.publicKey = Base64.getUrlEncoder().withoutPadding().encodeToString(publicKeyBytes);
            this.privateKey = Base64.getUrlEncoder().withoutPadding().encodeToString(privateKeyBytes);

            persistKeysToDatabase(this.publicKey, this.privateKey);
            try {
                Files.write(keyFile.toPath(), List.of(this.publicKey, this.privateKey));
            } catch (IOException ignored) {
                // Non-fatal on read-only containers
            }
            System.out.println("PushNotificationService: Generated new persistent VAPID keys");
        } catch (Exception e) {
            System.err.println("Failed to generate VAPID keys: " + e.getMessage());
        }
    }

    private void persistKeysToDatabase(String pub, String priv) {
        try {
            jdbc.update("""
                    INSERT INTO vapid_config (id, public_key, private_key)
                    VALUES (1, ?, ?)
                    ON CONFLICT (id) DO NOTHING
                    """, pub, priv);
        } catch (Exception e) {
            System.err.println("PushNotificationService: Failed to persist VAPID keys to DB: " + e.getMessage());
        }
    }

    public String getPublicKey() {
        return publicKey;
    }

    @Transactional(readOnly = true)
    public long subscriptionCount(Long userId) {
        return userId == null ? 0 : repository.countByUserId(userId);
    }

    @Transactional
    public void subscribe(User user, String endpoint, String p256dh, String auth) {
        Optional<PushSubscription> existing = repository.findByEndpoint(endpoint);
        if (existing.isPresent()) {
            PushSubscription sub = existing.get();
            sub.setUser(user);
            sub.setP256dh(p256dh);
            sub.setAuth(auth);
            repository.save(sub);
        } else {
            PushSubscription sub = new PushSubscription();
            sub.setUser(user);
            sub.setEndpoint(endpoint);
            sub.setP256dh(p256dh);
            sub.setAuth(auth);
            repository.save(sub);
        }
    }

    @Transactional
    public void unsubscribe(String endpoint) {
        if (endpoint != null && !endpoint.isBlank()) {
            repository.deleteByEndpoint(endpoint);
        }
    }

    public void sendPushNotification(User user, String title, String body) {
        if (user == null || user.getId() == null) return;
        sendToUserAsync(user.getId(), NotificationType.UPDATE, title, body, null);
    }

    public int sendTestPush(User user) {
        if (user == null || user.getId() == null || pushService == null) {
            return 0;
        }
        List<PushSubscription> subs = repository.findByUserId(user.getId());
        if (subs.isEmpty()) {
            return 0;
        }
        String payload = buildPayload(
                NotificationType.MATCH,
                "Nexus eSports · Phone Alerts Active",
                "You will now see live match schedules, Room IDs, wallet updates, and chat previews right on your phone!",
                null);
        return sendBatch(subs, payload);
    }

    public void sendToUserAsync(Long userId, NotificationType type, String title, String body, Long referenceId) {
        if (userId == null || pushService == null) return;
        String payload = buildPayload(type, title, body, referenceId);
        CompletableFuture.runAsync(() -> {
            List<PushSubscription> subs = repository.findByUserId(userId);
            sendBatch(subs, payload);
        }, pushExecutor);
    }

    public void sendToUsersAsync(Collection<Long> userIds, NotificationType type, String title, String body, Long referenceId) {
        if (userIds == null || userIds.isEmpty() || pushService == null) return;
        List<Long> ids = List.copyOf(userIds);
        String payload = buildPayload(type, title, body, referenceId);
        CompletableFuture.runAsync(() -> {
            List<PushSubscription> subs = repository.findByUserIdIn(ids);
            sendBatch(subs, payload);
        }, pushExecutor);
    }

    public void sendToAllPlayersAsync(Long excludeUserId, NotificationType type, String title, String body, Long referenceId) {
        if (pushService == null) return;
        String payload = buildPayload(type, title, body, referenceId);
        CompletableFuture.runAsync(() -> {
            List<PushSubscription> subs = excludeUserId == null
                    ? repository.findVerifiedByUserRole(Role.USER)
                    : repository.findVerifiedByUserRoleExcluding(Role.USER, excludeUserId);
            sendBatch(subs, payload);
        }, pushExecutor);
    }

    private int sendBatch(List<PushSubscription> subs, String payload) {
        if (subs == null || subs.isEmpty() || pushService == null || payload == null) return 0;
        record PendingPush(String endpoint, Future<HttpResponse> future) {}
        List<PendingPush> pending = new ArrayList<>(subs.size());
        for (PushSubscription sub : subs) {
            try {
                Subscription subscription = new Subscription(
                        sub.getEndpoint(),
                        new Subscription.Keys(sub.getP256dh(), sub.getAuth())
                );
                Notification notification = new Notification(subscription, payload);
                pending.add(new PendingPush(sub.getEndpoint(), pushService.sendAsync(notification)));
            } catch (Exception e) {
                if (e.getMessage() != null && (e.getMessage().contains("410") || e.getMessage().contains("404"))) {
                    cleanupEndpointDirect(sub.getEndpoint());
                }
            }
        }
        int delivered = 0;
        for (PendingPush item : pending) {
            try {
                HttpResponse response = item.future().get(10, TimeUnit.SECONDS);
                int code = response != null ? response.getStatusLine().getStatusCode() : 0;
                if (code == 410 || code == 404) {
                    cleanupEndpointDirect(item.endpoint());
                } else if (code >= 200 && code < 300) {
                    delivered++;
                }
            } catch (Exception e) {
                if (e.getMessage() != null && (e.getMessage().contains("410") || e.getMessage().contains("404"))) {
                    cleanupEndpointDirect(item.endpoint());
                }
            }
        }
        return delivered;
    }

    private void cleanupEndpointDirect(String endpoint) {
        try {
            jdbc.update("DELETE FROM push_subscriptions WHERE endpoint = ?", endpoint);
        } catch (Exception ignored) {
            // Non-fatal cleanup
        }
    }

    private String buildPayload(NotificationType type, String title, String body, Long referenceId) {
        NotificationType safeType = type == null ? NotificationType.UPDATE : type;
        String safeTitle = title == null || title.isBlank() ? "Nexus eSports Update" : title.trim();
        String safeBody = body == null || body.isBlank() ? "Tap to open Nexus eSports and view details." : body.trim();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("title", safeTitle);
        data.put("body", safeBody);
        data.put("type", safeType.name());
        data.put("url", resolveRoute(safeType, safeTitle));
        data.put("tag", "nexus-" + safeType.name().toLowerCase() + "-" + (referenceId != null ? referenceId : System.currentTimeMillis()));
        if (referenceId != null) {
            data.put("referenceId", referenceId);
        }
        try {
            return objectMapper.writeValueAsString(data);
        } catch (Exception e) {
            return "{\"title\":\"Nexus eSports Update\",\"body\":\"Open Nexus eSports to view the latest update.\",\"url\":\"/notifications\"}";
        }
    }

    private String resolveRoute(NotificationType type, String title) {
        String lower = title == null ? "" : title.toLowerCase();
        return switch (type) {
            case PAYMENT -> "/wallet";
            case MESSAGE -> "/community-chat";
            case SUPPORT -> "/help";
            case ACCOUNT -> "/profile";
            case MATCH -> {
                if (lower.contains("room details") || lower.contains("match joined")
                        || lower.contains("schedule") || lower.contains("team registration")) {
                    yield "/upcoming-matches";
                }
                if (lower.contains("won") || lower.contains("finished")
                        || lower.contains("completed") || lower.contains("reward")) {
                    yield "/leaderboard";
                }
                yield "/matches";
            }
            case UPDATE -> {
                if (lower.contains("winning points") || lower.contains("leaderboard") || lower.contains("season")) {
                    yield "/leaderboard";
                }
                yield "/dashboard";
            }
        };
    }

    @Transactional
    public void cleanupSubscription(String endpoint) {
        repository.deleteByEndpoint(endpoint);
    }
}
