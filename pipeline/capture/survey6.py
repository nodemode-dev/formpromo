from lib import *
import fpconfig
import time
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    open_file(pg, A+"/remove-bkgd_/pexels-cottonbro-7170768-org.jpg")
    pg.evaluate("window.formvis.commands.run('remove-bg')")
    pg.wait_for_timeout(1200)
    t=time.time()
    pg.locator("button.cv-btn-primary:has-text('OK') >> visible=true").first.click()
    pg.wait_for_function("() => window.formvis.engine.current.doc.layers.some(l=>l.mask)", timeout=120000)
    print("remove-bg secs", round(time.time()-t,1))
    pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/14_removebg_result.png")
    # place light trails below
    print(pg.evaluate("window.formvis.engine.current.doc.layers.map(l=>[l.name,!!l.mask])"))
    b.close()
