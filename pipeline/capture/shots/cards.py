"""The feature cards C1 to C12, each one take in the real app. usage: cards.py CARD [scale] [name]"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib2 import *
from docs import build_opener
import fpconfig

CARD = sys.argv[1]
SCALE = int(sys.argv[2]) if len(sys.argv) > 2 else 2
NAME = sys.argv[3] if len(sys.argv) > 3 else CARD
S = A + "/platform-storytelling-visuals_/"
FX = A + "/layer-effects_/"


def c1(pg):
    """Layers: select Neon and Mural, Cmd G folds them into a group, the Neon's eye goes off (the sign goes dark) and on."""
    build_opener(pg, timeline=False)
    run(pg, "fit"); pg.keyboard.press("v"); pg.wait_for_timeout(800); clear_toasts(pg)
    pg.evaluate("window.formvis.engine.selectLayer(window.formvis.engine.current.doc.layers[0].id)")  # Corridor active
    s = Shot(pg, NAME)
    s.cursor(x=1100, y=700).snap(0.4)
    s.click_on(layer_row("Neon"), sec=0.6, after=0.2, dx=0.6)
    pg.keyboard.down("Meta"); s.mark("key", combo="Meta", cap="Cmd", held=True)
    s.click_on(layer_row("Mural"), sec=0.35, after=0.15, dx=0.6)
    pg.keyboard.up("Meta")
    s.key("Meta+g", cap="Cmd G", after=0.6)
    s.click_on(layer_row("Neon") + " .cv-layer-eye", sec=0.5, after=0.7, label="Neon eye off")
    s.click_on(layer_row("Neon") + " .cv-layer-eye", sec=0.2, after=0.9, label="Neon eye on")
    return s


def c2(pg):
    """Remove background: Filter > Remove Background, OK; the mask lands and the backdrop goes to checkerboard."""
    prep(pg, A + "/remove-bkgd_/pexels-cottonbro-7170768-org.jpg", "Astronaut")
    s = Shot(pg, NAME)
    s.cursor(x=900, y=560).snap(0.4)
    menu(s, ["Filter", "Remove Background"], after=0)
    s.cut("finding the subject", js="!!document.querySelector(\"button.cv-btn-primary\") && [...document.querySelectorAll('button.cv-btn-primary')].some(b => b.offsetParent && b.textContent.trim() === 'OK')")
    s.snap(0.5)
    s.click_on(ok_button(), sec=0.45, after=0)
    s.cut("matte applied", js="!!window.formvis.engine.current.activeLayer.mask", settle=600)
    clear_toasts(pg)
    s.snap(1.6)
    return s


def c3(pg):
    """Adjustment layers: a Curves layer gets an S-curve, then a Split Toning layer pushes the fog teal."""
    prep(pg, S + "pexels-eberhardgross-1287083.jpg", "Forest")
    s = Shot(pg, NAME)
    s.cursor(x=900, y=600).snap(0.4)
    menu(s, ["Layer", "New Adjustment Layer", "New Curves Layer..."], after=0.2)
    wait_visible(pg, "canvas.cv-curves")
    s.snap(0.25)
    box = pg.locator("canvas.cv-curves >> visible=true").first.bounding_box()
    gx = lambda u: box["x"] + box["width"] * u
    gy = lambda v: box["y"] + box["height"] * (1 - v)
    s.move(gx(0.25), gy(0.25), sec=0.4)
    s.drag([(gx(0.25), gy(0.25)), (gx(0.25), gy(0.16))], 0.45, label="shadows down")
    s.move(gx(0.75), gy(0.75), sec=0.35)
    s.drag([(gx(0.75), gy(0.75)), (gx(0.75), gy(0.86))], 0.45, label="highlights up")
    s.hold(0.3)
    s.click_on(ok_button(), sec=0.4, after=0.5)
    menu(s, ["Layer", "New Adjustment Layer", "New Split Toning Layer..."], after=0.2)
    pg.wait_for_timeout(700)
    s.snap(0.25)
    return c3_finish(pg, s)


def slide_label(s, pg, label, to, sec=0.6, frm=None):
    """Drag the open dialog's slider named label to fraction to (of its range)."""
    loc = pg.locator(f".cv-dialog input[type=range][aria-label={json.dumps(label)}] >> visible=true").first
    b = loc.bounding_box()
    f = loc.evaluate("r => (r.value - r.min) / (r.max - r.min)") if frm is None else frm
    pad = 8
    at = lambda u: b["x"] + pad + (b["width"] - 2 * pad) * u
    y = b["y"] + b["height"] / 2
    s.move(at(f), y, sec=0.35)
    s.drag([(at(f), y), (at(to), y)], sec, label=f"{label} to {to}")


def dd_pick(s, row_label, value, sec=0.45):
    """Pick value from the open dialog's dropdown in the row named row_label."""
    s.click_on(f".cv-dialog .cv-field:has(> span:text-is({json.dumps(row_label)})) .cv-dd-btn", sec=sec, after=0.25)
    s.click_on(f".cv-dd-pop .cv-dd-item[data-value={json.dumps(value)}]", sec=0.4, after=0.3)


def dlg_slider(pg, i):
    """The i-th range slider of the open dialog: (x of value fraction f, y) as a function, and the current fraction."""
    b = pg.evaluate("""(i) => { const d = [...document.querySelectorAll('.cv-dialog')].filter(x => x.offsetParent).pop();
      const r = [...d.querySelectorAll('input[type=range]')].filter(x => x.offsetParent)[i]; const k = r.getBoundingClientRect();
      return [k.x, k.y + k.height / 2, k.width, (r.value - r.min) / (r.max - r.min)]; }""", i)
    x, y, w, f = b
    pad = 8   # the thumb's half width: the track's travel is inset by it
    return (lambda u: x + pad + (w - 2 * pad) * u), y, f


def slide(s, pg, i, to, sec=0.6):
    at, y, f = dlg_slider(pg, i)
    s.move(at(f), y, sec=0.35)
    s.drag([(at(f), y), (at(to), y)], sec, label=f"slider {i} to {to}")


def c3_finish(pg, s):
    slide(s, pg, 1, 0.72)   # Shadow saturation up
    s.hold(0.3)
    s.click_on(ok_button(), sec=0.4, after=1.2)
    return s


def c4(pg):
    """Type: the Type tool sets "Golden hour." on the street, Font Style goes to Bold, then Warp Text bends it."""
    prep(pg, S + "pexels-myatezhny39-30171530.jpg", "Street", tool="t")
    pg.evaluate("(() => { const e = window.formvis.engine; e.fg = { r: 255, g: 244, b: 225 }; e.textSettings = { ...e.textSettings, size: 600, color: { r: 255, g: 244, b: 225 } }; e.emit('options', null); })()")
    s = Shot(pg, NAME)
    s.cursor("beam", x=700, y=620).snap(0.4)
    x, y = doc_to_page(pg, 1050, 3150)
    s.click(x, y, sec=0.45, after=0.2)
    s.type("Golden hour.", frames_per_char=4)
    s.hold(0.3)
    s.key("Meta+Enter", cap="Cmd Return", after=0.4)
    s.cursor("arrow")
    # Font Style: Regular to Bold, in the Type tool's bar (the new layer takes it)
    s.click_on("label.cv-opt:has(span:text-is('Font Style')) .cv-dd-btn", sec=0.5, after=0.25)
    s.click_on(".cv-dd-pop .cv-dd-item[data-value='bold']", sec=0.35, after=0.5)
    menu(s, ["Layer", "Warp Text..."], after=0.2)
    pg.wait_for_timeout(600); s.snap(0.3)
    s.click_on(".cv-dialog .cv-dd-btn", sec=0.45, after=0.25)
    s.click_on(".cv-dd-pop .cv-dd-item[data-value='arc']", sec=0.4, after=0.35)
    s.click_on(ok_button(), sec=0.45, after=0)
    s.cut("warped", settle=900)
    s.snap(1.4)
    return s


def c5(pg):
    """Remove: the Remove tool paints over the small orange pumpkin; on release it is filled from around it."""
    prep(pg, S + "pexels-darya-grey_owl-132130036-29264872.jpg", "Pumpkins", tool=None)
    pg.evaluate("(() => { const e = window.formvis.engine; e.setTool('remove'); e.setBrush({ diameter: 380, hardness: 0.85 }); })()")
    view_region(pg, 1200, 1500, 3712, 4500, margin=0.02)
    s = Shot(pg, NAME)
    s.cursor("none", x=900, y=500)
    pg.mouse.move(900, 500)
    s.snap(0.4)
    # a scribble over the orange pumpkin (doc 2790..3712 x 2500..3320)
    pts = []
    for k, (a, b) in enumerate([(2900, 2600), (3650, 2620), (3650, 2780), (2860, 2800), (2840, 2980), (3660, 2970), (3660, 3150), (2900, 3170), (2960, 3300), (3600, 3290)]):
        pts.append(tuple(doc_to_page(pg, a, b)))
    s.move(*pts[0], sec=0.4, real=True)
    s.drag(pts, 1.4, label="paint over the pumpkin")
    s.cut("filled from its surroundings", js="!window.formvis.engine.stroking", settle=1500)
    s.snap(1.4)
    return s


def top_dialog_box(pg, js_find):
    """Centre of an element found by js_find(dialog) in the top-most open dialog."""
    return pg.evaluate("""(f) => { const d = [...document.querySelectorAll('.cv-dialog')].filter(x => x.offsetParent).pop();
      const el = (new Function('d', f))(d); el.scrollIntoView({ block: 'nearest' }); const k = el.getBoundingClientRect(); return [k.x + k.width / 2, k.y + k.height / 2]; }""", js_find)


ROW = "return [...d.querySelectorAll('.cv-field')].find(r => r.firstElementChild && r.firstElementChild.textContent.trim() === %s)"


def c7(pg):
    """Layer effects, the ghost-and-light look built live on the photo: a cut-out copy of her, motion-blurred and slid
    right in Screen (made before the take), then Layer Style gives the ghost a pink-to-blue Gradient Overlay."""
    prep(pg, FX + "55C5002A-4C75-4929-854C-C9C4724655DD.png", "Portrait")
    e = "window.formvis.engine"
    pg.evaluate(f"{e}.duplicateLayers('Ghost')"); pg.wait_for_timeout(400)
    run(pg, "remove-bg"); wait_visible(pg, ok_button(), 120_000); pg.wait_for_timeout(400)
    pg.locator(ok_button() + " >> visible=true").first.click(); pg.wait_for_timeout(1000)
    pg.wait_for_function(f"!!{e}.current.activeLayer.mask && !{e}.busy", timeout=300_000); pg.wait_for_timeout(600)
    run(pg, "apply-mask"); pg.wait_for_timeout(800)
    run(pg, "filter-motionBlur"); pg.wait_for_timeout(800)
    for lab, val in (("Angle", "0"), ("Distance", "70")):
        f = pg.locator(f".cv-dialog input[type=number][aria-label^='{lab}'] >> visible=true").first
        if f.count(): f.fill(val); f.dispatch_event("change")
    pg.locator(ok_button() + " >> visible=true").first.click(); pg.wait_for_timeout(1000)
    pg.wait_for_function(f"!{e}.busy", timeout=300_000); pg.wait_for_timeout(1500)
    pg.evaluate(f"""(() => {{ const e = {e}, l = e.current.activeLayer; e.setBlend('screen'); e.setOpacity(0.85);
      e.edit('Move', (p) => {{ p.updateLayer(l.id, {{ transform: {{ ...l.transform, x: l.transform.x + 110 }} }}); }}); }})()""")
    pg.wait_for_timeout(1000); clear_toasts(pg)
    s = Shot(pg, NAME)
    s.cursor(x=800, y=560).snap(0.5)
    menu(s, ["Layer", "Layer Style", "Layer Style..."], after=0.2)
    pg.wait_for_timeout(700)
    s.snap(0.3)
    # Gradient Overlay on: its checkbox, then From pink and To blue, then the angle across
    box = top_dialog_box(pg, (ROW % "'Gradient Overlay'") + ".querySelector('input[type=checkbox]')")
    pg.wait_for_timeout(200); s.snap(0.2)
    box = top_dialog_box(pg, (ROW % "'Gradient Overlay'") + ".querySelector('input[type=checkbox]')")
    s.click(*box, sec=0.55, after=0.35, label="Gradient Overlay on")
    for lab, hexv in (("From", "#ff2d8a"), ("To", "#2f6bff")):
        find = "const g = [...d.querySelectorAll('.cv-field')].findIndex(r => r.firstElementChild && r.firstElementChild.textContent.trim() === 'Gradient Overlay'); " \
               f"return [...d.querySelectorAll('.cv-field')].slice(g).find(r => r.firstElementChild && r.firstElementChild.textContent.trim() === '{lab}').querySelector('input[type=color]')"
        box = top_dialog_box(pg, find)
        s.move(*box, sec=0.4)
        s.mark("click", x=round(box[0], 1), y=round(box[1], 1), label=f"{lab} colour")
        s.ring = len(s.frames)
        pg.evaluate("""([f, v]) => { const d = [...document.querySelectorAll('.cv-dialog')].filter(x => x.offsetParent).pop();
          const i = (new Function('d', f))(d); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }""", [find, hexv])
        s.snap(); s.snap(); s.hold(0.35)
    find_angle = "const g = [...d.querySelectorAll('.cv-field')].findIndex(r => r.firstElementChild && r.firstElementChild.textContent.trim() === 'Gradient Overlay'); " \
                 "return [...d.querySelectorAll('.cv-field')].slice(g).find(r => r.firstElementChild && r.firstElementChild.textContent.trim().startsWith('Angle')).querySelector('input[type=range]')"
    box = top_dialog_box(pg, find_angle)
    k = pg.evaluate("""(f) => { const d = [...document.querySelectorAll('.cv-dialog')].filter(x => x.offsetParent).pop(); const r = (new Function('d', f))(d); const b = r.getBoundingClientRect(); return [b.x, b.y + b.height / 2, b.width, (r.value - r.min) / (r.max - r.min)]; }""", find_angle)
    at = lambda u: k[0] + 8 + (k[2] - 16) * u
    s.move(at(k[3]), k[1], sec=0.4)
    s.drag([(at(k[3]), k[1]), (at(0.5), k[1])], 0.7, label="angle across")
    find_op = find_angle.replace("startsWith('Angle')", "startsWith('Opacity')")
    k = pg.evaluate("""(f) => { const d = [...document.querySelectorAll('.cv-dialog')].filter(x => x.offsetParent).pop(); const r = (new Function('d', f))(d); r.scrollIntoView({ block: 'nearest' }); const b = r.getBoundingClientRect(); return [b.x, b.y + b.height / 2, b.width, (r.value - r.min) / (r.max - r.min)]; }""", find_op)
    s.move(at(k[3]), k[1], sec=0.4)
    s.drag([(at(k[3]), k[1]), (at(0.58), k[1])], 0.6, label="overlay opacity down")
    s.hold(0.3)
    s.click_on(ok_button(), sec=0.45, after=0)
    s.cut("styled", settle=1500); clear_toasts(pg)
    s.snap(1.5)
    return s


def c8(pg):
    """Film looks: Halation, Glow and Grain layers, then a Light Leak and a Frame film layer; the bulbs bloom step by step."""
    prep(pg, S + "pexels-lusaya-401107.jpg", "Bulbs")
    s = Shot(pg, NAME)
    s.cursor(x=800, y=560).snap(0.4)
    for item in ["New Halation Layer...", "New Glow Layer...", "New Grain Layer..."]:
        menu(s, ["Layer", "New Adjustment Layer", item], after=0.2)
        pg.wait_for_timeout(600); s.snap(0.3)
        s.click_on(ok_button(), sec=0.35, after=0)
        s.cut(item, settle=900); clear_toasts(pg); s.snap(0.5)
    for item in ["Light Leak...", "Frame..."]:
        menu(s, ["Layer", "New Film Layer", item], after=0.2)
        pg.wait_for_timeout(600); s.snap(0.3)
        s.click_on(ok_button(), sec=0.35, after=0)
        s.cut(item, settle=900); clear_toasts(pg); s.snap(0.6)
    s.snap(0.8)
    return s


def c9(pg):
    """Liquify: Filter > Liquify, Find faces, then Smile and Eye Size nudged; the preview follows."""
    prep(pg, FX + "40BEEA8A-D6E9-4654-8B5F-7A9DE7CAC9AB.png", "Portrait")
    s = Shot(pg, NAME)
    s.cursor(x=800, y=560).snap(0.4)
    menu(s, ["Filter", "Liquify..."], after=0.2)
    pg.wait_for_timeout(1500); s.snap(0.4)
    s.click_on("button:text-is('Find faces')", sec=0.5, after=0)
    s.cut("faces found", settle=2500); s.snap(0.5)
    slide_label(s, pg, "Smile", 0.8)
    s.hold(0.4)
    slide_label(s, pg, "Eye Size", 0.68)
    s.hold(0.5)
    s.click_on(ok_button(), sec=0.45, after=0)
    s.cut("liquified", settle=1200); clear_toasts(pg)
    s.snap(1.2)
    return s


def c10(pg):
    """Neural filters: Depth Blur focuses on the lamp."""
    prep(pg, S + "pexels-lebele-10255956.jpg", "Lamppost")
    s = Shot(pg, NAME)
    s.cursor(x=800, y=560).snap(0.4)
    menu(s, ["Filter", "Neural Filters..."], after=0.2)
    pg.wait_for_timeout(1500); s.snap(0.4)
    dd_pick(s, "Filter", "depthBlur")
    s.cut("reading the depth", js="!document.querySelector('.cv-dialog') || ![...document.querySelectorAll('.cv-dialog')].some(d => d.offsetParent && d.textContent.includes('Reading the depth'))", settle=2500)
    s.snap(0.4)
    slide_label(s, pg, "Blur (px)", 1.0)
    s.cut("preview", settle=2500)
    s.snap(0.5)
    s.click_on(ok_button(), sec=0.45, after=0)
    s.cut("applied", settle=2000); clear_toasts(pg)
    s.snap(1.2)
    return s


def c11(pg):
    """Animation: the opener's video timeline; the Neon track opens on its opacity keys, the playhead scrubs through
    the flicker (the canvas follows), then Render Video."""
    build_opener(pg, timeline=True, seconds=8)
    run(pg, "fit"); pg.keyboard.press("h"); pg.wait_for_timeout(800); clear_toasts(pg)
    pg.evaluate("window.formvis.engine.setVideoTime(0)"); pg.wait_for_timeout(800)
    s = Shot(pg, NAME)
    s.cursor(x=900, y=500).snap(0.5)
    s.click_on(".cv-vtl-heads > *:has-text('Neon') >> nth=0", sec=0.5, after=0.4, dx=0.08)
    r = pg.locator(".cv-vtl-ruler >> visible=true").first.bounding_box()
    vt = pg.evaluate("(() => { const v = window.formvis.engine.video; return [v.duration]; })()")
    fx = lambda f: pg.evaluate(f"""(() => {{ const c = document.querySelector('.cv-vtl-ruler'); const b = c.getBoundingClientRect(); return b.x; }})()""")
    y = r["y"] + r["height"] / 2
    x0 = r["x"] + 6
    s.move(x0, y, sec=0.45)
    # scrub: the playhead follows the pointer; formvis redraws the frame under it
    s.drag([(x0, y), (x0 + r["width"] * 0.06, y), (x0 + r["width"] * 0.16, y)], 1.6, label="scrub through the flicker")
    s.hold(0.4)
    s.click_on(".cv-vtl button:text-is('Render')", sec=0.5, after=0.3)
    pg.wait_for_timeout(700)
    s.snap(1.0)
    return s


def c12(pg):
    """PSD in, PSD out: a layered lotus document exported as a PSD, opened again, its layers intact."""
    prep(pg, S + "pexels-james-lee-932763-2017021.jpg", "Lotus")
    e = "window.formvis.engine"
    pg.evaluate(f"{e}.addAdjustmentLayer('curves')"); pg.wait_for_timeout(300)
    pg.evaluate(f"(() => {{ const e = {e}; e.renameLayer(e.current.activeLayer.id, 'Contrast'); }})()")
    pg.evaluate(f"""(async () => {{ const T = await import('/src/engine/types.ts'); const e = {e}; const id = e.current.doc.layers[0].id; const fx = T.defaultEffects();
      fx.outerGlow = {{ enabled: true, color: {{ r: 255, g: 120, b: 190 }}, opacity: 0.6, blend: 'screen', size: 30 }}; }})()""")
    pg.evaluate(f"(() => {{ const e = {e}; e.addAdjustmentLayer('hsv'); e.renameLayer(e.current.activeLayer.id, 'Tint'); }})()")
    pg.wait_for_timeout(600); clear_toasts(pg)
    s = Shot(pg, NAME)
    s.cursor(x=800, y=560).snap(0.4)
    with pg.expect_download(timeout=120_000) as dl:
        menu(s, ["File", "Export", "Export PSD..."], after=0.2)
        pg.wait_for_timeout(800)
        for _ in range(10):
            if pg.locator(ok_button() + " >> visible=true").count() or pg.locator("button.cv-btn-primary:has-text('Export') >> visible=true").count():
                break
            pg.wait_for_timeout(300)
        btn = "button.cv-btn-primary:has-text('Export')" if pg.locator("button.cv-btn-primary:has-text('Export') >> visible=true").count() else ok_button()
        if pg.locator(btn + " >> visible=true").count():
            s.snap(0.3); s.click_on(btn, sec=0.4, after=0.2)
    path = f"{fpconfig.REC}/{NAME}/lotus.psd"
    dl.value.save_as(path)
    s.cut("saved lotus.psd", settle=500)
    s.mark("saved", file=path)
    s.snap(0.4)
    open_file(pg, path)
    clear_toasts(pg)
    s.cut("opened lotus.psd", settle=800)
    s.snap(1.4)
    return s


def c13(pg):
    """600 megapixels: File > New, 30,000 by 20,000 typed into the real dialog, Create; the status bar reads the size and
    the memory formvis holds. (A brush stroke across it takes minutes per dab on this CPU-only machine, so the take
    stops at the open document.)"""
    s = Shot(pg, NAME)
    s.cursor(x=1100, y=640).snap(0.5)
    menu(s, ["File", "New Canvas..."], after=0.3)
    pg.wait_for_timeout(800); s.snap(0.2)
    # unlink width and height first (the chain between them)
    lk = pg.evaluate("""(() => { const d = [...document.querySelectorAll('.cv-dialog')].filter(x => x.offsetParent).pop();
      const w = d.querySelector("input[aria-label='Width']"); const all = [...d.querySelectorAll('input, button')]; const b = all[all.indexOf(w) + 1];
      const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()""")
    for lab, val in (("Name", "Storefront 600 MP"), ("@link", None), ("Width", "30000"), ("Height", "20000")):
        if lab == "@link":
            s.click(*lk, sec=0.4, after=0.2, label="unlink width and height")
            continue
        x, y = s.at(f".cv-dialog input[aria-label={json.dumps(lab)}]")
        s.move(x, y, sec=0.45)
        s.ring = len(s.frames)
        pg.mouse.click(x, y, click_count=3)   # a triple click selects the field's text
        s.mark("click", x=round(x, 1), y=round(y, 1), label=f"{lab} field")
        s.snap(); s.snap()
        s.cursor("beam")
        s.type(val, frames_per_char=2)
        s.cursor("arrow")
        s.hold(0.15)
    s.hold(0.3)
    s.click_on(".cv-dialog button:text-is('Create')", sec=0.5, after=0)
    s.cut("created", settle=2000); clear_toasts(pg)
    s.snap(0.4)
    # the size, as the status bar reads it
    x, y = pg.evaluate("(() => { const r = document.querySelector('.cv-st-dims').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
    s.mark("status", text=pg.evaluate("document.querySelector('.cv-st-dims').textContent + ' | ' + document.querySelector('.cv-st-mem').textContent"))
    s.move(x + 60, y - 40, sec=0.6)
    s.hold(1.6)
    return s


CARDS = {"C1": c1, "C2": c2, "C3": c3, "C4": c4, "C5": c5, "C7": c7, "C8": c8, "C9": c9, "C10": c10, "C11": c11, "C12": c12, "C13": c13}

with sync_playwright() as p:
    b, ctx, pg = boot2(p, scale=SCALE)
    s = CARDS[CARD](pg)
    s.save()
    print(NAME, len(s.frames), "frames", round(s.t, 2), "s", "errors:", pg.errs[:3])
    b.close()
