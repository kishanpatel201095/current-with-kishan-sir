#!/usr/bin/env python3
"""Current With Kishan Sir: builds and sends the three daily notifications, each with its own picture.

  python3 tools/notify.py plan [DATE] [--out DIR]     only build the day's plan and pictures (default folder: n/)
  python3 tools/notify.py run morning|afternoon|evening   what the workflow does: wait, build, put online, send on time
  python3 tools/notify.py check                        ask Google to check key and message; nothing is delivered

08:00 morning    "have you seen today's current affairs?", with a question from the day's news (Sunday: the week's 5 most important stories)
13:30 afternoon  a GK puzzle from the game zone; opening it asks the same puzzle in the app
19:00 evening    the day's test, with one of its questions; the day before a big recruitment closes, that recruitment instead

n/plan.json holds the day's three messages, the puzzle and the week's stories. The app reads it when a notification is opened
(links #puzzle, #daytest, #week; app version 1.0 accepts only links of letters). Pictures stay in n/ for a few days.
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
AT = {"morning": (8, 0), "afternoon": (13, 30), "evening": (19, 0)}
LEAD_MIN = 14        # the plan is built and put online this many minutes before the time
KEEP_DAYS = 4
GU_MONTH = ["જાન્યુઆરી", "ફેબ્રુઆરી", "માર્ચ", "એપ્રિલ", "મે", "જૂન", "જુલાઈ", "ઓગસ્ટ", "સપ્ટેમ્બર", "ઓક્ટોબર", "નવેમ્બર", "ડિસેમ્બર"]

TITLES = {
    "morning": ["☀️ આજનું Current Affairs જોયું?", "🎯 આજનો આ પ્રશ્ન આવડે છે?", "☕ ચા સાથે Current Affairs થઈ જાય?", "📰 આજના સમાચાર આવી ગયા છે", "📚 દિવસની શરૂઆત GK થી કરો",
                "💡 આજનું Current Affairs ચૂકી ન જતા", "🔥 તમારી સ્ટ્રીક ચાલુ રાખો", "⏰ આજનું Current Affairs તૈયાર છે", "🚀 આજની તૈયારી અહીંથી શરૂ કરો", "✍️ આજે પરીક્ષા માટે શું નવું છે?"],
    "afternoon": ["🎮 કંટાળો આવ્યો? GK ગેમ રમો!", "🧠 2 મિનિટ મગજ કસીએ?", "😴 ઊંઘ આવે છે? આ કોયડો ઉકેલો", "🎲 વાંચીને થાક્યા? હવે રમીએ", "🧩 આજનો GK કોયડો આવી ગયો",
                  "⚡ બપોરનો ઝડપી GK કોયડો", "🙌 થોડો બ્રેક લો, GK ગેમ રમો", "🤔 આનો જવાબ આવડે છે?", "🏆 ગેમ ઝોનમાં આજે કેટલા સ્ટાર?", "👀 ધ્યાનથી જુઓ અને જવાબ આપો"],
    "evening": ["🎯 આજની Test આપી?", "✅ આજે વાંચેલું કેટલું યાદ છે?", "💪 આજની તૈયારી ચકાસી લો", "🤓 જવાબ A, B, C કે D?", "🏁 દિવસ પૂરો કરો એક Test થી",
                "📊 આજની Test માં કેટલા ગુણ આવશે?", "🌆 સાંજનું રિવિઝન કરી લઈએ?", "⏱️ થોડી મિનિટમાં આજનું રિવિઝન", "📝 આજની Test તૈયાર છે", "🔁 એક વાર ફરી યાદ કરી લો"],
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


def jobs_before(hours=20):
    """jobs.json as it was about a day ago, read from git history (None if there is no older version)."""
    try:
        sha = subprocess.run(["git", "-C", ROOT, "log", f"--before={hours} hours ago", "-1", "--format=%H", "--", "jobs.json"],
                             capture_output=True, text=True, timeout=30).stdout.strip()
        if not sha:
            return None
        old = subprocess.run(["git", "-C", ROOT, "show", f"{sha}:jobs.json"], capture_output=True, text=True, timeout=30).stdout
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


def afternoon(today, n):
    p, art, line = puzzle(n)
    return ({"topic": "bharti", "link": "#puzzle", "title": TITLES["afternoon"][n % 10], "body": line + " ફક્ત 2 મિનિટ."}, art, p)


def closing(jobs, today):
    """A recruitment with 20 or more posts whose last date is tomorrow; the one with the most posts.
    Left out: walk-in interviews, posts only for serving employees and posts that ask for work experience (most students cannot apply)."""
    out = []
    for j in jobs:
        vac = int("".join(c for c in str(j.get("vac", "")) if c.isdigit()) or 0)
        if j.get("last") == (today + datetime.timedelta(days=1)).isoformat() and vac >= 20 and j.get("official") and "વોક-ઇન" not in str(j.get("mode")) and "svc" not in (j.get("edu") or []) and "અનુભવ" not in str(j.get("qual")) + str(j.get("title")):
            out.append((vac, j))
    return max(out, key=lambda x: x[0]) if out else None


def new_jobs(jobs):
    old = jobs_before()
    if old is None:
        return 0
    seen = {j.get("id") for j in old.get("jobs", []) if isinstance(j, dict)}
    return sum(j.get("id") not in seen for j in jobs)


def evening(today, n, asked=""):
    jobs = [j for j in (load("jobs.json") or {}).get("jobs", []) if isinstance(j, dict) and j.get("org") and j.get("title")]
    last = closing(jobs, today)
    if last:
        vac, j = last
        day = gdate(today + datetime.timedelta(days=1))
        return ({"topic": "test", "link": "#bharti", "title": cut(f"⏳ કાલે છેલ્લી તારીખ: {j['org']}", 65), "body": cut(f"{j['title']} · {vac} જગ્યા. અરજી બાકી હોય તો આજે જ કરી દો.", 150)},
                {"type": "last", "tag": f"ભરતી · છેલ્લી તારીખ {day}", "go": "વિગત જુઓ", "q": cut(f"{j['org']}: {j['title']}", 110), "sub": f"{vac} જગ્યા. અરજી પહેલાં સત્તાવાર જાહેરાત જોઈ લો."})
    new = new_jobs(jobs)
    extra = f" અને આજની {new} નવી ભરતી પણ જુઓ." if new else ""
    title = TITLES["evening"][n % 10]
    _, test = edition(today)
    pick = [k for k, q in enumerate(test) if q["o"][q["a"]] != asked and len(q["q"]) <= 130 and max(len(str(x)) for x in q["o"]) <= 26]
    if pick:
        pick = sorted(pick, key=lambda k: len(test[k]["q"]) + sum(len(str(x)) for x in test[k]["o"]))[:4]
        k = pick[n % len(pick)]
        return ({"topic": "test", "link": "#daytest", "title": title, "body": f"{len(test)} પ્રશ્નો, આશરે {math.ceil(len(test) * 45 / 60)} મિનિટ.{extra}"},
                {"type": "test", "tag": f"{gdate(today)}ની Test", "q": test[k]["q"], "o": test[k]["o"], "n": k})
    return ({"topic": "test", "link": "#mcq", "title": title, "body": f"વિષય પસંદ કરો અને 25 પ્રશ્નની MCQ Test આપો.{extra}"},
            {"type": "ask", "tag": "MCQ Test", "go": "Test શરૂ કરો", "cls": "e", "q": "આજે કયા વિષયની Test આપશો?"})


def plan(today, out=None):
    """Builds n/plan.json and the pictures of the day. A picture that cannot be drawn is left out; the text still goes."""
    from notify_art import draw
    out = out or os.path.join(ROOT, "n")
    os.makedirs(out, exist_ok=True)
    n = today.toordinal()
    m = morning(today, n)
    a = afternoon(today, n)
    e = evening(today, n, m[1].get("answer", "") if m else "")
    p = {"date": today.isoformat(), "ca": bool(m), "msg": {}, "puzzle": a[2], "week": week_items(today) if today.weekday() == 6 else []}
    if e[1]["type"] == "test":
        p["testq"] = e[1]["n"]
    for slot, x in (("morning", m), ("afternoon", a), ("evening", e)):
        if not x:
            continue
        msg, name = dict(x[0]), f"{today.isoformat()}-{slot[0]}.webp"
        try:
            ok = draw({**x[1], "day": n}, os.path.join(out, name))
            msg["image"] = "n/" + name
            print(slot, "picture", "ok" if ok else "TEXT TOO LONG", os.path.getsize(os.path.join(out, name)) // 1024, "KB")
        except Exception as err:   # noqa: BLE001  the message matters more than its picture
            print(slot, "no picture:", err)
        p["msg"][slot] = msg
    if p["msg"].get("afternoon", {}).get("image"):
        p["puzzle"]["img"] = p["msg"]["afternoon"]["image"]
    with open(os.path.join(out, "plan.json"), "w", encoding="utf-8") as f:
        json.dump(p, f, ensure_ascii=False, separators=(",", ":"))
    for f in os.listdir(out):
        r = re.fullmatch(r"(\d{4}-\d{2}-\d{2})-[mae]\.(?:jpg|webp)", f)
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
    android = {"priority": "HIGH", "ttl": "14400s"}
    if image:
        android["notification"] = {"image": image}
    body = {"message": {"topic": msg["topic"], "notification": {"title": msg["title"], "body": msg["body"]}, "data": {"link": msg["link"]}, "android": android}}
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


def run(slot):
    """Started long before the time, because GitHub starts scheduled work up to an hour late; then waits for the exact minute."""
    now = datetime.datetime.now(IST)
    today, at = now.date(), now.replace(hour=AT[slot][0], minute=AT[slot][1], second=0, microsecond=0)
    if now > at + datetime.timedelta(hours=3):
        return print(f"{slot}: too late for today, not sent")
    wait(at - datetime.timedelta(minutes=LEAD_MIN))
    git("pull", "--ff-only", "origin", "main", check=False)
    p = load("n/plan.json") or {}
    if p.get("date") != today.isoformat() or not p.get("ca"):
        p = plan(today)
        put_online(today)
    msg = p["msg"].get(slot)
    if not msg:
        return print(f"{slot}: nothing to send today")
    image = online(msg["image"], max(at - datetime.timedelta(seconds=30), datetime.datetime.now(IST) + datetime.timedelta(minutes=1))) if msg.get("image") else ""
    wait(at)
    print(json.dumps(msg, ensure_ascii=False, indent=1), "\npicture:", image or "none")
    account = account_key()
    if not account:
        return print("not sent (the Firebase key is not set)")
    send(msg, account, image)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    today = datetime.datetime.now(IST).date()
    if a[:1] == ["plan"]:
        out = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else None
        a = [x for x in a if x != out]
        print(json.dumps(plan(datetime.date.fromisoformat(a[1]) if len(a) > 1 else today, out)["msg"], ensure_ascii=False, indent=1))
    elif a[:1] == ["run"] and len(a) > 1 and a[1] in AT:
        run(a[1])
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
