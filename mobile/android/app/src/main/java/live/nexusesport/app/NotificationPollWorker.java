package live.nexusesport.app;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

public class NotificationPollWorker extends Worker {
    private static final String WORK_NAME = "nexus_bg_notification_poll";

    public NotificationPollWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    public static void schedule(Context context) {
        Constraints constraints = new Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build();

        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(
                NotificationPollWorker.class,
                15,
                TimeUnit.MINUTES
        ).setConstraints(constraints).build();

        WorkManager.getInstance(context.getApplicationContext()).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                request
        );
    }

    public static void cancel(Context context) {
        WorkManager.getInstance(context.getApplicationContext()).cancelUniqueWork(WORK_NAME);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        if (!NexusNotifier.hasNotificationPermission(context)) {
            return Result.success();
        }

        SharedPreferences prefs = context.getSharedPreferences(NexusNotifier.PREFS_NAME, Context.MODE_PRIVATE);
        String token = prefs.getString(NexusNotifier.KEY_TOKEN, "");
        String role = prefs.getString(NexusNotifier.KEY_ROLE, "");
        String apiUrl = prefs.getString(NexusNotifier.KEY_API_URL, "");
        long lastSeenId = prefs.getLong(NexusNotifier.KEY_LAST_SEEN_ID, 0L);

        if (token.isEmpty() || !"USER".equalsIgnoreCase(role) || apiUrl.isEmpty()) {
            return Result.success();
        }

        HttpURLConnection conn = null;
        try {
            String base = apiUrl.endsWith("/") ? apiUrl.substring(0, apiUrl.length() - 1) : apiUrl;
            String endpoint = base + "/notifications/poll" + (lastSeenId > 0 ? "?afterId=" + lastSeenId : "");

            URL url = new URL(endpoint);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setRequestProperty("Authorization", "Bearer " + token);
            conn.setRequestProperty("Accept", "application/json");

            if (conn.getResponseCode() != 200) {
                return Result.success();
            }

            StringBuilder sb = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
            }

            JSONObject json = new JSONObject(sb.toString());
            long latestId = json.optLong("latestId", 0L);

            if (lastSeenId <= 0 && latestId > 0) {
                NexusNotifier.updateLastIds(context, latestId);
                return Result.success();
            }

            JSONArray arr = json.optJSONArray("newNotifications");
            if (arr != null && arr.length() > 0) {
                int start = Math.max(0, arr.length() - 5);
                for (int i = start; i < arr.length(); i++) {
                    JSONObject item = arr.optJSONObject(i);
                    if (item == null) continue;
                    long id = item.optLong("id", 0L);
                    String type = item.optString("type", "UPDATE");
                    String title = item.optString("title", "Nexus eSports Update");
                    String message = item.optString("message", "");
                    String route = NexusNotifier.getRouteForNotification(type, title);
                    NexusNotifier.show(context, id, title, message, route, true);
                }
            }
            if (latestId > 0) {
                NexusNotifier.updateLastIds(context, latestId);
            }
        } catch (Exception ignored) {
            // Transient network error; wait cleanly for next periodic window
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
        return Result.success();
    }
}
