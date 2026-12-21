import json
import logging
import os
import runpy
import sys
from pathlib import Path

import engine_start

FROZEN = bool(getattr(sys, "frozen", False)) and hasattr(sys, "_MEIPASS")
BUNDLE = Path(sys._MEIPASS) if FROZEN else Path(__file__).resolve().parent.parent
SCRIPTS = {"agents": "agents.py", "doctor": "doctor.py"}
SERVE_FLAGS = {"--announce", "--headless", "--port", "--open", "--reload"}


def prepare() -> None:
    if FROZEN:
        os.environ.setdefault("FORMPROMO_WORKSPACE", str(Path.home() / "FormPromo" / "Workspace"))
        sys.path.insert(0, str(BUNDLE))


def keep_log() -> None:
    from logging.handlers import RotatingFileHandler

    from app.agent import agent_config as cfg

    handlers: list[logging.Handler] = [logging.StreamHandler()]
    try:
        folder = cfg.data_dir() / "logs"
        folder.mkdir(exist_ok=True)
        handlers.append(RotatingFileHandler(folder / "formpromo-engine.log", maxBytes=1_048_576, backupCount=1, encoding="utf-8"))
    except OSError:
        pass
    logging.basicConfig(level=logging.INFO, handlers=handlers, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    logging.getLogger("formpromo").info("the engine is starting (process %s)", os.getpid())


def importable(name: str) -> bool:
    try:
        __import__(name)
        return True
    except BaseException:
        return False


def selfcheck() -> int:
    report = {"python": sys.version.split()[0], "frozen": FROZEN}
    try:
        from app import __version__
        from app.engine import templates
        from app.engine.paths import CONTRACTS

        report["version"] = __version__
        report["contracts"] = sum(1 for _ in CONTRACTS.glob("*.json")) > 0
        report["templates"] = len(templates.listing())
        import app.main  # noqa: F401

        report["engine"] = True
    except BaseException as exc:
        report.update({"engine": False, "error": repr(exc)})
    report["interface"] = (BUNDLE / "frontend_dist" / "index.html").is_file() if FROZEN else (BUNDLE / "frontend" / "dist" / "index.html").is_file()
    report["skills"] = (BUNDLE / ".claude" / "skills").is_dir()
    report["render"] = {name: importable(name) for name in ("numpy", "PIL", "playwright.sync_api")}
    ok = bool(report.get("engine")) and bool(report.get("contracts")) and report.get("templates", 0) > 0 and report["skills"]
    if FROZEN:
        ok = ok and report["interface"] and all(report["render"].values())
    report["ok"] = bool(ok)
    print(json.dumps(report))
    return 0 if ok else 1


def run_script(args: list[str]) -> int:
    if not args:
        print("usage: formpromo-engine --script <file> [args...]", file=sys.stderr)
        return 2
    script = Path(args[0])
    sys.argv = [str(script), *args[1:]]
    sys.path.insert(0, str(script.resolve().parent))
    runpy.run_path(str(script), run_name="__main__")
    return 0


def main() -> int:
    engine_start.prepare()
    args = sys.argv[1:]
    prepare()
    if args and args[0] == "--script":
        return run_script(args[1:])
    if "--selfcheck" in args:
        return selfcheck()
    head = args[0] if args else ""
    if head == "mcp":
        from app.agent.stdio import main as stdio_main

        stdio_main()
        return 0
    if head == "claude":
        from app.agent.claude_code import main as claude

        return claude(args[1:])
    if head in SCRIPTS:
        script = BUNDLE / "setup" / SCRIPTS[head]
        sys.argv = [str(script), *args[1:]]
        runpy.run_path(str(script), run_name="__main__")
        return 0
    if head == "serve":
        args = args[1:]
        head = args[0] if args else ""
    if not head or head.split("=")[0] in SERVE_FLAGS:
        if "--announce" in args:
            keep_log()
        starting = engine_start.watch_start("formpromo")
        from app.server import main as serve

        return serve(args, starting.set)
    from app.cli import main as cli

    return cli(args)


if __name__ == "__main__":
    raise SystemExit(main())
