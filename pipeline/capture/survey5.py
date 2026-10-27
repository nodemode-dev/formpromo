from lib import *
import fpconfig
import time
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    open_file(pg, A+"/remove-bkgd_/pexels-cottonbro-7170768-org.jpg")
    pg.evaluate("window.formvis.commands.run('remove-bg')")
    pg.wait_for_timeout(2000)
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/13_removebg_dialog.png")
    d=pg.locator("[role=dialog]")
    print(d.last.inner_text()[:1500] if d.count() else "no dialog")
    b.close()
