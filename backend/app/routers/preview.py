import hashlib
import json
import re
import shutil
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse

from ..agent import tools
from ..engine import jobs, stage
from ..engine.outputs import film
from ..engine.outputs.base import asset_map
from .agents import require_window
from .window import kit_folder

router = APIRouter(prefix="/api", tags=["preview"])
FILES = {"film.html": "text/html", "world.js": "text/javascript", "data.js": "text/javascript", "cursor.svg": "image/svg+xml"}
KEY = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,219}$")
DRAFTS_KEPT = 10
_tables: dict[str, tuple[int, dict]] = {}


def stages_root(folder: Path) -> Path:
    return folder / "builds" / "preview"


def run_preview(params: dict, job: jobs.Job) -> dict:
    job.update(0.05, "resolving the build")
    doc, folder = tools._resolved(params)
    draft = isinstance(params.get("document"), dict)
    if draft:
        key = "draft-" + hashlib.sha1(json.dumps(doc, sort_keys=True).encode("utf-8")).hexdigest()[:8]
    else:
        key = stage.key(doc)
        path = stage.save_build(doc, folder)
        jobs.notify({"type": "build", "key": key, "document": str(path)})
    base = f"/api/stages/{folder.name}/{key}/"
    link = film.Link("")
    bed_url = None
    if doc.get("bed"):
        file = (asset_map(doc, folder).get(doc["bed"]) or {}).get("file")
        if file and Path(file).is_file():
            bed_url = link.add(doc["bed"], Path(file))
        else:
            link.notes.append(f"the bed {doc['bed']} is not on disk, so the preview is silent")
    else:
        link.notes.append("this cut has no music bed in the kit, so it previews on the silent bed")
    job.check()
    job.update(0.2, "staging the film")
    film.stage_film(doc, folder, stages_root(folder) / key, link)
    drafts = sorted((p for p in stages_root(folder).glob("draft-*") if p.is_dir() and "__" not in p.name), key=lambda p: p.stat().st_mtime, reverse=True)
    for old in drafts[DRAFTS_KEPT:]:
        shutil.rmtree(old, ignore_errors=True)
    return {"key": key, "draft": draft, "base": base, "entry": "film.html", "frames": doc["frames"], "fps": doc["fps"], "width": doc["width"],
            "height": doc["height"], "markers": doc["markers"], "bed_url": bed_url, "track": doc.get("track"),
            "shots": [{"id": s["id"], "scene": s["scene"], "type": s["type"], "start": s["start"], "frames": s["frames"]} for s in doc["shots"]],
            "claims": doc["claims"], "claims_under_check": [c["id"] for c in doc["claims"] if c["status"] == "check"],
            "assets": [{k: a[k] for k in ("id", "kind", "licence", "credit") if k in a} for a in doc.get("assets", [])], "notes": link.notes,
            "placeholders": doc.get("placeholders", [])}


def _stage(kit_id: str, key: str) -> Path:
    if not KEY.match(key):
        raise HTTPException(404, "no such stage")
    return stages_root(kit_folder(kit_id)) / key


@router.get("/stages/{kit_id}/{key}/{file}")
async def stage_file(request: Request, kit_id: str, key: str, file: str) -> FileResponse:
    require_window(request)
    if file not in FILES:
        raise HTTPException(404, f"{file} is not part of a staged film")
    path = _stage(kit_id, key) / file
    if not path.is_file():
        raise HTTPException(404, "that film has not been staged")
    return FileResponse(path, media_type=FILES[file], headers={"cache-control": "no-cache"})


def _table(stage_dir: Path) -> dict:
    path = stage_dir / "media.json"
    try:
        stamp = path.stat().st_mtime_ns
    except OSError:
        raise HTTPException(404, "that film has not been staged") from None
    cached = _tables.get(str(path))
    if cached is None or cached[0] != stamp:
        try:
            cached = (stamp, json.loads(path.read_text(encoding="utf-8")))
        except (OSError, ValueError):
            raise HTTPException(404, "that film's media list is not readable") from None
        _tables[str(path)] = cached
    return cached[1]


@router.get("/stages/{kit_id}/{key}/m/{mid}")
@router.get("/stages/{kit_id}/{key}/m/{mid}/{name:path}")
async def stage_media(request: Request, kit_id: str, key: str, mid: str, name: str = "") -> FileResponse:
    require_window(request)
    registered = _table(_stage(kit_id, key)).get(mid)
    if registered is None:
        raise HTTPException(404, f"the film has no media {mid!r}")
    base = Path(registered)
    if not name:
        target = base
    else:
        if not base.is_dir():
            raise HTTPException(404, f"{mid} is a single file")
        try:
            target = (base / name).resolve()
        except (OSError, ValueError):
            raise HTTPException(404, "no such file") from None
        if base.resolve() not in target.parents:
            raise HTTPException(404, "no such file")
    if not target.is_file():
        raise HTTPException(404, "no such file")
    return FileResponse(target, headers={"cache-control": "private, max-age=3600" if name else "private, no-cache"})
