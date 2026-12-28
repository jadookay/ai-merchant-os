-keepclassmembers class * extends android.webkit.WebChromeClient {
    public boolean onShowFileChooser(...);
}
-keepclassmembers class * extends android.webkit.WebViewClient {
    public boolean shouldOverrideUrlLoading(...);
}

# JavaScript bridge methods are invoked reflectively by WebView. Keep their
# names and implementations in minified release migration builds.
-keep class rw.jadookay.aibos.MainActivity$AIBOSXNativeBridge { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
