package com.teachingkishan.current;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;
import android.widget.ImageView;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/**
 * Kishan Sir's own course in the banner strip while Google has no ad. The first picture is part of the app; notice.json "house" can change it
 * without an app update: {"on":true,"img":"https://current.teachingkishan.com/n/x.webp","bg":"#101C80","text":"…","app":"co.jones.wepsz","link":"https://…"}.
 * A tap opens that app, or its Play Store page when it is not on the phone.
 */
final class House {
    private static final String APP = "co.jones.wepsz", TEXT = "બંધારણ એનિમેશન કોર્સ, 2027 Update, ₹299 માં આજીવન. Teaching Kishan એપ ખોલો.";

    final ImageView view;
    private final Activity activity;
    private final SharedPreferences prefs;
    private final File file;
    private JSONObject now = new JSONObject();

    House(Activity activity) {
        this.activity = activity;
        prefs = activity.getSharedPreferences("house", Context.MODE_PRIVATE);
        file = new File(activity.getNoBackupFilesDir(), "house.webp");
        view = new ImageView(activity);
        view.setScaleType(ImageView.ScaleType.FIT_CENTER);
        view.setOnClickListener(v -> open());
        try {
            now = new JSONObject(prefs.getString("json", "{}"));
        } catch (JSONException ignored) {
            // the picture in the app
        }
        Bitmap b = now.has("img") ? BitmapFactory.decodeFile(file.getPath()) : null;
        if (b == null && now.has("img")) now = new JSONObject();
        draw(b);
    }

    private void draw(Bitmap b) {
        boolean on = now.optBoolean("on", true);
        int color = 0xFF101C80;
        try {
            color = Color.parseColor(now.optString("bg", "#101C80"));
        } catch (IllegalArgumentException ignored) {
            // the app's own blue
        }
        if (!on) view.setImageDrawable(null);
        else if (b != null) view.setImageBitmap(b);
        else view.setImageResource(R.drawable.house);
        view.setBackgroundColor(on ? color : 0xFF101C80);
        view.setClickable(on);
        view.setContentDescription(on ? now.optString("text", TEXT) : null);
    }

    /** Called on the main thread with the site's wish; an unchanged one costs nothing. */
    void set(String json) {
        if (json == null || json.length() > 2000 || json.equals(prefs.getString("json", "{}"))) return;
        final JSONObject next;
        try {
            next = new JSONObject(json);
        } catch (JSONException e) {
            return;
        }
        String img = next.optString("img");
        if (img.isEmpty()) {
            next.remove("img");
            use(json, next, null);
            return;
        }
        if (!img.startsWith("https://" + MainActivity.HOST + "/")) return;
        new Thread(() -> {
            Bitmap b = PushService.picture(img);
            if (b == null) return; // tried again at the next opening
            try (FileOutputStream out = new FileOutputStream(file)) {
                b.compress(Bitmap.CompressFormat.PNG, 100, out);
            } catch (IOException e) {
                return;
            }
            activity.runOnUiThread(() -> use(json, next, b));
        }).start();
    }

    private void use(String json, JSONObject next, Bitmap b) {
        now = next;
        prefs.edit().putString("json", json).apply();
        draw(b);
    }

    private void open() {
        String app = now.optString("app", APP);
        Intent i = app.isEmpty() ? null : activity.getPackageManager().getLaunchIntentForPackage(app);
        String link = now.optString("link", "https://play.google.com/store/apps/details?id=" + APP + "&referrer=utm_source%3Dcurrent_app%26utm_medium%3Dstrip");
        try {
            if (i == null && !link.startsWith("https://")) return;
            activity.startActivity((i != null ? i : new Intent(Intent.ACTION_VIEW, Uri.parse(link))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (RuntimeException e) {
            Toast.makeText(activity, "આ link ખોલી શકાઈ નથી.", Toast.LENGTH_SHORT).show();
        }
    }
}
