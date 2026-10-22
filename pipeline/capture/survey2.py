import json
from lib import *
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    ids=pg.evaluate("[...window.formvis.commands.map.keys()]")
    open("/home/claude/capture/commands.json","w").write(json.dumps(ids))
    print(len(ids))
    open_file(pg, A+"/remove-bkgd_/pexels-cottonbro-7170768-org.jpg")
    pg.screenshot(path="/home/claude/capture/survey/02_doc.png")
    print(pg.evaluate("(()=>{const d=window.formvis.engine.current.doc;return {w:d.width,h:d.height,layers:d.layers.map(l=>l.name)}})()"))
    print(pg.errs)
    b.close()
