#!/usr/bin/env python3
import importlib.util
import os
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))


def line(ok: bool, what: str, hint: str = "") -> bool:
    print(f"{'ok  ' if ok else 'need'}  {what}" + (f"  ({hint})" if hint and not ok else ""))
    return ok


def main() -> int:
    good = line(sys.version_info >= (3, 11), f"Python {sys.version.split()[0]}", "3.11 or newer")
    for mod, pkg in (("fastapi", "fastapi"), ("uvicorn", "uvicorn"), ("multipart", "python-multipart"), ("jsonschema", "jsonschema"), ("PIL", "pillow")):
        good &= line(importlib.util.find_spec(mod) is not None, pkg, "run ./formpromo install")
    for tool, why in (("ffprobe", "probing video and audio on ingest"), ("ffmpeg", "encoding"), ("claude", "Claude Code"), ("codex", "Codex"), ("cursor-agent", "Cursor")):
        line(shutil.which(tool) is not None, f"{tool} ({why}, optional)", "not found on PATH")
    playwright = importlib.util.find_spec("playwright") is not None
    line(playwright, "playwright (the preview renderer, optional)", "pip install playwright")
    from app.agent import agent_config as cfg
    from app.agent import discovery
    url = discovery.running_engine(timeout=1)
    line(url is not None, f"engine answering{' at ' + url if url else ''}", f"./{cfg.APP_ID} serve")
    print(f"data folder: {cfg.data_dir()}")
    from app.engine import paths
    source = "--workspace or FORMPROMO_WORKSPACE" if os.environ.get("FORMPROMO_WORKSPACE") else "workspace in " + os.environ.get("FORMPROMO_CONFIG", "formpromo.config.json")
    print(f"workspace: {paths.WORKSPACE} (from {source})")
    return 0 if good else 1


if __name__ == "__main__":
    sys.exit(main())
