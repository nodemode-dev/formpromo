import asyncio
import atexit
import contextlib
import datetime
import json
import os
import secrets
import socket
from urllib.parse import urlsplit

import uvicorn
from fastapi import FastAPI, Request
from starlette.responses import JSONResponse, Response

from . import __version__
from .agent import agent_config as cfg
from .agent import consent
from .agent.bus import bus
from .agent.local_guard import LOOPBACK_HOSTS
from .agent.tools import _resolved
from .engine import EngineError, kits, outputs, resolve, templates

CONTRACT = 1
FORMAT = "formpromo-panel"
BODY_CAP = 64 * 1024
ALLOWED_METHODS = {"GET", "POST", "OPTIONS"}
TEMPLATE_KEYS = ("id", "name", "origin", "wave", "cuts", "aspects", "hosts", "description", "tags", "needs")
STATE: dict = {"token": None, "port": None, "server": None, "task": None, "sock": None}


def record_path():
    return cfg.data_dir() / "panel.json"


def publish(port: int, token: str) -> None:
    record = {"format": FORMAT, "contract": CONTRACT, "url": f"http://127.0.0.1:{port}", "token": token, "pid": os.getpid(), "version": __version__,
              "started": datetime.datetime.now(datetime.UTC).isoformat(timespec="seconds")}
    path = record_path()
    staged = path.with_name("panel.json.tmp")
    fd = os.open(staged, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh:
        fh.write(json.dumps(record))
    os.replace(staged, path)
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass
    atexit.register(withdraw)


def withdraw() -> None:
    path = record_path()
    try:
        if json.loads(path.read_text(encoding="utf-8")).get("pid") == os.getpid():
            path.unlink()
    except (OSError, ValueError):
        pass


def _loopback_client(value: str) -> bool:
    import ipaddress
    try:
        return ipaddress.ip_address(value).is_loopback
    except ValueError:
        return value in ("testclient", "testserver")


class PanelGuard:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "lifespan":
            return await self.app(scope, receive, send)
        if scope["type"] != "http":
            if scope["type"] == "websocket":
                await send({"type": "websocket.close", "code": 4403})
            return
        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}
        refused = self.refuse(scope, headers)
        if refused:
            return await JSONResponse({"error": f"{cfg.APP_NAME}'s panel socket refused this request ({refused})"}, status_code=403)(scope, receive, send)
        if scope["method"] == "OPTIONS":
            return await Response(status_code=204, headers={
                "Access-Control-Allow-Origin": "null", "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
                "Access-Control-Allow-Headers": f"content-type, {cfg.PANEL_HEADER}", "Access-Control-Allow-Private-Network": "true",
                "Access-Control-Max-Age": "600", "Vary": "Origin"})(scope, receive, send)
        token = STATE["token"] or ""
        sent = headers.get(cfg.PANEL_HEADER, "")
        if not token or not sent or not secrets.compare_digest(sent.encode("utf-8"), token.encode("utf-8")):
            return await JSONResponse({"error": "the panel token is missing or stale; read panel.json again"}, status_code=401)(scope, receive, send)
        if scope["method"] == "POST":
            if "application/json" not in headers.get("content-type", "").lower():
                return await self.reply(scope, receive, send, 415, "send JSON")
            length = headers.get("content-length", "")
            if not length.isdigit():
                return await self.reply(scope, receive, send, 411, "send a content-length")
            if int(length) > BODY_CAP:
                return await self.reply(scope, receive, send, 413, f"the body is at most {BODY_CAP // 1024} KB")

        async def safe_send(message):
            if message["type"] == "http.response.start":
                message.setdefault("headers", []).extend([(b"access-control-allow-origin", b"null"), (b"vary", b"Origin"), (b"cache-control", b"no-store"),
                                                          (b"x-content-type-options", b"nosniff")])
            await send(message)

        await self.app(scope, receive, safe_send)

    async def reply(self, scope, receive, send, status: int, text: str):
        async def safe_send(message):
            if message["type"] == "http.response.start":
                message.setdefault("headers", []).extend([(b"access-control-allow-origin", b"null"), (b"vary", b"Origin"), (b"cache-control", b"no-store")])
            await send(message)

        await JSONResponse({"error": text}, status_code=status)(scope, receive, safe_send)

    def refuse(self, scope, headers) -> str | None:
        if scope["method"] not in ALLOWED_METHODS:
            return "method"
        try:
            host = (urlsplit("http://" + headers.get("host", "")).hostname or "").lower()
        except ValueError:
            return "bad host"
        if host not in LOOPBACK_HOSTS:
            return "host"
        if not _loopback_client((scope.get("client") or ("",))[0]):
            return "client"
        origin = headers.get("origin")
        if origin is not None:
            if origin.strip().lower() != "null":
                return "origin"
        elif headers.get("sec-fetch-site", "").strip().lower() == "cross-site":
            return "cross-site"
        return None


panel_app = FastAPI(title=f"{cfg.APP_NAME} panel socket", version=__version__, docs_url=None, redoc_url=None, openapi_url=None)


def _fail(status: int, text: str) -> JSONResponse:
    return JSONResponse({"error": text}, status_code=status)


async def _blocking(fn, *args):
    return await asyncio.get_running_loop().run_in_executor(None, fn, *args)


async def _read_gate() -> JSONResponse | None:
    denied = await consent.gate(cfg.PANEL_SOURCE, False, "formvfx_panel_read", {}, True)
    return _fail(403, denied) if denied else None


@panel_app.get("/panel/hello")
async def hello() -> dict:
    return {"app": cfg.APP_ID, "version": __version__, "contract": CONTRACT, "policy": consent.policy(), "formvfx_host": True}


@panel_app.get("/panel/kits")
async def kit_list():
    if (denied := await _read_gate()):
        return denied
    rows = await _blocking(kits.listing)
    return {"kits": [{k: v for k, v in row.items() if k != "path"} for row in rows]}


def _kit_detail(ref: str) -> dict:
    kit, _ = kits.load(ref)
    errors, notes = kits.check(ref)
    music = kit.get("music", [])
    cuts = []
    for g in kit.get("targets", []):
        if g["cut"] not in cuts:
            cuts.append(g["cut"])
    for t in music:
        for cut in t.get("beds", {}):
            if cut not in cuts:
                cuts.append(cut)
    return {"id": kit["id"], "name": kit.get("name", ""), "product": (kit.get("info") or {}).get("product", {}).get("name", ""),
            "targets": [{k: g[k] for k in ("cut", "aspect", "track") if g.get(k)} for g in kit.get("targets", [])],
            "tracks": [{"id": t["id"], "title": t.get("title") or t["id"], "cuts": list(t.get("beds", {}))} for t in music],
            "cuts": cuts, "check": {"valid": not errors, "errors": errors, "notes": notes}}


@panel_app.get("/panel/kits/{kit_id}")
async def kit_get(kit_id: str):
    if (denied := await _read_gate()):
        return denied
    try:
        return await _blocking(_kit_detail, kit_id)
    except EngineError as e:
        return _fail(400, str(e))


def _formvfx_templates() -> list[dict]:
    return [{k: row.get(k) for k in TEMPLATE_KEYS} for row in templates.listing() if "formvfx" in row.get("hosts", [])]


@panel_app.get("/panel/templates")
async def template_list():
    if (denied := await _read_gate()):
        return denied
    return {"templates": await _blocking(_formvfx_templates)}


def _fit(kit_ref: str, cut: str, track: str | None) -> list[dict]:
    kit, _ = kits.load(kit_ref)
    rows = []
    for row in _formvfx_templates():
        entry = {"template": row["id"], "fits": False, "reason": "", "aspects": row["aspects"], "warnings": []}
        try:
            own = cut if cut in row["cuts"] else (row["cuts"] or [cut])[0]
            doc = resolve.resolve(kit, templates.load(row["id"])[0], own, track)
            entry.update(fits=True, warnings=[c["id"] for c in doc["claims"] if c["status"] == "check"])
        except EngineError as e:
            entry["reason"] = str(e)
        except (KeyError, TypeError, ValueError, IndexError) as e:
            entry["reason"] = f"template {row['id']} could not be resolved for this kit ({type(e).__name__}: {e})"
        rows.append(entry)
    return rows


@panel_app.get("/panel/fit")
async def fit(kit: str = "", cut: str = "", track: str = ""):
    if (denied := await _read_gate()):
        return denied
    if not kit or not cut:
        return _fail(400, "fit needs kit and cut")
    try:
        return {"rows": await _blocking(_fit, kit, cut, track or None)}
    except EngineError as e:
        return _fail(400, str(e))


def _program(args: dict) -> dict:
    doc, folder = _resolved(args)
    tid = (doc.get("template") or {}).get("id")
    hosts = templates.load(tid)[0].get("hosts", []) if tid else []
    if "formvfx" not in hosts:
        raise EngineError(f"template {tid} does not list FormVFX among its hosts ({', '.join(hosts)})")
    options = {"mode": args["mode"]}
    if args.get("title"):
        options["title"] = args["title"]
    program = outputs.OUTPUTS["formvfx"].program(doc, folder, options)
    stats = program["stats"]
    notes = list(program["notes"]) + [f"claim {c['id']} is under check" for c in doc["claims"] if c["status"] == "check"]
    return {"program": program, "notes": notes,
            "summary": {"steps": stats["steps"], "layers": stats["layers"], "controls": stats["controls"], "seconds": round(doc["frames"] / doc["fps"], 3),
                        "aspect": doc["aspect"], "title": program["title"]}}


def _text(body: dict, key: str, limit: int = 200) -> str | None:
    value = body.get(key)
    if value is None or value == "":
        return None
    if not isinstance(value, str) or len(value) > limit:
        raise EngineError(f"{key} must be text of at most {limit} characters")
    return value


@panel_app.post("/panel/program")
async def program(request: Request):
    try:
        body = json.loads(await request.body())
    except ValueError:
        return _fail(400, "the body is not JSON")
    if not isinstance(body, dict):
        return _fail(400, "the body must be an object")
    try:
        args = {k: _text(body, k) for k in ("kit", "template", "cut", "track", "aspect", "title")}
    except EngineError as e:
        return _fail(400, str(e))
    missing = [k for k in ("kit", "template", "cut") if not args[k]]
    if missing:
        return _fail(400, "a build needs " + ", ".join(missing))
    args["mode"] = body.get("mode") or "new"
    if args["mode"] not in ("new", "place"):
        return _fail(400, "mode is new or place")
    denied = await consent.gate(cfg.PANEL_SOURCE, False, "formvfx_panel_build", {k: v for k, v in args.items() if v}, False)
    if denied:
        entry = bus.note(cfg.PANEL_SOURCE, "formvfx_panel_build", "refused")
        await bus.broadcast({"type": "activity", **entry})
        return _fail(403, denied)
    try:
        out = await _blocking(_program, args)
    except EngineError as e:
        entry = bus.note(cfg.PANEL_SOURCE, "formvfx_panel_build", "error")
        await bus.broadcast({"type": "activity", **entry})
        return _fail(400, str(e))
    entry = bus.note(cfg.PANEL_SOURCE, "formvfx_panel_build", "ok")
    await bus.broadcast({"type": "activity", **entry})
    return out


app = PanelGuard(panel_app)


class _PanelServer(uvicorn.Server):
    @contextlib.contextmanager
    def capture_signals(self):
        yield


def enabled() -> bool:
    return cfg.env("PANEL", "1").strip() != "0"


async def start() -> bool:
    if not enabled():
        return False
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind(("127.0.0.1", 0))
    sock.listen(128)
    sock.setblocking(False)
    port = sock.getsockname()[1]
    token = secrets.token_urlsafe(32)
    server = _PanelServer(uvicorn.Config(app, log_level="warning", server_header=False, proxy_headers=False, lifespan="off", ws="none"))
    STATE.update(token=token, port=port, server=server, sock=sock)
    task = asyncio.create_task(server.serve(sockets=[sock]))
    STATE["task"] = task
    for _ in range(100):
        if server.started or task.done():
            break
        await asyncio.sleep(0.05)
    if not server.started:
        await stop()
        return False
    try:
        publish(port, token)
    except OSError:
        await stop()
        return False
    return True


async def stop() -> None:
    withdraw()
    server, task, sock = STATE["server"], STATE["task"], STATE["sock"]
    STATE.update(token=None, port=None, server=None, task=None, sock=None)
    if server is not None:
        server.should_exit = True
    if task is not None:
        try:
            await asyncio.wait_for(task, 3)
        except (asyncio.TimeoutError, asyncio.CancelledError, Exception):
            task.cancel()
    if sock is not None:
        sock.close()
