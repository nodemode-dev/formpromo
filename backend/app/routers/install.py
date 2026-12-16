import asyncio

from fastapi import APIRouter, HTTPException, Request

from ..agent import agent_config as cfg
from ..agent import claude_code, connect, terminal, workspace
from ..agent.bus import bus
from .agents import require_window

router = APIRouter(prefix="/api/agent", tags=["agents"])


def _state(name: str, installed: bool) -> dict:
    said = connect.install([name], dry=True)
    return {"installed": installed, "mcp": any("already" in l and "MCP server" in l for l in said), "skill": any("skill already at" in l for l in said)}


def _workspace() -> dict:
    found = connect.clients()
    described = workspace.describe()
    return {"folder": described["path"], "mcp": described["mcp"], "http": f"http://127.0.0.1:{cfg.engine_port()}/mcp", "skills": described["skills"],
            "clients": {name: _state(name, found[name]) for name in found}, "claude": {k: v for k, v in claude_code.info().items() if k in ("installed", "version", "path")},
            "terminal": terminal.enabled()}


@router.get("/workspace")
async def agent_workspace() -> dict:
    return await asyncio.get_running_loop().run_in_executor(None, _workspace)


@router.post("/install")
async def agent_install(request: Request) -> dict:
    require_window(request)
    if cfg.on_android():
        raise HTTPException(409, f"Setting up agent programs is not available in {cfg.APP_NAME} for Android: agents run in Termux, and the Termux tab of the terminal dock starts the ones Termux has.")
    try:
        body = await request.json() if await request.body() else {}
    except ValueError:
        raise HTTPException(400, "the request body is not JSON") from None
    which = body.get("clients") or connect.DEFAULT
    if not isinstance(which, list) or any(c not in connect.CLIENTS for c in which):
        raise HTTPException(400, f"clients is a list of {', '.join(connect.CLIENTS)}")
    dry = bool(body.get("dry"))
    try:
        said = await asyncio.get_running_loop().run_in_executor(None, connect.install, which, dry)
    except Exception as e:
        raise HTTPException(400, f"the install stopped: {e}") from None
    if not dry:
        await bus.broadcast({"type": "agents"})
    return {"said": said}
