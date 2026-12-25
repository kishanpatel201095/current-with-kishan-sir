package com.teachingkishan.current;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;

/** Shows a notification, with its picture, that arrives while the app is open. When the app is closed, Android shows it by itself. */
public class PushService extends FirebaseMessagingService {
    @Override
    public void onMessageReceived(RemoteMessage message) {
        Map<String, String> data = message.getData();
        RemoteMessage.Notification n = message.getNotification();
        Uri image = n != null ? n.getImageUrl() : null;
        show(this, n != null ? n.getTitle() : data.get("title"), n != null ? n.getBody() : data.get("body"), data.get("link"),
                picture(image != null ? image.toString() : data.get("image")));
    }

    /** The picture, or null when it cannot be loaded within a few seconds. Never called on the main thread. */
    static Bitmap picture(String url) {
        if (url == null || !url.startsWith("https://")) return null;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(6000);
            c.setReadTimeout(6000);
            if (c.getResponseCode() != 200 || c.getContentLength() > 1_000_000) return null;
            try (InputStream in = c.getInputStream()) {
                return BitmapFactory.decodeStream(in);
            }
        } catch (Exception | OutOfMemoryError e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    static void show(Context context, String title, String body, String link, Bitmap picture) {
        if (title == null || title.isEmpty()) return;
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (link != null) open.putExtra("link", link);
        int id = link != null ? link.hashCode() : 1;
        PendingIntent tap = PendingIntent.getActivity(context, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(context, MainActivity.CHANNEL)
                : new Notification.Builder(context);
        b.setSmallIcon(R.drawable.ic_stat)
                .setColor(0xFF101C80)
                .setContentTitle(title)
                .setContentText(body)
                .setAutoCancel(true)
                .setContentIntent(tap);
        if (picture != null) {
            b.setLargeIcon(picture)
                    .setStyle(new Notification.BigPictureStyle().bigPicture(picture).bigLargeIcon((Bitmap) null).setSummaryText(body));
        } else {
            b.setStyle(new Notification.BigTextStyle().bigText(body));
        }
        ((NotificationManager) context.getSystemService(NOTIFICATION_SERVICE)).notify(id, b.build());
    }
}
