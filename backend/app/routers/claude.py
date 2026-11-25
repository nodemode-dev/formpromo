import asyncio

from fastapi import APIRouter, Request

from ..agent import claude_code, terminal
from .agents import require_window
from .terminal import _body, could_not_start, failed

router = APIRouter(prefix="/api/agent/claude", tags=["claude"])


@router.get("/status")
async def status(fresh: bool = False) -> dict:
    return {**await asyncio.to_thread(claude_code.info, fresh), "terminal": terminal.enabled()}


@router.post("/open")
async def open_tab(request: Request) -> dict:
    require_window(request)
    body = await _body(request)
    try:
        s = await asyncio.to_thread(terminal.open_claude, body.get("cols", 100), body.get("rows", 30), body.get("prompt"), body.get("resume"))
    except terminal.TerminalError as e:
        raise failed(e) from None
    except OSError as e:
        raise could_not_start(e) from None
    return s.describe()
