package rw.jadookay.aibos;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.security.MessageDigest;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.SecretKey;
import org.json.JSONObject;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintJob;
import android.print.PrintManager;
import android.util.Log;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.ServiceWorkerClientCompat;
import androidx.webkit.ServiceWorkerControllerCompat;
import androidx.webkit.WebViewFeature;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.OutputStream;

public class MainActivity extends Activity {
    private static final String TAG = "AIBOSX_STARTUP";
    private static final int FILE_PICKER = 4102;
    private static final int MIC_PERMISSION = 4103;
    private static final int SAVE_FILE = 4104;
    private static final String APP_URL = "https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/?aibos_locale_review=1";
    private static final String LOCAL_APP_URL = "https://appassets.androidplatform.net/assets/preview-live/android-entry.html";

    private WebView webView;
    private ConnectivityManager connectivityManager;
    private ConnectivityManager.NetworkCallback networkCallback;
    private WebViewAssetLoader assetLoader;
    private FrameLayout root;
    private LinearLayout recoveryPanel;
    private TextView recoveryTitle;
    private TextView recoveryMessage;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingWebPermission;
    private byte[] pendingSaveBytes;
    private String pendingSaveName;
    private String pendingSaveMimeType;
    private volatile boolean trustedAppOrigin = false;
    private long pageStartedAt = 0L;
    private long activityCreatedAt = 0L;
    private long webViewCreatedAt = 0L;
    private long loadRequestedAt = 0L;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean startupVerified = false;
    private boolean startupContentCommitted = false;
    private boolean pageLoadFailed = false;
    private boolean loadInProgress = false;
    private int rendererCrashRecoveryAttempts = 0;
    private long lastRendererCrashAt = 0L;
    private final Runnable startupRecoveryFallback = () -> {
        if (!startupVerified && !startupContentCommitted && webView != null && !pageLoadFailed) {
            // A slow first render is not a network failure. Keep the local WebView
            // alive and do not force the user into a misleading Retry screen.
            Log.w(TAG, "STARTUP_STILL_RENDERING url=" + webView.getUrl());
            ensureRecoveryPanel();
            recoveryTitle.setText("AIBOSX is still opening…");
            recoveryMessage.setText("Please wait. Your saved business data and offline sign-in are being kept safe.");
            recoveryPanel.setVisibility(View.VISIBLE);
            recoveryPanel.findViewWithTag("retry").setVisibility(View.GONE);
            recoveryPanel.findViewWithTag("browser").setVisibility(View.GONE);
        }
    };
    private final Runnable startupTimeout = () -> {
        if (startupVerified || startupContentCommitted || webView == null) return;
        Log.w(TAG, "STARTUP_TIMEOUT_RECHECK url=" + webView.getUrl());
        handler.removeCallbacks(startupRecoveryFallback);
        handler.postDelayed(startupRecoveryFallback, 2500L);
        verifyEntrySurface(webView, "STARTUP_TIMEOUT_DOM_ENTRY_SURFACE_VISIBLE", 0, 12, false);
    };

    private void verifyEntrySurface(WebView target, String stage, int attempt, int maxAttempts, boolean recoverOnFailure) {
        if (target == null || target != webView || startupVerified) return;
        String probe = "(function(){const visible=id=>{const e=document.getElementById(id);if(!e)return false;const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};return visible('authScreen')||visible('appRoot')||visible('onboardingScreen');})()";
        target.evaluateJavascript(probe, value -> {
            if (target != webView || startupVerified) return;
            Log.i(TAG, stage + "=" + value);
            if ("true".equals(value)) {
                startupVerified = true;
                startupContentCommitted = true;
                Log.i(TAG, "LOAD_TO_ENTRY_VISIBLE_MS=" + Math.max(0L, SystemClock.elapsedRealtime() - pageStartedAt));
                if (activityCreatedAt > 0L && pageStartedAt >= activityCreatedAt) Log.i(TAG, "ACTIVITY_TO_ENTRY_VISIBLE_MS=" + Math.max(0L, SystemClock.elapsedRealtime() - activityCreatedAt));
                pageLoadFailed = false;
                loadInProgress = false;
                handler.removeCallbacks(startupTimeout);
                handler.removeCallbacks(startupRecoveryFallback);
                hideRecovery();
                return;
            }
            if (attempt + 1 < maxAttempts) {
                handler.postDelayed(() -> verifyEntrySurface(target, stage, attempt + 1, maxAttempts, recoverOnFailure), 90L);
            } else if (recoverOnFailure) {
                handler.removeCallbacks(startupRecoveryFallback);
                pageLoadFailed = true;
                loadInProgress = false;
                showRecovery("AIBOSX opened but did not display the sign-in screen",
                        "The page loaded, but its login, dashboard and business setup screens are not visible. Retry or open the preview in your browser.");
            }
        });
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        activityCreatedAt = SystemClock.elapsedRealtime();
        Log.i(TAG, "ACTIVITY_CREATE_STARTED=true");
        getWindow().setStatusBarColor(0xFF010080);
        getWindow().setNavigationBarColor(0xFF010080);
        createWebView();
        webViewCreatedAt = SystemClock.elapsedRealtime();
        Log.i(TAG, "WEBVIEW_CREATE_DURATION_MS=" + Math.max(0L, webViewCreatedAt - activityCreatedAt));
        registerNetworkMonitor();
        showLoading();
        loadAppUrl();
    }

    private void createWebView() {
        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        // Service workers run outside WebViewClient.shouldInterceptRequest().
        // Route their requests through the same APK asset loader so the offline
        // shell and its sync worker can be fetched from the bundled APK.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_BASIC_USAGE)
                && WebViewFeature.isFeatureSupported(WebViewFeature.SERVICE_WORKER_SHOULD_INTERCEPT_REQUEST)) {
            ServiceWorkerControllerCompat serviceWorkers = ServiceWorkerControllerCompat.getInstance();
            serviceWorkers.setServiceWorkerClient(new ServiceWorkerClientCompat() {
                @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                    android.webkit.WebResourceResponse local = assetLoader.shouldInterceptRequest(request.getUrl());
                    if (local != null) {
                        Log.i(TAG, "SERVICE_WORKER_LOCAL_ASSET " + request.getUrl());
                    }
                    return local;
                }
            });
            Log.i(TAG, "SERVICE_WORKER_ASSET_INTERCEPTION_READY=true");
        } else {
            Log.w(TAG, "SERVICE_WORKER_ASSET_INTERCEPTION_UNAVAILABLE");
        }

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        webView = new WebView(this);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            // Keep the foreground WebView renderer bound to the app process priority;
            // low-memory Android devices must not casually kill the active business UI.
            webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_BOUND, true);
            Log.i(TAG, "WEBVIEW_RENDERER_PRIORITY_BOUND=true");
        }
        webView.setBackgroundColor(Color.WHITE);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setLoadsImagesAutomatically(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        // Keep WebView forms visible to Android Autofill/password managers.
        settings.setSaveFormData(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            // Explicitly opt the WebView into Android's Autofill framework.
            webView.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_YES);
            Log.i(TAG, "WEBVIEW_AUTOFILL_ENABLED=true");
        }

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                android.webkit.WebResourceResponse local = assetLoader.shouldInterceptRequest(request.getUrl());
                return local != null ? local : super.shouldInterceptRequest(view, request);
            }

            private boolean handleTelephoneLink(String url) {
                Uri uri = Uri.parse(url);
                if (!"tel".equalsIgnoreCase(uri.getScheme())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_DIAL, uri));
                } catch (Exception ex) {
                    Log.e(TAG, "CUSTOMER_CALL_DIALER_FAILED", ex);
                    Toast.makeText(MainActivity.this, "No phone dialler is available on this device.", Toast.LENGTH_LONG).show();
                }
                return true;
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleTelephoneLink(request.getUrl().toString());
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleTelephoneLink(url);
            }

            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                Log.i(TAG, "PAGE_STARTED " + url);
                pageStartedAt = SystemClock.elapsedRealtime();
                if (loadRequestedAt > 0L) Log.i(TAG, "LOAD_REQUEST_TO_PAGE_START_MS=" + Math.max(0L, pageStartedAt - loadRequestedAt));
                Uri pageUri = Uri.parse(url);
                trustedAppOrigin = "appassets.androidplatform.net".equalsIgnoreCase(pageUri.getHost())
                        && pageUri.getPath() != null
                        && pageUri.getPath().startsWith("/assets/preview-live/");
                startupVerified = false;
                startupContentCommitted = false;
                pageLoadFailed = false;
                loadInProgress = true;
                showLoading();
                handler.removeCallbacks(startupTimeout);
                handler.removeCallbacks(startupRecoveryFallback);
                handler.postDelayed(startupTimeout, 7000);
            }

            @Override public void onPageCommitVisible(WebView view, String url) {
                Log.i(TAG, "PAGE_COMMIT_VISIBLE " + url);
                Log.i(TAG, "WEBVIEW_FIRST_PAINT_MS=" + Math.max(0L, SystemClock.elapsedRealtime() - pageStartedAt));
                if (activityCreatedAt > 0L) Log.i(TAG, "ACTIVITY_TO_FIRST_PAINT_MS=" + Math.max(0L, SystemClock.elapsedRealtime() - activityCreatedAt));
                if (webViewCreatedAt > 0L) Log.i(TAG, "WEBVIEW_CREATE_TO_FIRST_PAINT_MS=" + Math.max(0L, SystemClock.elapsedRealtime() - webViewCreatedAt));
                // Reveal the locally rendered app shell immediately. Authentication
                // and remote services must never gate the first visible frame.
                startupContentCommitted = true;
                loadInProgress = false;
                handler.removeCallbacks(startupTimeout);
                handler.removeCallbacks(startupRecoveryFallback);
                hideRecovery();
                Log.i(TAG, "NATIVE_FIRST_PAINT_REVEALED=true");
                view.evaluateJavascript("(function(){return !!window.AIBOSX_NATIVE&&typeof window.AIBOSX_NATIVE.saveFile==='function'&&typeof window.AIBOSX_NATIVE.printHtml==='function'})()", value -> Log.i(TAG, "NATIVE_DOCUMENT_BRIDGE_READY=" + value));
                view.evaluateJavascript("(function(){return !!window.AIBOSX_NATIVE&&typeof window.AIBOSX_NATIVE.setOfflinePin==='function'&&typeof window.AIBOSX_NATIVE.getOfflinePinProfile==='function'&&typeof window.AIBOSX_NATIVE.verifyOfflinePin==='function'&&typeof window.AIBOSX_NATIVE.storeOfflineSession==='function'&&typeof window.AIBOSX_NATIVE.getOfflineSession==='function'})()", value -> Log.i(TAG, "NATIVE_OFFLINE_PIN_BRIDGE_READY=" + value));
                // Reveal the real sign-in/workspace DOM at first paint rather
                // than waiting for every deferred library and voice asset.
                verifyEntrySurface(view, "DOM_ENTRY_SURFACE_VISIBLE_EARLY", 0, 5, false);
            }

            @Override public void onPageFinished(WebView view, String url) {
                Log.i(TAG, "PAGE_FINISHED " + url);
                // Do not equate HTTP completion with a rendered login screen.
                // Verify that one of the three valid entry surfaces is visible.
                verifyEntrySurface(view, "DOM_ENTRY_SURFACE_VISIBLE", 0, 16, true);
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    pageLoadFailed = true;
                    startupVerified = false;
                    startupContentCommitted = false;
                    loadInProgress = false;
                    handler.removeCallbacks(startupTimeout);
                    handler.removeCallbacks(startupRecoveryFallback);
                    Log.e(TAG, "MAIN_FRAME_ERROR code=" + error.getErrorCode() + " description=" + error.getDescription());
                    showRecovery("AIBOSX could not connect",
                            "The sign-in page could not be downloaded. Check your internet connection and retry.");
                }
            }

            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, android.webkit.WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 400) {
                    pageLoadFailed = true;
                    startupVerified = false;
                    loadInProgress = false;
                    handler.removeCallbacks(startupTimeout);
                    handler.removeCallbacks(startupRecoveryFallback);
                    Log.e(TAG, "MAIN_FRAME_HTTP_ERROR status=" + response.getStatusCode() + " url=" + request.getUrl());
                    showRecovery("AIBOSX preview is temporarily unavailable",
                            "The preview server returned an error. Retry in a moment or open the preview in your browser.");
                }
            }

            @Override public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                boolean rendererCrashed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && detail.didCrash();
                long now = SystemClock.elapsedRealtime();
                if (now - lastRendererCrashAt > 120000L) rendererCrashRecoveryAttempts = 0;
                lastRendererCrashAt = now;
                rendererCrashRecoveryAttempts++;
                Log.e(TAG, "WEBVIEW_RENDERER_GONE crashed=" + rendererCrashed
                        + " recovery_attempt=" + rendererCrashRecoveryAttempts
                        + " free_heap_bytes=" + Runtime.getRuntime().freeMemory()
                        + " max_heap_bytes=" + Runtime.getRuntime().maxMemory());
                startupVerified = false;
                startupContentCommitted = false;
                pageLoadFailed = true;
                loadInProgress = false;
                handler.removeCallbacks(startupTimeout);
                handler.removeCallbacks(startupRecoveryFallback);
                if (webView != null) {
                    webView.stopLoading();
                    webView.destroy();
                    webView = null;
                }
                createWebView();
                if (rendererCrashRecoveryAttempts == 1) {
                    Log.w(TAG, "WEBVIEW_RENDERER_AUTO_RECOVERY=1");
                    handler.postDelayed(() -> {
                        if (webView != null && !isFinishing()) {
                            showLoading();
                            loadAppUrl();
                        }
                    }, 500L);
                } else {
                    Log.e(TAG, "WEBVIEW_RENDERER_AUTO_RECOVERY_EXHAUSTED=true");
                    showRecovery("AIBOSX needs attention",
                            "Android stopped the app display more than once. Retry to reopen AIBOSX.");
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage message) {
                String text = message.message();
                if (text != null && text.startsWith("AIBOSX_PERF ")) {
                    Log.i(TAG, text);
                } else {
                    Log.e(TAG, "WEB_CONSOLE " + text + " at " + message.sourceId() + ":" + message.lineNumber());
                }
                return true;
            }

            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_PICKER);
                    return true;
                } catch (Exception ex) {
                    fileCallback = null;
                    Log.e(TAG, "FILE_PICKER_FAILED", ex);
                    return false;
                }
            }

            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    java.util.ArrayList<String> missing = new java.util.ArrayList<>();
                    for (String resource : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)
                                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                            missing.add(Manifest.permission.RECORD_AUDIO);
                        }
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)
                                && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                            missing.add(Manifest.permission.CAMERA);
                        }
                    }
                    if (!missing.isEmpty()) {
                        pendingWebPermission = request;
                        requestPermissions(missing.toArray(new String[0]), MIC_PERMISSION);
                    } else {
                        request.grant(request.getResources());
                    }
                });
            }
        });
        webView.addJavascriptInterface(new AIBOSXNativeBridge(), "AIBOSX_NATIVE");
    }

    private boolean hasValidatedNetwork() {
        try {
            // Android can retain a Wi-Fi network while airplane mode is enabled.
            // Treat the explicit system airplane-mode switch as offline regardless
            // of stale or emulator-specific NetworkCapabilities.
            if (Settings.Global.getInt(getContentResolver(), Settings.Global.AIRPLANE_MODE_ON, 0) == 1) return false;
            if (connectivityManager == null) connectivityManager = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (connectivityManager == null) return false;
            Network active = connectivityManager.getActiveNetwork();
            if (active == null) return false;
            NetworkCapabilities caps = connectivityManager.getNetworkCapabilities(active);
            return caps != null
                    && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } catch (Exception ex) {
            Log.w(TAG, "NETWORK_STATE_CHECK_FAILED", ex);
            return false;
        }
    }

    private void registerNetworkMonitor() {
        try {
            connectivityManager = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (connectivityManager == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.N) {
                Log.w(TAG, "NATIVE_NETWORK_MONITOR_UNAVAILABLE");
                return;
            }
            networkCallback = new ConnectivityManager.NetworkCallback() {
                private void publish(boolean online) {
                    WebView current = webView;
                    if (current != null) current.post(() -> current.evaluateJavascript(
                            "window.dispatchEvent(new Event('" + (online ? "online" : "offline") + "'))", null));
                    Log.i(TAG, "NATIVE_VALIDATED_NETWORK=" + online);
                }
                @Override public void onAvailable(Network network) { publish(hasValidatedNetwork()); }
                @Override public void onLost(Network network) { publish(hasValidatedNetwork()); }
                @Override public void onCapabilitiesChanged(Network network, NetworkCapabilities caps) { publish(hasValidatedNetwork()); }
            };
            connectivityManager.registerDefaultNetworkCallback(networkCallback);
            Log.i(TAG, "NATIVE_NETWORK_MONITOR_READY=true");
            Log.i(TAG, "NATIVE_VALIDATED_NETWORK=" + hasValidatedNetwork());
        } catch (Exception ex) {
            Log.w(TAG, "NATIVE_NETWORK_MONITOR_FAILED", ex);
        }
    }

    private void unregisterNetworkMonitor() {
        try {
            if (connectivityManager != null && networkCallback != null) connectivityManager.unregisterNetworkCallback(networkCallback);
        } catch (Exception ex) {
            Log.w(TAG, "NATIVE_NETWORK_MONITOR_CLEANUP_FAILED", ex);
        }
        networkCallback = null;
    }

    private boolean isTrustedAppUrl() {
        return trustedAppOrigin;
    }

    private String safeFileName(String value) {
        String name = value == null ? "AIBOSX-document" : value.replaceAll("[\\\\/:*?\"<>|]", "_");
        name = name.trim();
        return name.isEmpty() ? "AIBOSX-document" : name;
    }

    private final class AIBOSXNativeBridge {
        // This APK is explicitly built for isolated preview testing.
        @JavascriptInterface
        public boolean isPreviewBuild() {
            return isTrustedAppUrl();
        }

        @JavascriptInterface
        public boolean isNetworkConnected() {
            return hasValidatedNetwork();
        }

        // Offline unlock is a device-local convenience credential, not an account password.
        // The PIN verifier is HMACed by a non-exportable Android Keystore key.
        private static final String OFFLINE_PIN_PREFS = "aibosx_offline_pin_v1";
        private static final String OFFLINE_PIN_KEY_ALIAS = "aibosx_offline_pin_hmac_v1";
        private static final String OFFLINE_SESSION_KEY_ALIAS = "aibosx_offline_session_aes_v1";
        private static final String OFFLINE_VAULT_KEY_ALIAS = "aibosx_offline_vault_aes_v1";
        private long offlinePinUnlockUntil = 0L;
        private String offlinePinUnlockedUserId = "";
        private String offlinePinUnlockedMerchantId = "";
        private long offlineVaultUnlockUntil = 0L;
        private String offlineVaultUnlockedUserId = "";
        private String offlineVaultUnlockedMerchantId = "";
        private static final long OFFLINE_PIN_VALIDITY_MS = 30L * 24L * 60L * 60L * 1000L;
        private static final long OFFLINE_VAULT_GRANT_MS = 8L * 60L * 60L * 1000L;

        private SecretKey offlinePinKey() throws Exception {
            KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
            keyStore.load(null);
            if (keyStore.containsAlias(OFFLINE_PIN_KEY_ALIAS)) {
                return (SecretKey) keyStore.getKey(OFFLINE_PIN_KEY_ALIAS, null);
            }
            KeyGenerator generator = KeyGenerator.getInstance(
                    KeyProperties.KEY_ALGORITHM_HMAC_SHA256, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(
                    OFFLINE_PIN_KEY_ALIAS,
                    KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY)
                    .setDigests(KeyProperties.DIGEST_SHA256)
                    .build());
            return generator.generateKey();
        }

        private SecretKey offlineSessionKey() throws Exception {
            KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
            keyStore.load(null);
            if (keyStore.containsAlias(OFFLINE_SESSION_KEY_ALIAS)) {
                return (SecretKey) keyStore.getKey(OFFLINE_SESSION_KEY_ALIAS, null);
            }
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(
                    OFFLINE_SESSION_KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setRandomizedEncryptionRequired(true)
                    .build());
            return generator.generateKey();
        }

        private SecretKey offlineVaultKey() throws Exception {
            KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
            keyStore.load(null);
            if (keyStore.containsAlias(OFFLINE_VAULT_KEY_ALIAS)) {
                return (SecretKey) keyStore.getKey(OFFLINE_VAULT_KEY_ALIAS, null);
            }
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(
                    OFFLINE_VAULT_KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setRandomizedEncryptionRequired(true)
                    .build());
            return generator.generateKey();
        }

        private boolean offlineVaultGrantValid(String userId, String merchantId) {
            long now = System.currentTimeMillis();
            SharedPreferences prefs = getSharedPreferences(OFFLINE_PIN_PREFS, MODE_PRIVATE);
            if (!isTrustedAppUrl() || userId == null || merchantId == null
                    || !userId.equals(prefs.getString("user_id", ""))
                    || !merchantId.equals(prefs.getString("merchant_id", ""))
                    || prefs.getLong("expires_at", 0L) <= now
                    || !userId.equals(offlineVaultUnlockedUserId)
                    || !merchantId.equals(offlineVaultUnlockedMerchantId)
                    || offlineVaultUnlockUntil <= now) return false;
            offlineVaultUnlockUntil = now + OFFLINE_VAULT_GRANT_MS;
            return true;
        }

        @JavascriptInterface
        public boolean authorizeOfflineVault(String userId, String merchantId) {
            if (!isTrustedAppUrl() || !hasValidatedNetwork() || userId == null || merchantId == null) return false;
            SharedPreferences prefs = getSharedPreferences(OFFLINE_PIN_PREFS, MODE_PRIVATE);
            long now = System.currentTimeMillis();
            if (!userId.equals(prefs.getString("user_id", ""))
                    || !merchantId.equals(prefs.getString("merchant_id", ""))
                    || prefs.getString("verifier", "").isEmpty()
                    || prefs.getLong("expires_at", 0L) <= now) return false;
            offlineVaultUnlockedUserId = userId;
            offlineVaultUnlockedMerchantId = merchantId;
            offlineVaultUnlockUntil = now + OFFLINE_VAULT_GRANT_MS;
            return true;
        }

        @JavascriptInterface
        public void clearOfflineVaultGrant() {
            if (!isTrustedAppUrl()) return;
            offlineVaultUnlockedUserId = "";
            offlineVaultUnlockedMerchantId = "";
            offlineVaultUnlockUntil = 0L;
        }

        @JavascriptInterface
        public String encryptOfflineDraft(String userId, String merchantId, String recordId, String plainText) {
            if (!offlineVaultGrantValid(userId, merchantId) || recordId == null || recordId.trim().isEmpty()
                    || recordId.length() > 200 || plainText == null || plainText.length() > 262144) return "";
            try {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE, offlineVaultKey());
                String aad = "AIBOSX-OFFLINE-DRAFT-v1|" + userId + "|" + merchantId + "|" + recordId;
                cipher.updateAAD(aad.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                byte[] encrypted = cipher.doFinal(plainText.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                JSONObject envelope = new JSONObject();
                envelope.put("version", 1);
                envelope.put("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP));
                envelope.put("ciphertext", Base64.encodeToString(encrypted, Base64.NO_WRAP));
                return envelope.toString();
            } catch (Exception ex) {
                Log.w(TAG, "OFFLINE_DRAFT_ENCRYPT_FAILED", ex);
                return "";
            }
        }

        @JavascriptInterface
        public String decryptOfflineDraft(String userId, String merchantId, String recordId, String envelopeText) {
            if (!offlineVaultGrantValid(userId, merchantId) || recordId == null || recordId.trim().isEmpty()
                    || recordId.length() > 200 || envelopeText == null || envelopeText.length() > 400000) return "";
            try {
                JSONObject envelope = new JSONObject(envelopeText);
                if (envelope.optInt("version", 0) != 1) return "";
                byte[] iv = Base64.decode(envelope.getString("iv"), Base64.NO_WRAP);
                byte[] encrypted = Base64.decode(envelope.getString("ciphertext"), Base64.NO_WRAP);
                if (iv.length != 12 || encrypted.length < 16 || encrypted.length > 300000) return "";
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, offlineVaultKey(), new GCMParameterSpec(128, iv));
                String aad = "AIBOSX-OFFLINE-DRAFT-v1|" + userId + "|" + merchantId + "|" + recordId;
                cipher.updateAAD(aad.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                byte[] plain = cipher.doFinal(encrypted);
                return new String(plain, java.nio.charset.StandardCharsets.UTF_8);
            } catch (Exception ex) {
                Log.w(TAG, "OFFLINE_DRAFT_DECRYPT_FAILED", ex);
                return "";
            }
        }

        private byte[] offlinePinMac(String pin, String userId, String merchantId, String salt) throws Exception {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(offlinePinKey());
            String payload = "AIBOSX-OFFLINE-PIN-v1|" + userId + "|" + merchantId + "|" + salt + "|" + pin;
            return mac.doFinal(payload.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        }

        @JavascriptInterface
        public boolean setOfflinePin(String pin, String userId, String merchantId) {
            if (!isTrustedAppUrl() || !hasValidatedNetwork() || pin == null || !pin.matches("[0-9]{4}")
                    || userId == null || userId.trim().isEmpty() || userId.length() > 128
                    || merchantId == null || merchantId.trim().isEmpty() || merchantId.length() > 128) return false;
            try {
                byte[] randomSalt = new byte[16];
                new SecureRandom().nextBytes(randomSalt);
                String salt = Base64.encodeToString(randomSalt, Base64.NO_WRAP);
                String verifier = Base64.encodeToString(offlinePinMac(pin, userId, merchantId, salt), Base64.NO_WRAP);
                long now = System.currentTimeMillis();
                boolean saved = getSharedPreferences(OFFLINE_PIN_PREFS, MODE_PRIVATE).edit()
                        .putString("user_id", userId)
                        .putString("merchant_id", merchantId)
                        .putString("salt", salt)
                        .putString("verifier", verifier)
                        .putLong("created_at", now)
                        .putLong("expires_at", now + OFFLINE_PIN_VALIDITY_MS)
                        .putInt("failed_attempts", 0)
                        .putLong("locked_until", 0L)
                        .remove("session_iv")
                        .remove("session_ciphertext")
                        .remove("session_user_id")
                        .remove("session_merchant_id")
                        .remove("session_expires_at")
                        .commit();
                if (saved) {
                    offlinePinUnlockedUserId = "";
                    offlinePinUnlockedMerchantId = "";
                    offlinePinUnlockUntil = 0L;
                    // The PIN is created only during a validated online session.
                    // Authorize the encrypted local vault now so an immediate
                    // network loss does not disable private offline drafts.
                    offlineVaultUnlockedUserId = userId;
                    offlineVaultUnlockedMerchantId = merchantId;
                    offlineVaultUnlockUntil = System.currentTimeMillis() + OFFLINE_VAULT_GRANT_MS;
                }
                return saved;
            } catch (Exception ex) {
                Log.w(TAG, "OFFLINE_PIN_SETUP_FAILED", ex);
                return false;
            }
        }

        @JavascriptInterface
        public String getOfflinePinProfile() {
            if (!isTrustedAppUrl()) return "";
            SharedPreferences prefs = getSharedPreferences(OFFLINE_PIN_PREFS, MODE_PRIVATE);
            String userId = prefs.getString("user_id", "");
            String merchantId = prefs.getString("merchant_id", "");
            long expiresAt = prefs.getLong("expires_at", 0L);
            if (userId.isEmpty() || merchantId.isEmpty() || prefs.getString("verifier", "").isEmpty()
                    || expiresAt <= System.currentTimeMillis()) return "";
            try {
                JSONObject profile = new JSONObject();
                profile.put("userId", userId);
                profile.put("merchantId", merchantId);
                profile.put("expiresAt", expiresAt);
                return profile.toString();
            } catch (Exception ex) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean verifyOfflinePin(String pin, String userId, String merchantId) {
            if (!isTrustedAppUrl() || hasValidatedNetwork() || pin == null || !pin.matches("[0-9]{4}")
                    || userId == null || merchantId == null) return false;
            SharedPreferences prefs = getSharedPreferences(OFFLINE_PIN_PREFS, MODE_PRIVATE);
            long now = System.currentTimeMillis();
            if (!userId.equals(prefs.getString("user_id", ""))
                    || !merchantId.equals(prefs.getString("merchant_id", ""))
                    || prefs.getLong("expires_at", 0L) <= now
                    || prefs.getLong("locked_until", 0L) > now) return false;
            try {
                String salt = prefs.getString("salt", "");
                byte[] expected = Base64.decode(prefs.getString("verifier", ""), Base64.NO_WRAP);
                byte[] actual = offlinePinMac(pin, userId, merchantId, salt);
                boolean valid = MessageDigest.isEqual(expected, actual);
                if (valid) {
                    prefs.edit().putInt("failed_attempts", 0).putLong("locked_until", 0L).commit();
                    offlinePinUnlockedUserId = userId;
                    offlinePinUnlockedMerchantId = merchantId;
                    offlinePinUnlockUntil = now + 60_000L;
                    offlineVaultUnlockedUserId = userId;
                    offlineVaultUnlockedMerchantId = merchantId;
                    offlineVaultUnlockUntil = now + OFFLINE_VAULT_GRANT_MS;
                    return true;
                }
                offlinePinUnlockedUserId = "";
                offlinePinUnlockedMerchantId = "";
                offlinePinUnlockUntil = 0L;
                offlineVaultUnlockedUserId = "";
                offlineVaultUnlockedMerchantId = "";
                offlineVaultUnlockUntil = 0L;
                int attempts = prefs.getInt("failed_attempts", 0) + 1;
                long lockMs = attempts < 5 ? 0L : Math.min(15L * 60L * 1000L, 30_000L * (1L << Math.min(5, attempts - 5)));
                prefs.edit().putInt("failed_attempts", attempts)
                        .putLong("locked_until", lockMs == 0L ? 0L : now + lockMs).commit();
                return false;
            } catch (Exception ex) {
                Log.w(TAG, "OFFLINE_PIN_VERIFY_FAILED", ex);
                return false;
            }
        }

        @JavascriptInterface
        public boolean storeOfflineSession(String accessToken, String refreshToken, String userId, String merchantId) {
            if (!isTrustedAppUrl() || accessToken == null || refreshToken == null
                    || accessToken.isEmpty() || refreshToken.isEmpty()
                    || accessToken.length() > 16_384 || refreshToken.length() > 16_384
                    || userId == null || merchantId == null) return false;
            SharedPreferences prefs = getSharedPreferences(OFFLINE_PIN_PREFS, MODE_PRIVATE);
            if (!userId.equals(prefs.getString("user_id", ""))
                    || !merchantId.equals(prefs.getString("merchant_id", ""))
                    || prefs.getLong("expires_at", 0L) <= System.currentTimeMillis()) return false;
            try {
                JSONObject payload = new JSONObject();
                payload.put("accessToken", accessToken);
                payload.put("refreshToken", refreshToken);
                payload.put("userId", userId);
                payload.put("merchantId", merchantId);
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE, offlineSessionKey());
                byte[] encrypted = cipher.doFinal(payload.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
                return prefs.edit()
                        .putString("session_iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP))
                        .putString("session_ciphertext", Base64.encodeToString(encrypted, Base64.NO_WRAP))
                        .putString("session_user_id", userId)
                        .putString("session_merchant_id", merchantId)
                        .putLong("session_expires_at", prefs.getLong("expires_at", 0L))
                        .commit();
            } catch (Exception ex) {
                Log.w(TAG, "OFFLINE_SESSION_STORE_FAILED", ex);
                return false;
            }
        }

        @JavascriptInterface
        public String getOfflineSession() {
            long now = System.currentTimeMillis();
            if (!isTrustedAppUrl() || hasValidatedNetwork() || offlinePinUnlockUntil < now
                    || offlinePinUnlockedUserId.isEmpty() || offlinePinUnlockedMerchantId.isEmpty()) return "";
            SharedPreferences prefs = getSharedPreferences(OFFLINE_PIN_PREFS, MODE_PRIVATE);
            if (!offlinePinUnlockedUserId.equals(prefs.getString("user_id", ""))
                    || !offlinePinUnlockedMerchantId.equals(prefs.getString("merchant_id", ""))
                    || !offlinePinUnlockedUserId.equals(prefs.getString("session_user_id", ""))
                    || !offlinePinUnlockedMerchantId.equals(prefs.getString("session_merchant_id", ""))
                    || prefs.getLong("session_expires_at", 0L) <= now) return "";
            try {
                byte[] iv = Base64.decode(prefs.getString("session_iv", ""), Base64.NO_WRAP);
                byte[] encrypted = Base64.decode(prefs.getString("session_ciphertext", ""), Base64.NO_WRAP);
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, offlineSessionKey(), new GCMParameterSpec(128, iv));
                byte[] plain = cipher.doFinal(encrypted);
                JSONObject payload = new JSONObject(new String(plain, java.nio.charset.StandardCharsets.UTF_8));
                if (!offlinePinUnlockedUserId.equals(payload.optString("userId"))
                        || !offlinePinUnlockedMerchantId.equals(payload.optString("merchantId"))) return "";
                return payload.toString();
            } catch (Exception ex) {
                Log.w(TAG, "OFFLINE_SESSION_RESTORE_FAILED", ex);
                return "";
            } finally {
                offlinePinUnlockUntil = 0L;
                offlinePinUnlockedUserId = "";
                offlinePinUnlockedMerchantId = "";
            }
        }

        @JavascriptInterface
        public void saveFile(String filename, String mimeType, String base64) {
            if (!isTrustedAppUrl()) return;
            if (base64 == null || base64.length() > 32_000_000) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "This file is too large to save from the app.", Toast.LENGTH_LONG).show());
                return;
            }
            final byte[] bytes;
            try {
                bytes = Base64.decode(base64, Base64.DEFAULT);
            } catch (IllegalArgumentException ex) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "The file could not be prepared for saving.", Toast.LENGTH_LONG).show());
                return;
            }
            runOnUiThread(() -> {
                pendingSaveBytes = bytes;
                pendingSaveName = safeFileName(filename);
                pendingSaveMimeType = mimeType == null || mimeType.isEmpty()
                        ? "application/octet-stream" : mimeType;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(pendingSaveMimeType);
                intent.putExtra(Intent.EXTRA_TITLE, pendingSaveName);
                try {
                    startActivityForResult(intent, SAVE_FILE);
                } catch (Exception ex) {
                    clearPendingSave();
                    Log.e(TAG, "SAVE_PICKER_FAILED", ex);
                    Toast.makeText(MainActivity.this, "Could not open the save dialog.", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void printHtml(String jobName, String html) {
            if (!isTrustedAppUrl()) return;
            if (html == null || html.length() > 24_000_000) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "This document is too large to print in the app.", Toast.LENGTH_LONG).show());
                return;
            }
            final String safeName = safeFileName(jobName);
            runOnUiThread(() -> startPrintJob(safeName, html));
        }
    }

    private void clearPendingSave() {
        pendingSaveBytes = null;
        pendingSaveName = null;
        pendingSaveMimeType = null;
    }

    private void startPrintJob(String jobName, String html) {
        if (root == null) return;
        WebView printView = new WebView(this);
        printView.setBackgroundColor(Color.WHITE);
        WebSettings printSettings = printView.getSettings();
        printSettings.setJavaScriptEnabled(false);
        printSettings.setDomStorageEnabled(false);
        printSettings.setAllowFileAccess(false);
        printSettings.setAllowContentAccess(false);
        printSettings.setBlockNetworkLoads(true);
        printView.setVisibility(View.INVISIBLE);
        root.addView(printView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        printView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                try {
                    PrintManager manager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    if (manager == null) throw new IllegalStateException("Android print service is unavailable.");
                    PrintDocumentAdapter adapter = printView.createPrintDocumentAdapter(jobName);
                    PrintAttributes attributes = new PrintAttributes.Builder()
                            .setResolution(new PrintAttributes.Resolution("aibosx", "AIBOSX", 300, 300))
                            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                            .build();
                    PrintJob job = manager.print(jobName, adapter, attributes);
                    if (job == null) releasePrintView(printView);
                    else monitorPrintJob(job, printView);
                } catch (Exception ex) {
                    Log.e(TAG, "PRINT_JOB_FAILED", ex);
                    Toast.makeText(MainActivity.this, "Could not open the Android print dialog.", Toast.LENGTH_LONG).show();
                    releasePrintView(printView);
                }
            }
        });
        printView.loadDataWithBaseURL("https://aibosx.local/", html, "text/html", "UTF-8", null);
    }

    private void monitorPrintJob(PrintJob job, WebView printView) {
        handler.postDelayed(new Runnable() {
            @Override public void run() {
                if (job.isCompleted() || job.isCancelled() || job.isFailed()) {
                    releasePrintView(printView);
                } else {
                    handler.postDelayed(this, 1000);
                }
            }
        }, 1000);
    }

    private void releasePrintView(WebView printView) {
        try {
            if (root != null) root.removeView(printView);
            printView.stopLoading();
            printView.destroy();
        } catch (Exception ex) {
            Log.w(TAG, "PRINT_VIEW_CLEANUP_FAILED", ex);
        }
    }

    private void showLoading() {
        ensureRecoveryPanel();
        recoveryTitle.setText("Opening AIBOSX…");
        recoveryMessage.setText("Connecting securely to your business workspace.");
        recoveryPanel.setVisibility(View.VISIBLE);
        recoveryPanel.findViewWithTag("retry").setVisibility(View.GONE);
        recoveryPanel.findViewWithTag("browser").setVisibility(View.GONE);
    }

    private void showRecovery(String title, String message) {
        ensureRecoveryPanel();
        recoveryTitle.setText(title);
        recoveryMessage.setText(message);
        recoveryPanel.setVisibility(View.VISIBLE);
        recoveryPanel.findViewWithTag("retry").setVisibility(View.VISIBLE);
        recoveryPanel.findViewWithTag("browser").setVisibility(View.VISIBLE);
    }

    private void hideRecovery() {
        if (recoveryPanel != null) recoveryPanel.setVisibility(View.GONE);
    }

    private void ensureRecoveryPanel() {
        if (recoveryPanel != null && recoveryPanel.getParent() == root) return;
        recoveryPanel = new LinearLayout(this);
        recoveryPanel.setOrientation(LinearLayout.VERTICAL);
        recoveryPanel.setGravity(Gravity.CENTER);
        recoveryPanel.setPadding(36, 32, 36, 32);
        recoveryPanel.setBackgroundColor(Color.rgb(245, 246, 255));
        FrameLayout.LayoutParams panelParams = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT);
        root.addView(recoveryPanel, panelParams);

        TextView brand = new TextView(this);
        brand.setText("AIBOSX");
        brand.setTextColor(0xFF010080);
        brand.setTextSize(30);
        brand.setGravity(Gravity.CENTER);
        brand.setTypeface(null, android.graphics.Typeface.BOLD);
        recoveryPanel.addView(brand);

        recoveryTitle = new TextView(this);
        recoveryTitle.setTextColor(0xFF010080);
        recoveryTitle.setTextSize(19);
        recoveryTitle.setGravity(Gravity.CENTER);
        recoveryTitle.setPadding(0, 22, 0, 8);
        recoveryPanel.addView(recoveryTitle);

        recoveryMessage = new TextView(this);
        recoveryMessage.setTextColor(0xFF374151);
        recoveryMessage.setTextSize(14);
        recoveryMessage.setGravity(Gravity.CENTER);
        recoveryMessage.setPadding(0, 4, 0, 18);
        recoveryPanel.addView(recoveryMessage);

        Button retry = new Button(this);
        retry.setText("Retry AIBOSX");
        retry.setTextColor(0xFFF7EB5B);
        retry.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xFF010080));
        retry.setTag("retry");
        retry.setOnClickListener(v -> {
            startupVerified = false;
            pageLoadFailed = false;
            showLoading();
            loadAppUrl();
        });
        recoveryPanel.addView(retry);

        Button browser = new Button(this);
        browser.setText("Open sign-in in browser");
        browser.setTextColor(0xFF010080);
        browser.setTag("browser");
        browser.setOnClickListener(v -> {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(APP_URL)));
            } catch (Exception ex) {
                Log.e(TAG, "BROWSER_FALLBACK_FAILED", ex);
            }
        });
        recoveryPanel.addView(browser);
    }

    private void loadAppUrl() {
        if (webView == null) return;
        Log.i(TAG, "LOAD_LOCAL_ASSET_URL " + LOCAL_APP_URL);
        loadRequestedAt = SystemClock.elapsedRealtime();
        Log.i(TAG, "ACTIVITY_TO_LOAD_REQUEST_MS=" + Math.max(0L, loadRequestedAt - activityCreatedAt));
        startupVerified = false;
        startupContentCommitted = false;
        pageLoadFailed = false;
        loadInProgress = true;
        handler.removeCallbacks(startupTimeout);
        handler.postDelayed(startupTimeout, 7000);
        webView.loadUrl(LOCAL_APP_URL);
    }

    @Override protected void onResume() {
        super.onResume();
        if (webView == null) {
            createWebView();
            showLoading();
            loadAppUrl();
        } else if ((!startupVerified && !startupContentCommitted && !loadInProgress) || pageLoadFailed) {
            showLoading();
            loadAppUrl();
        }
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == MIC_PERMISSION && pendingWebPermission != null) {
            boolean allGranted = results.length > 0;
            for (int result : results) allGranted = allGranted && result == PackageManager.PERMISSION_GRANTED;
            if (allGranted) pendingWebPermission.grant(pendingWebPermission.getResources());
            else pendingWebPermission.deny();
            pendingWebPermission = null;
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == SAVE_FILE) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingSaveBytes != null) {
                try (OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                    if (output == null) throw new IllegalStateException("Could not open the selected save location.");
                    output.write(pendingSaveBytes);
                    Toast.makeText(this, "File saved successfully.", Toast.LENGTH_LONG).show();
                } catch (Exception ex) {
                    Log.e(TAG, "SAVE_FILE_FAILED", ex);
                    Toast.makeText(this, "The file could not be saved.", Toast.LENGTH_LONG).show();
                }
            } else {
                Toast.makeText(this, "Save cancelled.", Toast.LENGTH_SHORT).show();
            }
            clearPendingSave();
            return;
        }
        if (requestCode == FILE_PICKER && fileCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        unregisterNetworkMonitor();
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        clearPendingSave();
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
