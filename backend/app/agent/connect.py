import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

from ..engine.paths import REPO, frozen
from . import agent_config as cfg

SKILL = "formpromo-harness"


def launcher() -> str:
    if frozen():
        return sys.executable
    return str(REPO / (f"{cfg.APP_ID}.bat" if os.name == "nt" else cfg.APP_ID))


def _files(folder: Path) -> dict:
    return {str(p.relative_to(folder)): p.read_bytes() for p in sorted(folder.rglob("*")) if p.is_file()}


def _backup(path: Path) -> None:
    if path.exists():
        shutil.copy2(path, path.with_name(path.name + f".bak-{time.strftime('%Y%m%d-%H%M%S')}"))


def _copy_skill(to: Path, dry: bool, said: list) -> None:
    skill = REPO / ".claude" / "skills" / SKILL
    if not skill.is_dir():
        said.append(f"  the {SKILL} skill is not in this build")
        return
    if to.exists() and _files(to) == _files(skill):
        said.append(f"  skill already at {to}")
        return
    said.append(f"  skill -> {to}")
    if not dry:
        shutil.rmtree(to, ignore_errors=True)
        to.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(skill, to)


def _json_config(path: Path, dry: bool, said: list) -> None:
    raw = path.read_text(encoding="utf-8") if path.exists() else ""
    try:
        data = json.loads(raw) if raw.strip() else {}
    except ValueError:
        said.append(f"  {path} is not valid JSON, so it was left alone; fix it and run this again")
        return
    entry = {"command": launcher(), "args": ["mcp"]}
    if data.get("mcpServers", {}).get(cfg.APP_ID) == entry:
        said.append(f"  MCP server {cfg.APP_ID} already in {path}")
        return
    said.append(f"  MCP server {cfg.APP_ID} -> {path}")
    if not dry:
        _backup(path)
        data.setdefault("mcpServers", {})[cfg.APP_ID] = entry
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def install_claude(home: Path, dry: bool, said: list) -> None:
    said.append("Claude Code:")
    cmd = launcher()
    claude = shutil.which("claude")
    if claude:
        have = subprocess.run([claude, "mcp", "get", cfg.APP_ID], capture_output=True, text=True)
        if have.returncode == 0 and cmd in have.stdout:
            said.append(f"  MCP server {cfg.APP_ID} already set (user scope)")
        else:
            said.append(f"  claude mcp add --scope user {cfg.APP_ID} -- {cmd} mcp")
            if not dry:
                if have.returncode == 0:
                    subprocess.run([claude, "mcp", "remove", cfg.APP_ID, "--scope", "user"], capture_output=True)
                subprocess.run([claude, "mcp", "add", "--scope", "user", cfg.APP_ID, "--", cmd, "mcp"], check=True, capture_output=True)
    else:
        said.append(f"  the claude command is not installed here; once it is, run: claude mcp add --scope user {cfg.APP_ID} -- {cmd} mcp")
    _copy_skill(home / ".claude" / "skills" / SKILL, dry, said)


def install_codex(home: Path, dry: bool, said: list) -> None:
    said.append("Codex:")
    cmd = launcher().replace("\\", "\\\\")
    path = Path(os.environ.get("CODEX_HOME", home / ".codex")) / "config.toml"
    block = f'[mcp_servers.{cfg.APP_ID}]\ncommand = "{cmd}"\nargs = ["mcp"]\nstartup_timeout_sec = 90\ntool_timeout_sec = 900\n'
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    found = re.search(rf"(?ms)^\[mcp_servers\.{cfg.APP_ID}\]\n.*?(?=^\[|\Z)", text)
    if found and found.group(0).strip() == block.strip():
        said.append(f"  MCP server {cfg.APP_ID} already in {path}")
    else:
        said.append(f"  MCP server {cfg.APP_ID} -> {path}")
        if not dry:
            _backup(path)
            path.parent.mkdir(parents=True, exist_ok=True)
            new = text[: found.start()] + block + "\n" + text[found.end():] if found else (text.rstrip("\n") + "\n\n" if text.strip() else "") + block
            path.write_text(new, encoding="utf-8")
    _copy_skill(home / ".agents" / "skills" / SKILL, dry, said)


def install_cursor(home: Path, dry: bool, said: list) -> None:
    said.append("Cursor:")
    _json_config(home / ".cursor" / "mcp.json", dry, said)
    _copy_skill(home / ".agents" / "skills" / SKILL, dry, said)


def install_antigravity(home: Path, dry: bool, said: list) -> None:
    said.append("Antigravity:")
    folder = home / ".gemini"
    older = folder / "antigravity-cli" / "mcp_config.json"
    if older.exists() and not (folder / "config" / "mcp_config.json").exists():
        said.append(f"  {older} is an older Antigravity file; it was seen and left alone")
    _json_config(folder / "config" / "mcp_config.json", dry, said)
    _copy_skill(home / ".agents" / "skills" / SKILL, dry, said)


def _desktop_config(home: Path) -> Path:
    if sys.platform == "darwin":
        return home / "Library" / "Application Support" / "Claude" / "claude_desktop_config.json"
    if os.name == "nt":
        return Path(os.environ.get("APPDATA") or home / "AppData" / "Roaming") / "Claude" / "claude_desktop_config.json"
    return home / ".config" / "Claude" / "claude_desktop_config.json"


def install_claude_desktop(home: Path, dry: bool, said: list) -> None:
    said.append("Claude Desktop:")
    _json_config(_desktop_config(home), dry, said)


CLIENTS = {"claude": install_claude, "codex": install_codex, "cursor": install_cursor, "antigravity": install_antigravity, "claude-desktop": install_claude_desktop}


def install(which: list[str] | None = None, dry: bool = False) -> list[str]:
    home = Path(os.environ.get("HOME", str(Path.home())))
    said: list[str] = []
    for w in which or ["claude", "codex", "cursor", "antigravity"]:
        if w in CLIENTS:
            CLIENTS[w](home, dry, said)
        else:
            said.append(f"unknown client {w} ({', '.join(CLIENTS)})")
    return said


def clients() -> dict:
    return {name: shutil.which(binary) is not None for name, binary in (("claude", "claude"), ("codex", "codex"), ("cursor", "cursor-agent"), ("antigravity", "agy"))}
