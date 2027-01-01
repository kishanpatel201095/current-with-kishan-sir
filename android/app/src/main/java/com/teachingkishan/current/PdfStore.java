package com.teachingkishan.current;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.function.BooleanSupplier;
import java.util.function.IntConsumer;

/**
 * PDFs the student has opened, kept inside the app so they open again without internet.
 * At most 60 MB: the ones not opened for the longest time go first. Not part of the phone's backup.
 */
final class PdfStore {
    private static final long MAX_BYTES = 60L * 1024 * 1024;

    private PdfStore() {
    }

    /** Only PDFs of our own site, in pdf/ or papers/. */
    static boolean ours(Uri u) {
        String p = u == null ? null : u.getPath();
        return p != null && "https".equals(u.getScheme()) && MainActivity.HOST.equals(u.getHost()) && p.matches("/(pdf|papers)/[\\w.-]+\\.[pP][dD][fF]");
    }

    private static File dir(Context c) {
        File d = new File(c.getNoBackupFilesDir(), "pdf");
        d.mkdirs();
        return d;
    }

    /** /pdf/a.pdf → pdf~a.pdf */
    static File file(Context c, Uri u) {
        return new File(dir(c), u.getPath().substring(1).replace('/', '~'));
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("pdf", Context.MODE_PRIVATE);
    }

    /** ["pdf/a.pdf","papers/b.pdf"] for the website */
    static String list(Context c) {
        StringBuilder b = new StringBuilder("[");
        String[] names = dir(c).list((d, n) -> n.endsWith(".pdf") || n.endsWith(".PDF"));
        if (names != null) for (String n : names) b.append(b.length() > 1 ? "," : "").append('"').append(n.replace('~', '/')).append('"');
        return b.append("]").toString();
    }

    /**
     * Fetches the PDF. With a copy on the phone it asks the site only whether the file has changed.
     * @return true when a new file is in place
     */
    static boolean fetch(Context c, Uri u, IntConsumer percent, BooleanSupplier stop) throws IOException {
        File to = file(c, u), part = new File(dir(c), to.getName() + ".part");
        String key = "tag " + to.getName(), tag = prefs(c).getString(key, null);
        HttpURLConnection h = (HttpURLConnection) new URL("https://" + MainActivity.HOST + u.getPath()).openConnection();
        try {
            h.setConnectTimeout(15000);
            h.setReadTimeout(20000);
            h.setRequestProperty("Accept-Encoding", "identity");
            if (to.exists() && tag != null) h.setRequestProperty("If-None-Match", tag);
            int code = h.getResponseCode();
            if (code == 304) return false;
            if (code != 200) throw new IOException("answer " + code);
            long all = h.getContentLengthLong(), got = 0;
            byte[] buf = new byte[32768];
            try (InputStream in = h.getInputStream(); FileOutputStream out = new FileOutputStream(part)) {
                for (int n, last = -1; (n = in.read(buf)) > 0; ) {
                    if (stop.getAsBoolean()) throw new IOException("closed");
                    if (got == 0 && !(n > 4 && buf[0] == '%' && buf[1] == 'P' && buf[2] == 'D' && buf[3] == 'F')) throw new IOException("not a PDF");
                    out.write(buf, 0, n);
                    got += n;
                    int p = all > 0 ? (int) (got * 100 / all) : 0;
                    if (p != last) percent.accept(last = p);
                }
            }
            if (got == 0 || all > 0 && got != all) throw new IOException("incomplete");
            if (!part.renameTo(to)) throw new IOException("no place");
            prefs(c).edit().putString(key, h.getHeaderField("ETag")).apply();
            makeRoom(c, to);
            return true;
        } finally {
            part.delete();
            h.disconnect();
        }
    }

    static void forget(Context c, Uri u) {
        File f = file(c, u);
        f.delete();
        prefs(c).edit().remove("tag " + f.getName()).remove("page " + f.getName()).apply();
    }

    private static void makeRoom(Context c, File keep) {
        File[] all = dir(c).listFiles();
        if (all == null) return;
        long[] when = new long[all.length];
        Integer[] order = new Integer[all.length];
        long sum = 0;
        for (int i = 0; i < all.length; i++) {
            when[i] = all[i].lastModified();
            order[i] = i;
            sum += all[i].length();
        }
        Arrays.sort(order, (a, b) -> Long.compare(when[a], when[b]));
        for (int i : order) {
            if (sum <= MAX_BYTES) return;
            if (all[i].equals(keep)) continue;
            sum -= all[i].length();
            all[i].delete();
            prefs(c).edit().remove("tag " + all[i].getName()).remove("page " + all[i].getName()).apply();
        }
    }
}
