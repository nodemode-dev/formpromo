import json
import os
import shlex
import shutil
import subprocess
import sys
import time
from pathlib import Path

from . import agent_config as cfg
from . import agent_lookup, session, workspace

NOTE = (
    f"You are running inside {cfg.APP_NAME}, which builds music-synced promo films from a kit (the person's media, style and sourced "
    f"claims) and a template. The {cfg.APP_ID} MCP server is connected and is the way to read and change kits, templates and builds. "
    f"Its tools may be deferred: load them with ToolSearch (\"+{cfg.APP_ID}\"). Start with status, then get the workflow prompt. "
    "Never invent a claim: every on-screen fact is a claim in the kit with a source."
)
INSTALL = "Claude Code is not installed on this computer. Install it from https://claude.com/claude-code, run claude once in a terminal to sign in, then try again."
KEEP = {"CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CONFIG_DIR"}
DROP = {"ANTHROPIC_API_KEY"}
_cache: dict = {"at": 0.0, "info": None}


class NotInstalled(RuntimeError):
    pass


def _candidates() -> list[Path]:
    home = Path.home()
    names = ("claude.exe", "claude.cmd", "claude") if os.name == "nt" else ("claude",)
    dirs = [home / ".claude" / "local", home / ".local" / "bin", home / ".npm-global" / "bin", home / ".bun" / "bin",
            home / ".volta" / "bin", Path("/opt/homebrew/bin"), Path("/usr/local/bin"), Path("/usr/bin")]
    if os.name == "nt" and os.environ.get("APPDATA"):
        dirs.insert(0, Path(os.environ["APPDATA"]) / "npm")
    return [d / n for d in dirs for n in names]


def _login_shell_lookup() -> str | None:
    if os.name == "nt":
        return None
    shell = os.environ.get("SHELL") or "/bin/sh"
    try:
        out = subprocess.run([shell, "-l", "-c", "command -v claude"], capture_output=True, text=True, timeout=8)
    except (OSError, subprocess.SubprocessError):
        return None
    lines = out.stdout.strip().splitlines()
    path = lines[-1] if lines else ""
    return path if path.startswith(("/", "~")) and Path(path).expanduser().is_file() else None


def cli() -> str | None:
    pref = cfg.env("CLAUDE_BIN").strip()
    if pref and Path(pref).expanduser().is_file():
        return str(Path(pref).expanduser())
    found = shutil.which("claude")
    if found:
        return found
    for c in _candidates():
        if c.is_file():
            return str(c)
    return _login_shell_lookup()


def info(fresh: bool = False) -> dict:
    now = time.monotonic()
    if not fresh and _cache["info"] is not None and now - _cache["at"] < 60:
        return _cache["info"]
    path = cli()
    version = None
    if path:
        try:
            out = subprocess.run(_wrap([path, "--version"]), capture_output=True, text=True, timeout=15)
            text = (out.stdout or out.stderr).strip()
            version = text.splitlines()[0] if text else None
        except (OSError, subprocess.SubprocessError):
            version = None
    result = {"installed": bool(path), "path": path, "version": version, "folder": str(workspace.root()), "chat": cfg.CHAT_PANE}
    _cache.update(at=now, info=result)
    return result


def mcp_config(base_url: str) -> str:
    headers = {cfg.HEADER_INAPP: session.INAPP_TOKEN, cfg.HEADER_AGENT: f"mcp:Claude Code in {cfg.APP_NAME}"}
    return json.dumps({"mcpServers": {cfg.APP_ID: {"type": "http", "url": base_url.rstrip("/") + "/mcp", "headers": headers}}})


def child_env(base: dict) -> dict:
    return {k: v for k, v in base.items() if k not in DROP and (not k.startswith("CLAUDE") or k in KEEP)}


def _wrap(cmd: list[str], platform: str | None = None) -> list[str]:
    platform = platform or ("win32" if os.name == "nt" else sys.platform)
    if agent_lookup.windows(platform):
        return agent_lookup.start_argv(cmd, os.environ, platform)
    shell = os.environ.get("SHELL") or "/bin/sh"
    return [shell, "-l", "-c", "exec " + shlex.join(cmd)]


def argv(base_url: str, prompt: str | None = None, mcp_file: str | None = None, path: str | None = None, resume: str | None = None) -> list[str]:
    path = path or cli()
    if not path:
        raise NotInstalled(INSTALL)
    cmd = [path, "--mcp-config", mcp_file or mcp_config(base_url), "--strict-mcp-config", "--allowedTools", f"mcp__{cfg.APP_ID}", "ToolSearch",
           "--append-system-prompt", NOTE]
    if resume:
        cmd += ["--resume", resume]
    if prompt:
        cmd.append(prompt)
    return _wrap(cmd)


def main(args: list[str] | None = None) -> int:
    path = cli()
    if not path:
        print(INSTALL, file=sys.stderr)
        return 1
    base = workspace.ensure()
    secret = {f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN", f"{cfg.ENV_PREFIX}_INAPP_TOKEN"}
    env = {k: v for k, v in child_env(dict(os.environ)).items() if k not in secret}
    cmd = [path, "--append-system-prompt", NOTE, *(sys.argv[1:] if args is None else args)]
    os.chdir(base)
    if os.name == "nt":
        return subprocess.call(_wrap(cmd), env=env)
    os.execvpe(cmd[0], cmd, env)
    return 0


if __name__ == "__main__":
    sys.exit(main())
