#!/usr/bin/env python3
"""Step an animation frame by frame in headless Chromium and write an image sequence.

Needs Playwright with a Chromium build. Accepts a Lottie JSON file or an HTML file.

Stepping, rather than screen recording, measures the animation instead of the
machine. Two runs give identical output, and the frames become the preview encode
for free. This only works if the animation is a pure function of its frame index.
An animation driven by a wall clock cannot be stepped, which is itself a reason to
build it the other way.

For an HTML file the page must expose one of these, in order of preference:

    window.seekToFrame(f)   set every pixel from the frame index, return anything
    window.anim             a Lottie animation instance, stepped with goToAndStop
    window.__totalFrames    optional, the frame count, otherwise pass --frames

Usage:

    python3 scripts/render_frames.py icon.json --out ./pv
    python3 scripts/render_frames.py intro.html --out ./pv --frames 234 --scale 2
    python3 scripts/render_frames.py intro.html --out ./pv --reduced-motion
"""
import argparse
import glob
import json
import os
import shutil
import sys

PLAYER_CDN = "https://cdnjs.cloudflare.com/ajax/libs/bodymovin/5.12.2/lottie.min.js"

LOTTIE_PAGE = """<!doctype html><meta charset="utf-8">
<body style="margin:0;background:{bg}">
<div id="stage" style="width:{w}px;height:{h}px"></div>
<script src="{player}"></script>
<script>
const data = {data};
window.anim = lottie.loadAnimation({{
  container: document.getElementById('stage'),
  renderer: 'svg', loop: false, autoplay: false, animationData: data
}});
window.__totalFrames = data.op;
window.seekToFrame = function (f) {{ window.anim.goToAndStop(f, true); return true; }};
</script></body>"""


def find_player():
    """Prefer a locally cached player so a render works with no network."""
    for name in ("lottie.min.js", "bodymovin.min.js"):
        for base in (os.getcwd(), os.path.dirname(os.path.abspath(__file__))):
            p = os.path.join(base, name)
            if os.path.exists(p):
                return "file://" + p
    return PLAYER_CDN


def main():
    ap = argparse.ArgumentParser(description="Deterministically step an animation to frames.")
    ap.add_argument("source", help="a Lottie JSON file or an HTML file")
    ap.add_argument("--out", default="./pv")
    ap.add_argument("--frames", type=int, default=0, help="frame count, otherwise read from the page")
    ap.add_argument("--scale", type=float, default=2.0, help="render at n times delivery size")
    ap.add_argument("--width", type=int, default=0)
    ap.add_argument("--height", type=int, default=0)
    ap.add_argument("--bg", default="#161616")
    ap.add_argument("--reduced-motion", action="store_true", help="emulate the reduced motion preference")
    ap.add_argument("--settle-ms", type=int, default=250, help="wait after load before stepping")
    args = ap.parse_args()

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("Playwright is not installed. Install it and a Chromium build:")
        print("  pip install playwright && python3 -m playwright install chromium")
        return 2

    src = os.path.abspath(args.source)
    if not os.path.exists(src):
        print("not found: " + src)
        return 2

    tmp_page = None
    if src.lower().endswith(".json"):
        doc = json.load(open(src))
        w = args.width or int(doc.get("w", 512))
        h = args.height or int(doc.get("h", 512))
        frames = args.frames or int(doc.get("op", 0))
        page_html = LOTTIE_PAGE.format(
            bg=args.bg, w=w, h=h, player=find_player(),
            data=json.dumps(doc, separators=(",", ":")))
        tmp_page = os.path.join(os.path.dirname(src), "_render_page.html")
        open(tmp_page, "w").write(page_html)
        url = "file://" + tmp_page
    else:
        w = args.width or 512
        h = args.height or 512
        frames = args.frames
        url = "file://" + src

    if os.path.isdir(args.out):
        for f in glob.glob(os.path.join(args.out, "f*.png")):
            os.remove(f)
    os.makedirs(args.out, exist_ok=True)

    vw = int(round(w * args.scale))
    vh = int(round(h * args.scale))

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--force-device-scale-factor={0}".format(args.scale)])
        ctx = browser.new_context(
            viewport={"width": vw, "height": vh},
            device_scale_factor=1,
            reduced_motion="reduce" if args.reduced_motion else "no-preference")
        page = ctx.new_page()
        page.goto(url)
        page.wait_for_timeout(args.settle_ms)

        has_seek = page.evaluate("typeof window.seekToFrame === 'function'")
        has_anim = page.evaluate("!!(window.anim && window.anim.goToAndStop)")
        if not has_seek and not has_anim:
            print("FAIL the page exposes neither seekToFrame nor a Lottie anim instance.")
            print("     A page that cannot be stepped cannot be gated. See law six.")
            browser.close()
            return 3

        if not frames:
            frames = int(page.evaluate("window.__totalFrames || (window.anim && window.anim.totalFrames) || 0"))
        if not frames:
            print("FAIL no frame count. Pass --frames.")
            browser.close()
            return 3

        for f in range(frames):
            if has_seek:
                page.evaluate("window.seekToFrame({0})".format(f))
            else:
                page.evaluate("window.anim.goToAndStop({0}, true)".format(f))
            page.screenshot(path=os.path.join(args.out, "f{0:04d}.png".format(f)))
        browser.close()

    if tmp_page and os.path.exists(tmp_page):
        os.remove(tmp_page)

    print("rendered {0} frames at {1}x{2} into {3}".format(frames, vw, vh, args.out))
    print("NEXT: python3 scripts/qa_motion.py {0} --expect-frames {1}".format(args.out, frames))
    return 0


if __name__ == "__main__":
    sys.exit(main())
