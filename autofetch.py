"""રાત્રે ઓનલાઇન તૈયાર થયેલું વિડિયો package (script + slides).

cloud (રાત્રે):  python3 autofetch.py pack 2026-12-31 OUT_DIR     inbox/<date> અને inbox/<date>-hi → lock કરેલી file + ready.json
Mac (દર 10 મિનિટે, pipeline.py):  fetch_ready(...)              નવું package મળે તો inbox માં મૂકે; વિડિયો તરત શરૂ થાય

file lock કરેલી હોય છે (.video_key વગર ખૂલે નહીં અને બદલાય તો સ્વીકારાય નહીં). બંધ કરવું હોય તો .env માં AUTO_FETCH=0"""
import datetime as dt
import hashlib
import hmac
import io
import json
import os
import re
import shutil
import sys
import time
import zipfile
from pathlib import Path

BASE = Path(__file__).resolve().parent
URL = "https://raw.githubusercontent.com/kishanpatel201095/current-with-kishan-sir/video-ready/"
CODE = ("scenes.py", "shorts.py", "lang.py", "app_promo.py", "thumbs.py", "thumbs_hi.py", "thumbs_kavya.py", "kavya_art.py")
OK_NAME = re.compile(r"(script\.json|mcq\.md|thumbnail\.png|thumbnail_short\.png|layers(_short)?/[\w.-]+\.(png|json))")


def key(base=BASE) -> bytes:
    return bytes.fromhex((base / ".video_key").read_text().strip())


def kit_id(base=BASE) -> str:
    """slides બનાવતા code ની ઓળખ: Mac અને cloud માં એક જ હોય તો જ package વપરાય."""
    return hashlib.sha256(b"".join((base / f).read_bytes() for f in CODE)).hexdigest()[:16]


def _xor(data: bytes, k: bytes, nonce: bytes) -> bytes:
    ks = hashlib.shake_256(b"video" + k + nonce).digest(len(data))
    return (int.from_bytes(data, "big") ^ int.from_bytes(ks, "big")).to_bytes(len(data), "big")


def seal(data: bytes, k: bytes) -> bytes:
    nonce = os.urandom(16)
    body = nonce + _xor(data, k, nonce)
    return body + hmac.new(k, body, hashlib.sha256).digest()


def unseal(blob: bytes, k: bytes) -> bytes:
    body, tag = blob[:-32], blob[-32:]
    if not hmac.compare_digest(tag, hmac.new(k, body, hashlib.sha256).digest()):
        raise ValueError("package ની ચકાસણી નિષ્ફળ (key જુદી અથવા file બદલાયેલી)")
    return _xor(body[16:], k, body[:16])


def pack(date: str, out: Path, base=BASE) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    man = {"date": date, "kit": kit_id(base), "made": dt.datetime.now().isoformat(timespec="seconds"), "files": {}}
    for name in (date, date + "-hi"):
        d = base / "inbox" / name
        if not (d / "script.json").exists():
            continue
        assert (d / "layers" / "manifest.json").exists() and (d / "layers_short" / "manifest.json").exists(), name
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED) as z:
            for p in sorted(d.rglob("*")):
                rel = p.relative_to(d).as_posix()
                if p.is_file() and OK_NAME.fullmatch(rel):
                    z.write(p, rel)
        blob = seal(buf.getvalue(), key(base))
        (out / f"{name}.bin").write_bytes(blob)
        man["files"][name] = {"sha256": hashlib.sha256(blob).hexdigest(), "size": len(blob)}
    assert date in man["files"], "ગુજરાતી script નથી"
    (out / "ready.json").write_text(json.dumps(man, indent=1), encoding="utf-8")
    return man


def fetch_ready(get, log, notify, check=None, base=BASE, today=None) -> list:
    """get(url) → bytes. આજ/આવતીકાલનું package inbox માં ન હોય તો લાવો. પાછું: નવાં folder નાં નામ."""
    if not (base / ".video_key").exists():
        return []
    today = today or dt.date.today()
    want = {today.isoformat(), (today + dt.timedelta(days=1)).isoformat()}
    man = json.loads(get(URL + f"ready.json?t={int(time.time()) // 300}").decode("utf-8"))
    date = str(man.get("date"))
    if date not in want:
        return []
    new = []
    for name, info in man.get("files", {}).items():
        if name not in (date, date + "-hi") or (base / "inbox" / name).exists():
            continue
        if (base / "output" / name / "state.json").exists():
            continue
        st = [p for p in (base / "staging").glob(name + "*") if p.is_dir() and time.time() - p.stat().st_mtime < 2400] \
            if (base / "staging").exists() else []
        if st:                                 # Claude નું બીજું run અત્યારે એ જ તારીખ બનાવી રહ્યું છે
            log(f"  ⏳ {name}: staging માં બની રહ્યું છે – package હમણાં નથી લાવતો")
            continue
        if man.get("kit") != kit_id(base):
            flag = base / "logs" / f".kit_{date}"
            if not flag.exists():
                flag.write_text("")
                log(f"  ⚠ {name}: package જૂના code થી બનેલું છે – Claude ને video kit update કરવા કહો")
                notify("વિડિયો kit જૂની છે", "Claude ને 'video kit update કરો' કહો")
            continue
        blob = get(URL + f"{name}.bin?h={info['sha256'][:12]}")
        if hashlib.sha256(blob).hexdigest() != info["sha256"]:
            log(f"  ⚠ {name}: package અધૂરું મળ્યું – 10 મિનિટ પછી ફરી")
            continue
        z = zipfile.ZipFile(io.BytesIO(unseal(blob, key(base))))
        tmp = base / "staging" / f".fetch-{name}"
        shutil.rmtree(tmp, ignore_errors=True)
        for n in z.namelist():
            if not OK_NAME.fullmatch(n):
                raise ValueError(f"package માં અજાણી file: {n}")
            p = tmp / n
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(z.read(n))
        s = json.loads((tmp / "script.json").read_text(encoding="utf-8"))
        if s.get("date") != date or (s.get("lang", "gu") == "hi") != name.endswith("-hi"):
            raise ValueError(f"{name}: script ની તારીખ કે ભાષા ખોટી")
        if check and not check(tmp):           # slides અને Mac નો code મેળ ન ખાય તો વિડિયો અટકે – એટલે inbox માં ન મૂકો
            log(f"  ⚠ {name}: package ની slides Mac ના code સાથે મેળ ખાતી નથી – છોડ્યું (video kit update કરાવો)")
            shutil.rmtree(tmp, ignore_errors=True)
            continue
        old = time.time() - 60                 # તરત શરૂ થાય (SETTLE_SECONDS ની રાહ નહીં)
        os.utime(tmp / "script.json", (old, old))
        tmp.replace(base / "inbox" / name)
        log(f"  📥 {name}: રાત્રે તૈયાર થયેલું package આવ્યું ({len(blob) // 1048576} MB)")
        new.append(name)
    return new


def selftest(get, base=BASE) -> str:
    """logs/.autofetch_test મૂકીએ તો એક વાર: download + ખોલવાનું ચકાસે, inbox માં કંઈ મૂકતું નથી."""
    man = json.loads(get(URL + "ready.json").decode("utf-8"))
    out = [f"kit {'OK' if man.get('kit') == kit_id(base) else 'અલગ'}"]
    for name, info in man["files"].items():
        z = zipfile.ZipFile(io.BytesIO(unseal(get(URL + f"{name}.bin"), key(base))))
        out.append(f"{name}: {len(z.namelist())} files, {'OK' if all(OK_NAME.fullmatch(n) for n in z.namelist()) else 'ખોટી'}")
    return "; ".join(out)


KIT_ENV = "CHANNEL_NAME CHANNEL_NAME_HI TICKER_TEXT TICKER_TEXT_HI TIMER_SECONDS SHORT HI_LONG TRANSITIONS FOOTER_TEXT APP_PDF APP_PROMO".split()


def make_kit(out: Path, base=BASE) -> str:
    """slides બનાવવા જોઈતી બધી file (કોઈ API key/token વગર) → lock કરેલી kit.bin. code કે instructions.md બદલાય ત્યારે ફરી."""
    out.mkdir(parents=True, exist_ok=True)
    fs = [p for p in base.glob("*.py") if not p.name.startswith((".", "voice_", "meta_post"))]
    fs += [base / n for n in ("instructions.md", "logo.png", "logo_hi.png")]
    for d in ("assets", "fonts", "examples"):
        fs += [p for p in (base / d).rglob("*") if p.is_file() and not p.name.startswith(".")]
    env = "".join(ln for ln in (base / ".env").open(encoding="utf-8") if ln.split("=")[0].strip() in KIT_ENV) \
        if (base / ".env").exists() else ""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(set(fs)):
            z.write(p, p.relative_to(base).as_posix())
        z.writestr(".env", env)
    (out / "kit.bin").write_bytes(seal(buf.getvalue(), key(base)))
    shutil.copy(base / "autofetch.py", out / "autofetch.py")
    return f"{len(fs)} files, kit {kit_id(base)}"


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "pack":
        print("OK", json.dumps(pack(sys.argv[2], Path(sys.argv[3])), ensure_ascii=False))
    elif len(sys.argv) == 3 and sys.argv[1] == "kit":
        print("OK", make_kit(Path(sys.argv[2])))
    elif len(sys.argv) == 2 and sys.argv[1] == "id":
        print(kit_id())
