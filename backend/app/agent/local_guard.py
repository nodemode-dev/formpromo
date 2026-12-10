import ipaddress
from urllib.parse import urlsplit

from starlette.responses import PlainTextResponse

from . import agent_config as cfg

LOOPBACK_HOSTS = {"127.0.0.1", "localhost", "::1"}
MUTATING = {"POST", "PUT", "PATCH", "DELETE"}


def _loopback_client(value: str) -> bool:
    if value in ("testclient", "testserver"):
        return True
    try:
        return ipaddress.ip_address(value).is_loopback
    except ValueError:
        return False


def _origin_key(value: str) -> tuple | None:
    try:
        parts = urlsplit(value.strip())
        port = parts.port
    except ValueError:
        return None
    if not parts.scheme or not parts.hostname:
        return None
    if port is None:
        port = {"http": 80, "https": 443}.get(parts.scheme)
    return parts.scheme.lower(), parts.hostname.lower(), port


def allowed_origin(origin: str, port: int) -> bool:
    key = _origin_key(origin)
    return key is not None and key in {k for k in (_origin_key(o) for o in cfg.window_origins(port)) if k}


def decide(scope: dict, port: int) -> str | None:
    headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}
    try:
        sent_to = urlsplit("http://" + headers.get("host", ""))
        host = (sent_to.hostname or "").lower()
        own = ("http", host, sent_to.port or 80)
    except ValueError:
        return "bad host"
    if host not in LOOPBACK_HOSTS:
        return "host"
    if not _loopback_client((scope.get("client") or ("",))[0]):
        return "client"
    origin = headers.get("origin")
    if origin is not None:
        same = own[2] == port and _origin_key(origin) == own
        if origin.strip().lower() == "null" or not (same or allowed_origin(origin, port)):
            return "origin"
    elif headers.get("sec-fetch-site", "").strip().lower() == "cross-site":
        return "cross-site"
    path = "/" + scope.get("path", "").lstrip("/")
    if scope["type"] == "http" and scope.get("method") in MUTATING and path.startswith("/api/"):
        if headers.get(cfg.HEADER_LOCAL) != "1":
            return "local header"
        if origin is None:
            return "no origin"
    return None


class LocalGuard:
    def __init__(self, app, port: int | None = None):
        self.app = app
        self.port = port

    async def __call__(self, scope, receive, send):
        if scope["type"] not in ("http", "websocket"):
            return await self.app(scope, receive, send)
        refused = decide(scope, self.port or cfg.engine_port())
        if refused:
            if scope["type"] == "websocket":
                return await send({"type": "websocket.close", "code": 4403})
            return await PlainTextResponse(f"{cfg.APP_NAME} answers only this computer's own window and agents ({refused})", status_code=403)(scope, receive, send)

        async def safe_send(message):
            if message["type"] == "http.response.start":
                message.setdefault("headers", []).append((b"x-content-type-options", b"nosniff"))
            await send(message)

        await self.app(scope, receive, safe_send)
