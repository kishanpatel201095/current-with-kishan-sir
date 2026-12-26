#!/usr/bin/env python3
"""Build the monthly PDF of the "Current With Kishan Sir" app from everything the app has for that month.

Usage:  python3 tools/make_month.py YYYY-MM [--root DIR] [--out FILE]

For every day of the month it uses  ca/YYYY-MM-DD.json  when that exists (question, answer, explanation, static GK, one-liners, no
options). The days follow each other without empty page ends, under a line with the date, so that the PDF has few pages and is still
easy to read. Days without a JSON file come from  tools/month/YYYY-MM/DD-DD.pdf  (ready text pages of several days, with a bookmark
for each date; header and footer are added here), otherwise from the pages of  pdf/ca-YYYY-MM-DD.pdf  as they are. Every date gets a
bookmark. Nothing is made less sharp: when the month is over the 25 MiB limit of the web host it is split into parts of about the
same size,  ca-YYYY-MM-part1.pdf, -part2.pdf ...
Without --out it writes pdf/ca-YYYY-MM.pdf (or the parts) and lists it under "monthly" in pdf/index.json.
It stops without writing anything when fewer than 25 days are available. Days it could not find are printed as MISSING.
Needs google-chrome (or chromium) and npm; pymupdf is fetched when it is not there.
"""
import calendar, glob, json, os, shutil, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_pdf import APP, CONTENT_CSS, FRAME_CSS, LIMIT, MONTHS, TK_LOGO, chrome_pdf, day_body, dress, gdate, mupdf, page, watermark

pymupdf = mupdf()
MARK = "https://day.invalid/"
MONTH_CSS = CONTENT_CSS.replace("margin:88pt 36pt 50pt", "margin:57pt 36pt 38pt").replace("line-height:1.5;", "line-height:1.45;") + """
.dd{margin:3pt 0 9pt;padding:3.5pt 11pt 1pt;border-radius:6pt;background:#187e8a;color:#fff;font-size:15pt;line-height:1.4;break-after:avoid;break-inside:avoid}
.it{padding:7pt 0 8pt}.run+.run{border-top:1px solid #dcd3bf}.lt{padding-top:6pt;display:flex;justify-content:space-between;align-items:center;gap:12pt}.cat{margin:0}
li{padding-top:1.5pt}li::before{top:calc(.58em + 1.5pt)}
"""
SLIM_CSS = """
.top.slim{height:43pt}.slim img{left:33pt;top:2.5pt;height:36pt}.slim b{left:78pt;top:7.5pt;font-size:16.5pt}.slim span{left:auto;right:36pt;top:12pt;font-size:11.5pt}
.bot.slim{height:27pt;line-height:29pt}
"""
COVER_CSS = """
.cov{text-align:center;background:repeating-linear-gradient(120deg,#0000 0 30pt,#ffffff14 30pt 35pt),linear-gradient(180deg,#1a7f88,#0d5560);color:#fff;border:solid #e0701c;border-width:12pt 0}
.cov img{height:215pt;margin-top:36pt;object-fit:contain}
.cov .a{display:inline-block;background:#a81c26;border-radius:99px;font-size:16pt;font-weight:700;padding:5pt 22pt 2pt;margin-top:22pt}
.cov h1{font-size:58pt;line-height:1.2;color:#ffc044;margin:22pt 0 0;font-weight:700}.cov h2{font-size:36pt;line-height:1.3;margin:0;font-weight:700}
.cov .b{display:inline-block;background:#ffc044;color:#1b2340;border-radius:7pt;font-size:17pt;font-weight:700;padding:6pt 22pt 3pt;margin-top:12pt}
.cov .c{font-size:17pt;line-height:1.7;margin-top:22pt;font-weight:600}
.cov .d{background:#fff;color:#1b2340;border-radius:9pt;margin:22pt 52pt 0;font-size:16pt;font-weight:700;padding:9pt 0 6pt}
.cov .f{position:absolute;left:0;right:0;bottom:22pt;font-size:13pt;font-weight:600}
"""


def cover(name, y, span, part, parts):
    return (f'<div class="pg cov"><img src="{TK_LOGO}"><br><div class="a">MONTHLY CURRENT AFFAIRS</div><h1>{name} {y}</h1><h2>માસિક કરંટ અફેર્સ</h2>'
            f'<div class="b">{f"ભાગ {part} / {parts}" if parts > 1 else "E-BOOK"}</div><div class="c">{span}<br>પ્રશ્ન-જવાબ • સમજૂતી • Static GK • One-liner</div>'
            f'<div class="d">GPSC • GSSSB • પોલીસ • તલાટી • બિનસચિવાલય</div><div class="f">{APP} App • Teaching Kishan</div></div>')


def slim(title):
    """The page behind the text, the same for the whole month: narrow header, watermark, narrow footer."""
    return (f'<div class="pg">{watermark()}<div class="top slim"><img src="{TK_LOGO}"><b>{title} • માસિક કરંટ અફેર્સ</b><span>Teaching Kishan</span></div>'
            f'<div class="bot slim">TEACHING KISHAN • {APP} App • YouTube પર Subscribe</div></div>')


def main():
    args, opt = sys.argv[1:], {}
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
    last, name = calendar.monthrange(y, m)[1], MONTHS[m - 1]
    text, ready, pieces, missing = {}, {}, {}, []
    for f in glob.glob(os.path.join(root, "tools", "month", month, "??-??.pdf")):
        a, b = (int(x) for x in os.path.basename(f)[:-4].split("-"))
        for d in range(a, b + 1):
            pieces[f"{month}-{d:02d}"] = f
    for d in range(1, last + 1):
        iso = f"{month}-{d:02d}"
        js, pdf = os.path.join(root, "ca", iso + ".json"), os.path.join(root, "pdf", f"ca-{iso}.pdf")
        if iso in pieces:
            continue
        if os.path.exists(js):
            text[iso] = json.load(open(js, encoding="utf8"))
        elif os.path.exists(pdf):
            ready[iso] = pdf
        else:
            missing.append(iso)
    if missing:
        print("MISSING", " ".join(missing))
    have = sorted([*text, *ready, *pieces])
    if len(have) < 25:
        sys.exit(f"Only {len(have)} days are available: no monthly PDF was made.")
    tmp = tempfile.mkdtemp()
    span = lambda ds: f"{int(ds[0][-2:])} થી {int(ds[-1][-2:])} {name}"
    units = []                                       # what must stay together: one day, or all days of one file of ready text pages
    for d in have:
        if d in pieces and units and pieces.get(units[-1][0]) == pieces[d]:
            units[-1].append(d)
        else:
            units.append([d])
    weight = [os.path.getsize(pieces.get(u[0]) or ready[u[0]]) if u[0] not in text else 500_000 for u in units]
    fr = chrome_pdf(page(FRAME_CSS + SLIM_CSS, slim(f"{name} {y}")), os.path.join(tmp, "frame.pdf"), tmp)

    def typeset(days, key):
        body, first = chrome_pdf(page(MONTH_CSS, "".join(day_body(text[d], MARK + d, True)[0] for d in days)), os.path.join(tmp, f"body{key}.pdf"), tmp), {}
        for p in body:
            for l in p.get_links():
                if str(l.get("uri", "")).startswith(MARK):
                    first.setdefault(l["uri"][len(MARK):].strip("/"), p.number)
                    p.delete_link(l)
        if sorted(first) != days:
            sys.exit("The days could not be told apart in the typeset pages.")
        return body, first

    def build(us, part, parts, fn):
        ds = [d for u in us for d in u]
        c = chrome_pdf(page(FRAME_CSS + COVER_CSS, cover(name, y, span(ds), part, parts)), os.path.join(tmp, f"cover{part}{parts}.pdf"), tmp)
        doc, toc, num, i = pymupdf.open(), [[1, f"{name} {y}" + (f" · ભાગ {part}" if parts > 1 else ""), 1]], [], 0
        doc.insert_pdf(c, from_page=0, to_page=0)
        while i < len(ds):
            at, d = len(doc), ds[i]
            if d in text:
                run = [d]
                while i + len(run) < len(ds) and ds[i + len(run)] in text:
                    run.append(ds[i + len(run)])
                body, first = typeset(run, f"{part}{parts}{d}")
                doc.insert_pdf(body)
                toc += [[1, gdate(x), at + 1 + first[x]] for x in run]
                num += [(k, False) for k in range(at, len(doc))]
                i += len(run)
            elif d in pieces:
                s = pymupdf.open(pieces[d])
                doc.insert_pdf(s)
                toc += [[1, gdate(t), at + p] for _, t, p in s.get_toc()]
                num += [(k, True) for k in range(at, len(doc))]
                i += len(s.get_toc())
            else:
                doc.insert_pdf(pymupdf.open(ready[d]))
                toc.append([1, gdate(d), at + 1])
                i += 1
        for k, over in num:                          # header, watermark, footer and page number
            dress(doc[k], fr, 0, k + 1, over, 9.8)
        doc.set_toc(toc)
        doc.set_metadata({"title": f"{name} {y} · માસિક કરંટ અફેર્સ" + (f" · ભાગ {part}" if parts > 1 else ""), "author": "Teaching Kishan"})
        doc.save(fn, garbage=4, deflate=True, use_objstms=1)
        return os.path.getsize(fn), len(doc)

    for parts in range(1, 6):
        if sum(weight) > LIMIT * parts:
            continue
        groups, k, run = [[] for _ in range(parts)], 0, 0
        for u, w in zip(units, weight):              # about the same size in every part
            if k < parts - 1 and run + w / 2 > sum(weight) * (k + 1) / parts:
                k += 1
            groups[k].append(u)
            run += w
        files = [os.path.join(tmp, f"done{parts}-{i + 1}.pdf") for i in range(parts)]
        made = [build(g, i + 1, parts, f) for i, (g, f) in enumerate(zip(groups, files))]
        if all(size <= LIMIT for size, _ in made):
            break
    else:
        sys.exit("The monthly PDF does not fit under the size limit, even in 5 parts: nothing was written.")
    groups = [[d for u in g for d in u] for g in groups]

    os.makedirs(os.path.dirname(out), exist_ok=True)
    stem = out[:-4]
    for f in glob.glob(glob.escape(stem) + "-part*.pdf") + [out]:
        if os.path.exists(f):
            os.remove(f)
    names = [out] if parts == 1 else [f"{stem}-part{i + 1}.pdf" for i in range(parts)]
    for f, t in zip(files, names):
        shutil.copyfile(f, t)
    if "--out" not in opt:
        ix = os.path.join(root, "pdf", "index.json")
        j = json.load(open(ix, encoding="utf8"))
        rows = [{"month": month, **({"part": i + 1} if parts > 1 else {}), "file": f"pdf/{os.path.basename(t)}",
                 "note": f"{span(g)} · {pages} પાનાં · {round(size / 1e6)} MB"} for i, (t, g, (size, pages)) in enumerate(zip(names, groups, made))]
        j["monthly"] = sorted([x for x in j.get("monthly", []) if x.get("month") != month] + rows, key=lambda x: (x["month"], -x.get("part", 0)), reverse=True)
        with open(ix, "w", encoding="utf8") as f:
            json.dump(j, f, ensure_ascii=False, indent=1)
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"OK {', '.join(os.path.basename(t) + f' {s} bytes {n} pages' for t, (s, n) in zip(names, made))}; {len(have)} of {last} days ({len(text)} typeset, {len(ready) + len(pieces)} ready pages)")


if __name__ == "__main__":
    main()
