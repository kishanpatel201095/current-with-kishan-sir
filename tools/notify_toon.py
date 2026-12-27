"""The cartoon world of the daily notification pictures: four characters of the app's own, their props and the scenes behind them.
Everything is drawn here with simple shapes (SVG). No photo, no known character, no logo."""
import math

SK, SK2 = "#f2b98a", "#e39f6c"                 # skin and its shade
HAIR = "#2a1a1f"
T = lambda x, y, s=1, r=0, b="": f'<g transform="translate({x} {y}) rotate({r}) scale({s})">{b}</g>'


# ---------- faces ----------
def eyes(x1, x2, y, look=(0, 0), s=1, mood="open", iris="#3b2417"):
    o = ""
    for i, x in enumerate((x1, x2)):
        if mood == "happy" or (mood == "wink" and i):
            o += f'<path d="M{x - 20 * s} {y + 5}q{20 * s} {-26 * s} {40 * s} 0" fill="none" stroke="#2a1a1f" stroke-width="{7 * s}" stroke-linecap="round"/>'
        else:
            o += (f'<g class="eye" style="transform-origin:{x}px {y}px"><ellipse cx="{x}" cy="{y}" rx="{23 * s}" ry="{28 * s}" fill="#fff"/><circle cx="{x + look[0] * s}" cy="{y + look[1] * s}" r="{15 * s}" fill="{iris}"/>'
                  f'<circle cx="{x + look[0] * s}" cy="{y + look[1] * s}" r="{8.5 * s}" fill="#120a08"/><circle cx="{x + look[0] * s - 5 * s}" cy="{y + look[1] * s - 6 * s}" r="{5.5 * s}" fill="#fff"/><circle cx="{x + look[0] * s + 5 * s}" cy="{y + look[1] * s + 6 * s}" r="{2.6 * s}" fill="#fff"/></g>')
    return o


def mouth(x, y, kind):
    if kind == "smile":
        return f'<path d="M{x - 26} {y}q26 30 52 0" fill="none" stroke="#8a2f1f" stroke-width="7" stroke-linecap="round"/>'
    if kind == "wow":
        return f'<ellipse cx="{x}" cy="{y + 8}" rx="14" ry="18" fill="#7d1f1a"/><path d="M{x - 10} {y + 17}q10 -9 20 0q-3 9 -10 9t-10 -9z" fill="#ff7b7b"/>'
    if kind == "hmm":
        return f'<path d="M{x - 18} {y + 8}q18 -14 36 -4" fill="none" stroke="#8a2f1f" stroke-width="7" stroke-linecap="round"/>'
    return f'<path d="M{x - 34} {y - 4}q34 8 68 0q-3 42 -34 42t-34 -42z" fill="#7d1f1a"/><path d="M{x - 30} {y - 3}q30 7 60 0l-3 11q-27 5 -54 0z" fill="#fff"/><path d="M{x - 18} {y + 29}q18 -14 36 0q-7 9 -18 9t-18 -9z" fill="#ff7b7b"/>'


# ---------- arms ----------
def arm(d, sleeve, hand, skin=SK, w=40):
    """d: path of the arm; sleeve: how much of it the sleeve covers (0-1); hand: (x, y, kind, angle)"""
    x, y, kind, a = hand
    n, sx, sy = sleeve[0], *d[1:].split("Q")[0].split()
    s = f'<path d="{d}" pathLength="100" stroke-dasharray="0 {n - 6} 200" fill="none" stroke="{skin}" stroke-width="{w - 6}" stroke-linejoin="round"/><circle cx="{sx}" cy="{sy}" r="{(w + 4) / 2}" fill="{sleeve[1]}"/>'
    s += f'<path d="{d}" pathLength="100" stroke-dasharray="{sleeve[0]} 200" fill="none" stroke="{sleeve[1]}" stroke-width="{w + 4}" stroke-linejoin="round"/>'
    f = {"fist": '<circle r="25"/>',
         "point": '<circle r="23"/><rect x="8" y="-21" width="50" height="19" rx="9.500"/><path d="M8 6h18M8 -2h20" stroke="#0002" stroke-width="3" fill="none"/>',
         "open": '<circle r="22"/><g><rect x="6" y="-28" width="36" height="14" rx="7" transform="rotate(-24)"/><rect x="10" y="-13" width="42" height="14" rx="7" transform="rotate(-8)"/><rect x="10" y="0" width="41" height="14" rx="7" transform="rotate(8)"/><rect x="8" y="12" width="34" height="13" rx="6.500" transform="rotate(24)"/><rect x="-24" y="-34" width="15" height="34" rx="7" transform="rotate(28)"/></g>',
         "thumb": '<rect x="-22" y="-18" width="46" height="40" rx="15"/><rect x="-14" y="-50" width="18" height="42" rx="9"/><path d="M4 -6h18M4 4h18M4 13h16" stroke="#0002" stroke-width="3" fill="none"/>'}[kind]
    return s + f'<g transform="translate({x} {y}) rotate({a})" fill="{skin}">{f}</g>'


# ---------- props: each around its own centre ----------
def book(c="#e11d48"):
    return f'<path d="M-92 -48q48 -22 92 0q44 -22 92 0v96q-48 -20 -92 2q-44 -22 -92 -2z" fill="{c}"/><path d="M-84 -56q44 -20 84 0q40 -20 84 0v90q-44 -18 -84 2q-40 -20 -84 -2z" fill="#fff"/><path d="M0 -56v92M-68 -38q30 -11 54 -3M-68 -18q30 -11 54 -3M-68 2q30 -11 54 -3M68 -38q-30 -11 -54 -3M68 -18q-30 -11 -54 -3M68 2q-30 -11 -54 -3" fill="none" stroke="#c3cbe0" stroke-width="5" stroke-linecap="round"/>'


def paper():
    return '<g transform="rotate(-3)"><rect x="-104" y="-72" width="208" height="150" rx="8" fill="#d7dcec"/><rect x="-98" y="-80" width="208" height="150" rx="8" fill="#fff"/><rect x="-84" y="-66" width="180" height="26" rx="5" fill="#dc2626"/><path d="M-72 -53h72M12 -53h70" stroke="#fff" stroke-width="7" stroke-linecap="round"/><rect x="-84" y="-28" width="78" height="56" rx="6" fill="#93c5fd"/><path d="M-84 28v-14l24 -20 20 16 14 -10 20 18v10z" fill="#2563eb"/><circle cx="-22" cy="-14" r="8" fill="#fde047"/><path d="M8 -20h84M8 -4h84M8 12h84M8 28h60M-84 44h176M-84 58h130" stroke="#aab3cc" stroke-width="6" stroke-linecap="round"/></g>'


def tea():
    return '<g class="float"><path d="M-14 -58q-12 -14 0 -28t0 -28M14 -56q-12 -14 0 -28t0 -28" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="7" stroke-linecap="round"/></g><path d="M38 -28q34 -4 30 24t-40 22" fill="none" stroke="#f8fafc" stroke-width="12"/><path d="M-46 -40h92l-10 74q-3 12 -16 12h-40q-13 0 -16 -12z" fill="#f8fafc"/><ellipse cy="-40" rx="46" ry="11" fill="#b45309"/><path d="M-38 -8h76l-4 26h-68z" fill="#ff8f12"/>'


def lens():
    return '<path d="M34 34l58 58" stroke="#7c2d12" stroke-width="24" stroke-linecap="round"/><path d="M34 34l20 20" stroke="#fbbf24" stroke-width="16"/><circle r="50" fill="#bfe8ff" fill-opacity=".55" stroke="#fbbf24" stroke-width="13"/><path d="M-30 -12q6 -22 28 -26" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round"/>'


def pencil(c="#fbbf24"):
    return f'<path d="M-90 -14h136l40 14 -40 14h-136z" fill="{c}"/><path d="M46 -14l40 14 -40 14z" fill="#fde7c3"/><path d="M70 -6l16 6 -16 6z" fill="#1f2937"/><path d="M-90 -5h136v10h-136z" fill="#0001"/><rect x="-112" y="-14" width="24" height="28" rx="8" fill="#fb7185"/><rect x="-92" y="-14" width="12" height="28" fill="#cbd5e1"/>'


def trophy():
    return '<path d="M-46 -52h-30q0 52 46 54M46 -52h30q0 52 -46 54" fill="none" stroke="#f59e0b" stroke-width="13"/><path d="M-52 -66h104q0 90 -36 100v24h-32v-24q-36 -10 -36 -100z" fill="#fbbf24"/><path d="M-36 -56h16q0 56 14 76q-28 -10 -30 -76z" fill="#fff" opacity=".45"/><rect x="-40" y="54" width="80" height="26" rx="6" fill="#92400e"/><path d="M0 -44l8 16 18 2 -13 13 3 18 -16 -8 -16 8 3 -18 -13 -13 18 -2z" fill="#fff"/>'


def bulb():
    return '<g stroke="#fde047" stroke-width="9" stroke-linecap="round"><path d="M0 -84v-22M58 -60l16 -16M-58 -60l-16 -16M82 -4h22M-82 -4h-22"/></g><path d="M0 -62a54 54 0 0 1 32 98q-8 8 -8 22h-48q0 -14 -8 -22a54 54 0 0 1 32 -98z" fill="#fde047"/><path d="M-26 -22q4 -20 24 -24" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M-22 66h44M-16 80h32" stroke="#94a3b8" stroke-width="11" stroke-linecap="round"/>'


def horn():
    return '<path d="M-64 -20h38l74 -46v132l-74 -46h-38q-16 0 -16 -20t16 -20z" fill="#ef4444"/><path d="M-26 -20l74 -46v40l-74 30z" fill="#fff" opacity=".25"/><path d="M-50 20h26l10 48h-26z" fill="#7f1d1d"/><ellipse cx="50" cy="0" rx="16" ry="66" fill="#fbbf24"/><g stroke="#fde047" stroke-width="10" stroke-linecap="round"><path d="M84 -34l30 -20M92 0h36M84 34l30 20"/></g>'


def bag():
    return '<path d="M-30 -46v-18q0 -14 14 -14h32q14 0 14 14v18" fill="none" stroke="#5b2a0c" stroke-width="12"/><rect x="-84" y="-48" width="168" height="112" rx="18" fill="#9a4a16"/><path d="M-84 -2q84 34 168 0v-28q0 -18 -18 -18h-132q-18 0 -18 18z" fill="#b8611f"/><rect x="-16" y="-4" width="32" height="28" rx="6" fill="#fbbf24"/>'


def dice(c="#fff", d="#dc2626"):
    return f'<path d="M-40 -22L0 -44L40 -22L0 0z" fill="{c}"/><path d="M-40 -22L0 0V46L-40 24z" fill="#dbe1f0"/><path d="M40 -22L0 0V46L40 24z" fill="#b9c2da"/><ellipse cy="-22" rx="9" ry="5.500" fill="{d}"/><g fill="{d}"><ellipse cx="-28" cy="-4" rx="4.500" ry="6"/><ellipse cx="-12" cy="28" rx="4.500" ry="6"/><ellipse cx="20" cy="12" rx="5" ry="7"/></g>'


def piece(c):
    return f'<path d="M-36 -36h24q-10 -26 12 -26t12 26h24v24q26 -10 26 12t-26 12v24h-24q10 -22 -12 -22t-12 22h-24v-24q22 10 22 -12t-22 -12z" fill="{c}"/><path d="M-28 -28h12" stroke="#fff" stroke-opacity=".7" stroke-width="6" stroke-linecap="round"/>'


def star(c="#fde047"):
    return f'<path d="M0 -40l12 25 27 4 -20 19 5 27 -24 -13 -24 13 5 -27 -20 -19 27 -4z" fill="{c}" stroke="{c}" stroke-width="7" stroke-linejoin="round"/>'


def clock(mood="wow"):
    """An alarm clock with a face, arms and legs."""
    return ('<path d="M-62 128l-26 42M62 128l26 42" stroke="#7f1d1d" stroke-width="16" stroke-linecap="round"/><ellipse cx="-96" cy="174" rx="30" ry="14" fill="#7f1d1d"/><ellipse cx="96" cy="174" rx="30" ry="14" fill="#7f1d1d"/>'
            '<path d="M-130 20q-50 -20 -52 -80M130 20q50 -20 52 -80" stroke="#7f1d1d" stroke-width="15" fill="none" stroke-linecap="round"/><circle cx="-182" cy="-66" r="19" fill="#fff"/><circle cx="182" cy="-66" r="19" fill="#fff"/>'
            '<g class="wave" style="transform-origin:0 0"><path d="M-104 -84a58 58 0 0 1 70 -46zM104 -84a58 58 0 0 0 -70 -46z" fill="#fbbf24"/><path d="M0 -136v-22" stroke="#7f1d1d" stroke-width="14" stroke-linecap="round"/><circle cy="-160" r="13" fill="#fbbf24"/></g>'
            '<circle r="138" fill="#ef4444"/><circle r="112" fill="#fffbeb"/><g stroke="#d6cba8" stroke-width="9" stroke-linecap="round"><path d="M0 -98v14M98 0h-14M0 98v-14M-98 0h14"/></g>'
            + eyes(-36, 36, -22, (0, 0), 1.05) + f'<path d="M-62 -66l44 14M62 -66l-44 14" stroke="#2a1a1f" stroke-width="9" stroke-linecap="round"/>' + mouth(0, 38, mood) + '<g fill="#fb923c" opacity=".5"><circle cx="-66" cy="22" r="15"/><circle cx="66" cy="22" r="15"/></g>')


# ---------- the four characters: box 400 x 460, cut off by the lower edge ----------
def poses(pose, col, skin=SK, w=40):
    """(behind the body, in front of the body)"""
    L, R = "M122 372", "M278 372"
    if pose == "think":
        return arm(L + "Q70 420 96 470", (60, col), (96, 474, "fist", 0), skin, w), arm(R + "Q338 440 292 420T236 316", (52, col), (236, 312, "point", -112), skin, w)
    if pose == "point":
        return "", arm(L + "Q70 400 26 352", (52, col), (20, 344, "point", 208), skin, w) + arm(R + "Q330 420 300 470", (60, col), (300, 474, "fist", 0), skin, w)
    if pose == "cheer":
        return arm(L + "Q46 330 42 238", (46, col), (40, 226, "open", -98), skin, w) + arm(R + "Q354 330 358 238", (46, col), (360, 226, "open", -78), skin, w), ""
    if pose == "wave":
        return "", f'<g class="wave" style="transform-origin:122px 372px">{arm(L + "Q44 350 46 246", (46, col), (46, 234, "open", -100), skin, w)}</g>' + arm(R + "Q330 420 300 470", (60, col), (300, 474, "fist", 0), skin, w)
    if pose == "thumb":
        return "", arm(L + "Q50 430 62 338", (50, col), (62, 326, "thumb", -6), skin, w) + arm(R + "Q330 420 300 470", (60, col), (300, 474, "fist", 0), skin, w)
    if pose == "hold":
        return "", arm(L + "Q80 440 116 424", (62, col), (118, 420, "fist", 0), skin, w) + arm(R + "Q320 440 284 424", (62, col), (282, 420, "fist", 0), skin, w)
    return "", ""


def torso(col, dark, extra=""):
    return f'<path d="M84 470q2 -118 74 -132h84q72 14 74 132z" fill="{col}"/><path d="M158 338q42 40 84 0l-10 -8h-64z" fill="{dark}"/>{extra}'


def child(kind, pose="wave", mood="open", say="grin", look=(-7, 2), prop=""):
    girl = kind == "girl"
    col, dark = ("#ec4899", "#be185d") if girl else ("#facc15", "#ca8a04")
    back, front = poses(pose, col)
    straps = '<path d="M140 346q-14 60 -8 124M260 346q14 60 8 124" stroke="#1d4ed8" stroke-width="24" fill="none"/>' if not girl else '<path d="M116 352q70 74 150 118h-46q-70 -34 -122 -88z" fill="#8b5cf6"/><path d="M118 356q66 70 142 112" stroke="#fde047" stroke-width="5" fill="none"/>'
    pack = '<rect x="96" y="330" width="208" height="150" rx="50" fill="#1e40af"/>' if not girl else ""
    s = back + pack
    if girl:
        s += (f'<path d="M96 180q-16 -150 104 -150t104 150q8 74 -16 100q-88 40 -176 0q-24 -26 -16 -100z" fill="{HAIR}"/>'
              '<g id="br">' + "".join(f'<ellipse cx="{x}" cy="{y}" rx="24" ry="22" fill="{c}"/>' for x, y, c in ((92, 262, HAIR), (84, 298, "#38242b"), (80, 334, HAIR), (308, 262, HAIR), (316, 298, "#38242b"), (320, 334, HAIR)))
              + f'<path d="M80 372l-14 34h28zM320 372l-14 34h28z" fill="{HAIR}"/><path d="M80 362l-32 -14v30zM80 362l32 -14v30zM320 362l-32 -14v30zM320 362l32 -14v30z" fill="#facc15"/><circle cx="80" cy="363" r="8" fill="#f59e0b"/><circle cx="320" cy="363" r="8" fill="#f59e0b"/></g>')
    s += f'<rect x="176" y="280" width="48" height="66" rx="20" fill="{SK2}"/>' + torso(col, dark, straps)
    s += f'<g class="nod" style="transform-origin:200px 300px"><circle cx="98" cy="200" r="24" fill="{SK}"/><circle cx="302" cy="200" r="24" fill="{SK}"/><circle cx="98" cy="200" r="11" fill="{SK2}"/><circle cx="302" cy="200" r="11" fill="{SK2}"/><path d="M100 176q0 -112 100 -112t100 112q0 128 -100 128t-100 -128z" fill="{SK}"/>'
    if girl:
        s += f'<path d="M96 184q-8 -132 104 -132t104 132q-22 -20 -34 -62q-52 30 -124 14q-20 20 -50 48z" fill="{HAIR}"/><path d="M130 88q30 -24 68 -26" stroke="#5b3d47" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="104" cy="230" r="8" fill="#fde047"/><circle cx="296" cy="230" r="8" fill="#fde047"/>'
    else:
        s += f'<path d="M94 186q-20 -78 26 -112q-6 -26 24 -20q18 -34 54 -14q30 -24 54 6q38 -4 36 36q34 32 16 104q-16 -18 -20 -54q-22 0 -40 -22q-12 20 -44 14q-10 18 -42 14q-22 20 -44 0q-16 20 -20 48z" fill="{HAIR}"/><path d="M146 74q22 -18 50 -14" stroke="#5b3d47" stroke-width="9" fill="none" stroke-linecap="round"/>'
    s += eyes(160, 240, 196, look, 1.08, mood)
    lift = 10 if say == "wow" else 0
    s += f'<path d="M136 {158 - lift}q22 -14 44 {-2 if pose != "think" else -14}M220 {156 - lift}q22 -12 44 2" stroke="{HAIR}" stroke-width="9" fill="none" stroke-linecap="round"/>'
    if girl and mood != "happy":
        s += '<path d="M134 180l-14 -8M136 192l-16 0M266 180l14 -8M264 192l16 0" stroke="#2a1a1f" stroke-width="5" stroke-linecap="round"/>'
    s += f'<path d="M194 226q8 8 14 0" stroke="{SK2}" stroke-width="7" fill="none" stroke-linecap="round"/><g fill="#ff7a6b" opacity=".42"><ellipse cx="128" cy="238" rx="19" ry="13"/><ellipse cx="272" cy="238" rx="19" ry="13"/></g>' + mouth(200, 252, say) + "</g>"
    return s + prop + front


def lion(pose="wave", mood="open", say="grin", look=(-7, 2), prop=""):
    g, d, col = "#fbbf53", "#f59e2e", "#2563eb"
    back, front = poses(pose, col, g, 46)
    mane = "".join(f'<ellipse cx="200" cy="66" rx="36" ry="46" fill="{"#b4500f" if k % 2 else "#c96318"}" transform="rotate({k * 360 / 14:.1f} 200 190)"/>' for k in range(14))
    s = back + '<path d="M318 470q70 -26 52 -96" stroke="' + d + '" stroke-width="18" fill="none" stroke-linecap="round"/><circle cx="368" cy="362" r="25" fill="#b4500f"/>'
    s += torso(col, "#1e3a8a", '<path d="M200 366l10 20 22 3 -16 16 4 22 -20 -10 -20 10 4 -22 -16 -16 22 -3z" fill="#fde047"/>')
    s += f'<g class="nod" style="transform-origin:200px 300px">{mane}<circle cx="200" cy="190" r="116" fill="#c96318"/><g fill="{g}"><circle cx="112" cy="96" r="32"/><circle cx="288" cy="96" r="32"/></g><circle cx="112" cy="97" r="17" fill="#f7a08a"/><circle cx="288" cy="97" r="17" fill="#f7a08a"/>'
    s += f'<path d="M96 190q0 -104 104 -104t104 104q0 108 -104 108t-104 -108z" fill="{g}"/><path d="M182 90q18 -20 36 0l-8 26h-20z" fill="{d}"/>'
    s += eyes(156, 244, 178, look, 1.1, mood, "#7c3f12")
    lift = 10 if say == "wow" else 0
    s += f'<path d="M134 {138 - lift}q20 -12 40 0M226 {138 - lift}q20 -12 40 0" stroke="#8a3d0c" stroke-width="10" fill="none" stroke-linecap="round"/>'
    s += '<ellipse cx="176" cy="242" rx="40" ry="33" fill="#fff4dc"/><ellipse cx="224" cy="242" rx="40" ry="33" fill="#fff4dc"/>' + mouth(200, 256, say)
    s += '<path d="M178 212q22 -10 44 0q-4 24 -22 26q-18 -2 -22 -26z" fill="#7a2d12"/><path d="M188 215q8 -4 15 -2" stroke="#fff" stroke-opacity=".6" stroke-width="5" stroke-linecap="round" fill="none"/><g fill="#d08a3a"><circle cx="152" cy="238" r="4"/><circle cx="160" cy="250" r="4"/><circle cx="248" cy="238" r="4"/><circle cx="240" cy="250" r="4"/></g></g>'
    return s + prop + front


def owl(pose="point", mood="open", say="", look=(-7, 2), prop=""):
    b, d = "#9a5b2e", "#74401c"
    wing = {"point": f'<path d="M102 316q-30 20 -96 8q14 62 104 74z" fill="{d}"/><path d="M12 326L-96 246" stroke="#fde7c3" stroke-width="12" stroke-linecap="round"/><circle cx="-98" cy="244" r="11" fill="#dc2626"/>',
            "cheer": f'<path d="M100 330q-70 -30 -72 -122q62 14 92 72zM300 330q70 -30 72 -122q-62 14 -92 72z" fill="{d}"/>'}.get(pose, f'<path d="M96 300q-52 70 -12 160q44 -40 44 -130z" fill="{d}"/>')
    if pose != "cheer":
        wing += f'<path d="M304 300q52 70 12 160q-44 -40 -44 -130z" fill="{d}"/>'
    s = f'<path d="M72 480q-26 -190 34 -300q94 -60 188 0q60 110 34 300z" fill="{b}"/><path d="M112 480q-10 -150 88 -160q98 10 88 160z" fill="#fbe3bf"/>'
    s += "".join(f'<path d="M{x - 15} {y}q15 18 30 0" stroke="#d9a866" stroke-width="7" fill="none" stroke-linecap="round"/>' for x, y in ((170, 366), (200, 360), (230, 366), (156, 398), (185, 394), (215, 394), (244, 398), (170, 430), (200, 428), (230, 430)))
    s += f'<g class="nod" style="transform-origin:200px 300px"><path d="M88 206q-10 -70 -2 -112q30 4 50 16q64 -26 128 0q20 -12 50 -16q8 42 -2 112q-2 98 -112 98t-112 -98z" fill="{b}"/>'
    s += '<circle cx="152" cy="204" r="56" fill="#fbe3bf"/><circle cx="248" cy="204" r="56" fill="#fbe3bf"/>' + eyes(154, 246, 204, look, 1.35, mood, "#d97706")
    s += '<g fill="none" stroke="#1e3a8a" stroke-width="11"><circle cx="152" cy="204" r="50"/><circle cx="248" cy="204" r="50"/></g><path d="M196 200q4 -6 8 0" stroke="#1e3a8a" stroke-width="11" fill="none"/><path d="M182 238q18 -12 36 0l-18 36z" fill="#ff9d1f"/><path d="M190 240q10 -6 20 0" stroke="#fff" stroke-opacity=".6" stroke-width="5" fill="none" stroke-linecap="round"/>'
    s += '<path d="M132 104q68 -30 136 0v26q-68 -26 -136 0z" fill="#0f172a"/><path d="M200 32l128 46 -128 46 -128 -46z" fill="#1e293b"/><path d="M200 78l96 22v44" stroke="#fbbf24" stroke-width="7" fill="none"/><path d="M286 142h20l6 34h-32z" fill="#fbbf24"/></g>'
    return s + prop + wing


WHO = {"boy": lambda **k: child("boy", **k), "girl": lambda **k: child("girl", **k), "lion": lion, "owl": owl}


# ---------- scenes: 1200 x 600 ----------
def grad(i, a, b, c=None):
    return f'<linearGradient id="{i}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="{a}"/>' + (f'<stop offset=".55" stop-color="{b}"/><stop offset="1" stop-color="{c}"/>' if c else f'<stop offset="1" stop-color="{b}"/>') + "</linearGradient>"


def cloud(x, y, s=1, o=.95):
    return f'<g class="drift" transform="translate({x} {y}) scale({s})" fill="#fff" opacity="{o}"><ellipse cx="0" cy="0" rx="62" ry="26"/><circle cx="-20" cy="-18" r="28"/><circle cx="18" cy="-26" r="34"/></g>'


def confetti(seed, n=26, y2=600):
    import random
    r, o = random.Random(seed), ""
    for _ in range(n):
        x, y, c = r.randrange(1200), r.randrange(y2), r.choice(["#fde047", "#fb7185", "#60a5fa", "#4ade80", "#fff", "#c084fc"])
        o += r.choice([f'<rect x="{x}" y="{y}" width="18" height="9" rx="3" fill="{c}" transform="rotate({r.randrange(180)} {x} {y})"/>', f'<circle cx="{x}" cy="{y}" r="6" fill="{c}"/>', f'<path d="M{x} {y}q8 -14 16 0t16 0" stroke="{c}" stroke-width="5" fill="none" stroke-linecap="round"/>'])
    return f'<g opacity=".85">{o}</g>'


def scene(kind, day):
    v = day % 3
    if kind == "morning":
        sky = [("#38bdf8", "#bae6fd", "#fef3c7"), ("#fb923c", "#fdba74", "#fef08a"), ("#60a5fa", "#c4b5fd", "#fbcfe8")][v]
        hill = [("#4ade80", "#16a34a", "#15803d"), ("#a3e635", "#65a30d", "#4d7c0f"), ("#34d399", "#059669", "#047857")][v]
        rays = "".join(f'<path d="M0 0L-26 -900L26 -900z" transform="rotate({a})" fill="#fff" opacity=".13"/>' for a in range(0, 360, 24))
        sun = f'<g transform="translate(975 150)">{rays}<circle r="92" fill="#fde047"/><circle r="92" fill="none" stroke="#fbbf24" stroke-width="10"/></g>'
        birds = '<path d="M700 60q12 -14 24 0q12 -14 24 0M770 96q9 -11 18 0q9 -11 18 0" fill="none" stroke="#1e3a8a" stroke-width="6" stroke-linecap="round"/>'
        return f'<defs>{grad("s", *sky)}</defs><rect width="1200" height="600" fill="url(#s)"/>{sun}{cloud(80, 90, 1.1)}{cloud(640, 60, .8, .8)}{birds}<path d="M0 470q220 -120 470 -20t430 -40t300 30v160H0z" fill="{hill[0]}"/><path d="M0 540q300 -90 620 -20t580 -50v130H0z" fill="{hill[1]}"/><g fill="{hill[2]}"><circle cx="740" cy="470" r="26"/><circle cx="764" cy="452" r="32"/><circle cx="792" cy="472" r="26"/><rect x="759" y="470" width="12" height="44" fill="#92400e"/></g>'
    if kind == "game":
        c = [("#14b8a6", "#0e7490"), ("#8b5cf6", "#6d28d9"), ("#f97316", "#db2777")][v]
        rays = "".join(f'<path d="M0 0L-62 -1100L62 -1100z" transform="rotate({a})" fill="#fff" opacity=".1"/>' for a in range(0, 360, 20))
        return f'<defs>{grad("s", *c)}</defs><rect width="1200" height="600" fill="url(#s)"/><g transform="translate(985 330)">{rays}</g>{confetti(day, 30)}<ellipse cx="985" cy="600" rx="300" ry="52" fill="#0003"/>'
    if kind == "night":
        c = [("#1e1b4b", "#4338ca", "#a855f7"), ("#0f172a", "#1d4ed8", "#0ea5e9"), ("#3b0764", "#9d174d", "#f97316")][v]
        import random
        r = random.Random(day)
        stars = "".join(f'<circle cx="{r.randrange(1200)}" cy="{r.randrange(330)}" r="{r.choice([2.5, 3.5, 5])}" fill="#fff" opacity="{r.choice([.5, .8, 1])}"/>' for _ in range(46))
        city = "".join(f'<rect x="{x}" y="{600 - h}" width="{w}" height="{h}" fill="#0b1030" opacity=".45"/>' + "".join(f'<rect x="{x + 14 + 26 * i}" y="{600 - h + 18 + 30 * j}" width="12" height="15" fill="#fde047" opacity="{.85 if (i * 7 + j * 5 + x) % 3 else .15}"/>' for i in range((w - 14) // 26) for j in range((h - 20) // 30)) for x, w, h in ((0, 96, 130), (104, 70, 190), (182, 110, 110), (300, 80, 160), (388, 120, 96), (516, 74, 176), (598, 104, 120), (710, 84, 200), (802, 100, 140), (910, 80, 180), (998, 104, 120), (1110, 90, 170)))
        return f'<defs>{grad("s", *c)}</defs><rect width="1200" height="600" fill="url(#s)"/>{stars}<g transform="translate(-128 -10)"><circle cx="1090" cy="100" r="62" fill="#fef3c7"/><circle cx="1066" cy="86" r="11" fill="#fde68a"/><circle cx="1106" cy="122" r="15" fill="#fde68a"/></g>{city}'
    return f'<defs>{grad("s", "#fb923c", "#dc2626", "#7f1d1d")}</defs><rect width="1200" height="600" fill="url(#s)"/>' + "".join(f'<path d="M985 320L{985 + 1300 * math.cos(a / 16 * math.pi):.0f} {320 + 1300 * math.sin(a / 16 * math.pi):.0f}L{985 + 1300 * math.cos((a + 1) / 16 * math.pi):.0f} {320 + 1300 * math.sin((a + 1) / 16 * math.pi):.0f}z" fill="#fff" opacity=".09"/>' for a in range(0, 32, 2))
