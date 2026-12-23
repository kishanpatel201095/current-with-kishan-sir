#!/usr/bin/env python3
"""Build a current-affairs PDF for the "Current With Kishan Sir" app.

Usage:  python3 make_pdf.py OUT.pdf "Title on the cover" ca/2026-12-22.json [more ca files...]
One input file makes a daily PDF; many files (a whole month) make a monthly PDF.
Needs google-chrome (or chromium) and npm (to fetch the Hind Vadodara font once).
"""
import re, sys, json, html, os, subprocess, shutil, tempfile

APP = "Current With Kishan Sir"
FD = "/tmp/tkfonts"
MONTHS = ["જાન્યુઆરી", "ફેબ્રુઆરી", "માર્ચ", "એપ્રિલ", "મે", "જૂન", "જુલાઈ", "ઓગસ્ટ", "સપ્ટેમ્બર", "ઓક્ટોબર", "નવેમ્બર", "ડિસેમ્બર"]
SCOPES = [("gujarat", "ગુજરાત"), ("india", "ભારત"), ("world", "વિશ્વ")]
COLORS = {"gujarat": "#15803d", "india": "#d96a00", "world": "#2236c9"}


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


def one_liners(it):
    """The question-and-answer lines ("qa") as list items."""
    return "".join(f"<li>{e(q[0])} <b>→ {e(q[1])}</b></li>" for q in it.get("qa") or [] if isinstance(q, list) and len(q) > 1)


def day_html(data, with_date):
    out, n = [], 0
    if with_date:
        out.append(f'<h2 class="day">{e(gdate(data["date"]))}</h2>')
    for key, name in SCOPES:
        items = [i for i in data.get("items", []) if i.get("scope") == key]
        if not items:
            continue
        out.append(f'<h3 class="sc" style="background:{COLORS[key]}">{name}</h3>')
        for it in items:
            n += 1
            pts = "".join(f"<li>{marked(p, it)}</li>" for p in it.get("points", []))
            gk = "".join(f"<li>{marked(p, it)}</li>" for p in it.get("gk", []))
            qa = one_liners(it)
            out.append(
                f'<div class="it"><div class="hd"><span class="no" style="background:{COLORS[key]}">{n}</span>'
                f'<span class="cat">{e(it.get("cat"))}</span>{"<span class=imp>★ અતિ મહત્વનું</span>" if it.get("top") else ""}</div>'
                f'<h4>{e(it.get("title"))}</h4><p>{marked(it.get("news"), it)}</p>'
                + (f'<div class="lb">મહત્વની માહિતી</div><ul>{pts}</ul>' if pts else "")
                + (f'<div class="gk"><div class="lb">સંબંધિત GK</div><ul>{gk}</ul></div>' if gk else "")
                + (f'<div class="ol"><div class="lb">One Liner</div><ol>{qa}</ol></div>' if qa else "")
                + "</div>")
    return "".join(out), n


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
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    out, title, files = sys.argv[1], sys.argv[2], sorted(sys.argv[3:])
    days = [json.load(open(f, encoding="utf8")) for f in files]
    body, total = "", 0
    for d in days:
        h, n = day_html(d, len(days) > 1)
        body += h
        total += n
    css = font_css() + """
@page{size:A4;margin:14mm 13mm}
*{box-sizing:border-box}
body{font-family:HV,'Noto Sans Gujarati',sans-serif;font-size:11.5pt;line-height:1.5;color:#101a44;margin:0}
.cover{background:linear-gradient(135deg,#101c80,#3b5bff);color:#fff;border-radius:14px;padding:16px 20px;margin-bottom:12px;display:flex;align-items:center;gap:14px}
.cover .lg{width:58px;height:58px;border-radius:50%;border:2px solid #ffc533;background:#fff}
.cover .app{font-size:11pt;font-weight:600;opacity:.9}.cover h1{font-size:21pt;line-height:1.15;margin:2px 0}.cover .sub{font-size:10.5pt;opacity:.9}
h2.day{font-size:15pt;margin:16px 0 6px;padding-bottom:4px;border-bottom:2px solid #101c80;break-after:avoid}
h3.sc{color:#fff;display:block;width:max-content;border-radius:99px;padding:1px 14px;font-size:11pt;margin:10px 0 6px;break-after:avoid}
.it{border:1px solid #dce2f6;border-radius:10px;padding:9px 12px;margin-bottom:8px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.hd,h4,.lb{break-after:avoid;break-inside:avoid}p,li,.gk,.ol{break-inside:avoid}h4+p{break-before:avoid}
.hd{display:flex;align-items:center;gap:8px}
.no{color:#fff;border-radius:50%;width:20px;height:20px;display:inline-flex;align-items:center;justify-content:center;font-size:9.5pt;font-weight:700}
.cat{font-size:9.5pt;font-weight:600;color:#5b6489}
h4{font-size:13pt;line-height:1.3;margin:3px 0 3px}
p{margin:0}
.lb{font-size:10pt;font-weight:700;color:#2236c9;margin-top:6px}
ul{margin:2px 0 0;padding-left:18px}li{margin-top:1px}
.gk{background:#fff6e0;border:1px dashed #f0bd5e;border-radius:8px;padding:5px 10px;margin-top:7px}.gk .lb{color:#b85c00;margin-top:0}
.hl{color:#b3141f;font-weight:600}.imp{font-size:9.5pt;font-weight:700;color:#3a1a00;background:#ffc533;border-radius:99px;padding:1px 10px 0}
.ol{background:#effaf3;border:1px solid #9ed8b3;border-radius:8px;padding:5px 10px;margin-top:7px}.ol .lb{color:#15803d;margin-top:0}.ol ol{margin:2px 0 0;padding-left:20px}.ol b{color:#15803d}
.foot{margin-top:10px;font-size:9.5pt;color:#5b6489;text-align:center}
"""
    lp = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "logo-192.png")
    logo = f'<img class="lg" src="file://{os.path.abspath(lp)}">' if os.path.exists(lp) else ""
    doc = (f'<!DOCTYPE html><html lang="gu"><head><meta charset="utf-8"><title>{e(title)}</title><style>{css}</style></head><body>'
           f'<div class="cover">{logo}<div><div class="app">{APP}</div><h1>{e(title)}</h1><div class="sub">{total} મહત્વના સમાચાર · મુખ્ય ન્યૂઝ, મહત્વની માહિતી, GK{" અને One Liner" if any(i.get("qa") for d in days for i in d.get("items", [])) else ""}</div></div></div>'
           f'{body}<div class="foot">{APP} · સ્પર્ધાત્મક પરીક્ષાની તૈયારી માટે</div></body></html>')
    tmp = tempfile.mkdtemp()
    hp = os.path.join(tmp, "doc.html")
    open(hp, "w", encoding="utf8").write(doc)
    chrome = next((c for c in ("google-chrome", "chromium", "chromium-browser") if shutil.which(c)), None)
    if not chrome:
        sys.exit("No Chrome/Chromium found: cannot build the PDF.")
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    subprocess.run([chrome, "--headless=new", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                    f"--print-to-pdf={os.path.abspath(out)}", "file://" + hp], capture_output=True, timeout=180)
    if not os.path.exists(out) or os.path.getsize(out) < 2000:
        sys.exit("PDF was not created.")
    fit(out)
    print(f"OK {out} {os.path.getsize(out)} bytes, {total} items")


if __name__ == "__main__":
    main()
