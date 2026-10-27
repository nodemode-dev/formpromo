import json
import shutil
import subprocess
from pathlib import Path

from PIL import Image

from .. import EngineError, stage
from ..paths import REPO
from .base import Output, asset_map

FILM = REPO / "pipeline" / "film"
STILL = {"image", "logo"}


def _size(path: Path) -> tuple[int, int]:
    with Image.open(path) as im:
        return im.size


def _take(asset: dict, cache: Path, fps: int) -> dict | None:
    folder = Path(asset["file"])
    if asset["kind"] == "video" and folder.is_file():
        out = cache / f"{asset['id']}-frames"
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
    return {"dir": sub.as_uri(), "w": w, "h": h, "vw": vw, "vh": vh, "length": round(last["t"] + last.get("dur", 0), 4),
            "frames": [{"t": round(f["t"], 4), "file": f["file"]} for f in frames],
            "events": [{k: e[k] for k in ("t", "kind", "x", "y", "label") if k in e} for e in shot.get("events", [])]}


def _credits(doc: dict, assets: dict) -> dict:
    used = []
    for a in doc.get("assets", []):
        found = assets.get(a["id"]) or {}
        used.append({"id": a["id"], "kind": a.get("kind") or found.get("kind"), "licence": a.get("licence") or found.get("licence") or "",
                     "credit": a.get("credit") or found.get("credit") or ""})
    return {"assets": used, "claims": [{"text": c["text"], "source": c.get("source", "")} for c in doc.get("claims", [])]}


def stage_film(doc: dict, kit_folder: Path, out: Path) -> Path:
    assets = asset_map(doc, kit_folder)
    cache = kit_folder / "builds" / "media"
    table = {}
    for aid, a in assets.items():
        f = Path(a["file"])
        if a["kind"] in STILL and f.is_file() and f.suffix.lower() != ".svg":
            w, h = _size(f)
            table[aid] = {"url": f.resolve().as_uri(), "w": w, "h": h}
        elif a["kind"] in ("take", "video"):
            t = _take(a, cache, doc["fps"])
            if t:
                table[aid] = t
        elif a["kind"] == "still-set" and f.is_dir():
            first = sorted(p for p in f.rglob("*") if p.suffix.lower() in (".png", ".jpg", ".jpeg"))
            if first:
                w, h = _size(first[0])
                table[aid] = {"url": first[0].resolve().as_uri(), "w": w, "h": h}
    pal = (doc.get("style") or {}).get("palette") or {}
    data = {"width": doc["width"], "height": doc["height"], "fps": doc["fps"], "frames": doc["frames"], "bpm": doc.get("bpm") or 120,
            "markers": {k: v for k, v in (doc.get("markers") or {}).items()}, "shots": doc["shots"], "assets": table,
            "style": {"accent": pal.get("accent") or "#f97316", "p1": pal.get("paint-1") or "#3A7BFF"},
            "credits": _credits(doc, assets), "product": (doc.get("kit") or {}).get("name") or ""}
    out.mkdir(parents=True, exist_ok=True)
    shutil.copy2(FILM / "film.html", out / "film.html")
    shutil.copy2(FILM / "world.js", out / "world.js")
    (out / "data.js").write_text("window.FILM=" + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
    return out


class Film(Output):
    name = "film"
    label = "Film"
    makes = "the finished MP4, rendered by FormPromo's own film renderer from the takes, with the bed"

    def detect(self) -> dict:
        return {"available": shutil.which("ffmpeg") is not None, "renderer": str(FILM / "film.html")}

    def realise(self, doc: dict, kit_folder: Path, options: dict) -> dict:
        key = stage.key(doc)
        work = stage_film(doc, kit_folder, kit_folder / "builds" / "film" / key)
        bed = (asset_map(doc, kit_folder).get(doc.get("bed")) or {}).get("file")
        out = Path(options["out"]).expanduser() if options.get("out") else kit_folder / "builds" / f"{key}.mp4"
        if out.is_dir() or out.suffix.lower() != ".mp4":
            out = out / f"{key}.mp4"
        out.parent.mkdir(parents=True, exist_ok=True)
        cmd = ["python3", str(FILM / "render.py"), str(work), str(out)]
        if bed and Path(bed).is_file():
            cmd += ["--audio", str(bed)]
        if options.get("sfx", True):
            cmd += ["--sfx"]
        cmd += ["--blur", str(int(options.get("blur") or 4)), "--crf", str(int(options.get("crf") or 18))]
        if options.get("frames"):
            cmd += ["--frames", ",".join(str(int(f)) for f in options["frames"]), "--stills", str(work / "stills")]
        r = subprocess.run(cmd, capture_output=True, text=True)
        lines = [l for l in r.stdout.splitlines() if l.startswith("{")]
        report = json.loads(lines[-1]) if lines else {}
        if r.returncode:
            raise EngineError(f"the film renderer stopped ({r.returncode}): {(report.get('errors') or [r.stderr.strip()[-400:]])}")
        return {"output": self.name, "file": str(out) if not options.get("frames") else None, "stills": report.get("stills"), "stage": str(work),
                "frames": report.get("frames")}
