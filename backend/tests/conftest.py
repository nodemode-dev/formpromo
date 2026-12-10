import importlib
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]
REPO = BACKEND.parent

APP_ID = "formpromo"
APP_MODULE = "app.main:app"
ENV_PREFIX = "FORMPROMO"
DATA_ENV = "FORMPROMO_DATA_DIR"
PORT_ENV = "FORMPROMO_PORT"
WORKSPACE_ENV = "FORMPROMO_WORKSPACE"
AGENT_DIR_ENV = "FORMPROMO_AGENT_DIR"
ENGINE_PORT = 8350
HEALTH_PATH = "/api/health"
VERSION_PATH = "/api/health"
VERSION_KEY = "version"
WINDOW_ORIGINS = ["http://localhost:5350", "http://127.0.0.1:5350", "http://localhost:5351", "http://127.0.0.1:5351", "tauri://localhost", "http://tauri.localhost"]
WS_PATH = "/api/terminal/none/stream"
MCP_PATH = "/mcp"
STDIO_CMD = [sys.executable, str(REPO / "setup" / "mcp_stdio.py")]
READ_TOOL = ("template_list", {})
CHANGING_TOOL = ("kit_set_style", {"kit": "family-test-no-such-kit", "style": {}})
INAPP_HEADER = "x-formpromo-inapp"
VERSION_SITES = [
    ("VERSION", r"^v(\S+)$"),
    ("README.md", r"badge/version-v?([0-9.]+)-"),
    ("backend/app/__init__.py", r'^__version__ = "([^"]+)"'),
]
STRIP_EXEMPT = []


def tool_catalogue():
    return importlib.import_module("app.agent.tools").TOOLS


def consent_refusals():
    name = importlib.import_module("app.agent.agent_config").APP_NAME
    return {"no_window": f"Open {name} to approve", "blocked": "Outside agents are turned off"}


def set_policy(mode):
    importlib.import_module("app.agent.consent").set_policy(mode)


def inapp_token():
    return importlib.import_module("app.agent.session").INAPP_TOKEN


_SANDBOX = Path(tempfile.mkdtemp(prefix=f"{APP_ID}-tests-"))
for _name in ("data", "home"):
    (_SANDBOX / _name).mkdir()
os.environ[DATA_ENV] = str(_SANDBOX / "data")
os.environ[PORT_ENV] = str(ENGINE_PORT)
if sys.platform != "win32" and not os.environ.get("PLAYWRIGHT_BROWSERS_PATH"):
    _cache = Path.home() / "Library" / "Caches" if sys.platform == "darwin" else Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache")
    os.environ["PLAYWRIGHT_BROWSERS_PATH"] = str(_cache / "ms-playwright")
os.environ["HOME"] = str(_SANDBOX / "home")
os.environ["USERPROFILE"] = str(_SANDBOX / "home")
for _key in [k for k in os.environ if k.startswith(f"{ENV_PREFIX}_") and k not in (DATA_ENV, PORT_ENV)]:
    os.environ.pop(_key)
os.environ[WORKSPACE_ENV] = str(_SANDBOX / "workspace")
LAUNCH_TOKEN = "family-test-launch-token-0123456789"
os.environ[f"{ENV_PREFIX}_LAUNCH_TOKEN"] = LAUNCH_TOKEN
os.environ[AGENT_DIR_ENV] = str(_SANDBOX / "agent")
sys.path.insert(0, str(BACKEND))


def pytest_sessionfinish(session, exitstatus):
    shutil.rmtree(_SANDBOX, ignore_errors=True)


def own_origin():
    return f"http://127.0.0.1:{ENGINE_PORT}"


@pytest.fixture(scope="session")
def app():
    module, _, attr = APP_MODULE.partition(":")
    return getattr(importlib.import_module(module), attr)


@pytest.fixture
def data_dir(tmp_path, monkeypatch) -> Path:
    path = tmp_path / "data"
    path.mkdir()
    monkeypatch.setenv(DATA_ENV, str(path))
    monkeypatch.setenv(WORKSPACE_ENV, str(tmp_path / "workspace"))
    monkeypatch.setenv(AGENT_DIR_ENV, str(tmp_path / "agent"))
    paths = importlib.import_module("app.engine.paths")
    workspace, roots = paths._config._load()
    for name, value in roots.items():
        monkeypatch.setitem(paths.ROOTS, name, value)
    for module in ("app.engine.paths", "app.routers.window", "app.agent.tools"):
        monkeypatch.setattr(importlib.import_module(module), "WORKSPACE", Path(workspace))
    return path


@pytest.fixture(autouse=True)
def unclaimed_launch(monkeypatch):
    session = importlib.import_module("app.agent.session")
    consent = importlib.import_module("app.agent.consent")
    monkeypatch.setattr(session, "STATE", {"claimed": False, "secondClaim": False})
    monkeypatch.setattr(session, "WINDOW", {"digest": ""})
    monkeypatch.setattr(consent, "_window_allowed", {"value": False})


@pytest.fixture
def window_headers(unclaimed_launch) -> dict:
    cfg = importlib.import_module("app.agent.agent_config")
    session = importlib.import_module("app.agent.session")
    return {cfg.HEADER_WINDOW_KEY: session.open_session(LAUNCH_TOKEN), cfg.HEADER_LOCAL: "1", "origin": own_origin()}


@pytest.fixture
def client(app, data_dir, window_headers):
    from fastapi.testclient import TestClient

    return TestClient(app, base_url=own_origin(), headers=window_headers)


@pytest.fixture
def anon_client(app, data_dir):
    from fastapi.testclient import TestClient

    return TestClient(app, base_url=own_origin())


@pytest.fixture(scope="session")
def repo_versions():
    found = {}
    for rel, pattern in VERSION_SITES:
        text = (REPO / rel).read_text(encoding="utf-8")
        match = re.search(pattern, text, re.MULTILINE)
        found[rel] = match.group(1) if match else None
    return found


@pytest.fixture(scope="session")
def repo_version(repo_versions):
    return next(iter(repo_versions.values()))


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def get_json(url, timeout=2.0):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return r.status, json.loads(r.read().decode("utf-8") or "null")


@pytest.fixture(scope="session")
def engine():
    port = free_port()
    data = _SANDBOX / "engine-data"
    data.mkdir()
    env = dict(os.environ, **{DATA_ENV: str(data), PORT_ENV: str(port)})
    module = APP_MODULE
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", module, "--host", "127.0.0.1", "--port", str(port)],
        cwd=BACKEND, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    )
    base = f"http://127.0.0.1:{port}"
    deadline = time.monotonic() + 60
    ready = False
    while time.monotonic() < deadline and proc.poll() is None:
        try:
            status, _ = get_json(base + HEALTH_PATH)
            ready = status == 200
        except OSError:
            ready = False
        if ready:
            break
        time.sleep(0.25)
    if not ready:
        proc.kill()
        out = proc.communicate(timeout=5)[0].decode("utf-8", "replace")
        raise RuntimeError(f"engine did not answer {HEALTH_PATH} within 60 s:\n{out[-4000:]}")
    yield {"base": base, "port": port, "data": data, "env": env, "proc": proc}
    proc.terminate()
    try:
        proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        proc.kill()
