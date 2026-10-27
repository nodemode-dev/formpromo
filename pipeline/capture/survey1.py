import sys, json
from playwright.sync_api import sync_playwright
import fpconfig
OUT=f"{fpconfig.CAPTURE}/survey"
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox","--enable-unsafe-webgpu","--enable-unsafe-swiftshader","--use-webgpu-adapter=swiftshader"])
    ctx=b.new_context(viewport={"width":1920,"height":1080})
    pg=ctx.new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:5190/")
    pg.wait_for_function("window.formvis && window.formvis.engine",timeout=60000)
    pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{OUT}/01_home.png")
    cmds=pg.evaluate("""(()=>{const c=window.formvis.commands; return Object.keys(c).concat(c.list?c.list().map(x=>x.id||x):[]).slice(0,40)})()""")
    print(json.dumps(cmds)[:2000])
    print("errors",errs)
    b.close()
