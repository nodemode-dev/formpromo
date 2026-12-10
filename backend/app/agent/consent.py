import json
import re
import time
import unicodedata

from . import agent_config as cfg
from .bus import bus

POLICIES = ("ask", "allowed", "blocked")
ASK_SECONDS = 90
DECLINE_SECONDS = 120
ARGS_MAX = 20_000
LABEL_MAX = 300
NAME_MAX = 60
WAITING_MAX = 4
NO_ALWAYS = frozenset({"terminal_open", "terminal_send"})
SECRET_WORDS = frozenset({"token", "secret", "password", "passwd", "passphrase", "auth", "authorization", "bearer", "cookie", "credential",
                          "apikey", "accesskey", "secretkey", "privatekey", "signingkey"})
KEY_OWNERS = frozenset({"api", "access", "secret", "private", "signing"})
NAME_PARTS = re.compile(r"[A-Z]+(?![a-z])|[A-Z]?[a-z]+|[0-9]+")
HIDDEN_CATEGORIES = frozenset({"Cc", "Cf", "Zl", "Zp", "Co", "Cs", "Cn"})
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


def _word(part: str) -> bool:
    return part in SECRET_WORDS or (part.endswith("s") and part[:-1] in SECRET_WORDS)


def secret_name(key) -> bool:
    parts = [p.lower() for p in NAME_PARTS.findall(str(key))]
    if parts == ["key"] or any(_word(p) for p in parts):
        return True
    return any(a in KEY_OWNERS and b in ("key", "keys") for a, b in zip(parts, parts[1:]))


def _supplied(value) -> str:
    return f"(secret supplied, {len(str(value))} characters)"


def _log_mark(value) -> str:
    return "(secret)"


def _masked(value, mark):
    if isinstance(value, dict):
        return _hidden(value, mark)
    if isinstance(value, list):
        return [_masked(v, mark) for v in value]
    return value if value in (None, "") else mark(value)


def _hidden(value, mark=_supplied):
    if isinstance(value, dict):
        return {k: _masked(v, mark) if secret_name(k) else _hidden(v, mark) for k, v in value.items()}
    if isinstance(value, list):
        return [_hidden(v, mark) for v in value]
    return value


def log_masked(value):
    return _hidden(value, _log_mark)


def _holds_value(value) -> bool:
    if isinstance(value, dict):
        return carries_secret(value)
    if isinstance(value, list):
        return any(_holds_value(v) for v in value)
    return value not in (None, "")


def carries_secret(value) -> bool:
    if isinstance(value, dict):
        return any(_holds_value(v) if secret_name(k) else carries_secret(v) for k, v in value.items())
    return isinstance(value, list) and any(carries_secret(v) for v in value)


def _visible(text: str) -> str:
    return "".join(f"\\u{ord(c):04x}" if unicodedata.category(c) in HIDDEN_CATEGORIES else c for c in text)


def label(text, limit: int = LABEL_MAX) -> str:
    shown = _visible(str(text))
    return shown if len(shown) <= limit else shown[:limit] + f"... ({len(shown) - limit} more characters)"


def agent_name(source: str) -> str:
    name = _visible(unicodedata.normalize("NFKC", str(source or "").split(":", 1)[-1].strip())) or "an unnamed agent"
    return name if len(name) <= NAME_MAX else name[:NAME_MAX - 3] + "..."


def describe_args(tool: str, args: dict) -> str:
    text = _visible(json.dumps(_hidden(args), ensure_ascii=False, default=str))
    if len(text) > ARGS_MAX:
        raise TooLong(f"The arguments to {tool} are {len(text)} characters, more than the {ARGS_MAX} {cfg.APP_NAME} shows the person when it asks; "
                      "split the work into smaller calls.")
    return text


def _every_time(tool: str, gated: str | None, outside: list[str], args: dict | None = None) -> bool:
    return bool(gated) or bool(outside) or tool in NO_ALWAYS or carries_secret(args or {})


async def gate(source: str, inapp: bool, tool: str, args: dict, read_only: bool, outside: list[str] | None = None) -> str | None:
    if inapp:
        return None
    current = policy()
    if current == "blocked":
        return f"Outside agents are turned off in {cfg.APP_NAME}. Start the agent from {cfg.APP_NAME}'s Terminal panel, or ask the person to change the policy."
    outside = list(outside or [])
    gated = cfg.gated_action(tool, args)
    every = _every_time(tool, gated, outside, args)
    if read_only and not every:
        return None
    if not every and (current == "allowed" or tool in _always):
        return None
    if _declined.get(tool, 0) > time.monotonic():
        return f"The person declined {tool} a moment ago. Ask them in chat before trying again."
    if not bus.windows:
        return f"Open {cfg.APP_NAME} to approve: no {cfg.APP_NAME} window is open to ask the person, and {'this call always asks' if every else 'the policy is ask'}."
    if len(bus.pending) >= WAITING_MAX:
        return f"{WAITING_MAX} questions are already waiting in the {cfg.APP_NAME} window; wait for the person to answer them, then retry."
    try:
        shown = describe_args(tool, args)
    except TooLong as e:
        return str(e)
    detail = gated or (f"use files outside {cfg.APP_NAME}'s folders: {', '.join(outside)}" if outside else tool)
    offers = ["deny", "once"] if every else ["deny", "once", "always"]
    reply = await bus.ask({"client": agent_name(source), "agent_self_reported": True, "tool": tool, "detail": label(detail), "args": shown,
                           "outside": [label(p) for p in outside], "always_asks": every, "offers": offers}, ASK_SECONDS)
    if not reply:
        return f"Nobody answered in the {cfg.APP_NAME} window within {ASK_SECONDS} s. Ask the person to allow the agent there, then retry."
    if reply.get("allow"):
        if not every and reply.get("remember") == "always":
            _always.add(tool)
        return None
    _declined[tool] = time.monotonic() + DECLINE_SECONDS
    return "The person declined. Ask them in chat what they want instead."
