"""The engine inside FormPromo for Android (contract C5): Chaquopy imports this module and calls start(), which serves the same
FastAPI app as the desktop engine on 127.0.0.1 in a background thread. The Kotlin shell opens the window with a one-time claim
code from claim(), as the desktop shell does with its launch token, and publishes the engine's address, its agent key and its
MCP path through EngineProvider."""

import importlib
import logging
import os
import secrets
import socket
import threading
import time
from pathlib import Path

START_LIMIT = 120.0
MCP_PATH = "/mcp"
PROGRAMS = ("ffmpeg", "ffprobe")
_HELD: dict = {}


def _free_port(port: int = 0) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        if port:
            probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        probe.bind(("127.0.0.1", port))
        return probe.getsockname()[1]


def _steady_port(folder: Path) -> int:
    """The port of the last start when it is free, else a new one, kept for the next start: a WebView keeps settings by address."""
    kept = folder / "window-port.txt"
    try:
        port = int(kept.read_text(encoding="utf-8"))
        if 1024 <= port <= 65535:
            return _free_port(port)
    except (OSError, ValueError):
        pass
    port = _free_port()
    try:
        kept.write_text(str(port), encoding="utf-8")
    except OSError:
        pass
    return port


def _environment(home: str, native: str) -> Path:
    data = Path(home) / "FormPromo"
    resources = Path(importlib.import_module("formpromo_res").__file__).resolve().parent
    os.environ["HOME"] = home
    os.environ["FORMPROMO_PLATFORM"] = "android"
    os.environ["FORMPROMO_DATA_DIR"] = str(data / "Engine")
    os.environ["FORMPROMO_WORKSPACE"] = str(data / "Workspace")
    os.environ["FORMPROMO_AGENT_DIR"] = str(data / "Agent")
    os.environ["FORMPROMO_BUNDLE"] = str(resources)
    os.environ["FORMPROMO_WINDOW_DIST"] = str(resources / "frontend_dist")
    os.environ["FORMPROMO_TERMINAL"] = "0"
    os.environ["FORMPROMO_PANEL"] = "0"
    os.environ["FORM_FFMPEG_AUTO"] = "0"
    os.environ.setdefault("TMPDIR", str(Path(home) / "tmp"))
    for program in PROGRAMS:
        packed = Path(native) / f"lib{program}.so" if native else None
        if packed is not None and packed.is_file():
            os.environ[f"FORMPROMO_{program.upper()}"] = str(packed)
    for folder in (data / "Engine", data / "Workspace", data / "Agent", Path(os.environ["TMPDIR"])):
        folder.mkdir(parents=True, exist_ok=True)
    return data


def _noting(app, failure: list[BaseException]):
    async def noted(scope, receive, send):
        try:
            await app(scope, receive, send)
        except BaseException as error:
            if scope["type"] == "lifespan":
                failure.append(error)
            raise

    return noted


def _reason(failure: list[BaseException], port: int) -> str:
    if not failure:
        return "no reason given"
    error = failure[0]
    if isinstance(error, SystemExit):
        return f"exit code {error.code}, most likely because port {port} could not be opened"
    return f"{type(error).__name__}: {error}"


def start(home: str, native: str, secret_key) -> str:
    """secret_key: the data key FormSecretKey.load unwrapped with the Android Keystore. It stays in this process; it is never
    put in os.environ or handed to another program. Returns the address, the agent key and the MCP path, one per line."""
    if alive():
        return _HELD["address"]
    _HELD.clear()
    if secret_key is None:
        raise RuntimeError("the app gave the engine no data key from the Android Keystore, so saved keys cannot be opened")
    data = _environment(home, native)
    port = _steady_port(data / "Engine")
    os.environ["FORMPROMO_PORT"] = str(port)

    from app import providers

    providers.use_android_key(bytes(secret_key))

    import uvicorn

    from app import android_guard
    from app.agent import session
    from app.main import app

    log = logging.getLogger("formpromo")
    gone = [m["package"] for m in android_guard.missing()]
    if gone:
        log.info("android: not carried, so their features say they are not available: %s", ", ".join(gone))
    failure: list[BaseException] = []
    server = uvicorn.Server(uvicorn.Config(_noting(app, failure), host="127.0.0.1", port=port, loop="asyncio", http="h11", ws="wsproto",
                                           lifespan="on", log_level="warning", access_log=False, proxy_headers=False, server_header=False))

    def serve() -> None:
        try:
            server.run()
        except BaseException as error:
            failure.append(error)
            log.exception("the engine stopped on an error")

    thread = threading.Thread(target=serve, name="formpromo-engine", daemon=True)
    thread.start()
    deadline = time.monotonic() + START_LIMIT
    while not server.started:
        if failure or not thread.is_alive():
            thread.join(5)
            raise RuntimeError(f"the engine stopped before it served: {_reason(failure, port)}")
        if time.monotonic() > deadline:
            server.should_exit = True
            raise RuntimeError(f"the engine did not start within {int(START_LIMIT)} seconds")
        time.sleep(0.05)
    log.info("android engine serving on 127.0.0.1:%s with data in %s", port, data)
    _HELD.update(server=server, thread=thread, address=f"http://127.0.0.1:{port}\n{session.read_agent_key()}\n{MCP_PATH}")
    return _HELD["address"]


def claim() -> str:
    """A fresh one-time claim code for the window the shell is about to open; the window trades it for its window key."""
    from app.agent import session

    code = secrets.token_urlsafe(32)
    with session._claim_lock:
        session.LAUNCH_DIGEST = session._digest(code)
        session.STATE["claimed"] = False
    return code


def window_script() -> str:
    """A fresh document start script for the WebView the shell is about to open: it puts the kept settings back and sends changes."""
    if not _HELD.get("address"):
        return ""
    from app import window_store
    from app.agent import agent_config

    return window_store.script(agent_config.data_dir(), _HELD["address"].split("\n", 1)[0])


def alive() -> bool:
    thread = _HELD.get("thread")
    server = _HELD.get("server")
    return bool(thread and thread.is_alive() and server and not server.should_exit)


def stop() -> None:
    server = _HELD.get("server")
    thread = _HELD.get("thread")
    if server is not None:
        server.should_exit = True
    if thread is not None:
        thread.join(10)
    _HELD.clear()
