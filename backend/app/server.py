import argparse
import os
import secrets
import socket
import sys
import threading
import time

from .agent import agent_config as cfg


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def pid_alive(pid: int) -> bool:
    if os.name == "nt":
        import ctypes

        handle = ctypes.windll.kernel32.OpenProcess(0x00100000, False, pid)
        if not handle:
            return False
        try:
            return ctypes.windll.kernel32.WaitForSingleObject(handle, 0) != 0
        finally:
            ctypes.windll.kernel32.CloseHandle(handle)
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def watch_parent(server) -> None:
    raw = cfg.env("PARENT_PID").strip()
    if not raw.isdigit() or int(raw) == os.getpid():
        return
    pid = int(raw)

    def loop() -> None:
        while pid_alive(pid):
            time.sleep(1.0)
        from .agent import discovery

        discovery.withdraw()
        server.should_exit = True
        time.sleep(8.0)
        os._exit(0)

    threading.Thread(target=loop, name=f"{cfg.APP_ID}-parent-watch", daemon=True).start()


def open_when_started(server, url: str) -> None:
    def run() -> None:
        while not server.started and not server.should_exit:
            time.sleep(0.05)
        if server.should_exit:
            return
        from . import shell

        kind, proc = shell.open_window(url)
        if kind == "none":
            if sys.stderr.isatty():
                print(f"[{cfg.APP_ID}] no browser could be opened; open {url}", file=sys.stderr, flush=True)
            else:
                print(f"[{cfg.APP_ID}] no browser could be opened", file=sys.stderr, flush=True)
            return
        print(f"[{cfg.APP_ID}] opened the window in {kind}; press Ctrl-C to stop the engine", file=sys.stderr, flush=True)
        if proc is not None:
            proc.wait()
            server.should_exit = True

    threading.Thread(target=run, name=f"{cfg.APP_ID}-open", daemon=True).start()


def main(argv: list[str] | None = None, ready=None) -> int:
    p = argparse.ArgumentParser(prog=f"{cfg.APP_ID} serve", description=f"The {cfg.APP_NAME} engine on this computer only (127.0.0.1).")
    p.add_argument("--port", type=int, default=None, help=f"default {cfg.ENGINE_PORT}, or {cfg.ENV_PREFIX}_PORT; 0 picks a free port")
    p.add_argument("--headless", action="store_true", help="no window URL on the console (for agents and the desktop shell)")
    p.add_argument("--announce", action="store_true", help=f"print one line, {cfg.ENV_PREFIX}_ENGINE_URL=<url>, once the engine answers (for the desktop shell); never prints the token")
    p.add_argument("--open", action="store_true", dest="open_window", help="open the window (installed app, Chromium app mode or the default browser) and stop the engine when it closes")
    p.add_argument("--reload", action="store_true", help="restart on code changes (development)")
    a = p.parse_args(argv)
    port = a.port if a.port is not None else cfg.engine_port()
    if port == 0:
        port = free_port()
    os.environ[f"{cfg.ENV_PREFIX}_PORT"] = str(port)
    token = os.environ.setdefault(f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN", secrets.token_urlsafe(32))
    quiet = a.headless or a.announce or a.open_window
    if not quiet and not sys.stderr.isatty():
        print(f"[{cfg.APP_ID}] engine on http://127.0.0.1:{port}; the window's link is printed only to a terminal", file=sys.stderr, flush=True)
    elif not quiet:
        print(f"[{cfg.APP_ID}] engine on http://127.0.0.1:{port}; the window opens at http://127.0.0.1:{port}/#claim={token}", file=sys.stderr, flush=True)
    import uvicorn
    if a.reload:
        uvicorn.run("app.main:app", host="127.0.0.1", port=port, reload=True, log_level="warning", proxy_headers=False, server_header=False)
        return 0
    from .main import app

    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind(("127.0.0.1", port))
    port = sock.getsockname()[1]
    os.environ[f"{cfg.ENV_PREFIX}_PORT"] = str(port)

    class Engine(uvicorn.Server):
        async def startup(self, sockets=None):
            await super().startup(sockets)
            if a.announce and self.started:
                print(f"{cfg.ENV_PREFIX}_ENGINE_URL=http://127.0.0.1:{port}", flush=True)

    server = Engine(uvicorn.Config(app, log_level="warning", proxy_headers=False, server_header=False))
    watch_parent(server)
    if a.open_window:
        open_when_started(server, f"http://127.0.0.1:{port}/#claim={token}")
    if ready:
        ready()
    try:
        server.run(sockets=[sock])
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
