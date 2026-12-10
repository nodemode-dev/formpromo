from fastapi import APIRouter, HTTPException, Request, WebSocket, WebSocketDisconnect

from ..agent import agent_config as cfg
from ..agent import connect, consent, key_guard, session
from ..agent.bus import bus

router = APIRouter(prefix="/api/agent", tags=["agents"])


def require_window(request: Request) -> None:
    if request.scope.get(key_guard.SCOPE_KEY) != "signed" and not session.is_window(request.headers):
        raise HTTPException(403, f"only the {cfg.APP_NAME} window can do this")


@router.post("/session")
async def open_session(request: Request) -> dict:
    body = await request.json() if await request.body() else {}
    code = body.get("code", "") if isinstance(body, dict) else ""
    if not session.token_ok(code):
        raise HTTPException(403, "that is not this launch's claim code")
    key = session.open_session(code)
    if not key:
        raise HTTPException(409, f"another window already opened this launch's session; use that window, or restart {cfg.APP_NAME}")
    return {"window": True, "key": key}


@router.post("/signing-key")
def signing_key(request: Request) -> dict:
    if not session.is_window(request.headers):
        raise HTTPException(403, f"only the {cfg.APP_NAME} window can do this")
    return {"key": session.signing_key()}


@router.get("/agents")
def agents() -> dict:
    return {**consent.state(), "clients": connect.clients(), "activity": list(bus.activity)[-30:]}


@router.post("/agents/policy")
async def set_policy(request: Request) -> dict:
    require_window(request)
    body = await request.json()
    try:
        consent.set_policy(body.get("policy", ""))
    except ValueError as e:
        raise HTTPException(400, str(e)) from None
    await bus.broadcast({"type": "policy", "policy": consent.policy()})
    return consent.state()


@router.post("/agents/consent")
async def answer(request: Request) -> dict:
    require_window(request)
    body = await request.json()
    if not bus.answer(int(body.get("id", 0)), {"allow": bool(body.get("allow")), "remember": "always" if body.get("remember") == "always" else bool(body.get("remember"))}):
        raise HTTPException(404, "no such question is open")
    return {"answered": True}


@router.post("/agents/forget")
def forget(request: Request) -> dict:
    require_window(request)
    consent.forget()
    return consent.state()


@router.websocket("/stream")
@router.websocket("/agents/stream")
async def stream(ws: WebSocket) -> None:
    if not session.ws_window(ws):
        await ws.close(code=4403)
        return
    await ws.accept()
    bus.windows.add(ws)
    try:
        await ws.send_json({"type": "state", **consent.state(), "activity": list(bus.activity)[-30:]})
        for ask in list(bus.pending.values()):
            await ws.send_json({"type": "consent", **ask})
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        bus.windows.discard(ws)
