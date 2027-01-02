package com.teachingkishan.current;

import android.app.Activity;
import android.app.DownloadManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Insets;
import android.graphics.drawable.GradientDrawable;
import android.graphics.pdf.PdfRenderer;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/** Shows a PDF of the site inside the app. Opened once with internet, it opens again without. No ads here: this is reading. */
public class PdfActivity extends Activity {
    private static final int BRAND = 0xFF101C80, ORANGE = 0xFFFF8A00, SAVE = 7;

    /** The PDF being read. Tapping the app's icon brings MainActivity to the front and closes this screen: then MainActivity opens it again. */
    static Intent reading;

    private Uri url;
    private FrameLayout body;
    private TextView save, note;
    private PdfView view;
    private volatile boolean gone;

    static void open(Activity from, Uri u, String title) {
        from.startActivity(new Intent(from, PdfActivity.class).setData(Uri.parse("https://" + MainActivity.HOST + u.getPath())).putExtra("title", title));
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        url = getIntent().getData();
        if (!PdfStore.ours(url)) {
            finish();
            return;
        }
        reading = getIntent();
        String title = getIntent().getStringExtra("title");
        if (title == null || title.trim().isEmpty()) title = url.getLastPathSegment().replaceAll("(?i)\\.pdf$", "").replace('_', ' ').replace('-', ' ');

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BRAND);
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        bar.setPadding(dp(4), dp(6), dp(10), dp(6));
        TextView back = label("←", 24);
        back.setGravity(Gravity.CENTER);
        back.setContentDescription("પાછા જાઓ");
        back.setOnClickListener(v -> finish());
        bar.addView(back, new LinearLayout.LayoutParams(dp(48), dp(48)));
        TextView name = label(title, 16);
        name.setMaxLines(2);
        name.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        np.setMargins(dp(4), 0, dp(10), 0);
        bar.addView(name, np);
        save = button("⬇ ડાઉનલોડ");
        save.setVisibility(View.GONE);
        save.setOnClickListener(v -> save());
        bar.addView(save);
        root.addView(bar);
        body = new FrameLayout(this);
        body.setBackgroundColor(0xFFDDE2EE);
        root.addView(body, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        load();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private TextView label(String s, int size) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(0xFFFFFFFF);
        t.setTypeface(null, android.graphics.Typeface.BOLD);
        return t;
    }

    private TextView button(String s) {
        TextView t = label(s, 14);
        t.setTextColor(0xFF2A1400);
        t.setGravity(Gravity.CENTER);
        t.setMinHeight(dp(44));
        t.setPadding(dp(14), 0, dp(14), 0);
        GradientDrawable g = new GradientDrawable();
        g.setColor(ORANGE);
        g.setCornerRadius(dp(14));
        t.setBackground(g);
        return t;
    }

    private void onUi(Runnable r) {
        runOnUiThread(() -> {
            if (!gone && !isFinishing()) r.run();
        });
    }

    private void load() {
        File f = PdfStore.file(this, url);
        boolean here = f.exists();
        waiting(here ? "ખૂલી રહી છે…" : "PDF આવી રહી છે…");
        new Thread(() -> {
            try {
                if (!here) PdfStore.fetch(this, url, p -> onUi(() -> {
                    if (note != null) note.setText("PDF આવી રહી છે… " + p + "%");
                }), () -> gone);
            } catch (IOException | RuntimeException e) {
                onUi(() -> problem("PDF આવી શકી નથી.\nઇન્ટરનેટ ચાલુ કરીને ફરી પ્રયત્ન કરો."));
                return;
            }
            PdfRenderer pdf;
            float[] ratio;
            try {
                pdf = new PdfRenderer(ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY));
                ratio = new float[pdf.getPageCount()];
                for (int i = 0; i < ratio.length; i++) try (PdfRenderer.Page p = pdf.openPage(i)) {
                    ratio[i] = (float) p.getHeight() / Math.max(1, p.getWidth());
                }
                if (ratio.length == 0) throw new IOException("no pages");
            } catch (IOException | RuntimeException e) {
                PdfStore.forget(this, url);
                onUi(() -> problem("આ PDF ખૂલી શકી નથી."));
                return;
            }
            f.setLastModified(System.currentTimeMillis());
            int page = PdfStore.prefs(this).getInt("page " + f.getName(), 0);
            runOnUiThread(() -> {
                if (gone || isFinishing()) {
                    pdf.close();
                    return;
                }
                view = new PdfView(this);
                view.setContentDescription("PDF");
                body.removeAllViews();
                note = null;
                body.addView(view, new FrameLayout.LayoutParams(-1, -1));
                view.show(pdf, ratio, page);
                save.setVisibility(View.VISIBLE);
            });
            // A corrected PDF on the site replaces the copy on the phone; it shows the next time.
            if (here) try {
                PdfStore.fetch(getApplicationContext(), url, p -> { }, () -> false);
            } catch (IOException | RuntimeException ignored) {
                // no internet: the copy on the phone is fine
            }
        }).start();
    }

    private LinearLayout middle() {
        body.removeAllViews();
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        l.setPadding(dp(28), 0, dp(28), 0);
        note = label("", 17);
        note.setTextColor(BRAND);
        note.setGravity(Gravity.CENTER);
        body.addView(l, new FrameLayout.LayoutParams(-1, -1));
        return l;
    }

    private void waiting(String s) {
        LinearLayout l = middle();
        l.addView(new ProgressBar(this), new LinearLayout.LayoutParams(dp(52), dp(52)));
        note.setText(s);
        note.setPadding(0, dp(16), 0, 0);
        l.addView(note);
    }

    private void problem(String s) {
        LinearLayout l = middle();
        note.setText(s);
        l.addView(note);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2);
        p.topMargin = dp(20);
        TextView again = button("ફરી પ્રયત્ન કરો");
        again.setOnClickListener(v -> load());
        l.addView(again, p);
        note = null;
    }

    /** A copy for the student in the phone's Downloads folder, outside the app. */
    private void save() {
        save.setEnabled(false);
        if (Build.VERSION.SDK_INT < 29) {
            try {
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf")
                        .putExtra(Intent.EXTRA_TITLE, url.getLastPathSegment()), SAVE);
            } catch (RuntimeException e) {
                saved(false);
            }
            return;
        }
        if (!getSystemService(NotificationManager.class).areNotificationsEnabled() && systemDownload()) return;
        new Thread(() -> {
            ContentResolver r = getContentResolver();
            Uri to = null;
            boolean ok = false;
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, url.getLastPathSegment());
                v.put(MediaStore.Downloads.MIME_TYPE, "application/pdf");
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                v.put(MediaStore.Downloads.IS_PENDING, 1);
                to = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                copy(to);
                v.clear();
                v.put(MediaStore.Downloads.IS_PENDING, 0);
                r.update(to, v, null, null);
                ok = true;
            } catch (IOException | RuntimeException e) {
                if (to != null) try {
                    r.delete(to, null, null);
                } catch (RuntimeException ignored) {
                    // nothing more to do
                }
            }
            boolean done = ok;
            if (ok) tellDownloaded(to);
            onUi(() -> saved(done));
        }).start();
    }

    /**
     * For a student who has not allowed the app's notifications: the phone's own downloader fetches the file again and shows
     * its own notification, which needs no permission. Without internet: false, and the copy kept in the app is used.
     */
    private boolean systemDownload() {
        try {
            ConnectivityManager net = getSystemService(ConnectivityManager.class);
            NetworkCapabilities c = net.getNetworkCapabilities(net.getActiveNetwork());
            if (c == null || !c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)) return false;
            String name = url.getLastPathSegment();
            getSystemService(DownloadManager.class).enqueue(new DownloadManager.Request(url).setTitle(name).setMimeType("application/pdf")
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name));
        } catch (RuntimeException e) {
            return false;
        }
        save.setText("ડાઉનલોડ શરૂ ✓");
        Toast.makeText(this, "ડાઉનલોડ શરૂ થયું. ઉપરની notification પર દબાવીને PDF ખોલો.", Toast.LENGTH_LONG).show();
        return true;
    }

    /** "Downloaded" in the phone's notification bar; a tap opens the file in the student's own PDF app. */
    private void tellDownloaded(Uri file) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            NotificationManager m = getSystemService(NotificationManager.class);
            NotificationChannel ch = new NotificationChannel("downloads", "ડાઉનલોડ", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setSound(null, null);
            m.createNotificationChannel(ch);
            Intent view = new Intent(Intent.ACTION_VIEW).setDataAndType(file, "application/pdf")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            int id = file.hashCode();
            m.notify("pdf", id, new Notification.Builder(this, "downloads")
                    .setSmallIcon(android.R.drawable.stat_sys_download_done)
                    .setColor(BRAND)
                    .setContentTitle(url.getLastPathSegment())
                    .setContentText("ડાઉનલોડ પૂરું થયું. ખોલવા માટે દબાવો.")
                    .setAutoCancel(true)
                    .setContentIntent(PendingIntent.getActivity(this, id, view, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
                    .build());
        } catch (RuntimeException ignored) {
            // the file is in Downloads all the same
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != SAVE) return;
        Uri to = result == RESULT_OK && data != null ? data.getData() : null;
        if (to == null) {
            save.setEnabled(true);
            return;
        }
        new Thread(() -> {
            boolean ok = true;
            try {
                copy(to);
            } catch (IOException | RuntimeException e) {
                ok = false;
            }
            boolean done = ok;
            if (ok) tellDownloaded(to);
            onUi(() -> saved(done));
        }).start();
    }

    private void copy(Uri to) throws IOException {
        if (to == null) throw new IOException("no place");
        try (InputStream in = new FileInputStream(PdfStore.file(this, url)); OutputStream out = getContentResolver().openOutputStream(to)) {
            if (out == null) throw new IOException("no place");
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        }
    }

    private void saved(boolean ok) {
        save.setEnabled(!ok);
        if (ok) save.setText("ડાઉનલોડ થઈ ✓");
        Toast.makeText(this, !ok ? "PDF સચવાઈ નથી. ફોનમાં જગ્યા તપાસો." : Build.VERSION.SDK_INT < 29 ? "PDF સચવાઈ ગઈ." : "PDF ફોનમાં ડાઉનલોડ થઈ ગઈ: Files એપ → Downloads ફોલ્ડર", Toast.LENGTH_LONG).show();
    }

    /** Closed by the student */
    @Override
    public void finish() {
        reading = null;
        super.finish();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (view == null) return;
        PdfStore.prefs(this).edit().putInt("page " + PdfStore.file(this, url).getName(), view.placeToKeep()).apply();
        view.clear(); // no pictures in memory while the app is in the background
    }

    @Override
    protected void onStart() {
        super.onStart();
        if (view != null) view.invalidate();
    }

    @Override
    protected void onDestroy() {
        gone = true;
        if (view != null) view.close();
        super.onDestroy();
    }
}
