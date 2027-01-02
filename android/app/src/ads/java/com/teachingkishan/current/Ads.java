package com.teachingkishan.current;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.FrameLayout;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

/**
 * Bottom banner ad, and "watch one ad, then 3 hours without ads". This version is compiled only when the build
 * has AdMob IDs (or -PtestAds); otherwise src/noads/.../Ads.java is used and the app contains no advertising code at all.
 *
 * The question ("watch an ad?") is part of the website, which talks to this class through window.TKAds:
 *   TKAds.prepare() → loads the full-screen ad in the background and reports the state
 *   TKAds.show()    → shows it (only ever after the student pressed "yes")
 * and is told about every change with window.tkAds(state, event):
 *   state = {"on":true,"ready":false,"until":0,"hours":3,"test":false}   until = end of the ad-free time (ms), 0 when ads are on
 *   event = "" | "reward" (ad watched to the end) | "closed" (closed early) | "failed" (no ad to show)
 */
final class Ads {
    private static final long FREE_HOURS = 3;            // the website reads this number, so its text always matches
    private static final long FREE_MS = FREE_HOURS * 60 * 60 * 1000;
    // No ad for the banner: ask again after 2, 4, then every 8 minutes. (Every 90 seconds, as in 1.2 to 1.4, only wasted requests: 9-14% of them got an ad.)
    private static final long BANNER_RETRY_MS = 2L * 60 * 1000, BANNER_RETRY_MAX_MS = 8L * 60 * 1000;
    private static final long FULL_GAP_MS = 5L * 60 * 1000;    // the website decides when (notice.json "ads"); this is only the floor below which it never happens
    private static final long AD_LIFE_MS = 55L * 60 * 1000;   // Google's full-screen ads expire after an hour

    private final Activity activity;
    private final FrameLayout box;
    private final WebView web;
    private final SharedPreferences prefs;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable freeEnded = this::apply;
    private final boolean test;
    private String bannerUnit;
    private String rewardUnit;
    private String fullUnit;
    private final Runnable bannerAgain = this::retryBanner;
    private AdView banner;
    private boolean bannerShown;
    private long bannerWait = BANNER_RETRY_MS;
    private final House house;
    private long bannerAt;                               // when the last request for a banner was made
    private RewardedAd reward;
    private InterstitialAd full;
    private long fullAt, fullShownAt;
    private boolean fullLoading;
    private long rewardAt;
    private boolean loading, showing, earned, dead;
    private boolean front = true;

    /** Lets Google ads placed on the website work inside the app's web view. */
    static void registerWebView(WebView web) {
        try {
            MobileAds.registerWebView(web);
        } catch (Throwable ignored) {
            // the app works without it
        }
    }

    Ads(Activity activity, FrameLayout box, WebView web) {
        this.activity = activity;
        this.box = box;
        this.web = web;
        house = new House(activity);
        prefs = activity.getSharedPreferences("ads", Context.MODE_PRIVATE);
        test = (activity.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        bannerUnit = activity.getString(R.string.banner_unit);
        rewardUnit = activity.getString(R.string.rewarded_unit);
        fullUnit = activity.getString(R.string.full_unit);
        try {
            // Only ads suitable for a general audience.
            MobileAds.setRequestConfiguration(MobileAds.getRequestConfiguration().toBuilder()
                    .setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_PG).build());
            MobileAds.initialize(activity, status -> { });
        } catch (Throwable t) {
            bannerUnit = rewardUnit = fullUnit = "";
        }
        if (!rewardUnit.isEmpty()) web.addJavascriptInterface(new Bridge(), "TKAds");
        apply();
    }

    /* ---------- ad-free time ---------- */

    /** End of the ad-free time, or 0. A phone clock set back does not stretch it beyond the promised hours. */
    private long until() {
        long end = prefs.getLong("freeUntil", 0), now = System.currentTimeMillis();
        return end > now && end - now <= FREE_MS ? end : 0;
    }

    /** Shows or removes the banner to match the ad-free time, and wakes up again when that time ends. */
    private void apply() {
        if (dead) return;
        main.removeCallbacks(freeEnded);
        long end = until();
        if (end > 0) {
            removeBanner();
            main.postDelayed(freeEnded, end - System.currentTimeMillis() + 500);
        } else {
            addBanner();
        }
        tell("");
    }

    /* ---------- bottom banner ---------- */

    /**
     * One small banner in the strip below the page. The strip has its full height from the start, so the app's buttons never move under a
     * finger when an ad comes; until Google has an ad, Kishan Sir's own course is shown there (House).
     */
    private void addBanner() {
        if (banner != null || bannerUnit.isEmpty()) return;
        try {
            AdView ad = new AdView(activity);
            ad.setAdUnitId(bannerUnit);
            int widthDp = (int) (activity.getResources().getDisplayMetrics().widthPixels / activity.getResources().getDisplayMetrics().density);
            AdSize size = AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, widthDp);
            ad.setAdSize(size);
            ad.setVisibility(View.INVISIBLE);
            ad.setAdListener(new AdListener() {
                @Override
                public void onAdLoaded() {
                    if (banner != ad) return;
                    bannerShown = true;
                    bannerWait = BANNER_RETRY_MS;
                    ad.setVisibility(View.VISIBLE);
                    house.view.setVisibility(View.INVISIBLE);
                }

                @Override
                public void onAdFailedToLoad(LoadAdError error) {
                    // A later request without an ad leaves the earlier ad where it is.
                    if (banner != ad || bannerShown) return;
                    main.removeCallbacks(bannerAgain);
                    main.postDelayed(bannerAgain, bannerWait);
                }
            });
            house.view.setVisibility(View.VISIBLE);
            box.addView(house.view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, size.getHeightInPixels(activity)));
            box.setVisibility(View.VISIBLE);
            box.addView(ad, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER_HORIZONTAL));
            banner = ad;
            bannerAt = System.currentTimeMillis();
            ad.loadAd(new AdRequest.Builder().build());
        } catch (Throwable ignored) {
            // the app works without ads
        }
    }

    /** Nothing has been shown yet: ask once more after a while. */
    private void retryBanner() {
        if (dead || banner == null || bannerShown || until() > 0) return;
        bannerAt = System.currentTimeMillis();
        bannerWait = Math.min(bannerWait * 2, BANNER_RETRY_MAX_MS);
        banner.loadAd(new AdRequest.Builder().build());
    }

    private void removeBanner() {
        main.removeCallbacks(bannerAgain);
        bannerShown = false;
        box.setVisibility(View.GONE);
        box.removeAllViews();
        if (banner != null) banner.destroy();
        banner = null;
    }

    /* ---------- one full-screen ad, on request, for 3 hours without ads ---------- */

    private boolean ready() {
        return reward != null && System.currentTimeMillis() - rewardAt < AD_LIFE_MS;
    }

    private void prepare() {
        if (dead || loading || showing || ready() || until() > 0 || rewardUnit.isEmpty()) return;
        loading = true;
        reward = null;
        try {
            RewardedAd.load(activity, rewardUnit, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
                @Override
                public void onAdLoaded(RewardedAd ad) {
                    loading = false;
                    reward = ad;
                    rewardAt = System.currentTimeMillis();
                    tell("");
                }

                @Override
                public void onAdFailedToLoad(LoadAdError error) {
                    loading = false;
                    tell("");
                }
            });
        } catch (Throwable t) {
            loading = false;
        }
    }

    private void show() {
        if (dead || showing || until() > 0) return;
        if (!ready()) {
            tell("failed");
            prepare();
            return;
        }
        RewardedAd ad = reward;
        reward = null;
        showing = true;
        earned = false;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdDismissedFullScreenContent() {
                showing = false;
                if (earned) {
                    apply();
                    tell("reward");
                } else {
                    tell("closed");
                    prepare();
                }
            }

            @Override
            public void onAdFailedToShowFullScreenContent(AdError error) {
                showing = false;
                tell("failed");
                prepare();
            }
        });
        // Saved at once, so the reward is kept even if the app is closed while the ad's last page is open.
        ad.show(activity, item -> {
            earned = true;
            prefs.edit().putLong("freeUntil", System.currentTimeMillis() + FREE_MS).apply();
        });
    }

    /* ---------- full-screen ad in the pause after a test or some games ---------- */

    private boolean fullReady() {
        return full != null && System.currentTimeMillis() - fullAt < AD_LIFE_MS;
    }

    private boolean fullAllowed() {
        long since = System.currentTimeMillis() - fullShownAt;
        return !dead && !showing && !fullUnit.isEmpty() && until() == 0 && (since < 0 || since >= FULL_GAP_MS);
    }

    private void prepareFull() {
        if (fullLoading || fullReady() || !fullAllowed()) return;
        fullLoading = true;
        full = null;
        try {
            InterstitialAd.load(activity, fullUnit, new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(InterstitialAd ad) {
                    fullLoading = false;
                    full = ad;
                    fullAt = System.currentTimeMillis();
                    tell("");
                }

                @Override
                public void onAdFailedToLoad(LoadAdError error) {
                    fullLoading = false;
                    tell("");
                }
            });
        } catch (Throwable t) {
            fullLoading = false;
        }
    }

    /** Only when an ad is ready and the app is in front: an ad that comes late would surprise the student. */
    private void showFull() {
        if (!fullReady() || !fullAllowed() || !front) return;
        InterstitialAd ad = full;
        full = null;
        showing = true;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdShowedFullScreenContent() {
                fullShownAt = System.currentTimeMillis();
                tell("full");
            }

            @Override
            public void onAdDismissedFullScreenContent() {
                showing = false;
                tell("fullclosed");
            }

            @Override
            public void onAdFailedToShowFullScreenContent(AdError error) {
                showing = false;
                tell("");
            }
        });
        ad.show(activity);
    }

    /* ---------- talking to the page ---------- */

    private String state() {
        return "{\"on\":" + !rewardUnit.isEmpty() + ",\"ready\":" + ready() + ",\"full\":" + fullReady() + ",\"until\":" + until() + ",\"hours\":" + FREE_HOURS + ",\"test\":" + test + "}";
    }

    private void tell(String event) {
        if (dead || rewardUnit.isEmpty()) return;
        web.evaluateJavascript("window.tkAds&&tkAds(" + state() + ",\"" + event + "\")", null);
    }

    /** Called on the web view's own thread, so everything is passed on to the main thread. */
    private final class Bridge {
        @JavascriptInterface
        public void prepare() {
            main.post(() -> {
                Ads.this.prepare();
                tell("");
            });
        }

        @JavascriptInterface
        public void show() {
            main.post(Ads.this::show);
        }

        /** notice.json "house": what the strip shows when Google has no ad. */
        @JavascriptInterface
        public void house(String json) {
            main.post(() -> {
                if (!dead) house.set(json);
            });
        }

        @JavascriptInterface
        public void prepareFull() {
            main.post(Ads.this::prepareFull);
        }

        @JavascriptInterface
        public void showFull() {
            main.post(Ads.this::showFull);
        }
    }

    void pause() {
        front = false;
        main.removeCallbacks(bannerAgain);               // no requests while the app is in the background
        if (banner != null) banner.pause();
    }

    void resume() {
        front = true;
        if (banner != null) banner.resume();
        if (banner != null && !bannerShown) {            // still no banner: go on asking, never sooner than the usual wait
            main.removeCallbacks(bannerAgain);
            long waited = System.currentTimeMillis() - bannerAt;
            main.postDelayed(bannerAgain, waited < 0 ? bannerWait : Math.max(0, bannerWait - waited));
        }
        if (!showing) apply(); // the ad-free time may have ended while the app was in the background
    }

    void destroy() {
        dead = true;
        main.removeCallbacksAndMessages(null);
        if (banner != null) banner.destroy();
    }
}
