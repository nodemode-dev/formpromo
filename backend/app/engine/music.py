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


def cut_bed(ref: str, track_id: str, cut: str, seconds: float, replace: bool = False) -> dict:
    from . import kits
    kit, folder = kits.load(ref)
    track = next((t for t in kit.get("music", []) if t["id"] == track_id), None)
    if track is None:
        raise EngineError(f"the kit has no track {track_id!r}")
    if cut in track.get("beds", {}) and not replace:
        return {"track": track_id, "cut": cut, "kept": True, **track["beds"][cut]}
    whole = track.get("beds", {}).get("master") or {}
    marks, bar = whole.get("markers") or {}, whole.get("bar_seconds") or 240 / track["bpm"]
    if "drop1" not in marks or "hit" not in marks:
        raise EngineError(f"track {track_id!r} needs a master bed with drop1 and hit markers to cut a bed of any length")
    src = next((a for a in kit["assets"] if a["id"] == (whole.get("asset") or track["asset"])), None)
    if src is None:
        raise EngineError(f"track {track_id!r}: its master bed's asset is not in the kit")
    source = (folder / src["path"]).resolve()
    xf = 0.04
    k = max(0, int((seconds - 2.5 - bar) // bar))
    head = (marks["drop1"] - bar, marks["drop1"] - bar + k * bar + xf)
    lead = bar if k else min(bar, 0.25)
    tail = max(0.0, marks["hit"] - lead)
    out = folder / "audio" / "beds" / f"{cut}__{track_id}.wav"
    out.parent.mkdir(parents=True, exist_ok=True)
    fade = min(1.5, seconds / 4)
    if k:
        graph = (f"[0:a]atrim={head[0]:.4f}:{head[1]:.4f},asetpts=PTS-STARTPTS[a];[0:a]atrim=start={tail:.4f},asetpts=PTS-STARTPTS[b];"
                 f"[a][b]acrossfade=d={xf}:c1=qsin:c2=qsin,")
    else:
        graph = f"[0:a]atrim=start={tail:.4f},asetpts=PTS-STARTPTS,"
    graph += (f"atrim=0:{seconds:.4f},afade=t=in:d=0.25,afade=t=out:st={seconds - fade:.4f}:d={fade:.4f},"
              "loudnorm=I=-14:TP=-1:LRA=11,aresample=48000[o]")
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(source), "-filter_complex", graph, "-map", "[o]", "-c:a", "pcm_s24le", str(out)],
                       capture_output=True, text=True)
    if r.returncode:
        raise EngineError(f"ffmpeg could not cut the bed: {r.stderr.strip()[-300:]}")
    old = (track.get("beds", {}).get(cut) or {}).get("asset")
    if old:
        kit["assets"] = [a for a in kit["assets"] if a["id"] != old]
        track["beds"].pop(cut)
        kits.save(kit, folder)
    added = kits.add(ref, [str(out)], src.get("licence") or "Owner's music", in_place=True)
    kit, folder = kits.load(ref)
    track = next(t for t in kit["music"] if t["id"] == track_id)
    markers = {"hit": round(k * bar + lead, 3)}
    if k:
        markers["drop1"] = round(bar, 3)
    track.setdefault("beds", {})[cut] = {"asset": added[0]["id"], "seconds": float(seconds), "bar_seconds": bar, "markers": markers}
    kits.save(kit, folder)
    return {"track": track_id, "cut": cut, "file": str(out), **track["beds"][cut]}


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
