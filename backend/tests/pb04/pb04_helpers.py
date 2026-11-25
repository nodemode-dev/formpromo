import importlib.util
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]


def load(rel, name, argv=None, monkeypatch=None):
    spec = importlib.util.spec_from_file_location(name, REPO / rel)
    mod = importlib.util.module_from_spec(spec)
    if monkeypatch is not None and argv is not None:
        monkeypatch.setattr(sys, "argv", argv)
    spec.loader.exec_module(mod)
    return mod
