import json
import subprocess
from pathlib import Path

from ..android_guard import program
from . import EngineError

RATE = 22050
HOP = 512
WIN = 2048
XF = 0.04
SILENT_DB = -20.0
KICK_HZ = 150
TIGHTNESS = 60.0
LONG_LEAD = 0.4
SHORT_LEAD = 0.25
MIN_LEAD = 0.5


def load(path: Path):
    import numpy as np
    r = subprocess.run([program("ffmpeg") or "ffmpeg", "-loglevel", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True)
    if r.returncode or not r.stdout:
        raise EngineError(f"ffmpeg could not read {path}: {r.stderr.decode(errors='replace').strip()[-200:]}")
    return np.frombuffer(r.stdout, dtype="<f4").astype(np.float32)


def features(y):
    import numpy as np
    n = 1 + len(y) // HOP
    padded = np.pad(y, (WIN // 2, WIN // 2 + HOP))
    frames = np.lib.stride_tricks.sliding_window_view(padded, WIN)[::HOP][:n]
    mag = np.abs(np.fft.rfft(frames * np.hanning(WIN), axis=1))
    logmag = np.log1p(100 * mag)
    lowbin = int(KICK_HZ * WIN / RATE) + 1

    def flux(m):
        f = np.maximum(0, np.diff(m, axis=0, prepend=m[:1])).sum(axis=1)
        f = np.maximum(0, f - np.convolve(f, np.ones(16) / 16, mode="same"))
        return f / (f.std() or 1)

    low = flux(logmag[:, :lowbin])
    return 2 * low + flux(logmag), low


def period(onset) -> float:
    import numpy as np
    fps = RATE / HOP
    lags = np.arange(int(fps * 60 / 200), int(fps * 60 / 60) + 1)
    ac = np.array([np.dot(onset[:-k], onset[k:]) / (len(onset) - k) for k in lags])
    weight = np.exp(-0.5 * (np.log2(lags / (fps * 60 / 120)) / 0.9) ** 2)
    return float(lags[int(np.argmax(ac * weight))])


def beats(onset, p: float) -> list[int]:
    import numpy as np
    n = len(onset)
    score, back = onset.astype(np.float64).copy(), np.full(n, -1)
    lo, hi = max(1, int(round(p / 2))), int(round(2 * p))
    for t in range(lo, n):
        prev = np.arange(max(0, t - hi), t - lo + 1)
        if not len(prev):
            continue
        cand = score[prev] - TIGHTNESS * np.log((t - prev) / p) ** 2
        k = int(np.argmax(cand))
        if cand[k] > 0:
            score[t] += cand[k]
            back[t] = prev[k]
    tail = score[max(0, n - int(2 * p)):]
    t = n - len(tail) + int(np.argmax(tail))
    out = []
    while t >= 0:
        out.append(t)
        t = back[t]
    return out[::-1]


def refine(onset, frames: list[int]) -> list[float]:
    out = []
    for f in frames:
        if 0 < f < len(onset) - 1:
            a, b, c = onset[f - 1], onset[f], onset[f + 1]
            den = a - 2 * b + c
            out.append(f + (min(0.5, max(-0.5, 0.5 * (a - c) / den)) if den < 0 else 0.0))
        else:
            out.append(float(f))
    return out


def segments(beat_db, quiet: float) -> list[list[int]]:
    out, cur = [], []
    for k, v in enumerate(beat_db):
        if v < quiet:
            if cur:
                out.append(cur)
            cur = []
        else:
            cur.append(k)
    return out + ([cur] if cur else [])


def bar_starts(beat_frames: list[int], low, beat_db) -> tuple[list[int], list[int]]:
    import numpy as np
    quiet = float(np.median(beat_db)) + SILENT_DB
    starts, phases = [], []
    for seg in segments(beat_db, quiet):
        strength = [float(np.mean([low[max(0, beat_frames[k] - 1):beat_frames[k] + 2].max() for k in seg[j::4]])) if seg[j::4] else 0.0 for j in range(min(4, len(seg)))]
        j = int(np.argmax(strength))
        phases.append(j)
        starts += seg[j::4]
        if seg[-1] + 1 < len(beat_db):
            starts.append(seg[-1] + 1)
    return sorted(set(starts)), phases


def backfill(edges: list[float]) -> list[float]:
    import numpy as np
    bar = float(np.median(np.diff(edges[:-1]))) if len(edges) > 2 else 0.0
    if bar <= 0:
        return edges
    out = [edges[0]]
    for a, b in zip(edges, edges[1:]):
        k = int((b - a) / bar - 0.5)
        out += [b - j * bar for j in range(k, 0, -1)] + [b]
    return out


def analyse(path: Path) -> dict:
    import numpy as np
    y = load(path)
    seconds = len(y) / RATE
    onset, low = features(y)
    p = period(onset)
    bf = beats(onset, p)
    if len(bf) < 8:
        raise EngineError(f"{path.name}: too few beats found to cut on bars ({len(bf)})")
    to_s = lambda f: f * HOP / RATE
    times = [to_s(f) for f in refine(onset, bf)]
    ends = times[1:] + [seconds]
    beat_db = [float(20 * np.log10(np.sqrt((y[int(a * RATE):int(b * RATE)] ** 2).mean()) + 1e-9)) if b > a else -120.0 for a, b in zip(times, ends)]
    starts, phases = bar_starts(bf, low, beat_db)
    edges = backfill([times[k] for k in starts] + [seconds])
    db = []
    for a, b in zip(edges, edges[1:]):
        seg = y[int(a * RATE):int(b * RATE)]
        db.append(float(20 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-9)) if len(seg) else -120.0)
    db = np.array(db)
    intervals = np.diff(times)
    local = 60 / np.convolve(intervals, np.ones(8) / 8, mode="valid") if len(intervals) >= 8 else 60 / intervals
    return {"file": str(path), "seconds": round(seconds, 3), "bpm": round(float(60 / np.median(intervals)), 2),
            "bpm_range": [round(float(local.min()), 1), round(float(local.max()), 1)], "downbeat_phases": phases,
            "beats": [round(t, 4) for t in times], "bars": [round(e, 4) for e in edges[:-1]], "bar_db": [round(float(v), 1) for v in db]}


def find_drop(a: dict, at: float | None = None) -> int:
    import numpy as np
    bars, db = a["bars"], np.array(a["bar_db"])
    if at is not None:
        return int(np.argmin([abs(b - at) for b in bars]))
    lin = 10 ** (db / 20)
    med = float(np.median(lin))
    best, score = 1, -1.0
    for i in range(1, len(bars) - 1):
        before = lin[max(0, i - 2):i].mean()
        after = lin[i:i + 2].mean()
        s = after / max(before, med * 0.05)
        if after >= med and s > score:
            best, score = i, s
    return best


def silent(a: dict) -> list[int]:
    import numpy as np
    db = np.array(a["bar_db"])
    ref = float(np.median(db))
    return [i for i, v in enumerate(db) if v < ref + SILENT_DB]


def plan(a: dict, seconds: float, drop: int, drop_at: float | None, ending_bars: int, max_stretch: float) -> dict:
    edges = a["bars"] + [a["seconds"]]
    dur = lambda i: edges[i + 1] - edges[i]
    quiet = set(silent(a))
    head = [i for i in range(drop) if i == drop - 1 or i not in quiet]
    lead = sum(dur(i) for i in head)
    auto = drop_at is None
    if auto and lead > LONG_LEAD * seconds:
        drop_at = SHORT_LEAD * seconds
    if drop_at is not None:
        while len(head) > 1 and lead - dur(head[0]) >= drop_at:
            lead -= dur(head.pop(0))
    trim = max(0.0, lead - drop_at) if drop_at is not None else 0.0
    pad = max(0.0, drop_at - lead) if drop_at is not None else 0.0
    n = len(a["bars"])
    ending = list(range(max(drop, n - ending_bars), n))
    body_all = [i for i in range(drop, ending[0] if ending else n)]
    fixed = pad + lead - trim + sum(dur(i) for i in ending)
    best = None
    for m in range(len(body_all) + 1):
        total = fixed + sum(dur(i) for i in body_all[:m])
        off = abs(total / seconds - 1)
        if best is None or off < best[1]:
            best = (m, off, total)
        if total > seconds * (1 + max_stretch):
            break
    m, off, total = best
    kept = head + body_all[:m] + ending
    stretch = total / seconds if off <= max_stretch else 1.0
    for _ in range(4 if drop_at is not None and stretch != 1.0 else 0):
        total -= pad - trim
        trim, pad = max(0.0, lead - drop_at * stretch), max(0.0, drop_at * stretch - lead)
        total += pad - trim
        stretch = total / seconds
    if abs(stretch - 1) > max_stretch:
        stretch, off = 1.0, abs(stretch - 1)
    shown = lead - trim + pad - (total - seconds)
    if auto and off > max_stretch and MIN_LEAD <= shown <= LONG_LEAD * seconds:
        trim, pad = max(0.0, lead - shown), max(0.0, shown - lead)
        total, off = seconds, 0.0
    return {"seconds": seconds, "bars": kept, "trim": round(trim, 4), "pad": round(pad, 4), "total": round(total, 4), "stretch": round(stretch, 5),
            "fits": bool(off <= max_stretch), "removed_silent": sorted(quiet & set(range(drop)) - set(head)), "drop_bar": drop,
            "ending_bars": ending}


def runs(a: dict, kept: list[int], trim: float) -> list[tuple[float, float]]:
    edges = a["bars"] + [a["seconds"]]
    out = []
    for i in kept:
        s, e = edges[i], edges[i + 1]
        if out and abs(out[-1][1] - s) < 1e-6:
            out[-1] = (out[-1][0], e)
        else:
            out.append((s, e))
    if out and trim:
        out[0] = (out[0][0] + trim, out[0][1])
    return out


def markers(a: dict, p: dict, seg: list[tuple[float, float]]) -> dict:
    edges = a["bars"] + [a["seconds"]]
    t, pos = p["pad"], {}
    for s, e in seg:
        for i, b in enumerate(edges[:-1]):
            if s - 1e-6 <= b < e and i in p["bars"]:
                pos[i] = t + (b - s)
        t += e - s
    k = p["stretch"]
    out_bars = [round(pos[i] / k, 3) for i in sorted(pos) if pos[i] / k < p["seconds"]]
    hit_bar = p["ending_bars"][0] if p["ending_bars"] else None
    marks = {"drop1": round(pos[p["drop_bar"]] / k, 3)} if p["drop_bar"] in pos else {}
    if hit_bar is not None and hit_bar in pos:
        marks["hit"] = round(pos[hit_bar] / k, 3)
    marks = {name: t for name, t in marks.items() if t < p["seconds"]}
    return {"markers": marks, "bars": out_bars, "joins": [round(x / k, 3) for x in _joins(p["pad"], seg)]}


def _joins(pad: float, seg: list[tuple[float, float]]) -> list[float]:
    t, out = pad, []
    for s, e in seg[:-1]:
        t += e - s
        out.append(t)
    return out


def render(src: Path, seg: list[tuple[float, float]], p: dict, seconds: float, out: Path) -> None:
    parts = [f"[0:a]atrim={s:.4f}:{e + (XF if k < len(seg) - 1 else 0):.4f},asetpts=PTS-STARTPTS[s{k}]" for k, (s, e) in enumerate(seg)]
    chain, last = [], "s0"
    for k in range(1, len(seg)):
        chain.append(f"[{last}][s{k}]acrossfade=d={XF}:c1=qsin:c2=qsin[j{k}]")
        last = f"j{k}"
    tail = []
    if p["pad"]:
        tail.append(f"adelay=delays={int(round(p['pad'] * 1000))}:all=1")
    if p["stretch"] != 1.0:
        tail.append(f"atempo={p['stretch']:.5f}")
    fade = min(1.5, seconds / 4)
    tail += [f"atrim=0:{seconds:.4f}", f"apad=whole_dur={seconds:.4f}", "afade=t=in:d=0.05", f"afade=t=out:st={seconds - fade:.4f}:d={fade:.4f}",
             "loudnorm=I=-14:TP=-1.5:LRA=11", "aresample=48000"]
    graph = ";".join(parts + chain + [f"[{last}]" + ",".join(tail) + "[o]"])
    r = subprocess.run([program("ffmpeg") or "ffmpeg", "-loglevel", "error", "-y", "-i", str(src), "-filter_complex", graph, "-map", "[o]", "-c:a", "pcm_s24le", str(out)],
                       capture_output=True, text=True)
    if r.returncode:
        raise EngineError(f"ffmpeg could not fit the bed: {r.stderr.strip()[-300:]}")


def fit(src: str, seconds: float, out: str | None = None, drop_at: float | None = None, drop: float | None = None,
        ending_bars: int = 2, max_stretch: float = 0.03, dry_run: bool = False) -> dict:
    path = Path(src).expanduser().resolve()
    if not path.is_file():
        raise EngineError(f"no such file: {path}")
    if seconds <= 0:
        raise EngineError("--seconds must be more than 0")
    a = analyse(path)
    d = find_drop(a, drop)
    p = plan(a, seconds, d, drop_at, ending_bars, max_stretch)
    seg = runs(a, p["bars"], p["trim"])
    rep = {"source": {k: a[k] for k in ("file", "seconds", "bpm", "bpm_range", "downbeat_phases")}, "seconds": seconds,
           "drop_source_s": a["bars"][d], "removed_silent_bars": [a["bars"][i] for i in p["removed_silent"]],
           "pieces": [[round(s, 3), round(e, 3)] for s, e in seg], "head_pad_s": p["pad"], "head_trim_s": p["trim"],
           "stretch_pct": round((p["stretch"] - 1) * 100, 2), "fits_without_cutting_music": p["fits"], **markers(a, p, seg)}
    rep["music_s"] = round(p["total"] / p["stretch"], 3)
    if p["total"] < seconds * (1 - max_stretch):
        rep["note"] = (f"the track has only {p['total']:.1f} s of music for this plan, so the bed is silent after that; "
                       "put the drop later (--drop-at), choose a shorter length, or use a longer track")
    elif not p["fits"]:
        rep["note"] = (f"no whole-bar edit lands within {max_stretch * 100:g} percent of {seconds:g} s with the drop where asked; "
                       "the bed is cut or padded at the end with a fade, so check drop1 and hit against the plan")
    if dry_run:
        return rep
    target = Path(out).expanduser().resolve() if out else path.with_name(f"{path.stem}__{seconds:g}s.wav")
    target.parent.mkdir(parents=True, exist_ok=True)
    render(path, seg, p, seconds, target)
    rep["file"] = str(target)
    target.with_suffix(".json").write_text(json.dumps(rep, indent=1) + "\n", encoding="utf-8")
    return rep
