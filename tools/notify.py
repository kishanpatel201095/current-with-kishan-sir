#!/usr/bin/env python3
"""Current With Kishan Sir: builds and sends the three daily notifications.

  python3 tools/notify.py morning|afternoon|evening [--dry]

morning   -> topic "ca"     : today's current affairs have arrived (only if today's edition exists)
afternoon -> topic "bharti" : recruitment added since yesterday; else a last-date reminder; else nothing
evening   -> topic "test"   : reminder to take today's MCQ test

It sends through Firebase Cloud Messaging when the environment variable FIREBASE_SERVICE_ACCOUNT holds the
service-account JSON. Without it (or with --dry) it only prints what it would send.
All text comes from files in this repository; nothing here is secret.
"""
import datetime, json, os, subprocess, sys
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IST = ZoneInfo("Asia/Kolkata")
GU_MONTH = ["જાન્યુઆરી", "ફેબ્રુઆરી", "માર્ચ", "એપ્રિલ", "મે", "જૂન", "જુલાઈ", "ઓગસ્ટ", "સપ્ટેમ્બર", "ઓક્ટોબર", "નવેમ્બર", "ડિસેમ્બર"]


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


def morning(today):
    ca = load(f"ca/{today.isoformat()}.json")
    items = [i for i in (ca or {}).get("items", []) if isinstance(i, dict) and i.get("title")]
    if not items:
        return None
    lead = next((i for i in items if i.get("scope") == "gujarat"), items[0])
    return {"topic": "ca", "link": "#ca", "title": f"આજના કરંટ અફેર્સ આવી ગયા · {gdate(today)}",
            "body": cut(f"{len(items)} મહત્વના સમાચાર. {lead['title']}", 150)}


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


def afternoon(today):
    now = [j for j in (load("jobs.json") or {}).get("jobs", []) if isinstance(j, dict) and j.get("org") and j.get("title")]
    old = jobs_before()
    if old is not None:
        seen = {j.get("id") for j in old.get("jobs", []) if isinstance(j, dict)}
        new = [j for j in now if j.get("id") not in seen]
        new.sort(key=lambda j: (j.get("scope") != "gujarat", -int("".join(c for c in str(j.get("vac", "")) if c.isdigit()) or 0)))
        if new:
            j = new[0]
            vac = f" · {j['vac']} જગ્યા" if j.get("vac") else ""
            more = f" અને બીજી {len(new) - 1} નવી ભરતી" if len(new) > 1 else ""
            return {"topic": "bharti", "link": "#bharti", "title": cut(f"નવી ભરતી: {j['org']}", 60),
                    "body": cut(f"{j['title']}{vac}{more}", 150)}
    soon = []
    for j in now:
        try:
            left = (datetime.date.fromisoformat(j.get("last", "")) - today).days
        except ValueError:
            continue
        if 0 <= left <= 2:
            soon.append((left, j))
    if soon:
        soon.sort(key=lambda x: x[0])
        left, j = soon[0]
        when = "આજે છેલ્લો દિવસ" if left == 0 else f"{left} દિવસ બાકી"
        more = f" (આવી કુલ {len(soon)} ભરતી)" if len(soon) > 1 else ""
        return {"topic": "bharti", "link": "#bharti", "title": cut(f"છેલ્લી તારીખ નજીક: {j['org']}", 60),
                "body": cut(f"{j['title']} · {when}{more}", 150)}
    return None


def evening(today):
    return {"topic": "test", "link": "#mcq", "title": "આજનો ટેસ્ટ આપ્યો?",
            "body": "વિષય પસંદ કરો અને 25 પ્રશ્નનો MCQ ટેસ્ટ આપીને આજની તૈયારી ચકાસો."}


def send(msg, account, check_only=False):
    import requests
    from google.auth.transport.requests import Request
    from google.oauth2 import service_account
    creds = service_account.Credentials.from_service_account_info(account, scopes=["https://www.googleapis.com/auth/firebase.messaging"])
    creds.refresh(Request())
    body = {"message": {"topic": msg["topic"], "notification": {"title": msg["title"], "body": msg["body"]},
                        "data": {"link": msg["link"]}, "android": {"priority": "HIGH", "ttl": "21600s"}}}
    if check_only:
        body["validate_only"] = True   # Google checks the key and the message but delivers nothing
    r = requests.post(f"https://fcm.googleapis.com/v1/projects/{account['project_id']}/messages:send",
                      headers={"Authorization": "Bearer " + creds.token}, json=body, timeout=30)
    if r.status_code != 200:
        sys.exit(f"send failed: HTTP {r.status_code} {r.text[:300]}")
    print("checked by Google, nothing delivered" if check_only else "sent:", r.json().get("name", ""))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    slot = args[0] if args else ""
    if slot not in ("morning", "afternoon", "evening"):
        sys.exit(__doc__)
    today = datetime.datetime.now(IST).date()
    msg = {"morning": morning, "afternoon": afternoon, "evening": evening}[slot](today)
    if not msg:
        print(f"{slot}: nothing to send today")
        return
    print(json.dumps(msg, ensure_ascii=False, indent=1))
    raw = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "").strip()
    if not raw:
        print("not sent (the Firebase key is not set)")
        return
    try:
        account = json.loads(raw)
        account["project_id"], account["private_key"], account["client_email"]
    except (ValueError, KeyError, TypeError):
        sys.exit("the FIREBASE_SERVICE_ACCOUNT secret is not a complete Firebase key file")
    send(msg, account, check_only="--dry" in sys.argv)


if __name__ == "__main__":
    main()
