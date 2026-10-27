"""Fit an exact fixed-tempo beat grid to each track from its kick/low-end onsets, then find the bar phase.
Prints tempo, grid offset, and where the big structural moments fall in bars."""
import json, sys, os
import numpy as np, librosa
import fpconfig

for path in sys.argv[1:]:
    name = os.path.splitext(os.path.basename(path))[0]
    y, sr = librosa.load(path, sr=22050, mono=True)
    hop = 128
    # low-band onset envelope (kick) and full-band
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=hop))
    f = librosa.fft_frequencies(sr=sr, n_fft=2048)
    lowS = S[(f > 30) & (f < 160)]
    low_on = np.maximum(0, np.diff(np.log1p(lowS.sum(0)), prepend=0))
    full_on = librosa.onset.onset_strength(S=librosa.amplitude_to_db(S), sr=sr, hop_length=hop)
    env = low_on / (low_on.max() + 1e-9) + 0.5 * full_on / (full_on.max() + 1e-9)
    fps = sr / hop
    dur = len(y) / sr
    est = json.load(open(f"{fpconfig.AUDIO}/{name}.json"))["bpm"]
    best = None
    for bpm in np.arange(est - 0.6, est + 0.6, 0.005):
        T = 60 / bpm
        n = int(dur / T)
        for ph in np.arange(0, T, 0.004):
            idx = ((ph + np.arange(n) * T) * fps).astype(int)
            idx = idx[idx < len(env)]
            sc = env[idx].mean()
            if best is None or sc > best[0]:
                best = (sc, bpm, ph)
    sc, bpm, ph = best
    T = 60 / bpm
    beats = ph + np.arange(int((dur - ph) / T) + 1) * T
    # bar phase: kick energy on beat 1 vs others, and drops landing on beat 1
    idx = lambda t: min(len(low_on) - 1, int(t * fps))
    kick = [np.mean([low_on[idx(b)] for b in beats[k::4]]) for k in range(4)]
    # loudness jumps: RMS rise over 1 bar windows
    rms = librosa.feature.rms(y=y, hop_length=hop)[0]
    rdb = librosa.amplitude_to_db(rms + 1e-6)
    def lvl(t0, t1): return float(np.mean(rdb[idx(t0):idx(t1)])) if t1 > t0 else -99
    jumps = []
    for i, b in enumerate(beats[4:-4], start=4):
        jumps.append((lvl(b, b + 2 * T) - lvl(b - 2 * T, b), i))
    jumps.sort(reverse=True)
    top = sorted(i for _, i in jumps[:12])
    phase_votes = [sum(1 for i in top if i % 4 == k) for k in range(4)]
    bar_phase = int(np.argmax(np.array(phase_votes) * 10 + np.array(kick) / max(kick)))
    bar1 = beats[bar_phase]
    out = {"name": name, "bpm": round(float(bpm), 3), "beat": float(T), "bar": float(4 * T), "grid_offset": round(float(ph), 4),
           "bar_phase": bar_phase, "first_bar": round(float(bar1), 4), "duration": round(dur, 3), "fit_score": round(float(sc), 4)}
    def bar_of(t): return (t - bar1) / (4 * T)
    out["top_jumps_bar"] = [round(bar_of(beats[i]), 2) for i in top]
    json.dump(out, open(f"{fpconfig.AUDIO}/{name}.grid.json", "w"), indent=1)
    print(name, out)
