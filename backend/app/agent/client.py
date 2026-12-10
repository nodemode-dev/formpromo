import importlib.util
import os
import subprocess
import sys
import tempfile
import time

from . import agent_config as cfg
from . import discovery, session
from .connect import REPO, launcher

_started = {"value": False}


def engine_url(autostart: bool = True) -> str | None:
    url = discovery.running_engine()
    if url:
        return url
    if cfg.env("URL").strip():
        return None
    if autostart and start_engine():
        return discovery.running_engine(timeout=2)
    return None


def installed() -> bool:
    if getattr(sys, "frozen", False):
        return True
    venv = REPO / "backend" / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    return venv.is_file() or importlib.util.find_spec("fastapi") is not None


def start_engine() -> bool:
    if _started["value"] or cfg.env("MCP_AUTOSTART", "1") == "0" or not installed():
        return False
    _started["value"] = True
    if getattr(sys, "frozen", False):
        command, cwd = [sys.executable, "--headless"], None
    else:
        if not os.path.isfile(launcher()):
            return False
        command, cwd = [launcher(), "serve", "--headless"], str(REPO)
    log = open(os.path.join(tempfile.gettempdir(), f"{cfg.APP_ID}-engine.log"), "ab")
    print(f"[{cfg.APP_ID}] starting the engine ({' '.join(command[-2:])}); log: {log.name}", file=sys.stderr, flush=True)
    kwargs = {"start_new_session": True} if os.name != "nt" else {"creationflags": 0x00000008 | 0x00000200}
    subprocess.Popen(command, cwd=cwd, stdin=subprocess.DEVNULL, stdout=log, stderr=log, **kwargs)
    for _ in range(120):
        time.sleep(0.5)
        if discovery.running_engine(timeout=1):
            return True
    return False


def headers(agent: str) -> dict:
    h = {"Content-Type": "application/json", "Accept": "application/json", cfg.HEADER_AGENT: agent}
    inapp = os.environ.get(f"{cfg.ENV_PREFIX}_INAPP_TOKEN")
    if inapp:
        h[cfg.HEADER_INAPP] = inapp
    key = session.read_agent_key()
    if key:
        h[cfg.HEADER_AGENT_KEY] = key
    return h
