#!/usr/bin/env python3
"""Measure a rendered frame sequence. Needs Pillow and numpy.

Replaces the sentence beginning "this should be smooth" with numbers. Exits
non-zero on any FAIL so it can gate a build.

    python3 scripts/qa_motion.py ./pv --expect-frames 234 --fps 60
    python3 scripts/qa_motion.py ./pv --loop
    python3 scripts/qa_motion.py ./pv --sheets ./sheets
    python3 scripts/qa_motion.py ./pv --source-frames ./frames --source-at 0,53,68,144
"""
import argparse
import glob
import os
import sys

try:
    import numpy as np
    from PIL import Image
except ImportError:
    print("needs Pillow and numpy:  pip install pillow numpy")
    sys.exit(2)


POP_RATIO = 2.2      # a frame more than this times its neighbours' mean is a pop
POP_FLOOR = 0.5      # below this the delta is noise, not a pop
HOLD_EPS = 0.02      # a hold must be this static


class Report:
    def __init__(self):
        self.lines = []
        self.fails = 0
        self.warns = 0

    def ok(self, msg):
        self.lines.append("PASS  " + msg)

    def warn(self, msg):
        self.lines.append("WARN  " + msg)
        self.warns += 1

    def fail(self, msg):
        self.lines.append("FAIL  " + msg)
        self.fails += 1

    def note(self, msg):
        self.lines.append("      " + msg)

    def render(self):
        return "\n".join(self.lines)


def load_gray(path):
    return np.asarray(Image.open(path).convert("L"), dtype=np.int16)


def main():
    ap = argparse.ArgumentParser(description="Gate a rendered animation.")
    ap.add_argument("frames_dir")
    ap.add_argument("--expect-frames", type=int, default=0)
    ap.add_argument("--fps", type=float, default=60.0)
    ap.add_argument("--loop", action="store_true", help="also check the wrap seam")
    ap.add_argument("--sheets", default="", help="write contact sheets to this folder")
    ap.add_argument("--source-frames", default="", help="folder of source SVG or PNG poses")
    ap.add_argument("--source-at", default="", help="comma separated rendered frame numbers matching the sources")
    args = ap.parse_args()

    files = sorted(glob.glob(os.path.join(args.frames_dir, "f*.png")))
    if not files:
        print("no frames found in " + args.frames_dir)
        return 2

    rep = Report()
    n = len(files)

    # ---- frame count and duration
    if args.expect_frames:
        if n == args.expect_frames:
            rep.ok("frame count {0} as expected".format(n))
        else:
            rep.fail("frame count {0}, expected {1}. A missing frame is a seek failure, "
                     "not a rounding difference".format(n, args.expect_frames))
    else:
        rep.ok("frame count {0}".format(n))
    rep.note("duration {0:.3f} s at {1:g} fps".format(n / args.fps, args.fps))

    # ---- deltas
    imgs = [load_gray(f) for f in files]
    d = np.array([np.abs(imgs[i] - imgs[i - 1]).mean() for i in range(1, n)])

    # ---- pops
    pops = []
    for i in range(1, len(d) - 1):
        local = (d[i - 1] + d[i + 1]) / 2.0
        if d[i] > local * POP_RATIO and d[i] > POP_FLOOR:
            pops.append((i + 1, float(d[i]), float(local)))
    if not pops:
        rep.ok("no single-frame pops across {0} transitions".format(len(d)))
    else:
        rep.fail("{0} pops detected. Every pop has a cause, usually a visibility switch "
                 "at a frame where two shapes are not coincident".format(len(pops)))
        for f, v, l in pops[:8]:
            rep.note("frame {0}: delta {1:.2f} against neighbours {2:.2f}".format(f, v, l))

    # ---- velocity profile
    buckets = max(6, min(14, len(d) // 8))
    step = max(1, len(d) // buckets)
    prof = [float(d[i:i + step].mean()) for i in range(0, len(d), step)]
    rep.note("velocity profile: " + " ".join("{0:.2f}".format(x) for x in prof))
    peaks = 0
    for i in range(1, len(prof) - 1):
        if prof[i] > prof[i - 1] and prof[i] > prof[i + 1] and prof[i] > 0.15 * max(prof):
            peaks += 1
    if peaks <= 1:
        rep.ok("velocity profile is a single arc")
    else:
        rep.warn("velocity profile has {0} peaks. Two peaks with a trough between them "
                 "means time is allocated evenly across unevenly spaced keys".format(peaks))

    tail = float(d[-1]) if len(d) else 0.0
    if tail <= HOLD_EPS:
        rep.ok("motion decays to rest before the end")
    else:
        rep.warn("last transition is {0:.3f}, so the animation stops while still moving".format(tail))

    # ---- hold detection
    still = [i for i in range(len(d)) if d[i] <= HOLD_EPS]
    if still:
        runs, start = [], still[0]
        for a, b in zip(still, still[1:]):
            if b != a + 1:
                runs.append((start, a))
                start = b
        runs.append((start, still[-1]))
        longest = max(runs, key=lambda r: r[1] - r[0])
        span = longest[1] - longest[0] + 1
        if span >= 3:
            rep.ok("hold of {0} frames ({1:.2f} s) verified static from frame {2}".format(
                span, span / args.fps, longest[0] + 1))
            if span / args.fps < 0.8:
                rep.warn("hold is under 0.8 s. The corpus figure is the beat most often "
                         "omitted, and without it the viewer never registers the mark")

    # ---- loop closure
    if args.loop:
        wrap = float(np.abs(imgs[-1] - imgs[0]).mean())
        if wrap == 0.0:
            rep.ok("loop closure exact, last frame equals first")
        elif wrap < 0.05:
            rep.warn("loop wrap delta {0:.4f}. The gate is zero, not small".format(wrap))
        else:
            rep.fail("loop wrap delta {0:.3f}, a visible seam".format(wrap))
        if len(d) > 2:
            seam = float(np.abs(imgs[0] - imgs[-1]).mean())
            near = (float(d[0]) + float(d[-1])) / 2.0
            if near > 0 and abs(seam - near) > near * 2:
                rep.warn("velocity across the seam does not match the motion either side")

    # ---- empty end state
    last = imgs[-1]
    bg = float(np.median(last))
    residual = float(np.abs(last - bg).mean())
    rep.note("final frame residual against background {0:.3f} ({1})".format(
        residual, "empty" if residual < 0.2 else "holds content"))

    # ---- source fidelity
    if args.source_frames and args.source_at:
        want = [int(x) for x in args.source_at.split(",") if x.strip()]
        srcs = sorted(glob.glob(os.path.join(args.source_frames, "*.png")))
        if not srcs:
            srcs = sorted(glob.glob(os.path.join(args.source_frames, "*.svg")))
            if srcs:
                rep.warn("source folder holds SVG. Rasterise to PNG at the render size first, "
                         "and match aspect before comparing or the difference is an artifact")
                srcs = []
        if srcs and len(srcs) == len(want):
            for path, fr in zip(srcs, want):
                if fr >= n:
                    continue
                a = np.asarray(Image.open(path).convert("RGB").resize(
                    Image.open(files[fr]).size), dtype=np.float32)
                b = np.asarray(Image.open(files[fr]).convert("RGB"), dtype=np.float32)
                mask = (a.max(2) > 40) & (b.max(2) > 40)
                if mask.sum() == 0:
                    continue
                diff = float(np.abs(a - b)[mask].mean())
                label = "faithful" if diff < 6 else ("check" if diff < 15 else "disagrees")
                fn = "fidelity {0} against frame {1}: mean absolute difference {2:.1f} ({3})"
                if diff < 15:
                    rep.ok(fn.format(os.path.basename(path), fr, diff, label))
                else:
                    rep.fail(fn.format(os.path.basename(path), fr, diff, label))
        elif srcs:
            rep.warn("source count {0} does not match --source-at count {1}".format(len(srcs), len(want)))

    # ---- contact sheets
    if args.sheets:
        os.makedirs(args.sheets, exist_ok=True)
        cell = 180
        cols = 10
        picks = list(range(0, n, max(1, n // 40)))[:40]
        rows = (len(picks) + cols - 1) // cols
        sheet = Image.new("RGB", (cell * cols, cell * rows), (18, 18, 18))
        for i, fr in enumerate(picks):
            im = Image.open(files[fr]).convert("RGB")
            im.thumbnail((cell, cell))
            x = (i % cols) * cell + (cell - im.size[0]) // 2
            y = (i // cols) * cell + (cell - im.size[1]) // 2
            sheet.paste(im, (x, y))
        out = os.path.join(args.sheets, "contact_sheet.png")
        sheet.save(out)
        rep.note("contact sheet written to " + out)
        rep.note("automated gates catch discontinuity, not ugly. Look at it.")

    print(rep.render())
    print("")
    print("{0} FAIL, {1} WARN".format(rep.fails, rep.warns))
    if rep.fails:
        print("Fix the cause. See references/failure-modes.md; smoothing over a defect "
              "usually leaves the bug in place to reappear somewhere less obvious.")
    return 1 if rep.fails else 0


if __name__ == "__main__":
    sys.exit(main())
