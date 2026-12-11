import asyncio
import atexit
import codecs
import contextlib
import os
import secrets
import shlex
import shutil
import signal
import struct
import subprocess
import threading
import time
from collections import deque

from . import agent_config as cfg
from . import workspace

POSIX = os.name == "posix"
SCROLLBACK = 256 * 1024
MAX_SESSIONS = 16
MAX_SOCKETS = 24
MAX_INPUT = 64 * 1024
COLS = (10, 1000)
ROWS = (4, 500)
AGENTS = {"codex": ("codex", "Codex"), "cursor": ("cursor-agent", "Cursor"), "antigravity": ("agy", "Antigravity"), "grok": ("grok", "Grok")}
DOCK = "2.3.0"
PASS = ("PORT", "DATA_DIR", "CONFIG", "WORKSPACE")
PASTE = ("\x1b[200~", "\x1b[201~")


class TerminalError(RuntimeError):
    pass


class NotInstalled(TerminalError):
    pass


def enabled() -> bool:
    return cfg.env("TERMINAL", "1").strip() != "0"


def clamp(cols, rows) -> tuple[int, int]:
    try:
        c, r = int(cols), int(rows)
    except (TypeError, ValueError):
        c, r = 100, 30
    return max(COLS[0], min(COLS[1], c)), max(ROWS[0], min(ROWS[1], r))


def login_shell() -> list[str]:
    if POSIX:
        shell = os.environ.get("SHELL") or ("/bin/zsh" if os.path.exists("/bin/zsh") else "/bin/bash")
        return [shell, "-l"] if os.path.basename(shell) in ("bash", "zsh") else [shell]
    spec = os.environ.get("COMSPEC", "").strip().strip('"')
    if spec and os.path.isfile(spec):
        return [spec]
    system = os.path.join(os.environ.get("SystemRoot", "C:\\Windows"), "System32", "cmd.exe")
    found = shutil.which("cmd.exe") or (system if os.path.isfile(system) else None) or shutil.which("powershell.exe") or shutil.which("pwsh.exe")
    return [found or "cmd.exe"]


def base_url() -> str:
    return f"http://127.0.0.1:{cfg.engine_port()}"


def clean_env() -> dict:
    from ..engine.paths import ROOTS
    prefix = f"{cfg.ENV_PREFIX}_"
    keep = {prefix + k for k in PASS} | {prefix + k.upper() for k in ROOTS}
    return {k: v for k, v in os.environ.items() if not k.startswith(prefix) or k in keep}


def environment(token: str | None = None) -> dict:
    prefix = f"{cfg.ENV_PREFIX}_"
    env = clean_env()
    base = workspace.ensure()
    env[prefix + "PORT"] = str(cfg.engine_port())
    env[prefix + "DATA_DIR"] = str(cfg.data_dir())
    env[prefix + "URL"] = base_url()
    env[prefix + "AGENT_DIR"] = str(base)
    if token:
        env[prefix + "INAPP_TOKEN"] = token
    env["PATH"] = str(base / "bin") + os.pathsep + env.get("PATH", "")
    env.setdefault("TERM", "xterm-256color")
    env["COLORTERM"] = "truecolor"
    return env


class Session:
    def __init__(self, sid: str, title: str, kind: str, owner: str, cwd: str, argv: list[str], env: dict, cols: int, rows: int) -> None:
        self.id, self.title, self.kind, self.owner, self.cwd, self.argv, self.env = sid, title, kind, owner, cwd, argv, env
        self.cols, self.rows = clamp(cols, rows)
        self.alive = False
        self.code: int | None = None
        self.gen = 0
        self.seq = 0
        self.chunks: deque[str] = deque()
        self.size = 0
        self.lock = threading.Lock()
        self.subscribers: set[asyncio.Queue] = set()
        self.pid: int | None = None
        self.fd: int | None = None
        self.winpty = None
        self.pump: threading.Thread | None = None
        self.on_close: list = []

    def describe(self) -> dict:
        return {"id": self.id, "title": self.title, "kind": self.kind, "owner": self.owner, "alive": self.alive, "code": self.code,
                "cols": self.cols, "rows": self.rows, "cwd": self.cwd, "tip": self.cwd}

    def keep(self, text: str) -> int:
        with self.lock:
            self.seq += 1
            self.chunks.append(text)
            self.size += len(text)
            while self.size > SCROLLBACK and len(self.chunks) > 1:
                self.size -= len(self.chunks.popleft())
            return self.seq

    def snapshot(self) -> tuple[str, int]:
        with self.lock:
            return "".join(self.chunks), self.seq

    def attach(self, queue: asyncio.Queue) -> str:
        with self.lock:
            self.subscribers.add(queue)
            return "".join(self.chunks)

    def detach(self, queue: asyncio.Queue) -> None:
        with self.lock:
            self.subscribers.discard(queue)

    def clear(self) -> None:
        with self.lock:
            self.chunks.clear()
            self.size = 0
            self.seq += 1


SESSIONS: dict[str, Session] = {}
SOCKETS = {"n": 0}
_loop: asyncio.AbstractEventLoop | None = None
_count = {"n": 0}
_guard = threading.Lock()


def bind(loop: asyncio.AbstractEventLoop) -> None:
    global _loop
    _loop = loop


def _deliver(s: Session, item: tuple) -> None:
    for q in list(s.subscribers):
        if q.qsize() < 4000:
            q.put_nowait(item)


def _notify(s: Session, item: tuple) -> None:
    if _loop is not None and not _loop.is_closed():
        with contextlib.suppress(RuntimeError):
            _loop.call_soon_threadsafe(_deliver, s, item)


def _winsize(fd: int, cols: int, rows: int) -> None:
    import fcntl
    import termios
    with contextlib.suppress(OSError):
        fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))


def _spawn(s: Session) -> None:
    cwd = s.cwd if os.path.isdir(s.cwd) else str(workspace.root())
    if POSIX:
        import pty
        pid, fd = pty.fork()
        if pid == 0:
            try:
                os.chdir(cwd)
                os.execvpe(s.argv[0], s.argv, s.env)
            except OSError:
                os._exit(127)
        s.pid, s.fd = pid, fd
        _winsize(fd, s.cols, s.rows)
    else:
        try:
            from winpty import PtyProcess
        except ImportError:
            raise TerminalError("The terminal needs pywinpty on Windows: run formpromo install again.") from None
        s.winpty = PtyProcess.spawn(s.argv, cwd=cwd, env=s.env, dimensions=(s.rows, s.cols))
    s.alive, s.code = True, None
    gen = s.gen
    s.pump = threading.Thread(target=_pump, args=(s, gen), name=f"term-{s.id}-{gen}", daemon=True)
    s.pump.start()


def _read(s: Session, fd, wp) -> bytes | str:
    if fd is not None:
        return os.read(fd, 65536)
    data = wp.read(65536)
    if not data:
        if not wp.isalive():
            return b""
        time.sleep(0.02)
        return ""
    return data


def _pump(s: Session, gen: int) -> None:
    fd, wp, pid = s.fd, s.winpty, s.pid
    decoder = codecs.getincrementaldecoder("utf-8")("replace")
    while True:
        try:
            data = _read(s, fd, wp)
        except (OSError, EOFError, ValueError):
            break
        if isinstance(data, bytes) and not data:
            break
        text = decoder.decode(data) if isinstance(data, bytes) else data
        if not text:
            continue
        if s.gen != gen:
            break
        _notify(s, ("out", s.keep(text), text))
    if fd is not None:
        with contextlib.suppress(OSError):
            os.close(fd)
    code = None
    if pid:
        code = _wait(pid, 1.0)
    elif wp is not None:
        code = getattr(wp, "exitstatus", None)
    _ended(s, gen, code)


def _wait(pid: int, seconds: float) -> int | None:
    deadline = time.monotonic() + seconds
    while True:
        try:
            done, status = os.waitpid(pid, os.WNOHANG)
        except ChildProcessError:
            return None
        if done:
            return os.waitstatus_to_exitcode(status)
        if time.monotonic() > deadline:
            return None
        time.sleep(0.05)


def _ended(s: Session, gen: int, code: int | None) -> None:
    with s.lock:
        if s.gen != gen or not s.alive:
            return
        s.alive, s.code = False, code
    _notify(s, ("exit", s.seq, code))


def _stop(s: Session) -> None:
    pid, wp = s.pid, s.winpty
    s.pid = s.fd = s.winpty = None
    if POSIX and pid:
        for target in (lambda sig: os.killpg(pid, sig), lambda sig: os.kill(pid, sig)):
            with contextlib.suppress(OSError):
                target(signal.SIGHUP)

        def hard() -> None:
            if _wait(pid, 1.5) is not None:
                return
            for target in (lambda sig: os.killpg(pid, sig), lambda sig: os.kill(pid, sig)):
                with contextlib.suppress(OSError):
                    target(signal.SIGKILL)
            _wait(pid, 3.0)

        threading.Thread(target=hard, daemon=True).start()
    elif wp is not None:
        with contextlib.suppress(Exception):
            wp.terminate(force=True)


def _title(kind: str, title: str | None) -> str:
    if title:
        return title[:80]
    if kind == "shell":
        with _guard:
            _count["n"] += 1
            return f"Terminal {_count['n']}"
    return {"claude": "Claude Code", **{k: v[1] for k, v in AGENTS.items()}}.get(kind, kind)


def _open(kind: str, owner: str, argv: list[str], env: dict, cols, rows, title: str | None = None, cwd: str | None = None, lead: str = "") -> Session:
    if not enabled():
        raise TerminalError(f"The terminal is turned off ({cfg.ENV_PREFIX}_TERMINAL=0).")
    with _guard:
        if len(SESSIONS) >= MAX_SESSIONS:
            raise TerminalError(f"{MAX_SESSIONS} terminals are open; close one first.")
    s = Session(secrets.token_hex(8), _title(kind, title), kind, owner, cwd or str(workspace.ensure()), argv, env, *clamp(cols, rows))
    if lead:
        s.keep(lead)
    _spawn(s)
    SESSIONS[s.id] = s
    return s


def open_shell(owner: str, cols=100, rows=30, title: str | None = None) -> Session:
    return _open("shell", owner, login_shell(), environment(), cols, rows, title)


def open_claude(cols=100, rows=30, prompt: str | None = None, resume: str | None = None) -> Session:
    from . import agent_programs
    return agent_programs.open_claude(cols, rows, (prompt if isinstance(prompt, str) else "").strip() or None, resume)


def find_agent(binary: str) -> str | None:
    found = shutil.which(binary)
    if found or not POSIX:
        return found
    try:
        out = subprocess.run(login_shell() + ["-c", f"command -v {shlex.quote(binary)}"], capture_output=True, text=True, timeout=8)
    except (OSError, subprocess.SubprocessError):
        return None
    lines = out.stdout.strip().splitlines()
    path = lines[-1] if lines else ""
    return path if path.startswith("/") and os.path.isfile(path) else None


def open_agent(kind: str, cols=100, rows=30) -> Session:
    if kind not in AGENTS:
        raise TerminalError(f"No agent called {kind}; one of claude, {', '.join(AGENTS)}")
    from . import agent_programs
    return agent_programs.open_agent(kind, cols, rows)


def get(sid: str) -> Session:
    s = SESSIONS.get(sid)
    if s is None:
        raise KeyError(sid)
    return s


def write(s: Session, data: str) -> None:
    if not s.alive or not isinstance(data, str) or len(data.encode("utf-8")) > MAX_INPUT:
        return
    with contextlib.suppress(OSError, ValueError):
        if POSIX and s.fd is not None:
            os.write(s.fd, data.encode("utf-8"))
        elif s.winpty is not None:
            s.winpty.write(data)


def type_when_ready(s: Session, text: str, limit: float = 45.0) -> None:
    def wait() -> None:
        started, seen, still = time.monotonic(), "", 0.0
        while s.alive and time.monotonic() - started < limit:
            time.sleep(0.3)
            now = s.snapshot()[0][-2000:]
            still = still + 0.3 if now and now == seen else 0.0
            seen = now
            if still >= 1.5:
                write(s, PASTE[0] + text + PASTE[1] + "\r")
                return
    threading.Thread(target=wait, name=f"first-message-{s.id}", daemon=True).start()


def resize(s: Session, cols, rows) -> None:
    s.cols, s.rows = clamp(cols, rows)
    if POSIX and s.fd is not None:
        _winsize(s.fd, s.cols, s.rows)
    elif s.winpty is not None:
        with contextlib.suppress(Exception):
            s.winpty.setwinsize(s.rows, s.cols)


def restart(s: Session) -> None:
    with s.lock:
        s.gen += 1
        s.alive = False
    _stop(s)
    s.clear()
    _notify(s, ("out", s.seq, "\x1bc"))
    _spawn(s)


def close(sid: str) -> bool:
    s = SESSIONS.pop(sid, None)
    if s is None:
        return False
    with s.lock:
        s.gen += 1
        s.alive = False
    _stop(s)
    _notify(s, ("exit", s.seq, None))
    for done in s.on_close:
        with contextlib.suppress(Exception):
            done()
    return True


def close_all() -> None:
    for sid in list(SESSIONS):
        close(sid)


def listing(owner: str | None = None) -> list[dict]:
    return [s.describe() for s in SESSIONS.values() if owner is None or s.owner == owner]


def status() -> dict:
    return {"enabled": enabled(), "posix": POSIX, "sessions": len(SESSIONS), "sockets": SOCKETS["n"],
            "limits": {"sessions": MAX_SESSIONS, "sockets": MAX_SOCKETS, "scrollback": SCROLLBACK, "input": MAX_INPUT, "cols": COLS, "rows": ROWS},
            "folder": str(workspace.root()), "dock": DOCK, "kinds": ["shell", "claude", *AGENTS] if enabled() else []}


atexit.register(close_all)
