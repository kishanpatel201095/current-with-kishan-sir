#!/usr/bin/env python3
"""Current With Kishan Sir: builds and sends the four daily notifications, each with its own picture, and a reminder 10 minutes before a live test.

  python3 tools/notify.py plan [DATE] [--out DIR]     only build the day's plan and pictures (default folder: n/)
  python3 tools/notify.py run morning|jobs|game|night|live   what the workflow does: wait, build, put online, send on time
  python3 tools/notify.py once                         one message beside the daily ones (tools/once.json), started by putting that file online
  python3 tools/notify.py check                        ask Google to check key and message; nothing is delivered

07:00 morning  only current affairs: "have you seen today's?", with a question from the day's news (Sunday: the week's 5 most important stories)
11:00 jobs     new recruitment: the last day of a big one, else the day's new ones, else a new call letter / result / answer key, else one closing soon, else the day's test
17:00 game     a GK puzzle from the game zone; opening it asks the same puzzle in the app
21:00 night    something to try: a quick quiz of 10 questions from one subject, the day's test, or a mock test (left out while a live test is running)
A day with a live test (maha/config.json): at 11:00 "tonight at 9", 10 minutes before the start "it starts in 10 minutes", and a minute after the result opens "your rank is here".
A big recruitment that closes tomorrow then goes out at 17:00 in place of the game.

n/plan.json holds the day's messages, the puzzle, the quiz and the week's stories. The app reads it when a notification is opened
(links #puzzle, #daytest, #week, #quiz; app version 1.0 accepts only links of letters). Pictures stay in n/ for a few days.
Everything is chosen by the date, so the same day always gives the same plan, and texts and puzzles do not repeat for weeks.
It sends through Firebase Cloud Messaging when the environment variable FIREBASE_SERVICE_ACCOUNT holds the
service-account JSON. Without it nothing is sent. All text comes from files in this repository; nothing here is secret.
"""
import datetime, json, math, os, random, re, subprocess, sys, time
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
SITE, RAW = "https://current.teachingkishan.com/", "https://raw.githubusercontent.com/kishanpatel201095/current-with-kishan-sir/main/"
IST = ZoneInfo("Asia/Kolkata")
AT = {"morning": (7, 0), "jobs": (11, 0), "game": (17, 0), "night": (21, 0)}
# Which run looks after the reminders of live tests: (from, to) as minutes of the day. The extra run "live" only fills the long gap of the afternoon.
WATCH = {"morning": (385, 625), "jobs": (625, 840), "live": (840, 985), "game": (985, 1225), "night": (1225, 1440)}
LIVE_MIN = 10        # minutes before the start of a live test
RES_MIN = 1          # minutes after its result opens
LEAD_MIN = 14        # the plan is built and put online this many minutes before the time
KEEP_DAYS = 4
GU_MONTH = ["જાન્યુઆરી", "ફેબ્રુઆરી", "માર્ચ", "એપ્રિલ", "મે", "જૂન", "જુલાઈ", "ઓગસ્ટ", "સપ્ટેમ્બર", "ઓક્ટોબર", "નવેમ્બર", "ડિસેમ્બર"]

TITLES = {
    "morning": ["☀️ આજનું Current Affairs જોયું?", "🎯 આજનો આ પ્રશ્ન આવડે છે?", "☕ ચા સાથે Current Affairs થઈ જાય?", "📰 આજના સમાચાર આવી ગયા છે", "📚 દિવસની શરૂઆત GK થી કરો",
                "💡 આજનું Current Affairs ચૂકી ન જતા", "🔥 તમારી સ્ટ્રીક ચાલુ રાખો", "⏰ આજનું Current Affairs તૈયાર છે", "🚀 આજની તૈયારી અહીંથી શરૂ કરો", "✍️ આજે પરીક્ષા માટે શું નવું છે?"],
    "jobs": ["💼 આજની નવી ભરતી આવી ગઈ", "🆕 નવી સરકારી ભરતી જોઈ?", "📢 નવી ભરતી: તમારા માટે છે?", "🎯 તમારી લાયકાતની ભરતી શોધો", "✍️ ફોર્મ ભરવાનું ચૂકી ન જતા"],
    "game": ["🎮 કંટાળો આવ્યો? GK ગેમ રમો!", "🧠 2 મિનિટ મગજ કસીએ?", "☕ સાંજની ચા સાથે એક કોયડો?", "🎲 વાંચીને થાક્યા? હવે રમીએ", "🧩 આજનો GK કોયડો આવી ગયો",
             "⚡ સાંજનો ઝડપી GK કોયડો", "🙌 થોડો બ્રેક લો, GK ગેમ રમો", "🤔 આનો જવાબ આવડે છે?", "🏆 ગેમ ઝોનમાં આજે કેટલા સ્ટાર?", "👀 ધ્યાનથી જુઓ અને જવાબ આપો"],
    "night": ["🎯 આજની Test આપી?", "✅ આજે વાંચેલું કેટલું યાદ છે?", "💪 આજની તૈયારી ચકાસી લો", "🤓 જવાબ A, B, C કે D?", "🏁 દિવસ પૂરો કરો એક Test થી",
              "📊 આજની Test માં કેટલા ગુણ આવશે?", "🌙 સૂતાં પહેલાં રિવિઝન કરી લઈએ?", "⏱️ થોડી મિનિટમાં આજનું રિવિઝન", "📝 આજની Test તૈયાર છે", "🔁 એક વાર ફરી યાદ કરી લો"],
    "quiz": ["🌙 રાત્રિ ક્વિઝ: {}ના 10 પ્રશ્ન", "⚡ 10 પ્રશ્ન, 8 મિનિટ: {}", "🏆 {}: 10 માંથી કેટલા આવડે?", "🦉 સૂતાં પહેલાં {}ના 10 પ્રશ્ન"],
}
ASK = ["શરૂઆત આ પ્રશ્નથી કરો.", "આનો જવાબ અંદર છે.", "આ પ્રશ્ન પરીક્ષામાં આવી શકે.", "જવાબ જાણવા એપ ખોલો."]
WEEK_GAMES = ["map", "who", "india", "odd", "sort", "who", "odd"]


def load(path):
    try:
        with open(os.path.join(ROOT, path), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def cut(text, n):
    text = " ".join(str(text or "").split())
    return text if len(text) <= n else text[: n - 1].rstrip() + "…"


def gdate(d):
    return f"{d.day} {GU_MONTH[d.month - 1]}"


def turn(name, size, n):
    """The n-th item of a fixed shuffled order: everything comes once before anything repeats."""
    order = list(range(size))
    random.Random(f"{name}-{n // size}").shuffle(order)
    return order[n % size]


def edition(d):
    ca = load(f"ca/{d.isoformat()}.json") or {}
    return [i for i in ca.get("items", []) if isinstance(i, dict) and i.get("title")], [q for q in ca.get("test", []) if isinstance(q, dict) and len(q.get("o", [])) == 4]


def before(path, hours=20):
    """A data file as it was about a day ago, read from git history (None if there is no older version)."""
    try:
        sha = subprocess.run(["git", "-C", ROOT, "log", f"--before={hours} hours ago", "-1", "--format=%H", "--", path],
                             capture_output=True, text=True, timeout=30).stdout.strip()
        if not sha:
            return None
        old = subprocess.run(["git", "-C", ROOT, "show", f"{sha}:{path}"], capture_output=True, text=True, timeout=30).stdout
        return json.loads(old)
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def games():
    """The game zone's own content (games.js, india.js), read with node."""
    js = ('global.TK={bank:[]};const fs=require("fs");for(const f of["games.js","india.js"])try{(0,eval)(fs.readFileSync(process.argv[1]+"/"+f,"utf8"))}catch(e){}'
          'console.log(JSON.stringify({g:TK.games,i:TK.india}))')
    return json.loads(subprocess.run(["node", "-e", js, ROOT], capture_output=True, text=True, timeout=60, check=True).stdout)


# ---------- the three messages: each returns (message, picture) or None ----------

def week_items(today):
    """Up to 5 of the last 7 days' most important stories: the newest days first, one a day, mixed over the scopes."""
    days, used, out = [], {}, []
    for k in range(7):
        d = today - datetime.timedelta(days=k)
        days.append((d, [i for i in edition(d)[0] if i.get("top")]))
    while len(out) < 5 and any(v for _, v in days):
        for d, tops in days:
            if tops and len(out) < 5:
                it = min(tops, key=lambda i: used.get(i.get("scope"), 0))
                tops.remove(it)
                used[it.get("scope")] = used.get(it.get("scope"), 0) + 1
                out.append({"d": d.isoformat(), "it": it})
    return out


def morning(today, n):
    items, _ = edition(today)
    if not items:
        return None
    if today.weekday() == 6:
        week = week_items(today)
        if len(week) == 5:
            return ({"topic": "ca", "link": "#week", "title": "⭐ આ અઠવાડિયાના 5 સૌથી મહત્વના સમાચાર", "body": "રવિવારનું રિવિઝન: 5 સમાચાર, મુદ્દા અને GK સાથે એક જ જગ્યાએ."},
                    {"type": "week", "tag": f"રવિવાર, {gdate(today)}", "go": "પાંચેય વાંચો", "list": [cut(x["it"]["title"], 78) for x in week]})
    title = TITLES["morning"][n % 10]
    qa = [(str(i["qa"][0][0]), str(i["qa"][0][1])) for i in items if i.get("top") and i.get("qa")]
    qa = sorted((q for q in qa if q[1] not in q[0] and len(q[0]) <= 120), key=lambda q: len(q[0]))[:3]
    lead = f"{len(items)} નવા સમાચાર તૈયાર છે. "
    if qa:
        q = qa[n % len(qa)]
        return ({"topic": "ca", "link": "#ca", "title": title, "body": lead + ASK[n % 4]},
                {"type": "ask", "tag": f"{gdate(today)} · Current Affairs", "go": "જવાબ એપમાં વાંચો", "q": q[0], "answer": q[1]})
    return ({"topic": "ca", "link": "#ca", "title": title, "body": lead + cut(items[0]["title"], 110)},
            {"type": "ask", "tag": f"{gdate(today)} · Current Affairs", "go": "એપમાં વાંચો", "q": cut(items[0]["title"], 120), "answer": ""})


def puzzle(n):
    """The afternoon's puzzle: {g: game in the app, q, o, a, e} and its picture."""
    data, kind, week = games(), WEEK_GAMES[n % 7], n // 7
    g, rnd = data["g"], random.Random(f"puzzle-{n}")

    def mixed(right, wrong):
        o = [right] + wrong
        rnd.shuffle(o)
        return o, o.index(right)
    if kind in ("map", "india"):
        state = kind == "india"
        m = data["i"]["map"] if state else g["map"]
        ask = [k for k in range(30) if k not in (21, 22)] if state else list(range(len(m)))   # the 28 states, not the union territories
        i = ask[turn(kind, len(ask), week)]
        o, a = mixed(m[i][0], [m[k][0] for k in rnd.sample([k for k in ask if k != i], 3)])
        q = "લાલ રંગનું આ કયું રાજ્ય છે?" if state else "લાલ રંગનો આ કયો જિલ્લો છે?"
        known = [x.lstrip("!") for x in (m[i][2].get("P", []) if state else m[i][2])][:3]
        why = f"{'રાજધાની' if state else 'મુખ્ય મથક'}: {m[i][1]}." + (f" જાણીતું: {', '.join(known)}." if known else "")
        return ({"g": "in" if state else "mp", "type": "map", "q": q, "o": o, "a": a, "e": why, "hot": i},
                {"type": "map", "tag": "GK ગેમ", "go": "રમીને જવાબ આપો", "q": q, "hot": i, "h": data["i"]["h"] if state else g["mapH"], "paths": [x[3] for x in m]},
                "આ રાજ્ય ઓળખી બતાવો." if state else "આ જિલ્લો ઓળખી બતાવો.")
    if kind == "who":
        w = g["who"][turn("who", len(g["who"]), week * 2 + (n % 7 > 3))]
        name = [x for x in re.split(r"[\s()]+", w[1]) if len(x) > 2]
        clues = [c for c in w[3] if not any(x in c for x in name)]
        clues = [clues[k] for k in sorted({1 % len(clues), 2 % len(clues), 3 % len(clues)})][:3]
        o, a = mixed(w[1], list(w[2]))
        return ({"g": "wh", "type": "who", "q": "હું કોણ?", "list": clues, "o": o, "a": a, "e": w[3][-1]},
                {"type": "who", "tag": f"GK ગેમ · {w[0]}", "go": "રમીને જવાબ આપો", "q": "હું કોણ?", "list": clues}, "સંકેત વાંચો અને ઓળખો.")
    if kind == "odd":
        x = g["odd"][turn("odd", len(g["odd"]), week * 2 + (n % 7 > 3))]
        o, a = mixed(x[0][x[1]], [v for k, v in enumerate(x[0]) if k != x[1]])
        q = "આ ચારમાંથી કયું અલગ છે?"
        return ({"g": "od", "type": "odd", "q": q, "o": o, "a": a, "e": x[2]}, {"type": "odd", "tag": "GK ગેમ", "go": "રમીને જવાબ આપો", "q": q, "o": o}, "ત્રણ સરખાં છે, એક અલગ પડે છે.")
    s = g["sort"][turn("sort", len(g["sort"]), week)]
    a = rnd.randrange(2)
    x = rnd.choice(s[3 + a])
    return ({"g": "so", "type": "sort", "q": x, "sub": s[0], "o": [s[1], s[2]], "a": a, "e": ""},
            {"type": "sort", "tag": f"GK ગેમ · {s[0]}", "go": "રમીને જવાબ આપો", "q": x, "o": [s[1], s[2]]}, "આ કયા ખાનામાં આવે? જવાબ આપો.")


def game(today, n):
    p, art, line = puzzle(n)
    return ({"topic": "bharti", "link": "#puzzle", "title": TITLES["game"][n % 10], "body": line + " ફક્ત 2 મિનિટ."}, art, p)


def closing(jobs, today):
    """A recruitment with 20 or more posts whose last date is tomorrow; the one with the most posts.
    Left out: walk-in interviews, posts only for serving employees and posts that ask for work experience (most students cannot apply)."""
    out = []
    for j in jobs:
        vac = int("".join(c for c in str(j.get("vac", "")) if c.isdigit()) or 0)
        if j.get("last") == (today + datetime.timedelta(days=1)).isoformat() and vac >= 20 and j.get("official") and "વોક-ઇન" not in str(j.get("mode")) and "svc" not in (j.get("edu") or []) and "અનુભવ" not in str(j.get("qual")) + str(j.get("title")):
            out.append((vac, j))
    return max(out, key=lambda x: x[0]) if out else None


def org(j, n=44):
    """The short name of an organisation: what stands in brackets behind it, else its name."""
    m = re.search(r"\(([A-Z][A-Za-z&. -]{1,14})\)", str(j["org"]))
    return m[1] if m and len(str(j["org"])) > n else cut(str(j["org"]) if len(str(j["org"])) <= n else str(j["org"]).split(",")[0], n)


def jobs(today, n, asked=""):
    """11:00: recruitment, results or, when there is nothing new, the day's test."""
    items = lambda f, k: [j for j in (load(f) or {}).get(k, []) if isinstance(j, dict) and j.get("org") and j.get("title")]
    J, iso = items("jobs.json", "jobs"), today.isoformat()
    last = closing(J, today)
    if last:
        vac, j = last
        day = gdate(today + datetime.timedelta(days=1))
        return ({"topic": "bharti", "link": "#bharti", "title": cut(f"⏳ કાલે છેલ્લી તારીખ: {j['org']}", 65), "body": cut(f"{j['title']} · {vac} જગ્યા. અરજી બાકી હોય તો આજે જ કરી દો.", 150)},
                {"type": "last", "tag": f"ભરતી · છેલ્લી તારીખ {day}", "go": "વિગત જુઓ", "q": cut(f"{j['org']}: {j['title']}", 110), "sub": f"{vac} જગ્યા. અરજી પહેલાં સત્તાવાર જાહેરાત જોઈ લો."})
    vac = lambda j: int("".join(c for c in str(j.get("vac", "")) if c.isdigit()) or 0)
    fresh = lambda f, k: (lambda old: [] if old is None else [j for j in items(f, k) if j.get("id") not in {o.get("id") for o in old.get(k, []) if isinstance(o, dict)}])(before(f))
    new = sorted((j for j in fresh("jobs.json", "jobs") if "svc" not in (j.get("edu") or []) and (not j.get("last") or j["last"] >= iso)), key=lambda j: -vac(j) * (4 if j.get("scope") == "gujarat" else 1))
    if new:
        top = new[:3]
        line = ", ".join(org(j, 30) for j in top) + (f" અને બીજી {len(new) - 3}" if len(new) > 3 else "")
        return ({"topic": "bharti", "link": "#bharti", "title": TITLES["jobs"][n % 5], "body": cut(f"આજે {len(new)} નવી ભરતી: {line}.", 150)},
                {"type": "jobs", "tag": f"{gdate(today)} · નવી ભરતી", "go": "બધી ભરતી જુઓ", "n": len(new), "list": [[org(j), cut(j["title"], 46), f"{vac(j)} જગ્યા" if vac(j) else ""] for j in top]})
    news = [u for u in fresh("updates.json", "items") if u.get("tag")]
    if news:
        u = min(news, key=lambda u: (u.get("scope") != "gujarat", len(u["title"])))
        more = f" અને બીજા {len(news) - 1} અપડેટ" if len(news) > 1 else ""
        return ({"topic": "bharti", "link": "#updates", "title": cut(f"📢 {u['tag']}: {org(u, 34)}", 65), "body": cut(f"{u['title']}{more}. વિગત એપમાં જુઓ.", 150)},
                {"type": "ask", "tag": f"{gdate(today)} · {u['tag']}", "go": "વિગત જુઓ", "q": cut(f"{org(u, 60)}: {u['title']}", 110), "prop": "horn"})
    soon = [j for j in J if iso < str(j.get("last") or "") <= (today + datetime.timedelta(days=4)).isoformat() and vac(j) >= 10 and "svc" not in (j.get("edu") or []) and "વોક-ઇન" not in str(j.get("mode"))]
    if soon:
        soon.sort(key=lambda j: -vac(j))
        return ({"topic": "bharti", "link": "#bharti", "title": f"⏰ {len(soon)} ભરતીની છેલ્લી તારીખ નજીક છે", "body": cut(", ".join(org(j, 30) for j in soon[:3]) + ". ફોર્મ બાકી હોય તો ભરી દો.", 150)},
                {"type": "jobs", "tag": "ભરતી · છેલ્લી તારીખ નજીક", "go": "બધી ભરતી જુઓ", "n": len(soon), "list": [[org(j), cut(j["title"], 46), "છેલ્લી તારીખ " + gdate(datetime.date.fromisoformat(j["last"]))] for j in soon[:3]]})
    return daytest(today, n, asked)


def daytest(today, n, asked=""):
    title = TITLES["night"][n % 10]
    _, test = edition(today)
    pick = [k for k, q in enumerate(test) if q["o"][q["a"]] != asked and len(q["q"]) <= 130 and max(len(str(x)) for x in q["o"]) <= 26]
    if pick:
        pick = sorted(pick, key=lambda k: len(test[k]["q"]) + sum(len(str(x)) for x in test[k]["o"]))[:4]
        k = pick[n % len(pick)]
        return ({"topic": "test", "link": "#daytest", "title": title, "body": f"{len(test)} પ્રશ્નો, આશરે {math.ceil(len(test) * 45 / 60)} મિનિટ. વાંચેલું કેટલું યાદ છે તે જુઓ."},
                {"type": "test", "tag": f"{gdate(today)}ની Test", "q": test[k]["q"], "o": test[k]["o"], "n": k})
    return ({"topic": "test", "link": "#mcq", "title": title, "body": "વિષય પસંદ કરો અને 25 પ્રશ્નની MCQ Test આપો."},
            {"type": "ask", "tag": "MCQ Test", "go": "Test શરૂ કરો", "cls": "e", "q": "આજે કયા વિષયની Test આપશો?"})


def quiz(today, n):
    """10 questions of one subject, another subject every time; the app asks the same ones (#quiz), the one of the picture first."""
    subs = [x for x in (load("mcq/index.json") or {}).get("subjects", []) if x.get("file")]
    if not subs:
        return None
    k = n // 7 * 3 + {0: 0, 2: 1, 4: 2}.get(today.weekday(), 0)
    sub, rnd = subs[turn("quizsub", len(subs), k)], random.Random(f"quiz-{today}")
    qs = [q for t in (load(sub["file"]) or {}).get("tests", []) for q in t.get("q", []) if len(q) >= 4 and len(q[1]) == 4]
    show = [q for q in qs if len(q[0]) <= 100 and max(len(str(x)) for x in q[1]) <= 24 and "\n" not in q[0]]
    if len(qs) < 10 or not show:
        return None
    first = rnd.choice(show)
    ten = [first] + rnd.sample([q for q in qs if q[0] != first[0]], 9)
    t = TITLES["quiz"][k % 4].format(sub["name"])
    return ({"topic": "test", "link": "#quiz", "title": cut(t, 65), "body": "પહેલો પ્રશ્ન ફોટામાં છે. 10 પ્રશ્ન, 8 મિનિટ, જવાબ સમજૂતી સાથે."},
            {"type": "test", "tag": f"રાત્રિ ક્વિઝ · {sub['name']}", "q": first[0], "o": first[1]}, {"sub": sub["name"], "qs": [q[:4] for q in ten]})


def live_tests(today):
    """The live tests of the day: [(start, event)]"""
    out = []
    for ev in (load("maha/config.json") or {}).get("events", []):
        try:
            t = datetime.datetime.fromisoformat(ev["start"]).astimezone(IST)
        except (KeyError, ValueError, TypeError):
            continue
        if t.date() == today and ev.get("title") and ev.get("min"):
            out.append((t, ev))
    return sorted(out, key=lambda x: x[0]) if (load("maha/config.json") or {}).get("on") else []


def clock(t):
    h = t.hour
    return ("સવારે" if h < 12 else "બપોરે" if h < 16 else "સાંજે" if h < 20 else "રાત્રે") + f" {(h + 11) % 12 + 1}:{t.minute:02d}"


def keep(name):
    """The number of a test is never alone on a line of the picture"""
    return re.sub(r" (\S+) (\d+)$", "\u00a0\\1\u00a0\\2", name)


def live(t, ev):
    name = " ".join(str(ev["title"]).split())
    return ({"topic": "test", "link": "#maha", "title": cut(f"🔴 {LIVE_MIN} મિનિટમાં LIVE: {name}", 70), "body": f"{clock(t)} વાગ્યે શરૂ થશે. {ev.get('n', '')} પ્રશ્ન, {ev['min']} મિનિટ, Free. એપ ખોલીને તૈયાર રહો!",
             "at": (t - datetime.timedelta(minutes=LIVE_MIN)).isoformat(), "ttl": min(3600, int(ev["min"]) * 60 // 2)},
            {"type": "live", "tag": "LIVE મોક ટેસ્ટ", "go": "તૈયાર છું", "q": keep(name), "sub": f"{clock(t)} વાગ્યે શરૂ", "sub2": f"{ev.get('n', '')} પ્રશ્ન · {ev['min']} મિનિટ · Free"})


def tonight(t, ev):
    name = " ".join(str(ev["title"]).split())
    when = ("આજે " + clock(t)).replace("આજે સવારે", "આજે")
    return ({"topic": "test", "link": "#maha", "title": cut(f"🔔 {when} વાગ્યે LIVE: {name}", 75), "body": f"આખું ગુજરાત એકસાથે આપશે. {ev.get('n', '')} પ્રશ્ન, {ev['min']} મિનિટ, Free. જાણો ગુજરાતમાં તમારો રેન્ક."},
            {"type": "live", "tag": "આજે LIVE મોક ટેસ્ટ", "go": "વિગત જુઓ", "q": keep(name), "sub": f"{when} વાગ્યે", "sub2": f"{ev.get('n', '')} પ્રશ્ન · {ev['min']} મિનિટ · Free", "scene": "morning"})


def result(t, ev):
    """For everybody, so without the names of the first three: they are shown only inside the app."""
    name = " ".join(str(ev["title"]).split())
    return ({"topic": "test", "link": "#maha", "title": cut(f"🏆 પરિણામ આવી ગયું: {name}", 70), "body": "ગુજરાતમાં તમારો રેન્ક કેટલો? પહેલા 3 કોણ? જવાબ અને સમજૂતી પણ જુઓ.",
             "at": (t + datetime.timedelta(minutes=int(ev["res"]) + RES_MIN)).isoformat(), "ttl": 32400},
            {"type": "result", "tag": name, "go": "રેન્ક જુઓ", "q": "પરિણામ આવી ગયું!", "sub": "તમારો રેન્ક કેટલો?", "sub2": "પહેલા 3 કોણ છે તે પણ જુઓ"})


def extras(today):
    """What belongs to the live tests of the day: [(name, letter of the picture, time, message and picture)]"""
    out = []
    for k, (t, ev) in enumerate(live_tests(today)):
        out.append((f"live{k}", f"l{k}", live(t, ev)))
        end = t + datetime.timedelta(minutes=int(ev["res"]) + RES_MIN) if ev.get("res") else None
        if end and end.date() == today and end.hour < 23:     # a result after 23:00 wakes nobody up: it waits in the app until the morning
            out.append((f"result{k}", f"r{k}", result(t, ev)))
    return [(a, b, datetime.datetime.fromisoformat(x[0]["at"]), x) for a, b, x in out]


def night(today, n, asked=""):
    at = datetime.datetime.combine(today, datetime.time(*AT["night"]), IST)
    if any(t <= at < t + datetime.timedelta(minutes=int(ev.get("res") or ev["min"])) for t, ev in live_tests(today)):
        return None                                           # a live test is running: nobody is called away from it
    if today.weekday() == 3:
        c = load("maha/config.json") or {}
        P = [(g["name"], p) for g in c.get("mocks", []) for p in g.get("papers", []) if g.get("name") and p.get("title")] if c.get("on") else []
        if P:
            g, m = P[n // 7 % len(P)]
            soon = next((f" LIVE ટેસ્ટ {gdate(t)}એ {clock(t)} વાગ્યે." for d in range(1, 4) for t, _ in live_tests(today + datetime.timedelta(days=d))), "")
            name = " ".join(m["title"].split())
            return ({"topic": "test", "link": "#test", "title": cut(f"📝 {name} આપી?", 65), "body": f"{m['n']} પ્રશ્ન, {m['min']} મિનિટ. સાચી પરીક્ષા જેવી તૈયારી.{soon}"},
                    {"type": "live", "tag": f"મોક ટેસ્ટ · {g}", "go": "ટેસ્ટ આપો", "q": name, "sub": "ગમે ત્યારે આપો", "sub2": f"{m['n']} પ્રશ્ન · {m['min']} મિનિટ · Free"})
    return (quiz(today, n) if today.weekday() in (0, 2, 4) else None) or daytest(today, n, asked)


def plan(today, out=None):
    """Builds n/plan.json and the pictures of the day. A picture that cannot be drawn is left out; the text still goes."""
    from notify_art import draw
    out = out or os.path.join(ROOT, "n")
    os.makedirs(out, exist_ok=True)
    n = today.toordinal()
    m = morning(today, n)
    asked = m[1].get("answer", "") if m else ""
    j, g, e = jobs(today, n, asked), game(today, n), night(today, n, asked)
    soon = [x for x in live_tests(today) if x[0].hour * 60 + x[0].minute >= 690]
    if soon:
        if j[1]["type"] == "last":
            g = (j[0], j[1], g[2])                            # it closes tomorrow: it takes the place of the game
        j = tonight(*soon[0])
        for t, ev in soon[1:]:                                # a second live test on the same day
            j[0]["body"] += f" {clock(t)} વાગ્યે {' '.join(str(ev['title']).split())} પણ LIVE."
    if j[1]["type"] == "test" and e and e[0]["link"] == "#daytest":
        e = quiz(today, n) or e                               # never the same test twice a day
    five = datetime.datetime.combine(today, datetime.time(*AT["game"]), IST)
    if any(t <= five < t + datetime.timedelta(minutes=int(ev["min"])) for t, ev in live_tests(today)):   # nobody is disturbed during a live test
        if g[1]["type"] == "last":
            e = g[:2]                                         # the job that closes tomorrow waits until 21:00
        g = (None, None, g[2])
    p = {"date": today.isoformat(), "ca": bool(m), "msg": {}, "puzzle": g[2], "week": week_items(today) if today.weekday() == 6 else []}
    for x in (j, e):
        if x and x[0]["link"] == "#daytest" and "n" in x[1]:
            p["testq"] = x[1]["n"]
    if e and len(e) > 2:
        p["quiz"] = {"date": today.isoformat(), **e[2]}
    slots = [("morning", "m", m), ("jobs", "j", j), ("game", "g", g), ("night", "n", e)] + [(a, b, x) for a, b, _, x in extras(today)]
    for slot, letter, x in slots:
        if not x or not x[0]:
            continue
        msg, name = dict(x[0]), f"{today.isoformat()}-{letter}.webp"
        try:
            ok = draw({**x[1], "day": n}, os.path.join(out, name))
            msg["image"] = "n/" + name
            print(slot, "picture", "ok" if ok else "TEXT TOO LONG", os.path.getsize(os.path.join(out, name)) // 1024, "KB")
        except Exception as err:   # noqa: BLE001  the message matters more than its picture
            print(slot, "no picture:", err)
        p["msg"][slot] = msg
    if p["msg"].get("game", {}).get("image") and p["msg"]["game"]["link"] == "#puzzle":
        p["puzzle"]["img"] = p["msg"]["game"]["image"]
    with open(os.path.join(out, "plan.json"), "w", encoding="utf-8") as f:
        json.dump(p, f, ensure_ascii=False, separators=(",", ":"))
    for f in os.listdir(out):
        r = re.fullmatch(r"(\d{4}-\d{2}-\d{2})-[a-z]\d?\.(?:jpg|webp)", f)
        if r and r[1] < (today - datetime.timedelta(days=KEEP_DAYS)).isoformat():
            os.remove(os.path.join(out, f))
    return p


# ---------- sending ----------

def send(msg, account, image="", check_only=False):
    import requests
    from google.auth.transport.requests import Request
    from google.oauth2 import service_account
    creds = service_account.Credentials.from_service_account_info(account, scopes=["https://www.googleapis.com/auth/firebase.messaging"])
    creds.refresh(Request())
    android = {"priority": "HIGH", "ttl": f"{int(msg.get('ttl', 14400))}s"}
    if image:
        android["notification"] = {"image": image}
    to = {"condition": msg["condition"]} if msg.get("condition") else {"topic": msg["topic"]}   # a condition over several topics reaches each phone once
    body = {"message": {**to, "notification": {"title": msg["title"], "body": msg["body"]}, "data": {"link": msg["link"]}, "android": android}}
    if check_only:
        body["validate_only"] = True   # Google checks the key and the message but delivers nothing
    r = requests.post(f"https://fcm.googleapis.com/v1/projects/{account['project_id']}/messages:send",
                      headers={"Authorization": "Bearer " + creds.token}, json=body, timeout=30)
    if r.status_code != 200:
        sys.exit(f"send failed: HTTP {r.status_code} {r.text[:300]}")
    print("checked by Google, nothing delivered" if check_only else "sent:", r.json().get("name", ""))


def account_key():
    raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "").strip()
    if not raw:
        return None
    try:
        account = json.loads(raw)
        account["project_id"], account["private_key"], account["client_email"]
        return account
    except (ValueError, KeyError, TypeError):
        sys.exit("the FIREBASE_SERVICE_ACCOUNT secret is not a complete Firebase key file")


def git(*a, check=True):
    return subprocess.run(["git", "-C", ROOT, *a], capture_output=True, text=True, timeout=120, check=check)


def put_online(today):
    git("add", "-A", "n")
    if git("diff", "--cached", "--quiet", check=False).returncode == 0:
        return
    git("-c", "user.name=Kishan Patel", "-c", "user.email=kishanpatel201095@users.noreply.github.com", "commit", "-m", f"Notifications {today}")
    for _ in range(4):
        if git("push", "origin", "HEAD:main", check=False).returncode == 0:
            return
        git("-c", "user.name=Kishan Patel", "-c", "user.email=kishanpatel201095@users.noreply.github.com", "pull", "--rebase", "origin", "main", check=False)
    print("could not put the pictures online")


def online(path, until):
    """Address of the picture once it can be loaded: the app's own site, else GitHub's copy, else none."""
    import requests
    def ok(u):
        try:
            r = requests.get(u, timeout=15)
            return r.status_code == 200 and r.headers.get("content-type", "").startswith("image/")
        except requests.RequestException:
            return False
    while True:
        if ok(SITE + path):
            return SITE + path
        if datetime.datetime.now(IST) >= until:
            break
        time.sleep(20)
    return RAW + path if ok(RAW + path) else ""


def wait(until):
    while (left := (until - datetime.datetime.now(IST)).total_seconds()) > 0:
        time.sleep(min(left, 60))


def ready(today):
    """The day's plan, built and put online when it is not there yet."""
    git("pull", "--ff-only", "origin", "main", check=False)
    p = load("n/plan.json") or {}
    want = [x[0]["at"] for _, _, _, x in extras(today)]
    have = [m["at"] for m in p.get("msg", {}).values() if m.get("at")]
    if p.get("date") != today.isoformat() or not p.get("ca") or "jobs" not in p.get("msg", {}) or want != have:
        p = plan(today)
        put_online(today)
    return p


def run(slot):
    """Started long before the time, because GitHub starts scheduled work up to an hour late; then waits for the exact minute.
    Each run sends its own message and the reminders of live tests that fall into its part of the day (WATCH)."""
    now = datetime.datetime.now(IST)
    today, at = now.date(), {}
    if slot in AT:
        at[slot] = now.replace(hour=AT[slot][0], minute=AT[slot][1], second=0, microsecond=0)
        if now > at[slot] + datetime.timedelta(hours=3):
            print(f"{slot}: too late for today, not sent")
            del at[slot]
    for name, _, t, _ in extras(today):
        late = LIVE_MIN - 2 if name.startswith("live") else 90
        if WATCH[slot][0] <= t.hour * 60 + t.minute < WATCH[slot][1] and now < t + datetime.timedelta(minutes=late):
            at[name] = t
    for name, t in sorted(at.items(), key=lambda x: x[1]):
        wait(t - datetime.timedelta(minutes=LEAD_MIN))
        p = ready(today)
        while name == "morning" and not p.get("ca") and datetime.datetime.now(IST) < t + datetime.timedelta(minutes=80):
            time.sleep(180)                                   # the day's edition is late: its message waits for it
            p = ready(today)
        msg = p["msg"].get(name)
        if not msg:
            print(f"{name}: nothing to send today")
            continue
        image = online(msg["image"], max(t - datetime.timedelta(seconds=30), datetime.datetime.now(IST) + datetime.timedelta(minutes=1))) if msg.get("image") else ""
        wait(t)
        print(name, json.dumps(msg, ensure_ascii=False, indent=1), "\npicture:", image or "none")
        account = account_key()
        if not account:
            print("not sent (the Firebase key is not set)")
            continue
        send(msg, account, image)


def once(check_only=False):
    """tools/once.json = {id, until, title, body, link, condition or topic, ttl, image}. Sent only until "until", so that a run started again later sends nothing."""
    m = load("tools/once.json")
    if not m or datetime.datetime.now(IST) > datetime.datetime.fromisoformat(m["until"]):
        return print("once: nothing to send, or too late")
    image = online(m["image"], datetime.datetime.now(IST) + datetime.timedelta(minutes=1)) if m.get("image") else ""
    account = account_key()
    if not account:
        return print("not sent (the Firebase key is not set)")
    print("once", json.dumps(m, ensure_ascii=False), "picture:", image or "none")
    send(m, account, image, check_only)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    today = datetime.datetime.now(IST).date()
    if a[:1] == ["plan"]:
        out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else None
        a = [x for x in a if x != out]
        print(json.dumps(plan(datetime.date.fromisoformat(a[1]) if len(a) > 1 else today, out)["msg"], ensure_ascii=False, indent=1))
    elif a[:1] == ["run"] and len(a) > 1 and a[1] in WATCH:
        run(a[1])
    elif a[:1] == ["once"]:
        once("--check" in sys.argv)
    elif a[:1] == ["check"]:
        p = load("n/plan.json") or {"msg": {"morning": {"topic": "ca", "title": "ચકાસણી", "body": "ચકાસણી", "link": "#ca", "image": "logo-512.png"}}}
        account = account_key()
        if not account:
            return print("the Firebase key is not set")
        for m in p["msg"].values():
            send(m, account, SITE + m.get("image", "logo-512.png"), check_only=True)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
