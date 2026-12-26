import re
import secrets
import shutil
import time
import unicodedata
from pathlib import Path

from .agent import agent_config as cfg

LIMIT = 1 << 30
NAME_BYTES = 200
KEEP_SECONDS = 24 * 3600
UNSAFE = re.compile(r'[\\/:*?"<>|]')


def root() -> Path:
    return cfg.data_dir().parent / "Outbox"


def clear() -> None:
    shutil.rmtree(root(), ignore_errors=True)


def _sweep() -> None:
    old = time.time() - KEEP_SECONDS
    for entry in root().iterdir() if root().is_dir() else ():
        try:
            if entry.stat().st_mtime < old:
                shutil.rmtree(entry, ignore_errors=True)
        except OSError:
            pass


def _name(raw: str) -> str:
    text = "".join(c for c in UNSAFE.sub("_", raw) if not unicodedata.category(c).startswith("C")).strip(". ")
    stem, dot, end = text.rpartition(".")
    if not dot or not re.fullmatch(r"[A-Za-z0-9]{1,16}", end):
        stem, dot, end = text, "", ""
    room = NAME_BYTES - len(dot + end)
    return (stem.encode("utf-8")[:room].decode("utf-8", "ignore").rstrip(". ") or "Untitled") + dot + end


def place(name: str) -> Path:
    _sweep()
    home = root() / secrets.token_hex(8)
    home.mkdir(parents=True)
    return home / _name(name)


def rendered(name: str) -> Path | None:
    path = cfg.data_dir().parent / "Renders" / Path(name).name
    return path if path.is_file() else None
