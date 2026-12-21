package rw.jadookay.aibos;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private static final int FILE_PICKER = 4102;
    private static final int MIC_PERMISSION = 4103;
    private static final String TRUSTED_HOST = "jadookay.github.io";
    // Isolated preview only. Never point this test wrapper at the production host.
    private static final String APP_URL = "https://jadookay.github.io/ai-merchant-os-locale-preview/preview-live/?aibos_locale_review=1";
    private WebView webView;
    // Keep receipt WebViews alive while Android's print service consumes their adapters.
    private final List<WebView> activePrintViews = new ArrayList<>();
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingWebPermission;
    private boolean pageLoadStarted = false;
    private boolean pageLoadFailed = false;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xFF010080);
        getWindow().setNavigationBarColor(0xFF010080);
        createWebView();
        // Always bootstrap the known app entry point on a fresh Activity/process.
        // Restoring a stale WebView snapshot can restore an empty renderer after
        // Android has reclaimed the app in the background.
        loadAppUrl();
    }

    private void createWebView() {
        webView = new WebView(this);
        setContentView(webView);
        // Expose only the native receipt-print action to the trusted hosted app.
        webView.addJavascriptInterface(new AIBOSXNativePrintBridge(), "AIBOSXNativePrint");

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

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equalsIgnoreCase(uri.getScheme()) && TRUSTED_HOST.equalsIgnoreCase(uri.getHost())) {
                    return false;
                }
                // Keep the JavaScript bridge away from untrusted navigation targets.
                if ("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) { }
                }
                return true;
            }

            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                pageLoadStarted = true;
                pageLoadFailed = false;
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (!pageLoadFailed) pageLoadStarted = true;
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    pageLoadFailed = true;
                    pageLoadStarted = false;
                    showLoadFailure(view);
                }
            }

            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, android.webkit.WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 400) {
                    pageLoadFailed = true;
                    pageLoadStarted = false;
                    showLoadFailure(view);
                }
            }

            @Override public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                pageLoadStarted = false;
                pageLoadFailed = true;
                if (webView != null) {
                    webView.stopLoading();
                    webView.destroy();
                    webView = null;
                }
                createWebView();
                loadAppUrl();
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_PICKER);
                    return true;
                } catch (Exception ex) {
                    fileCallback = null;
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

    private void showLoadFailure(WebView view) {
        if (view == null) return;
        String target = APP_URL.replace("&", "&amp;").replace("'", "&#39;");
        String page = "<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'>"
                + "<meta name='theme-color' content='#010080'><title>AIBOSX</title>"
                + "<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;"
                + "background:#f5f6ff;color:#010080;font:16px system-ui;padding:22px;box-sizing:border-box}"
                + "main{max-width:360px;text-align:center;background:white;border:1px solid #d8d8ef;"
                + "border-radius:16px;padding:26px;box-shadow:0 8px 26px #01008018}"
                + "button{margin-top:14px;padding:13px 22px;border:0;border-radius:9px;background:#010080;"
                + "color:#F7EB5B;font-weight:700;font-size:16px}</style></head><body><main>"
                + "<h2>AIBOSX could not connect</h2><p>Your login and business data have not been removed. "
                + "Check your internet connection, then retry.</p>"
                + "<button onclick=\"location.href='" + target + "'\">Retry AIBOSX</button>"
                + "</main></body></html>";
        view.loadDataWithBaseURL(APP_URL, page, "text/html", "UTF-8", null);
    }

    private void loadAppUrl() {
        if (webView == null) return;
        pageLoadStarted = true;
        pageLoadFailed = false;
        webView.loadUrl(APP_URL);
    }

    @Override protected void onResume() {
        super.onResume();
        // Recover if Android/WebView discarded its renderer while the app was closed.
        if (webView == null || webView.getUrl() == null || !pageLoadStarted || pageLoadFailed) {
            if (webView == null) createWebView();
            loadAppUrl();
        }
    }

    private final class AIBOSXNativePrintBridge {
        @JavascriptInterface
        public void printReceipt(String receiptHtml, String paperWidth) {
            if (receiptHtml == null || receiptHtml.trim().isEmpty()) return;
            runOnUiThread(() -> {
                PrintManager manager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (manager == null) return;

                boolean wide = "80mm".equalsIgnoreCase(paperWidth);
                String jobName = "AIBOSX Receipt";
                PrintAttributes.MediaSize media = wide
                        ? new PrintAttributes.MediaSize("AIBOSX_80MM", "80 mm receipt", 3150, 12000)
                        : new PrintAttributes.MediaSize("AIBOSX_58MM", "58 mm receipt", 2283, 12000);
                PrintAttributes attributes = new PrintAttributes.Builder()
                        .setMediaSize(media)
                        .setResolution(new PrintAttributes.Resolution("AIBOSX_203DPI", "203 dpi", 203, 203))
                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                        .build();

                // Print the receipt document itself, not the surrounding POS dashboard.
                WebView receiptView = new WebView(MainActivity.this);
                receiptView.getSettings().setJavaScriptEnabled(false);
                receiptView.getSettings().setDomStorageEnabled(false);
                activePrintViews.add(receiptView);
                receiptView.setWebViewClient(new WebViewClient() {
                    @Override public void onPageFinished(WebView view, String url) {
                        PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(jobName);
                        manager.print(jobName, adapter, attributes);
                    }
                });
                receiptView.loadDataWithBaseURL("https://aibosx.local/", receiptHtml, "text/html", "UTF-8", null);
            });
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
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        for (WebView printView : activePrintViews) {
            try { printView.stopLoading(); printView.destroy(); } catch (Exception ignored) { }
        }
        activePrintViews.clear();
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
