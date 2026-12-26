import asyncio

from fastapi import APIRouter, HTTPException, Request

from .. import window_store
from ..agent import agent_config as cfg
from .agents import require_window
from .window import _json

router = APIRouter()


@router.put(window_store.ROUTE)
async def keep(request: Request) -> dict:
    require_window(request)
    if not cfg.on_android():
        raise HTTPException(404, "Not Found")
    body = await _json(request)
    entries, page, n = body.get("entries"), body.get("page"), body.get("n")
    if not isinstance(entries, dict) or not isinstance(page, str) or not 0 < len(page) <= 64 or type(n) is not int or n < 1:
        raise HTTPException(400, "the window's settings are not in the expected form")
    try:
        kept = await asyncio.to_thread(window_store.write, cfg.data_dir(), entries, page, n, request.headers.get(cfg.HEADER_WINDOW_KEY, ""))
    except window_store.TooLarge as e:
        raise HTTPException(413, str(e)) from None
    return {"kept": kept}
