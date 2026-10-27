import atexit
import datetime
import json
import os
import urllib.error
import urllib.request
from pathlib import Path

from . import agent_config as cfg


def record_path() -> Path:
    return cfg.data_dir() / "engine.json"


def publish(port: int, version: str) -> None:
    record = {"url": f"http://127.0.0.1:{port}", "port": port, "pid": os.getpid(), "version": version,
              "started": datetime.datetime.now(datetime.UTC).isoformat(timespec="seconds")}
    path = record_path()
    staged = path.with_name("engine.json.tmp")
    fd = os.open(staged, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh:
        fh.write(json.dumps(record))
    os.replace(staged, path)
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass
    atexit.register(withdraw)


def withdraw() -> None:
    path = record_path()
    try:
        if json.loads(path.read_text(encoding="utf-8")).get("pid") == os.getpid():
            path.unlink()
    except (OSError, ValueError):
        pass


def healthy(url: str, timeout: float = 1.0) -> bool:
    try:
        with urllib.request.urlopen(f"{url}/api/health", timeout=timeout) as r:
            data = json.loads(r.read().decode())
            return r.status == 200 and data.get("status") == "ok" and data.get("app") == cfg.APP_ID
    except (urllib.error.URLError, OSError, ValueError):
        return False


def loopback_url(url: str) -> bool:
    return url.startswith(("http://127.0.0.1:", "http://localhost:", "http://[::1]:"))


def running_engine(timeout: float = 1.0) -> str | None:
    env = cfg.env("URL").strip().rstrip("/")
    if env and loopback_url(env) and healthy(env, timeout):
        return env
    try:
        url = json.loads(record_path().read_text(encoding="utf-8")).get("url")
    except (OSError, ValueError):
        url = None
    if isinstance(url, str) and loopback_url(url) and healthy(url, timeout):
        return url
    default = f"http://127.0.0.1:{cfg.ENGINE_PORT}"
    return default if healthy(default, timeout) else None
