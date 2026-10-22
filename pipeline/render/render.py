#!/usr/bin/env python3
"""Frame-step timeline.html for one version into a directory of JPEG frames (resumable, shardable)."""
import argparse, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

p = argparse.ArgumentParser()
p.add_argument('version'); p.add_argument('--out', required=True)
p.add_argument('--start', type=int, default=0); p.add_argument('--end', type=int, default=None)
p.add_argument('--step', type=int, default=1, help='render every Nth frame (for previews)')
p.add_argument('--scale', type=float, default=1.0); p.add_argument('--assets', default='assets')
p.add_argument('--frames', default=None, help='comma list of frames'); p.add_argument('--quality', type=int, default=93); p.add_argument('--force', action='store_true')
a = p.parse_args()
out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
html = Path(__file__).with_name('timeline.html').resolve()
url = f'{html.as_uri()}?v={a.version}&assets={a.assets}'
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--force-color-profile=srgb', '--font-render-hinting=none', '--disable-lcd-text',
                                 '--hide-scrollbars', '--allow-file-access-from-files',
                                 '--disable-background-timer-throttling', '--disable-renderer-backgrounding'])
    ctx = b.new_context(viewport={'width': 1920, 'height': 1080}, device_scale_factor=a.scale)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(url, wait_until='load', timeout=120000)
    if errs:
        print('page errors:', errs[:5], file=sys.stderr); sys.exit(2)
    pg.evaluate('() => document.fonts.ready')
    pg.evaluate('() => Promise.all(window.__ready || [])')
    total = pg.evaluate('() => window.TOTAL_FRAMES')
    end = min(a.end or total, total)
    frames = [int(x) for x in a.frames.split(',')] if a.frames else list(range(a.start, end, a.step))
    t0 = time.time(); n = 0
    for k, f in enumerate(frames):
        fp = out / f'f{f:05d}.jpg'
        if fp.exists() and not a.force:
            continue
        pg.evaluate('(f) => window.seekToFrame(f)', f)
        pg.screenshot(path=str(fp), type='jpeg', quality=a.quality)
        n += 1
        if n % 150 == 0:
            el = time.time() - t0
            print(f'{a.version} [{a.start}-{end}] {k + 1}/{len(frames)}  {n / el:.2f} fps', flush=True)
    if errs:
        print('page errors:', errs[:5], file=sys.stderr)
    b.close()
print(f'done {a.version} {a.start}-{end} ({n} frames, {time.time() - t0:.0f}s)', flush=True)
