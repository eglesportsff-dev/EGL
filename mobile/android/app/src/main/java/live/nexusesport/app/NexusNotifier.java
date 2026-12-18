package live.nexusesport.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

public final class NexusNotifier {
    public static final String PREFS_NAME = "nexus_prefs";
    public static final String KEY_TOKEN = "auth_token";
    public static final String KEY_ROLE = "user_role";
    public static final String KEY_API_URL = "api_url";
    public static final String KEY_LAST_SEEN_ID = "last_seen_id";
    public static final String KEY_LAST_SHOWN_ID = "last_shown_id";
    public static final String EXTRA_ROUTE = "nexus_route";
    public static final String CHANNEL_ID = "nexus_arena_alerts";

    private NexusNotifier() {}

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager == null) return;
            NotificationChannel existing = manager.getNotificationChannel(CHANNEL_ID);
            if (existing != null) return;

            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Match & Arena Alerts",
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Live phone notifications for match schedules, Room IDs, wallet updates, and chat alerts.");
            channel.enableVibration(true);
            channel.setVibrationPattern(new long[]{0, 140, 70, 140});
            channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
            manager.createNotificationChannel(channel);
        }
    }

    public static boolean hasNotificationPermission(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        return NotificationManagerCompat.from(context).areNotificationsEnabled();
    }

    /**
     * Updates the polling cursor used by NotificationPollWorker without blocking
     * foreground notifications from displaying.
     */
    public static void updateLastSeenId(Context context, long id) {
        if (id <= 0) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        long prevSeen = prefs.getLong(KEY_LAST_SEEN_ID, 0L);
        if (id > prevSeen) {
            prefs.edit().putLong(KEY_LAST_SEEN_ID, id).apply();
        }
    }

    /**
     * Seeds initial baseline ID on login so old pre-existing inbox notifications
     * are not replayed as fresh phone alerts.
     */
    public static void seedBaselineId(Context context, long id) {
        if (id <= 0) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        long prevSeen = prefs.getLong(KEY_LAST_SEEN_ID, 0L);
        long prevShown = prefs.getLong(KEY_LAST_SHOWN_ID, 0L);
        SharedPreferences.Editor editor = prefs.edit();
        if (id > prevSeen) editor.putLong(KEY_LAST_SEEN_ID, id);
        if (prevShown == 0L) editor.putLong(KEY_LAST_SHOWN_ID, id);
        editor.apply();
    }

    public static void show(Context context, long notifId, String title, String body, String route, boolean checkDedupe) {
        if (!hasNotificationPermission(context)) {
            return;
        }
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        if (checkDedupe && notifId > 0) {
            long lastShown = prefs.getLong(KEY_LAST_SHOWN_ID, 0L);
            if (notifId <= lastShown) {
                return;
            }
            prefs.edit().putLong(KEY_LAST_SHOWN_ID, notifId).apply();
        }
        if (notifId > 0) {
            updateLastSeenId(context, notifId);
        }

        ensureChannel(context);

        String safeTitle = (title == null || title.trim().isEmpty()) ? "Nexus eSports Update" : title.trim();
        String safeBody = (body == null || body.trim().isEmpty()) ? "Tap to view the update inside Nexus eSports." : body.trim();
        String safeRoute = (route == null || !route.startsWith("/")) ? "/notifications" : route;

        Intent tapIntent = new Intent(context, MainActivity.class);
        tapIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        tapIntent.putExtra(EXTRA_ROUTE, safeRoute);

        int androidNotifId = notifId > 0
                ? (int) (notifId % Integer.MAX_VALUE)
                : (int) ((System.currentTimeMillis() / 100L) % 100000 + 100000);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(context, androidNotifId, tapIntent, flags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(context.getApplicationInfo().icon)
                .setContentTitle(safeTitle)
                .setContentText(safeBody)
                .setStyle(new NotificationCompat.BigTextStyle()
                        .setBigContentTitle(safeTitle)
                        .bigText(safeBody))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_EVENT)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

        try {
            NotificationManagerCompat.from(context).notify(androidNotifId, builder.build());
        } catch (SecurityException ignored) {
            // Permission revoked mid-flight
        }
    }

    public static String getRouteForNotification(String type, String title) {
        String safeType = type == null ? "" : type.toUpperCase();
        String lower = title == null ? "" : title.toLowerCase();
        switch (safeType) {
            case "PAYMENT":
                return "/wallet";
            case "MESSAGE":
                return "/community-chat";
            case "SUPPORT":
                return "/help";
            case "ACCOUNT":
                return "/profile";
            case "MATCH":
                if (lower.contains("room details") || lower.contains("match joined")
                        || lower.contains("schedule") || lower.contains("team registration")) {
                    return "/upcoming-matches";
                }
                if (lower.contains("won") || lower.contains("finished")
                        || lower.contains("completed") || lower.contains("reward")) {
                    return "/leaderboard";
                }
                return "/matches";
            case "UPDATE":
                if (lower.contains("winning points") || lower.contains("leaderboard") || lower.contains("season")) {
                    return "/leaderboard";
                }
                return "/dashboard";
            default:
                return "/notifications";
        }
    }
}
