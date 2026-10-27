import hashlib
import json
import re
import shutil
import subprocess
from pathlib import Path

IMAGE = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".tif", ".tiff", ".bmp"}
VIDEO = {".mp4", ".mov", ".m4v", ".webm", ".mkv"}
AUDIO = {".wav", ".aif", ".aiff", ".mp3", ".flac", ".m4a", ".ogg"}
FONT = {".ttf", ".otf", ".woff", ".woff2"}
LOGO = {".svg"}
THUMB_EDGE = 320


def kind_of(path: Path) -> str | None:
    if path.is_dir():
        return "take" if (path / "shot.json").is_file() else "still-set"
    suffix = path.suffix.lower()
    if path.name == "session.json":
        return "session-log"
    for kind, suffixes in (("image", IMAGE), ("video", VIDEO), ("audio", AUDIO), ("font", FONT), ("logo", LOGO)):
        if suffix in suffixes:
            return kind
    return None


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def sha256(path: Path) -> str:
    if not path.is_dir():
        return file_sha256(path)
    h = hashlib.sha256()
    for f in sorted(p for p in path.rglob("*") if p.is_file()):
        h.update(f.relative_to(path).as_posix().encode("utf-8") + b"\0" + file_sha256(f).encode("ascii") + b"\n")
    return h.hexdigest()


def size(path: Path) -> int:
    return sum(p.stat().st_size for p in path.rglob("*") if p.is_file()) if path.is_dir() else path.stat().st_size


def probe(path: Path, kind: str) -> dict:
    facts: dict = {}
    if kind == "image":
        try:
            from PIL import Image
            with Image.open(path) as im:
                facts["width"], facts["height"] = im.size
        except Exception:
            pass
    elif kind in ("video", "audio") and shutil.which("ffprobe"):
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height,r_frame_rate",
                            "-of", "json", str(path)], capture_output=True, text=True, timeout=60)
        if r.returncode == 0:
            data = json.loads(r.stdout or "{}")
            duration = (data.get("format") or {}).get("duration")
            if duration:
                facts["duration"] = round(float(duration), 3)
            for s in data.get("streams", []):
                if s.get("codec_type") == "video" and s.get("width"):
                    facts["width"], facts["height"] = s["width"], s["height"]
                    num, _, den = (s.get("r_frame_rate") or "0/1").partition("/")
                    if float(den or 1) and float(num):
                        facts["fps"] = round(float(num) / float(den or 1), 3)
                    break
    return facts


def thumbnail(src: Path, dest: Path, kind: str) -> bool:
    if kind != "image":
        return False
    try:
        from PIL import Image
        with Image.open(src) as im:
            im.thumbnail((THUMB_EDGE, THUMB_EDGE))
            dest.parent.mkdir(parents=True, exist_ok=True)
            im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB").save(dest, "WEBP", quality=80)
        return True
    except Exception:
        return False


def asset_id(name: str, taken: set[str]) -> str:
    base = re.sub(r"[^A-Za-z0-9_.-]+", "-", name).strip("-._") or "asset"
    base = base[:56]
    candidate, n = base, 2
    while candidate in taken:
        candidate, n = f"{base}-{n}", n + 1
    return candidate
