import shutil
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool

from .. import outbox
from ..agent import agent_config as cfg
from ..engine import jobs, templates
from .agents import require_window
from .api import _engine
from .jobs import _job
from .window import KEY, _json

router = APIRouter(prefix="/api/android", tags=["android"])


def _allowed(request: Request) -> None:
    require_window(request)
    if not cfg.on_android():
        raise HTTPException(404, "Not Found")


@router.post("/outbox")
async def receive(request: Request, name: str) -> dict:
    _allowed(request)
    target = None
    done = False
    size = 0
    try:
        target = outbox.place(name)
        with open(target, "xb") as out:
            async for part in request.stream():
                size += len(part)
                if size > outbox.LIMIT:
                    raise HTTPException(413, f"the file is larger than {outbox.LIMIT >> 20} MB")
                out.write(part)
        done = True
    except OSError as exc:
        raise HTTPException(400, f"could not write the file: {exc.strerror or exc}") from None
    finally:
        if target is not None and not done:
            shutil.rmtree(target.parent, ignore_errors=True)
    return {"path": str(target), "name": target.name}


def _template(template_id: str) -> Path:
    target = outbox.place(f"{template_id}.fptemplate")
    try:
        return _engine(templates.export, template_id, target)
    except BaseException:
        shutil.rmtree(target.parent, ignore_errors=True)
        raise


@router.post("/outbox/made")
async def made(request: Request) -> dict:
    _allowed(request)
    body = await _json(request)
    template_id, job_id, film = (str(body.get(k) or "") for k in ("template", "job", "film"))
    if template_id:
        if not KEY.match(template_id):
            raise HTTPException(404, "there is no such template")
        try:
            path = await run_in_threadpool(_template, template_id)
        except OSError as exc:
            raise HTTPException(400, f"could not write the file: {exc.strerror or exc}") from None
    elif job_id:
        path = Path(jobs.file_of(_job(job_id)) or "")
    else:
        path = outbox.rendered(film)
    if path is None or not path.is_file():
        raise HTTPException(404, "that file is no longer here; make it again")
    return {"path": str(path), "name": path.name}
