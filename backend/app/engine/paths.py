import importlib.util
import os
import sys
from pathlib import Path

from . import EngineError


def frozen() -> bool:
    return bool(getattr(sys, "frozen", False)) and hasattr(sys, "_MEIPASS")


def bundle_root() -> Path:
    given = os.environ.get("FORMPROMO_BUNDLE", "").strip()
    if given:
        return Path(given)
    return Path(sys._MEIPASS) if frozen() else Path(__file__).resolve().parents[3]


REPO = bundle_root()
CONTRACTS = REPO / "contracts"
BUILTIN_TEMPLATES = REPO / "templates" / "builtin"
DATA = REPO / "data"
NOTICES = REPO / "THIRD-PARTY-NOTICES.txt"

_spec = importlib.util.spec_from_file_location("formpromo_paths_config", REPO / "pipeline" / "config.py")
_config = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_config)

WORKSPACE = Path(_config.WORKSPACE)
ROOTS = dict(_config.ROOTS)


def root(name: str) -> Path:
    if name not in ROOTS:
        raise EngineError(f"formpromo.config.json has no root named {name!r}")
    return Path(ROOTS[name])


def helper_env() -> dict:
    keep = {"FORMPROMO_CONFIG", "FORMPROMO_WORKSPACE", *(f"FORMPROMO_{k.upper()}" for k in ROOTS)}
    return {**{k: v for k, v in os.environ.items() if not k.startswith("FORMPROMO_") or k in keep}, "FORMPROMO_REPO": str(REPO)}
