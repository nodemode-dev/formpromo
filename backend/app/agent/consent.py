import asyncio
import json
import time

from . import agent_config as cfg
from .bus import bus

POLICIES = ("ask", "allowed", "blocked")
ASK_SECONDS = 120
DECLINE_SECONDS = 600
_session: set[str] = set()
_declined: dict[str, float] = {}
_lock = asyncio.Lock()


def _store():
    return cfg.data_dir() / "agents.json"


def _read() -> dict:
    try:
        data = json.loads(_store().read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def _write(data: dict) -> None:
    path = _store()
    tmp = path.with_name("agents.json.tmp")
    tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
    tmp.replace(path)


def policy() -> str:
    forced = cfg.env("AGENTS").strip().lower()
    if forced in POLICIES:
        return forced
    saved = _read().get("policy")
    return saved if saved in POLICIES else "ask"


def set_policy(value: str) -> str:
    if value not in POLICIES:
        raise ValueError(f"policy is one of {', '.join(POLICIES)}")
    data = _read()
    data["policy"] = value
    _write(data)
    return policy()


def _remembered() -> set[str]:
    return set(_read().get("remembered", []))


def forget() -> None:
    _session.clear()
    _declined.clear()
    data = _read()
    data.pop("remembered", None)
    _write(data)


def client_key(source: str) -> str:
    return (source or "agent").split(":", 1)[-1].strip().lower() or "agent"


def state() -> dict:
    return {"policy": policy(), "forced": cfg.env("AGENTS").strip().lower() in POLICIES, "session": sorted(_session),
            "remembered": sorted(_remembered()), "asking": list(bus.pending.values()), "windows": len(bus.windows)}


async def gate(source: str, inapp: bool, tool: str, args: dict, read_only: bool) -> str | None:
    if inapp:
        return None
    current = policy()
    if current == "blocked":
        return f"Outside agents are turned off in {cfg.APP_NAME}. Start the agent from {cfg.APP_NAME}'s Terminal panel, or ask the person to change the policy."
    gated = cfg.gated_action(tool, args)
    if read_only and not gated:
        return None
    key = client_key(source)
    if not gated and (current == "allowed" or key in _session or key in _remembered()):
        return None
    if _declined.get(key, 0) > time.monotonic():
        return "The person declined this agent a moment ago. Ask them in chat before trying again."
    if not bus.windows:
        return f"Open {cfg.APP_NAME} to approve: no {cfg.APP_NAME} window is open to ask the person, and {'this tool always asks' if gated else 'the policy is ask'}."
    async with _lock:
        if not gated and (key in _session or key in _remembered()):
            return None
        reply = await bus.ask({"client": source, "tool": tool, "detail": gated or tool, "always_asks": bool(gated)}, ASK_SECONDS)
    if not reply:
        return f"Nobody answered in the {cfg.APP_NAME} window within {ASK_SECONDS} s. Ask the person to allow the agent there, then retry."
    if reply.get("allow"):
        if not gated and reply.get("remember"):
            _session.add(key)
            if reply.get("remember") == "always":
                data = _read()
                data["remembered"] = sorted(_remembered() | {key})
                _write(data)
        return None
    _declined[key] = time.monotonic() + DECLINE_SECONDS
    return "The person declined. Ask them in chat what they want instead."
