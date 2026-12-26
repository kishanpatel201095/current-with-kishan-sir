#!/usr/bin/env python3
"""Build the monthly PDF of the "Current With Kishan Sir" app from everything the app has for that month.

Usage:  python3 tools/make_month.py YYYY-MM [--root DIR] [--out FILE]

For every day of the month it uses  ca/YYYY-MM-DD.json  when that exists (typeset exactly like the daily PDF: question, answer,
explanation, static GK, one-liners, no options), otherwise the pages of  pdf/ca-YYYY-MM-DD.pdf  as they are. The days are joined in
date order behind a cover, with a bookmark for each date. Nothing is made smaller or less sharp: when the month is over the 25 MiB
limit of the web host it is split into parts of about the same size,  ca-YYYY-MM-part1.pdf, -part2.pdf ...
Without --out it writes pdf/ca-YYYY-MM.pdf (or the parts) and lists it under "monthly" in pdf/index.json.
It stops without writing anything when fewer than 25 days are available. Days it could not find are printed as MISSING.
Needs google-chrome (or chromium) and npm; pymupdf is fetched when it is not there.
"""
import calendar, glob, json, os, shutil, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_pdf import APP, CONTENT_CSS, FRAME_CSS, LIMIT, MONTHS, TK_LOGO, chrome_pdf, day_body, dress, frame, gdate, mupdf, page

pymupdf = mupdf()
MARK = "https://day.invalid/"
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
    text, ready, missing = {}, {}, []
    for d in range(1, last + 1):
        iso = f"{month}-{d:02d}"
        js, pdf = os.path.join(root, "ca", iso + ".json"), os.path.join(root, "pdf", f"ca-{iso}.pdf")
        if os.path.exists(js):
            text[iso] = json.load(open(js, encoding="utf8"))
        elif os.path.exists(pdf):
            ready[iso] = pdf
        else:
            missing.append(iso)
    if missing:
        print("MISSING", " ".join(missing))
    have = sorted([*text, *ready])
    if len(have) < 25:
        sys.exit(f"Only {len(have)} days are available: no monthly PDF was made.")
    tmp = tempfile.mkdtemp()
    span = lambda ds: f"{int(ds[0][-2:])} થી {int(ds[-1][-2:])} {name}"

    # all typeset days in one document, so that the fonts are stored only once
    days, first = sorted(text), {}
    if days:
        body = chrome_pdf(page(CONTENT_CSS, "".join(day_body(text[d], MARK + d)[0] for d in days)), os.path.join(tmp, "body.pdf"), tmp)
        fr = chrome_pdf(page(FRAME_CSS, "".join(frame(d, True) + frame(d, False) for d in days)), os.path.join(tmp, "frames.pdf"), tmp)
        for p in body:
            for l in p.get_links():
                if str(l.get("uri", "")).startswith(MARK):
                    first.setdefault(l["uri"][len(MARK):].strip("/"), p.number)
                    p.delete_link(l)
        if sorted(first) != days:
            sys.exit("The days could not be told apart in the typeset pages.")
        at = [first[d] for d in days] + [len(body)]
        for i, d in enumerate(days):
            for k, n in enumerate(range(at[i], at[i + 1])):
                dress(body[n], fr, 2 * i + (k > 0), k + 1)
        first = {d: (at[i], at[i + 1]) for i, d in enumerate(days)}

    def build(ds, part, parts, fn):
        c = chrome_pdf(page(FRAME_CSS + COVER_CSS, cover(name, y, span(ds), part, parts)), os.path.join(tmp, f"cover{part}{parts}.pdf"), tmp)
        doc, toc = pymupdf.open(), [[1, f"{name} {y}" + (f" · ભાગ {part}" if parts > 1 else ""), 1]]
        doc.insert_pdf(c, from_page=0, to_page=0)
        for iso in ds:
            toc.append([1, gdate(iso), len(doc) + 1])
            if iso in first:
                doc.insert_pdf(body, from_page=first[iso][0], to_page=first[iso][1] - 1)
            else:
                doc.insert_pdf(pymupdf.open(ready[iso]))
        doc.set_toc(toc)
        doc.set_metadata({"title": f"{name} {y} · માસિક કરંટ અફેર્સ" + (f" · ભાગ {part}" if parts > 1 else ""), "author": "Teaching Kishan"})
        doc.save(fn, garbage=4, deflate=True, use_objstms=1)
        return os.path.getsize(fn), len(doc)

    weight = {d: os.path.getsize(ready[d]) if d in ready else 600_000 for d in have}
    for parts in range(1, 6):
        groups, k, run, total = [[] for _ in range(parts)], 0, 0, sum(weight.values())
        for d in have:                               # whole days, about the same size in every part
            if k < parts - 1 and run + weight[d] / 2 > total * (k + 1) / parts:
                k += 1
            groups[k].append(d)
            run += weight[d]
        files = [os.path.join(tmp, f"done{parts}-{i + 1}.pdf") for i in range(parts)]
        made = [build(g, i + 1, parts, f) for i, (g, f) in enumerate(zip(groups, files))]
        if all(size <= LIMIT for size, _ in made):
            break
    else:
        sys.exit("The monthly PDF does not fit under the size limit, even in 5 parts: nothing was written.")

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
    print(f"OK {', '.join(os.path.basename(t) + f' {s} bytes {n} pages' for t, (s, n) in zip(names, made))}; {len(have)} of {last} days ({len(text)} typeset, {len(ready)} ready pages)")


if __name__ == "__main__":
    main()
