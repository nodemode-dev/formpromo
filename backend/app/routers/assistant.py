import asyncio
import json
import re
import secrets
import threading

from fastapi import APIRouter, HTTPException, Request

from .. import providers
from ..agent import agent_config as cfg
from ..agent.bus import bus
from .agents import require_window

router = APIRouter(prefix="/api", tags=["assistant"])
KEPT = 8
STEPS = 16
RESULT_MAX = 20000
WINDOW_ID = re.compile(r"^[A-Za-z0-9_.:-]{1,80}$")
LIST, WINDOW = "list_commands", "run_command"
SYSTEM = (f"You are the Assistant inside {cfg.APP_NAME}, the Form family's promo app: kits of media, a style and sourced claims, templates, "
          "a preview, and exports to a film or to FormCut, FormVFX and FormEncoder. You act only through your tools. list_commands names "
          f"the commands of {cfg.APP_NAME}'s window, the ones its menus, shortcuts and command palette run; run_command runs one of them by "
          "id, and the person sees what it does in the window. Use a tool only when the person asks for that action. Answer in short, plain "
          "sentences and say which commands you ran.")
TOOLS = [
    {"name": LIST, "description": f"List the {cfg.APP_NAME} window's commands (id, title).", "schema": {"type": "object", "properties": {}}},
    {"name": WINDOW, "description": f"Run one of the {cfg.APP_NAME} window's commands, by id, as its menus do.",
     "schema": {"type": "object", "properties": {"id": {"type": "string", "description": "The command's id, for example go-preview."}}, "required": ["id"]}},
]
_talks: dict[str, dict] = {}
_lock = threading.Lock()


async def _body(request: Request) -> dict:
    try:
        body = await request.json()
    except ValueError:
        raise HTTPException(400, "the request body is not JSON") from None
    if not isinstance(body, dict):
        raise HTTPException(400, "the request body must be a JSON object")
    return body


def _view(data: dict, assistant: dict) -> dict:
    return {"providers": data, "assistant": assistant, "keys": providers.key_views(data), "kept": providers.where_kept(),
            "presets": [{"id": p.id, "name": p.name, "base_url": p.base_url, "local": p.local} for p in providers.PRESETS]}


@router.get("/providers")
async def read(request: Request) -> dict:
    require_window(request)
    return await asyncio.to_thread(lambda: _view(*providers.stored()))


@router.post("/providers")
async def write(request: Request) -> dict:
    require_window(request)
    body = await _body(request)
    data, assistant = providers.stored()
    patch: dict = {}
    if "providers" in body:
        data = providers.normalised(body["providers"])
        try:
            providers.check(data)
        except providers.ProviderError as exc:
            raise HTTPException(400, str(exc)) from None
        patch["providers"] = data
    if isinstance(body.get("assistant"), dict):
        assistant = {"enabled": bool(body["assistant"].get("enabled"))}
        patch["assistant"] = assistant
    if patch:
        await asyncio.to_thread(providers.set_sections, patch)
        await bus.broadcast({"type": "providers"})
    return await asyncio.to_thread(_view, data, assistant)


@router.post("/providers/key")
async def set_key(request: Request) -> dict:
    require_window(request)
    body = await _body(request)
    data, assistant = providers.stored()
    if not providers.find(data, str(body.get("id") or "")):
        raise HTTPException(404, "There is no such provider.")
    try:
        if body.get("key"):
            await asyncio.to_thread(providers.key_set, str(body["id"]), str(body["key"]))
        else:
            await asyncio.to_thread(providers.key_clear, str(body["id"]))
    except providers.ProviderError as exc:
        raise HTTPException(400, str(exc)) from None
    return await asyncio.to_thread(_view, data, assistant)


@router.post("/providers/models")
async def list_models(request: Request) -> dict:
    require_window(request)
    body = await _body(request)
    data, _ = providers.stored()
    p = providers.find(data, str(body.get("id") or ""))
    if p is None:
        raise HTTPException(404, "There is no such provider.")
    try:
        return {"models": await asyncio.to_thread(providers.models, p)}
    except providers.ProviderError as exc:
        raise HTTPException(502, str(exc)) from None


@router.post("/providers/answers")
async def answers(request: Request) -> dict:
    require_window(request)
    body = await _body(request)
    data, _ = providers.stored()
    p = providers.find(data, str(body.get("id") or ""))
    if p is None:
        raise HTTPException(404, "There is no such provider.")
    return {"id": p["id"], "address": p["base_url"], "answers": await asyncio.to_thread(providers.answers, p)}


def _window(raw: object) -> list[dict]:
    out = []
    for w in raw if isinstance(raw, list) else []:
        if isinstance(w, dict) and WINDOW_ID.match(str(w.get("id") or "")):
            out.append({"id": w["id"], "title": str(w.get("title") or w["id"])[:120]})
    return out[:300]


def _advance(talk: dict) -> dict:
    convo: providers.Conversation = talk["convo"]
    for _ in range(STEPS):
        text, calls = convo.step()
        here, there = [], []
        for c in calls:
            if c["name"] == LIST:
                here.append((c, json.dumps(talk["window"])))
            elif c["name"] == WINDOW and str(c["args"].get("id") or "") in talk["ids"]:
                there.append(c)
            else:
                here.append((c, f"There is no window command {c['args'].get('id') or c['name']}."))
        if there:
            convo.pending = here
            return {"text": text, "calls": [{"id": c["id"], "command": str(c["args"]["id"])} for c in there]}
        if not here:
            return {"text": text, "calls": []}
        convo.answer(here)
    return {"text": "", "calls": [], "stopped": True}


def _keep(talk: dict) -> str:
    sid = secrets.token_urlsafe(12)
    with _lock:
        _talks[sid] = talk
        for old in list(_talks)[:-KEPT]:
            del _talks[old]
    return sid


@router.post("/assistant")
async def ask(request: Request) -> dict:
    """One turn of a conversation. The window sends a question with its own command list, or the results of the commands the
    model asked it to run; the engine asks the model and answers with its text and the window commands it wants run."""
    require_window(request)
    body = await _body(request)
    data, assistant = providers.stored()
    if not assistant["enabled"]:
        raise HTTPException(409, "The Assistant is off. Turn it on in Preferences, Providers.")
    p = providers.find(data)
    if p is None:
        raise HTTPException(409, "Choose a provider in Preferences, Providers.")
    sid = str(body.get("session") or "")
    try:
        if sid:
            with _lock:
                talk = _talks.get(sid)
            if talk is None:
                raise HTTPException(410, "That conversation has ended; ask again.")
            convo: providers.Conversation = talk["convo"]
            results = [r for r in body.get("results") or [] if isinstance(r, dict)]
            convo.answer(convo.pending + [({"id": str(r.get("id") or "")}, str(r.get("text") or "")[:RESULT_MAX]) for r in results])
            convo.pending = []
        else:
            question = str(body.get("question") or "").strip()
            if not question:
                raise HTTPException(400, "Ask the Assistant something first.")
            window = _window(body.get("window"))
            talk = {"convo": providers.Conversation(p, SYSTEM, question[:RESULT_MAX], TOOLS), "window": window, "ids": {w["id"] for w in window}}
            sid = _keep(talk)
        step = await asyncio.to_thread(_advance, talk)
    except providers.ProviderError as exc:
        raise HTTPException(502, str(exc)) from None
    return {"session": sid, **step, "provider": p["name"], "model": p["model"]}
