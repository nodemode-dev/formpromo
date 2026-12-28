import functools
import math
import subprocess
import sys
from pathlib import Path

from ..android_guard import helper_refusal, program
from . import EngineError
from .paths import REPO, helper_env

ANALYSIS = ["analyze.py", "grid.py"]
RING = 3.0
SHORT_LEAD = 0.25


class TooShort(EngineError):
    pass


def _one_writer(fn):
    @functools.wraps(fn)
    def run(ref, *args, **kwargs):
        from . import kits
        with kits.editing(ref):
            return fn(ref, *args, **kwargs)
    return run


def beds(kit: dict) -> list[dict]:
    rows = []
    for t in kit.get("music", []):
        for cut, bed in t.get("beds", {}).items():
            bar = bed.get("bar_seconds") or 240 / t["bpm"]
            rows.append({"track": t["id"], "cut": cut, "bpm": t["bpm"], "seconds": bed["seconds"], "bars": round(bed["seconds"] / bar, 2),
                         "markers": bed["markers"]})
    return rows


def track_for(path: Path, asset_id: str, title: str, taken: set[str]) -> dict:
    import numpy as np
    from . import bedfit
    with np.errstate(all="ignore"):
        a = bedfit.analyse(Path(path))
    bars = a["bars"]
    drop = bedfit.find_drop(a)
    steps = sorted(b - c for b, c in zip(bars[1:], bars))
    bar = steps[len(steps) // 2] if steps else 240 / a["bpm"]
    track_id, n = asset_id, 2
    while track_id in taken:
        track_id, n = f"{asset_id}-{n}", n + 1
    master = {"asset": asset_id, "seconds": a["seconds"], "bar_seconds": round(bar, 4),
              "markers": {"drop1": round(bars[drop], 3), "hit": round(bars[max(drop, len(bars) - 2)], 3)}}
    return {"id": track_id, "asset": asset_id, "title": title, "bpm": a["bpm"], "beds": {"master": master}}


def _earlier(start: float, length: float, end: float, bar: float) -> float:
    over = start + length - end
    return max(0.0, start - math.ceil(over / bar) * bar) if over > 1e-6 else start


@_one_writer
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
    end_mark = marks.get("close") or marks.get("outro") or marks["hit"]
    src_end = float(whole.get("seconds") or end_mark + RING)
    ring = max(bar, min(src_end - end_mark, RING))
    tail_len = bar + ring
    body = seconds - tail_len
    longest = src_end - xf + tail_len if body >= bar else src_end + SHORT_LEAD
    if seconds > longest:
        raise TooShort(f"track {track_id!r} is {src_end:.1f} s long and can fill a bed of at most {math.floor(longest * 10) / 10:.1f} s, not {seconds:g} s; "
                       "use a longer track or a shorter cut")
    out = folder / "audio" / "beds" / f"{cut}__{track_id}.wav"
    out.parent.mkdir(parents=True, exist_ok=True)
    if body >= bar:
        k = int((body - bar) // bar)
        h0 = _earlier(max(0.0, marks["drop1"] - bar - (body - bar - k * bar)), body + xf, src_end, bar)
        t0 = end_mark - bar
        graph = (f"[0:a]atrim={h0:.4f}:{h0 + body + xf:.4f},asetpts=PTS-STARTPTS[a];[0:a]atrim={t0:.4f}:{t0 + tail_len + 1:.4f},asetpts=PTS-STARTPTS,apad[b];"
                 f"[a][b]acrossfade=d={xf}:c1=qsin:c2=qsin,")
        markers = {"drop1": round(marks["drop1"] - h0, 3), "hit": round(body + bar, 3)}
        fade = min(1.5, ring / 2)
    else:
        launch = marks.get("launch") or marks["drop1"]
        start = _earlier(launch - SHORT_LEAD, seconds, src_end + SHORT_LEAD, bar)
        graph = f"[0:a]atrim=start={start:.4f},asetpts=PTS-STARTPTS,"
        markers = {"hit": round(launch - start, 3)}
        fade = min(1.5, seconds / 4)
    graph += (f"atrim=0:{seconds:.4f},apad=whole_dur={seconds:.4f},afade=t=in:d=0.05,afade=t=out:st={seconds - fade:.4f}:d={fade:.4f},"
              "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]")
    r = subprocess.run([program("ffmpeg") or "ffmpeg", "-loglevel", "error", "-y", "-i", str(source), "-filter_complex", graph, "-map", "[o]", "-c:a", "pcm_s24le", str(out)],
                       capture_output=True, text=True)
    if r.returncode:
        raise EngineError(f"ffmpeg could not cut the bed: {r.stderr.strip()[-300:]}")
    old = (track.get("beds", {}).get(cut) or {}).get("asset")
    if old:
        track["beds"].pop(cut)
        shared = any(b.get("asset") == old for t in kit.get("music", []) for b in t.get("beds", {}).values()) or \
            any(t.get("asset") == old for t in kit.get("music", []))
        if not shared:
            kit["assets"] = [a for a in kit["assets"] if a["id"] != old]
        kits.save(kit, folder)
    added = kits.add(ref, [str(out)], src.get("licence") or "Owner's music", credit=src.get("credit"), in_place=True)
    kit, folder = kits.load(ref)
    track = next(t for t in kit["music"] if t["id"] == track_id)
    track.setdefault("beds", {})[cut] = {"asset": added[0]["id"], "seconds": float(seconds), "bar_seconds": bar, "markers": markers}
    kits.save(kit, folder)
    return {"track": track_id, "cut": cut, "file": str(out), **track["beds"][cut]}


@_one_writer
def end_on_hit(ref: str, track_id: str, cut: str) -> dict:
    from . import kits
    kit, folder = kits.load(ref)
    track = next((t for t in kit.get("music", []) if t["id"] == track_id), None)
    if track is None:
        raise EngineError(f"the kit has no track {track_id!r}")
    whole, bed = track.get("beds", {}).get("master") or {}, track.get("beds", {}).get(cut)
    if not bed:
        raise EngineError(f"track {track_id!r} has no bed for cut {cut!r}")
    marks, own = whole.get("markers") or {}, bed.get("markers") or {}
    end_mark = marks.get("close") or marks.get("outro")
    if end_mark is None or "hit" not in own or "close" not in own:
        raise EngineError(f"ending on the hit needs the master's close and the cut's close and hit markers ({track_id!r}, {cut!r})")
    assets = {a["id"]: a for a in kit["assets"]}
    master, current = assets.get(whole.get("asset") or track.get("asset")), assets.get(bed["asset"])
    if master is None or current is None:
        raise EngineError(f"track {track_id!r}: a bed's asset is not in the kit")
    seconds, keep, hit = float(bed["seconds"]), float(own["close"]), float(own["hit"])
    xf = 0.04
    t0 = end_mark - (hit - keep)
    out = folder / "audio" / "beds" / f"{cut}__{track_id}__end.wav"
    out.parent.mkdir(parents=True, exist_ok=True)
    fade = min(1.5, (seconds - hit) / 2)
    graph = (f"[0:a]atrim=0:{keep + xf:.4f},asetpts=PTS-STARTPTS[a];[1:a]atrim={t0:.4f}:{t0 + seconds - keep + 1:.4f},asetpts=PTS-STARTPTS[b];"
             f"[a][b]acrossfade=d={xf}:c1=qsin:c2=qsin,atrim=0:{seconds:.4f},apad=whole_dur={seconds:.4f},"
             f"afade=t=out:st={seconds - fade:.4f}:d={fade:.4f},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[o]")
    r = subprocess.run([program("ffmpeg") or "ffmpeg", "-loglevel", "error", "-y", "-i", str((folder / current["path"]).resolve()), "-i", str((folder / master["path"]).resolve()),
                        "-filter_complex", graph, "-map", "[o]", "-c:a", "pcm_s24le", str(out)], capture_output=True, text=True)
    if r.returncode:
        raise EngineError(f"ffmpeg could not rebuild the ending: {r.stderr.strip()[-300:]}")
    added = kits.add(ref, [str(out)], current.get("licence") or "Owner's music", credit=current.get("credit"), in_place=True)
    kit, folder = kits.load(ref)
    track = next(t for t in kit["music"] if t["id"] == track_id)
    track["beds"][cut] = {**track["beds"][cut], "asset": added[0]["id"]}
    kits.save(kit, folder)
    return {"track": track_id, "cut": cut, "file": str(out), "kept_until": keep, "close_at": hit, **track["beds"][cut]}


def analyze(files: list[str]) -> None:
    paths = [str(Path(f).expanduser().resolve()) for f in files]
    missing = [p for p in paths if not Path(p).is_file()]
    if missing:
        raise EngineError("no such file: " + ", ".join(missing))
    refused = helper_refusal("Music analysis")
    if refused:
        raise EngineError(refused)
    env = helper_env()
    for script in ANALYSIS:
        r = subprocess.run([sys.executable, str(REPO / "pipeline" / "audio" / script), *paths], env=env)
        if r.returncode:
            raise EngineError(f"pipeline/audio/{script} stopped with code {r.returncode} (it needs librosa, numpy and matplotlib)")
