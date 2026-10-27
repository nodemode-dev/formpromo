"""C14 "And everything else.": 4K stills of features the cards do not show, each the real window with the feature open.
usage: wall.py [scale]"""
import base64, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib2 import *
import fpconfig

SCALE = int(sys.argv[1]) if len(sys.argv) > 1 else 2
OUT = f"{fpconfig.REC}/C14_wall"
os.makedirs(OUT, exist_ok=True)
S = A + "/platform-storytelling-visuals_/"
FX = A + "/layer-effects_/"

# (name, plate, layer name, commands to run, settle ms, note)
WALL = [
    ("01_cmyk-channels", S + "pexels-lusaya-401107.jpg", "Bulbs", ["mode-cmyk", "@ok", "@channels"], 2500, "Image > Mode > CMYK Color, Channels panel"),
    ("02_lab", S + "pexels-lebele-10255956.jpg", "Lamppost", ["mode-lab", "@ok", "@channels"], 2500, "Lab Color"),
    ("03_hdr-32bit", S + "pexels-mikitayo-16566081.jpg", "Storefront", ["depth-32"], 3000, "32 bits per channel"),
    ("04_vanishing-point", S + "pexels-myatezhny39-30171530.jpg", "Street", ["filter-vanishing-point"], 2500, "Filter > Vanishing Point"),
    ("05_perspective-warp", S + "pexels-mikitayo-16566081.jpg", "Storefront", ["perspective-warp"], 2000, "Edit > Perspective Warp"),
    ("06_puppet-warp", FX + "40BEEA8A-D6E9-4654-8B5F-7A9DE7CAC9AB.png", "Portrait", ["puppet-warp"], 2000, "Edit > Puppet Warp"),
    ("07_place-3d", S + "pexels-james-lee-932763-2017021.jpg", "Lotus", ["@place3d"], 4000, "File > Place 3D Model (a torus made for the shot)"),
    ("08_content-aware-scale", S + "pexels-myatezhny39-30171530.jpg", "Street", ["content-aware-scale"], 2000, "Image > Content-Aware Scale"),
    ("09_actions", S + "pexels-lusaya-401107.jpg", "Bulbs", ["actions"], 1500, "File > Automate > Actions"),
    ("11_plugins", S + "pexels-eberhardgross-1287083.jpg", "Forest", ["manage-plugins"], 1500, "Plugins > Manage Plugins"),
    ("12_comfyui", S + "pexels-eberhardgross-1287083.jpg", "Forest", ["comfyui-run"], 1500, "File > Run a ComfyUI workflow"),
    ("13_send-nodemode", S + "pexels-james-lee-932763-2017021.jpg", "Lotus", ["send-nodemode"], 1500, "File > Send to NodeMode"),
    ("14_develop", S + "pexels-darya-grey_owl-132130036-29264872.jpg", "Pumpkins", ["filter-develop"], 3000, "Filter > Develop"),
    ("15_blur-gallery", S + "pexels-lebele-10255956.jpg", "Lamppost", ["filter-fieldBlur"], 3000, "Blur Gallery, Field Blur"),
    ("16_help", S + "pexels-james-lee-932763-2017021.jpg", "Lotus", ["help"], 1500, "Help"),
    ("17_assistant", S + "pexels-james-lee-932763-2017021.jpg", "Lotus", ["assistant"], 1500, "Window > Assistant"),
    ("18_colour-range", S + "pexels-lusaya-401107.jpg", "Bulbs", ["color-range"], 2000, "Select > Color Range"),
]
only = set(sys.argv[2:])


def shot(pg, path):
    cdp = pg.context.new_cdp_session(pg)
    d = cdp.send("Page.captureScreenshot", {"format": "png", "clip": {"x": 0, "y": 0, "width": 1920, "height": 1080, "scale": SCALE}})["data"]
    open(path, "wb").write(base64.b64decode(d))
    cdp.detach()


log = []
with sync_playwright() as p:
    for name, plate, layer, cmds, settle, note in WALL:
        if only and name not in only:
            continue
        b, ctx, pg = boot2(p, scale=SCALE)
        try:
            prep(pg, plate, layer)
            for c in cmds:
                if c == "@ok":
                    okb = pg.locator("button.cv-btn-primary:has-text('OK') >> visible=true")
                    if okb.count():
                        okb.last.click()
                    pg.wait_for_function("!window.formvis.engine.busy", timeout=300_000)
                elif c == "@channels":
                    pg.locator(".cv-group-tab:text-is('Channels') >> visible=true").first.click()
                elif c == "@place3d":
                    pg.locator("input[data-role='place-3d']").set_input_files(f"{fpconfig.CAPTURE}/assets3d/torus.glb")
                else:
                    run(pg, c)
                pg.wait_for_timeout(settle)
            pg.evaluate("window.__cur = window.__cur")
            shot(pg, f"{OUT}/{name}.png")
            dialogs = pg.evaluate("[...document.querySelectorAll('.cv-dialog')].filter(d => d.offsetParent).map(d => (d.querySelector('h2, .cv-dialog-title, header') || d).textContent.trim().slice(0, 40))")
            log.append({"still": name, "note": note, "commands": cmds, "dialogs": dialogs, "errors": pg.errs[:2]})
            print(name, dialogs, pg.errs[:2], flush=True)
        except Exception as ex:
            log.append({"still": name, "note": note, "error": str(ex)[:200]})
            print(name, "FAILED", str(ex)[:200], flush=True)
        b.close()
old = json.load(open(f"{OUT}/wall.json")) if os.path.exists(f"{OUT}/wall.json") else []
merged = {x["still"]: x for x in old}
merged.update({x["still"]: x for x in log})
json.dump(sorted(merged.values(), key=lambda x: x["still"]), open(f"{OUT}/wall.json", "w"), indent=1)
