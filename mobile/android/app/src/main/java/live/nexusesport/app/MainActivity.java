package live.nexusesport.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int REQ_POST_NOTIFICATIONS = 1001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        NexusNotifier.ensureChannel(this);

        getWindow().setStatusBarColor(Color.parseColor("#070B1A"));
        getWindow().setNavigationBarColor(Color.parseColor("#070B1A"));
        WindowInsetsControllerCompat insetsController =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (insetsController != null) {
            insetsController.setAppearanceLightStatusBars(false);
            insetsController.setAppearanceLightNavigationBars(false);
        }

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.addJavascriptInterface(new NexusAndroidBridge(), "NexusAndroid");
        }

        handleNotificationIntent(getIntent());
        requestNotificationPermissionIfNeeded();

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView activeWebView = getBridge() != null ? getBridge().getWebView() : null;
                if (activeWebView != null && activeWebView.canGoBack()) {
                    activeWebView.goBack();
                } else {
                    finish();
                }
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleNotificationIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(
                    "window.dispatchEvent(new Event('notifications:refresh'));",
                    null
            ));
        }
    }

    private void handleNotificationIntent(Intent intent) {
        if (intent == null) return;
        String route = intent.getStringExtra(NexusNotifier.EXTRA_ROUTE);
        if (route == null || !route.startsWith("/")) return;
        intent.removeExtra(NexusNotifier.EXTRA_ROUTE);

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            String escaped = JSONObject.quote(route);
            webView.post(() -> webView.evaluateJavascript(
                    "if (window.__nexusNavigate) { window.__nexusNavigate(" + escaped + "); } else { window.__nexusPendingRoute = " + escaped + "; }",
                    null
            ));
        }
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ActivityCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(
                        this,
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        REQ_POST_NOTIFICATIONS
                );
            }
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_POST_NOTIFICATIONS) {
            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            if (webView != null) {
                webView.post(() -> webView.evaluateJavascript(
                        "window.dispatchEvent(new Event('nexus:android-permission'));",
                        null
                ));
            }
        }
    }

    public class NexusAndroidBridge {
        @JavascriptInterface
        public void syncAuth(String token, String role, String apiBaseUrl, long lastSeenId) {
            Context ctx = getApplicationContext();
            SharedPreferences prefs = ctx.getSharedPreferences(NexusNotifier.PREFS_NAME, Context.MODE_PRIVATE);
            SharedPreferences.Editor editor = prefs.edit()
                    .putString(NexusNotifier.KEY_TOKEN, token == null ? "" : token)
                    .putString(NexusNotifier.KEY_ROLE, role == null ? "" : role)
                    .putString(NexusNotifier.KEY_API_URL, apiBaseUrl == null ? "" : apiBaseUrl);
            if (lastSeenId > 0) {
                NexusNotifier.seedBaselineId(ctx, lastSeenId);
            }
            editor.apply();

            if (token != null && !token.isEmpty() && "USER".equalsIgnoreCase(role)) {
                NotificationPollWorker.schedule(ctx);
            } else {
                NotificationPollWorker.cancel(ctx);
            }
        }

        @JavascriptInterface
        public void updateLastSeenId(long lastSeenId) {
            NexusNotifier.updateLastSeenId(getApplicationContext(), lastSeenId);
        }

        @JavascriptInterface
        public void showNotification(long id, String title, String body, String route) {
            NexusNotifier.show(getApplicationContext(), id, title, body, route, id > 0);
        }

        @JavascriptInterface
        public void showTestNotification() {
            NexusNotifier.show(
                    getApplicationContext(),
                    0L,
                    "Nexus eSports · Phone Alerts Active",
                    "Preview works! Match schedules, Room IDs, wallet updates, and chat alerts will show right here.",
                    "/upcoming-matches",
                    false
            );
        }

        @JavascriptInterface
        public void requestPermission() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    if (ActivityCompat.checkSelfPermission(MainActivity.this, Manifest.permission.POST_NOTIFICATIONS)
                            != PackageManager.PERMISSION_GRANTED) {
                        ActivityCompat.requestPermissions(
                                MainActivity.this,
                                new String[]{Manifest.permission.POST_NOTIFICATIONS},
                                REQ_POST_NOTIFICATIONS
                        );
                    }
                }
            });
        }

        @JavascriptInterface
        public String getPermissionStatus() {
            return NexusNotifier.hasNotificationPermission(getApplicationContext()) ? "granted" : "prompt";
        }

        @JavascriptInterface
        public String getVersion() {
            return "1.3";
        }
    }
}
