#!/usr/bin/env python3
"""audit_tokens.py · tokens-only styling gate.

The theme-kit doctrine says every color in app code comes from a variable in
tokens.css. This script scans a project for hardcoded color literals (hex,
rgb()/rgba(), hsl()/hsla()) in source files and reports each occurrence, so
you can prove "no hardcoded colors" instead of asserting it.

Generated kit files are excluded by default (they legitimately contain
literals): tokens.css, glass.css, background.js, icons.js, demo.html,
theme.json, AGENT_README.md. Also skipped: node_modules, dist, build, .git,
minified files (*.min.*), and lock files.

Usage:
  python3 audit_tokens.py <project-dir> [--include-kit] [--ext .css .ts ...]
Exit code 0 = clean, 1 = violations found (usable as a CI/verification gate).
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

KIT_FILES = {
    "tokens.css", "glass.css", "background.js", "icons.js",
    "demo.html", "theme.json", "AGENT_README.md",
}
SKIP_DIRS = {"node_modules", "dist", "build", ".git", ".venv", "out", "coverage"}
DEFAULT_EXTS = {".css", ".html", ".js", ".mjs", ".ts", ".tsx", ".jsx", ".svelte", ".vue"}

COLOR_RE = re.compile(
    r"(?<![\w&-])(#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b"
    r"|rgba?\s*\([^)]*\)"
    r"|hsla?\s*\([^)]*\))"
)
# lines that are fine even though they contain a match
ALLOW_LINE_RE = re.compile(r"var\(--|currentColor|url\(#|@allow-color")


def scan(root: Path, include_kit: bool, exts: set[str]) -> int:
    violations = 0
    files_scanned = 0
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.suffix.lower() not in exts:
            continue
        if ".min." in path.name or path.name.endswith(".lock"):
            continue
        if not include_kit and path.name in KIT_FILES:
            continue
        files_scanned += 1
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        for i, line in enumerate(text.splitlines(), 1):
            for m in COLOR_RE.finditer(line):
                # allow literals on lines that are clearly token plumbing
                if ALLOW_LINE_RE.search(line):
                    continue
                violations += 1
                rel = path.relative_to(root)
                snippet = line.strip()
                if len(snippet) > 96:
                    snippet = snippet[:93] + "..."
                print(f"{rel}:{i}: {m.group(0)}\n    {snippet}")
    print(f"\nscanned {files_scanned} file(s): "
          + ("CLEAN, no hardcoded colors" if violations == 0
             else f"{violations} hardcoded color literal(s) found"))
    return 0 if violations == 0 else 1


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project", type=Path)
    ap.add_argument("--include-kit", action="store_true",
                    help="also scan the seven generated kit files")
    ap.add_argument("--ext", nargs="*", default=None,
                    help="override scanned extensions (default: css html js mjs ts tsx jsx svelte vue)")
    args = ap.parse_args()
    if not args.project.is_dir():
        sys.exit(f"audit_tokens: not a directory: {args.project}")
    exts = {e if e.startswith(".") else "." + e for e in args.ext} if args.ext else DEFAULT_EXTS
    sys.exit(scan(args.project.resolve(), args.include_kit, exts))


if __name__ == "__main__":
    main()
