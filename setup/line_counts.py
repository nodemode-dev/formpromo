#!/usr/bin/env python3
"""./formpromo counts [--check]: lines of code by area, as the README's Code size table.

  (no flag)  print the table
  --check    exit 1 when the README's table differs from the count (update it by hand from the printed table)
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AREAS = [
    ("Engine service (Python)", ["backend/app", "backend/formpromo_engine.py"], (".py",)),
    ("Interface (TypeScript)", ["frontend/src"], (".ts",)),
    ("Interface styles (CSS)", ["frontend/src/styles"], (".css",)),
    ("Desktop shell (Rust, Tauri)", ["src-tauri/src"], (".rs",)),
    ("FormVFX panel", ["plugins"], (".ts", ".js", ".py", ".css", ".html")),
    ("Setup and CLI", ["setup", "formpromo", "formpromo.bat", "build_app", "build_app.bat"], ("", ".py", ".bat", ".sh")),
    ("Film pipeline (v1, Python and HTML)", ["pipeline"], (".py", ".html", ".js")),
    ("Contracts (JSON Schema)", ["contracts"], (".json",)),
]
HEADING = "## Code size"


def tracked() -> list[Path]:
    try:
        out = subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True)
        return [ROOT / p for p in out.splitlines()]
    except (OSError, subprocess.CalledProcessError):
        return [p for p in ROOT.rglob("*") if p.is_file() and ".git" not in p.parts]


def count(files: list[Path]) -> list[tuple[str, int, int]]:
    rows = []
    for name, roots, exts in AREAS:
        bases = [ROOT / r for r in roots]
        n_files = n_lines = 0
        for f in files:
            if not f.is_file() or not any(f == b or b in f.parents for b in bases) or f.suffix not in exts:
                continue
            try:
                lines = sum(1 for line in f.read_text(encoding="utf-8").splitlines() if line.strip())
            except (UnicodeDecodeError, OSError):
                continue
            n_files += 1
            n_lines += lines
        rows.append((name, n_files, n_lines))
    return rows


def table(rows: list[tuple[str, int, int]]) -> str:
    out = ["| Area | Files | Lines |", "| --- | ---: | ---: |"]
    out += [f"| {n} | {f} | {l:,} |" for n, f, l in rows]
    out.append(f"| Total | {sum(r[1] for r in rows)} | {sum(r[2] for r in rows):,} |")
    return "\n".join(out)


def readme_table(text: str) -> str | None:
    start = text.find(HEADING)
    if start < 0:
        return None
    body = text.index("\n", start) + 1
    end = text.find("\n## ", body)
    section = text[body:] if end < 0 else text[body:end]
    lines = [line for line in section.splitlines() if line.startswith("|")]
    return "\n".join(lines) if lines else None


def main(argv: list[str]) -> int:
    t = table(count(tracked()))
    if not argv:
        print(t)
        return 0
    if argv[0] == "--check":
        have = readme_table((ROOT / "README.md").read_text(encoding="utf-8"))
        if have is None:
            print(f"counts: README.md has no {HEADING} table")
            return 1
        ok = have == t
        print("counts: README in step" if ok else "counts: README table is out of date; copy the table ./formpromo counts prints")
        return 0 if ok else 1
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
