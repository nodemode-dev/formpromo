#!/usr/bin/env python3
"""Stepped capture of any web app: one motion step, one paint, one frame, so a take plays at exactly the film's rate
however slow the machine or the app. Takes are declared in a JSON file (see README, Capturing any web app).

usage: stepped.py TAKES.json [--only slug,slug] [--rec DIR]
"""
import argparse
import base64
import json
import math
import shutil
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import drivers
import redact

ARGS = ["--force-color-profile=srgb", "--font-render-hinting=none", "--disable-lcd-text", "--hide-scrollbars",
        "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--run-all-compositor-stages-before-draw"]
CLOCKS = ("paint", "film", "hook")
SHOT_TRIES = 3
EASES = {
    "linear": lambda u: u,
    "smooth": lambda u: u * u * (3 - 2 * u),
    "sine": lambda u: (1 - math.cos(math.pi * u)) / 2,
}


def rec_root(override):
    if override:
        return Path(override)
    import fpconfig
    return Path(fpconfig.REC)


def setting(take, spec, key, default=None):
    return take.get(key, spec.get(key, default))


def before(pg, steps):
    for s in steps:
        if "wait" in s:
            pg.wait_for_timeout(s["wait"])
        elif "click" in s:
            pg.mouse.click(*s["click"])
        elif "click_selector" in s:
            pg.locator(s["click_selector"]).first.click()
        elif "wait_for" in s:
            pg.wait_for_function(s["wait_for"], timeout=s.get("timeout", 60000))
        elif "selector" in s:
            pg.locator(s["selector"]).first.wait_for(timeout=s.get("timeout", 60000))
        elif "js" in s:
            pg.evaluate(s["js"])
        elif "idle" in s:
            drivers.idle(pg, **s["idle"])
        elif "drag" in s:
            (x0, y0), (x1, y1) = s["drag"]
            pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x1, y1, steps=s.get("steps", 8)); pg.mouse.move(x0, y0, steps=s.get("steps", 8)); pg.mouse.up()
        else:
            raise SystemExit(f"capture: unknown before step {s}")


class Motion:
    def __init__(self, pg, m, steps):
        self.pg, self.m, self.steps = pg, dict(m or {"kind": "hold"}), steps
        self.kind = self.m.get("kind", "hold")
        self.ease = EASES[self.m.get("ease", "smooth")]
        if self.kind in ("wheel", "drag"):
            pg.mouse.move(*self.m.get("at", self.m.get("from", [960, 540])))
        if self.kind == "drag":
            pg.mouse.down()

    def du(self, i):
        n = max(1, self.steps - 1)
        return self.ease(i / n) - self.ease((i - 1) / n), self.ease(i / n)

    def step(self, i):
        d, u = self.du(i)
        if self.kind == "wheel":
            self.pg.mouse.wheel(self.m.get("dx", 0) * d, self.m.get("dy", 0) * d)
        elif self.kind == "drag":
            (x0, y0), (x1, y1) = self.m["from"], self.m["to"]
            self.pg.mouse.move(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u)
        elif self.kind == "js":
            self.pg.evaluate(f"([i, u, d]) => ({self.m['js']})(i, u, d)", [i, u, d])
        elif self.kind != "hold":
            raise SystemExit(f"capture: unknown motion {self.kind!r} (hold, wheel, drag, js)")

    def end(self):
        if self.kind == "drag":
            self.pg.mouse.up()


def advance(pg, clock, take, fps, i):
    if clock == "film":
        pg.evaluate(f"window.__filmClock.step({1000 / fps})")
    elif clock == "hook":
        pg.evaluate(f"async ([i, ms]) => {{ await ({take['hook']})(i, ms); }}", [i, 1000 / fps])
    pg.evaluate(drivers.REAL_RAF2)
    settle = take.get("settle_ms", 40 if clock == "paint" else 0)
    if settle:
        pg.wait_for_timeout(settle)
    every = take.get("idle_every", 0)
    if every and i % every == 0:
        drivers.idle(pg, **take.get("idle", {"floor_ms": 0, "cap_ms": 8000, "quiet_ms": 350}))


def shoot(pg, cdp, path, fmt, quality, spec, scale, base, tries=SHOT_TRIES):
    params = {"format": fmt, "captureBeyondViewport": False}
    if fmt == "jpeg":
        params["quality"] = quality
    for _ in range(tries):
        redact.apply_page(pg, spec)
        data = base64.b64decode(cdp.send("Page.captureScreenshot", params)["data"])
        late = redact.check_page(pg, spec)
        if not late:
            path.write_bytes(redact.paint_bytes(data, spec, scale, fmt, quality, base))
            return
    raise redact.Leak(f"{path.name}: unmasked after the screenshot in {tries} tries: {', '.join(sorted(set(late)))}")


def record(p, spec, take, root, base):
    slug, fps = take["slug"], setting(take, spec, "fps", 30)
    clock = setting(take, spec, "clock", "paint")
    if clock not in CLOCKS:
        raise SystemExit(f"capture: {slug}: clock {clock!r} is not one of {', '.join(CLOCKS)}")
    if clock == "hook" and not take.get("hook"):
        raise SystemExit(f"capture: {slug}: clock hook needs a hook expression")
    w, h = setting(take, spec, "viewport", [1920, 1080])
    scale, fmt, quality = setting(take, spec, "scale", 1), setting(take, spec, "format", "jpeg"), setting(take, spec, "quality", 92)
    masks = [*spec.get("redact", []), *take.get("redact", [])]
    drv = drivers.from_spec({**spec.get("driver", {}), "film_clock": clock == "film"}, base)
    out = root / slug
    shutil.rmtree(out, ignore_errors=True)
    (out / "f").mkdir(parents=True)
    b, ctx, pg = drv.boot(p, ARGS, w, h, scale, url=take.get("url"))
    try:
        before(pg, take.get("before", []))
        redact.apply_page(pg, masks)
        cdp = ctx.new_cdp_session(pg)
        steps = int(take.get("steps") or round(take.get("seconds", 1) * fps))
        motion = Motion(pg, take.get("motion"), steps)
        if clock == "film":
            pg.evaluate("window.__filmClock.on()")
        frames, t0 = [], time.time()
        for i in range(steps):
            if i:
                motion.step(i)
            advance(pg, clock, take, fps, i)
            name = f"{i:05d}.{'jpg' if fmt == 'jpeg' else 'png'}"
            shoot(pg, cdp, out / "f" / name, fmt, quality, masks, scale, base)
            frames.append({"file": name, "t": round(i / fps, 4), "dur": round(1 / fps, 6)})
        motion.end()
        if pg.errs and take.get("strict", spec.get("strict", False)):
            raise SystemExit(f"capture: {slug}: page errors {pg.errs[:3]}")
    except BaseException:
        shutil.rmtree(out, ignore_errors=True)
        raise
    finally:
        b.close()
    info = {"name": slug, "fps": fps, "length_s": round(len(frames) / fps, 4), "size": [round(w * scale), round(h * scale)], "scale": scale,
            "stepped": True, "clock": clock, "driver": drv.name, "url": take.get("url") or drv.url, "motion": take.get("motion", {"kind": "hold"}),
            "redacted": bool(masks), "frames": frames, "events": [], "page_errors": pg.errs[:10], "real_s": round(time.time() - t0, 1)}
    (out / "shot.json").write_text(json.dumps(info, indent=1), encoding="utf-8")
    lines = [x for fr in frames for x in (f"file 'f/{fr['file']}'", f"duration {fr['dur']:.6f}")] + [f"file 'f/{frames[-1]['file']}'"]
    (out / "concat.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return info


def main(argv):
    p = argparse.ArgumentParser(prog="formpromo capture take", description=__doc__.split("\n\n")[0])
    p.add_argument("takes"); p.add_argument("--only", help="comma list of slugs"); p.add_argument("--rec", help="where take folders go (default: the rec root)")
    a = p.parse_args(argv)
    path = Path(a.takes).resolve()
    spec = json.loads(path.read_text(encoding="utf-8"))
    only = {s.strip() for s in (a.only or "").split(",") if s.strip()}
    takes = [t for t in spec.get("takes", []) if not only or t["slug"] in only]
    if not takes:
        raise SystemExit("capture: no takes to record")
    root = rec_root(a.rec)
    from playwright.sync_api import sync_playwright

    failed = 0
    with sync_playwright() as pw:
        for take in takes:
            try:
                info = record(pw, spec, take, root, path.parent)
                print(f"{take['slug']}: {len(info['frames'])} frames, clock {info['clock']}, {info['real_s']} s -> {root / take['slug']}")
            except redact.Leak as e:
                failed += 1
                print(f"{take['slug']}: stopped, nothing kept: {e}", file=sys.stderr)
            except Exception as e:
                failed += 1
                print(f"{take['slug']}: failed: {e}", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
