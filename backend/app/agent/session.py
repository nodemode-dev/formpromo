import hashlib
import hmac
import os
import secrets

from . import agent_config as cfg

LAUNCH_TOKEN = os.environ.get(f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN") or secrets.token_urlsafe(32)
INAPP_TOKEN = os.environ.get(f"{cfg.ENV_PREFIX}_INAPP_TOKEN") or secrets.token_urlsafe(32)
_SECRET = secrets.token_bytes(32)
TAB_TOKENS: dict[str, str] = {}


def _session_value() -> str:
    return hmac.new(_SECRET, LAUNCH_TOKEN.encode(), hashlib.sha256).hexdigest()


def open_session(token: str) -> str | None:
    if not isinstance(token, str) or not secrets.compare_digest(token, LAUNCH_TOKEN):
        return None
    return _session_value()


def _cookie(headers) -> str:
    raw = headers.get("cookie", "")
    for part in raw.split(";"):
        name, _, value = part.strip().partition("=")
        if name == cfg.SESSION_COOKIE:
            return value
    return ""


def is_window(headers) -> bool:
    value = _cookie(headers)
    return bool(value) and secrets.compare_digest(value, _session_value())


def is_inapp(headers) -> bool:
    value = headers.get(cfg.HEADER_INAPP, "").encode("utf-8", "replace")
    return bool(value) and any(secrets.compare_digest(value, t.encode("utf-8")) for t in [INAPP_TOKEN, *TAB_TOKENS])
