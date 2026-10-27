import json
import os
from pathlib import Path

from . import EngineError


def read(path: Path) -> dict:
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise EngineError(f"{path} does not exist") from None
    except json.JSONDecodeError as e:
        raise EngineError(f"{path} is not valid JSON: line {e.lineno}, column {e.colno}: {e.msg}") from None


def write(path: Path, data, sort_keys: bool = False) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False, sort_keys=sort_keys) + "\n", encoding="utf-8")
    os.replace(tmp, path)
