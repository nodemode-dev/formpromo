import asyncio
import time
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse

from ..agent import tools
from ..engine import EngineError, jobs, music, outputs, posters, stage, templates
from .agents import require_window
from .api import _engine

router = APIRouter(prefix="/api", tags=["jobs"])
BUILD_KINDS = ("film", "formcut", "formvfx", "encode", "contact-sheet", "preview")
OUTPUT_KINDS = {"film": ("film",), "formcut": ("formcut", "contact-sheet"), "formvfx": ("formvfx", "contact-sheet"), "formencoder": ("encode",), "preview": ("preview",)}
_listing: dict = {"at": -10.0, "rows": []}


def submit_job(kind: str, params: dict) -> JSONResponse:
    try:
        job = jobs.submit(kind, params)
    except jobs.Busy as e:
        raise HTTPException(409, str(e)) from None
    except EngineError as e:
        raise HTTPException(400, str(e)) from None
    return JSONResponse({"id": job.id}, status_code=202)


def _export(kind: str):
    def runner(params: dict, job: jobs.Job):
        job.update(None, f"exporting to {kind}")
        return tools._export(kind, params)
    return runner


def _film(params: dict, job: jobs.Job):
    progress = lambda done, total: job.update(done / total if total else None, f"frame {done} of {total}")
    return tools._export("film", params, {"progress": progress, "register": job.register})


def _encode(params: dict, job: jobs.Job):
    job.update(None, "encoding")
    return tools._encode(params)


def _sheet(params: dict, job: jobs.Job):
    job.update(None, "drawing the contact sheet")
    doc, folder = tools._resolved(params)
    stage.save_build(doc, folder)
    return outputs.contact_sheet(params.get("output") or "formcut", doc, folder, params.get("times"), int(params.get("width") or 480))


def _posters(params: dict, job: jobs.Job):
    ids = params.get("ids") or []
    if params.get("all"):
        ids = [t["id"] for t in templates.listing() if params.get("force") or not t["poster"]]
    made, failed = [], {}
    for i, tid in enumerate(ids):
        job.check()
        job.update(i / len(ids), f"{tid} ({i + 1} of {len(ids)})")
        try:
            posters.render(tid, params.get("kit") or posters.SAMPLE, params.get("cut"), params.get("aspect"), None, job.register)
            made.append(tid)
        except EngineError as e:
            job.check()
            failed[tid] = str(e)
    if failed and not made:
        raise EngineError("no poster could be drawn: " + next(iter(failed.values())))
    jobs.notify({"type": "templates"})
    return {"made": made, "failed": failed}


def _music(params: dict, job: jobs.Job):
    job.update(None, "cutting the bed")
    out = music.cut_bed(params["kit"], params["track"], params["cut"], float(params["seconds"]), bool(params.get("replace")))
    jobs.notify({"type": "kit", "id": params["kit"]})
    return out


def _preview(params: dict, job: jobs.Job):
    from .preview import run_preview
    return run_preview(params, job)


jobs.RUNNERS.update({"film": _film, "formcut": _export("formcut"), "formvfx": _export("formvfx"), "encode": _encode, "contact-sheet": _sheet,
                     "posters": _posters, "preview": _preview, "music-cut": _music})


def check_params(kind: str, params) -> dict:
    if not isinstance(params, dict):
        raise HTTPException(400, "params must be an object")
    needs = ["kit", "cut"] if kind in BUILD_KINDS else ["kit", "track", "cut", "seconds"] if kind == "music-cut" else []
    missing = [k for k in needs if params.get(k) in (None, "")]
    if kind in BUILD_KINDS and not (params.get("template") or (kind == "preview" and isinstance(params.get("document"), dict))):
        missing.append("template")
    if missing:
        raise HTTPException(400, f"a {kind} job needs " + ", ".join(missing))
    if kind == "music-cut":
        try:
            float(params["seconds"])
        except (TypeError, ValueError):
            raise HTTPException(400, "seconds must be a number") from None
    if kind == "posters" and not (params.get("all") or params.get("ids")):
        raise HTTPException(400, "a posters job needs ids or all")
    return params


@router.post("/jobs")
async def job_create(request: Request) -> JSONResponse:
    require_window(request)
    try:
        body = await request.json()
    except ValueError:
        raise HTTPException(400, "the request body is not JSON") from None
    if not isinstance(body, dict) or not isinstance(body.get("kind"), str):
        raise HTTPException(400, "a job needs a kind")
    return submit_job(body["kind"], check_params(body["kind"], body.get("params") or {}))


@router.post("/preview")
async def preview_create(request: Request) -> JSONResponse:
    require_window(request)
    try:
        body = await request.json()
    except ValueError:
        raise HTTPException(400, "the request body is not JSON") from None
    return submit_job("preview", check_params("preview", body))


@router.get("/jobs")
def job_list() -> dict:
    return {"jobs": jobs.listing()}


def _job(job_id: str) -> jobs.Job:
    try:
        return jobs.get(job_id)
    except EngineError as e:
        raise HTTPException(404, str(e)) from None


@router.get("/jobs/{job_id}")
def job_get(job_id: str) -> dict:
    return _job(job_id).describe()


@router.post("/jobs/{job_id}/cancel")
def job_cancel(request: Request, job_id: str) -> dict:
    require_window(request)
    _job(job_id)
    return jobs.cancel(job_id).describe()


@router.get("/jobs/{job_id}/file")
def job_file(request: Request, job_id: str) -> FileResponse:
    require_window(request)
    name = jobs.file_of(_job(job_id))
    path = Path(name) if name else None
    if path is None or not path.is_file():
        raise HTTPException(404, "this job made no file")
    return FileResponse(path, filename=path.name)


def _detect() -> list[dict]:
    return outputs.listing()


@router.get("/outputs/formencoder/presets")
async def formencoder_presets() -> dict:
    return await asyncio.get_running_loop().run_in_executor(None, _engine, lambda: outputs.get("formencoder").presets())


@router.get("/outputs")
async def outputs_listing() -> dict:
    if time.monotonic() - _listing["at"] > 3:
        _listing["rows"] = await asyncio.get_running_loop().run_in_executor(None, _detect)
        _listing["at"] = time.monotonic()
    rows = []
    for o in _listing["rows"]:
        kinds = OUTPUT_KINDS.get(o["name"], ())
        rows.append({"running": False, "url": None, "version": None, "found": None, "canStart": bool(o.get("available")) if o["name"] == "film" else False,
                     **o, "busy": any(jobs.running(k) for k in kinds), "last": jobs.last(kinds)})
    return {"outputs": rows}
