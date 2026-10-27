import threading, json, time, urllib.request
from lib import *
import fpconfig
EP="http://127.0.0.1:8190/mcp"; rid=[0]
def rpc(m,p=None):
    rid[0]+=1
    r=urllib.request.Request(EP,data=json.dumps({"jsonrpc":"2.0","id":rid[0],"method":m,"params":p or {}}).encode(),headers={"Content-Type":"application/json","Accept":"application/json"})
    return json.loads(urllib.request.urlopen(r,timeout=300).read())
def call(n,a={}):
    r=rpc("tools/call",{"name":n,"arguments":a})["result"]; return " ".join(c.get("text","") for c in r["content"] if c["type"]=="text")
def sel_copy(pg,x,y,w,h):
    pg.evaluate(f"""async () => {{ const E = await import('/src/engine/index.ts'); window.formvis.engine.applySelection(E.SelectionMask.cropped({x},{y},{w},{h}, new Uint8Array({w}*{h}).fill(255)), 'replace', 'Rect'); }}""")
    pg.evaluate("window.formvis.commands.run('copy')"); pg.wait_for_timeout(400)
    pg.evaluate("window.formvis.commands.run('paste')"); pg.wait_for_timeout(800)
    pg.evaluate("window.formvis.commands.run('deselect')"); pg.wait_for_timeout(300)
with sync_playwright() as p:
    b,ctx,pg=boot(p,scale=2)
    open_file(pg, A+"/MAIN-OPENER_/photon-studio-is-dead_v3.png")
    sel_copy(pg,2280,1340,2040,840)
    pg.evaluate("window.formvis.engine.select && 0")
    sel_copy(pg,4640,2200,2080,2280)
    names=pg.evaluate("window.formvis.engine.current.doc.layers.map(l=>l.name)"); print(names)
    out={}
    def agent():
        rpc("initialize",{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"x","version":"0"}})
        d=json.loads(call("get_document")); ids=[l["id"] for l in d["layers"]]
        call("set_layer",{"id":ids[0],"name":"Corridor"})
        call("set_layer",{"id":ids[1],"name":"Neon · PHOTON STUDIO IS DEAD"})
        call("set_layer",{"id":ids[2],"name":"Mural · FORM VIS","active":True})
        out["d"]=call("get_document")
    th=threading.Thread(target=agent); th.start()
    while th.is_alive():
        pg.wait_for_timeout(300)
        a=pg.locator("button:text-is('Allow') >> visible=true")
        if a.count(): a.first.click()
    pg.evaluate("window.formvis.commands.run('fit')"); pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/30_opener_in_formvis_4k.png")
    print(json.loads(out["d"])["layers"])
    b.close()
