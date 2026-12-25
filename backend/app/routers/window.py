import asyncio
import os
import re
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse

from .. import __version__
from ..agent import agent_config as cfg
from ..android_guard import on_android, program
from ..agent import consent, session, terminal, window_flags
from ..agent import workspace as agent_workspace
from ..agent.bus import bus
from ..engine import EngineError, catalog, ingest, jsonfile, kits, outputs, posters, templates
from ..engine.outputs import film
from ..engine.paths import ROOTS, WORKSPACE
from .agents import require_window
from .api import _engine
from .jobs import check_params, submit_job

router = APIRouter(prefix="/api", tags=["window"])
KEY = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,219}$")


async def _run(fn, *args):
    return await asyncio.get_running_loop().run_in_executor(None, _engine, fn, *args)


async def _json(request: Request) -> dict:
    try:
        body = await request.json()
    except ValueError:
        raise HTTPException(400, "the request body is not JSON") from None
    if not isinstance(body, dict):
        raise HTTPException(400, "the request body must be a JSON object")
    return body


def kit_folder(kit_id: str) -> Path:
    if not kits.REF.match(kit_id):
        raise HTTPException(404, f"no kit {kit_id!r}")
    try:
        return kits.load(kit_id)[1]
    except EngineError as e:
        raise HTTPException(404, str(e)) from None


def _found(kit: dict, asset_id: str) -> dict:
    asset = next((a for a in kit["assets"] if a["id"] == asset_id), None)
    if asset is None:
        raise HTTPException(404, f"the kit has no asset {asset_id!r}")
    return asset


@router.get("/boot")
async def boot(request: Request) -> dict:
    if not session.is_window(request.headers):
        return {"app": cfg.APP_ID, "version": __version__, "window": False}
    state = consent.state()
    loop = asyncio.get_running_loop()
    rows = await loop.run_in_executor(None, lambda: (kits.listing(), templates.listing()))
    return {"app": cfg.APP_ID, "version": __version__, "window": session.is_window(request.headers),
            "roots": {"workspace": str(WORKSPACE), **{k: ROOTS[k] for k in ("kits", "templates_user", "film")},
                      "data": str(cfg.data_dir()), "data_source": "env" if cfg.env("DATA_DIR") else "platform", "agent": str(agent_workspace.root())},
            "tools": {"ffmpeg": program("ffmpeg") is not None, "chromium": not on_android() and film.chromium_found(), "terminal": terminal.enabled()},
            "kits": rows[0], "templates": rows[1], "policy": state["policy"], "windows": state["windows"],
            "open": cfg.env("OPEN").strip() or None}


@router.get("/window/flags")
async def flags_read(request: Request) -> dict:
    require_window(request)
    return window_flags.read()


@router.post("/window/flags")
async def flags_write(request: Request) -> dict:
    require_window(request)
    return window_flags.write(await _json(request))


@router.get("/open-file")
async def open_file(request: Request, path: str = "") -> FileResponse:
    require_window(request)
    target = Path(path)
    opened = cfg.env("OPEN").strip()
    inbox = (cfg.data_dir().parent / "Inbox").resolve() if on_android() else None
    shared = inbox is not None and target.is_absolute() and inbox in target.resolve().parents
    if not (opened or shared) or not target.is_absolute() or target.suffix.lower() != ".fptemplate" or not target.is_file() \
            or not (shared or target.resolve() == Path(opened).resolve()):
        raise HTTPException(404, f"there is no template file at {path}")
    return FileResponse(target, media_type="application/zip", filename=target.name)


@router.get("/contracts/scene-types")
async def scene_types() -> dict:
    return await _run(catalog.scene_types)


def _patched(kit_id: str, section: str, value, merge: bool, base) -> dict:
    kit = kits.update(kit_id, section, value, merge, base)
    return {"section": section, "value": kit[section], "revision": kits.revision(kits.locate(kit_id).parent)}


@router.patch("/kits/{kit_id}/{section}")
async def kit_section(request: Request, kit_id: str, section: str) -> dict:
    require_window(request)
    body = await _json(request)
    if "value" not in body:
        raise HTTPException(400, "a section change needs a value")
    out = await _run(_patched, kit_id, section, body["value"], bool(body.get("merge", True)), body.get("base", ...))
    await bus.broadcast({"type": "kit", "id": kit_id})
    return out


@router.patch("/kits/{kit_id}/assets/{asset_id}")
async def kit_asset_edit(request: Request, kit_id: str, asset_id: str) -> dict:
    require_window(request)
    asset = await _run(kits.edit_asset, kit_id, asset_id, await _json(request))
    await bus.broadcast({"type": "kit", "id": kit_id})
    return asset


@router.delete("/kits/{kit_id}/assets/{asset_id}")
async def kit_asset_remove(request: Request, kit_id: str, asset_id: str, files: int = 0):
    require_window(request)
    out = await _run(_remove, kit_id, asset_id, bool(files))
    if isinstance(out, JSONResponse):
        return out
    await bus.broadcast({"type": "kit", "id": kit_id})
    return out


def _remove(kit_id: str, asset_id: str, files: bool):
    try:
        return kits.remove_asset(kit_id, asset_id, files)
    except kits.InUse as e:
        return JSONResponse({"detail": str(e), "used_by": e.used_by}, status_code=409)


@router.post("/kits/{kit_id}/assets/paths")
async def kit_add_paths(request: Request, kit_id: str) -> dict:
    require_window(request)
    body = await _json(request)
    paths = body.get("paths")
    if not isinstance(paths, list) or not paths or not all(isinstance(p, str) for p in paths):
        raise HTTPException(400, "paths must be a list of absolute file or folder paths")
    for p in paths:
        if not Path(p).is_absolute() or not os.access(p, os.R_OK):
            raise HTTPException(400, f"{p} is not an absolute path that can be read")
    added = await _run(kits.add, kit_id, paths, body.get("licence", ""), body.get("role"), body.get("credit"), bool(body.get("in_place")))
    await bus.broadcast({"type": "kit", "id": kit_id})
    return {"added": added}


def _thumb(kit_id: str, asset_id: str) -> Path:
    kit, folder = kits.load(kit_id)
    asset = _found(kit, asset_id)
    thumb = folder / kits.THUMBS / f"{asset_id}.webp"
    src = (folder / asset["path"]).resolve()
    if src.is_file() and src.suffix.lower() == ".svg":
        return src
    if src.exists() and (not thumb.is_file() or (src.is_file() and thumb.stat().st_mtime < src.stat().st_mtime)):
        ingest.thumbnail(src, thumb, asset["kind"])
    if not thumb.is_file():
        raise HTTPException(404, f"asset {asset_id} has no picture to show")
    return thumb


@router.get("/kits/{kit_id}/thumb/{asset_id}")
async def kit_thumb(request: Request, kit_id: str, asset_id: str) -> FileResponse:
    require_window(request)
    kit_folder(kit_id)
    thumb = await asyncio.get_running_loop().run_in_executor(None, _thumb, kit_id, asset_id)
    return FileResponse(thumb, media_type="image/svg+xml" if thumb.suffix.lower() == ".svg" else "image/webp", headers={"cache-control": "private, no-cache"})


@router.get("/kits/{kit_id}/asset/{asset_id}/file")
async def kit_asset_file(request: Request, kit_id: str, asset_id: str) -> FileResponse:
    require_window(request)
    folder = kit_folder(kit_id)
    asset = _found(kits.load(kit_id)[0], asset_id)
    path = (folder / asset["path"]).resolve()
    if not path.is_file():
        raise HTTPException(404, f"asset {asset_id} is not a file on disk at {path}")
    return FileResponse(path, headers={"cache-control": "private, no-cache"})


def _builds(kit_id: str) -> dict:
    folder = kits.load(kit_id)[1]
    status = outputs.status(folder)
    documents = []
    for name in status["documents"]:
        path = Path(name)
        try:
            doc = jsonfile.read(path)
        except EngineError:
            continue
        documents.append({"key": path.name[:-len(".document.json")], "cut": doc.get("cut"), "track": doc.get("track"), "aspect": doc.get("aspect"),
                          "template": (doc.get("template") or {}).get("id"), "path": name, "mtime": round(path.stat().st_mtime, 3)})
    documents.sort(key=lambda d: d["mtime"], reverse=True)
    return {**status, "documents": documents}


@router.get("/kits/{kit_id}/builds")
async def kit_builds(kit_id: str) -> dict:
    kit_folder(kit_id)
    return await _run(_builds, kit_id)


@router.post("/kits/{kit_id}/music/cut")
async def kit_music_cut(request: Request, kit_id: str):
    require_window(request)
    kit_folder(kit_id)
    body = await _json(request)
    return submit_job("music-cut", check_params("music-cut", {**{k: body.get(k) for k in ("track", "cut", "seconds", "replace")}, "kit": kit_id}))


@router.put("/templates/{template_id}")
async def template_save(request: Request, template_id: str) -> dict:
    require_window(request)
    body = await _json(request)
    if not isinstance(body.get("document"), dict):
        raise HTTPException(400, "a template save needs a document")
    path = await _run(templates.update, template_id, body["document"])
    await bus.broadcast({"type": "templates"})
    return {"saved": str(path), "document": jsonfile.read(path / templates.TEMPLATE_FILE)}


@router.post("/templates/validate")
async def template_validate(request: Request) -> dict:
    body = await _json(request)
    document = body.get("document")
    errors = templates.check(document) if isinstance(document, dict) else ["the document must be a JSON object"]
    return {"valid": not errors, "errors": errors}


def _from_build(body: dict) -> Path:
    key = body.get("key")
    if not isinstance(key, str) or not KEY.match(key):
        raise EngineError("name the build by its key (the file name before .document.json)")
    folder = kits.load(str(body.get("kit", "")))[1]
    doc = jsonfile.read(folder / "builds" / f"{key}.document.json")
    return templates.from_document(doc, str(body.get("id", "")), body.get("name") or None)


@router.post("/templates/from-build")
async def template_from_build(request: Request) -> dict:
    require_window(request)
    body = await _json(request)
    path = await _run(_from_build, body)
    await bus.broadcast({"type": "templates"})
    return {"created": str(path), "id": path.name}


@router.delete("/templates/{template_id}")
async def template_remove(request: Request, template_id: str) -> dict:
    require_window(request)
    await _run(templates.remove, template_id)
    await bus.broadcast({"type": "templates"})
    return {"deleted": template_id}


@router.get("/templates/{template_id}/poster")
async def template_poster(template_id: str, aspect: str | None = None) -> FileResponse:
    try:
        tpl, folder = templates.load(template_id)
    except EngineError as e:
        raise HTTPException(404, str(e)) from None
    found = posters.find(template_id, tpl.get("version", ""), folder, tpl.get("origin", "builtin"), aspect, (tpl.get("aspects") or [None])[0])
    if found is None:
        raise HTTPException(404, f"template {template_id} has no poster yet")
    return FileResponse(found, media_type="image/webp", headers={"cache-control": "no-cache"})


def _poster_job(body: dict, ids: list[str] | None, every: bool):
    kit = body.get("kit") or posters.SAMPLE
    _engine(posters.sample_kit, kit)
    return submit_job("posters", {"ids": ids, "all": every, "kit": kit, "cut": body.get("cut"), "aspect": body.get("aspect"), "force": bool(body.get("force"))})


@router.post("/templates/{template_id}/poster")
async def template_poster_make(request: Request, template_id: str):
    require_window(request)
    body = await _json(request)
    _engine(templates.load, template_id)
    return await asyncio.get_running_loop().run_in_executor(None, _poster_job, body, [template_id], False)


@router.post("/templates/posters")
async def template_posters_make(request: Request):
    require_window(request)
    body = await _json(request)
    ids = body.get("ids")
    if not body.get("all") and not (isinstance(ids, list) and ids):
        raise HTTPException(400, "name the templates (ids) or ask for all of them")
    return await asyncio.get_running_loop().run_in_executor(None, _poster_job, body, ids if isinstance(ids, list) else None, bool(body.get("all")))
