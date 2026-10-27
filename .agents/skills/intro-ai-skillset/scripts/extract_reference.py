#!/usr/bin/env python3
"""Pull assets embedded in the reference catalogs back out to real image files.

The catalogs inline every image as a data URI so the library costs zero media
files. That is the right trade for a skill budget, but an embedded image cannot
be opened directly, and some work needs a sheet at full size in its own window.
This unpacks them.

Standard library only.

    python3 scripts/extract_reference.py --list
    python3 scripts/extract_reference.py --out ./ref-out
    python3 scripts/extract_reference.py --match stroke-draw --out ./ref-out
    python3 scripts/extract_reference.py --page reveal --out ./ref-out
"""
import argparse
import base64
import os
import re
import sys

CATALOG_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                           "reference", "catalog")
IMG_RE = re.compile(
    r'<img[^>]*?alt="(?P<alt>[^"]*)"[^>]*?src="data:image/(?P<fmt>[a-z]+);base64,(?P<data>[^"]+)"',
    re.I | re.S)


def slug(text):
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "asset"


def scan(catalog_dir):
    found = []
    if not os.path.isdir(catalog_dir):
        return found
    for name in sorted(os.listdir(catalog_dir)):
        if not name.endswith(".html"):
            continue
        path = os.path.join(catalog_dir, name)
        text = open(path, "r", encoding="utf-8", errors="replace").read()
        for m in IMG_RE.finditer(text):
            found.append({
                "page": name[:-5],
                "alt": m.group("alt"),
                "fmt": m.group("fmt"),
                "data": m.group("data"),
                "bytes": len(m.group("data")) * 3 // 4,
            })
    return found


def main():
    ap = argparse.ArgumentParser(description="Extract embedded catalog assets.")
    ap.add_argument("--catalog-dir", default=CATALOG_DIR)
    ap.add_argument("--out", default="./ref-out")
    ap.add_argument("--match", default="", help="substring filter on the asset label")
    ap.add_argument("--page", default="", help="only this catalog page")
    ap.add_argument("--list", action="store_true", help="list without writing")
    args = ap.parse_args()

    items = scan(args.catalog_dir)
    if not items:
        print("no embedded assets found in " + args.catalog_dir)
        return 2

    if args.match:
        items = [i for i in items if args.match.lower() in i["alt"].lower()]
    if args.page:
        items = [i for i in items if i["page"] == args.page]
    if not items:
        print("nothing matched. Run with --list to see what is available.")
        return 1

    if args.list:
        print("{0:16s} {1:44s} {2:>8s}".format("PAGE", "ASSET", "SIZE"))
        for i in items:
            print("{0:16s} {1:44s} {2:7d}K".format(i["page"], i["alt"][:44], i["bytes"] // 1024))
        print("\n{0} assets, {1:.1f} MB total".format(
            len(items), sum(i["bytes"] for i in items) / 1e6))
        return 0

    os.makedirs(args.out, exist_ok=True)
    written = 0
    for i in items:
        name = "{0}__{1}.{2}".format(i["page"], slug(i["alt"]), i["fmt"])
        path = os.path.join(args.out, name)
        with open(path, "wb") as fh:
            fh.write(base64.b64decode(i["data"]))
        print("  {0:56s} {1:6d} KB".format(name, os.path.getsize(path) // 1024))
        written += 1
    print("\nextracted {0} assets to {1}".format(written, args.out))
    print("Motion sheets are animated: an image viewer shows only the first frame,")
    print("so open them in a browser when the timing is what matters.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
