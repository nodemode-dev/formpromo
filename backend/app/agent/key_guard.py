import json
import re

from . import agent_config as cfg
from . import session

MCP = "/mcp"
OPEN = frozenset({("GET", "/api/health"), ("HEAD", "/api/health"), ("GET", "/api/boot"), ("POST", "/api/agent/session")})
REFUSED = f"only the {cfg.APP_NAME} window can do this"
NO_AGENT_KEY = (f"Outside agents reach {cfg.APP_NAME} through `{cfg.APP_ID} mcp`, which sends the agent key {cfg.APP_NAME} writes to its data "
                "folder at each start; this call had no valid key")
SCOPE_KEY = f"{cfg.APP_ID}_caller"


def _headers(scope) -> dict:
    return {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}


def caller(scope) -> str | None:
    headers = _headers(scope)
    if session.is_window(headers):
        return "window"
    if session.is_inapp(headers):
        return "tab"
    if session.is_agent(headers):
        return "agent"
    return None


def _plain(path: str) -> str:
    return re.sub("/{2,}", "/", path)


def guarded(path: str) -> bool:
    path = _plain(path)
    return path.startswith("/api/") or path == "/api" or path == MCP or path.startswith(MCP + "/")


def admitted(scope) -> tuple[bool, str | None]:
    method, path = scope.get("method"), _plain(str(scope.get("path", "")))
    if not guarded(path) or method == "OPTIONS" or (method, path) in OPEN:
        return True, caller(scope)
    who = caller(scope)
    if path == MCP or path.startswith(MCP + "/"):
        return who is not None, who
    if who == "window":
        return True, who
    if method in ("GET", "HEAD") and (session.signed_stage(scope) or session.signed_read(scope)):
        return True, "signed"
    return False, who


class KeyGuard:
    def __init__(self, app) -> None:
        self.app = app

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        ok, who = admitted(scope)
        if ok:
            scope[SCOPE_KEY] = who
            await self.app(scope, receive, send)
            return
        path = str(scope.get("path", ""))
        detail = NO_AGENT_KEY if path == MCP or path.startswith(MCP + "/") else REFUSED
        body = json.dumps({"detail": detail}).encode("utf-8")
        await send({"type": "http.response.start", "status": 403, "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
        await send({"type": "http.response.body", "body": body})
