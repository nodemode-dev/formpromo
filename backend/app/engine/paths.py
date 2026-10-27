import importlib.util
from pathlib import Path

from . import EngineError

REPO = Path(__file__).resolve().parents[3]
CONTRACTS = REPO / "contracts"
BUILTIN_TEMPLATES = REPO / "templates" / "builtin"
DATA = REPO / "data"

_spec = importlib.util.spec_from_file_location("formpromo_paths_config", REPO / "pipeline" / "config.py")
_config = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_config)

WORKSPACE = Path(_config.WORKSPACE)
ROOTS = dict(_config.ROOTS)


def root(name: str) -> Path:
    if name not in ROOTS:
        raise EngineError(f"formpromo.config.json has no root named {name!r}")
    return Path(ROOTS[name])
