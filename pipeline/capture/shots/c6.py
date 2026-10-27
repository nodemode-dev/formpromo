"""C6 Generative Fill: the three FORMs are cut out; lasso the holes (Shift adds), Edit > Generative Fill, type the
prompt, Generate, 3 s of formvis's own run, the fill lands as a masked layer, deselect.
The fill is staged as asked: /api/generative/status reports a fal key, and /api/generative/fill is held for the
3-second run, then answered with the finished photo cropped to the area formvis sent (its own fillArea maths)."""
import io, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib2 import *
from PIL import Image
import fpconfig

SCALE = int(sys.argv[1]) if len(sys.argv) > 1 else 2
NAME = sys.argv[2] if len(sys.argv) > 2 else "C6"
FINAL = f"{fpconfig.SRC}/assets/promo-assets_/generative-fill_/901A0032-0D31-4FB7-A1BE-FFF2C69B3849.png"
HOLES = f"{fpconfig.CAPTURE}/c6/form-city.png"
PROMPT = 'fill in the empty areas with "FORM" in the correct style and perspectives'
STATUS = '{"configured":true,"source":"settings","store":"file","fillModel":"fal-ai/flux-pro/v1/fill","eraseModel":"fal-ai/flux-pro/v1/erase","upscaleModel":"fal-ai/esrgan"}'


def loop(pg, x0, y0, x1, y1, margin, seed, start=0.62):
    """A hand-drawn closed loop round the document box, in page coordinates."""
    rnd = random.Random(seed)
    (a0, b0), (a1, b1) = doc_to_page(pg, x0, y0), doc_to_page(pg, x1, y1)
    cx, cy, rx, ry = (a0 + a1) / 2, (b0 + b1) / 2, (a1 - a0) / 2 + margin, (b1 - b0) / 2 + margin
    ph = [rnd.uniform(0, 6.28) for _ in range(3)]
    pts = []
    n = 72
    for i in range(n + 5):   # a little past the start, as a hand closes a loop
        th = 2 * math.pi * (start + i / n)
        c, s = math.cos(th), math.sin(th)
        e = 2 / 3.2   # superellipse: a rounded box
        px = cx + rx * math.copysign(abs(c) ** e, c)
        py = cy + ry * math.copysign(abs(s) ** e, s)
        wob = 1 + 0.035 * math.sin(3 * th + ph[0]) + 0.02 * math.sin(5 * th + ph[1])
        pts.append((cx + (px - cx) * wob, cy + (py - cy) * wob + 1.5 * math.sin(7 * th + ph[2])))
    return pts


with sync_playwright() as p:
    b, ctx, pg = boot2(p, scale=SCALE)
    held = {}
    pg.route("**/api/generative/status", lambda r: r.fulfill(status=200, content_type="application/json", body=STATUS))
    pg.route("**/api/generative/fill", lambda r: held.setdefault("route", r))
    open_file(pg, HOLES)
    view_region(pg, 380, 160, 640, 680)
    pg.keyboard.press("l")
    pg.wait_for_timeout(300)
    clear_toasts(pg)

    s = Shot(pg, NAME)
    s.cursor("cross", x=900, y=560)
    s.snap(0.5)
    # loop 1: the vertical sign
    l1 = loop(pg, 442.5, 187, 477.5, 334, 16, 1)
    s.cursor("cross")
    s.move(*l1[0], sec=0.4)
    s.drag(l1, 1.0, label="Lasso round the sign")
    s.hold(0.15)
    # loop 2: the marquee, Shift adds
    l2 = loop(pg, 434, 607, 563, 636, 14, 2, start=0.55)
    s.move(*l2[0], sec=0.45)
    s.mark("key", combo="Shift", cap="Shift", held=True)
    s.drag(l2, 1.0, modifiers=("Shift",), label="Shift adds the marquee")
    s.hold(0.3)
    sel = pg.evaluate("(() => { const s = window.formvis.engine.current.selection; return s && [s.x, s.y, s.w, s.h]; })()")
    print("selection", sel)
    # Edit > Generative Fill...
    s.cursor("arrow")
    s.click_on("button.cv-menu-btn:text-is('Edit')", sec=0.55, after=0.3, label="Edit")
    s.click_on("text=Generative Fill... >> nth=0", sec=0.5, after=0.25, label="Generative Fill...")
    pg.wait_for_timeout(500)
    s.snap(0.2)
    # the prompt
    s.click_on("textarea[placeholder^='Describe what to add'], input[placeholder^='Describe what to add']", sec=0.4, after=0.15)
    s.cursor("beam")
    s.type(PROMPT, frames_per_char=1, label="prompt")
    s.hold(0.5)
    s.cursor("arrow")
    # crop the finished photo to the area formvis will send, by its own fillArea maths
    x, y, w, h = sel
    D = (896, 1200)
    reach = min(256, max(16, round(max(w, h) * 0.25)))
    x0, y0 = max(0, x - reach), max(0, y - reach)
    cw, ch = min(D[0], x + w + reach) - x0, min(D[1], y + h + reach) - y0
    buf = io.BytesIO()
    Image.open(FINAL).convert("RGB").crop((x0, y0, x0 + cw, y0 + ch)).save(buf, "PNG")
    s.click_on("button.cv-btn-primary:has-text('Generate')", sec=0.5, after=0, label="Generate")
    s.app_clock(3.0, label="the 3-second run", keep=True)
    print("request held:", "route" in held)
    n = pg.evaluate("window.formvis.engine.current.doc.layers.length")
    held["route"].fulfill(status=200, content_type="image/png", body=buf.getvalue())
    s.release_clock()
    s.cut("fill lands", js=f"window.formvis.engine.current.doc.layers.length > {n}", settle=150)
    s.mark("landed")
    s.snap(1.2)
    s.key("Meta+d", cap="Cmd D", after=1.4)
    info = s.save(asset="generative-fill 901A0032 (holes cut by form-city.png)", staged="fill result = finished photo, by request")
    print(NAME, "frames", len(s.frames), "length", round(s.t, 2), "errors", pg.errs[:3])
    print("layers", pg.evaluate("window.formvis.engine.current.doc.layers.map(l => l.name)"))
    b.close()
