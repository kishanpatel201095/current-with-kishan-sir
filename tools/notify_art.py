#!/usr/bin/env python3
"""Pictures for the three daily notifications (1200 x 600 WebP of about 50 KB; Google's limit is 1 MB).

draw(spec, out.webp) needs google-chrome, npm (for the Hind Vadodara font, see make_pdf.py) and Pillow.
Cartoon scenes with the app's own characters (notify_toon.py), its logo and maps: never photos, other logos or an answer to the question.
spec["day"] = number of the day: another character, scene and colour every day.
"""
import html, os, shutil, subprocess, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_pdf import font_css
import notify_toon as toon

W, H = 1200, 600
CSS = """*{box-sizing:border-box;margin:0}body{width:1200px;height:600px;overflow:hidden}
.b{width:1200px;height:600px;position:relative;overflow:hidden;font-family:HV,sans-serif;color:#1b2150}.b>svg{position:absolute;inset:0;overflow:visible}
.k{position:absolute;left:44px;top:26px;font-size:31px;line-height:1.35;font-weight:700;padding:9px 26px 5px;border-radius:99px;background:#fde047;color:#4a2500;border:5px solid #fff;box-shadow:0 5px 0 #0002;z-index:2}
.u{position:absolute;left:44px;top:66px;background:#fff;border-radius:44px;padding:30px 36px 20px;box-shadow:0 10px 0 #0002;display:flex}
.u::after{content:"";position:absolute;right:-50px;top:var(--ty,150px);border:28px solid transparent;border-left:52px solid #fff;border-right:0;transform:skewY(12deg)}
.u.no::after{display:none}
.fit{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:center;position:relative}
h2{font-weight:700;line-height:1.28;color:#1b2150}
.go{position:absolute;left:44px;bottom:26px;border-radius:99px;padding:13px 34px 7px;font-size:38px;line-height:1.35;font-weight:700;background:#dc2626;color:#fff;border:5px solid #fff;box-shadow:0 6px 0 #0003}
.o{position:absolute;left:44px;bottom:30px;width:800px;display:grid;grid-template-columns:1fr 1fr;gap:14px}.o div{border-radius:26px;border:5px solid #fff;padding:11px 16px 7px 13px;font-size:35px;line-height:1.25;font-weight:700;color:#fff;display:flex;gap:13px;align-items:center;min-width:0;min-height:80px;box-shadow:0 6px 0 #0003}
.o i{font-style:normal;width:46px;height:46px;border-radius:50%;background:#fff;color:#1b2150;display:grid;place-items:center;font-size:28px;line-height:1;padding-top:4px;flex:none}
.o div:nth-child(1){background:#e11d48}.o div:nth-child(2){background:#2563eb}.o div:nth-child(3){background:#d97706}.o div:nth-child(4){background:#15803d}
ol{list-style:none;padding:0;display:grid;gap:13px;width:100%}li{display:flex;gap:16px;font-weight:700;line-height:1.3;align-items:center}li i{font-style:normal;flex:none;width:1.5em;height:1.5em;border-radius:50%;background:#7c3aed;color:#fff;display:grid;place-items:center;font-size:.9em;line-height:1;padding-top:.08em}
li:nth-child(2) i{background:#e11d48}li:nth-child(3) i{background:#0891b2}li:nth-child(4) i{background:#d97706}li:nth-child(5) i{background:#15803d}
.jb li span{flex:1;min-width:0}.jb b{display:block;line-height:1.25}.jb small{display:block;font-size:27px;line-height:1.3;font-weight:600;color:#4b5280}.jb em{flex:none;font-style:normal;font-size:27px;line-height:1.3;padding:8px 16px 4px;border-radius:99px;background:#dcfce7;color:#14532d;white-space:nowrap}.jb i{font-size:32px}
.logo{position:absolute;right:22px;top:22px;width:82px;height:82px;border-radius:50%;border:5px solid #fff;box-shadow:0 4px 10px #0004}"""
# The text of .fit starts at data-max px and shrinks until it fits its space.
FIT = """<script>document.fonts.ready.then(()=>{for(const f of document.querySelectorAll('.fit')){let s=+f.dataset.max||80;const t=f.querySelectorAll('.fs');
const set=()=>t.forEach(x=>x.style.fontSize=s+'px');set();const over=()=>f.scrollHeight>f.clientHeight+1||[...f.querySelectorAll('*')].some(x=>x.scrollWidth>x.clientWidth+2&&getComputedStyle(x).display!=='inline');
while(s>24&&over()){s-=2;set()}for(const x of document.querySelectorAll('.os')){let z=35;while(z>22&&(x.offsetHeight>(z>27?50:90)||x.scrollWidth>x.clientWidth+1)){z--;x.style.fontSize=z+'px'}}document.title=s+(over()?' OVER':' ok')}})</script>"""
e = lambda t: html.escape(str(t))


def options(o, letters=True):
    return '<div class="o">' + "".join(f'<div>{f"<i>{chr(65 + i)}</i>" if letters else ""}<span class="os">{e(x)}</span></div>' for i, x in enumerate(o)) + "</div>"


def logo():
    import base64
    with open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "logo-192.png"), "rb") as f:
        return f'<img class="logo" src="data:image/png;base64,{base64.b64encode(f.read()).decode()}">'


# who stands there, what they do, the thing in their hands: another one every day
THINK = [("boy", dict(pose="think", say="hmm", look=(-8, -9))), ("girl", dict(pose="point")), ("lion", dict(pose="think", say="hmm", look=(-8, -9))), ("owl", dict(pose="point")), ("girl", dict(pose="think", say="hmm", look=(-8, -9))), ("boy", dict(pose="point")), ("lion", dict(pose="point"))]
PLAY = [("lion", dict(pose="cheer")), ("girl", dict(pose="cheer", say="wow")), ("boy", dict(pose="thumb", mood="wink")), ("owl", dict(pose="cheer")), ("lion", dict(pose="thumb", mood="wink")), ("boy", dict(pose="cheer")), ("girl", dict(pose="thumb", mood="wink"))]


def body(s):
    n, t = int(s.get("day", 0)), s["type"]
    k, go = f'<span class="k">{e(s["tag"])}</span>', f'<span class="go">{e(s["go"])} →</span>' if s.get("go") else ""
    svg = lambda x: f'<svg width="1200" height="600" viewBox="0 0 1200 600">{x}</svg>'
    who = lambda c, prop="", x=800, y=140: f'<g transform="translate({x} {y})">{toon.WHO[c[0]](**c[1], prop=prop)}</g>'
    say = lambda w, h, big, inside, cls="": f'<div class="u {cls}" style="width:{w}px;height:{h}px"><div class="fit" data-max="{big}">{inside}</div></div>'
    T, P = toon.T, toon
    def page(scene, art, html):
        return f'<div class="b">{svg(toon.scene(scene, n) + art)}{logo()}{html}{k}</div>'
    if t == "ask":
        c = THINK[n % 7]
        near = [T(770, 520, .95, 0, P.tea()), T(806, 500, .8, 14, P.bulb()), T(790, 530, .9, -34, P.pencil()), T(780, 535, .8, -6, P.book("#7c3aed"))][n % 4]
        return page("night" if s.get("cls") else "morning", who(c) + (T(850, 190, .75, -12, P.horn()) if s.get("prop") == "horn" else near if c[1]["pose"] == "think" else T(1140, 250, .7, 12, P.bulb())), say(760, 372, 74, f'<h2 class="fs">{e(s["q"])}</h2>') + go)
    if t == "jobs":
        c = [("boy", dict(pose="point")), ("girl", dict(pose="cheer", say="wow")), ("lion", dict(pose="thumb", mood="wink")), ("owl", dict(pose="point"))][n % 4]
        rows = "".join(f'<li><i>{i + 1}</i><span><b class="fs">{e(a)}</b><small>{e(b)}</small></span>' + (f'<em>{e(v)}</em>' if v else "") + "</li>" for i, (a, b, v) in enumerate(s["list"]))
        return page("game", who(c, "", 812) + T(1130, 520, .72, 6, P.bag()) + T(850, 168, .62, -12, P.horn()), say(772, 410, 38, f'<ol class="jb">{rows}</ol>', "no") + go)
    if t == "result":
        step = lambda x, y, w, c, d, k: f'<path d="M{x} {y}h{w}v{620 - y}h{-w}z" fill="{c}"/><path d="M{x} {y}h{w}l-14 -20h{28 - w}z" fill="{d}"/><text x="{x + w / 2}" y="{y + 84}" text-anchor="middle" font-family="HV" font-weight="700" font-size="78" fill="#fff">{k}</text>'
        on = lambda c, x, y, z: f'<svg x="{x}" y="{y}" width="{400 * z:.0f}" height="{452 * z:.0f}" viewBox="0 0 400 452">{toon.WHO[c[0]](**c[1])}</svg>'
        top = ["lion", "girl", "boy"][n // 7 % 3:] + ["lion", "girl", "boy"][:n // 7 % 3]
        art = (on((top[1], dict(pose="thumb", mood="happy")), 700, 232, .42) + on((top[2], dict(pose="", mood="open", look=(-2, -8))), 1034, 268, .42)
               + step(706, 424, 156, "#94a3b8", "#cbd5e1", 2) + step(1030, 460, 156, "#b45309", "#d97706", 3) + on((top[0], dict(pose="cheer", mood="happy")), 848, 104, .52) + step(856, 340, 180, "#eab308", "#fde047", 1)
               + T(1108, 196, .8, 10, P.trophy()) + T(760, 170, .7, -14, P.star()) + T(830, 90, .5, 10, P.star()))
        return page("game", art, say(604, 356, 70, f'<h2 class="fs" style="line-height:1.2">{e(s["q"])}</h2><p style="font-size:44px;line-height:1.3;font-weight:700;margin-top:12px;color:#dc2626">{e(s["sub"])}</p><p style="font-size:32px;line-height:1.4;font-weight:700;color:#4b5280">{e(s["sub2"])}</p>', "no") + go)
    if t == "live":
        c = [("girl", dict(pose="cheer", say="wow")), ("boy", dict(pose="cheer")), ("lion", dict(pose="cheer"))][(n + bool(s.get("scene"))) % 3]
        dot = '<g transform="translate(700 452)"><circle r="17" fill="#fff"/><circle r="10" fill="#dc2626"/></g>' if s["tag"].startswith("LIVE") else ""
        return page(s.get("scene") or ("last" if dot else "night"), who(c, "", 800, 148) + T(742, 500, .42, -6, P.clock("grin")),
                    say(700, 372, 80, f'<h2 class="fs" style="line-height:1.2">{e(s["q"])}</h2><p style="font-size:52px;line-height:1.3;font-weight:700;margin-top:12px;color:#dc2626">{e(s["sub"])}</p><p style="font-size:34px;line-height:1.4;font-weight:700;color:#4b5280">{e(s["sub2"])}</p>') + go)
    if t == "week":
        hold = ("boy", dict(pose="hold", mood="happy")) if n // 7 % 2 else ("girl", dict(pose="hold", mood="happy"))
        short = sorted(sorted(range(len(s["list"])), key=lambda i: len(s["list"][i]))[:3])       # three of the five, large enough to read on a phone
        rest = f'<li class="fs"><i>+</i><span>અને બીજા {len(s["list"]) - 3} સમાચાર</span></li>' if len(s["list"]) > 3 else ""
        return page("morning", who(hold, T(200, 420, 1, 0, P.paper()), 806) + "".join(T(x, y, z, r, P.star()) for x, y, z, r in ((800, 210, .8, -12), (1160, 330, .7, 14), (842, 118, .55, 8))),
                    say(766, 420, 46, "<ol>" + "".join(f'<li class="fs"><i>{k + 1}</i><span>{e(s["list"][i])}</span></li>' for k, i in enumerate(short)) + rest + "</ol>", "no") + go)
    if t == "test":
        c = [("girl", dict(pose="hold")), ("lion", dict(pose="think", say="hmm", look=(-8, -9))), ("boy", dict(pose="hold", look=(-8, 6))), ("owl", dict(pose="point"))][n % 4]
        prop = T(200, 424, 1, 0, P.book(["#e11d48", "#0891b2", "#7c3aed"][n % 3])) if c[1]["pose"] == "hold" else ""
        return page("night", who(c, prop, 822) + T(858, 170, .62, 10, P.bulb()), say(770, 296, 56, f'<h2 class="fs">{e(s["q"])}</h2>') + options(s["o"]))
    if t == "map":
        m = "".join(f'<path d="{p}" fill="{["#fef3c7", "#fde68a", "#fef9c3"][i % 3]}" stroke="#92610e" stroke-width="1.3"/>' for i, p in enumerate(s["paths"]))
        z = min(560 / 612, 520 / (s["h"] + 12))
        return page("game", f'<g transform="translate({860 - 300 * z:.0f} {318 - s["h"] / 2 * z:.0f}) scale({z:.3f})"><g transform="translate(6 9)" opacity=".28">' + "".join(f'<path d="{p}"/>' for p in s["paths"]) + f'</g>{m}<path d="{s["paths"][s["hot"]]}" fill="#ef4444" stroke="#fff" stroke-width="3"/></g>'
                    + f'<g transform="translate(60 330) scale(.76)">{toon.WHO[("boy", "girl", "lion")[n % 3]](pose="think", say="wow", look=(9, -4))}{T(330, 90, .8, 20, P.lens())}</g>',
                    say(500, 220, 58, f'<h2 class="fs">{e(s["q"])}</h2>', "no") + '<style>.go{left:400px}</style>' + go)
    if t == "who":
        q = "".join(f'<text x="{x}" y="{y}" font-family="HV" font-weight="700" font-size="{z}" fill="#fff" opacity=".9" transform="rotate({r} {x} {y})">?</text>' for x, y, z, r in ((800, 230, 120, -14), (1130, 300, 100, 14), (1090, 190, 70, 8)))
        shade = f'<g style="filter:brightness(0)" opacity=".82">{who(("boy", dict(pose="think", say="hmm")), "", 800)}</g>'
        return page("game", f'<ellipse cx="1000" cy="360" rx="230" ry="260" fill="#fef9c3" opacity=".55"/>{shade}{q}', say(760, 400, 46, f'<h2 style="font-size:64px;color:#dc2626">{e(s["q"])}</h2><ol style="margin-top:12px">' + "".join(f'<li class="fs"><i>{i + 1}</i><span>{e(x)}</span></li>' for i, x in enumerate(s["list"])) + "</ol>") + go)
    if t in ("odd", "sort"):
        art = who(PLAY[n % 7], "", 812) + T(866, 150, .9, -14, P.piece("#fde047")) + T(1150, 270, .75, 16, P.piece("#4ade80"))
        return page("game", art, say(740, 270 if t == "odd" else 360, 66 if t == "odd" else 92, f'<h2 class="fs">{e(s["q"])}</h2>') + options(s["o"], t == "odd"))
    if t == "update":
        phone = ('<g transform="translate(700 158) rotate(-7 70 130)"><rect x="6" y="10" width="140" height="262" rx="26" opacity=".25"/><rect width="140" height="262" rx="26" fill="#1b2150"/><rect x="10" y="22" width="120" height="214" rx="10" fill="#e0f2fe"/>'
                 '<circle cx="70" cy="122" r="48" fill="#16a34a"/><path d="M70 96v44M48 122l22 22 22-22" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></g>')
        return page("game", who(("lion", dict(pose="thumb", mood="happy")), "", 822) + phone + T(1140, 210, .7, 14, P.star()),
                    say(590, 372, 76, f'<h2 class="fs" style="line-height:1.22">{e(s["q"])}</h2><p style="font-size:38px;line-height:1.4;font-weight:700;margin-top:10px;color:#dc2626">{e(s["sub"])}</p>', "no") + go)
    if t == "last":
        return page("last", T(985, 352, 1.12, 0, P.clock()), say(700, 372, 62, f'<h2 class="fs">{e(s["q"])}</h2><p style="font-size:36px;line-height:1.4;font-weight:700;margin-top:10px;color:#b91c1c">{e(s["sub"])}</p>') + go)
    raise ValueError(t)


def draw(spec, out):
    from PIL import Image
    d = tempfile.mkdtemp()
    try:
        page = os.path.join(d, "p.html")
        with open(page, "w", encoding="utf-8") as f:
            f.write(f'<!doctype html><meta charset="utf-8"><style>{font_css()}{CSS}</style>{body(spec)}{FIT}')
        chrome = next((c for c in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser") if shutil.which(c)), None)
        base = [chrome, "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--virtual-time-budget=4000"]
        shot = os.path.join(d, "p.png")
        # a taller window than needed: new headless Chrome counts the window frame in; the extra is cut off
        subprocess.run(base + [f"--screenshot={shot}", f"--window-size={W},{H + 200}", "file://" + page], capture_output=True, timeout=90, check=True)
        dom = subprocess.run(base + ["--dump-dom", "file://" + page], capture_output=True, text=True, timeout=90).stdout
        img = Image.open(shot).convert("RGB").crop((0, 0, W, H))
        for q in (74, 62, 50):                               # light, so that it also arrives on a slow connection: the phone waits only a few seconds for it
            img.save(out, "WEBP", quality=q, method=6)
            if os.path.getsize(out) < 60_000:
                break
        return "OVER" not in dom.split("</title>")[0]
    finally:
        shutil.rmtree(d, ignore_errors=True)
