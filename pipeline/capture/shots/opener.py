"""S01 to S03, one continuous take in formvis's Full Screen Mode on the layered opener document.
S01: the neon flickers on (Neon opacity keys on formvis's video timeline, stepped one film frame at a time) under a
slow 4% push-in. S02: the view pans right and in onto the FORM VIS mural. S03: the view pulls back to the whole
picture, then Full Screen Mode is left and the window appears (the edit floats it into the void).
The camera moves are formvis's own viewport, stepped per frame."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib2 import *
from docs import build_opener

SCALE = int(sys.argv[1]) if len(sys.argv) > 1 else 2
NAME = sys.argv[2] if len(sys.argv) > 2 else "S01-S03_opener"
LIMIT = float(sys.argv[3]) if len(sys.argv) > 3 else 99   # seconds to record (rehearsals)

S01, S02, S03_PULL, S03_HOLD, S03_UI = 8.0, 6.0, 2.6, 0.6, 3.0
SIGN = (3300, 1760, 3300)    # centre x, centre y, width of doc shown (S01 start)
MURAL = (5520, 3375, 2400)   # S02 end
W, H = 1920, 1080


def smooth(u):
    u = max(0.0, min(1.0, u)); return u * u * (3 - 2 * u)


def set_view(pg, cx, cy, z):
    pg.evaluate("""([cx,cy,z,W,H]) => { const e = window.formvis.engine, v = e.current.viewport;
      v.zoom = z; v.panX = W / 2 - cx * z; v.panY = H / 2 - cy * z; v.fitted = false; e.emit('viewport', null); e.emit('render', null); }""", [cx, cy, z, W, H])


with sync_playwright() as p:
    b, ctx, pg = boot2(p, scale=SCALE)
    ids = build_opener(pg, timeline=True, seconds=20)
    run(pg, "panel-timeline")          # the timeline stays closed until C11
    pg.keyboard.press("h")             # the Hand tool: no transform handles on the canvas
    run(pg, "screen-full"); pg.wait_for_timeout(1200)
    clear_toasts(pg)
    s = Shot(pg, NAME)
    s.cursor("none")
    z0 = W / SIGN[2]
    zm = W / MURAL[2]
    zfit = (H - 64) / 4480
    frame = 0

    def step(cx, cy, z):
        global frame
        set_view(pg, cx, cy, z)
        pg.evaluate(f"window.formvis.engine.setVideoTime({min(frame, 599)})")
        s.snap()
        frame += 1

    s.mark("S01")
    n = round(S01 * 30)
    for i in range(n):
        if s.t >= LIMIT: break
        u = i / (n - 1)
        step(SIGN[0], SIGN[1], z0 * (1 + 0.04 * (0.15 * u + 0.85 * smooth(u))))
    z1 = z0 * 1.04
    s.mark("S02")
    n = round(S02 * 30)
    for i in range(1, n + 1):
        if s.t >= LIMIT: break
        u = smooth(i / n)
        step(SIGN[0] + (MURAL[0] - SIGN[0]) * u, SIGN[1] + (MURAL[1] - SIGN[1]) * u, math.exp(math.log(z1) + (math.log(zm) - math.log(z1)) * u))
    s.mark("S03")
    n = round(S03_PULL * 30)
    for i in range(1, n + 1):
        if s.t >= LIMIT: break
        u = smooth(i / n)
        step(MURAL[0] + (3360 - MURAL[0]) * u, MURAL[1] + (2240 - MURAL[1]) * u, math.exp(math.log(zm) + (math.log(zfit) - math.log(zm)) * u))
    if s.t < LIMIT:
        s.hold(S03_HOLD)
        s.mark("window", note="Full Screen Mode left: the window appears")
        run(pg, "screen-standard"); pg.wait_for_timeout(800)
        run(pg, "fit"); pg.wait_for_timeout(1200)
        clear_toasts(pg)
        s.snap(S03_UI)
    rect = pg.evaluate("JSON.stringify(document.querySelector('canvas.cv-scene').getBoundingClientRect())")
    s.save(asset="MAIN-OPENER photon-studio-is-dead_v3.png", layers=ids, standard_canvas_rect=rect)
    print(NAME, len(s.frames), "frames", round(s.t, 2), "s", pg.errs[:3])
    b.close()
