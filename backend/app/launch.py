import os
import runpy
import secrets
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SCRIPTS = {"agents": "agents.py", "doctor": "doctor.py", "packages": "build_packages.py", "paths-check": "paths_check.py"}
ROOT_FLAGS = {"--workspace": "FORMPROMO_WORKSPACE", "--config": "FORMPROMO_CONFIG"}


def take_root_flags(argv: list[str]) -> list[str]:
    while argv:
        name, eq, value = argv[0].partition("=")
        if name not in ROOT_FLAGS:
            break
        if not eq:
            if len(argv) < 2:
                raise SystemExit(f"formpromo: {name} needs a folder or file")
            value, argv = argv[1], argv[1:]
        os.environ[ROOT_FLAGS[name]] = str(Path(os.path.expanduser(value)).resolve())
        argv = argv[1:]
    return argv


def say(text: str) -> None:
    print(f"[formpromo] {text}", file=sys.stderr, flush=True)


def port_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(("127.0.0.1", port))
        except OSError:
            return False
        return True


def window_port() -> int:
    from .agent import agent_config as cfg

    wanted = cfg.engine_port()
    return wanted if wanted and port_free(wanted) else 0


def ensure_dist() -> bool:
    dist = REPO / "frontend" / "dist" / "index.html"
    if dist.is_file():
        return True
    node = shutil.which("npm")
    if not node or not shutil.which("node"):
        say("the window is not built and node is not installed; install Node 20.19 or newer, then run ./formpromo_oc_install")
        return False
    if not (REPO / "frontend" / "node_modules").is_dir():
        say("the window's packages are not installed; run ./formpromo_oc_install")
        return False
    say("building the window (npm run build)")
    r = subprocess.run([node, "run", "build"], cwd=REPO / "frontend", stdout=subprocess.DEVNULL)
    if r.returncode != 0 or not dist.is_file():
        say("the window failed to build; run npm run build in frontend/ to see why")
        return False
    return True


def window() -> int:
    from .server import main as serve

    if not ensure_dist():
        return 1
    return serve(["--open", "--port", str(window_port())])


def dev() -> int:
    from .agent import agent_config as cfg
    from . import shell
    from .server import main as serve

    npm = shutil.which("npm")
    if not npm or not (REPO / "frontend" / "node_modules").is_dir():
        say("run ./formpromo_oc_install first (needs Node 20.19 or newer)")
        return 1
    port = window_port()
    if not port:
        from .server import free_port

        port = free_port()
    token = os.environ.setdefault(f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN", secrets.token_urlsafe(32))
    os.environ[f"{cfg.ENV_PREFIX}_PORT"] = str(port)
    vite = subprocess.Popen([npm, "run", "dev"], cwd=REPO / "frontend", env={k: v for k, v in os.environ.items() if k != f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN"},
                            stdout=subprocess.DEVNULL)
    url = f"http://localhost:{cfg.WINDOW_PORTS[0]}/#claim={token}"
    if sys.stderr.isatty():
        say(f"engine on http://127.0.0.1:{port}; the dev window is {url}")
    try:
        for _ in range(100):
            if not port_free(cfg.WINDOW_PORTS[0]) or vite.poll() is not None:
                break
            time.sleep(0.2)
        shell.open_window(url)
        return serve(["--headless", "--port", str(port)])
    finally:
        vite.terminate()


def main() -> int:
    argv = take_root_flags(sys.argv[1:])
    head = argv[0] if argv else ""
    if not argv:
        return window()
    if head == "mcp" or argv[:2] == ["run", "mcp"]:
        entry = REPO / "backend" / "formpromo_engine.py"
        sys.argv = [str(entry), *argv]
        runpy.run_path(str(entry), run_name="__main__")
        return 0
    if head == "dev":
        return dev()
    if head == "serve":
        from .server import main as serve
        return serve(argv[1:])
    if head == "claude":
        from .agent.claude_code import main as claude
        return claude(argv[1:])
    if head in SCRIPTS:
        script = REPO / "setup" / SCRIPTS[head]
        sys.argv = [str(script), *argv[1:]]
        runpy.run_path(str(script), run_name="__main__")
        return 0
    from .cli import main as cli
    return cli(argv)


if __name__ == "__main__":
    sys.exit(main())
