package com.teachingkishan.current;

import android.content.Context;
import android.net.Uri;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.IOException;

/**
 * Test APK only: page files of this branch (index.html, app.js, notice.json), put into the APK with -PtrialPages or TRIAL_PAGES in
 * gradle.properties, are shown in place of the live ones. Everything else (today's current affairs, PDFs ...) comes from the live site.
 */
final class Trial {
    private static boolean has(Context c) {
        try {
            String[] list = c.getAssets().list("trial");
            return list != null && list.length > 0;
        } catch (IOException e) {
            return false;
        }
    }

    /** The site's offline helper would bring back the live files, so it is not installed in a trial. */
    static void setup(Context c) {
        actOutPush(c);
        if (!has(c)) return;
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not in a trial", null, null);
            }
        });
    }

    /** Emulator tests: extras tryTitle, tryBody, tryLink and tryImage show a notification the way PushService does. */
    private static void actOutPush(Context c) {
        android.content.Intent i = c instanceof android.app.Activity ? ((android.app.Activity) c).getIntent() : null;
        String title = i == null ? null : i.getStringExtra("tryTitle");
        if (title == null) return;
        new Thread(() -> PushService.show(c.getApplicationContext(), title, i.getStringExtra("tryBody"), i.getStringExtra("tryLink"),
                PushService.picture(i.getStringExtra("tryImage")))).start();
    }

    static WebResourceResponse page(Context c, Uri u) {
        if (!MainActivity.HOST.equals(u.getHost()) || u.getPath() == null) return null;
        String name = u.getPath().equals("/") ? "index.html" : u.getPath().substring(1);
        String type = name.equals("index.html") ? "text/html" : name.equals("app.js") ? "text/javascript" : name.equals("notice.json") ? "application/json" : null;
        if (type == null) return null;
        try {
            return new WebResourceResponse(type, "UTF-8", c.getAssets().open("trial/" + name));
        } catch (IOException e) {
            return null;
        }
    }
}
