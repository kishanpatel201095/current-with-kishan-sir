#!/usr/bin/env python3
"""Build the monthly PDF of the "Current With Kishan Sir" app from everything the app has for that month.

Usage:  python3 tools/make_month.py YYYY-MM [--root DIR] [--out FILE]

For every day of the month it uses  ca/YYYY-MM-DD.json  when that exists (typeset in the monthly style),
otherwise the pages of  pdf/ca-YYYY-MM-DD.pdf  (scanned MCQ pages, made lighter). The days are joined in date order behind
a cover, with a bookmark for each date, and kept under the 25 MiB limit of the web host.
Without --out it writes pdf/ca-YYYY-MM.pdf and lists it under "monthly" in pdf/index.json.
It stops without writing anything when fewer than 25 days are available. Days it could not find are printed as MISSING.
Needs google-chrome (or chromium) and npm; pymupdf and sharp are fetched when they are not there.
"""
import calendar, glob, json, os, shutil, subprocess, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_pdf import APP, LIMIT, MONTHS, SCOPES, e, font_css, gdate, marked, one_liners

try:
    import pymupdf
except ImportError:
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "pymupdf"], check=True, timeout=240)
    import pymupdf

MARK = "https://day.invalid/"
STEPS = [(1240, 34), (1100, 34), (1100, 28), (1100, 23), (1100, 19), (1100, 16), (1000, 15), (900, 14)]   # width, quality

CSS = """
*{box-sizing:border-box}
body{font-family:HV,'Noto Sans Gujarati',sans-serif;font-size:12pt;line-height:1.5;color:#1b2340;margin:0;-webkit-print-color-adjust:exact}
"""
CONTENT_CSS = """
@page{size:595.44pt 842.04pt;margin:84pt 40pt 48pt}
.day{break-before:page}.day:first-child{break-before:auto}
.mk{display:block;height:1px;font-size:1px;color:#fff;overflow:hidden}
.sc{display:inline-block;color:#fff;border-radius:99px;padding:2px 16px 0;font-size:11.5pt;font-weight:700;margin:4px 0 8px;break-after:avoid}
.it{padding-bottom:10px;margin-bottom:12px;border-bottom:1px solid #ddd6bd}
.hd{padding-top:7px;break-inside:avoid;break-after:avoid;display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:start}
.no{background:#1b2340;color:#fff;border-radius:99px;padding:2px 13px 0;font-size:11pt;font-weight:700;margin-top:2px}
h4{font-size:14.5pt;line-height:1.35;margin:0;color:#a81c26}
.cat{font-size:10.5pt;color:#5b6489;font-weight:600}
p{margin:4px 0 0;break-inside:avoid;break-before:avoid}
.lt{break-after:avoid;break-inside:avoid}.lb{display:inline-block;color:#fff;background:#a81c26;border-radius:99px;font-size:10.5pt;font-weight:700;padding:1px 13px 0;margin-top:8px}
.lb.g{background:#2563c9}.lb.o{background:#1a7f88}.ol b{color:#15803d}.hl{color:#a81c26;font-weight:600;background:#fff0e6}
ul{list-style:none;margin:4px 0 0;padding:0}li{break-inside:avoid;position:relative;padding:3px 0 0 20px}
li::before{content:"";position:absolute;left:4px;top:calc(.55em + 3px);width:6px;height:6px;background:#e0701c;transform:rotate(45deg)}
"""
FRAME_CSS = """
@page{size:595.44pt 842.04pt;margin:0}
.pg{position:relative;width:595.44pt;height:842pt;overflow:hidden;break-after:page}
.top{position:absolute;left:0;right:0;top:0;height:69pt;background:#1a7f88;border-bottom:3.5pt solid #e0701c}
.top img{position:absolute;left:28pt;top:8pt;width:50pt;height:50pt;border-radius:50%;border:2pt solid #ffc044;background:#fff}
.top b{position:absolute;left:92pt;top:10pt;font-size:19pt;line-height:1.3;color:#ffc044}.top span{position:absolute;left:92pt;top:37pt;font-size:12pt;color:#fff}
.bot{position:absolute;left:0;right:0;bottom:0;height:34pt;background:#1b2340;color:#fff;font-size:9.5pt;font-weight:600;line-height:36pt;padding-left:36pt}
.cov{background:repeating-linear-gradient(120deg,#0000 0 30pt,#ffffff14 30pt 35pt),linear-gradient(180deg,#1a7f88,#0d5560);color:#fff;text-align:center;border:solid #e0701c;border-width:12pt 0}
.cov img{width:190pt;height:190pt;margin-top:50pt;border-radius:22pt;border:5pt solid #ffc044;background:#fff;box-shadow:0 10pt 24pt #0005}
.cov .a{display:inline-block;background:#a81c26;border-radius:99px;font-size:16pt;font-weight:700;padding:5pt 22pt 2pt;margin-top:34pt}
.cov h1{font-size:58pt;line-height:1.2;color:#ffc044;margin:22pt 0 0;font-weight:700}.cov h2{font-size:36pt;line-height:1.3;margin:0;font-weight:700}
.cov .b{display:inline-block;background:#ffc044;color:#1b2340;border-radius:7pt;font-size:17pt;font-weight:700;padding:6pt 22pt 3pt;margin-top:12pt}
.cov .c{font-size:17pt;line-height:1.7;margin-top:22pt;font-weight:600}
.cov .d{background:#fff;color:#1b2340;border-radius:9pt;margin:22pt 52pt 0;font-size:16pt;font-weight:700;padding:9pt 0 6pt}
.cov .f{position:absolute;left:0;right:0;bottom:22pt;font-size:13pt;font-weight:600}
"""


def chrome_pdf(html_text, out, tmp):
    exe = next((c for c in ("google-chrome", "chromium", "chromium-browser") if shutil.which(c)), None)
    if not exe:
        sys.exit("No Chrome/Chromium found: cannot build the PDF.")
    src = out + ".html"
    with open(src, "w", encoding="utf8") as f:
        f.write(html_text)
    subprocess.run([exe, "--headless=new", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer", f"--user-data-dir={tmp}/chrome",
                    f"--print-to-pdf={out}", "file://" + src], capture_output=True, timeout=300)
    if not os.path.exists(out) or os.path.getsize(out) < 1500:
        sys.exit("Chrome did not make the PDF.")
    return pymupdf.open(out)


def page(css, body):
    return f'<!DOCTYPE html><html lang="gu"><head><meta charset="utf-8"><style>{font_css()}{CSS}{css}</style></head><body>{body}</body></html>'


def day_body(day, data):
    out, n = [f'<section class="day"><a class="mk" href="{MARK}{day}">.</a>'], 0
    color = {"gujarat": "#15803d", "india": "#c25e00", "world": "#1d4ed8"}
    for key, name in SCOPES:
        items = [i for i in data.get("items", []) if i.get("scope") == key]
        for k, it in enumerate(items):
            n += 1
            li = lambda xs: "".join(f"<li>{marked(x, it)}</li>" for x in xs)
            qa = one_liners(it)
            out.append('<div class="it">' + (f'<div class="sc" style="background:{color[key]}">{name}</div>' if k == 0 else "")
                       + f'<div class="hd"><span class="no">{n}</span><div><h4>{e(it.get("title"))}</h4><div class="cat">{e(it.get("cat"))}{" · ★ અતિ મહત્વનું" if it.get("top") else ""}</div></div></div>'
                       f'<p>{marked(it.get("news"), it)}</p>'
                       + (f'<div class="lt"><span class="lb">મહત્વની માહિતી</span></div><ul>{li(it["points"])}</ul>' if it.get("points") else "")
                       + (f'<div class="lt"><span class="lb g">સંબંધિત GK</span></div><ul>{li(it["gk"])}</ul>' if it.get("gk") else "")
                       + (f'<div class="lt"><span class="lb o">One Liner</span></div><ul class="ol">{qa}</ul>' if qa else "") + "</div>")
    return "".join(out) + "</section>"


def lighten(files, budget, tmp):
    """Re-encode the scanned pages at the best quality that fits in the budget (bytes)."""
    js = os.path.join(tmp, "sharp")
    os.makedirs(js, exist_ok=True)
    subprocess.run(["npm", "i", "--no-audit", "--no-fund", "sharp"], cwd=js, capture_output=True, timeout=300)
    with open(os.path.join(js, "r.js"), "w") as f:
        f.write("const s=require('sharp'),fs=require('fs'),[,,w,q,l]=process.argv,F=JSON.parse(fs.readFileSync(l));let i=0;"
                "Promise.all([0,1].map(async()=>{while(i<F.length){const f=F[i++];await s(f).resize(+w,null,{kernel:'lanczos3',withoutEnlargement:true})"
                ".jpeg({quality:+q,mozjpeg:true}).toFile(f+'.out')}})).catch(e=>{console.error(e);process.exit(1)})")

    def run(some, w, q):
        lst = os.path.join(js, "l.json")
        json.dump(some, open(lst, "w"))
        subprocess.run(["node", "r.js", str(w), str(q), lst], cwd=js, check=True, timeout=900)
        return sum(os.path.getsize(f + ".out") for f in some)

    sample = files[3::13] or files
    for w, q in STEPS:
        if run(sample, w, q) / len(sample) * len(files) > budget:
            continue
        if run(files, w, q) <= budget:
            print(f"scanned pages: {len(files)} at {w}px quality {q}")
            return
    sys.exit("The scanned pages do not fit under the size limit.")


def main():
    args = sys.argv[1:]
    opt = {}
    while "--root" in args or "--out" in args:
        k = "--root" if "--root" in args else "--out"
        i = args.index(k)
        opt[k] = args[i + 1]
        del args[i:i + 2]
    if len(args) != 1:
        sys.exit(__doc__)
    month = args[0]
    root = os.path.abspath(opt.get("--root", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")))
    out = os.path.abspath(opt.get("--out", os.path.join(root, "pdf", f"ca-{month}.pdf")))
    y, m = (int(x) for x in month.split("-"))
    last = calendar.monthrange(y, m)[1]
    name = MONTHS[m - 1]
    tmp = tempfile.mkdtemp()

    text, scans, missing = {}, {}, []
    for d in range(1, last + 1):
        iso = f"{month}-{d:02d}"
        js, pdf = os.path.join(root, "ca", iso + ".json"), os.path.join(root, "pdf", f"ca-{iso}.pdf")
        if os.path.exists(js):
            text[iso] = json.load(open(js, encoding="utf8"))
        elif os.path.exists(pdf):
            scans[iso] = pdf
        else:
            missing.append(iso)
    if missing:
        print("MISSING", " ".join(missing))
    if len(text) + len(scans) < 25:
        sys.exit(f"Only {len(text) + len(scans)} days are available: no monthly PDF was made.")
    have = sorted([*text, *scans])
    span = f"{int(have[0][-2:])} થી {int(have[-1][-2:])} {name}"

    logo = "file://" + os.path.join(root, "logo-512.png")
    extra = ["સમજૂતી", "Static GK"] + (["One Liner"] if scans or any(i.get("qa") for d in text.values() for i in d.get("items", [])) else [])
    frames = (f'<div class="pg cov"><img src="{logo}"><br><div class="a">MONTHLY CURRENT AFFAIRS</div><h1>{name} {y}</h1><h2>માસિક કરંટ અફેર્સ</h2>'
              f'<div class="b">E-BOOK</div><div class="c">{span}<br>{" • ".join(extra)}</div>'
              f'<div class="d">GPSC • GSSSB • પોલીસ • તલાટી • બિનસચિવાલય</div><div class="f">{APP} • Teaching Kishan</div></div>')
    days = sorted(text)
    for iso in days:
        frames += (f'<div class="pg"><div class="top"><img src="{logo}"><b>દૈનિક કરંટ અફેર્સ</b><span>{gdate(iso)} • Teaching Kishan</span></div>'
                   f'<div class="bot">TEACHING KISHAN • {APP}</div></div>')
    fr = chrome_pdf(page(FRAME_CSS, frames), os.path.join(tmp, "frames.pdf"), tmp)

    parts = {}                                        # date -> (document, first page, page after the last)
    if days:
        body = chrome_pdf(page(CONTENT_CSS, "".join(day_body(d, text[d]) for d in days)), os.path.join(tmp, "body.pdf"), tmp)
        starts = {}
        for p in body:
            for l in p.get_links():
                if str(l.get("uri", "")).startswith(MARK):
                    starts.setdefault(l["uri"][len(MARK):].strip("/"), p.number)
                    p.delete_link(l)
        if sorted(starts) != days:
            sys.exit("The days could not be told apart in the typeset pages.")
        for i, d in enumerate(days):
            end = starts[days[i + 1]] if i + 1 < len(days) else len(body)
            parts[d] = (starts[d], end)
            for k, n in enumerate(range(starts[d], end)):
                p = body[n]
                p.show_pdf_page(p.rect, fr, 1 + i, overlay=True)
                p.insert_text((p.rect.width - 52, p.rect.height - 13.5), str(k + 1), fontsize=10, fontname="hebo", color=(1, .75, .27))

    doc = pymupdf.open()
    doc.insert_pdf(fr, from_page=0, to_page=0)
    tmp_text = os.path.join(tmp, "text.pdf")
    base = 0
    if days:
        body.save(tmp_text, garbage=4, deflate=True, use_objstms=1)
        body = pymupdf.open(tmp_text)
        base = os.path.getsize(tmp_text)

    shots = {}
    if scans:
        files = []
        for iso, f in sorted(scans.items()):
            s = pymupdf.open(f)
            for p in s:
                im = p.get_images()
                fn = os.path.join(tmp, f"{iso}-{p.number:03d}.img")
                if len(im) == 1 and not p.get_text().strip():
                    data = s.extract_image(im[0][0])["image"]
                else:
                    data = p.get_pixmap(dpi=150).tobytes("png")
                open(fn, "wb").write(data)
                files.append(fn)
                links = [l for l in p.get_links() if l.get("uri")]
                shots.setdefault(iso, []).append((fn, p.rect, links))
        lighten(files, LIMIT - base - 400_000 - 1200 * len(files), tmp)

    toc = [[1, f"{name} {y}", 1]]
    for iso in have:
        toc.append([1, gdate(iso), len(doc) + 1])
        if iso in parts:
            doc.insert_pdf(body, from_page=parts[iso][0], to_page=parts[iso][1] - 1)
        else:
            for fn, rect, links in shots[iso]:
                p = doc.new_page(width=rect.width, height=rect.height)
                p.insert_image(p.rect, filename=fn + ".out")
                for l in links:
                    p.insert_link({"kind": pymupdf.LINK_URI, "from": l["from"], "uri": l["uri"]})
    doc.set_toc(toc)
    doc.set_metadata({"title": f"{name} {y} · માસિક કરંટ અફેર્સ", "author": "Teaching Kishan"})
    done = os.path.join(tmp, "done.pdf")
    doc.save(done, garbage=4, deflate=True, use_objstms=1)
    size, pages = os.path.getsize(done), len(doc)
    if size > LIMIT:
        sys.exit(f"PDF is {size} bytes, over the 25 MiB limit of the web host: nothing was written.")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    shutil.copyfile(done, out)
    if "--out" not in opt:
        ix = os.path.join(root, "pdf", "index.json")
        j = json.load(open(ix, encoding="utf8"))
        j["monthly"] = sorted([x for x in j.get("monthly", []) if x.get("month") != month]
                              + [{"month": month, "file": f"pdf/ca-{month}.pdf", "note": f"{span} · {pages} પાનાં · {round(size / 1e6)} MB"}],
                              key=lambda x: x["month"], reverse=True)
        with open(ix, "w", encoding="utf8") as f:
            json.dump(j, f, ensure_ascii=False, indent=1)
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"OK {out} {size} bytes, {pages} pages, {len(have)} of {last} days ({len(text)} typeset, {len(scans)} scanned)")


if __name__ == "__main__":
    main()
