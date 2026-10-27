import json
import os
import shutil
import stat
import sys
from pathlib import Path

from .. import __version__
from ..engine.paths import frozen
from . import agent_config as cfg

REPO = Path(__file__).resolve().parents[3]
BACKEND = REPO / "backend"
TEMPLATES = Path(__file__).resolve().parent / "templates"
MANAGED = ("CLAUDE.md", "AGENTS.md", ".mcp.json", ".claude/settings.json", ".codex/config.toml", ".cursor/mcp.json")


def root() -> Path:
    explicit = cfg.env("AGENT_DIR")
    return Path(explicit).expanduser() if explicit else cfg.AGENT_DIR_DEFAULT


def launcher() -> list[str]:
    if frozen():
        return [sys.executable]
    return [str(REPO / (f"{cfg.APP_ID}.bat" if os.name == "nt" else cfg.APP_ID))]


def mcp_command() -> tuple[str, list[str]]:
    return str(root() / "bin" / (f"{cfg.APP_ID}.cmd" if os.name == "nt" else cfg.APP_ID)), ["mcp"]


def _write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.is_file() and path.read_text(encoding="utf-8", errors="replace") == text:
        return
    path.write_text(text, encoding="utf-8")


def _shim(base: Path) -> None:
    bindir = base / "bin"
    bindir.mkdir(parents=True, exist_ok=True)
    cmd = launcher()
    if os.name == "nt":
        _write(bindir / f"{cfg.APP_ID}.cmd", "@echo off\r\n" + " ".join(f'"{c}"' for c in cmd) + " %*\r\n")
        return
    quoted = " ".join("'" + c.replace("'", "'\\''") + "'" for c in cmd)
    path = bindir / cfg.APP_ID
    _write(path, f"#!/bin/sh\nexec {quoted} \"$@\"\n")
    path.chmod(path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)


def _render(name: str, values: dict) -> str:
    text = (TEMPLATES / name).read_text(encoding="utf-8")
    for k, v in values.items():
        text = text.replace("{{" + k + "}}", v)
    return text


def _copy_skills(base: Path) -> None:
    src = REPO / ".claude" / "skills"
    for name in cfg.SKILLS[:1]:
        s = src / name
        if not s.is_dir():
            continue
        for dest in (base / ".claude" / "skills" / name, base / ".agents" / "skills" / name):
            if dest.exists():
                shutil.rmtree(dest, ignore_errors=True)
            shutil.copytree(s, dest)


def ensure() -> Path:
    base = root()
    base.mkdir(parents=True, exist_ok=True)
    command, args = mcp_command()
    values = {"VERSION": __version__, "WORKSPACE": str(base), "MCP": " ".join([command, *args]), "REPO": str(REPO)}
    _shim(base)
    _write(base / "CLAUDE.md", _render("CLAUDE.md", values))
    _write(base / "AGENTS.md", _render("AGENTS.md", values))
    _write(base / ".mcp.json", json.dumps({"mcpServers": {cfg.APP_ID: {"type": "stdio", "command": command, "args": args}}}, indent=2) + "\n")
    toml_cmd = command.replace("\\", "\\\\")
    _write(base / ".codex" / "config.toml", f'[mcp_servers.{cfg.APP_ID}]\ncommand = "{toml_cmd}"\nargs = ["mcp"]\nstartup_timeout_sec = 90\ntool_timeout_sec = 600\n')
    _write(base / ".cursor" / "mcp.json", json.dumps({"mcpServers": {cfg.APP_ID: {"command": command, "args": args}}}, indent=2) + "\n")
    settings = {"enableAllProjectMcpServers": True, "enabledMcpjsonServers": [cfg.APP_ID],
                "permissions": {"allow": [f"mcp__{cfg.APP_ID}", f"Bash({cfg.APP_ID}:*)"]},
                "attribution": {"commit": "", "pr": ""}}
    _write(base / ".claude" / "settings.json", json.dumps(settings, indent=2) + "\n")
    stamp = base / f".{cfg.APP_ID}-workspace"
    if not stamp.is_file() or stamp.read_text(encoding="utf-8").strip() != __version__:
        _copy_skills(base)
        stamp.write_text(__version__, encoding="utf-8")
    return base


def describe() -> dict:
    command, args = mcp_command()
    return {"path": str(root()), "exists": root().is_dir(), "mcp": {"command": command, "args": args}, "managed": list(MANAGED), "skills": list(cfg.SKILLS[:1])}
