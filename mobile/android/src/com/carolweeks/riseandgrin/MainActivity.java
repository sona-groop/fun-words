/*
 * Rise and Grin for Android. Shows the app (assets/www) in a WebView and connects it to Android: the phone's own
 * voice, TalkBack, the Back button, and a notification when the phone has been turned on (only if you want it).
 * The app needs no internet. Copyright (C) 2026 Carol and Josh (jhdrummer3). GNU AGPL v3 or later.
 */
package com.carolweeks.riseandgrin;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.accessibility.AccessibilityManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class MainActivity extends Activity implements TextToSpeech.OnInitListener {
    // The app is served from this made-up https address so it can save settings (localStorage) like a normal web page.
    private static final String HOST = "appassets.riseandgrin.local";
    private static final String START = "https://" + HOST + "/www/index.html";
    private static final int ASK = 5;

    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    // Lines that came before the phone's voice was ready.
    private final List<Runnable> early = new ArrayList<>();

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(Math.round(getResources().getConfiguration().fontScale * 100));
        web.setWebViewClient(new AssetClient());
        web.addJavascriptInterface(new Bridge(), "AppNative");
        setContentView(web);
        tts = new TextToSpeech(this, this);
        web.loadUrl(START);
    }

    @Override
    public void onInit(int status) {
        if (status != TextToSpeech.SUCCESS) return;
        synchronized (early) {
            tts.setLanguage(Locale.US);
            ttsReady = true;
            for (Runnable r : early) r.run();
            early.clear();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.appPause && appPause()", null);
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.appBack ? appBack() : false", value -> { if (!"true".equals(value)) finish(); });
    }

    private void keep(boolean on) {
        getSharedPreferences(BootReceiver.PREFS, MODE_PRIVATE).edit().putBoolean(BootReceiver.ON, on).apply();
        web.evaluateJavascript("window.appStarted && appStarted(" + on + ")", null);
    }

    private boolean mayNotify() { return ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled(); }

    @Override
    public void onRequestPermissionsResult(int code, String[] what, int[] answer) {
        if (code == ASK) keep(answer.length > 0 && answer[0] == PackageManager.PERMISSION_GRANTED);
    }

    /** Serves the app's own files from the APK. The page itself loads nothing from the internet. */
    private class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            if (!HOST.equals(req.getUrl().getHost())) return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", null, null);
            String path = req.getUrl().getPath();
            if (path == null || path.contains("..")) return null;
            try {
                return new WebResourceResponse(mime(path), "utf-8", getAssets().open(path.substring(1)));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null);
            }
        }
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) { return !HOST.equals(req.getUrl().getHost()); }
        private String mime(String p) {
            if (p.endsWith(".html")) return "text/html";
            if (p.endsWith(".js")) return "application/javascript";
            if (p.endsWith(".css")) return "text/css";
            if (p.endsWith(".png")) return "image/png";
            return "application/octet-stream";
        }
    }

    /** Functions the app can call as window.AppNative.*. */
    private class Bridge {
        /** Says a line after the ones before it, and then waits for gap milliseconds. */
        @JavascriptInterface
        public void speak(final String text, final float rate, final int gap) {
            Runnable r = () -> {
                tts.setSpeechRate(Math.max(0.5f, Math.min(2.5f, rate)));
                tts.speak(text, TextToSpeech.QUEUE_ADD, null, "app");
                if (gap > 0) tts.playSilentUtterance(gap, TextToSpeech.QUEUE_ADD, "gap");
            };
            synchronized (early) { if (ttsReady) r.run(); else early.add(r); }
        }

        @JavascriptInterface
        public void stop() { synchronized (early) { early.clear(); if (ttsReady) tts.stop(); } }

        @JavascriptInterface
        public boolean speaking() { return ttsReady && tts.isSpeaking(); }

        @JavascriptInterface
        public boolean starts() { return getSharedPreferences(BootReceiver.PREFS, MODE_PRIVATE).getBoolean(BootReceiver.ON, false) && mayNotify(); }

        /** Switches the notification on or off. Newer phones ask you first. The answer goes to appStarted(). */
        @JavascriptInterface
        public void startSet(final boolean on) {
            runOnUiThread(() -> {
                if (on && !mayNotify() && Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, ASK);
                else keep(on && mayNotify());
            });
        }

        @JavascriptInterface
        public boolean isScreenReaderOn() {
            AccessibilityManager am = (AccessibilityManager) getSystemService(Context.ACCESSIBILITY_SERVICE);
            return am != null && am.isEnabled() && am.isTouchExplorationEnabled();
        }
    }
}
