#!/usr/bin/env python3
"""restore_icon_data.py · repopulate the 40,302-icon dataset in a writable
working copy of either bundled repo.

The skill stores one canonical gzipped dataset at
assets/repos/icolab/public/data/ (set-*.json.gz + plain manifest.json).
This script fills a repo working copy so the app runs with its full data:

  icolab       -> <target>/public/data/set-*.json
  themeanizor  -> <target>/frontend/public/icons/set-*.json (+ manifest)

Usage:
  python3 restore_icon_data.py <target-repo-dir> [--source <gz-data-dir>]

Idempotent: existing plain set files are left alone; .gz files inside the
target are decompressed in place and removed.
"""

from __future__ import annotations

import argparse
import gzip
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def default_source() -> Path | None:
    cand = HERE.parent.parent.parent / "assets" / "repos" / "icolab" / "public" / "data"
    return cand if (cand / "manifest.json").exists() else None


def target_data_dir(repo: Path) -> Path:
    for sub in ("public/data", "frontend/public/icons"):
        d = repo / sub
        if d.is_dir():
            return d
    sys.exit(f"restore_icon_data: {repo} has neither public/data nor "
             "frontend/public/icons; is it a copy of icolab or themeanizor?")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("target", help="writable working copy of icolab or themeanizor")
    ap.add_argument("--source", help="dir with manifest.json + set-*.json.gz "
                                     "(default: the skill's canonical copy)")
    a = ap.parse_args()

    src = Path(a.source) if a.source else default_source()
    if not src or not (src / "manifest.json").exists():
        sys.exit("restore_icon_data: no source dataset found; pass --source")

    repo = Path(a.target).resolve()
    dst = target_data_dir(repo)

    if not (dst / "manifest.json").exists():
        shutil.copy2(src / "manifest.json", dst / "manifest.json")

    wrote = skipped = 0
    for gz in sorted(src.glob("set-*.json.gz")):
        name = gz.name[:-3]                      # set-x.json
        plain = dst / name
        local_gz = dst / gz.name
        if plain.exists():
            skipped += 1
        elif local_gz.exists():
            plain.write_bytes(gzip.decompress(local_gz.read_bytes()))
            wrote += 1
        else:
            plain.write_bytes(gzip.decompress(gz.read_bytes()))
            wrote += 1
        if local_gz.exists():
            local_gz.unlink()

    total = sum(p.stat().st_size for p in dst.glob("set-*.json"))
    print(f"restore_icon_data: {dst} · wrote {wrote}, kept {skipped}, "
          f"{total/1e6:.1f}MB of set files")


if __name__ == "__main__":
    main()
