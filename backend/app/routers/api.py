import asyncio
import shutil
import tempfile
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, PlainTextResponse
from starlette.background import BackgroundTask

from .. import __version__, sysmem
from ..agent import agent_config as cfg
from ..agent import session
from ..agent.bus import bus
from ..agent.tools import _build
from ..engine import EngineError, kits, paths, templates
from .agents import require_window

router = APIRouter(prefix="/api", tags=["engine"])
NOTICES_CAP = 16 * 1024 * 1024
CHUNK = 1 << 20


def _max_bytes() -> int:
    try:
        return int(cfg.env("UPLOAD_MAX_MB", "4096")) * (1 << 20)
    except ValueError:
        return 4096 << 20


def _engine(fn, *args):
    try:
        return fn(*args)
    except EngineError as e:
        raise HTTPException(400, str(e)) from None


async def _save_upload(upload: UploadFile, folder: Path, limit: int) -> Path:
    name = Path(upload.filename or "upload").name
    dest = folder / name
    written = 0
    with open(dest, "wb") as fh:
        while True:
            chunk = await upload.read(CHUNK)
            if not chunk:
                break
            written += len(chunk)
            if written > limit:
                raise HTTPException(413, f"{name} is larger than {limit >> 20} MB ({cfg.ENV_PREFIX}_UPLOAD_MAX_MB)")
            fh.write(chunk)
    return dest


@router.get("/health")
def health() -> dict:
    return {"status": "ok", "app": cfg.APP_ID, "version": __version__, "memory": sysmem.memory()}


@router.get("/notices", response_class=PlainTextResponse)
def notices() -> str:
    try:
        with open(paths.NOTICES, encoding="utf-8") as handle:
            text = handle.read(NOTICES_CAP + 1)
    except OSError:
        raise HTTPException(404, "The third-party notices are not in this build") from None
    if len(text) > NOTICES_CAP:
        raise HTTPException(500, "The third-party notices file is larger than expected")
    return text


@router.get("/kits")
def kit_list() -> dict:
    return {"kits": kits.listing()}


@router.post("/kits")
async def kit_create(request: Request) -> dict:
    require_window(request)
    body = await request.json()
    path = _engine(kits.new, body.get("id", ""), body.get("name") or body.get("id", ""), body.get("product"))
    await bus.broadcast({"type": "kits"})
    return {"created": str(path)}


@router.get("/kits/{kit_id}")
def kit_get(kit_id: str) -> dict:
    return _engine(kits.load, kit_id)[0]


@router.get("/kits/{kit_id}/check")
def kit_check(kit_id: str, deep: int = 0) -> dict:
    errors, notes = _engine(kits.check, kit_id, bool(deep))
    return {"valid": not errors, "errors": errors, "notes": notes}


@router.post("/kits/{kit_id}/assets")
async def kit_upload(request: Request, kit_id: str, files: list[UploadFile] = File(...), licence: str = Form(...),
                     role: str | None = Form(None), credit: str | None = Form(None)) -> dict:
    require_window(request)
    limit = _max_bytes()
    with tempfile.TemporaryDirectory(prefix=f"{cfg.APP_ID}-upload-") as tmp:
        saved = []
        for i, upload in enumerate(files):
            folder = Path(tmp) / str(i)
            folder.mkdir()
            saved.append(str(await _save_upload(upload, folder, limit)))
        added = await asyncio.get_running_loop().run_in_executor(None, _engine, kits.add, kit_id, saved, licence, role, credit, False)
    await bus.broadcast({"type": "kit", "id": kit_id})
    return {"added": added}


@router.get("/templates")
def template_list() -> dict:
    return {"templates": templates.listing()}


@router.get("/scene-params")
def scene_params() -> dict:
    return templates.scene_params()


@router.get("/templates/{template_id}")
def template_get(template_id: str) -> dict:
    return _engine(templates.load, template_id)[0]


@router.post("/templates")
async def template_create(request: Request) -> dict:
    require_window(request)
    body = await request.json()
    path = _engine(templates.new, body.get("id", ""), body.get("name") or body.get("id", ""))
    await bus.broadcast({"type": "templates"})
    return {"created": str(path)}


@router.post("/templates/{template_id}/duplicate")
async def template_duplicate(request: Request, template_id: str) -> dict:
    require_window(request)
    body = await request.json()
    path = _engine(templates.duplicate, template_id, body.get("id", ""), body.get("name"))
    await bus.broadcast({"type": "templates"})
    return {"created": str(path)}


@router.get("/templates/{template_id}/export")
def template_export(template_id: str) -> FileResponse:
    out = Path(tempfile.mkdtemp(prefix=f"{cfg.APP_ID}-export-"))
    try:
        path = _engine(templates.export, template_id, out / f"{template_id}.fptemplate")
    except Exception:
        shutil.rmtree(out, ignore_errors=True)
        raise
    return FileResponse(path, media_type="application/zip", filename=path.name, background=BackgroundTask(shutil.rmtree, out, ignore_errors=True))


@router.post("/templates/import")
async def template_import(request: Request, file: UploadFile = File(...), replace: bool = Form(False), dry: int = 0) -> dict:
    require_window(request)
    with tempfile.TemporaryDirectory(prefix=f"{cfg.APP_ID}-import-") as tmp:
        saved = await _save_upload(file, Path(tmp), _max_bytes())
        if dry:
            try:
                return templates.import_(saved, replace, True)
            except EngineError as e:
                return {"valid": False, "template": None, "errors": [str(e)], "exists": False, "files": []}
        path = _engine(templates.import_, saved, replace)
    await bus.broadcast({"type": "templates"})
    return {"imported": str(path)}


@router.post("/builds")
async def build(request: Request) -> dict:
    require_window(request)
    body = await request.json()
    missing = [k for k in ("kit", "cut") if not isinstance(body.get(k), str) or not body.get(k)]
    if not (isinstance(body.get("template"), str) and body["template"]) and not isinstance(body.get("document"), dict):
        missing.insert(1, "template")
    if missing:
        raise HTTPException(400, "a build needs " + ", ".join(missing))
    out = await asyncio.get_running_loop().run_in_executor(None, _engine, _build, body)
    if out["document"]:
        await bus.broadcast({"type": "build", "key": out["key"], "document": out["document"]})
    return out


@router.websocket("/live")
async def live(ws: WebSocket) -> None:
    if not session.ws_window(ws):
        await ws.close(code=4403)
        return
    await ws.accept()
    bus.windows.add(ws)
    try:
        await ws.send_json({"type": "hello", "version": __version__})
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        bus.windows.discard(ws)
