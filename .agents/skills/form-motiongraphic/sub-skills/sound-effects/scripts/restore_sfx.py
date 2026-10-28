#!/usr/bin/env python3
"""Restore the bundled sound-effect library from the sound bank, byte for byte.

The 109 CC0 and licensed effects that ship with the sound-effects sub-skill are
stored as one chained Ogg file, sfx/sfx-bank.ogg, because a skill may carry at
most 67 media files and one bank costs one slot instead of 109. The index,
sfx/sfx-bank.index.json, records each file's path, offset, length and sha256.

Usage:
  python3 scripts/restore_sfx.py [dest-dir]          restore all files plus manifest.json
  python3 scripts/restore_sfx.py --check             verify the bank against the index
  python3 scripts/restore_sfx.py [dest-dir] --only whoosh

After restoring, point sound_pass.py at the restored manifest:
  python3 scripts/sound_pass.py ... --manifest [dest-dir]/manifest.json

Standard library only. Exit code 1 on any mismatch.
"""

import argparse
import hashlib
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SFX_DIR = os.path.join(os.path.dirname(HERE), "sfx")
BANK = os.path.join(SFX_DIR, "sfx-bank.ogg")
INDEX = os.path.join(SFX_DIR, "sfx-bank.index.json")
MANIFEST = os.path.join(SFX_DIR, "manifest.json")


def fail(message):
    print("restore_sfx: FAIL " + message, file=sys.stderr)
    sys.exit(1)


def main():
    parser = argparse.ArgumentParser(description="Restore sound effects from the bundled bank.")
    parser.add_argument("dest", nargs="?", help="destination directory, for example ./work/sfx")
    parser.add_argument("--check", action="store_true", help="verify every entry and write nothing")
    parser.add_argument("--only", help="restore one category folder, for example whoosh")
    args = parser.parse_args()

    for required in (BANK, INDEX, MANIFEST):
        if not os.path.isfile(required):
            fail("missing " + os.path.relpath(required, os.path.dirname(HERE)))
    with open(INDEX, "r", encoding="utf-8") as handle:
        index = json.load(handle)
    with open(BANK, "rb") as handle:
        bank = handle.read()
    if len(bank) != index.get("total_bytes"):
        fail("bank is {0} bytes, index expects {1}".format(len(bank), index.get("total_bytes")))

    entries = index.get("files", [])
    for entry in entries:
        chunk = bank[entry["offset"]:entry["offset"] + entry["bytes"]]
        if hashlib.sha256(chunk).hexdigest() != entry["sha256"]:
            fail("checksum mismatch for " + entry["path"])
    if args.check:
        print("OK {0} sound files verified in the bank".format(len(entries)))
        return 0
    if not args.dest:
        fail("give a destination directory, or --check")

    written = 0
    for entry in entries:
        if args.only and not entry["path"].startswith(args.only.rstrip("/") + "/"):
            continue
        parts = entry["path"].split("/")
        if ".." in parts or entry["path"].startswith("/"):
            fail("unsafe path in index: " + entry["path"])
        target = os.path.join(args.dest, *parts)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "wb") as handle:
            handle.write(bank[entry["offset"]:entry["offset"] + entry["bytes"]])
        written += 1
    shutil.copyfile(MANIFEST, os.path.join(args.dest, "manifest.json"))
    print("restored {0} sound files and manifest.json into {1}".format(written, args.dest))
    print("next: python3 scripts/sound_pass.py ... --manifest {0}".format(os.path.join(args.dest, "manifest.json")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
