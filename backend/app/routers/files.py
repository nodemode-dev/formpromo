import os
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request

from ..agent import agent_config as cfg
from ..agent import session
from ..agent import workspace

router = APIRouter(prefix="/api/fs", tags=["files"])
MAX_ENTRIES = 5000
STANDARD = ("Desktop", "Documents", "Downloads", "Movies", "Videos", "Pictures", "Music")


def _window_only(request: Request) -> None:
    if not session.is_window(request.headers):
        raise HTTPException(403, f"only the {cfg.APP_NAME} window can do this")


def _resolve(raw: str | None) -> Path:
    if not raw:
        return Path.home()
    p = Path(os.path.expanduser(raw))
    if not p.is_absolute():
        raise HTTPException(400, "paths must be absolute")
    return Path(os.path.normpath(p))


@router.get("/roots")
def roots(request: Request) -> dict:
    _window_only(request)
    home = Path.home()
    places = [{"name": "Home", "path": str(home)}]
    for name in STANDARD:
        p = home / name
        if p.is_dir():
            places.append({"name": name, "path": str(p)})
    for name, p in ((cfg.APP_NAME, cfg.data_dir()), ("Agent workspace", workspace.root())):
        if p.is_dir():
            places.append({"name": name, "path": str(p)})
    return {"places": places, "home": str(home), "sep": os.sep}


@router.get("/list")
def listing(request: Request, path: str | None = None, hidden: bool = False) -> dict:
    _window_only(request)
    p = _resolve(path)
    if not p.is_dir():
        raise HTTPException(404, f"not a folder: {p}")
    found = []
    try:
        with os.scandir(p) as it:
            for e in it:
                if not hidden and e.name.startswith("."):
                    continue
                try:
                    found.append((not e.is_dir(), e.name.lower(), e))
                except OSError:
                    continue
    except PermissionError:
        raise HTTPException(422, f"cannot read {p}: permission denied") from None
    except OSError as exc:
        raise HTTPException(400, f"cannot read {p}: {exc.strerror or exc}") from None
    found.sort(key=lambda t: (t[0], t[1]))
    truncated = len(found) > MAX_ENTRIES
    entries = []
    for not_dir, _, e in found[:MAX_ENTRIES]:
        try:
            st = e.stat()
        except OSError:
            continue
        entries.append({"name": e.name, "path": str(p / e.name), "dir": not not_dir, "size": st.st_size if not_dir else 0, "mtime": st.st_mtime})
    parent = str(p.parent) if p.parent != p else None
    return {"path": str(p), "parent": parent, "entries": entries, "truncated": truncated}
