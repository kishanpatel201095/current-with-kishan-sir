package com.teachingkishan.current;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;
import com.google.android.play.core.review.testing.FakeReviewManager;

/**
 * Google Play's own review card, inside the app. The website calls TKApp.review() at a natural pause (a test or the day's reading is finished).
 * Google decides whether the card appears (never again for someone who has already reviewed) and does not tell the app.
 */
final class Review {
    private final Activity activity;

    Review(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public void review() {
        activity.runOnUiThread(() -> {
            if (activity.isFinishing()) return;
            boolean test = (activity.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
            try {
                ReviewManager manager = test ? new FakeReviewManager(activity) : ReviewManagerFactory.create(activity);
                manager.requestReviewFlow().addOnCompleteListener(request -> {
                    if (!request.isSuccessful() || activity.isFinishing()) return;
                    manager.launchReviewFlow(activity, request.getResult()).addOnCompleteListener(done -> {
                        if (test) Toast.makeText(activity, "TEST: અહીં Play Store નું review card આવશે", Toast.LENGTH_LONG).show();
                    });
                });
            } catch (Throwable ignored) {
                // no Play Store on this phone: the app works without it
            }
        });
    }
}
