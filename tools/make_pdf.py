#!/usr/bin/env python3
"""Build a current-affairs PDF for the "Current With Kishan Sir" app.

Usage:  python3 make_pdf.py OUT.pdf "Title of the document" ca/2026-12-22.json
Each item becomes: question and answer (the first pair of its "qa"), explanation, static GK, one-liners (the other pairs). No options.
Needs google-chrome (or chromium), npm (to fetch the Hind Vadodara font once) and pymupdf (fetched when missing).
"""
import re, sys, json, html, os, subprocess, shutil, tempfile

APP = "Current With Kishan Sir"
FD = "/tmp/tkfonts"
MONTHS = ["જાન્યુઆરી", "ફેબ્રુઆરી", "માર્ચ", "એપ્રિલ", "મે", "જૂન", "જુલાઈ", "ઓગસ્ટ", "સપ્ટેમ્બર", "ઓક્ટોબર", "નવેમ્બર", "ડિસેમ્બર"]
SCOPES = [("gujarat", "ગુજરાત"), ("india", "ભારત"), ("world", "વિશ્વ")]


def font_css():
    d = FD + "/node_modules/@fontsource/hind-vadodara/files"
    if not os.path.isdir(d):
        os.makedirs(FD, exist_ok=True)
        subprocess.run(["npm", "i", "@fontsource/hind-vadodara"], cwd=FD, capture_output=True)
    css = ""
    ranges = {"gujarati": "U+0951-0952,U+0964-0965,U+0A80-0AFF,U+200C-200D,U+25CC,U+A830-A839",
              "latin": "U+0000-00FF,U+2013-2014,U+2018-201D,U+2022,U+2026,U+20B9,U+2192"}
    for w in (400, 600, 700):
        for sub, ur in ranges.items():
            f = f"{d}/hind-vadodara-{sub}-{w}-normal.woff2"
            if os.path.exists(f):
                css += f"@font-face{{font-family:HV;font-weight:{w};src:url('file://{f}') format('woff2');unicode-range:{ur}}}\n"
    return css


def gdate(iso):
    y, m, d = (int(x) for x in iso.split("-"))
    return f"{d} {MONTHS[m - 1]} {y}"


def e(x):
    return html.escape(str(x or ""))


def marked(text, it):
    """Escape the text and colour the item's key phrases ("hl"), never ending a mark in the middle of a Gujarati letter."""
    hl = sorted({str(h) for h in it.get("hl") or [] if len(str(h)) > 1}, key=len, reverse=True)
    if not hl:
        return e(text)
    rx = "(" + "|".join(re.escape(e(h)) for h in hl) + ")(?![\u0A81-\u0A83\u0ABC-\u0ACD])"
    return re.sub(rx, r'<span class="hl">\1</span>', e(text))


def covered(sentence, it):
    """True when every key phrase and number of a "news" sentence is already in the points: it is then not printed twice."""
    pts = " ".join(it.get("points") or [])
    keys = [h for h in it.get("hl") or [] if str(h) in sentence] + re.findall(r"\d[\d,.]*\d|\d", sentence)
    if keys and all(str(k) in pts for k in keys):
        return True
    words = lambda t: set(re.findall(r"[^\s.,;:()'\"–-]+", t))
    w = words(sentence)
    return any(len(w & words(p)) >= 0.7 * len(w) for p in it.get("points") or [])


def explain(it):
    news = [x.strip() for x in re.split(r"(?<=[.।?!])\s+(?=[^\d\s])", str(it.get("news") or "")) if x.strip()]
    out = []
    for x in news:                      # a full stop after an initial ("K. M.") is not the end of a sentence
        if out and re.search(r"(^|\s)\S{1,3}\.$", out[-1]):
            out[-1] += " " + x
        else:
            out.append(x)
    return [x for x in out if not covered(x, it)] + list(it.get("points") or [])


# Same look as the pages of the daily video's PDF: question, answer, explanation, static GK, one-liners. No options.
CONTENT_CSS = """
@page{size:595.44pt 842.04pt;margin:88pt 36pt 50pt}
*{box-sizing:border-box}
body{font-family:HV,'Noto Sans Gujarati',sans-serif;font-size:12.3pt;line-height:1.5;color:#18243a;margin:0;-webkit-print-color-adjust:exact}
.day{break-before:page}.day:first-child{break-before:auto}.day::before{content:"";display:block;height:50pt}
.mk{display:block;height:1px;font-size:1px;color:#fff;overflow:hidden;margin-bottom:-1px}
.it{border-bottom:1px solid #dcd3bf;padding:9pt 0 11pt}.it:last-child{border:0}
.q{display:grid;grid-template-columns:auto 1fr;gap:9pt;align-items:start;break-inside:avoid;break-after:avoid}
.q b{background:#18243a;color:#fff;border-radius:99px;padding:2.5pt 10pt 0;font-size:11.5pt;font-weight:700;white-space:nowrap}
.q h4{margin:0;font-size:15.8pt;line-height:1.4;color:#a61922;font-weight:700}
.cat{margin:3pt 0 0;font-size:11pt;color:#5a6478;break-after:avoid;break-inside:avoid}.cat b{color:#b85500}
.a{display:grid;grid-template-columns:15pt 1fr;gap:7pt;align-items:start;border:1.2pt solid #218c42;background:#e9f7ec;border-radius:6pt;padding:6pt 10pt 4pt;margin:6pt 0 0;font-size:13.4pt;line-height:1.4;font-weight:700;color:#187632;break-inside:avoid}
.a svg{width:15pt;height:15pt;margin-top:1.5pt;fill:none;stroke:#187632;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}
.lt{break-after:avoid;break-inside:avoid;padding-top:8pt}.lb{display:inline-block;color:#fff;background:#a61922;border-radius:99px;font-size:11pt;font-weight:700;padding:2pt 10pt 1.2pt}
.lb.g{background:#1e6cd4}.lb.o{background:#187e8a}
.hl{color:#a61922;font-weight:600;background:#ffeedf;border-radius:2pt}
ul{list-style:none;margin:2pt 0 0;padding:0}li{break-inside:avoid;position:relative;padding:2.5pt 0 0 16pt}
li::before{content:"";position:absolute;left:3pt;top:calc(.6em + 2.5pt);width:5pt;height:5pt;background:#e56e1c;transform:rotate(45deg)}
.ol b{color:#187632}
"""
FRAME_CSS = """
@page{size:595.44pt 842.04pt;margin:0}*{box-sizing:border-box}
body{font-family:HV,'Noto Sans Gujarati',sans-serif;margin:0;color:#fff;-webkit-print-color-adjust:exact}
.pg{position:relative;width:595.44pt;height:842pt;overflow:hidden;break-after:page}
.wm{position:absolute;left:140pt;top:262pt;width:315pt;opacity:.06}
.tw{position:absolute;font-size:43pt;font-weight:700;color:#187e8a;opacity:.075;transform:rotate(-32deg);white-space:nowrap}
.top{position:absolute;left:0;right:0;top:0;height:68pt;background:#187e8a;border-bottom:3.6pt solid #e56e1c}
.top img{position:absolute;left:25pt;top:4pt;height:57pt}.top b{position:absolute;left:92pt;top:10pt;font-size:18pt;line-height:1.3;color:#f8ba3e}.top span{position:absolute;left:92pt;top:37pt;font-size:12.2pt;font-weight:600}
.big{height:122pt}.big img{top:5pt;height:108pt}.big i{position:absolute;left:142pt;top:15pt;font-style:normal;font-size:12.2pt;font-weight:700;background:#a61922;border-radius:99px;padding:3.5pt 10pt 1pt}.big b{left:142pt;top:42pt;font-size:25pt}.big span{left:142pt;top:81pt;font-size:14.4pt}
.bot{position:absolute;left:0;right:0;bottom:0;height:36pt;background:#1b2636;font-size:10pt;font-weight:600;line-height:38pt;padding-left:36pt}
"""
TK_LOGO = "file://" + os.path.join(os.path.dirname(os.path.abspath(__file__)), "tk-logo.png")
CHECK = '<svg viewBox="0 0 24 24"><path d="M4 13l5 5L20 6"/></svg>'


def day_body(data, mark="", inline=False):
    """inline (monthly PDF): the days follow each other on the page under a date line, and the subject stands beside the first heading."""
    out, n = [('<section class="run">' if inline else '<section class="day">') + (f'<a class="mk" href="{mark}">.</a>' if mark else "")], 0
    band = f'<h2 class="dd">{gdate(data["date"])}</h2>' if inline else ""
    for key, name in SCOPES:
        for it in [i for i in data.get("items", []) if i.get("scope") == key]:
            n += 1
            li = lambda xs: "".join(f"<li>{marked(x, it)}</li>" for x in xs)
            qa = [q for q in it.get("qa") or [] if isinstance(q, list) and len(q) > 1]
            cat = (f'<p class="cat">વિષય: {e(it.get("cat"))} · {name}{" · <b>★ અતિ મહત્વનું</b>" if it.get("top") else ""}</p>')
            head = f'<div class="q"><b>પ્રશ્ન {n}</b><h4>{e(qa[0][0] if qa else it.get("title"))}</h4></div>' + ("" if inline else cat)
            if qa:
                head += f'<div class="a">{CHECK}<span>જવાબ : {e(qa[0][1])}</span></div>'
            out.append(f'<div class="it">{band if n == 1 else ""}{head}<div class="lt"><span class="lb">સમજૂતી</span>{cat if inline else ""}</div><ul>{li(explain(it))}</ul>'
                       + (f'<div class="lt"><span class="lb g">Static GK</span></div><ul>{li(it["gk"])}</ul>' if it.get("gk") else "")
                       + (f'<div class="lt"><span class="lb o">One-liner</span></div><ul class="ol">{"".join(f"<li>{e(a)} – <b>{e(b)}</b></li>" for a, b, *_ in qa[1:])}</ul>' if qa[1:] else "") + "</div>")
    return "".join(out) + "</section>", n


def watermark():
    wm = "".join(f'<div class="tw" style="left:{x}pt;top:{y}pt">TEACHING KISHAN</div>' for x, y in
                 ((-150, 150), (250, 150), (-40, 390), (360, 390), (-150, 630), (250, 630), (-40, 850), (360, 850)))
    return f'<img class="wm" src="{TK_LOGO}">{wm}'


def frame(iso, first):
    """The page behind the text: header, watermark and footer of one day."""
    return (f'<div class="pg">{watermark()}<div class="top{" big" if first else ""}"><img src="{TK_LOGO}">{"<i>DAILY CURRENT AFFAIRS</i>" if first else ""}'
            f'<b>દૈનિક કરંટ અફેર્સ</b><span>{gdate(iso)} • Teaching Kishan</span></div><div class="bot">TEACHING KISHAN • {APP} App • YouTube પર Subscribe</div></div>')


def page(css, body):
    return f'<!DOCTYPE html><html lang="gu"><head><meta charset="utf-8"><style>{font_css()}{css}</style></head><body>{body}</body></html>'


def mupdf():
    try:
        import pymupdf
    except ImportError:
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "pymupdf"], check=True, timeout=240)
        import pymupdf
    return pymupdf


def chrome_pdf(html_text, out, tmp):
    exe = next((c for c in ("google-chrome", "chromium", "chromium-browser") if shutil.which(c)), None)
    if not exe:
        sys.exit("No Chrome/Chromium found: cannot build the PDF.")
    with open(out + ".html", "w", encoding="utf8") as f:
        f.write(html_text)
    subprocess.run([exe, "--headless=new", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer", f"--user-data-dir={tmp}/chrome",
                    f"--print-to-pdf={out}", "file://" + out + ".html"], capture_output=True, timeout=300)
    if not os.path.exists(out) or os.path.getsize(out) < 1500:
        sys.exit("Chrome did not make the PDF.")
    return mupdf().open(out)


def dress(p, frames, k, n, over=False, up=14.5):
    """Put page k of the frames behind page p (over: in front of it), and the page number n in its footer."""
    m = mupdf()
    p.show_pdf_page(p.rect, frames, k, overlay=over)
    p.insert_text((p.rect.width - 36 - 5.6 * len(str(n)) , p.rect.height - up), str(n), fontsize=10, fontname="hebo", color=(.97, .73, .24))


# The web host (Cloudflare Pages) refuses any file over 25 MiB, and one such file would stop the whole site from updating.
LIMIT = 25 * 1024 * 1024 - 200_000


def fit(out, limit=LIMIT):
    """Shrink a large PDF without changing how it looks; remove it if it is still over the limit."""
    if os.path.getsize(out) > limit * 0.75:
        small = out + ".tmp"
        try:
            try:
                import pymupdf
            except ImportError:
                subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "pymupdf"], capture_output=True, timeout=180)
                import pymupdf
            d = pymupdf.open(out)
            d.save(small, garbage=4, deflate=True, use_objstms=1, compression_effort=100)
            d.close()
            if os.path.getsize(small) < os.path.getsize(out):
                os.replace(small, out)
        except Exception as ex:
            print("Could not shrink the PDF:", ex)
        if os.path.exists(small):
            os.remove(small)
    if os.path.getsize(out) > limit:
        n = os.path.getsize(out)
        os.remove(out)
        sys.exit(f"PDF is {n} bytes, over the 25 MiB limit of the web host, so it was removed. Do not publish it or list it.")


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    out, title = os.path.abspath(sys.argv[1]), sys.argv[2]
    data = json.load(open(sys.argv[3], encoding="utf8"))
    tmp = tempfile.mkdtemp()
    body, total = day_body(data)
    doc = chrome_pdf(page(CONTENT_CSS, body), os.path.join(tmp, "body.pdf"), tmp)
    fr = chrome_pdf(page(FRAME_CSS, frame(data["date"], True) + frame(data["date"], False)), os.path.join(tmp, "frames.pdf"), tmp)
    for p in doc:
        dress(p, fr, 0 if p.number == 0 else 1, p.number + 1)
    doc.set_metadata({"title": title, "author": "Teaching Kishan"})
    os.makedirs(os.path.dirname(out), exist_ok=True)
    doc.save(out, garbage=4, deflate=True, use_objstms=1)
    fit(out)
    print(f"OK {out} {os.path.getsize(out)} bytes, {len(doc)} pages, {total} items")
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
