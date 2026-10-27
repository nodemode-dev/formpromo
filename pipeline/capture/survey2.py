import json
from lib import *
import fpconfig
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    ids=pg.evaluate("[...window.formvis.commands.map.keys()]")
    open(f"{fpconfig.CAPTURE}/commands.json","w").write(json.dumps(ids))
    print(len(ids))
    open_file(pg, A+"/remove-bkgd_/pexels-cottonbro-7170768-org.jpg")
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/02_doc.png")
    print(pg.evaluate("(()=>{const d=window.formvis.engine.current.doc;return {w:d.width,h:d.height,layers:d.layers.map(l=>l.name)}})()"))
    print(pg.errs)
    b.close()
