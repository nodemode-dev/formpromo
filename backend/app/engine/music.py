import os
import subprocess
import sys
from pathlib import Path

from . import EngineError
from .paths import REPO

ANALYSIS = ["analyze.py", "grid.py"]


def beds(kit: dict) -> list[dict]:
    rows = []
    for t in kit.get("music", []):
        for cut, bed in t.get("beds", {}).items():
            bar = bed.get("bar_seconds") or 240 / t["bpm"]
            rows.append({"track": t["id"], "cut": cut, "bpm": t["bpm"], "seconds": bed["seconds"], "bars": round(bed["seconds"] / bar, 2),
                         "markers": bed["markers"]})
    return rows


def analyze(files: list[str]) -> None:
    paths = [str(Path(f).expanduser().resolve()) for f in files]
    missing = [p for p in paths if not Path(p).is_file()]
    if missing:
        raise EngineError("no such file: " + ", ".join(missing))
    env = dict(os.environ, FORMPROMO_REPO=str(REPO))
    for script in ANALYSIS:
        r = subprocess.run([sys.executable, str(REPO / "pipeline" / "audio" / script), *paths], env=env)
        if r.returncode:
            raise EngineError(f"pipeline/audio/{script} stopped with code {r.returncode} (it needs librosa, numpy and matplotlib)")
