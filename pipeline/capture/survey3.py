import json, sys
from lib import *
import fpconfig
shots=[("layer-style","03_layerstyle"),("new-adj-curves","04_curves"),("filter-liquify","05_liquify"),("generative-fill","06_genfill"),("create-video-timeline","07_timeline"),("assistant","08_assistant"),("settings","09_settings"),("filter-fieldBlur","10_fieldblur"),("help","11_help")]
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    open_file(pg, A+"/platform-storytelling-visuals_/pexels-eberhardgross-1287083.jpg")
    for cmd,name in shots:
        try:
            pg.evaluate(f"window.formvis.commands.run('{cmd}')")
            pg.wait_for_timeout(1500)
            pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/{name}.png")
            pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
            print(cmd,"ok")
        except Exception as e: print(cmd,"ERR",str(e)[:200])
    print(pg.errs)
    b.close()
