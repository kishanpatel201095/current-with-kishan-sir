package com.teachingkishan.current;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.URLUtil;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

/**
 * The whole app is the website. This screen shows it, opens other sites and apps outside,
 * downloads PDFs, and sets up notifications.
 */
public class MainActivity extends Activity {
    /** Same number as versionCode. It is added to the user agent as CWKS/n so the website can show "update the app". */
    static final int APP_VERSION = 1;
    static final String HOST = "current.teachingkishan.com";
    static final String HOME = "https://" + HOST + "/";
    static final String CHANNEL = "updates";
    static final String[] TOPICS = {"ca", "bharti", "test"};
    private static final int BRAND = 0xFF101C80;

    private WebView web;
    private boolean failed;      // the "no internet" page is showing
    private boolean loadError;   // the page load in progress hit an error
    private ConnectivityManager.NetworkCallback networkCallback;
    private String testHost;     // test builds only
    private AdView banner;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);

        // The page fills the screen; a banner ad, when one loads, sits in its own strip below the page.
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BRAND);
        web = new WebView(this);
        web.setBackgroundColor(BRAND);
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        FrameLayout adBox = new FrameLayout(this);
        adBox.setVisibility(View.GONE);
        adBox.setPadding(0, dp(4), 0, 0);
        root.addView(adBox, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        setContentView(root);

        // From Android 15 the app draws behind the status and navigation bars: keep the page clear of them and of the keyboard.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setSupportMultipleWindows(false);
        s.setUserAgentString(s.getUserAgentString() + " CWKS/" + APP_VERSION);

        // Lets Google ads placed on the website (in future) work inside this app. No ads are shown unless the site carries ad code.
        try {
            CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
            MobileAds.registerWebView(web);
        } catch (Throwable ignored) {
            // the app works without it
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (isOurs(u)) {
                    if (!isPdf(u)) return false;
                    download(u);
                    return true;
                }
                openOutside(u);
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (url != null && url.startsWith(HOME)) loadError = false;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                loadError = true;
                showOffline();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (url == null || !url.startsWith(HOME) || loadError) return;
                if (failed) view.clearHistory(); // drop the "no internet" page so Back does not return to it
                failed = false;
            }
        });
        web.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> download(Uri.parse(url)));

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }

        // When the connection comes back while the "no internet" page is showing, load the app again by itself.
        networkCallback = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network network) {
                runOnUiThread(() -> {
                    if (failed && !isFinishing()) web.loadUrl(startUrl(getIntent()));
                });
            }
        };
        try {
            getSystemService(ConnectivityManager.class).registerDefaultNetworkCallback(networkCallback);
        } catch (RuntimeException ignored) {
            networkCallback = null;
        }

        web.requestFocus();
        setupBanner(adBox);
        if (saved == null || web.restoreState(saved) == null) web.loadUrl(startUrl(getIntent()));
        web.postDelayed(this::setupNotifications, 4000);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (linkOf(intent) != null || intent.hasExtra("testUrl")) web.loadUrl(startUrl(intent));
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    /** One small banner at the bottom. The strip stays hidden until an ad has actually loaded. */
    private void setupBanner(FrameLayout box) {
        String unit = getString(R.string.banner_unit);
        if (unit.isEmpty()) return;
        try {
            MobileAds.initialize(this, status -> { });
            AdView ad = new AdView(this);
            ad.setAdUnitId(unit);
            int widthDp = (int) (getResources().getDisplayMetrics().widthPixels / getResources().getDisplayMetrics().density);
            ad.setAdSize(AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(this, widthDp));
            ad.setAdListener(new AdListener() {
                @Override
                public void onAdLoaded() {
                    box.setVisibility(View.VISIBLE);
                }

                @Override
                public void onAdFailedToLoad(LoadAdError error) {
                    box.setVisibility(View.GONE);
                }
            });
            box.addView(ad, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL));
            ad.loadAd(new AdRequest.Builder().build());
            banner = ad;
        } catch (Throwable ignored) {
            // the app works without ads
        }
    }

    @Override
    protected void onPause() {
        if (banner != null) banner.pause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (banner != null) banner.resume();
    }

    @Override
    protected void onDestroy() {
        if (banner != null) banner.destroy();
        if (networkCallback != null) {
            try {
                getSystemService(ConnectivityManager.class).unregisterNetworkCallback(networkCallback);
            } catch (RuntimeException ignored) {
                // already gone
            }
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        goBack();
    }

    private void goBack() {
        if (!failed && web.canGoBack()) web.goBack();
        else finish();
    }

    /** A notification carries link = "#ca", "#bharti" or "#mcq": the screen to open. */
    private static String linkOf(Intent intent) {
        String link = intent == null ? null : intent.getStringExtra("link");
        return link != null && link.matches("#[a-z]{2,12}") ? link : null;
    }

    private String startUrl(Intent intent) {
        // Test builds only: open another page (used to check the ads connection on Google's test page).
        String test = intent == null ? null : intent.getStringExtra("testUrl");
        if (test != null && test.startsWith("https://") && (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            testHost = Uri.parse(test).getHost();
            return test;
        }
        String link = linkOf(intent);
        return link == null ? HOME : HOME + link;
    }

    private boolean isOurs(Uri u) {
        String host = u.getHost();
        return "https".equals(u.getScheme()) && (HOST.equals(host) || (testHost != null && testHost.equals(host)));
    }

    private static boolean isPdf(Uri u) {
        String p = u.getPath();
        return p != null && p.toLowerCase().endsWith(".pdf");
    }

    /** WhatsApp, YouTube, Play Store, official recruitment sites and everything else open in their own app or the browser. */
    private void openOutside(Uri u) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) {
            Toast.makeText(this, "આ link ખોલી શકાઈ નથી.", Toast.LENGTH_SHORT).show();
        }
    }

    private void download(Uri u) {
        if (Build.VERSION.SDK_INT >= 29 && isOurs(u)) {
            try {
                String name = URLUtil.guessFileName(u.toString(), null, "application/pdf");
                DownloadManager.Request q = new DownloadManager.Request(u);
                q.setMimeType("application/pdf");
                q.setTitle(name);
                q.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                q.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(q);
                Toast.makeText(this, "PDF ડાઉનલોડ થઈ રહી છે. Downloads ફોલ્ડરમાં મળશે.", Toast.LENGTH_LONG).show();
                return;
            } catch (Exception ignored) {
                // fall through to the browser
            }
        }
        openOutside(u);
    }

    private void showOffline() {
        failed = true;
        String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'>"
                + "<body style=\"margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:14px;"
                + "text-align:center;font:18px sans-serif;color:#fff;background:#101c80;padding:24px;box-sizing:border-box\">"
                + "<div style='font-size:23px;font-weight:700'>ઇન્ટરનેટ જોડાણ નથી</div>"
                + "<div>ઇન્ટરનેટ ચાલુ કરીને ફરી પ્રયત્ન કરો.</div>"
                + "<a href='" + HOME + "' style='margin-top:10px;background:#ff8a00;color:#3a1a00;font-weight:700;"
                + "text-decoration:none;padding:14px 28px;border-radius:16px'>ફરી પ્રયત્ન કરો</a></body>";
        web.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
    }

    private void setupNotifications() {
        if (isFinishing()) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "રોજના અપડેટ", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("કરંટ અફેર્સ, નવી ભરતી અને ટેસ્ટની સૂચના");
            getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
        if (FirebaseApp.getApps(this).isEmpty()) return; // built without google-services.json
        for (String topic : TOPICS) FirebaseMessaging.getInstance().subscribeToTopic(topic);
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            SharedPreferences prefs = getSharedPreferences("app", MODE_PRIVATE);
            if (!prefs.getBoolean("askedNotifications", false)) {
                prefs.edit().putBoolean("askedNotifications", true).apply();
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
            }
        }
    }
}
