#!/usr/bin/env python3
"""Turn the day's YouTube questions into a draft edition of the app, so nothing is researched twice.

  python3 tools/from_video.py VIDEO.json DRAFT.json

VIDEO.json is either the video pipeline's own script.json or the short form this script makes with --short.
  python3 tools/from_video.py --short script.json VIDEO.json

The draft has one item per question, in the video's order (points, gk, hl, qa and, when the video gives them, scope and top
filled; "cat", "title" and "news" still to be written) and "test": the questions of the short video (the 12 most important;
all of them when none is marked) with four options, for the app's test of the day."""
import json, re, sys

def short(d):
    if d["questions"] and "options" not in d["questions"][0]:
        return d
    return {"date": d["date"], "questions": [{
        "cat": q.get("category", ""), "q": q["question"], "o": q["options"], "a": q["answer"],
        "pts": q.get("explain", {}).get("points", []), "gk": q.get("static_gk", {}).get("points", []),
        "one": [[i["q"], i["a"]] for i in q.get("oneliners", {}).get("items", [])], "poll": bool(q.get("poll")),
        "scope": q.get("scope", ""), "short": bool(q.get("in_short"))}
        for q in d["questions"]]}

plain = lambda t: re.sub(r"\s+", " ", t.replace("**", "")).strip()
CUT = re.compile("[\u0a81-\u0a83\u0abc-\u0acd]")   # a phrase must not end in the middle of a letter

def highlights(texts):
    out = []
    for t in texts:
        p = plain(t)
        for h in re.findall(r"\*\*(.+?)\*\*", t):
            h = re.sub(r"\s+", " ", h).strip(" :;,.")
            i = p.find(h)
            if 3 <= len(h) <= 45 and not re.fullmatch(r"\d{1,3}|[\u0a80-\u0aff]{1,3}", h) and "સંબંધ" not in h and i >= 0 and not CUT.match(p[i + len(h):i + len(h) + 1]) and h not in out:
                out.append(h)
    return out[:10]

def draft(v):
    items, test = [], []
    for q in v["questions"]:
        k = "ABCD".index(q["a"].strip()[0].upper())
        items.append({"scope": q.get("scope") if q.get("scope") in ("gujarat", "india", "world") else "", "cat": plain(q["cat"]), "title": "", "news": "", "points": [plain(p) for p in q["pts"]][:6],
                      "gk": [plain(p) for p in q["gk"]][:5], "hl": highlights(q["pts"] + q["gk"]),
                      "qa": [[plain(q["q"]), plain(q["o"][k])]] + [[plain(a), plain(b)] for a, b in q["one"][:2]]})
        if q.get("poll"):
            items[-1]["top"] = True
        if any(x.get("short") for x in v["questions"]) and not q.get("short"):
            continue
        test.append({"q": plain(q["q"]), "o": [plain(o) for o in q["o"]], "a": k, "e": " ".join(plain(p) for p in q["pts"][:2])})
    return {"date": v["date"], "items": items, "test": test}

if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if x != "--short"]
    d = short(json.load(open(a[0], encoding="utf-8")))
    json.dump(d if "--short" in sys.argv else draft(d), open(a[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("OK", d["date"], len(d["questions"]), "questions")
