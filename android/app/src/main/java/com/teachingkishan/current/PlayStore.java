package com.teachingkishan.current;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.UpdateAvailability;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;
import com.google.android.play.core.review.testing.FakeReviewManager;

/**
 * Two things from the Play Store, inside the app. The website calls them through window.TKApp:
 *   TKApp.review()      → Google's own review card. Google decides whether it appears and does not tell the app.
 *   TKApp.checkUpdate() → window.tkUpdate(versionCode) is called when the Play Store has a newer version for this phone; the website then asks.
 *   TKApp.update()      → updates inside the app (Google's screen), or opens the app's Play Store page when that is not possible.
 */
final class PlayStore {
    private final Activity activity;
    private final WebView web;
    private final boolean test;   // test APKs do not come from the Play Store: both are only acted out

    PlayStore(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        test = (activity.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    private void run(Runnable job) {
        activity.runOnUiThread(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) return;
            try {
                job.run();
            } catch (Throwable ignored) {
                // no Play Store on this phone: the app works without it
            }
        });
    }

    private void say(String text) {
        Toast.makeText(activity, text, Toast.LENGTH_LONG).show();
    }

    @JavascriptInterface
    public void review() {
        run(() -> {
            ReviewManager manager = test ? new FakeReviewManager(activity) : ReviewManagerFactory.create(activity);
            manager.requestReviewFlow().addOnCompleteListener(request -> {
                if (!request.isSuccessful()) return;
                run(() -> manager.launchReviewFlow(activity, request.getResult()).addOnCompleteListener(done -> {
                    if (test) say("TEST: અહીં Play Store નું review card આવશે");
                }));
            });
        });
    }

    @JavascriptInterface
    public void checkUpdate() {
        run(() -> {
            if (test) {
                tell(MainActivity.APP_VERSION + 1);
                return;
            }
            AppUpdateManagerFactory.create(activity).getAppUpdateInfo().addOnSuccessListener(info -> {
                if (info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE) tell(info.availableVersionCode());
                else if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) update(); // left half way: go on
            });
        });
    }

    private void tell(int version) {
        run(() -> web.evaluateJavascript("window.tkUpdate&&tkUpdate(" + version + ")", null));
    }

    @JavascriptInterface
    public void update() {
        run(() -> {
            if (test) {
                say("TEST: અહીં Play Store થી એપ અપડેટ થશે");
                return;
            }
            AppUpdateManager manager = AppUpdateManagerFactory.create(activity);
            manager.getAppUpdateInfo().addOnCompleteListener(task -> run(() -> {
                boolean inside = false;
                if (task.isSuccessful() && task.getResult().isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
                    manager.startUpdateFlow(task.getResult(), activity, AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build())
                            .addOnFailureListener(e -> run(this::openStore));
                    inside = true;
                }
                if (!inside) openStore();
            }));
        });
    }

    private void openStore() {
        activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=com.teachingkishan.current"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
}
