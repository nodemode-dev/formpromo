"""Synthesised sound design for a FormPromo film: one stereo WAV of whooshes, clicks, type ticks and hits at the page's cue times.

usage: sfx.py CUES.json SECONDS OUT.wav
"""
import json
import sys
import wave

import numpy as np

SR = 48000
RNG = np.random.default_rng(7)


def _env(n, attack, decay):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / decay)


def _band(x, lo, hi):
    f = np.fft.rfft(x)
    fr = np.fft.rfftfreq(len(x), 1 / SR)
    f[(fr < lo) | (fr > hi)] = 0
    return np.fft.irfft(f, len(x))


def whoosh(d=.42, gain=.5):
    n = int(SR * d)
    x = RNG.standard_normal(n)
    out = np.zeros(n)
    steps = 12
    for k in range(steps):
        a, b = k * n // steps, (k + 1) * n // steps
        c = 300 + 2600 * np.sin(np.pi * (k + .5) / steps)
        out[a:b] = _band(x, c * .6, c * 1.5)[a:b]
    t = np.linspace(0, 1, n)
    return out * np.sin(np.pi * t) ** 2 * gain / (np.abs(out).max() + 1e-9)


def swish(d=.22, gain=.32):
    return whoosh(d, gain)


def click(gain=.42):
    n = int(SR * .045)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * 2300 * t) * _env(n, .0004, .006)
    snap = _band(RNG.standard_normal(n), 2500, 9000) * _env(n, .0002, .003)
    x = body * .6 + snap * .9
    return x * gain / (np.abs(x).max() + 1e-9)


def tick(gain=.16):
    n = int(SR * .03)
    x = _band(RNG.standard_normal(n), 1800, 7000) * _env(n, .0002, .004)
    return x * gain / (np.abs(x).max() + 1e-9)


def cut(gain=.28):
    n = int(SR * .12)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * (140 - 300 * t) * t) * _env(n, .001, .03)
    return x * gain / (np.abs(x).max() + 1e-9)


def boom(gain=.55):
    n = int(SR * 1.1)
    t = np.arange(n) / SR
    f = 46 + 70 * np.exp(-t / .08)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * _env(n, .002, .35)
    x += _band(RNG.standard_normal(n), 60, 900) * _env(n, .001, .05) * .25
    return x * gain / (np.abs(x).max() + 1e-9)


def hit(gain=.5):
    n = int(SR * .26)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * np.cumsum(52 + 110 * np.exp(-t / .03)) / SR) * _env(n, .001, .09)
    snap = _band(RNG.standard_normal(n), 400, 3200) * _env(n, .0005, .012)
    x = body + snap * .5
    return x * gain / (np.abs(x).max() + 1e-9)


def swell(d=1.4, gain=.18):
    n = int(SR * d)
    t = np.linspace(0, 1, n)
    x = sum(np.sin(2 * np.pi * f * np.arange(n) / SR) for f in (220, 330, 440, 660))
    return x * np.sin(np.pi * t) ** 1.5 * gain / (np.abs(x).max() + 1e-9)


SOUNDS = {"whoosh": whoosh, "swish": swish, "click": click, "tick": tick, "cut": cut, "boom": boom, "hit": hit, "swell": swell}


MUTED = ("click", "tick", "whoosh", "swish")


def render(cues, seconds, kinds=None):
    n = int(SR * seconds)
    bus = np.zeros((n, 2))
    for i, c in enumerate(cues):
        make = SOUNDS.get(c["k"])
        if not make or (kinds is not None and c["k"] not in kinds):
            continue
        s = make()
        pan = .5 + .18 * np.sin(i * 1.7)
        a = int(c["t"] * SR) - (int(len(s) * .55) if c["k"] in ("whoosh", "swish") else 0)
        a = max(0, a)
        b = min(n, a + len(s))
        bus[a:b, 0] += s[:b - a] * (1 - pan) * 2 ** .5
        bus[a:b, 1] += s[:b - a] * pan * 2 ** .5
    peak = np.abs(bus).max()
    if peak > .95:
        bus *= .95 / peak
    return bus


def write(path, bus):
    pcm = (np.clip(bus, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == "__main__":
    write(sys.argv[3], render(json.loads(open(sys.argv[1], encoding="utf-8").read()), float(sys.argv[2])))
