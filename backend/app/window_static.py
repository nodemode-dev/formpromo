import sys
from pathlib import Path

from fastapi import FastAPI
from starlette.exceptions import HTTPException
from starlette.staticfiles import StaticFiles

from .agent import agent_config as cfg
from .engine.paths import REPO, frozen

API_PREFIXES = ("api", "mcp")


def dist() -> Path | None:
    explicit = cfg.env("WINDOW_DIST")
    if explicit:
        found = Path(explicit).expanduser()
    elif frozen():
        found = Path(sys._MEIPASS) / "frontend_dist"
    else:
        found = REPO / "frontend" / "dist"
    return found if (found / "index.html").is_file() else None


class WindowFiles(StaticFiles):
    async def get_response(self, path: str, scope):
        fallback = False
        try:
            response = await super().get_response(path, scope)
        except HTTPException as e:
            if e.status_code != 404 or path.split("/")[0] in API_PREFIXES or scope["method"] not in ("GET", "HEAD") or "." in path.rsplit("/", 1)[-1]:
                raise
            response = await super().get_response("index.html", scope)
            fallback = True
        if fallback or path in ("", ".", "index.html"):
            response.headers["cache-control"] = "no-store"
        elif path.startswith("assets/"):
            response.headers["cache-control"] = "public, max-age=31536000, immutable"
        return response


def mount_window(app: FastAPI) -> bool:
    folder = dist()
    if folder is None:
        return False
    app.mount("/", WindowFiles(directory=folder, html=True), name="window")
    return True
