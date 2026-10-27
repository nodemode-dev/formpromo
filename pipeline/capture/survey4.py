from lib import *
import fpconfig
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    open_file(pg, A+"/platform-storytelling-visuals_/pexels-eberhardgross-1287083.jpg")
    for cmd,name,wait in [("filter-liquify","05_liquify",4000),("filter-fieldBlur","10_fieldblur",4000),("generative-fill","06_genfill",2500)]:
        pg.evaluate(f"window.formvis.commands.run('{cmd}')")
        pg.wait_for_timeout(wait)
        pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/{name}.png")
        # close any dialog via Cancel button
        for sel in ["button:has-text('Cancel')","button:has-text('Close')"]:
            loc=pg.locator(sel)
            if loc.count(): 
                try: loc.last.click(timeout=1500)
                except Exception: pass
        pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    pg.evaluate("window.formvis.commands.run('settings')"); pg.wait_for_timeout(800)
    pg.locator("text=Plugins").last.click(); pg.wait_for_timeout(1000)
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/12_prefs_plugins.png")
    print(pg.locator(".dialog, [role=dialog]").last.inner_text()[:3000])
    print(pg.errs)
    b.close()
