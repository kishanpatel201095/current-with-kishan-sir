"""python3 open_kit.py KEY_HEX DEST – kit.bin ખોલીને DEST માં મૂકે (video ના slides બનાવવા)"""
import io, sys, zipfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import autofetch as A
k, d = bytes.fromhex(sys.argv[1]), Path(sys.argv[2])
zipfile.ZipFile(io.BytesIO(A.unseal(Path(__file__).with_name("kit.bin").read_bytes(), k))).extractall(d)
(d / ".video_key").write_text(sys.argv[1])
for x in ("inbox", "logs", "staging"): (d / x).mkdir(exist_ok=True)
print("OK", d)
