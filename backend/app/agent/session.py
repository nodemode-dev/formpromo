import base64
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import threading
import time
from pathlib import Path
from urllib.parse import parse_qs, parse_qsl, unquote

from . import agent_config as cfg

LAUNCH_ENV = f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN"
AGENT_FILE = "mcp-agent.key"


def _digest(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


_given = os.environ.pop(LAUNCH_ENV, "")
LAUNCH_DIGEST = _digest(_given or secrets.token_urlsafe(32))
del _given
INAPP_TOKEN = os.environ.get(f"{cfg.ENV_PREFIX}_INAPP_TOKEN") or secrets.token_urlsafe(32)
SIGNING_KEY = secrets.token_bytes(32)
SIGNATURE_PARAMS = ("fpx", "fps")
SIGNED_MAX = 1860
SIGNED_READS = (
    re.compile(r"/api/templates/[^/]+/(poster|export)"),
    re.compile(r"/api/jobs/[^/]+/file"),
    re.compile(r"/api/kits/[^/]+/thumb/[^/]+"),
    re.compile(r"/api/kits/[^/]+/asset/[^/]+/file"),
    re.compile(r"/api/agent(/agents)?/stream"),
    re.compile(r"/api/live"),
    re.compile(r"/api/terminal/[^/]+/stream"),
)
STAGE = re.compile(r"(/api/stages/[^/]+/[^/]+/)~([0-9]+)\.([A-Za-z0-9_-]+)/(.+)")
WINDOW: dict = {"digest": ""}
TAB_TOKENS: dict[str, str] = {}
AGENT: dict = {"digest": "", "path": None, "written": ""}
STATE = {"claimed": False, "secondClaim": False}
_claim_lock = threading.Lock()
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
        key = secrets.token_urlsafe(32)
        WINDOW["digest"] = _digest(key)
    return key


def is_window(headers) -> bool:
    value = headers.get(cfg.HEADER_WINDOW_KEY, "")
    return bool(value) and bool(WINDOW["digest"]) and hmac.compare_digest(_digest(value), WINDOW["digest"])


def canonical_query(query: str) -> str:
    pairs = sorted([k, v] for k, v in parse_qsl(query, keep_blank_values=True) if k not in SIGNATURE_PARAMS)
    return json.dumps(pairs, ensure_ascii=False, separators=(",", ":"))


def sign(path: str, exp: int, query: str = "") -> str:
    message = f"{int(exp)}\n{path}\n{canonical_query(query)}".encode("utf-8")
    return base64.urlsafe_b64encode(hmac.new(SIGNING_KEY, message, hashlib.sha256).digest()).decode("ascii").rstrip("=")


def signing_key() -> str:
    return base64.urlsafe_b64encode(SIGNING_KEY).decode("ascii").rstrip("=")


def _fresh(exp: int) -> bool:
    now = time.time()
    return now <= exp <= now + SIGNED_MAX


def _same(given: str, wanted: str) -> bool:
    return bool(given) and given.isascii() and hmac.compare_digest(wanted.encode("ascii"), given.encode("ascii"))


def signed_read(scope) -> bool:
    path = str(scope.get("path", ""))
    if not any(rule.fullmatch(path) for rule in SIGNED_READS):
        return False
    raw = scope.get("query_string", b"").decode("latin-1")
    query = parse_qs(raw)
    try:
        exp = int((query.get("fpx") or [""])[-1])
    except ValueError:
        return False
    return _fresh(exp) and _same((query.get("fps") or [""])[-1], sign(unquote(path), exp, raw))


def signed_stage(scope) -> bool:
    found = STAGE.fullmatch(str(scope.get("path", "")))
    if not found or ".." in found.group(4).split("/"):
        return False
    base, exp, given, rest = found.group(1), int(found.group(2)), found.group(3), found.group(4)
    if not (_fresh(exp) and _same(given, sign(base, exp))):
        return False
    scope["path"] = base + rest
    scope["raw_path"] = (base + rest).encode("utf-8")
    return True


def ws_window(ws) -> bool:
    return is_window(ws.headers) or signed_read(ws.scope)


class HideSignatures(logging.Filter):
    PATTERN = re.compile(r"([?&]fps=)[^&\s]*|(/~[0-9]+\.)[A-Za-z0-9_-]+")

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.args, tuple):
            record.args = tuple(self.PATTERN.sub(lambda m: (m.group(1) or m.group(2)) + "-", a) if isinstance(a, str) else a for a in record.args)
        return True


logging.getLogger("uvicorn.access").addFilter(HideSignatures())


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
