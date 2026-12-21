import json
import sys
import threading
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from . import agent_config as cfg
from . import client, discovery

TIMEOUT = 900
WORKERS = 8
_name = {"value": ""}
_session = {"id": ""}
_inside = {"session": None, "hello": ""}
_finding = threading.Lock()
_writing = threading.Lock()


def _url() -> str | None:
    explicit = cfg.env("MCP_URL").strip()
    if explicit:
        return explicit if discovery.loopback_url(explicit) else None
    base = discovery.running_engine()
    return f"{base}/mcp" if base else None


def _started_url() -> str | None:
    base = client.engine_url()
    return f"{base}/mcp" if base else None


def _route():
    from ..routers import mcp

    return mcp.router


def _answer_inside(line: str, msg: dict, version: str) -> str | None:
    try:
        if _inside["session"] is None:
            import engine_mcp

            _inside["session"] = engine_mcp.Session(cfg.APP_NAME, _route, str, dict)
        _inside["session"].version = version
        answer = _inside["session"].ask_inside(line).strip()
    except ImportError:
        return None
    if msg.get("method") == "initialize":
        _inside["hello"] = line
    return answer


def _headers(version: str) -> dict:
    h = client.headers(_name["value"] or "mcp:agent")
    h["MCP-Protocol-Version"] = version
    return h


def _join(url: str, version: str) -> None:
    hello, _inside["hello"] = _inside["hello"], ""
    if not hello:
        return
    req = urllib.request.Request(url, data=hello.encode(), method="POST", headers=_headers(version))
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            _session["id"] = r.headers.get("Mcp-Session-Id") or ""
    except (urllib.error.URLError, OSError):
        pass


def _reply(rid, result=None, error=None) -> str:
    body = {"jsonrpc": "2.0", "id": rid}
    body.update({"error": error} if error else {"result": result})
    return json.dumps(body)


def forward(line: str) -> str | None:
    try:
        msg = json.loads(line)
    except ValueError:
        return _reply(None, error={"code": -32700, "message": "Parse error"})
    if not isinstance(msg, dict):
        return _reply(None, error={"code": -32600, "message": "Invalid request"})
    rid, params = msg.get("id"), msg.get("params") or {}
    if msg.get("method") == "initialize" and not _name["value"]:
        _name["value"] = "mcp:" + str((params.get("clientInfo") or {}).get("name") or "agent")
    if msg.get("method") == "ping":
        return None if rid is None else _reply(rid, {})
    explicit = cfg.env("MCP_URL").strip()
    if explicit and not discovery.loopback_url(explicit):
        return None if rid is None else _reply(rid, error={"code": -32000, "message": f"{cfg.ENV_PREFIX}_MCP_URL must be on this computer (127.0.0.1, localhost or [::1])"})
    version = (params.get("_meta") or {}).get("io.modelcontextprotocol/protocolVersion") or params.get("protocolVersion") or "2025-11-25"
    with _finding:
        url = _url()
        if not url and rid is not None:
            answer = _answer_inside(line, msg, version) if msg.get("method") != "tools/call" else None
            if answer:
                return answer
            url = _started_url()
        if url and msg.get("method") != "initialize":
            _join(url, version)
    if not url:
        if rid is None:
            return None
        if not client.installed():
            return _reply(rid, error={"code": -32000, "message": f"{cfg.APP_NAME} is not installed in {client.REPO}: run ./{cfg.APP_ID} install in that folder, then restart this MCP server."})
        return _reply(rid, error={"code": -32000, "message": f"The {cfg.APP_NAME} engine is not running and could not be started: run ./{cfg.APP_ID} serve in the {cfg.APP_ID} folder, then retry."})
    h = _headers(version)
    if _session["id"]:
        h["Mcp-Session-Id"] = _session["id"]
    req = urllib.request.Request(url, data=line.encode(), method="POST", headers=h)
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            body = r.read().decode()
            issued = r.headers.get("Mcp-Session-Id")
            if issued and msg.get("method") == "initialize":
                _session["id"] = issued
    except urllib.error.HTTPError as exc:
        body = exc.read().decode() or ""
        if not body.strip().startswith("{"):
            body = _reply(rid, error={"code": -32000, "message": f"The engine refused the request ({exc.code}): {body[:200]}"})
    except (urllib.error.URLError, OSError) as exc:
        print(f"[{cfg.APP_ID} mcp] the engine is not answering at {url}: {exc}", file=sys.stderr, flush=True)
        if rid is None:
            return None
        return _reply(rid, error={"code": -32000, "message": f"The {cfg.APP_NAME} engine stopped answering ({exc}). Start it with ./{cfg.APP_ID} serve and retry."})
    if rid is None:
        return None
    return body.strip() or None


def _answer(line: str) -> None:
    out = forward(line)
    if out:
        with _writing:
            sys.stdout.write(out + "\n")
            sys.stdout.flush()


def main() -> None:
    with ThreadPoolExecutor(max_workers=WORKERS, thread_name_prefix=f"{cfg.APP_ID}-mcp") as pool:
        for line in sys.stdin:
            if line.strip():
                pool.submit(_answer, line)


if __name__ == "__main__":
    main()
