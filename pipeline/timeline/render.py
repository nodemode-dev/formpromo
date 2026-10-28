#!/usr/bin/env python3
"""Frame-steps any timeline page into numbered frames: resumable, shardable, the same bytes for the same page.

usage: render.py PAGE.html [--query '?cut=30'] [--out DIR] [--frames 0,120 | --start N --end N --step N] [--shards N]
                 [--size 1920x1080] [--scale 1] [--clip '#c'] [--format jpeg|png] [--quality 93] [--force]
                 [--ready EXPR] [--total EXPR]

The page: window.seekToFrame(f) draws frame f (it may return a promise) and window.TOTAL_FRAMES is the frame count;
window.__ready, an array of promises, is awaited first. --ready and --total take other expressions.
"""
import argparse
import json
import re
import subprocess
import sys
import time
from pathlib import Path

ARGS = ["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text", "--hide-scrollbars",
        "--allow-file-access-from-files", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
        "--run-all-compositor-stages-before-draw"]
READY = "window.seekToFrame !== undefined && Promise.all(window.__ready || [])"
TOTAL = "window.TOTAL_FRAMES"
MANIFEST = "render.json"


def parse(argv: list[str]) -> argparse.Namespace:
    p = argparse.ArgumentParser(prog="formpromo timeline render", description=__doc__.split("\n\n")[0])
    p.add_argument("page", help="the timeline page (an .html file) or an http(s) URL")
    p.add_argument("--query", default="", help="appended to the page's address, e.g. '?cut=30'")
    p.add_argument("--out", help="the frames folder (default: out/<page name> beside the page, out/<page name>-<query> with a query)")
    p.add_argument("--frames", help="comma list of frames, for test stills")
    p.add_argument("--start", type=int, default=0); p.add_argument("--end", type=int)
    p.add_argument("--step", type=int, default=1, help="every Nth frame (previews)")
    p.add_argument("--shards", type=int, default=1, help="split the range over N browsers in parallel")
    p.add_argument("--size", default="1920x1080", help="viewport in CSS pixels, WxH")
    p.add_argument("--scale", type=float, default=1.0, help="device scale (2 for 4K from a 1080p page)")
    p.add_argument("--clip", help="a CSS selector to capture instead of the whole viewport (a canvas, say)")
    p.add_argument("--format", choices=["jpeg", "png"], default="jpeg"); p.add_argument("--quality", type=int, default=93)
    p.add_argument("--ready", default=READY, help="expression awaited before the first frame")
    p.add_argument("--total", default=TOTAL, help="expression giving the frame count")
    p.add_argument("--force", action="store_true", help="render frames that are already there, and replace another page's frames")
    p.add_argument("--json", action="store_true")
    return p.parse_args(argv)


def address(page: str, query: str) -> str:
    base = page if re.match(r"^(https?|file)://", page) else Path(page).resolve().as_uri()
    return base + query


def out_dir(a: argparse.Namespace) -> Path:
    if a.out:
        return Path(a.out)
    if re.match(r"^https?://", a.page):
        raise SystemExit("render: a URL page needs --out")
    page = Path(a.page).resolve()
    slug = "-".join(x for x in (page.stem, re.sub(r"[^A-Za-z0-9]+", "-", a.query).strip("-")) if x)
    return page.parent / "out" / slug


def frame_name(f: int, fmt: str) -> str:
    return f"f{f:05d}.{'jpg' if fmt == 'jpeg' else 'png'}"


def claim(out: Path, a: argparse.Namespace, url: str) -> None:
    mine = {"page": url, "size": a.size, "scale": a.scale, "clip": a.clip, "format": a.format}
    path = out / MANIFEST
    if path.is_file() and not a.force:
        theirs = json.loads(path.read_text(encoding="utf-8"))
        changed = [k for k in mine if theirs.get(k) != mine[k]]
        if changed:
            raise SystemExit(f"render: {out} holds frames of another render ({', '.join(changed)} differ); use another --out or --force")


def record(out: Path, a: argparse.Namespace, url: str, total: int, fps: int | None) -> None:
    data = {"kind": "formpromo-timeline-frames", "page": url, "size": a.size, "scale": a.scale, "clip": a.clip, "format": a.format,
            "frames": total, "fps": fps, "pattern": frame_name(0, a.format).replace("00000", "%05d")}
    (out / MANIFEST).write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")


def sharded(a: argparse.Namespace, out: Path, total: int) -> int:
    end = min(a.end or total, total)
    edges = [a.start + (end - a.start) * k // a.shards for k in range(a.shards + 1)]
    common = [a.page, "--query", a.query, "--out", str(out), "--step", str(a.step), "--size", a.size, "--scale", str(a.scale),
              "--format", a.format, "--quality", str(a.quality), "--ready", a.ready, "--total", a.total]
    common += (["--clip", a.clip] if a.clip else []) + (["--force"] if a.force else [])
    procs = [subprocess.Popen([sys.executable, __file__, *common, "--start", str(lo), "--end", str(hi)], stdout=subprocess.DEVNULL)
             for lo, hi in zip(edges, edges[1:]) if hi > lo]
    return max([p.wait() for p in procs], default=0)


def main(argv: list[str]) -> int:
    a = parse(argv)
    from playwright.sync_api import sync_playwright

    w, h = (int(x) for x in a.size.lower().split("x"))
    url = address(a.page, a.query)
    out = out_dir(a)
    out.mkdir(parents=True, exist_ok=True)
    claim(out, a, url)
    errors: list[str] = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=ARGS + [f"--window-size={w},{h}"])
        page = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=a.scale).new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.goto(url, wait_until="load", timeout=120000)
        page.wait_for_function(f"() => !!({a.ready})", timeout=120000)
        page.evaluate(f"async () => {{ await ({a.ready}); await document.fonts.ready; }}")
        if errors:
            browser.close()
            print(f"render: page errors: {errors[:5]}", file=sys.stderr)
            return 2
        total = int(page.evaluate(f"() => {a.total}"))
        fps = page.evaluate("() => window.FPS || (window.FILM && window.FILM.fps) || null")
        record(out, a, url, total, fps)
        if a.shards > 1 and not a.frames:
            browser.close()
            code = sharded(a, out, total)
            done = len(list(out.glob(frame_name(0, a.format).replace("00000", "*"))))
            print(json.dumps({"out": str(out), "frames": done, "total": total}) if a.json else f"{done} of {total} frames in {out}")
            return code
        end = min(a.end or total, total)
        frames = [int(x) for x in a.frames.split(",")] if a.frames else list(range(a.start, end, a.step))
        target = page.locator(a.clip).first if a.clip else page
        t0, n = time.time(), 0
        for i, f in enumerate(frames):
            path = out / frame_name(f, a.format)
            if path.exists() and not a.force:
                continue
            page.evaluate("async (f) => { await window.seekToFrame(f); }", f)
            kw = {"path": str(path), "type": a.format}
            if a.format == "jpeg":
                kw["quality"] = a.quality
            target.screenshot(**kw)
            n += 1
            if n % 30 == 0:
                print(f"frame {i + 1}/{len(frames)}", file=sys.stderr, flush=True)
        browser.close()
    if errors:
        print(f"render: page errors during render: {errors[:5]}", file=sys.stderr)
    report = {"out": str(out), "rendered": n, "frames": len(frames), "total": total, "seconds": round(time.time() - t0, 1), "errors": errors[:5]}
    print(json.dumps(report) if a.json else f"rendered {n} of {len(frames)} frames ({total} in the page) in {report['seconds']} s -> {out}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
