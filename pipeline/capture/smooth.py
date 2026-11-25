#!/usr/bin/env python3
"""Smoothness of a take: the mean difference between consecutive frames. A repeated frame shows as about 0, a jump as a
spike over the local mean. Exit 1 with --strict when either is found inside the range.

usage: smooth.py TAKE_DIR [--from N] [--to N] [--strict] [--json]
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

REPEAT = 0.05
JUMP = 3.0
WIDTH = 480


def diffs(files):
    prev, out = None, []
    for f in files:
        im = Image.open(f).convert("L")
        a = np.asarray(im.resize((WIDTH, max(1, round(im.height * WIDTH / im.width)))), dtype=np.float32)
        if prev is not None:
            out.append(float(np.abs(a - prev).mean()))
        prev = a
    return np.array(out)


def report(d, start):
    if not len(d):
        return {"steps": 0, "repeated": [], "jumps": [], "ok": True}
    w = min(9, len(d))
    local = np.convolve(d, np.ones(w) / w, mode="same")
    ratio = d / np.maximum(local, 1e-6)
    repeated = [int(i) + start + 1 for i in np.nonzero(d < REPEAT)[0]]
    jumps = [int(i) + start + 1 for i in np.nonzero(ratio > JUMP)[0]]
    return {"steps": int(len(d)), "min": round(float(d.min()), 3), "median": round(float(np.median(d)), 3),
            "p95": round(float(np.percentile(d, 95)), 3), "max": round(float(d.max()), 3),
            "repeated": repeated, "jumps": jumps, "ok": not repeated and not jumps}


def main(argv):
    p = argparse.ArgumentParser(prog="formpromo capture smooth", description=__doc__.split("\n\n")[0])
    p.add_argument("take"); p.add_argument("--from", dest="start", type=int, default=0); p.add_argument("--to", dest="end", type=int)
    p.add_argument("--strict", action="store_true"); p.add_argument("--json", action="store_true")
    a = p.parse_args(argv)
    folder = Path(a.take) / "f" if (Path(a.take) / "f").is_dir() else Path(a.take)
    files = sorted(x for x in folder.iterdir() if x.suffix.lower() in (".jpg", ".jpeg", ".png"))[a.start:a.end]
    if len(files) < 2:
        raise SystemExit(f"smooth: fewer than two frames in {folder}")
    rep = {"take": str(a.take), "frames": len(files), **report(diffs(files), a.start)}
    if a.json:
        print(json.dumps(rep, indent=1))
    else:
        print(f"{rep['frames']} frames, {rep['steps']} steps: difference min {rep['min']} median {rep['median']} p95 {rep['p95']} max {rep['max']}")
        print(f"repeated frames (under {REPEAT}): {len(rep['repeated'])} {rep['repeated'][:12]}")
        print(f"jumps (over {JUMP:g}x the local mean): {len(rep['jumps'])} {rep['jumps'][:12]}")
    return 1 if a.strict and not rep["ok"] else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
