import json
import os
import secrets
import subprocess
import threading
import time
from pathlib import Path

from .. import providers
from . import agent_config as cfg
from . import agent_extra, agent_lookup, claude_code, session, terminal, workspace

agent_extra.register(agent_lookup)
TOKEN_VAR = f"{cfg.ENV_PREFIX}_INAPP_TOKEN"
TAB_ENTRY = f"{cfg.APP_ID}_tab"
TOKEN_DIR = "AgentTokens"
SHELL_WAIT = 10.0
CHECK_WAIT = 15.0
KINDS = agent_extra.KINDS
OVERRIDES = {kind: (f"{cfg.ENV_PREFIX}_{kind.upper()}_BIN",) for kind in KINDS}
PROGRAMS = {
    "codex": {"title": "Codex", "config": (".codex", "config.toml")},
    "cursor": {"title": "Cursor", "config": (".cursor", "mcp.json")},
    "antigravity": {"title": "Antigravity", "config": (".agents", "mcp_config.json")},
    "grok": {"title": agent_extra.TITLES["grok"], "config": (".mcp.json",)},
    "opencode": {"title": agent_extra.TITLES["opencode"], "config": ("opencode.json",)},
    "ollama": {"title": agent_extra.TITLES["ollama"], "config": ()},
}
OWN_FOLDER = ("antigravity", "grok", "opencode")
SERVERS_KEY = {"opencode": "mcp"}
OPENCODE_SCHEMA = "https://opencode.ai/config.json"
GROK_PLAN = f"Grok Build needs a SuperGrok or X Premium+ plan to sign in; {cfg.APP_NAME} works the same without it."
OLLAMA_WAIT = 15.0
ON_ANDROID = f"The {{title}} program is not available in {cfg.APP_NAME} for Android. Claude Code, Codex, OpenCode and Grok Build run in Termux, and the Termux tab starts the ones Termux has."
RESUME_CHARS = frozenset("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_")
_cache: dict = {"at": 0.0, "value": None}


def child_env(path: str | None, base: dict, extra: dict | None = None) -> dict:
    return agent_lookup.child_env(path, base=base, extra=extra, shell_timeout=SHELL_WAIT)


def located(kind: str, fresh: bool = False) -> agent_lookup.Found:
    found = agent_lookup.find(kind, override_vars=OVERRIDES[kind], shell_timeout=SHELL_WAIT, fresh=fresh)
    return agent_lookup.check(found, child_env(found.path, terminal.clean_env()), CHECK_WAIT, fresh)


def usable(kind: str) -> agent_lookup.Found:
    if cfg.on_android():
        return agent_lookup.Found(kind, TITLES[kind], error=ON_ANDROID.format(title=TITLES[kind]))
    found = located(kind)
    return found if found.state == "runs" else located(kind, fresh=True)


def said(found: agent_lookup.Found) -> str:
    if cfg.on_android():
        return ON_ANDROID.format(title=found.title)
    return agent_lookup.sentence(found, agent_lookup.install(found.program))


def claude_signed_in(path: str) -> bool | None:
    if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("CLAUDE_CODE_OAUTH_TOKEN"):
        return True
    try:
        out = agent_lookup.run([path, "auth", "status"], child_env(path, terminal.clean_env()), CHECK_WAIT)
        data = json.loads(out.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        return None
    return bool(data.get("loggedIn")) if isinstance(data, dict) and "loggedIn" in data else None


def status(fresh: bool = False) -> dict:
    if cfg.on_android():
        return {kind: {"installed": False, "version": None, "install": "", "signedIn": None, "title": TITLES[kind], "label": TITLES[kind], "finding": "missing",
                       "said": ON_ANDROID.format(title=TITLES[kind])} for kind in KINDS}
    if not fresh and _cache["value"] is not None and time.time() - _cache["at"] < 60:
        return _cache["value"]
    out = {}
    for kind in KINDS:
        found = located(kind, fresh)
        install = agent_lookup.install(kind)
        signed = claude_signed_in(found.path) if kind == "claude" and found.path and found.state == "runs" else None
        out[kind] = agent_lookup.answer(found, install) | {"signedIn": signed, "install": install, "title": found.title, "label": found.title}
        if kind == "grok" and found.state != "runs":
            out[kind]["said"] = f"{out[kind].get('said') or ''} {GROK_PLAN}".strip()
        if kind == "ollama":
            address = ollama_entry().get("base_url") or ""
            if address and providers.answers({"id": "ollama", "name": "Ollama", "kind": "preset", "base_url": address}):
                out[kind]["server"] = address
                if found.state != "runs":
                    out[kind]["said"] = f"An Ollama server answers at {address}. Choose Ollama in Preferences, Providers to use its models in the Assistant."
    _cache["value"], _cache["at"] = out, time.time()
    return out


def ollama_entry() -> dict:
    return providers.find(providers.normalised(providers.section("providers")), "ollama") or {}


def ollama_argv(path: str) -> list[str]:
    chosen = ollama_entry().get("model")
    if chosen:
        return [path, "run", chosen]
    try:
        out = agent_lookup.run([path, "list"], child_env(path, terminal.clean_env()), OLLAMA_WAIT)
        rows = [line.split()[0] for line in (out.stdout or "").splitlines()[1:] if line.strip()]
    except (OSError, ValueError, subprocess.SubprocessError):
        rows = []
    return [path, "run", rows[0]] if rows else [path, "list"]


def issue(name: str) -> str:
    token = secrets.token_urlsafe(32)
    session.TAB_TOKENS[token] = name
    return token


def revoke(token: str) -> None:
    session.TAB_TOKENS.pop(token, None)


def _private(path: Path, text: str) -> None:
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    part = path.with_name(path.name + f".part-{os.getpid()}")
    with os.fdopen(os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(part, path)


def _headers(token: str, title: str) -> dict:
    return {cfg.HEADER_INAPP: token, cfg.HEADER_AGENT: f"mcp:{title} in {cfg.APP_NAME}"}


def claude_file(token: str) -> Path:
    path = cfg.data_dir() / TOKEN_DIR / f"mcp-{secrets.token_hex(8)}.json"
    body = {"mcpServers": {cfg.APP_ID: {"type": "http", "url": terminal.base_url() + "/mcp", "headers": _headers(token, "Claude Code")}}}
    _private(path, json.dumps(body))
    return path


def sweep() -> None:
    folder = cfg.data_dir() / TOKEN_DIR
    for stale in [*folder.glob("mcp-*.json"), *folder.glob("note-*.txt")] if folder.is_dir() else []:
        try:
            stale.unlink()
        except OSError:
            pass


def _unlink(path: Path | None) -> None:
    if path is not None:
        try:
            path.unlink()
        except OSError:
            pass


def tab_folder(kind: str) -> Path:
    folder = cfg.data_dir() / "agent-tabs" / kind
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    return folder


def _mcp_file(folder: Path, kind: str = "antigravity") -> Path:
    return folder.joinpath(*PROGRAMS[kind]["config"])


def _servers(path: Path, kind: str = "antigravity") -> dict:
    data = json.loads(path.read_text(encoding="utf-8") or "{}") if path.exists() else {}
    if not isinstance(data, dict) or not isinstance(data.get(SERVERS_KEY.get(kind, "mcpServers"), {}), dict):
        raise OSError(f"{path} is not an MCP servers file {cfg.APP_NAME} can read, so it was left alone")
    return data


def _entry(kind: str, url: str, headers: dict) -> dict:
    if kind == "opencode":
        return {"type": "remote", "url": url, "headers": headers, "enabled": True}
    return {"type": "http", "url": url, "headers": headers} if kind == "grok" else {"serverUrl": url, "headers": headers}


def write_tab_entry(folder: Path, token: str, kind: str = "antigravity") -> None:
    path = _mcp_file(folder, kind)
    data = _servers(path, kind)
    if kind == "opencode":
        data.setdefault("$schema", OPENCODE_SCHEMA)
    url, headers = terminal.base_url() + "/mcp", _headers(token, PROGRAMS[kind]["title"])
    data.setdefault(SERVERS_KEY.get(kind, "mcpServers"), {})[TAB_ENTRY] = _entry(kind, url, headers)
    _private(path, json.dumps(data, indent=2) + "\n")


def remove_tab_entry(folder: Path, token: str, kind: str = "antigravity") -> None:
    path = _mcp_file(folder, kind)
    servers = SERVERS_KEY.get(kind, "mcpServers")
    try:
        data = _servers(path, kind)
        entry = data.get(servers, {}).get(TAB_ENTRY)
        if not isinstance(entry, dict) or (entry.get("headers") or {}).get(cfg.HEADER_INAPP) != token:
            return
        del data[servers][TAB_ENTRY]
        _private(path, json.dumps(data, indent=2) + "\n")
    except (OSError, ValueError):
        return


def open_claude(cols=100, rows=30, prompt: str | None = None, resume: str | None = None) -> terminal.Session:
    if resume is not None and (not isinstance(resume, str) or not resume or len(resume) > 200 or not set(resume) <= RESUME_CHARS):
        raise terminal.TerminalError("resume is a Claude Code session id")
    found = usable("claude")
    if found.state != "runs" or not found.path:
        raise terminal.NotInstalled(said(found))
    token = issue(f"Claude Code in {cfg.APP_NAME}")
    path = None
    made: list[Path] = []
    try:
        path = claude_file(token)
        env = claude_code.child_env(child_env(found.path, terminal.environment(token)))
        argv, later, made = claude_code.launch(terminal.base_url(), prompt, str(path), found.path, resume, workspace.ensure())
        s = terminal._open("claude", "window", argv, env, cols, rows, "Claude Code (resumed)" if resume else None)
    except BaseException:
        revoke(token)
        _unlink(path)
        claude_code.forget(made)
        raise
    s.on_close.append(lambda: revoke(token))
    s.on_close.append(lambda: _unlink(path))
    s.on_close.append(lambda: claude_code.forget(made))
    if later:
        terminal.type_when_ready(s, later)
    return s


def open_agent(kind: str, cols=100, rows=30) -> terminal.Session:
    program = PROGRAMS[kind]
    found = usable(kind)
    if found.state != "runs" or not found.path:
        raise terminal.NotInstalled(said(found))
    own = tab_folder(kind) if kind in OWN_FOLDER else None
    token = issue(f"{program['title']} in {cfg.APP_NAME}")
    try:
        if own:
            write_tab_entry(own, token, kind)
        env = child_env(found.path, terminal.environment(token))
        argv = ollama_argv(found.path) if kind == "ollama" else [found.path]
        s = terminal._open(kind, "window", agent_lookup.start_argv(argv, env), env, cols, rows, program["title"], str(own) if own else None)
    except BaseException:
        revoke(token)
        if own:
            remove_tab_entry(own, token, kind)
        raise
    s.on_close.append(lambda: revoke(token))
    if own:
        s.on_close.append(lambda: remove_tab_entry(own, token, kind))
    return s


TITLES = {"claude": "Claude Code", **{kind: p["title"] for kind, p in PROGRAMS.items()}}


def _forget_when_done(s: terminal.Session) -> None:
    def wait() -> None:
        while s.alive:
            time.sleep(1.0)
        agent_lookup.forget()
        _cache["value"] = None
        claude_code._cache["info"] = None
    threading.Thread(target=wait, name=f"install-{s.id}", daemon=True).start()


def install_tab(kind: str, cols=100, rows=30) -> terminal.Session:
    if kind not in TITLES:
        raise KeyError(kind)
    title = f"Install {TITLES[kind]}"
    running = next((s for s in terminal.SESSIONS.values() if s.kind == "shell" and s.alive and s.title == title), None)
    if running is not None:
        return running
    words = agent_lookup.install_argv(kind)
    if not words:
        raise terminal.TerminalError(f"{cfg.APP_NAME} has no install command for {TITLES[kind]} on this computer.")
    lead = ("PS> " if agent_lookup.windows() else "$ ") + agent_lookup.install(kind) + "\r\n"
    s = terminal._open("shell", "window", words, terminal.environment(), cols, rows, title, str(Path.home()), lead)
    _forget_when_done(s)
    return s


def mcp_config(s: terminal.Session) -> bool:
    return _mcp_file(Path(s.cwd), s.kind).is_file()
