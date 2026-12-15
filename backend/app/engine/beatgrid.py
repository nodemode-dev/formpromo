import subprocess
from pathlib import Path

from ..android_guard import program
from . import EngineError

TOLERANCE_FRAMES = 1.0
KICK_SECONDS = 20.0
KICK_BAND_HZ = 140
KICK_RATE = 22050


def bed_file(doc: dict, kit_folder: Path | None) -> Path | None:
    for a in doc.get("assets", []):
        if a["id"] == doc.get("bed"):
            path = Path(a["path"])
            return path if path.is_absolute() else (Path(kit_folder) / path if kit_folder else None)
    return None


def beat_frames(doc: dict) -> float | None:
    bpm = doc.get("bpm")
    return doc["fps"] * 60.0 / bpm if bpm else None


def anchor(doc: dict) -> tuple[float, str]:
    p = beat_frames(doc)
    marks = doc.get("markers") or {}
    if not p or not marks:
        return 0.0, "the start of the bed"
    best_name, best_hits = None, -1
    for name, frame in sorted(marks.items(), key=lambda kv: (kv[0] != "drop1", kv[1])):
        phase = frame % p
        hits = sum(1 for other in marks.values() if min((other - phase) % p, (phase - other) % p) <= 0.5)
        if hits > best_hits:
            best_name, best_hits = name, hits
    return float(marks[best_name] % p), f"marker {best_name} and the {best_hits} markers that agree with it"


def _fold(frame: float, origin: float, p: float) -> tuple[int, float]:
    k = round((frame - origin) / p)
    return k, frame - (origin + k * p)


def _nearest(frame: int, items: dict[str, int]) -> tuple[str | None, int | None]:
    if not items:
        return None, None
    name = min(items, key=lambda n: abs(items[n] - frame))
    return name, items[name] - frame


def kick_offsets(bed: Path, doc: dict, origin: float) -> dict | None:
    import numpy as np
    p = beat_frames(doc)
    r = subprocess.run([program("ffmpeg") or "ffmpeg", "-loglevel", "error", "-t", str(KICK_SECONDS), "-i", str(bed), "-ac", "1", "-ar", str(KICK_RATE),
                        "-af", f"lowpass=f={KICK_BAND_HZ}", "-f", "f32le", "-"], capture_output=True)
    if r.returncode or not r.stdout or not p:
        return None
    y = np.abs(np.frombuffer(r.stdout, dtype="<f4"))
    hop = int(KICK_RATE * 0.005)
    env = y[:len(y) // hop * hop].reshape(-1, hop).max(axis=1)
    env = np.convolve(env, np.ones(3) / 3, mode="same")
    flux = np.maximum(0, np.diff(env, prepend=env[0]))
    if flux.max() <= 0:
        return None
    floor = 0.35 * flux.max()
    gap = max(2, int(0.2 * p / doc["fps"] / 0.005))
    peaks, last = [], -gap
    for i in range(1, len(flux) - 1):
        if flux[i] >= floor and flux[i] >= flux[i - 1] and flux[i] > flux[i + 1] and i - last >= gap:
            peaks.append(i)
            last = i
    if len(peaks) < 4:
        return None
    ms_beat = p / doc["fps"] * 1000.0
    offs = []
    for i in peaks:
        frame = i * 0.005 * doc["fps"]
        offs.append(_fold(frame, origin, p)[1] / doc["fps"] * 1000.0)
    offs = np.array(offs)
    med = float(np.median(offs))
    spread = float(np.median(np.abs(offs - med)))
    verdict = "on the grid"
    if abs(med) > 0.35 * ms_beat:
        verdict = "about half a beat off the grid"
    elif abs(med) > 1000.0 / doc["fps"]:
        verdict = "off the grid by more than a frame"
    return {"kicks": len(peaks), "median_ms": round(med, 1), "spread_ms": round(spread, 1), "beat_ms": round(ms_beat, 1), "verdict": verdict,
            "suggest_shift_ms": round(-med, 1) if verdict != "on the grid" else 0.0}


def report(doc: dict, bed: Path | None = None, seams: dict[int, str] | None = None, tolerance: float = TOLERANCE_FRAMES) -> dict:
    p = beat_frames(doc)
    if not p:
        raise EngineError("this document has no tempo (no bed with a bpm), so there is no beat grid to measure against")
    fps = doc["fps"]
    origin, how = anchor(doc)
    marks = {k: int(v) for k, v in (doc.get("markers") or {}).items()}
    ms = lambda frames: round(frames / fps * 1000.0, 1)
    cuts = []
    for shot in doc["shots"][1:]:
        f = shot["start"]
        k, off = _fold(f, origin, p)
        name, mdelta = _nearest(f, marks)
        pinned = name is not None and abs(mdelta) <= 0.5
        row = {"shot": shot["id"], "frame": f, "seconds": round(f / fps, 3), "beat": k, "beat_offset_frames": round(off, 2), "beat_offset_ms": ms(off),
               "marker": name, "marker_offset_ms": ms(mdelta) if mdelta is not None else None, "pinned": pinned,
               "kind": (seams or {}).get(f), "flag": abs(off) > tolerance}
        if pinned and row["flag"]:
            row["note"] = f"pinned to marker {name}, which itself sits {ms(_fold(marks[name], origin, p)[1])} ms from the grid"
        cuts.append(row)
    cut_frames = {s["id"]: s["start"] for s in doc["shots"][1:]}
    mrows = []
    for name, f in sorted(marks.items(), key=lambda kv: kv[1]):
        k, off = _fold(f, origin, p)
        cut, cdelta = _nearest(f, cut_frames)
        mrows.append({"marker": name, "frame": f, "seconds": round(f / fps, 3), "beat_offset_ms": ms(off), "off_grid": abs(off) > tolerance,
                      "nearest_cut": cut, "cut_offset_ms": ms(cdelta) if cdelta is not None else None})
    out = {"bpm": doc["bpm"], "fps": fps, "beat_frames": round(p, 4), "anchor_frame": round(origin, 3), "anchor_from": how, "tolerance_frames": tolerance,
           "cuts": cuts, "markers": mrows, "off": [c["shot"] for c in cuts if c["flag"]], "kick": None}
    if bed is not None and Path(bed).is_file():
        out["kick"] = kick_offsets(Path(bed), doc, origin)
    return out


def text(rep: dict) -> str:
    lines = [f"{rep['bpm']:g} bpm, a beat is {rep['beat_frames']:g} frames at {rep['fps']} fps; grid anchored on {rep['anchor_from']} (frame {rep['anchor_frame']:g})"]
    for c in rep["cuts"]:
        mk = f"  marker {c['marker']} {c['marker_offset_ms']:+g} ms" if c["marker"] and abs(c["marker_offset_ms"]) < 500 else ""
        lines.append(f"{'OFF ' if c['flag'] else 'ok  '}{c['shot']:<18s} frame {c['frame']:>5d} {c['seconds']:>8.3f} s  beat {c['beat']:>3d} {c['beat_offset_ms']:+7.1f} ms{mk}"
                     + (f"  [{c['kind']}]" if c.get("kind") else "") + (f"  ({c['note']})" if c.get("note") else ""))
    for m in rep["markers"]:
        lines.append(f"marker {m['marker']:<8s} frame {m['frame']:>5d} {m['seconds']:>8.3f} s  grid {m['beat_offset_ms']:+7.1f} ms"
                     + (f"  nearest cut {m['nearest_cut']} {m['cut_offset_ms']:+g} ms" if m["nearest_cut"] else "") + ("  OFF GRID" if m["off_grid"] else ""))
    k = rep.get("kick")
    if k:
        lines.append(f"kicks: {k['kicks']} found in the bed's first {KICK_SECONDS:g} s, median {k['median_ms']:+g} ms from the grid (spread {k['spread_ms']:g} ms): {k['verdict']}"
                     + (f"; shifting the grid by {k['suggest_shift_ms']:+g} ms would meet them" if k["suggest_shift_ms"] else ""))
    lines.append(f"{len(rep['off'])} of {len(rep['cuts'])} cuts are more than {rep['tolerance_frames']:g} frame off the grid" + (": " + ", ".join(rep["off"]) if rep["off"] else ""))
    return "\n".join(lines)
