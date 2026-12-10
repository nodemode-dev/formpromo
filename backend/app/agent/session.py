import hashlib
import hmac
import os
import secrets
import threading
from pathlib import Path

from . import agent_config as cfg

LAUNCH_ENV = f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN"
AGENT_FILE = "mcp-agent.key"


def _digest(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


_given = os.environ.pop(LAUNCH_ENV, "")
LAUNCH_DIGEST = _digest(_given or secrets.token_urlsafe(32))
del _given
INAPP_TOKEN = os.environ.get(f"{cfg.ENV_PREFIX}_INAPP_TOKEN") or secrets.token_urlsafe(32)
_SECRET = secrets.token_bytes(32)
TAB_TOKENS: dict[str, str] = {}
AGENT: dict = {"digest": "", "path": None, "written": ""}
STATE = {"claimed": False, "secondClaim": False}
_claim_lock = threading.Lock()
SAME_ORIGIN = ("same-origin", "none")
MCP_SESSIONS_MAX = 512
MCP_SESSIONS: dict[str, float] = {}


def new_mcp_session() -> str:
    sid = secrets.token_urlsafe(24)
    with _claim_lock:
        MCP_SESSIONS[sid] = 0.0
        for old in list(MCP_SESSIONS)[:-MCP_SESSIONS_MAX]:
            MCP_SESSIONS.pop(old, None)
    return sid


def mcp_session(headers) -> str | None:
    sid = headers.get("mcp-session-id") or ""
    return sid if sid in MCP_SESSIONS else None


def _session_value() -> str:
    return hmac.new(_SECRET, b"window", hashlib.sha256).hexdigest()


def token_ok(token) -> bool:
    return isinstance(token, str) and bool(token) and hmac.compare_digest(_digest(token), LAUNCH_DIGEST)


def open_session(token) -> str | None:
    if not token_ok(token):
        return None
    with _claim_lock:
        if STATE["claimed"]:
            STATE["secondClaim"] = True
            return None
        STATE["claimed"] = True
    return _session_value()


def _cookie(headers) -> str:
    raw = headers.get("cookie", "")
    for part in raw.split(";"):
        name, _, value = part.strip().partition("=")
        if name == cfg.SESSION_COOKIE:
            return value
    return ""


def _own_page(headers) -> bool:
    site = headers.get("sec-fetch-site")
    return site is None or site.strip().lower() in SAME_ORIGIN or bool(headers.get("origin"))


def is_window(headers) -> bool:
    value = _cookie(headers)
    return bool(value) and secrets.compare_digest(value, _session_value()) and _own_page(headers)


def is_inapp(headers) -> bool:
    value = headers.get(cfg.HEADER_INAPP, "").encode("utf-8", "replace")
    return bool(value) and any(secrets.compare_digest(value, t.encode("utf-8")) for t in [INAPP_TOKEN, *TAB_TOKENS])


def agent_key_path(data: Path | None = None) -> Path:
    return (data or cfg.data_dir()) / AGENT_FILE


def issue_agent_key(data: Path | None = None) -> Path:
    key = secrets.token_urlsafe(32)
    path = agent_key_path(data)
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_name(f".{AGENT_FILE}.{secrets.token_hex(6)}")
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0), 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(key)
    os.replace(temp, path)
    AGENT.update(digest=_digest(key), path=path, written=_digest(key))
    return path


def withdraw_agent_key() -> None:
    path = AGENT.get("path")
    if path is None:
        return
    try:
        if _digest(path.read_text(encoding="utf-8").strip()) == AGENT["written"]:
            path.unlink()
    except OSError:
        pass
    AGENT.update(digest="", path=None, written="")


def read_agent_key(data: Path | None = None) -> str:
    try:
        return agent_key_path(data).read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def is_agent(headers) -> bool:
    value = headers.get(cfg.HEADER_AGENT_KEY, "")
    return bool(value) and bool(AGENT["digest"]) and hmac.compare_digest(_digest(value), AGENT["digest"])
