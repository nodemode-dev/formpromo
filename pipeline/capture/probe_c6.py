from lib2 import *
import fpconfig
with sync_playwright() as p:
    b, ctx, pg = boot(p, scale=1)
    open_file(pg, f"{fpconfig.CAPTURE}/c6/form-city.png")
    view_region(pg, 380, 160, 640, 680)
    pg.keyboard.press("l"); pg.wait_for_timeout(300)
    print("tool", pg.evaluate("window.formvis.engine.tool"), "zoom", pg.evaluate("window.formvis.engine.current.viewport.zoom"))
    print("F top-left", doc_to_page(pg, 442, 187), "marq", doc_to_page(pg, 434, 607), doc_to_page(pg, 563, 636))
    pg.screenshot(path="c6/p1.png")
    # menubar structure
    print(pg.evaluate("""[...document.querySelectorAll('header *, nav *')].filter(e=>e.children.length==0 && /^(File|Edit|Image|Layer|Select|Filter)$/.test(e.textContent.trim())).map(e=>e.tagName+'.'+e.className+' '+e.textContent).slice(0,10)"""))
    b.close()
