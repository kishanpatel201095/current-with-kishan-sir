package com.teachingkishan.current;

import android.app.Activity;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;

import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;

/**
 * Bottom banner ad. This version is compiled only when the build has AdMob IDs (or -PtestAds);
 * otherwise src/noads/.../Ads.java is used and the app contains no advertising code at all.
 */
final class Ads {
    private AdView banner;

    /** Lets Google ads placed on the website work inside the app's web view. */
    static void registerWebView(WebView web) {
        try {
            MobileAds.registerWebView(web);
        } catch (Throwable ignored) {
            // the app works without it
        }
    }

    /** One small banner in the strip below the page. The strip stays hidden until an ad has actually loaded. */
    Ads(Activity activity, FrameLayout box) {
        String unit = activity.getString(R.string.banner_unit);
        if (unit.isEmpty()) return;
        try {
            // Only ads suitable for a general audience.
            MobileAds.setRequestConfiguration(MobileAds.getRequestConfiguration().toBuilder()
                    .setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_PG).build());
            MobileAds.initialize(activity, status -> { });
            AdView ad = new AdView(activity);
            ad.setAdUnitId(unit);
            int widthDp = (int) (activity.getResources().getDisplayMetrics().widthPixels / activity.getResources().getDisplayMetrics().density);
            ad.setAdSize(AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, widthDp));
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

    void pause() {
        if (banner != null) banner.pause();
    }

    void resume() {
        if (banner != null) banner.resume();
    }

    void destroy() {
        if (banner != null) banner.destroy();
    }
}
