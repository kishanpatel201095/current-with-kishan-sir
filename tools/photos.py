#!/usr/bin/env python3
"""Current With Kishan Sir: adds freely licensed photos to current-affairs items.

The daily pipeline may put  "imgFile": "<file name on Wikimedia Commons>"  and  "imgAlt": "<what the photo shows>"
on a news item. This script (run by GitHub Actions, which can reach Wikimedia) asks Wikimedia Commons for that
file's licence and author. Only when the licence allows reuse does it write

    "img": {"src": <500px thumbnail on Wikimedia's image servers>, "credit": "<author> / Wikimedia Commons · <licence>",
            "page": <file page>, "alt": <imgAlt>}

Otherwise the photo is dropped. "imgFile" is always removed, so nothing is retried forever.
Photos from newspapers, agencies or any other site are never used.

  python3 tools/photos.py [ca/2026-12-22.json ...]     (no arguments: every ca/*.json)
"""
import glob, html, json, os, re, sys, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://commons.wikimedia.org/w/api.php"
AGENT = "CurrentWithKishanSir/1.0 (https://current.teachingkishan.com; teachingkishan@gmail.com)"
# Licences that allow reuse in an app that may carry ads. Anything with NC (non-commercial) or ND is refused.
ALLOWED = re.compile(r"^(cc0|cc[ -]by([ -]sa)?([ -]\d(\.\d)?)?( \w+)?|public domain|pd\b.*|godl.*|no restrictions|attribution)$", re.I)
# Only real photos of the subject: never logos, emblems, seals, flags, maps, icons or diagrams.
NOT_A_PHOTO = re.compile(r"logo|emblem|seal|coat[_ ]of[_ ]arms|insignia|flag|icon|symbol|map|diagram|chart|\.svg$", re.I)
REFUSED = re.compile(r"\bnc\b|\bnd\b|non-?commercial|fair use|copyright", re.I)


def text(value):
    value = re.sub(r"<[^>]+>", " ", str(value or ""))
    return " ".join(html.unescape(value).split())


def lookup(name):
    """Returns the img object for a Commons file name, or None with a reason."""
    name = name.replace(" ", "_").removeprefix("File:")
    if NOT_A_PHOTO.search(name):
        return None, "looks like a logo, emblem, flag or map, not a photo"
    query = urllib.parse.urlencode({"action": "query", "format": "json", "titles": "File:" + name, "prop": "imageinfo",
                                    "iiprop": "url|extmetadata|mime", "iiurlwidth": "500"})
    req = urllib.request.Request(API + "?" + query, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.load(r)
    page = next(iter(data.get("query", {}).get("pages", {}).values()), {})
    info = (page.get("imageinfo") or [None])[0]
    if not info:
        return None, "file not found on Commons"
    meta = info.get("extmetadata", {})
    licence = text(meta.get("LicenseShortName", {}).get("value"))
    if info.get("mime") not in ("image/jpeg", "image/png", "image/webp"):
        return None, "not a photo format: " + str(info.get("mime"))
    if not licence or REFUSED.search(licence) or not ALLOWED.match(licence):
        return None, "licence not allowed: " + (licence or "none stated")
    src = info.get("thumburl") or info.get("url") or ""
    if not re.match(r"https://(upload|thumb)\.wikimedia\.org/", src):
        return None, "unexpected image address: " + src[:120]
    artist = text(meta.get("Artist", {}).get("value"))
    artist = re.sub(r"^(.{3,40}?)(?: \1)+$", r"\1", artist)[:60] or "Wikimedia Commons contributor"  # "Unknown author Unknown author" -> once
    credit = f"{artist} / Wikimedia Commons · {licence}"
    return {"src": src, "credit": credit, "page": info.get("descriptionurl", ""), "alt": ""}, "ok"


LOG = []


def main():
    files = sys.argv[1:] or sorted(glob.glob(os.path.join(ROOT, "ca", "*.json")))
    for path in files:
        try:
            with open(path, encoding="utf-8") as f:
                doc = json.load(f)
        except (OSError, ValueError):
            continue
        changed = False
        for item in doc.get("items", []):
            if not isinstance(item, dict) or "imgFile" not in item:
                continue
            name = str(item.pop("imgFile") or "")
            alt = str(item.pop("imgAlt", "") or "")
            changed = True
            if not name or item.get("img"):
                continue
            try:
                img, why = lookup(name)
            except Exception as e:  # network or API trouble: leave the item without a photo
                img, why = None, f"lookup failed: {e}"
            LOG.append(f"{os.path.basename(path)} | {name} | {why}")
            print(LOG[-1])
            if img:
                img["alt"] = alt[:120]
                item["img"] = img
        if changed:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(doc, f, ensure_ascii=False, indent=1)
                f.write("\n")
    if LOG:  # what happened to each proposed photo in the last run (kept in the repository so it can be read later)
        with open(os.path.join(ROOT, "ca", "photos-log.txt"), "w", encoding="utf-8") as f:
            f.write("\n".join(LOG) + "\n")


if __name__ == "__main__":
    main()
