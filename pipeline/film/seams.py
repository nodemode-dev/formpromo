"""Prints the film's own cuts and seam windows as JSON, read from the staged page without rendering a frame.

usage: seams.py STAGE_DIR
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ARGS = ["--no-sandbox", "--force-color-profile=srgb", "--font-render-hinting=none"]


def main() -> int:
    stage = Path(sys.argv[1]).resolve()
    data = json.loads((stage / "data.js").read_text(encoding="utf-8").split("=", 1)[1].rstrip().rstrip(";"))
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=ARGS)
        pg = b.new_page(viewport={"width": data["width"], "height": data["height"]})
        pg.goto((stage / "film.html").as_uri())
        pg.wait_for_function("window.seekToFrame !== undefined", timeout=60000)
        seams = pg.evaluate("seams.map(s => ({at: s.at, kind: s.kind, lo: s.lo, hi: s.hi, prev: s.prev.sh.id, next: s.next.sh.id}))")
        cuts = pg.evaluate("window.filmCuts")
        b.close()
    print(json.dumps({"fps": data["fps"], "frames": data["frames"], "cuts": cuts, "seams": seams}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
