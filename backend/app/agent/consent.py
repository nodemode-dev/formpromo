import json
import re
import time

from . import agent_config as cfg
from .bus import bus

POLICIES = ("ask", "allowed", "blocked")
ASK_SECONDS = 90
DECLINE_SECONDS = 120
ARGS_MAX = 20_000
LABEL_MAX = 300
NO_ALWAYS = frozenset({"terminal_open", "terminal_send"})
SECRET_ARG = re.compile(r"(?i)^(?:.*_)?(?:token|secret|password|passwd|api_?key|authorization|cookie|credentials?)$")
_INVISIBLE = re.compile("[\u0000-\u0008\u000b-\u001f\u007f​-‏‪-‮⁠-⁩﻿]")
_always: set[str] = set()
_declined: dict[str, float] = {}
_window_allowed = {"value": False}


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
    if saved == "allowed" and not _window_allowed["value"]:
        return "ask"
    return saved if saved in POLICIES else "ask"


def set_policy(value: str) -> str:
    if value not in POLICIES:
        raise ValueError(f"policy is one of {', '.join(POLICIES)}")
    _window_allowed["value"] = value == "allowed"
    data = _read()
    data["policy"] = value
    _write(data)
    return policy()


def forget() -> None:
    _always.clear()
    _declined.clear()
    data = _read()
    if "remembered" in data:
        data.pop("remembered")
        _write(data)


def client_key(source: str) -> str:
    return (source or "agent").split(":", 1)[-1].strip().lower() or "agent"


def state() -> dict:
    allowed = sorted(_always)
    return {"policy": policy(), "forced": cfg.env("AGENTS").strip().lower() in POLICIES, "session": allowed, "always": allowed,
            "remembered": [], "asking": list(bus.pending.values()), "windows": len(bus.windows)}


class TooLong(ValueError):
    pass


def _hidden(value):
    if isinstance(value, dict):
        return {k: "(hidden)" if SECRET_ARG.match(str(k)) and v not in (None, "") else _hidden(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_hidden(v) for v in value]
    return value


def _visible(text: str) -> str:
    return _INVISIBLE.sub(lambda m: f"\\u{ord(m.group(0)):04x}", text)


def label(text) -> str:
    shown = _visible(str(text))
    return shown if len(shown) <= LABEL_MAX else shown[:LABEL_MAX] + f"... ({len(shown) - LABEL_MAX} more characters)"


def describe_args(tool: str, args: dict) -> str:
    text = _visible(json.dumps(_hidden(args), ensure_ascii=False, default=str))
    if len(text) > ARGS_MAX:
        raise TooLong(f"The arguments to {tool} are {len(text)} characters, more than the {ARGS_MAX} {cfg.APP_NAME} shows the person when it asks; "
                      "split the work into smaller calls.")
    return text


def _every_time(tool: str, gated: str | None, outside: list[str]) -> bool:
    return bool(gated) or bool(outside) or tool in NO_ALWAYS


async def gate(source: str, inapp: bool, tool: str, args: dict, read_only: bool, outside: list[str] | None = None) -> str | None:
    if inapp:
        return None
    current = policy()
    if current == "blocked":
        return f"Outside agents are turned off in {cfg.APP_NAME}. Start the agent from {cfg.APP_NAME}'s Terminal panel, or ask the person to change the policy."
    outside = list(outside or [])
    gated = cfg.gated_action(tool, args)
    every = _every_time(tool, gated, outside)
    if read_only and not every:
        return None
    if not every and (current == "allowed" or tool in _always):
        return None
    if _declined.get(tool, 0) > time.monotonic():
        return f"The person declined {tool} a moment ago. Ask them in chat before trying again."
    if not bus.windows:
        return f"Open {cfg.APP_NAME} to approve: no {cfg.APP_NAME} window is open to ask the person, and {'this call always asks' if every else 'the policy is ask'}."
    try:
        shown = describe_args(tool, args)
    except TooLong as e:
        return str(e)
    detail = gated or (f"use files outside {cfg.APP_NAME}'s folders: {', '.join(outside)}" if outside else tool)
    offers = ["deny", "once"] if every else ["deny", "once", "always"]
    reply = await bus.ask({"client": label(source), "agent_self_reported": True, "tool": tool, "detail": label(detail), "args": shown,
                           "outside": [label(p) for p in outside], "always_asks": every, "offers": offers}, ASK_SECONDS)
    if not reply:
        return f"Nobody answered in the {cfg.APP_NAME} window within {ASK_SECONDS} s. Ask the person to allow the agent there, then retry."
    if reply.get("allow"):
        if not every and reply.get("remember") == "always":
            _always.add(tool)
        return None
    _declined[tool] = time.monotonic() + DECLINE_SECONDS
    return "The person declined. Ask them in chat what they want instead."
