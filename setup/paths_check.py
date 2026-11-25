#!/usr/bin/env python3
"""./formpromo paths-check: fails when a fixed home or scratch path is back in a script, page or data file.

  python3 setup/paths_check.py [--list]
"""

import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIXED = re.compile(r"(?<![\w.~-])(/home/[A-Za-z0-9_.-]+/|/Users/[A-Za-z0-9_.-]+/|/root/|/tmp/claude[\w-]*/|/private/(?:tmp|var)/|[A-Za-z]:[\\/]+Users[\\/]+)")
SKIPPED_SUFFIXES = {".md", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".icns", ".svg", ".mp4", ".webm", ".wav", ".mp3",
                    ".woff", ".woff2", ".ttf", ".otf", ".zip", ".pdf", ".lock"}
ALLOWED = {
    "pipeline/previz/previz_built.html": "the recorded agent session the previz plays back; changing it changes the film",
    "pipeline/capture/mcp_tools.json": "formvis's own tool descriptions, captured as they were, with an example path in one",
    "setup/paths_check.py": "this check, whose pattern names the paths it looks for",
    "backend/app/agent/agent_lookup.py": "the family's shared program lookup, kept byte for byte; it names the usual install folders",
}
TEST_FOLDERS = ("frontend/tests/", "backend/tests/")


def tracked() -> list[str]:
    try:
        out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True).stdout
        return [p for p in out.decode("utf-8").split("\0") if p]
    except (OSError, subprocess.CalledProcessError):
        return [p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*") if p.is_file() and ".git" not in p.parts and "node_modules" not in p.parts]


def findings(files: list[str]) -> list[str]:
    found = []
    for name in files:
        if name in ALLOWED or name.startswith(TEST_FOLDERS) or Path(name).suffix.lower() in SKIPPED_SUFFIXES:
            continue
        try:
            text = (ROOT / name).read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        for n, line in enumerate(text.splitlines(), 1):
            hit = FIXED.search(line)
            if hit:
                found.append(f"{name}:{n}: {hit.group(0)}  {line.strip()[:120]}")
    return found


def main(argv: list[str]) -> int:
    if "--list" in argv:
        for name, why in ALLOWED.items():
            print(f"allowed: {name} ({why})")
        print("skipped: Markdown and media files")
        return 0
    found = findings(tracked())
    for line in found:
        print(line)
    if found:
        print(f"{len(found)} fixed path{'s' if len(found) != 1 else ''}: read the root from formpromo.config.json through fpconfig.py "
              "(pipeline) or app.engine.paths (engine) instead", file=sys.stderr)
        return 1
    print("no fixed home or scratch paths")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
