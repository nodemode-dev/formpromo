import json
import os
import re
import shutil
import subprocess
import sys
import time
import tomllib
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


def _grok_config(home: Path) -> Path:
    return Path(os.environ.get("GROK_HOME") or home / ".grok") / "config.toml"


def _grok_entry() -> dict:
    return {"command": launcher(), "args": ["mcp"], "enabled": True}


def _toml_string(value: str) -> str:
    return '"' + value.replace("\\", "\\\\").replace('"', '\\"') + '"'


def _toml_header(line: str) -> list[str] | None:
    head = re.match(r"\s*\[\[?\s*(.+?)\s*\]\]?\s*(?:#.*)?$", line.rstrip("\r\n"))
    if not head:
        return None
    return [part.strip().strip("\"'") for part in re.findall(r"\"[^\"]*\"|'[^']*'|[^.]+", head.group(1))]


def _own_tables(lines: list[str]) -> list[tuple[int, int]]:
    spans, start, quote = [], None, None
    for i, line in enumerate(lines):
        if quote:
            if line.count(quote) % 2:
                quote = None
            continue
        key = _toml_header(line)
        if key is not None:
            if start is not None:
                spans.append((start, i))
            start = i if key[:2] == ["mcp_servers", cfg.APP_ID] else None
            continue
        quote = next((q for q in ('"""', "'''") if line.count(q) % 2), None)
    if start is not None:
        spans.append((start, len(lines)))
    trimmed = []
    for a, b in spans:
        while b > a + 1 and (not lines[b - 1].strip() or lines[b - 1].lstrip().startswith("#")):
            b -= 1
        while b < len(lines) and not lines[b].strip():
            b += 1
        trimmed.append((a, b))
    return trimmed


def _others(data: dict) -> dict:
    rest = {k: v for k, v in data.items() if k != "mcp_servers"}
    servers = data.get("mcp_servers")
    if isinstance(servers, dict):
        servers = {k: v for k, v in servers.items() if k != cfg.APP_ID}
    if servers:
        rest["mcp_servers"] = servers
    return rest


def _grok_text(text: str, data: dict, entry: dict | None) -> str | None:
    nl = "\r\n" if "\r\n" in text else "\n"
    lines = text.splitlines(keepends=True)
    spans = _own_tables(lines)
    block = nl.join([f"[mcp_servers.{cfg.APP_ID}]", f"command = {_toml_string(entry['command'])}", "args = [" + ", ".join(_toml_string(a) for a in entry["args"]) + "]",
                     "enabled = true", ""]) if entry else ""
    if spans:
        kept = [line for i, line in enumerate(lines) if not any(a <= i < b for a, b in spans)]
        before, after_text = "".join(kept[: spans[0][0]]), "".join(kept[spans[0][0]:])
        if after_text:
            new = before + (block + nl if block else "") + after_text
        else:
            new = before + block if block else (before.rstrip("\r\n") + nl if before.strip() else "")
    elif entry:
        new = (text.rstrip("\r\n") + nl + nl if text.strip() else "") + block
    else:
        new = text
    try:
        after = tomllib.loads(new)
    except tomllib.TOMLDecodeError:
        return None
    servers = after.get("mcp_servers")
    if _others(after) != _others(data) or (servers.get(cfg.APP_ID) if isinstance(servers, dict) else None) != entry:
        return None
    return new


def _write_atomic(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(f"{path.name}.part-{os.getpid()}")
    part.write_bytes(text.encode("utf-8"))
    os.replace(part, path)


def _grok_file(path: Path, entry: dict | None, dry: bool, said: list) -> None:
    try:
        text = path.read_bytes().decode("utf-8") if path.exists() else ""
        data = tomllib.loads(text)
    except (UnicodeDecodeError, tomllib.TOMLDecodeError):
        said.append(f"  {path} is not valid TOML, so it was left alone; fix it and run this again")
        return
    servers = data.get("mcp_servers")
    have = servers.get(cfg.APP_ID) if isinstance(servers, dict) else None
    if have == entry:
        said.append(f"  MCP server {cfg.APP_ID} already in {path}" if entry else f"  MCP server {cfg.APP_ID} is not in {path}")
        return
    new = _grok_text(text, data, entry)
    if new is None:
        said.append(f"  {path} holds {cfg.APP_ID} in a form this command does not rewrite, so it was left alone; "
                    f"edit its [mcp_servers.{cfg.APP_ID}] table by hand")
        return
    said.append(f"  MCP server {cfg.APP_ID} -> {path}" if entry else f"  MCP server {cfg.APP_ID} removed from {path}")
    if not dry:
        _backup(path)
        _write_atomic(path, new)


def install_grok(home: Path, dry: bool, said: list) -> None:
    said.append("Grok Build:")
    _grok_file(_grok_config(home), _grok_entry(), dry, said)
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


CLIENTS = {"claude": install_claude, "codex": install_codex, "cursor": install_cursor, "antigravity": install_antigravity, "grok": install_grok,
           "claude-desktop": install_claude_desktop}
DEFAULT = ["claude", "codex", "cursor", "antigravity", "grok"]


def install(which: list[str] | None = None, dry: bool = False) -> list[str]:
    home = Path(os.environ.get("HOME", str(Path.home())))
    said: list[str] = []
    for w in which or DEFAULT:
        if w in CLIENTS:
            CLIENTS[w](home, dry, said)
        else:
            said.append(f"unknown client {w} ({', '.join(CLIENTS)})")
    return said


def _json_remove(path: Path, dry: bool, said: list) -> None:
    raw = path.read_text(encoding="utf-8") if path.exists() else ""
    try:
        data = json.loads(raw) if raw.strip() else {}
    except ValueError:
        said.append(f"  {path} is not valid JSON, so it was left alone; fix it and run this again")
        return
    if cfg.APP_ID not in data.get("mcpServers", {}):
        said.append(f"  MCP server {cfg.APP_ID} is not in {path}")
        return
    said.append(f"  MCP server {cfg.APP_ID} removed from {path}")
    if not dry:
        _backup(path)
        del data["mcpServers"][cfg.APP_ID]
        path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def _skill_kept(to: Path, said: list) -> None:
    if to.exists():
        said.append(f"  skill kept at {to}, since other agents read it too; remove it by hand when none needs it")


def uninstall_claude(home: Path, dry: bool, said: list) -> None:
    said.append("Claude Code:")
    claude = shutil.which("claude")
    if not claude:
        said.append(f"  the claude command is not installed here; once it is, run: claude mcp remove --scope user {cfg.APP_ID}")
    elif "Scope: User" not in subprocess.run([claude, "mcp", "get", cfg.APP_ID], capture_output=True, text=True).stdout:
        said.append(f"  MCP server {cfg.APP_ID} is not set (user scope)")
    else:
        said.append(f"  claude mcp remove --scope user {cfg.APP_ID}")
        if not dry:
            subprocess.run([claude, "mcp", "remove", cfg.APP_ID, "--scope", "user"], check=True, capture_output=True)
    _skill_kept(home / ".claude" / "skills" / SKILL, said)


def uninstall_codex(home: Path, dry: bool, said: list) -> None:
    said.append("Codex:")
    path = Path(os.environ.get("CODEX_HOME", home / ".codex")) / "config.toml"
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    found = re.search(rf"(?ms)^\[mcp_servers\.{cfg.APP_ID}\]\n.*?(?=^\[|\Z)", text)
    if not found:
        said.append(f"  MCP server {cfg.APP_ID} is not in {path}")
    else:
        said.append(f"  MCP server {cfg.APP_ID} removed from {path}")
        if not dry:
            _backup(path)
            path.write_text(text[: found.start()] + text[found.end():], encoding="utf-8")
    _skill_kept(home / ".agents" / "skills" / SKILL, said)


def uninstall_cursor(home: Path, dry: bool, said: list) -> None:
    said.append("Cursor:")
    _json_remove(home / ".cursor" / "mcp.json", dry, said)
    _skill_kept(home / ".agents" / "skills" / SKILL, said)


def uninstall_antigravity(home: Path, dry: bool, said: list) -> None:
    said.append("Antigravity:")
    _json_remove(home / ".gemini" / "config" / "mcp_config.json", dry, said)
    _skill_kept(home / ".agents" / "skills" / SKILL, said)


def uninstall_grok(home: Path, dry: bool, said: list) -> None:
    said.append("Grok Build:")
    _grok_file(_grok_config(home), None, dry, said)
    _skill_kept(home / ".agents" / "skills" / SKILL, said)


def uninstall_claude_desktop(home: Path, dry: bool, said: list) -> None:
    said.append("Claude Desktop:")
    _json_remove(_desktop_config(home), dry, said)


REMOVERS = {"claude": uninstall_claude, "codex": uninstall_codex, "cursor": uninstall_cursor, "antigravity": uninstall_antigravity, "grok": uninstall_grok,
            "claude-desktop": uninstall_claude_desktop}


def uninstall(which: list[str] | None = None, dry: bool = False) -> list[str]:
    home = Path(os.environ.get("HOME", str(Path.home())))
    said: list[str] = []
    for w in which or DEFAULT:
        if w in REMOVERS:
            REMOVERS[w](home, dry, said)
        else:
            said.append(f"unknown client {w} ({', '.join(REMOVERS)})")
    return said


def clients() -> dict:
    return {name: shutil.which(binary) is not None
            for name, binary in (("claude", "claude"), ("codex", "codex"), ("cursor", "cursor-agent"), ("antigravity", "agy"), ("grok", "grok"))}
