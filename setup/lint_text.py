#!/usr/bin/env python3
"""./formpromo lint: the repository's text rules, as the Form family's lint_text.

  no emoji or other pictographic characters in any text file
  no em dash in Markdown
  no sparkle icons in the window's icon set, by name or by shape (a closed outline whose points alternate far and
  near the centre, at least 1.8 times apart, as a star's do)

pipeline/capture/term.html is exempt: it redraws a terminal transcript, record and status glyphs included, for the
v1 film captures, and changing them would change those films.
"""

import os
import re
import sys

RANGES = [
    (0x1F000, 0x1FAFF),
    (0x2600, 0x27BF),
    (0x2B05, 0x2B07),
    (0x2B1B, 0x2B1C),
    (0x2B50, 0x2B50),
    (0x2B55, 0x2B55),
    (0x231A, 0x231B),
    (0x2328, 0x2328),
    (0x23CF, 0x23CF),
    (0x23E9, 0x23F3),
    (0x23F8, 0x23FA),
    (0x25FB, 0x25FE),
    (0x2934, 0x2935),
    (0x3030, 0x3030),
    (0x303D, 0x303D),
    (0xFE0F, 0xFE0F),
    (0x200D, 0x200D),
]
ALLOWED = {0x2318, 0x2713, 0x2714, 0x2715, 0x2716, 0x2717, 0x2718}
SKIP_DIRS = {"node_modules", "dist", "target", "venv", ".venv", ".git", "__pycache__", "build", "gen", "binaries", "dist-engine", "workspace", "out", "builds", "archive"}
EXTS = (".md", ".ts", ".css", ".html", ".py", ".rs", ".toml", ".json", ".sh", ".bat", ".txt", ".yml", ".yaml", ".svg", ".js", ".mjs", ".cjs")
EXEMPT = {"pipeline/capture/term.html"}
EM_DASH = "—"
SPARKLES = ("sparkle:", "sparkles:", "'sparkle'", "'sparkles'", "star:", "stars:", "asterisk:", "magic:", "wand:")
ICONS = "frontend/src/ui/icons.ts"
PATH_D = re.compile(r'\b(?:d|points)="([^"]+)"')
TOKEN = re.compile(r"[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?")
ARITY = {"m": 2, "l": 2, "t": 2, "h": 1, "v": 1, "q": 4, "s": 4, "c": 6, "a": 7}


def pictographic(cp: int) -> bool:
    return cp not in ALLOWED and any(a <= cp <= b for a, b in RANGES)


def outlines(d: str):
    tokens = TOKEN.findall(d)
    if tokens and tokens[0] not in ARITY and tokens[0].lower() not in ARITY and tokens[0] not in "Zz":
        tokens = ["M"] + tokens
    shapes, pts, x, y, sx, sy, cmd, nums = [], [], 0.0, 0.0, 0.0, 0.0, "", []
    for t in tokens:
        if t.isalpha():
            if t in "Zz":
                x, y = sx, sy
                shapes.append(pts)
                pts = []
                cmd = ""
            else:
                cmd = t
            nums = []
            continue
        nums.append(float(t))
        k = cmd.lower()
        if not k or len(nums) < ARITY[k]:
            continue
        rel = cmd.islower()
        if k == "h":
            x = x + nums[0] if rel else nums[0]
        elif k == "v":
            y = y + nums[0] if rel else nums[0]
        else:
            if k in "qsc":
                for i in range(0, len(nums) - 2, 2):
                    pts.append((x + nums[i], y + nums[i + 1]) if rel else (nums[i], nums[i + 1]))
            ex, ey = nums[-2], nums[-1]
            x, y = (x + ex, y + ey) if rel else (ex, ey)
        if k == "m":
            if pts:
                shapes.append(pts)
            pts, sx, sy = [], x, y
            cmd = "l" if rel else "L"
        pts.append((x, y))
        nums = []
    if pts:
        shapes.append(pts)
    return shapes


def star_shaped(d: str) -> bool:
    return any(star_outline(p) for p in outlines(d))


def star_outline(pts) -> bool:
    if len(pts) > 1 and abs(pts[-1][0] - pts[0][0]) < 1e-6 and abs(pts[-1][1] - pts[0][1]) < 1e-6:
        pts = pts[:-1]
    if len(pts) < 8 or len(pts) % 2:
        return False
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    r = [((px - cx) ** 2 + (py - cy) ** 2) ** 0.5 for px, py in pts]
    odd, even = r[0::2], r[1::2]
    lo, hi = (even, odd) if min(odd) > max(even) else (odd, even) if min(even) > max(odd) else (None, None)
    return lo is not None and min(lo) > 0 and min(hi) / max(lo) >= 1.8


def scan(root: str) -> int:
    hits = 0
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for f in files:
            if not f.endswith(EXTS) and "." in f:
                continue
            p = os.path.join(d, f)
            try:
                with open(p, encoding="utf-8") as fh:
                    text = fh.read()
            except (UnicodeDecodeError, OSError):
                continue
            rel = os.path.relpath(p, root).replace(os.sep, "/")
            if rel in EXEMPT:
                continue
            for n, line in enumerate(text.splitlines(), 1):
                for ch in line:
                    if pictographic(ord(ch)):
                        print(f"{rel}:{n}: pictographic U+{ord(ch):04X}")
                        hits += 1
                if f.endswith(".md") and EM_DASH in line:
                    print(f"{rel}:{n}: em dash in Markdown")
                    hits += 1
                if rel == ICONS and (any(s in line for s in SPARKLES) or any(star_shaped(d) for d in PATH_D.findall(line))):
                    print(f"{rel}:{n}: sparkle icon")
                    hits += 1
    return hits


if __name__ == "__main__":
    roots = sys.argv[1:] or [os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
    total = sum(scan(r) for r in roots)
    print(f"lint_text: {total} finding(s)")
    sys.exit(1 if total else 0)
