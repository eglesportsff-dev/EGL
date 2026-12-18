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

    private String fetchJson(String endpoint, String token) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(endpoint);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(15000);
            conn.setRequestProperty("Authorization", "Bearer " + token);
            conn.setRequestProperty("Accept", "application/json");
            if (conn.getResponseCode() != 200) {
                return null;
            }
            StringBuilder sb = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(
                    new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
            }
            return sb.toString();
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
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

        try {
            String base = apiUrl.endsWith("/") ? apiUrl.substring(0, apiUrl.length() - 1) : apiUrl;
            String pollEndpoint = base + "/notifications/poll" + (lastSeenId > 0 ? "?afterId=" + lastSeenId : "");
            String pollBody = fetchJson(pollEndpoint, token);

            if (pollBody != null) {
                JSONObject json = new JSONObject(pollBody);
                long latestId = json.optLong("latestId", 0L);
                if (lastSeenId <= 0 && latestId > 0) {
                    NexusNotifier.seedBaselineId(context, latestId);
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
                    NexusNotifier.updateLastSeenId(context, latestId);
                }
                return Result.success();
            }

            // Fallback to /notifications when backend hasn't deployed /poll yet
            String centerBody = fetchJson(base + "/notifications", token);
            if (centerBody == null) {
                return Result.success();
            }
            JSONObject centerJson = new JSONObject(centerBody);
            JSONArray list = centerJson.optJSONArray("notifications");
            if (list == null || list.length() == 0) {
                return Result.success();
            }
            long maxId = 0L;
            for (int i = 0; i < list.length(); i++) {
                JSONObject item = list.optJSONObject(i);
                if (item != null) {
                    maxId = Math.max(maxId, item.optLong("id", 0L));
                }
            }
            if (lastSeenId <= 0 && maxId > 0) {
                NexusNotifier.seedBaselineId(context, maxId);
                return Result.success();
            }
            int shown = 0;
            for (int i = list.length() - 1; i >= 0; i--) {
                JSONObject item = list.optJSONObject(i);
                if (item == null) continue;
                long id = item.optLong("id", 0L);
                if (id > lastSeenId && shown < 5) {
                    String type = item.optString("type", "UPDATE");
                    String title = item.optString("title", "Nexus eSports Update");
                    String message = item.optString("message", "");
                    String route = NexusNotifier.getRouteForNotification(type, title);
                    NexusNotifier.show(context, id, title, message, route, true);
                    shown++;
                }
            }
            if (maxId > 0) {
                NexusNotifier.updateLastSeenId(context, maxId);
            }
        } catch (Exception ignored) {
            // Transient error
        }
        return Result.success();
    }
}
