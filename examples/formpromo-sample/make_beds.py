import json
import os
import sys
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent

RATE = 44100
BPM = 120.0
BEAT = 60.0 / BPM
ROOTS_HZ = [55.0, 43.65, 65.41, 49.0]
CHORDS = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (261.63, 329.63, 392.0), (196.0, 246.94, 293.66)]


def env(n: int, attack: float, decay: float) -> np.ndarray:
    t = np.arange(n) / RATE
    return np.minimum(t / max(attack, 1e-4), 1.0) * np.exp(-t / decay)


def kick(vol: float = 1.0) -> np.ndarray:
    n = int(0.28 * RATE)
    t = np.arange(n) / RATE
    freq = 45.0 + 95.0 * np.exp(-t / 0.035)
    phase = 2 * np.pi * np.cumsum(freq) / RATE
    return vol * np.sin(phase) * np.exp(-t / 0.11)


def clap(rng: np.random.Generator, vol: float = 0.5) -> np.ndarray:
    n = int(0.2 * RATE)
    noise = rng.standard_normal(n)
    band = noise - np.convolve(noise, np.ones(24) / 24, mode="same")
    return vol * band * env(n, 0.002, 0.045)


def hat(rng: np.random.Generator, vol: float = 0.18, length: float = 0.06) -> np.ndarray:
    n = int(length * RATE)
    noise = np.diff(rng.standard_normal(n + 1))
    return vol * noise * env(n, 0.0005, length / 3)


def pluck(freq: float, length: float, vol: float) -> np.ndarray:
    n = int(length * RATE)
    t = np.arange(n) / RATE
    return vol * (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(4 * np.pi * freq * t)) * env(n, 0.003, length / 3)


def pad(freqs: tuple, length: float, vol: float) -> np.ndarray:
    n = int(length * RATE)
    t = np.arange(n) / RATE
    out = np.zeros(n)
    for f in freqs:
        for det in (-0.4, 0.4):
            out += np.sin(2 * np.pi * (f + det) * t)
    fade = np.minimum(t / 0.6, 1.0) * np.minimum((length - t) / 0.6, 1.0)
    return vol * out / (2 * len(freqs)) * fade


def bass(freq: float, length: float, vol: float) -> np.ndarray:
    n = int(length * RATE)
    t = np.arange(n) / RATE
    saw = 2 * ((freq * t) % 1.0) - 1.0
    soft = np.tanh(2.2 * (0.6 * np.sin(2 * np.pi * freq * t) + 0.4 * saw))
    return vol * soft * env(n, 0.004, length * 0.7)


def riser(rng: np.random.Generator, length: float, vol: float) -> np.ndarray:
    n = int(length * RATE)
    t = np.arange(n) / RATE
    noise = np.diff(rng.standard_normal(n + 1))
    return vol * noise * (t / length) ** 2.2


def put(mix: np.ndarray, at: float, sound: np.ndarray) -> None:
    i = int(round(at * RATE))
    if i >= len(mix):
        return
    j = min(len(mix), i + len(sound))
    mix[i:j] += sound[: j - i]


def synth(seconds: float, marks: dict) -> np.ndarray:
    rng = np.random.default_rng(7)
    mix = np.zeros(int(seconds * RATE))
    bar = BEAT * 4
    drop = marks["drop1"]
    turn = marks["turn"]
    brk = marks.get("brk", marks["launch"] - bar)
    launch = marks["launch"]
    close = marks["close"]
    hit = marks["hit"]
    bars = int(seconds // bar) + 1
    for b in range(bars):
        t0 = b * bar
        k = b % 4
        loud = launch <= t0 < close
        groove = drop <= t0 < brk or launch <= t0 < close or close <= t0 < hit
        open_ = t0 < drop
        broken = brk <= t0 < launch
        if t0 >= seconds:
            break
        put(mix, t0, pad(CHORDS[k], bar + 0.2, 0.30 if (open_ or broken) else 0.17))
        if groove:
            for beat in range(4):
                at = t0 + beat * BEAT
                if close <= t0 < hit and beat % 2:
                    continue
                put(mix, at, kick(0.95 if loud else 0.8))
                if beat in (1, 3) and not (close <= t0 < hit):
                    put(mix, at, clap(rng, 0.55 if loud else 0.4))
                put(mix, at + BEAT / 2, hat(rng, 0.2 if loud else 0.14))
                if loud:
                    put(mix, at + BEAT / 4, hat(rng, 0.08, 0.03))
                    put(mix, at + 3 * BEAT / 4, hat(rng, 0.08, 0.03))
            put(mix, t0, bass(ROOTS_HZ[k], bar * 0.92, 0.5 if loud else 0.38))
            if t0 >= turn:
                for step in range(8):
                    f = CHORDS[k][step % 3] * (2 if step % 2 else 1)
                    put(mix, t0 + step * BEAT / 2, pluck(f, 0.3, 0.12 if loud else 0.08))
        elif open_ and t0 >= max(0.0, drop - 4 * bar):
            put(mix, t0 + 2 * BEAT, hat(rng, 0.1))
            put(mix, t0 + 3 * BEAT, hat(rng, 0.1))
        if broken:
            put(mix, t0, bass(ROOTS_HZ[k] * 2, bar * 0.9, 0.18))
            if t0 >= brk:
                put(mix, max(0.0, launch - bar), riser(rng, bar, 0.22))
    put(mix, hit, kick(1.2))
    put(mix, hit, bass(ROOTS_HZ[0], 2.6, 0.55))
    put(mix, hit, pad(CHORDS[0], 2.9, 0.4))
    put(mix, close, clap(rng, 0.7))
    t = np.arange(len(mix)) / RATE
    mix *= np.minimum(t / 0.05, 1.0) * np.minimum((seconds - t) / 1.2, 1.0)
    peak = np.max(np.abs(mix)) or 1.0
    return mix / peak * 0.8


def write_wav(path: Path, data: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(data, -1, 1) * 32767).astype("<i2")
    tmp = path.with_name(path.name + ".part")
    with wave.open(str(tmp), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm.tobytes())
    os.replace(tmp, path)


def beds(kit: dict, roots: dict) -> list[tuple[str, dict, Path, dict]]:
    assets = {a["id"]: a for a in kit["assets"]}
    found = []
    for track in kit.get("music", []):
        for cut, bed in track.get("beds", {}).items():
            asset = assets.get(bed.get("asset"))
            if asset is None:
                continue
            prefix, _, rest = asset["path"].partition("/")
            if not (prefix.startswith("{") and prefix.endswith("}")) or prefix[1:-1] not in roots:
                continue
            found.append((cut, bed, Path(roots[prefix[1:-1]]) / rest, asset))
    return found


def make(kit: dict, roots: dict, only_missing: bool = False) -> list[tuple[str, Path]]:
    made = []
    for cut, bed, target, _ in beds(kit, roots):
        if only_missing and target.is_file():
            continue
        write_wav(target, synth(bed["seconds"], bed["markers"]))
        made.append((cut, target))
    return made


def main() -> None:
    sys.path.insert(0, os.path.join(os.environ["FORMPROMO_REPO"], "pipeline") if os.environ.get("FORMPROMO_REPO") else str(HERE.parents[1] / "pipeline"))
    from config import ROOTS
    kit = json.loads((HERE / "kit.json").read_text(encoding="utf-8"))
    made = make(kit, ROOTS)
    for cut, target in made:
        print(f"{cut}: {target} ({target.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
