import asyncio
import contextlib
import json

from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect

from ..agent import agent_programs, session, terminal
from .agents import require_window

router = APIRouter(prefix="/api/terminal", tags=["terminal"])
agents = APIRouter(prefix="/api/agent", tags=["terminal"])


def _session(sid: str) -> terminal.Session:
    try:
        return terminal.get(sid)
    except KeyError:
        raise HTTPException(404, "no such terminal") from None


async def _body(request: Request) -> dict:
    raw = await request.body()
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except ValueError:
        raise HTTPException(400, "the body is not JSON") from None
    if not isinstance(data, dict):
        raise HTTPException(400, "the body is not a JSON object")
    return data


def failed(e: terminal.TerminalError) -> HTTPException:
    return HTTPException(409 if isinstance(e, terminal.NotInstalled) else 400, str(e))


def could_not_start(e: OSError) -> HTTPException:
    return HTTPException(500, f"The program could not start: {e.strerror or e}")


def record(s: terminal.Session) -> dict:
    return {**s.describe(), "kind": s.kind if s.owner == "window" else "agent"}


@router.get("/status")
def status() -> dict:
    return terminal.status()


@router.get("")
def listing(request: Request) -> dict:
    require_window(request)
    return {"sessions": terminal.listing(), "terminals": [record(s) for s in list(terminal.SESSIONS.values())]}


@router.post("")
async def open_terminal(request: Request) -> dict:
    require_window(request)
    body = await _body(request)
    if "cwd" in body:
        raise HTTPException(400, "a terminal always opens in the agent folder")
    kind = str(body.get("kind") or "shell")
    cols, rows = body.get("cols", 100), body.get("rows", 30)
    try:
        if kind == "shell":
            s = await asyncio.to_thread(terminal.open_shell, "window", cols, rows, body.get("title"))
        elif kind == "claude":
            s = await asyncio.to_thread(terminal.open_claude, cols, rows, body.get("prompt"), body.get("resume"))
        else:
            s = await asyncio.to_thread(terminal.open_agent, kind, cols, rows)
    except terminal.TerminalError as e:
        raise failed(e) from None
    except OSError as e:
        raise could_not_start(e) from None
    return s.describe()


@router.post("/install")
async def install(request: Request) -> dict:
    require_window(request)
    body = await _body(request)
    kind = str(body.get("kind") or "")
    if kind not in agent_programs.TITLES:
        raise HTTPException(404, "There is no such agent program.")
    try:
        s = await asyncio.to_thread(agent_programs.install_tab, kind, body.get("cols", 100), body.get("rows", 30))
    except terminal.TerminalError as e:
        raise failed(e) from None
    except OSError as e:
        raise could_not_start(e) from None
    return s.describe()


@router.post("/{sid}/resize")
async def resize(sid: str, request: Request) -> dict:
    require_window(request)
    body = await _body(request)
    s = _session(sid)
    terminal.resize(s, body.get("cols"), body.get("rows"))
    return s.describe()


@router.post("/{sid}/write")
async def write(sid: str, request: Request) -> dict:
    require_window(request)
    body = await _body(request)
    data = body.get("data")
    if not isinstance(data, str):
        raise HTTPException(400, "data is the text to type")
    if len(data.encode("utf-8")) > terminal.MAX_INPUT:
        raise HTTPException(413, f"one write is at most {terminal.MAX_INPUT} bytes")
    terminal.write(_session(sid), data)
    return {"written": True}


@router.post("/{sid}/restart")
def restart(sid: str, request: Request) -> dict:
    require_window(request)
    s = _session(sid)
    try:
        terminal.restart(s)
    except terminal.TerminalError as e:
        raise failed(e) from None
    return s.describe()


@router.get("/{sid}/read")
def read(sid: str, request: Request, limit: int = 16384) -> dict:
    require_window(request)
    s = _session(sid)
    text, seq = s.snapshot()
    return {**s.describe(), "seq": seq, "text": text[-max(1, min(limit, terminal.SCROLLBACK)):]}


@router.delete("/{sid}")
def close(sid: str, request: Request) -> dict:
    require_window(request)
    terminal.close(sid)
    return {"closed": sid, "ok": True}


@agents.get("/status")
async def agent_status(request: Request, fresh: bool = False) -> dict:
    require_window(request)
    return await asyncio.to_thread(agent_programs.status, fresh)


@agents.post("/{kind}/open")
async def agent_open(kind: str, request: Request) -> dict:
    require_window(request)
    if kind not in agent_programs.PROGRAMS:
        raise HTTPException(404, "There is no such agent program.")
    body = await _body(request)
    try:
        s = await asyncio.to_thread(terminal.open_agent, kind, body.get("cols", 100), body.get("rows", 30))
    except terminal.TerminalError as e:
        raise failed(e) from None
    except OSError as e:
        raise could_not_start(e) from None
    return {**s.describe(), "mcpConfig": agent_programs.mcp_config(s)}


def _frame(msg: dict, s: terminal.Session) -> None:
    text = msg.get("text")
    if not isinstance(text, str) or len(text) > terminal.MAX_INPUT * 2:
        return
    try:
        data = json.loads(text)
    except ValueError:
        return
    if not isinstance(data, dict):
        return
    if data.get("type") == "input":
        terminal.write(s, data.get("data"))
    elif data.get("type") == "resize":
        terminal.resize(s, data.get("cols"), data.get("rows"))


@router.websocket("/{sid}/stream")
async def stream(ws: WebSocket, sid: str) -> None:
    s = terminal.SESSIONS.get(sid)
    if s is None:
        await ws.close(code=4404)
        return
    if not session.ws_window(ws):
        await ws.close(code=4403)
        return
    if terminal.SOCKETS["n"] >= terminal.MAX_SOCKETS:
        await ws.close(code=4429)
        return
    await ws.accept()
    terminal.SOCKETS["n"] += 1
    queue: asyncio.Queue = asyncio.Queue()
    backlog = s.attach(queue)

    async def out() -> None:
        if backlog:
            await ws.send_text(backlog)
        if not s.alive:
            await ws.send_bytes(json.dumps({"type": "exit", "code": s.code}).encode())
        while True:
            kind, _, payload = await queue.get()
            if kind == "out":
                await ws.send_text(payload)
            else:
                await ws.send_bytes(json.dumps({"type": "exit", "code": payload}).encode())

    sender = asyncio.create_task(out())
    try:
        while True:
            msg = await ws.receive()
            if msg["type"] == "websocket.disconnect":
                break
            _frame(msg, s)
    except WebSocketDisconnect:
        pass
    finally:
        sender.cancel()
        with contextlib.suppress(asyncio.CancelledError, Exception):
            await sender
        s.detach(queue)
        terminal.SOCKETS["n"] -= 1
