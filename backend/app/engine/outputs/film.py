import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path
from typing import Callable

from PIL import Image

from .. import EngineError, jobs, motion, stage
from ..paths import REPO, frozen
from .base import Output, asset_map

FILM = REPO / "pipeline" / "film"
STILL = {"image", "logo"}
FONT_FILES = (".ttf", ".otf", ".woff", ".woff2")
PROGRESS = re.compile(r"^frame (\d+)/(\d+)")
DEPENDENCIES = "import numpy, PIL, playwright"
FIX_PYTHON = "run ./formpromo install-desktop (formpromo.bat install-desktop on Windows) to add Playwright to the engine's venv"
FIX_CHROMIUM = f'run "{sys.executable}" -m playwright install chromium'
FIX_FFMPEG = "install ffmpeg and put it on the PATH (https://ffmpeg.org/download.html)"
_probe: dict = {"at": 0.0, "ok": None, "why": ""}


class Link:
    def __init__(self, base: str):
        self.base = base
        self.media: dict[str, str] = {}
        self.notes: list[str] = []

    def add(self, key: str, path: Path) -> str:
        self.media[key] = str(Path(path).resolve())
        return f"{self.base}m/{key}"


def python() -> list[str]:
    return [sys.executable, "--script"] if frozen() else [sys.executable]


def chromium_found() -> bool:
    places = []
    if os.environ.get("PLAYWRIGHT_BROWSERS_PATH") and os.environ["PLAYWRIGHT_BROWSERS_PATH"] != "0":
        places.append(Path(os.environ["PLAYWRIGHT_BROWSERS_PATH"]))
    home = Path.home()
    places += [home / ".cache" / "ms-playwright", home / "Library" / "Caches" / "ms-playwright"]
    if os.environ.get("LOCALAPPDATA"):
        places.append(Path(os.environ["LOCALAPPDATA"]) / "ms-playwright")
    return any(p.is_dir() and any(p.glob("chromium-*")) for p in places)


_chromium: dict = {"installing": False, "error": "", "at": 0.0}


def _install_chromium() -> None:
    try:
        from playwright._impl._driver import compute_driver_executable, get_driver_env

        node, cli = compute_driver_executable()
        proc = subprocess.run([node, cli, "install", "chromium"], env=get_driver_env(), capture_output=True, text=True,
                              timeout=1800, stdin=subprocess.DEVNULL)
        if proc.returncode != 0:
            lines = [ln.strip() for ln in f"{proc.stderr or ''}\n{proc.stdout or ''}".splitlines() if ln.strip()]
            _chromium.update(error=(lines[-1] if lines else "unknown error")[:300], at=time.time())
    except Exception as exc:
        _chromium.update(error=f"{type(exc).__name__}: {str(exc)[:300]}", at=time.time())
    finally:
        _chromium["installing"] = False


def _chromium_problem() -> tuple[str, str]:
    if not frozen():
        return "Chromium for Playwright is not installed", FIX_CHROMIUM
    if not _chromium["installing"] and (not _chromium["error"] or time.time() - _chromium["at"] > 60):
        _chromium.update(installing=True, error="")
        threading.Thread(target=_install_chromium, name="chromium-install", daemon=True).start()
    if _chromium["installing"]:
        return "Chromium for the film renderer is downloading (about 150 MB, once)", "wait for the download to finish"
    return f"Chromium did not download ({_chromium['error']})", "check the network; FormPromo tries again within a minute"


def _dependencies() -> tuple[bool, str]:
    if frozen():
        return True, ""
    if time.monotonic() - _probe["at"] > 60 or _probe["ok"] is None:
        try:
            r = subprocess.run([*python(), "-c", DEPENDENCIES], capture_output=True, text=True, timeout=30)
            ok, why = r.returncode == 0, (r.stderr.strip().splitlines() or [""])[-1]
        except (OSError, subprocess.SubprocessError) as e:
            ok, why = False, str(e)
        _probe.update(at=time.monotonic(), ok=ok, why=why)
    return _probe["ok"], _probe["why"]


def run(cmd: list[str], progress: Callable[[int, int], None] | None = None, register: Callable | None = None) -> tuple[int, dict, str]:
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, start_new_session=os.name != "nt")
    jobs.track(proc)
    try:
        if register:
            register(proc)
        out: list[str] = []
        drain = threading.Thread(target=lambda: out.extend(proc.stdout), daemon=True)
        drain.start()
        tail: list[str] = []
        for line in proc.stderr:
            found = PROGRESS.match(line)
            if found and progress:
                progress(int(found.group(1)), int(found.group(2)))
            else:
                tail = (tail + [line.rstrip()])[-8:]
        code = proc.wait()
        drain.join(5)
    finally:
        jobs.untrack(proc)
    lines = [l for l in out if l.startswith("{")]
    return code, json.loads(lines[-1]) if lines else {}, "\n".join(tail)[-400:]


def _size(path: Path) -> tuple[int, int]:
    with Image.open(path) as im:
        return im.size


SVG_MAX_BYTES = 2_000_000
SVG_UNSAFE = re.compile(r"<script|<foreignObject|<iframe|<!ENTITY|javascript:|\bon[a-z]+\s*=|(?:href|src)\s*=\s*[\"']\s*(?:https?:|//)|url\(\s*[\"']?\s*(?:https?:|//)", re.I)
SVG_ROOT = re.compile(r"<svg\b[^>]*>", re.I | re.S)
SVG_NUMBER = re.compile(r"^\s*([0-9]*\.?[0-9]+)\s*(?:px)?\s*$")
STYLE_NAME = re.compile(r"^[A-Za-z0-9_-]{1,32}$")
STYLE_HEX = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")
STYLE_HEX_ALPHA = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")
STYLE_FACE = re.compile(r"^[A-Za-z0-9 ._-]{1,64}$")


def _svg_size(path: Path) -> tuple[int, int] | None:
    try:
        if path.stat().st_size > SVG_MAX_BYTES:
            return None
        text = path.read_text(encoding="utf-8", errors="strict")
    except (OSError, UnicodeError):
        return None
    root = SVG_ROOT.search(text)
    if not root or SVG_UNSAFE.search(text):
        return None
    attrs = dict((k.lower(), v) for k, v in re.findall(r"([A-Za-z:-]+)\s*=\s*\"([^\"]*)\"", root.group(0)))
    w, h = (SVG_NUMBER.match(attrs.get(k, "")) for k in ("width", "height"))
    if w and h and float(w.group(1)) > 0 and float(h.group(1)) > 0:
        return max(1, round(float(w.group(1)))), max(1, round(float(h.group(1))))
    box = [float(x) for x in re.findall(r"-?[0-9]*\.?[0-9]+", attrs.get("viewbox", ""))]
    if len(box) == 4 and box[2] > 0 and box[3] > 0:
        return max(1, round(box[2])), max(1, round(box[3]))
    return 512, 512


def _style(style: dict) -> dict:
    pal = style.get("palette") or {}
    named = {k: v.strip() for k, v in pal.items() if STYLE_NAME.match(str(k)) and isinstance(v, str) and STYLE_HEX.match(v.strip())}
    main = {k: v.strip() for k, v in pal.items() if k in ("accent", "paint-1") and isinstance(v, str) and STYLE_HEX_ALPHA.match(v.strip())}
    out = {"accent": main.get("accent") or "#f97316", "p1": main.get("paint-1") or "#3A7BFF"}
    if named:
        out["palette"] = named
    for n in (2, 3, 4):
        if named.get(f"paint-{n}"):
            out[f"p{n}"] = named[f"paint-{n}"]
    faces = {k: v.strip() for k, v in (style.get("type") or {}).items() if STYLE_NAME.match(str(k)) and isinstance(v, str) and STYLE_FACE.match(v.strip())}
    if faces:
        out["type"] = faces
    never = [x.strip()[:200] for x in (style.get("never") or []) if isinstance(x, str) and x.strip()][:12]
    if never:
        out["never"] = never
    return out


def _frames_name(asset: dict, file: Path, fps: int) -> str:
    facts = file.stat()
    digest = hashlib.sha256(f"{asset.get('sha256')}:{facts.st_size}:{facts.st_mtime_ns}:{fps}".encode()).hexdigest()[:12]
    return f"{asset['id']}-{digest}-frames"


def _take(asset: dict, cache: Path, fps: int, link: Link | None = None) -> dict | None:
    folder = Path(asset["file"])
    if asset["kind"] == "video" and folder.is_file():
        out = cache / _frames_name(asset, folder, fps)
        if not (out / "shot.json").is_file():
            out.mkdir(parents=True, exist_ok=True)
            (out / "f").mkdir(exist_ok=True)
            r = subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(folder), "-vf", f"fps={fps}", "-q:v", "3", str(out / "f" / "%05d.jpg")],
                               capture_output=True, text=True)
            if r.returncode:
                raise EngineError(f"{asset['id']}: ffmpeg could not read the video ({r.stderr.strip()[-200:]})")
            files = sorted(p.name for p in (out / "f").glob("*.jpg"))
            w, h = _size(out / "f" / files[0])
            (out / "shot.json").write_text(json.dumps({"size": [w, h], "events": [],
                                                       "frames": [{"file": f, "t": i / fps, "dur": 1 / fps} for i, f in enumerate(files)]}), encoding="utf-8")
        folder = out
    if not (folder / "shot.json").is_file():
        return None
    shot = json.loads((folder / "shot.json").read_text(encoding="utf-8"))
    frames = shot.get("frames") or []
    if not frames:
        return None
    sub = folder / "f"
    w, h = _size(sub / frames[0]["file"])
    vw, vh = shot.get("size") or [w, h]
    last = frames[-1]
    return {"dir": link.add(asset["id"], sub) if link else sub.as_uri(), "w": w, "h": h, "vw": vw, "vh": vh, "length": round(last["t"] + last.get("dur", 0), 4),
            "frames": [{"t": round(f["t"], 4), "file": f["file"]} for f in frames], "prof": _profile(sub / last["file"]),
            "events": [{k: e[k] for k in ("t", "kind", "x", "y", "label") if k in e} for e in shot.get("events", [])]}


def _profile(path: Path) -> dict:
    import numpy as np
    k = 8
    a = np.asarray(Image.open(path).convert("L"), dtype="float32")
    e = np.zeros_like(a)
    e[:, 1:] += np.abs(np.diff(a, axis=1))
    e[1:, :] += np.abs(np.diff(a, axis=0))
    h, w = (a.shape[0] // k) * k, (a.shape[1] // k) * k
    cells = e[:h, :w].reshape(h // k, k, w // k, k).mean(axis=(1, 3))
    return {"k": k, "ink": ["".join("1" if v > 3.0 else "0" for v in row) for row in cells]}


def _credits(doc: dict, assets: dict) -> dict:
    used = []
    for a in doc.get("assets", []):
        found = assets.get(a["id"]) or {}
        used.append({"id": a["id"], "kind": a.get("kind") or found.get("kind"), "licence": a.get("licence") or found.get("licence") or "",
                     "credit": a.get("credit") or found.get("credit") or ""})
    return {"assets": used, "claims": [{"id": c.get("id"), "text": c["text"], "source": c.get("source", "")} for c in doc.get("claims", [])]}


def stage_film(doc: dict, kit_folder: Path, out: Path, link: Link | None = None, overlay: bool = False) -> Path:
    assets = asset_map(doc, kit_folder)
    cache = kit_folder / "builds" / "media"
    table = {}
    where = lambda aid, f: link.add(aid, f) if link else f.resolve().as_uri()
    for aid, a in assets.items():
        f = Path(a["file"])
        if a["kind"] in STILL and f.is_file() and f.suffix.lower() == ".svg":
            box = _svg_size(f)
            if box:
                table[aid] = {"url": where(aid, f), "w": box[0], "h": box[1]}
        elif a["kind"] in STILL and f.is_file():
            w, h = _size(f)
            table[aid] = {"url": where(aid, f), "w": w, "h": h}
        elif a["kind"] == "font" and f.is_file() and f.suffix.lower() in FONT_FILES:
            table[aid] = {"url": where(aid, f), "font": [aid, f.stem]}
        elif a["kind"] in ("take", "video"):
            t = _take(a, cache, doc["fps"], link)
            if t:
                table[aid] = t
        elif a["kind"] == "still-set" and f.is_dir():
            first = sorted(p for p in f.rglob("*") if p.suffix.lower() in (".png", ".jpg", ".jpeg"))
            if first:
                w, h = _size(first[0])
                table[aid] = {"url": where(aid, first[0]), "w": w, "h": h, "all": [{"url": where(f"{aid}.{n}", p), "w": _size(p)[0], "h": _size(p)[1]} for n, p in enumerate(first)]}
        if link and aid not in table and a["kind"] in ("image", "logo", "take", "video", "still-set"):
            link.notes.append(f"{aid} is not drawn in the preview ({'an SVG with a script, a remote reference or more than 2 MB' if f.suffix.lower() == '.svg' and f.is_file() else 'not found or not readable at ' + str(f)})")
    data = {"width": doc["width"], "height": doc["height"], "fps": doc["fps"], "frames": doc["frames"], "bpm": doc.get("bpm") or 120,
            "markers": {k: v for k, v in (doc.get("markers") or {}).items()}, "shots": doc["shots"], "assets": table,
            "style": _style(doc.get("style") or {}),
            "credits": _credits(doc, assets), "product": (doc.get("kit") or {}).get("name") or ""}
    style = doc.get("style") or {}
    data["motion"] = {"profile": motion.resolve_profile(style.get("motion")), "table": motion.table()}
    data["safe"] = motion.zone(style, doc["aspect"])
    if overlay:
        data["overlay"] = True
    if doc.get("captions"):
        data["captions"] = doc["captions"]
    out.mkdir(parents=True, exist_ok=True)
    shutil.copy2(FILM / "film.html", out / "film.html")
    shutil.copy2(FILM / "world.js", out / "world.js")
    if (REPO / "assets" / "formpromo_cursor.svg").is_file():
        shutil.copy2(REPO / "assets" / "formpromo_cursor.svg", out / "cursor.svg")
    (out / "data.js").write_text("window.FILM=" + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
    if link:
        (out / "media.json").write_text(json.dumps(link.media), encoding="utf-8")
    return out


def _discard(part: Path) -> None:
    for wait in (0, 0.2, 0.5, 1, 2):
        time.sleep(wait)
        try:
            part.unlink(missing_ok=True)
            return
        except PermissionError as e:
            held = e
    print(f"formpromo: {part} could not be removed: {held}", file=sys.stderr)


class Film(Output):
    name = "film"
    label = "Film"
    makes = "the finished MP4, rendered by FormPromo's own film renderer from the takes, with the bed"

    def detect(self) -> dict:
        found = {"available": True, "renderer": str(FILM / "film.html")}
        ok, why = _dependencies()
        problems = []
        if shutil.which("ffmpeg") is None:
            problems.append(("ffmpeg is not on the PATH", FIX_FFMPEG))
        if not ok:
            problems.append((f"the render step's Python lacks numpy, Pillow or Playwright ({why})", FIX_PYTHON))
        if not chromium_found():
            problems.append(_chromium_problem())
        if problems:
            found.update(available=False, reason="; ".join(p[0] for p in problems), fix=" and ".join(p[1] for p in problems))
        return found

    def realise(self, doc: dict, kit_folder: Path, options: dict) -> dict:
        key = stage.key(doc)
        work = stage_film(doc, kit_folder, kit_folder / "builds" / "film" / key, overlay=bool(options.get("safe_overlay")))
        bed = (asset_map(doc, kit_folder).get(doc.get("bed")) or {}).get("file")
        out = Path(options["out"]).expanduser() if options.get("out") else kit_folder / "builds" / f"{key}.mp4"
        if out.is_dir() or out.suffix.lower() != ".mp4":
            out = out / f"{key}.mp4"
        out.parent.mkdir(parents=True, exist_ok=True)
        cmd = [*python(), str(FILM / "render.py"), str(work), str(out)]
        if bed and Path(bed).is_file():
            cmd += ["--audio", str(bed)]
        if options.get("sfx", True):
            cmd += ["--sfx"]
        cmd += ["--blur", str(int(options.get("blur") or 4)), "--crf", str(int(options.get("crf") or 18))]
        if options.get("frames"):
            cmd += ["--frames", ",".join(str(int(f)) for f in options["frames"]), "--stills", str(work / "stills")]
        code = 1
        try:
            code, report, tail = run(cmd, options.get("progress"), options.get("register"))
        finally:
            if code and not options.get("frames"):
                _discard(out.with_name(f"{out.stem}.partial{out.suffix}"))
        if code:
            raise EngineError(f"the film renderer stopped ({code}): {(report.get('errors') or [tail])}")
        return {"output": self.name, "file": str(out) if not options.get("frames") else None, "stills": report.get("stills"), "stage": str(work),
                "frames": report.get("frames")}
