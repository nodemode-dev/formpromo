#!/usr/bin/env python3
"""Restore a plain-text FORM-BUNDLE into a real directory tree.

form-motiongraphic carries several vendored source trees (app repos, worked
examples, frame sets) as single readable text files, because the pack has a
200 file ceiling and these trees would otherwise use most of it. Each bundle
stores every file verbatim between a header line and an end line, with the
byte length and a sha256 so the restore is exact and verifiable.

Usage:
  python3 scripts/unbundle.py [bundle] [dest-dir]            restore everything
  python3 scripts/unbundle.py [bundle] --list                list files and sizes
  python3 scripts/unbundle.py [bundle] --check               verify every checksum, write nothing
  python3 scripts/unbundle.py [bundle] [dest-dir] --only "src/*"   restore a subset (glob)
  python3 scripts/unbundle.py [bundle] [dest-dir] --force    overwrite existing files

Standard library only. Exit code 1 on any integrity or safety failure.
"""

import argparse
import fnmatch
import hashlib
import os
import sys

MAGIC = b"FORM-BUNDLE v1"
HEADER_PREFIX = b"@@@ FILE "
END_PREFIX = b"@@@ END "


def fail(message):
    print("unbundle: FAIL " + message, file=sys.stderr)
    sys.exit(1)


def parse_header(line):
    """Header form: @@@ FILE [path] bytes=[n] sha256=[hex]. The path may contain spaces."""
    text = line[len(HEADER_PREFIX):].decode("utf-8")
    parts = text.rsplit(" ", 2)
    if len(parts) != 3 or not parts[1].startswith("bytes=") or not parts[2].startswith("sha256="):
        fail("malformed header line: " + text[:120])
    path = parts[0]
    try:
        size = int(parts[1][len("bytes="):])
    except ValueError:
        fail("malformed byte count in header for " + path)
    digest = parts[2][len("sha256="):]
    return path, size, digest


def read_entries(blob):
    if not blob.startswith(MAGIC):
        fail("not a FORM-BUNDLE v1 file (missing magic line)")
    entries = []
    cursor = blob.find(b"\n" + HEADER_PREFIX)
    while cursor != -1:
        line_start = cursor + 1
        line_end = blob.find(b"\n", line_start)
        if line_end == -1:
            fail("truncated header at byte {0}".format(line_start))
        path, size, digest = parse_header(blob[line_start:line_end])
        content_start = line_end + 1
        content_end = content_start + size
        if content_end > len(blob):
            fail("truncated content for " + path)
        content = blob[content_start:content_end]
        expected_end = b"\n" + END_PREFIX + path.encode("utf-8")
        if blob[content_end:content_end + len(expected_end)] != expected_end:
            fail("end marker missing or misplaced for " + path)
        entries.append((path, size, digest, content))
        cursor = blob.find(b"\n" + HEADER_PREFIX, content_end + len(expected_end))
    return entries


def safe_target(dest, relative):
    if relative.startswith("/") or relative.startswith("\\"):
        fail("absolute path refused: " + relative)
    parts = relative.replace("\\", "/").split("/")
    if ".." in parts:
        fail("parent traversal refused: " + relative)
    target = os.path.abspath(os.path.join(dest, *parts))
    root = os.path.abspath(dest)
    if not (target == root or target.startswith(root + os.sep)):
        fail("path escapes destination: " + relative)
    return target


def main():
    parser = argparse.ArgumentParser(description="Restore a FORM-BUNDLE text bundle.")
    parser.add_argument("bundle", help="path to a .bundle.txt file")
    parser.add_argument("dest", nargs="?", help="destination directory")
    parser.add_argument("--list", action="store_true", help="list the files and exit")
    parser.add_argument("--check", action="store_true", help="verify checksums and exit")
    parser.add_argument("--only", help="glob of relative paths to restore, for example 'src/*'")
    parser.add_argument("--force", action="store_true", help="overwrite files that already exist")
    args = parser.parse_args()

    if not os.path.isfile(args.bundle):
        fail("bundle not found: " + args.bundle)
    with open(args.bundle, "rb") as handle:
        blob = handle.read()
    entries = read_entries(blob)
    if not entries:
        fail("bundle holds no files")

    bad = [path for path, _, digest, content in entries if hashlib.sha256(content).hexdigest() != digest]
    if bad:
        fail("checksum mismatch for: " + ", ".join(bad[:10]))

    if args.list:
        for path, size, _, _ in entries:
            print("{0:>10}  {1}".format(size, path))
        print("{0} files, {1} bytes, all checksums verified".format(len(entries), sum(e[1] for e in entries)))
        return 0
    if args.check:
        print("OK {0} files verified in {1}".format(len(entries), args.bundle))
        return 0
    if not args.dest:
        fail("a destination directory is required unless --list or --check is given")

    written = skipped = 0
    for path, _, _, content in entries:
        if args.only and not fnmatch.fnmatch(path, args.only):
            continue
        target = safe_target(args.dest, path)
        if os.path.exists(target) and not args.force:
            skipped += 1
            continue
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "wb") as handle:
            handle.write(content)
        written += 1
    print("restored {0} files into {1}{2}".format(
        written, args.dest, ", skipped {0} existing (use --force to overwrite)".format(skipped) if skipped else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
