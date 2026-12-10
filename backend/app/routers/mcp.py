import asyncio
import json

from fastapi import APIRouter, Request, Response

from .. import __version__
from ..agent import agent_config as cfg
from ..agent import consent, session, tools
from ..agent.bus import bus
from ..engine import EngineError

router = APIRouter(tags=["mcp"])
VERSIONS = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26"]
LIST_CACHE = {"ttlMs": 60_000, "cacheScope": "private"}


def _ok(rid, result: dict, modern: bool) -> dict:
    return {"jsonrpc": "2.0", "id": rid, "result": {**result, **({"resultType": "complete"} if modern else {})}}


def _err(rid, code: int, message: str) -> dict:
    return {"jsonrpc": "2.0", "id": rid, "error": {"code": code, "message": message}}


def _json(body: dict, status: int = 200, headers: dict | None = None) -> Response:
    return Response(content=json.dumps(body), media_type="application/json", status_code=status, headers=headers)


@router.post("/mcp")
async def mcp(request: Request) -> Response:
    try:
        msg = json.loads(await request.body())
    except ValueError:
        return _json(_err(None, -32700, "Parse error"), 400)
    if isinstance(msg, list):
        return _json(_err(None, -32600, "Batches are not supported"), 400)
    if not isinstance(msg, dict):
        return _json(_err(None, -32600, "Invalid request"), 400)
    rid, method, params = msg.get("id"), msg.get("method"), msg.get("params") or {}
    if rid is None:
        return Response(status_code=202)
    if not isinstance(params, dict) or not all(isinstance(params.get(k) or {}, dict) for k in ("_meta", "clientInfo")):
        return _json(_err(rid, -32602, "params, params._meta and params.clientInfo must be objects"))
    meta = params.get("_meta") or {}
    version = meta.get("io.modelcontextprotocol/protocolVersion") or request.headers.get("mcp-protocol-version") or "2025-11-25"
    modern = version == "2026-07-28"
    server = {"name": cfg.APP_ID, "title": cfg.APP_NAME, "version": __version__}
    client = request.headers.get(cfg.HEADER_AGENT) or "mcp:" + str((params.get("clientInfo") or {}).get("name") or request.headers.get("user-agent", "agent").split("/")[0])
    inapp = session.is_inapp(request.headers)
    issued = None
    if method == "initialize":
        issued = session.new_mcp_session()
        asked = params.get("protocolVersion")
        out = _ok(rid, {"protocolVersion": asked if asked in VERSIONS else "2025-11-25", "capabilities": {"tools": {}, "prompts": {}},
                        "serverInfo": server, "instructions": tools.INSTRUCTIONS}, False)
    elif version not in VERSIONS:
        out = _err(rid, -32602, f"Unsupported protocol version {version}; supported: {', '.join(VERSIONS)}")
    elif method == "server/discover":
        out = _ok(rid, {"supportedVersions": VERSIONS, "capabilities": {"tools": {}, "prompts": {}}, "_meta": {"io.modelcontextprotocol/serverInfo": server},
                        "instructions": tools.INSTRUCTIONS}, True)
    elif method == "ping":
        out = _ok(rid, {}, modern)
    elif method == "prompts/list":
        out = _ok(rid, {"prompts": tools.PROMPTS, **(LIST_CACHE if modern else {})}, modern)
    elif method == "prompts/get":
        if params.get("name") == "workflow":
            out = _ok(rid, {"description": tools.PROMPTS[0]["description"], "messages": [{"role": "user", "content": {"type": "text", "text": tools.WORKFLOW}}]}, modern)
        else:
            out = _err(rid, -32602, f"No prompt named {params.get('name')}")
    elif method == "tools/list":
        out = _ok(rid, {"tools": tools.TOOLS, **(LIST_CACHE if modern else {})}, modern)
    elif method == "tools/call":
        name, args = params.get("name"), params.get("arguments") or {}
        if name not in tools.NAMES or not isinstance(args, dict):
            out = _err(rid, -32602, f"No tool named {name}")
        else:
            denied = tools.bad_args(name, args)
            far: list[str] = []
            if not denied:
                try:
                    far = tools.outside(tools.touched(name, args))
                    args = tools.prepare(name, args)
                except EngineError as e:
                    denied = str(e)
            if not denied:
                denied = await consent.gate(client, inapp, name, args, name in tools.READ_ONLY, far)
            if denied:
                result = tools.fail(denied)
            else:
                result = await asyncio.get_running_loop().run_in_executor(None, tools.call, name, args, consent.state, client,
                                                                             tools.owner_of(session.mcp_session(request.headers)))
            entry = bus.note(client, name, "refused" if denied else ("error" if result.get("isError") else "ok"))
            await bus.broadcast({"type": "activity", **entry})
            out = _ok(rid, result, modern)
    else:
        out = _err(rid, -32601, f"Method not found: {method}")
    return _json(out, headers={"Mcp-Session-Id": issued} if issued else None)
