package rw.jadookay.aibos;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Log;
import android.util.Base64;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import org.json.JSONObject;
import java.util.Locale;
import android.widget.Toast;
import java.io.OutputStream;
import java.io.IOException;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
    private static final String TAG = "AIBOSX_STARTUP";
    private static final int FILE_PICKER = 4102;
    private static final int MIC_PERMISSION = 4103;
    private static final int FILE_SAVE = 4104;
    private static final String APP_URL = "https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/?aibos_locale_review=1";
    private static final String APP_PATH_PREFIX = "/ai-merchant-os-locale-preview/preview-live/";

    private WebView webView;
    // A dedicated print-only WebView prevents the entire dashboard from being paginated.
    private WebView receiptPrintWebView;
    private FrameLayout root;
    private LinearLayout recoveryPanel;
    private TextView recoveryTitle;
    private TextView recoveryMessage;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingSaveBytes;
    private String pendingSaveMime = "application/octet-stream";
    private TextToSpeech nativeTts;
    private volatile boolean nativeTtsReady = false;
    private PermissionRequest pendingWebPermission;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean startupVerified = false;
    private boolean pageLoadFailed = false;
    private boolean loadInProgress = false;
    private final Runnable startupTimeout = () -> {
        if (!startupVerified) {
            Log.e(TAG, "STARTUP_TIMEOUT url=" + (webView == null ? "null" : webView.getUrl()));
            showRecovery("AIBOSX is taking too long to open",
                    "The sign-in page did not finish loading. Check your internet connection and try again.");
        }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xFF010080);
        getWindow().setNavigationBarColor(0xFF010080);
        initializeNativeTts();
        createWebView();
        showLoading();
        loadAppUrl();
    }

    private void createWebView() {
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        webView = new WebView(this);
        webView.setBackgroundColor(Color.WHITE);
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
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(false);
        settings.setLoadsImagesAutomatically(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // Native Android print adapter keeps receipt printing inside the current
        // WebView instead of navigating the Activity to a popup receipt window.
        webView.addJavascriptInterface(new ReceiptPrintBridge(), "AIBOSXNativePrint");
        webView.addJavascriptInterface(new FileSaveBridge(), "AIBOSXNativeFiles");
        webView.addJavascriptInterface(new ShericeriTtsBridge(), "AIBOSXNativeVoice");

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                // Preserve APK8/9's GitHub Pages origin while serving the
                // bundled APK10 files locally. This keeps the same WebView
                // localStorage and IndexedDB origin so existing sessions and
                // offline merchant snapshots survive the APK update.
                if ("jadookay.github.io".equalsIgnoreCase(uri.getHost())
                        && uri.getPath() != null
                        && uri.getPath().startsWith(APP_PATH_PREFIX)) {
                    String relative = uri.getPath().substring(APP_PATH_PREFIX.length());
                    if (relative.isEmpty()) relative = "index.html";
                    try {
                        java.io.InputStream stream = getAssets().open(relative);
                        String lower = relative.toLowerCase(Locale.ROOT);
                        String mime = "application/octet-stream";
                        if (lower.endsWith(".html")) mime = "text/html";
                        else if (lower.endsWith(".js") || lower.endsWith(".mjs")) mime = "application/javascript";
                        else if (lower.endsWith(".css")) mime = "text/css";
                        else if (lower.endsWith(".json") || lower.endsWith(".map")) mime = "application/json";
                        else if (lower.endsWith(".svg")) mime = "image/svg+xml";
                        else if (lower.endsWith(".png")) mime = "image/png";
                        else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) mime = "image/jpeg";
                        else if (lower.endsWith(".webp")) mime = "image/webp";
                        else if (lower.endsWith(".woff")) mime = "font/woff";
                        else if (lower.endsWith(".woff2")) mime = "font/woff2";
                        else if (lower.endsWith(".ttf")) mime = "font/ttf";
                        else if (lower.endsWith(".ico")) mime = "image/x-icon";
                        String encoding = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg") ? "UTF-8" : null;
                        return new WebResourceResponse(mime, encoding, stream);
                    } catch (IOException missingAsset) {
                        Log.e(TAG, "LOCAL_ASSET_NOT_FOUND path=" + relative, missingAsset);
                        return new WebResourceResponse("text/plain", "UTF-8",
                                new java.io.ByteArrayInputStream("Asset not found".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return false;
            }

            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                Log.i(TAG, "PAGE_STARTED " + url);
                startupVerified = false;
                pageLoadFailed = false;
                loadInProgress = true;
                showLoading();
                handler.removeCallbacks(startupTimeout);
                handler.postDelayed(startupTimeout, 18000);
            }

            @Override public void onPageFinished(WebView view, String url) {
                Log.i(TAG, "PAGE_FINISHED " + url);
                // Do not equate HTTP completion with a rendered login screen.
                // Verify that one of the three valid entry surfaces is visible.
                String probe = "(function(){const visible=id=>{const e=document.getElementById(id);if(!e)return false;const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};return visible('authScreen')||visible('appRoot')||visible('onboardingScreen');})()";
                view.evaluateJavascript(probe, value -> {
                    Log.i(TAG, "DOM_ENTRY_SURFACE_VISIBLE=" + value);
                    loadInProgress = false;
                    if ("true".equals(value)) {
                        startupVerified = true;
                        pageLoadFailed = false;
                        handler.removeCallbacks(startupTimeout);
                        hideRecovery();
                    } else {
                        pageLoadFailed = true;
                        showRecovery("AIBOSX opened but did not display the sign-in screen",
                                "The page loaded, but its login, dashboard and business setup screens are not visible. Retry or open the preview in your browser.");
                    }
                });
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    pageLoadFailed = true;
                    startupVerified = false;
                    loadInProgress = false;
                    handler.removeCallbacks(startupTimeout);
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
                    Log.e(TAG, "MAIN_FRAME_HTTP_ERROR status=" + response.getStatusCode() + " url=" + request.getUrl());
                    showRecovery("AIBOSX preview is temporarily unavailable",
                            "The preview server returned an error. Retry in a moment or open the preview in your browser.");
                }
            }

            @Override public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                boolean rendererCrashed = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && detail.didCrash();
                Log.e(TAG, "WEBVIEW_RENDERER_GONE crashed=" + rendererCrashed);
                startupVerified = false;
                pageLoadFailed = true;
                handler.removeCallbacks(startupTimeout);
                if (webView != null) {
                    webView.stopLoading();
                    webView.destroy();
                    webView = null;
                }
                createWebView();
                showRecovery("AIBOSX restarted its app display",
                        "Android stopped the page renderer. Retry to reopen the sign-in screen.");
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(android.webkit.ConsoleMessage message) {
                Log.e(TAG, "WEB_CONSOLE " + message.message() + " at " + message.sourceId() + ":" + message.lineNumber());
                return true;
            }

            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
        pendingSaveBytes = null;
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
    }

    private final class ReceiptPrintBridge {
        @JavascriptInterface
        public void printReceipt(String mode, String paperWidth, String receiptHtml) {
            runOnUiThread(() -> {
                if (webView == null) return;
                String currentUrl = webView.getUrl();
                Uri current = Uri.parse(currentUrl == null ? "" : currentUrl);
                if (!"appassets.androidplatform.net".equalsIgnoreCase(current.getHost())
                        && !("jadookay.github.io".equalsIgnoreCase(current.getHost())
                        && current.getPath() != null
                        && current.getPath().startsWith("/ai-merchant-os-locale-preview/preview-live/"))) {
                    Log.w(TAG, "PRINT_BLOCKED_UNTRUSTED_ORIGIN url=" + currentUrl);
                    return;
                }
                if (receiptHtml == null || receiptHtml.length() > 250000) {
                    Log.w(TAG, "PRINT_BLOCKED_INVALID_RECEIPT_HTML");
                    return;
                }
                String lowered = receiptHtml.toLowerCase(Locale.ROOT);
                if (lowered.contains("<script") || lowered.contains("<iframe")
                        || lowered.contains("<object") || lowered.contains("<embed")) {
                    Log.w(TAG, "PRINT_BLOCKED_ACTIVE_RECEIPT_CONTENT");
                    return;
                }
                PrintManager manager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (manager == null) {
                    Log.e(TAG, "PRINT_MANAGER_UNAVAILABLE");
                    return;
                }
                String width = "80mm".equals(paperWidth) ? "80mm" : "58mm";
                int widthMils = "80mm".equals(width) ? 3149 : 2283;
                PrintAttributes.MediaSize media = new PrintAttributes.MediaSize(
                        "AIBOSX_" + width, "AIBOSX Receipt " + width, widthMils, 11000);
                PrintAttributes attributes = new PrintAttributes.Builder()
                        .setMediaSize(media)
                        .setResolution(new PrintAttributes.Resolution(
                                "AIBOSX_RECEIPT_300DPI", "AIBOSX Receipt 300 DPI", 300, 300))
                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                        .setColorMode(PrintAttributes.COLOR_MODE_MONOCHROME)
                        .build();
                String jobName = "pdf".equalsIgnoreCase(mode)
                        ? "AIBOSX Receipt PDF" : "AIBOSX Receipt";
                try {
                    if (receiptPrintWebView != null) {
                        receiptPrintWebView.stopLoading();
                        receiptPrintWebView.destroy();
                    }
                    WebView printView = new WebView(MainActivity.this);
                    receiptPrintWebView = printView;
                    printView.setBackgroundColor(Color.WHITE);
                    WebSettings printSettings = printView.getSettings();
                    printSettings.setJavaScriptEnabled(false);
                    printSettings.setDomStorageEnabled(false);
                    printSettings.setLoadsImagesAutomatically(true);
                    printView.setWebViewClient(new WebViewClient() {
                        @Override public void onPageFinished(WebView view, String url) {
                            if (view != receiptPrintWebView) return;
                            try {
                                manager.print(jobName, view.createPrintDocumentAdapter(jobName), attributes);
                                Log.i(TAG, "RECEIPT_PRINT_DIALOG_OPEN width=" + width + " mode=" + mode + " isolated=true");
                            } catch (Exception error) {
                                Log.e(TAG, "RECEIPT_PRINT_FAILED", error);
                            }
                        }
                        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                            if (request.isForMainFrame()) Log.e(TAG, "RECEIPT_RENDER_FAILED " + error.getDescription());
                        }
                    });
                    String printDocument = "<!doctype html><html><head><meta charset='utf-8'>"
                            + "<meta name='viewport' content='width=device-width,initial-scale=1'>"
                            + "<style>@page{size:" + width + " 279mm;margin:0}"
                            + "html,body{margin:0!important;padding:0!important;width:" + width + "!important;background:#fff!important}"
                            + "body{font-family:Arial,sans-serif;color:#111}"
                            + "#aibosx-print-receipt{width:" + width + ";box-sizing:border-box;margin:0;padding:0}"
                            + "#aibosReceiptPaper{width:100%!important;max-width:100%!important;margin:0!important;box-shadow:none!important;box-sizing:border-box!important}"
                            + ".receipt-center{text-align:center}.receipt-rule{border-top:1px dashed #555;margin:7px 0}.receipt-total{text-align:right;font-weight:800;margin:9px 0}.receipt-small{font-size:9px}h3{text-align:center;margin:5px 0}p{font-size:11px;line-height:1.35;margin:4px 0}table{width:100%;border-collapse:collapse;font-size:10px;break-inside:auto}th,td{text-align:left;padding:3px 2px;border-bottom:1px solid #ddd;overflow-wrap:anywhere}tr{break-inside:avoid;page-break-inside:avoid}"
                            + "</style></head><body><main id='aibosx-print-receipt'>" + receiptHtml + "</main></body></html>";
                    printView.loadDataWithBaseURL(
                            "https://appassets.androidplatform.net/",
                            printDocument, "text/html", "UTF-8", null);
                } catch (Exception error) {
                    Log.e(TAG, "RECEIPT_PRINT_FAILED", error);
                }
            });
        }
    }

    private void initializeNativeTts() {
        nativeTts = new TextToSpeech(getApplicationContext(), status -> {
            nativeTtsReady = status == TextToSpeech.SUCCESS;
            if (nativeTtsReady && nativeTts != null) {
                nativeTts.setSpeechRate(1.0f);
                nativeTts.setPitch(1.06f);
                Log.i(TAG, "NATIVE_TTS_READY");
            } else {
                Log.w(TAG, "NATIVE_TTS_UNAVAILABLE status=" + status);
            }
        });
        if (nativeTts != null) {
            nativeTts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override public void onStart(String utteranceId) {
                    Log.i(TAG, "NATIVE_TTS_START id=" + utteranceId);
                    notifyNativeTtsStarted(utteranceId);
                }
                @Override public void onDone(String utteranceId) {
                    notifyNativeTts(utteranceId, null);
                }
                @Override public void onError(String utteranceId) {
                    notifyNativeTts(utteranceId, "Android speech playback failed");
                }
                @Override public void onError(String utteranceId, int errorCode) {
                    notifyNativeTts(utteranceId, "Android speech playback failed (" + errorCode + ")");
                }
            });
        }
    }

    private void notifyNativeTts(String utteranceId, String error) {
        runOnUiThread(() -> {
            if (webView == null || utteranceId == null) return;
            String id = JSONObject.quote(utteranceId);
            String errorValue = error == null ? "null" : JSONObject.quote(error);
            webView.evaluateJavascript(
                    "window.__aibosNativeTtsDone && window.__aibosNativeTtsDone(" + id + "," + errorValue + ")",
                    null);
        });
    }

    private void speakNativeWhenReady(String text, String language, String utteranceId, long deadline) {
        if (text == null || text.trim().isEmpty() || nativeTts == null) {
            notifyNativeTts(utteranceId, "Android speech engine is unavailable");
            return;
        }
        if (!nativeTtsReady) {
            if (SystemClock.uptimeMillis() < deadline) {
                handler.postDelayed(() -> speakNativeWhenReady(text, language, utteranceId, deadline), 120);
            } else {
                notifyNativeTts(utteranceId, "Android speech engine did not become ready");
            }
            return;
        }
        String code = language == null ? "en" : language.toLowerCase(Locale.ROOT);
        if (code.startsWith("rw")) {
            notifyNativeTts(utteranceId, "Kinyarwanda uses Shericeri's dedicated voice route");
            return;
        }
        Locale locale = code.startsWith("fr") ? Locale.FRANCE
                : code.startsWith("sw") ? new Locale("sw", "TZ")
                : Locale.US;
        int availability = nativeTts.setLanguage(locale);
        if (availability == TextToSpeech.LANG_MISSING_DATA
                || availability == TextToSpeech.LANG_NOT_SUPPORTED) {
            if (code.startsWith("sw")) availability = nativeTts.setLanguage(new Locale("sw"));
        }
        if (availability == TextToSpeech.LANG_MISSING_DATA
                || availability == TextToSpeech.LANG_NOT_SUPPORTED) {
            notifyNativeTts(utteranceId, "No installed Android voice supports " + code);
            return;
        }
        try {
            Voice preferred = null;
            if (nativeTts.getVoices() != null) {
                for (Voice voice : nativeTts.getVoices()) {
                    if (!voice.getLocale().getLanguage().equalsIgnoreCase(locale.getLanguage())) continue;
                    String name = voice.getName().toLowerCase(Locale.ROOT);
                    if (name.contains("female") || name.contains("woman")) {
                        preferred = voice;
                        break;
                    }
                }
            }
            if (preferred != null) nativeTts.setVoice(preferred);
            nativeTts.setSpeechRate(1.0f);
            nativeTts.setPitch(1.06f);
            Bundle params = new Bundle();
            int result = nativeTts.speak(text, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
            if (result == TextToSpeech.ERROR) notifyNativeTts(utteranceId, "Android could not start speech playback");
        } catch (Exception error) {
            Log.e(TAG, "NATIVE_TTS_SPEAK_FAILED", error);
            notifyNativeTts(utteranceId, "Android speech playback could not start");
        }
    }

    private void notifyNativeTtsStarted(String utteranceId) {
        runOnUiThread(() -> {
            if (webView == null || utteranceId == null) return;
            webView.evaluateJavascript("window.__aibosNativeTtsStarted && window.__aibosNativeTtsStarted("
                    + JSONObject.quote(utteranceId) + ")", null);
        });
    }

    private final class ShericeriTtsBridge {
        @JavascriptInterface
        public void speak(String text, String language, String utteranceId) {
            runOnUiThread(() -> speakNativeWhenReady(
                    text, language, utteranceId, SystemClock.uptimeMillis() + 5000));
        }
        @JavascriptInterface
        public void stop() {
            runOnUiThread(() -> { if (nativeTts != null) nativeTts.stop(); });
        }
    }

    private final class FileSaveBridge {
        @JavascriptInterface
        public void saveFile(String filename, String mimeType, String base64) {
            if (base64 == null || base64.length() > 24000000) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "File is too large to save from this screen.", Toast.LENGTH_LONG).show());
                return;
            }
            final byte[] bytes;
            try {
                bytes = Base64.decode(base64, Base64.DEFAULT);
                if (bytes.length > 18 * 1024 * 1024) throw new IllegalArgumentException("File too large");
            } catch (Exception error) {
                Log.e(TAG, "FILE_SAVE_DECODE_FAILED", error);
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Could not prepare this file for saving.", Toast.LENGTH_LONG).show());
                return;
            }
            runOnUiThread(() -> {
                if (webView == null) return;
                Uri current = Uri.parse(webView.getUrl() == null ? "" : webView.getUrl());
                if (!"appassets.androidplatform.net".equalsIgnoreCase(current.getHost())
                        && !("jadookay.github.io".equalsIgnoreCase(current.getHost())
                        && current.getPath() != null
                        && current.getPath().startsWith("/ai-merchant-os-locale-preview/preview-live/"))) {
                    Log.w(TAG, "FILE_SAVE_BLOCKED_UNTRUSTED_ORIGIN");
                    return;
                }
                String safeName = (filename == null ? "AIBOSX-export" : filename)
                        .replaceAll("[^A-Za-z0-9._-]", "_");
                if (safeName.length() > 120) safeName = safeName.substring(0, 120);
                pendingSaveBytes = bytes;
                pendingSaveMime = (mimeType == null || mimeType.isEmpty())
                        ? "application/octet-stream" : mimeType;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType(pendingSaveMime);
                intent.putExtra(Intent.EXTRA_TITLE, safeName);
                try {
                    startActivityForResult(intent, FILE_SAVE);
                } catch (Exception error) {
                    pendingSaveBytes = null;
                    Log.e(TAG, "FILE_SAVE_PICKER_FAILED", error);
                    Toast.makeText(MainActivity.this, "Could not open the save dialog.", Toast.LENGTH_LONG).show();
                }
            });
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
        Log.i(TAG, "LOAD_BUNDLED_URL " + APP_URL + " preservingOrigin=true");
        startupVerified = false;
        pageLoadFailed = false;
        loadInProgress = true;
        handler.removeCallbacks(startupTimeout);
        handler.postDelayed(startupTimeout, 18000);
        try (java.io.InputStream input = getAssets().open("index.html");
             java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            String html = new String(output.toByteArray(), java.nio.charset.StandardCharsets.UTF_8);
            webView.loadDataWithBaseURL(APP_URL, html, "text/html", "UTF-8", null);
        } catch (IOException error) {
            loadInProgress = false;
            pageLoadFailed = true;
            handler.removeCallbacks(startupTimeout);
            Log.e(TAG, "LOCAL_ASSET_NOT_FOUND path=index.html", error);
            showRecovery("AIBOSX could not open its bundled app",
                    "The local app files could not be read. Reinstall the latest verified APK and try again.");
        }
    }

    @Override protected void onResume() {
        super.onResume();
        if (webView == null) {
            createWebView();
            showLoading();
            loadAppUrl();
        } else if ((!startupVerified && !loadInProgress) || pageLoadFailed) {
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
        if (requestCode == FILE_PICKER && fileCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            fileCallback.onReceiveValue(result);
            fileCallback = null;
        }
        if (requestCode == FILE_SAVE) {
            byte[] bytes = pendingSaveBytes;
            pendingSaveBytes = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null && bytes != null) {
                try (OutputStream output = getContentResolver().openOutputStream(data.getData())) {
                    if (output == null) throw new IOException("Could not open selected destination");
                    output.write(bytes);
                    output.flush();
                    Toast.makeText(this, "File saved successfully.", Toast.LENGTH_LONG).show();
                    Log.i(TAG, "FILE_SAVED bytes=" + bytes.length);
                } catch (Exception error) {
                    Log.e(TAG, "FILE_SAVE_WRITE_FAILED", error);
                    Toast.makeText(this, "File could not be saved. Please try again.", Toast.LENGTH_LONG).show();
                }
            } else {
                Toast.makeText(this, "Save cancelled. Your business data is unchanged.", Toast.LENGTH_SHORT).show();
            }
            pendingSaveBytes = null;
        }
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        if (receiptPrintWebView != null) {
            receiptPrintWebView.stopLoading();
            receiptPrintWebView.destroy();
            receiptPrintWebView = null;
        }
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
