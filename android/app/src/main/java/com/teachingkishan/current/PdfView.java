package com.teachingkishan.current;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.pdf.PdfRenderer;
import android.os.Handler;
import android.os.Looper;
import android.util.SparseArray;
import android.view.GestureDetector;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.View;
import android.widget.OverScroller;

import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The pages of a PDF one below the other: scroll, pinch or double tap to zoom, drag the handle on the right to go far. */
final class PdfView extends View {
    private static final int BACK = 0xFFDDE2EE, KEEP_BYTES = 44 * 1024 * 1024, WIDEST = 1440;
    private static final float MAX_ZOOM = 5f;

    private final ExecutorService worker = Executors.newSingleThreadExecutor(); // PdfRenderer allows one page at a time
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Paint smooth = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG), fill = new Paint(Paint.ANTI_ALIAS_FLAG), text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final OverScroller scroller;
    private final GestureDetector taps;
    private final ScaleGestureDetector pinch;
    private final Set<Integer> asked = new HashSet<>();
    private final float dp;
    private final int gap;
    private final SparseArray<Bitmap> pages = new SparseArray<>();

    private PdfRenderer pdf;      // used on the worker thread only
    private float[] ratio;        // height : width of every page
    private float[] tops;         // where each page starts at zoom 1; the last entry is the end
    private float zoom = 1, x, y;
    private int startPage;
    private volatile int from, to; // the pages on the screen and one on either side: these are never let go
    private volatile int round;   // goes up when everything drawn so far is out of date
    private Bitmap sharp;         // while zoomed: what is on the screen, drawn finely
    private float sharpX, sharpY, sharpZoom;
    private boolean dragging, closed;
    private long handleAt;
    private final Runnable sharpen = this::drawSharp;

    PdfView(Context c) {
        super(c);
        dp = getResources().getDisplayMetrics().density;
        gap = Math.round(8 * dp);
        text.setColor(Color.WHITE);
        text.setTextSize(14 * dp);
        text.setTextAlign(Paint.Align.CENTER);
        scroller = new OverScroller(c);
        taps = new GestureDetector(c, new GestureDetector.SimpleOnGestureListener() {
            @Override
            public boolean onDown(MotionEvent e) {
                scroller.forceFinished(true);
                return true;
            }

            @Override
            public boolean onScroll(MotionEvent a, MotionEvent b, float dx, float dy) {
                moveTo(x + dx, y + dy);
                return true;
            }

            @Override
            public boolean onFling(MotionEvent a, MotionEvent b, float vx, float vy) {
                scroller.fling((int) x, (int) y, (int) -vx, (int) -vy, 0, (int) maxX(), 0, (int) maxY());
                postInvalidateOnAnimation();
                return true;
            }

            @Override
            public boolean onDoubleTap(MotionEvent e) {
                zoomTo(zoom > 1.2f ? 1 : 2.2f, e.getX(), e.getY());
                return true;
            }
        });
        pinch = new ScaleGestureDetector(c, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override
            public boolean onScale(ScaleGestureDetector d) {
                zoomTo(zoom * d.getScaleFactor(), d.getFocusX(), d.getFocusY());
                return true;
            }
        });
    }

    /** The view owns the PDF from here on. */
    void show(PdfRenderer p, float[] ratios, int page) {
        pdf = p;
        ratio = ratios;
        startPage = page;
        if (getWidth() > 0) layOut();
    }

    int page() {
        if (tops == null) return startPage;
        float mid = (y + getHeight() / 2f) / zoom;
        int i = 0;
        while (i < ratio.length - 1 && tops[i + 1] <= mid) i++;
        return i;
    }

    /** The page whose top is on the screen or just above it: where reading goes on next time. */
    private int topPage() {
        float at = (y + gap) / zoom;
        int i = 0;
        while (i < ratio.length - 1 && tops[i + 1] <= at) i++;
        return i;
    }

    int placeToKeep() {
        return tops == null ? startPage : topPage();
    }

    private void layOut() {
        int w = getWidth();
        tops = new float[ratio.length + 1];
        for (int i = 0; i < ratio.length; i++) tops[i + 1] = tops[i] + w * ratio[i] + gap;
        clear();
        zoom = 1;
        handleAt = System.currentTimeMillis();
        int p = Math.max(0, Math.min(ratio.length - 1, startPage));
        x = 0;
        y = 0;
        moveTo(0, tops[p]);
    }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        if (ratio == null || w == 0) return;
        if (w == ow && tops != null) {
            moveTo(x, y);
            return;
        }
        if (tops != null) startPage = topPage();
        layOut();
    }

    /** Lets go of the pictures, e.g. when the app is in the background. They are drawn again when needed. */
    void clear() {
        round++;
        pages.clear();
        asked.clear();
        sharp = null;
    }

    void close() {
        closed = true;
        clear();
        ui.removeCallbacksAndMessages(null);
        PdfRenderer p = pdf;
        pdf = null;
        worker.execute(() -> {
            if (p != null) p.close();
        });
        worker.shutdown();
    }

    private float maxX() {
        return Math.max(0, getWidth() * (zoom - 1));
    }

    private float maxY() {
        return tops == null ? 0 : Math.max(0, (tops[ratio.length] - gap) * zoom - getHeight());
    }

    private void moveTo(float nx, float ny) {
        x = Math.max(0, Math.min(maxX(), nx));
        y = Math.max(0, Math.min(maxY(), ny));
        handleAt = System.currentTimeMillis();
        ui.removeCallbacks(sharpen);
        if (zoom > 1.05f) ui.postDelayed(sharpen, 160);
        invalidate();
    }

    private void zoomTo(float z, float fx, float fy) {
        if (tops == null) return;
        z = Math.max(1, Math.min(MAX_ZOOM, z));
        float k = z / zoom;
        zoom = z;
        moveTo((x + fx) * k - fx, (y + fy) * k - fy);
    }

    @Override
    public void computeScroll() {
        if (scroller.computeScrollOffset()) {
            moveTo(scroller.getCurrX(), scroller.getCurrY());
            postInvalidateOnAnimation();
        }
    }

    private RectF handle() {
        float h = 46 * dp, room = getHeight() - h - 24 * dp, max = maxY(), t = 12 * dp + (max > 0 ? y / max * room : 0);
        return new RectF(getWidth() - 30 * dp, t, getWidth(), t + h);
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (tops == null) return true;
        int a = e.getActionMasked();
        if (a == MotionEvent.ACTION_DOWN && maxY() > getHeight() * 2) {
            RectF h = handle();
            h.inset(-10 * dp, -10 * dp);
            dragging = h.contains(e.getX(), e.getY());
            if (dragging) scroller.forceFinished(true);
        }
        if (dragging) {
            float h = 46 * dp, room = getHeight() - h - 24 * dp;
            if (a == MotionEvent.ACTION_MOVE) moveTo(x, (e.getY() - 12 * dp - h / 2) / room * maxY());
            if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) dragging = false;
            invalidate();
            return true;
        }
        pinch.onTouchEvent(e);
        if (!pinch.isInProgress()) taps.onTouchEvent(e);
        return true;
    }

    @Override
    protected void onDraw(Canvas c) {
        c.drawColor(BACK);
        if (tops == null || closed) return;
        int w = getWidth(), h = getHeight();
        fill.setColor(Color.WHITE);
        int first = -1, last = -1;
        for (int i = 0; i < ratio.length; i++) {
            float t = tops[i] * zoom - y, b = t + w * ratio[i] * zoom;
            if (b < 0) continue;
            if (t > h) break;
            if (first < 0) first = i;
            last = i;
            RectF r = new RectF(-x, t, w * zoom - x, b);
            c.drawRect(r, fill);
            Bitmap m = pages.get(i);
            if (m != null) c.drawBitmap(m, null, r, smooth);
        }
        if (first >= 0) {
            from = Math.max(0, first - 1);
            to = Math.min(ratio.length - 1, last + 1);
            for (int i = first; i <= last; i++) if (pages.get(i) == null) need(i);
            if (pages.get(to) == null) need(to);
            if (pages.get(from) == null) need(from);
        }
        if (sharp != null && sharpZoom == zoom) c.drawBitmap(sharp, sharpX - x, sharpY - y, null);

        // page number, and the handle for long PDFs
        long since = System.currentTimeMillis() - handleAt;
        if (since > 1800 && !dragging) return;
        String s = (page() + 1) + " / " + ratio.length;
        float tw = text.measureText(s) + 26 * dp, th = 32 * dp, cy;
        RectF k = handle();
        fill.setColor(0xCC101C80);
        if (maxY() > h * 2) {
            c.drawRoundRect(new RectF(k.left, k.top, k.right + 12 * dp, k.bottom), 12 * dp, 12 * dp, fill);
            fill.setColor(Color.WHITE);
            for (int i = -1; i < 2; i++) c.drawRoundRect(new RectF(k.left + 9 * dp, k.centerY() + i * 7 * dp - dp, k.right - 7 * dp, k.centerY() + i * 7 * dp + dp), dp, dp, fill);
            fill.setColor(0xCC101C80);
            cy = k.centerY();
        } else cy = 28 * dp;
        float r = w - 40 * dp;
        c.drawRoundRect(new RectF(r - tw, cy - th / 2, r, cy + th / 2), th / 2, th / 2, fill);
        c.drawText(s, r - tw / 2, cy + 5 * dp, text);
        if (!dragging) postInvalidateDelayed(Math.max(50, 1850 - since));
    }

    private boolean near(int i) {
        return i >= from && i <= to;
    }

    /** Lets the farthest pages go when there are too many. A page that is still needed stays, however large: dropping it would make it come back at once, for ever. */
    private void makeRoom() {
        int sum = 0;
        for (int i = 0; i < pages.size(); i++) sum += pages.valueAt(i).getByteCount();
        while (sum > KEEP_BYTES) {
            int far = -1, best = 0;
            for (int i = 0; i < pages.size(); i++) {
                int p = pages.keyAt(i), d = p < from ? from - p : p - to;
                if (d > best) {
                    best = d;
                    far = i;
                }
            }
            if (far < 0) return;
            sum -= pages.valueAt(far).getByteCount();
            pages.removeAt(far);
        }
    }

    private void need(int i) {
        PdfRenderer p = pdf;
        if (p == null || !asked.add(i)) return;
        int w = Math.min(getWidth(), WIDEST), h = Math.max(1, Math.round(w * ratio[i])), now = round;
        worker.execute(() -> {
            Bitmap[] m = new Bitmap[1];
            boolean wanted = now == round && near(i);
            if (wanted) try (PdfRenderer.Page g = p.openPage(i)) {
                Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                b.eraseColor(Color.WHITE);
                g.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                m[0] = b;
            } catch (Throwable ignored) {
                // too little memory or a damaged page: it stays white
            }
            ui.post(() -> {
                if (closed || now != round) return;
                asked.remove(i);
                if (m[0] != null) {
                    pages.put(i, m[0]);
                    makeRoom();
                    invalidate();
                } else if (wanted) asked.add(i); // do not try a damaged page again and again
                else invalidate();               // it had scrolled away: asked for again if it is back
            });
        });
    }

    private void drawSharp() {
        PdfRenderer p = pdf;
        int w = getWidth(), h = getHeight(), now = round;
        float z = zoom, sx = x, sy = y;
        if (p == null || tops == null || z <= 1.05f || w == 0 || h == 0) return;
        float[] t = tops;
        worker.execute(() -> {
            if (now != round || z != zoom || sx != x || sy != y) return;
            try {
                Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                Canvas c = new Canvas(b);
                Paint white = new Paint();
                white.setColor(Color.WHITE);
                for (int i = 0; i < ratio.length; i++) {
                    float top = t[i] * z - sy, end = top + w * ratio[i] * z;
                    if (end < 0) continue;
                    if (top > h) break;
                    Rect clip = new Rect(0, Math.max(0, Math.round(top)), w, Math.min(h, Math.round(end)));
                    if (clip.isEmpty()) continue;
                    c.drawRect(clip, white);
                    try (PdfRenderer.Page g = p.openPage(i)) {
                        Matrix m = new Matrix();
                        m.setScale(w * z / g.getWidth(), w * ratio[i] * z / g.getHeight());
                        m.postTranslate(-sx, top);
                        g.render(b, clip, m, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                    }
                }
                ui.post(() -> {
                    if (closed || now != round || z != zoom) return;
                    sharp = b;
                    sharpX = sx;
                    sharpY = sy;
                    sharpZoom = z;
                    invalidate();
                });
            } catch (Throwable ignored) {
                // too little memory: the page stays a little soft
            }
        });
    }
}
