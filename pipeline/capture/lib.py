import json
from playwright.sync_api import sync_playwright
import fpconfig
A=f"{fpconfig.SRC}/assets/promo-assets_"
ARGS=["--no-sandbox","--enable-unsafe-webgpu","--enable-unsafe-swiftshader","--use-webgpu-adapter=swiftshader","--window-size=1920,1080"]
def boot(p, w=1920, h=1080, video=None, scale=1):
    b=p.chromium.launch(args=ARGS)
    kw=dict(viewport={"width":w,"height":h}, device_scale_factor=scale)
    if video: kw.update(record_video_dir=video, record_video_size={"width":w,"height":h})
    ctx=b.new_context(**kw)
    pg=ctx.new_page(); pg.errs=[]
    pg.on("pageerror",lambda e: pg.errs.append(str(e)))
    pg.goto("http://127.0.0.1:5190/")
    pg.wait_for_function("window.formvis && window.formvis.engine",timeout=60000)
    pg.wait_for_timeout(800)
    return b,ctx,pg
def open_file(pg, path, name=None):
    n=pg.evaluate("window.formvis.engine.docs ? window.formvis.engine.docs.length : 0")
    pg.locator("input[data-role='import-images']").set_input_files(path)
    for _ in range(20):
        btn=pg.locator("button:has-text('Convert to Working Space')")
        if btn.count() and btn.first.is_visible():
            btn.first.click(); break
        if pg.evaluate("!!(window.formvis.engine.current && window.formvis.engine.current.doc.layers.length)"): 
            pg.wait_for_timeout(300)
            if not pg.locator("button:has-text('Convert to Working Space')").count(): break
        pg.wait_for_timeout(250)
    pg.wait_for_function("() => window.formvis.engine.current && window.formvis.engine.current.doc.layers.length>0", timeout=30000)
    pg.wait_for_timeout(1200)
