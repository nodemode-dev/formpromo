"""Beat grid, sections and energy for each soundtrack. Writes <name>.json and a plot per track."""
import json, sys, os
import numpy as np, librosa
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
import fpconfig

OUT = fpconfig.AUDIO
for path in sys.argv[1:]:
    name = os.path.splitext(os.path.basename(path))[0]
    y, sr = librosa.load(path, sr=22050, mono=True)
    dur = len(y) / sr
    hop = 512
    onset = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
    tempo, beats = librosa.beat.beat_track(onset_envelope=onset, sr=sr, hop_length=hop, units="time", tightness=120)
    tempo = float(np.atleast_1d(tempo)[0])
    beats = np.asarray(beats)
    # refine tempo from median beat interval
    ibi = np.median(np.diff(beats)) if len(beats) > 4 else 60 / tempo
    bpm = 60 / ibi
    # downbeat phase: which of 4 beat offsets carries the most low-end onset energy
    S = np.abs(librosa.stft(y, hop_length=hop))
    freqs = librosa.fft_frequencies(sr=sr)
    low = librosa.amplitude_to_db(S[freqs < 150].mean(axis=0) + 1e-6)
    times = librosa.frames_to_time(np.arange(S.shape[1]), sr=sr, hop_length=hop)
    def at(t): return low[min(len(low) - 1, int(t * sr / hop))]
    phase_score = [np.mean([at(t) for t in beats[k::4]]) for k in range(4)]
    phase = int(np.argmax(phase_score))
    downbeats = beats[phase::4]
    # loudness per 0.5 s (RMS dB)
    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=hop)[0]
    rdb = librosa.amplitude_to_db(rms + 1e-6, ref=np.max(rms))
    half = []
    for i in range(int(dur * 2)):
        a, b = int(i * 0.5 * sr / hop), int((i + 1) * 0.5 * sr / hop)
        half.append(round(float(np.mean(rdb[a:b])), 1))
    # section boundaries: agglomerative segmentation on chroma + mfcc, beat-synchronous
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop)
    mfcc = librosa.feature.mfcc(y=y, sr=sr, hop_length=hop, n_mfcc=13)
    feat = np.vstack([librosa.util.normalize(chroma, axis=1), librosa.util.normalize(mfcc, axis=1)])
    bframes = librosa.time_to_frames(beats, sr=sr, hop_length=hop)
    sync = librosa.util.sync(feat, bframes)
    k = max(6, min(12, int(dur // 14)))
    bounds = librosa.segment.agglomerative(sync, k)
    bt = np.concatenate([[0.0], beats])
    sec = sorted(set(round(float(bt[min(b, len(bt) - 1)]), 2) for b in bounds))
    # quiet dips (breakdowns): 2 s windows 6 dB under the track median
    med = np.median(half)
    dips = [i / 2 for i, v in enumerate(half) if v < med - 6]
    # strongest onsets (hits)
    pk = librosa.util.peak_pick(onset, pre_max=20, post_max=20, pre_avg=50, post_avg=50, delta=np.percentile(onset, 97) * 0.4, wait=40)
    hits = sorted(((float(onset[p]), round(float(times[p]), 2)) for p in pk), reverse=True)[:16]
    info = {"name": name, "duration": round(dur, 3), "bpm": round(bpm, 2), "librosa_tempo": round(tempo, 2),
            "first_beat": round(float(beats[0]), 3), "downbeat_phase": phase, "first_downbeat": round(float(downbeats[0]), 3),
            "bar_seconds": round(4 * ibi, 4), "n_beats": int(len(beats)), "sections": sec, "dips": dips,
            "hits": sorted(h[1] for h in hits), "loud_half_s": half, "median_db": float(med),
            "beats": [round(float(b), 3) for b in beats]}
    json.dump(info, open(f"{OUT}/{name}.json", "w"))
    # plot
    fig, ax = plt.subplots(figsize=(18, 3.2), dpi=110)
    ax.plot(np.arange(len(half)) / 2, half, color="#f97316", lw=1.2)
    for s in sec: ax.axvline(s, color="#888", lw=0.8, ls="--")
    for d in downbeats[::4]: ax.axvline(d, color="#3a3a44", lw=0.5)
    for h in info["hits"]: ax.plot([h], [max(half) + 1], "v", color="#ff4f7a", ms=5)
    ax.set_xlim(0, dur); ax.set_title(f"{name}  ·  {bpm:.1f} BPM  ·  {dur:.1f} s  ·  dashed = section boundaries, thin = every 4 bars, pink = biggest hits", fontsize=10)
    ax.set_xticks(np.arange(0, dur, 5)); ax.tick_params(labelsize=7); ax.set_facecolor("#111"); fig.patch.set_facecolor("#fff")
    fig.tight_layout(); fig.savefig(f"{OUT}/{name}.png"); plt.close(fig)
    print(f"{name}: {dur:.1f}s  bpm {bpm:.2f} (librosa {tempo:.1f})  first beat {beats[0]:.2f}  downbeat phase {phase} first downbeat {downbeats[0]:.2f}")
    print("  sections:", sec)
    print("  dips:", dips[:40])
    print("  hits:", info["hits"])
