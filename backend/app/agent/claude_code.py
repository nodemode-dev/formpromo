import json
import os
import secrets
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
NOTES = "AgentTokens"
BESIDE = f".{cfg.APP_ID}-tab"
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
    if cfg.on_android():
        return None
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


def _private_file(path: Path, text: str) -> Path:
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf-8") as f:
        f.write(text)
    return path


def note_file(folder: Path | None = None, text: str = NOTE) -> Path:
    folder = folder or cfg.data_dir() / NOTES
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    return _private_file(folder / f"note-{secrets.token_hex(8)}.txt", text)


def spaced(word: str) -> bool:
    return any(c in word for c in " \t")


def plain(path: str) -> str:
    if os.name != "nt" or not spaced(path):
        return path
    import ctypes
    from ctypes import wintypes

    short = ctypes.windll.kernel32.GetShortPathNameW
    short.argtypes = [wintypes.LPCWSTR, wintypes.LPWSTR, wintypes.DWORD]
    short.restype = wintypes.DWORD
    size = short(path, None, 0)
    if not size:
        return path
    buf = ctypes.create_unicode_buffer(size)
    return buf.value if short(path, buf, size) and not spaced(buf.value) else path


def beside(folder: Path, made: list[Path], *paths: str) -> list[str]:
    home = folder / BESIDE
    home.mkdir(mode=0o700, exist_ok=True)
    out = []
    for path in paths:
        copy = _private_file(home / f"{secrets.token_hex(8)}{Path(path).suffix}", Path(path).read_text(encoding="utf-8"))
        made.append(copy)
        out.append(os.path.join(BESIDE, copy.name))
    return out


def forget(made: list[Path]) -> None:
    for gone in made:
        try:
            gone.unlink()
            if gone.parent.name == BESIDE:
                gone.parent.rmdir()
        except OSError:
            pass


def windows_words(mcp_file: str, folder: Path, made: list[Path]) -> tuple[str, str]:
    note = note_file()
    made.append(note)
    mcp_file, words = plain(mcp_file), plain(str(note))
    if spaced(mcp_file) or spaced(words):
        mcp_file, words = beside(folder, made, mcp_file, words)
    return mcp_file, words


def argv(base_url: str, prompt: str | None = None, mcp_file: str | None = None, path: str | None = None, resume: str | None = None,
         note: str | None = None, platform: str | None = None) -> list[str]:
    path = path or cli()
    if not path:
        raise NotInstalled(INSTALL)
    cmd = [path, "--mcp-config", mcp_file or mcp_config(base_url), "--strict-mcp-config", "--allowedTools", f"mcp__{cfg.APP_ID}", "ToolSearch",
           *(["--append-system-prompt-file", note] if note else ["--append-system-prompt", NOTE])]
    if resume:
        cmd += ["--resume", resume]
    if prompt:
        cmd.append(prompt)
    return _wrap(cmd, platform)


def launch(base_url: str, prompt: str | None, mcp_file: str, path: str, resume: str | None, folder: Path,
           platform: str | None = None) -> tuple[list[str], str | None, list[Path]]:
    try:
        return argv(base_url, prompt, mcp_file, path, resume, platform=platform), None, []
    except agent_lookup.CommandLineRefused:
        if not agent_lookup.windows(platform):
            raise
    made: list[Path] = []
    try:
        mcp_file, note = windows_words(mcp_file, folder, made)
        try:
            return argv(base_url, prompt, mcp_file, path, resume, note, platform), None, made
        except agent_lookup.CommandLineRefused:
            if not prompt:
                raise
        return argv(base_url, None, mcp_file, path, resume, note, platform), prompt, made
    except BaseException:
        forget(made)
        raise


def main(args: list[str] | None = None) -> int:
    path = cli()
    if not path:
        print(INSTALL, file=sys.stderr)
        return 1
    base = workspace.ensure()
    secret = {f"{cfg.ENV_PREFIX}_LAUNCH_TOKEN", f"{cfg.ENV_PREFIX}_INAPP_TOKEN"}
    env = {k: v for k, v in child_env(dict(os.environ)).items() if k not in secret}
    rest = sys.argv[1:] if args is None else args
    cmd = [path, "--append-system-prompt", NOTE, *rest]
    os.chdir(base)
    if os.name == "nt":
        made: list[Path] = []
        try:
            try:
                run = _wrap(cmd)
            except agent_lookup.CommandLineRefused:
                note = note_file()
                made.append(note)
                words = plain(str(note))
                run = _wrap([path, "--append-system-prompt-file", beside(base, made, words)[0] if spaced(words) else words, *rest])
            return subprocess.call(run, env=env)
        except agent_lookup.CommandLineRefused as e:
            print(e, file=sys.stderr)
            return 1
        finally:
            forget(made)
    os.execvpe(cmd[0], cmd, env)
    return 0


if __name__ == "__main__":
    sys.exit(main())
