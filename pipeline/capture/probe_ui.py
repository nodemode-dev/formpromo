"""Dump the controls of the panels and dialogs the cards use, with a screenshot each (scale 1)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib2 import *
import fpconfig
OUT = f"{fpconfig.CAPTURE}/survey/ui/"
os.makedirs(OUT, exist_ok=True)
DUMP = """(root) => { const r = root ? document.querySelector(root) : document; const out = [];
  for (const e of (r || document).querySelectorAll('button, input, select, textarea, [role=menuitem], [role=tab], label, .cv-layer-row, [class*=layer-row], [class*=eye]')) {
    if (!e.offsetParent) continue; const b = e.getBoundingClientRect(); if (b.width < 2) continue;
    out.push([e.tagName, (e.className || '').toString().slice(0, 50), (e.getAttribute('aria-label') || e.title || e.textContent || e.value || e.placeholder || '').trim().slice(0, 40), Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]); }
  return out; }"""
def dump(pg, name, root=None):
    pg.wait_for_timeout(700)
    pg.screenshot(path=OUT + name + ".png")
    items = pg.evaluate(DUMP, root)
    open(OUT + name + ".json", "w").write(json.dumps(items))
    print("==", name, len(items))
which = sys.argv[1:]
with sync_playwright() as p:
    b, ctx, pg = boot2(p, scale=1)
    S = A + "/platform-storytelling-visuals_/"
    if "layers" in which:
        open_file(pg, S + "pexels-eberhardgross-1287083.jpg")
        dump(pg, "layers", ".cv-layers")
        run(pg, "new-adj-curves"); dump(pg, "curves")
        run(pg, "new-adj-gradientMap"); dump(pg, "gradientmap")
    if "gmap" in which:
        open_file(pg, S + "pexels-eberhardgross-1287083.jpg")
        run(pg, "new-adj-gradientMap"); dump(pg, "gradientmap")
    if "c2" in which:
        open_file(pg, A + "/remove-bkgd_/pexels-cottonbro-7170768-org.jpg")
        run(pg, "remove-bg"); pg.wait_for_selector("button.cv-btn-primary:has-text('OK') >> visible=true", timeout=60000); dump(pg, "removebg")
    if "style" in which:
        open_file(pg, A + "/layer-effects_/55C5002A-4C75-4929-854C-C9C4724655DD.png")
        run(pg, "layer-style"); dump(pg, "layerstyle")
    if "type" in which:
        open_file(pg, S + "pexels-myatezhny39-30171530.jpg")
        pg.keyboard.press("t"); pg.mouse.click(600, 500); pg.keyboard.type("Golden hour."); pg.wait_for_timeout(500)
        dump(pg, "type")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(500); run(pg, "warp-text"); dump(pg, "warptext")
    if "remove" in which:
        open_file(pg, S + "pexels-darya-grey_owl-132130036-29264872.jpg")
        print(pg.evaluate("window.formvis.engine.tool"), pg.evaluate("[...document.querySelectorAll('.cv-rail button')].map(b => b.title || b.getAttribute('aria-label')).join(' | ')"))
    if "film" in which:
        open_file(pg, S + "pexels-lusaya-401107.jpg")
        run(pg, "new-adj-halation"); dump(pg, "halation")
        run(pg, "new-adj-grain"); dump(pg, "grain")
        run(pg, "film-leak"); dump(pg, "filmleak")
    if "liquify" in which:
        open_file(pg, A + "/layer-effects_/40BEEA8A-D6E9-4654-8B5F-7A9DE7CAC9AB.png")
        run(pg, "filter-liquify"); dump(pg, "liquify")
    if "neural" in which:
        open_file(pg, S + "pexels-lebele-10255956.jpg")
        run(pg, "filter-neural"); dump(pg, "neural")
    if "timeline" in which:
        from docs import build_opener
        build_opener(pg, timeline=True, seconds=8)
        dump(pg, "timeline")
        run(pg, "render-video"); dump(pg, "rendervideo")
    print(pg.errs[:3])
    b.close()
