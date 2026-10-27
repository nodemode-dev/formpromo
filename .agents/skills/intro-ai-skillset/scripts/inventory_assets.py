#!/usr/bin/env python3
"""Classify whatever the user handed over and report which build paths are reachable.

Standard library only. Reports frame sets and their ordering, vector artwork with
canvas sizes, palettes, raster assets, existing animations and fonts.

    python3 scripts/inventory_assets.py ./incoming
    python3 scripts/inventory_assets.py ./incoming --json
"""
import argparse
import json
import os
import re
import sys
from collections import Counter, defaultdict

VECTOR = {".svg"}
RASTER = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".tiff", ".avif"}
MOTION = {".mp4", ".mov", ".webm", ".mkv", ".gif", ".lottie"}
FONT = {".ttf", ".otf", ".woff", ".woff2"}
CODE = {".html", ".htm", ".js", ".css", ".json"}

FRAME_RE = re.compile(r"^(?P<stem>.*?)(?P<num>\d{1,4})(?P<tail>\D*)$")
VIEWBOX_RE = re.compile(r'viewBox\s*=\s*["\']([-\d.eE\s,]+)["\']')
HEX_RE = re.compile(r"#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b")
STROKEW_RE = re.compile(r"stroke-width\s*[:=]\s*[\"']?([\d.]+)")
PATH_RE = re.compile(r"<path\b", re.I)
GRAD_RE = re.compile(r"<(linear|radial)Gradient\b", re.I)
HREF_RE = re.compile(r'(?:xlink:)?href\s*=\s*["\']#')
LOTTIE_KEYS = {"v", "fr", "ip", "op", "layers"}


def walk(root):
    out = []
    for base, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d != "node_modules"]
        for name in sorted(files):
            if name.startswith("."):
                continue
            out.append(os.path.join(base, name))
    return out


def detect_frame_sets(paths):
    """Group files whose names differ only by a trailing number."""
    groups = defaultdict(list)
    for p in paths:
        stem, ext = os.path.splitext(os.path.basename(p))
        m = FRAME_RE.match(stem)
        if not m:
            continue
        key = (os.path.dirname(p), m.group("stem"), m.group("tail"), ext.lower())
        groups[key].append((int(m.group("num")), p))
    sets = []
    for (folder, stem, tail, ext), items in groups.items():
        if len(items) < 3:
            continue
        items.sort()
        nums = [n for n, _ in items]
        gaps = [b - a for a, b in zip(nums, nums[1:])]
        sets.append(
            {
                "folder": folder,
                "pattern": "{0}[n]{1}{2}".format(stem, tail, ext),
                "count": len(items),
                "first": nums[0],
                "last": nums[-1],
                "contiguous": all(g == 1 for g in gaps),
                "ext": ext,
                "files": [p for _, p in items],
            }
        )
    sets.sort(key=lambda s: -s["count"])
    return sets


def read_svg(path):
    try:
        text = open(path, "r", encoding="utf-8", errors="replace").read()
    except OSError:
        return None
    vb = VIEWBOX_RE.search(text)
    box = None
    if vb:
        nums = [float(x) for x in re.split(r"[\s,]+", vb.group(1).strip()) if x]
        if len(nums) == 4:
            box = nums
    widths = sorted({float(w) for w in STROKEW_RE.findall(text)})
    return {
        "path": path,
        "viewBox": box,
        "paths": len(PATH_RE.findall(text)),
        "gradients": len(GRAD_RE.findall(text)),
        "linked_gradients": len(HREF_RE.findall(text)),
        "stroke_widths": widths,
        "colors": [c.lower() for c in HEX_RE.findall(text)],
        "bytes": os.path.getsize(path),
    }


def looks_like_lottie(path):
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as fh:
            head = fh.read(4096)
    except OSError:
        return False
    if not head.lstrip().startswith("{"):
        return False
    return sum(1 for k in LOTTIE_KEYS if '"{0}"'.format(k) in head) >= 4


def main():
    ap = argparse.ArgumentParser(description="Inventory supplied animation assets.")
    ap.add_argument("root", nargs="?", default=".")
    ap.add_argument("--json", action="store_true", help="emit machine-readable output")
    args = ap.parse_args()

    if not os.path.exists(args.root):
        print("path not found: {0}".format(args.root))
        return 2

    files = walk(args.root)
    by_ext = Counter(os.path.splitext(f)[1].lower() for f in files)

    vectors = [read_svg(f) for f in files if os.path.splitext(f)[1].lower() in VECTOR]
    vectors = [v for v in vectors if v]
    rasters = [f for f in files if os.path.splitext(f)[1].lower() in RASTER]
    motions = [f for f in files if os.path.splitext(f)[1].lower() in MOTION]
    fonts = [f for f in files if os.path.splitext(f)[1].lower() in FONT]
    code = [f for f in files if os.path.splitext(f)[1].lower() in CODE]
    lotties = [f for f in code if f.lower().endswith(".json") and looks_like_lottie(f)]

    frame_sets = detect_frame_sets(files)
    palette = Counter()
    for v in vectors:
        palette.update(v["colors"])
    boxes = Counter(tuple(v["viewBox"]) for v in vectors if v["viewBox"])

    report = {
        "root": args.root,
        "file_count": len(files),
        "by_extension": dict(by_ext.most_common()),
        "frame_sets": [{k: s[k] for k in s if k != "files"} for s in frame_sets],
        "vectors": len(vectors),
        "rasters": len(rasters),
        "motion_files": len(motions),
        "lottie_files": lotties,
        "fonts": fonts,
        "palette": [c for c, _ in palette.most_common(16)],
        "canvas_sizes": [list(b) for b in boxes],
    }

    if args.json:
        print(json.dumps(report, indent=2))
        return 0

    print("INVENTORY  {0}".format(args.root))
    print("  {0} files".format(len(files)))
    if by_ext:
        print("  types: " + ", ".join("{0} x{1}".format(e or "none", n) for e, n in by_ext.most_common(8)))

    if frame_sets:
        print("\nFRAME SETS")
        for s in frame_sets:
            flag = "" if s["contiguous"] else "  NOTE gaps in numbering"
            print("  {0}  {1} files, {2} to {3}{4}".format(
                s["pattern"], s["count"], s["first"], s["last"], flag))

    if vectors:
        print("\nVECTOR ARTWORK  {0} files".format(len(vectors)))
        for b, n in boxes.most_common(4):
            print("  canvas {0}  x{1}".format(" ".join(str(x) for x in b), n))
        widths = sorted({w for v in vectors for w in v["stroke_widths"]})
        if widths:
            print("  stroke weights in use: " + ", ".join(str(w) for w in widths[:10]))
        linked = sum(v["linked_gradients"] for v in vectors)
        if linked:
            print("  NOTE {0} gradient references to other gradients. Inherit the whole".format(linked))
            print("       chain including the gradient transform, or paint will shift.")
        if palette:
            print("  palette: " + " ".join(c for c, _ in palette.most_common(10)))

    if lotties:
        print("\nEXISTING LOTTIE  {0} files".format(len(lotties)))
        for f in lotties[:6]:
            print("  " + f)
    if motions:
        print("\nEXISTING MOTION  {0} files".format(len(motions)))
    if fonts:
        print("\nFONTS  {0} files. Commercial use needs a licence that covers it.".format(len(fonts)))

    print("\nREACHABLE BUILD PATHS")
    reach = []
    if frame_sets and any(s["ext"] == ".svg" for s in frame_sets):
        reach.append("continuous vector morph from the supplied frame set, see frame-morph-engine")
    if vectors and not frame_sets:
        reach.append("single-mark treatments: draw, assemble, fill, morph against an invented second state")
    if len(vectors) >= 2 and not frame_sets:
        reach.append("logo morph between two supplied marks")
    if rasters and not vectors:
        reach.append("raster only. Ask for vector artwork, or build around the raster with masks and camera")
    if lotties:
        reach.append("retime, restyle or extend an existing animation")
    if not reach:
        reach.append("no artwork found. Ask for a logo or wordmark, or propose animating type")
    for r in reach:
        print("  - " + r)

    print("\nNEXT: confirm frame ordering and look for duplicate or overshoot frames")
    print("      before treating any frame as a key. See frame-morph-engine stage 0.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
