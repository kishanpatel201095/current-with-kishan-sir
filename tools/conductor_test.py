#!/usr/bin/env python3
"""The conductor test of every Saturday (9 to 10 at night).

  python3 tools/conductor_test.py build paper.txt open.json     checks a new paper and mixes the options; both files stay OUTSIDE this public repository
  python3 tools/conductor_test.py unlock conductor-YYYY-MM-DD KEY   after the test: opens maha/<id>.json with the key from <server>/key, so that it stays for practice

paper.txt: "#G" "#R" "#J" "#E" "#M" "#N" "#V" "#C" start the subjects; then one question on a line:
  question | right option | wrong | wrong | wrong | explanation            for a sum, one more field: a Python expression that gives the right number again
Then lock it: python3 tools/make_event.py conductor-YYYY-MM-DD open.json maha/pub.txt
"""
import base64, collections, difflib, glob, json, math, os, random, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = {"G": ("GK, ઇતિહાસ, ભૂગોળ, કરંટ", 20), "R": ("રોડ સેફ્ટી", 10), "J": ("ગુજરાતી વ્યાકરણ", 10), "E": ("અંગ્રેજી વ્યાકરણ", 10), "M": ("ગણિત અને રીઝનિંગ", 10),
     "N": ("નિગમ અને ટિકિટ-લગેજ ગણતરી", 10), "V": ("MV એક્ટ, પ્રાથમિક સારવાર, ફરજો", 10), "C": ("કમ્પ્યૂટર", 20)}
def unlock(name, key):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    f = os.path.join(ROOT, "maha", name + ".json"); d = json.load(open(f, encoding="utf-8"))
    if "q" in d: return print("already open")
    x = json.loads(AESGCM(base64.b64decode(key)).decrypt(base64.b64decode(d["iv"]), base64.b64decode(d["d"]), None)); assert len(x["q"]) == 100
    json.dump(x, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print("opened", f)
def build(src, dst):
    assert not os.path.abspath(src).startswith(ROOT + os.sep) and not os.path.abspath(dst).startswith(ROOT + os.sep), "the open paper must stay outside the repository"
    Q, cur = [], None
    for l in open(src, encoding="utf-8"):
        l = l.strip()
        if not l: continue
        if re.fullmatch(r"#[GRJEMNVC]", l): cur = S[l[1]][0]; continue
        p = [x.strip() for x in l.split("|")]; assert len(p) in (6, 7) and all(p), l
        Q.append((cur, p[0], p[1:5], p[5]))
        if len(p) == 7:
            n = re.sub(r"[₹,%]| ?(કિમી.*|દિવસ|સેકન્ડ|મીટર.*|સ્ટેજ)$", "", p[1]); assert str(eval(p[6], {"math": math})) == n, ("the sum gives another answer", l)
    c = collections.Counter(q[0] for q in Q); assert c == dict(S.values()), c
    num = lambda o: re.fullmatch(r"[₹]?([\d,.]+)( ?(%|કિમી|કિમી/કલાક|દિવસ|સેકન્ડ|મીટર/સેકન્ડ|સ્ટેજ))?", o)
    val = lambda o: float(num(o)[1].replace(",", ""))
    for seed in range(4000):
        r = random.Random(seed); fix = collections.Counter(sorted(q[2], key=val).index(q[2][0]) for q in Q if all(map(num, q[2])))
        left = [k for k in range(4) for _ in range(25 - fix[k])]; r.shuffle(left); out = []
        for s, t, o, x in Q:
            if all(map(num, o)): w = sorted(o, key=val)
            else: w = o[1:]; r.shuffle(w); w.insert(left.pop(), o[0])
            out.append([t, w, w.index(o[0]), x, s, 0])
        a = [q[2] for q in out]
        if all(len(set(a[i:i + 4])) > 1 for i in range(97)): break
    else: sys.exit("the right answer has the same letter four times in a row among the sums: change a wrong option there")
    assert all(len(set(q[1])) == 4 for q in out) and len({q[0] for q in out}) == 100, "an option or a question twice"
    bank = []
    def walk(d, own):
        if isinstance(d, list):
            if len(d) >= 3 and isinstance(d[0], str) and isinstance(d[1], list) and isinstance(d[2], int): bank.append((d[0], str(d[1][d[2]]) if d[2] < len(d[1]) else "", own))
            else: [walk(x, own) for x in d]
        elif isinstance(d, dict): [walk(x, own) for x in d.values()]
    for f in glob.glob(ROOT + "/mcq/**/*.json", recursive=True): walk(json.load(open(f, encoding="utf-8")), 0)
    for f in glob.glob(ROOT + "/maha/conductor-*.json"): walk(json.load(open(f, encoding="utf-8")), 1)
    nz, bad = lambda s: re.sub(r"[^\w]+", " ", s).strip(), 0
    for i, q in enumerate(out, 1):
        a, A, sm = nz(q[0]), nz(q[1][q[2]]), difflib.SequenceMatcher(None, "", nz(q[0]))
        for t, an, own in bank:
            b, lim = nz(t), .7 if own else .87
            if abs(len(a) - len(b)) > len(a) * .6: continue
            sm.set_seq1(b)
            if sm.real_quick_ratio() < lim or sm.quick_ratio() < lim or sm.ratio() < lim or difflib.SequenceMatcher(None, nz(an), A).ratio() <= .8: continue
            bad += 1; print("REPEATED" if own else "in the app's MCQ:", i, q[0], "||", t, "=", an); break
    json.dump({"q": out, "g": {}}, open(dst, "w", encoding="utf-8"), ensure_ascii=False); print("OK", dst, collections.Counter(q[2] for q in out), bad, "like an older question")
if __name__ == "__main__": {"build": build, "unlock": unlock}[sys.argv[1]](*sys.argv[2:4])
