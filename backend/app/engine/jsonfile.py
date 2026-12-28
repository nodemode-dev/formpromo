import contextlib
import json
import os
import tempfile
from pathlib import Path

from . import EngineError


def read(path: Path) -> dict:
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise EngineError(f"{path} does not exist") from None
    except json.JSONDecodeError as e:
        raise EngineError(f"{path} is not valid JSON: line {e.lineno}, column {e.colno}: {e.msg}") from None


def write_text(path: Path, text: str) -> None:
    _replace(path, text, "w", "utf-8")


def write_bytes(path: Path, data: bytes) -> None:
    _replace(path, data, "wb", None)


def _replace(path: Path, content: str | bytes, mode: str, encoding: str | None) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=path.name + ".", suffix=".tmp")
    try:
        with os.fdopen(fd, mode, encoding=encoding) as f:
            f.write(content)
        with contextlib.suppress(OSError):
            os.chmod(tmp, path.stat().st_mode & 0o777 if path.exists() else 0o644)
        os.replace(tmp, path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def write(path: Path, data, sort_keys: bool = False) -> None:
    write_text(path, json.dumps(data, indent=2, ensure_ascii=False, sort_keys=sort_keys) + "\n")
