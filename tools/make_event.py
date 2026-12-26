#!/usr/bin/env python3
"""Locks the questions of a test that all students take together (maha/config.json, events).

  python3 tools/make_event.py lrd-2026-12-27 /path/open.json PUB      writes maha/lrd-2026-12-27.json

open.json = {"q": [[question, [4 options], index of the right one, explanation, subject, group or 0], ...], "g": {group: [text, html table]}}
PUB = the server's public key (the text in "pub" of <server>/pub), or a file with it.
This repository is public: the open file must never be put into it. The questions are encrypted with AES-256-GCM and the AES key with the
server's public key (RSA-OAEP). Only the server can open that key, and it hands it out from the start of the test.
"""
import base64, json, os, sys
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
name, src, pub = sys.argv[1:4]
if os.path.exists(pub):
    pub = open(pub).read().strip()
with open(os.path.join(ROOT, "maha", "config.json"), encoding="utf-8") as f:
    event = next(e for e in json.load(f)["events"] if e["id"] == name)
with open(src, encoding="utf-8") as f:
    d = json.load(f)
assert len(d["q"]) == event["n"] == sum(p["n"] for p in event.get("parts") or [{"n": event["n"]}]), "number of questions"
i = 0
for p in event.get("parts") or []:      # the subjects of every part as promised in the config
    subs = [q[4] for q in d["q"][i:i + p["n"]]]
    assert not p.get("subs") or {s: subs.count(s) for s in subs} == {s: n for s, n in p["subs"]}, p["name"]
    i += p["n"]
for q in d["q"]:
    assert q[0] and len(set(q[1])) == 4 and all(q[1]) and 0 <= q[2] < 4 and q[3] and (not q[5] or q[5] in d["g"]), q[0]
assert len({q[0] + str(q[5]) for q in d["q"]}) == len(d["q"]), "a question twice"
key, iv, b = os.urandom(32), os.urandom(12), lambda x: base64.b64encode(x).decode()
k = serialization.load_der_public_key(base64.b64decode(pub)).encrypt(f"{name}:".encode() + key, padding.OAEP(padding.MGF1(hashes.SHA256()), hashes.SHA256(), None))
out = os.path.join(ROOT, "maha", name + ".json")
with open(out, "w") as f:
    json.dump({"id": name, "k": b(k), "iv": b(iv), "d": b(AESGCM(key).encrypt(iv, json.dumps(d, ensure_ascii=False).encode(), None))}, f, separators=(",", ":"))
print(out, len(d["q"]), "questions", os.path.getsize(out), "bytes")
