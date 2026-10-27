"""Build the 12 music beds (3 cuts x 4 tracks) from bar-aligned segments of each track.

Every segment boundary sits on a downbeat. Splices use a short equal-power crossfade. Each bed is
exactly the cut's length (2:19 = 139 s, 67 s, 26 s at 30 fps), loudness-normalised to -14 LUFS,
and comes with a JSON of film-time markers (drop, break, launch, close...) that the picture edit
is conformed to.
"""
import json, os
import numpy as np, soundfile as sf, pyloudnorm as pyln, librosa
import fpconfig

SRC = f"{fpconfig.SRC}/music/soundtracks_"
OUT = f"{fpconfig.AUDIO}/beds"
os.makedirs(OUT, exist_ok=True)
SR = 48000
XF = 0.040          # crossfade at each splice, seconds
FPS = 30

# Bar grids and structural moments, in track seconds (from analyze.py, grid.py, phase.py, bars.py)
TRACKS = {
    "graphite-run": dict(bpm=120.0, bar=2.0, db=lambda k: 1.975 + 2.0 * k, m=dict(
        drop1=15.975, lift=79.975, brk=93.975, launch=95.975, outro=127.975, hit=135.975, end=140.086)),
    "open-horizon": dict(bpm=120.0, bar=2.0, db=lambda k: 1.58 + 2.0 * k, m=dict(
        drop1=17.58, brk1=63.58, drop2=65.58, soft=95.58, brk=111.58, launch=113.58, loud_end=143.58, end=149.351)),
    "precision-velocity": dict(bpm=124.0, bar=60 / 124 * 4, db=lambda k: 1.548 + 60 / 124 * 4 * k, m=dict(
        drop1=17.032, b=48.0, brk=61.548, launch=63.484, d=113.806, outro=125.42, hit=140.90, end=144.869)),
    "the-snap-point": dict(bpm=124.0, bar=60 / 124 * 4, db=lambda k: 23.30 + 60 / 124 * 4 * k, m=dict(
        swell=7.85, drop1=23.30, brk1=54.27, drop2=56.20, brk=102.62, launch=104.10, outro=135.07, end=146.402)),
}

def B(name, k_from_marker, marker):
    """A downbeat k bars from a marker (marker itself is a downbeat)."""
    t = TRACKS[name]
    return TRACKS[name]["m"][marker] + k_from_marker * t["bar"]

# Segment plans: list of (track_start, track_end). The last segment is trimmed to the exact length.
def plans(name):
    t = TRACKS[name]; m = t["m"]; bar = t["bar"]
    P = {}
    # ---- master, 139 s
    if name == "graphite-run":
        P["master"] = [(0.0, m["end"])]
    elif name == "open-horizon":
        P["master"] = [(B(name, -4, "drop1"), m["end"])]
    elif name == "precision-velocity":
        a_half = B(name, 8, "drop1")                       # second half of groove A, looped once
        P["master"] = [(B(name, -7, "drop1"), m["b"]), (a_half, m["b"]),
                       (m["b"], B(name, 16, "launch")), (B(name, 24, "launch"), m["end"])]
    elif name == "the-snap-point":
        P["master"] = [(m["end"] - 139.0, m["end"])]
    # ---- 67 s: intro tail + drop1 groove, pre-break into the biggest drop, the ending
    if name == "graphite-run":
        P["c67"] = [(B(name, -2, "drop1"), B(name, 14, "drop1")), (B(name, -3, "brk"), B(name, 8, "launch")), (m["outro"], m["end"])]
    elif name == "open-horizon":
        P["c67"] = [(B(name, -2, "drop1"), B(name, 14, "drop1")), (B(name, -3, "brk"), B(name, 7, "launch")), (B(name, -4, "loud_end"), m["end"])]
    elif name == "precision-velocity":
        P["c67"] = [(B(name, -2, "drop1"), B(name, 13, "drop1")), (B(name, -3, "brk"), B(name, 10, "launch")), (m["hit"] - 4 * bar, m["end"])]
    elif name == "the-snap-point":
        P["c67"] = [(B(name, -2, "drop1"), B(name, 14, "drop1")), (B(name, -3, "brk"), B(name, 9, "launch")), (m["outro"], m["end"])]
    # ---- 26 s: one bar into drop1, the break into the biggest drop, the last bars
    if name == "graphite-run":
        P["c26"] = [(B(name, -1, "drop1"), B(name, 4, "drop1")), (m["brk"], B(name, 4, "launch")), (m["hit"] - 2 * bar, m["end"])]
    elif name == "open-horizon":
        P["c26"] = [(B(name, -1, "drop1"), B(name, 4, "drop1")), (m["brk"], B(name, 4, "launch")), (B(name, -1, "loud_end"), m["end"])]
    elif name == "precision-velocity":
        P["c26"] = [(B(name, -1, "drop1"), B(name, 4, "drop1")), (m["brk"], B(name, 4, "launch")), (m["hit"] - 2 * bar, m["end"])]
    elif name == "the-snap-point":
        P["c26"] = [(B(name, -1, "drop1"), B(name, 4, "drop1")), (m["brk"], B(name, 4, "launch")), (m["launch"] + 18 * bar, m["end"])]
    return P

LEN = {"master": 139.0, "c67": 67.0, "c26": 26.0}

def film_markers(name, segs):
    """Where each structural moment of the track lands in film time, for these segments."""
    out, t0 = {}, 0.0
    for a, b in segs:
        for k, v in TRACKS[name]["m"].items():
            if a - 1e-3 <= v < b - 1e-3 and k not in out:
                out[k] = round(t0 + (v - a), 3)
        t0 += b - a
    return out

def build(name, cut, segs):
    y, sr = librosa.load(f"{SRC}/{name}.wav", sr=SR, mono=False)
    if y.ndim == 1: y = np.vstack([y, y])
    total = LEN[cut]; n_total = int(round(total * SR))
    xf = int(XF * SR)
    out = np.zeros((2, n_total + xf), dtype=np.float32)
    pos = 0; splices = []
    for i, (a, b) in enumerate(segs):
        sa, sb = int(round(a * SR)), int(round(b * SR))
        piece = y[:, max(0, sa - (xf if i else 0)):sb + xf].copy()
        L = piece.shape[1]
        if i:  # equal-power fade-in over the crossfade, overlapping the previous tail
            ramp = np.sin(np.linspace(0, np.pi / 2, xf)) ** 1
            piece[:, :xf] *= ramp
            start = pos - xf
            splices.append(round(pos / SR, 3))
        else:
            start = pos
        if i < len(segs) - 1:
            ramp = np.cos(np.linspace(0, np.pi / 2, xf))
            piece[:, -xf:] *= ramp
        end = min(out.shape[1], start + L)
        out[:, start:end] += piece[:, :end - start]
        pos = start + (sb - sa) + (xf if i else 0)
        if pos >= n_total: break
    out = out[:, :n_total]
    # fades: 0.25 s in when the bed starts mid-phrase, 1.5 s out unless the track already ends there
    fi = int(0.25 * SR); out[:, :fi] *= np.linspace(0, 1, fi)
    fo = int(1.5 * SR); out[:, -fo:] *= np.linspace(1, 0, fo) ** 2
    meter = pyln.Meter(SR)
    lufs = meter.integrated_loudness(out.T)
    gain = 10 ** ((-14.0 - lufs) / 20)
    path = f"{OUT}/{cut}__{name}.wav"
    tmp = path.replace(".wav", ".float.wav")
    sf.write(tmp, (out * gain).T, SR, subtype="FLOAT")
    import subprocess
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-af", "alimiter=limit=0.891:attack=3:release=60:level=disabled",
                    "-c:a", "pcm_s24le", path], check=True)
    os.remove(tmp)
    fin, _ = sf.read(path)
    final_lufs = meter.integrated_loudness(fin)
    used = sum(b - a for a, b in segs)
    mk = film_markers(name, segs)
    info = dict(cut=cut, track=name, seconds=total, frames=int(round(total * FPS)), bpm=TRACKS[name]["bpm"],
                bar_seconds=round(TRACKS[name]["bar"], 5), segments=[[round(a, 3), round(b, 3)] for a, b in segs],
                splices_at=splices, markers=mk, source_lufs=round(lufs, 1), final_lufs=round(final_lufs, 1), peak_dbfs=round(float(20*np.log10(np.abs(fin).max())), 2), material_seconds=round(used, 3))
    json.dump(info, open(path.replace(".wav", ".json"), "w"), indent=1)
    print(f"{cut:6s} {name:18s} material {used:7.2f}s -> {total}s  LUFS {final_lufs:.1f}  splices {splices}  markers {mk}")

for name in TRACKS:
    for cut, segs in plans(name).items():
        build(name, cut, segs)
