#!/usr/bin/env python3
"""Pictures for the three daily notifications (1200 x 600 JPEG, well under Google's 1 MB limit).

draw(spec, out.jpg) needs google-chrome, npm (for the Hind Vadodara font, see make_pdf.py) and Pillow.
Only text, simple shapes and the app's own maps are drawn: never photos, logos or an answer to the question.
"""
import html, os, shutil, subprocess, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_pdf import font_css

W, H = 1200, 600
CSS = """*{box-sizing:border-box;margin:0}body{width:1200px;height:600px;overflow:hidden}
.b{width:1200px;height:600px;position:relative;overflow:hidden;color:#fff;font-family:HV,sans-serif;padding:44px 54px;display:flex;flex-direction:column;align-items:flex-start}
.k{display:inline-block;font-size:30px;line-height:1.35;font-weight:700;padding:7px 24px 4px;border-radius:99px;background:#ffc533;color:#3a2300;flex:none}
.fit{flex:1;min-height:0;margin:14px 0;width:100%;display:flex;flex-direction:column;justify-content:center;position:relative}
h2{font-weight:700;line-height:1.28}
.go{display:inline-block;background:#fff;border-radius:20px;padding:12px 28px 7px;font-size:34px;line-height:1.35;font-weight:700;flex:none;position:relative}
.foot{display:flex;width:100%;align-items:center;justify-content:space-between;flex:none}.foot span{font-size:28px;font-weight:600;opacity:.92}
.m{background:radial-gradient(circle at 92% 0,#ffb02e55,transparent 42%),linear-gradient(135deg,#101c80,#2f47e6 65%,#0891b2)}.m .go{color:#101c80}
.n{background:radial-gradient(circle at 0 100%,#34d39955,transparent 45%),linear-gradient(135deg,#064e3b,#0f766e 60%,#0ea5a0)}.n .go{color:#065f46}
.e{background:radial-gradient(circle at 100% 0,#f9731655,transparent 42%),linear-gradient(135deg,#4c1d95,#7c3aed 60%,#c026d3)}.e .go{color:#5b21b6}
.r{background:radial-gradient(circle at 100% 0,#fde04744,transparent 42%),linear-gradient(135deg,#7f1d1d,#dc2626 60%,#ea580c)}.r .go{color:#991b1b}
.opt{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:24px;width:100%}.opt div{background:#ffffff22;border:2px solid #ffffff55;border-radius:20px;padding:13px 20px 9px;font-size:36px;line-height:1.3;font-weight:700;display:flex;gap:16px;align-items:center;min-width:0}
.opt i{font-style:normal;width:46px;height:46px;border-radius:50%;background:#fff;color:#4c1d95;display:grid;place-items:center;font-size:27px;line-height:1;padding-top:3px;flex:none}.n .opt i{color:#065f46}
ol{list-style:none;padding:0;display:grid;gap:14px;width:100%}li{display:flex;gap:18px;font-weight:600;line-height:1.35}li i{font-style:normal;flex:none;width:1.45em;height:1.45em;border-radius:50%;background:#ffc533;color:#3a2300;display:grid;place-items:center;font-weight:700;font-size:.86em;line-height:1;padding-top:.08em}
.map{position:absolute;right:20px;top:20px;height:560px;width:620px}.map path{fill:#ffffff30;stroke:#d1fae5;stroke-width:1.2}.map .hot{fill:#ff3b30;stroke:#fff;stroke-width:2.4}
.left{width:530px}.big{font-size:96px;line-height:1.25;font-weight:700}
.sun{position:absolute;right:54px;top:36px}"""
SUN = ('<svg class="sun" width="150" height="150" viewBox="0 0 100 100"><g stroke="#ffc533" stroke-width="6" stroke-linecap="round">'
       + "".join(f'<path d="M50 6v11" transform="rotate({a} 50 50)"/>' for a in range(0, 360, 45)) + '</g><circle cx="50" cy="50" r="22" fill="#ffc533"/></svg>')
# The text of .fit starts at data-max px and shrinks until it fits its space.
FIT = """<script>document.fonts.ready.then(()=>{for(const f of document.querySelectorAll('.fit')){let s=+f.dataset.max||80;const t=f.querySelectorAll('.fs');
const set=()=>t.forEach(x=>x.style.fontSize=s+'px');set();const over=()=>f.scrollHeight>f.clientHeight+1||[...f.querySelectorAll('*')].some(x=>x.scrollWidth>x.clientWidth+2&&getComputedStyle(x).display!=='inline');
while(s>26&&over()){s-=2;set()}document.title=s+(over()?' OVER':' ok')}})</script>"""
e = lambda t: html.escape(str(t))


def options(o, letters=True):
    return '<div class="opt">' + "".join(f'<div>{f"<i>{chr(65 + i)}</i>" if letters else ""}<span>{e(x)}</span></div>' for i, x in enumerate(o)) + "</div>"


def body(s):
    k, t = f'<span class="k">{e(s["tag"])}</span>', s["type"]
    go = f'<span class="go">{e(s.get("go", ""))} →</span>'
    foot = f'<div class="foot">{go}<span>Current With Kishan Sir</span></div>'
    if t == "ask":
        return f'<div class="b {s.get("cls", "m")}">{"" if s.get("cls") else SUN}{k}<div class="fit" data-max="80" style="width:940px"><h2 class="fs">{e(s["q"])}</h2></div>{foot}</div>'
    if t == "week":
        return f'<div class="b m">{k}<div class="fit" data-max="42"><ol>' + "".join(f'<li class="fs"><i>{i + 1}</i><span>{e(x)}</span></li>' for i, x in enumerate(s["list"])) + f"</ol></div>{foot}</div>"
    if t == "test":
        return f'<div class="b e">{k}<div class="fit" data-max="62"><h2 class="fs">{e(s["q"])}</h2>{options(s["o"])}</div></div>'
    if t == "map":
        paths = "".join(f'<path d="{p}"/>' for p in s["paths"])
        # the asked one is drawn last, on top, so that its white edge is not covered by the neighbours
        return (f'<div class="b n"><svg class="map" viewBox="-6 -6 612 {s["h"] + 12}" preserveAspectRatio="xMaxYMid meet">{paths}<path d="{s["paths"][s["hot"]]}" class="hot"/></svg>'
                f'{k}<div class="fit left" data-max="80"><h2 class="fs">{e(s["q"])}</h2></div>{go}</div>')
    if t == "who":
        return (f'<div class="b n">{k}<div class="fit" data-max="50"><h2 style="font-size:78px">{e(s["q"])}</h2><ol style="margin-top:16px">'
                + "".join(f'<li class="fs"><i>{i + 1}</i><span>{e(x)}</span></li>' for i, x in enumerate(s["list"])) + f"</ol></div>{foot}</div>")
    if t == "odd":
        return f'<div class="b n">{k}<div class="fit" data-max="70"><h2 class="fs">{e(s["q"])}</h2>{options(s["o"])}</div>{foot}</div>'
    if t == "sort":
        return f'<div class="b n">{k}<div class="fit" data-max="110"><h2 class="fs">{e(s["q"])}</h2>{options(s["o"], False)}</div>{foot}</div>'
    if t == "last":
        return (f'<div class="b r">{k}<div class="fit" data-max="70"><h2 class="fs">{e(s["q"])}</h2>'
                f'<p style="font-size:38px;line-height:1.4;font-weight:600;margin-top:10px">{e(s["sub"])}</p></div>{foot}</div>')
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
        for q in (86, 76, 62):
            img.save(out, quality=q)
            if os.path.getsize(out) < 300_000:
                break
        return "OVER" not in dom.split("</title>")[0]
    finally:
        shutil.rmtree(d, ignore_errors=True)
