import argparse
import os
import secrets
import socket
import sys

from .agent import agent_config as cfg


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog=f"{cfg.APP_ID} serve", description=f"The {cfg.APP_NAME} engine on this computer only (127.0.0.1).")
    p.add_argument("--port", type=int, default=None, help=f"default {cfg.ENGINE_PORT}, or {cfg.ENV_PREFIX}_PORT; 0 picks a free port")
    p.add_argument("--headless", action="store_true", help="no window URL on the console (for agents and the desktop shell)")
    p.add_argument("--reload", action="store_true", help="restart on code changes (development)")
    a = p.parse_args(argv)
    port = a.port if a.port is not None else cfg.engine_port()
    if port == 0:
        port = free_port()
    os.environ[f"{cfg.ENV_PREFIX}_PORT"] = str(port)
    os.environ.setdefault(f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN", secrets.token_urlsafe(32))
    if not a.headless:
        print(f"[{cfg.APP_ID}] engine on http://127.0.0.1:{port}; the window opens at http://127.0.0.1:{port}/#k={os.environ[f'{cfg.ENV_PREFIX}_LAUNCH_TOKEN']}",
              file=sys.stderr, flush=True)
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=port, reload=a.reload, log_level="warning", proxy_headers=False, server_header=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
