import threading, json, time, urllib.request
from lib import *
import fpconfig
EP="http://127.0.0.1:8190/mcp"
rid=[0]
def rpc(method, params=None):
    rid[0]+=1
    req=urllib.request.Request(EP,data=json.dumps({"jsonrpc":"2.0","id":rid[0],"method":method,"params":params or {}}).encode(),headers={"Content-Type":"application/json","Accept":"application/json"})
    return json.loads(urllib.request.urlopen(req,timeout=300).read())
def call(n,a={}):
    r=rpc("tools/call",{"name":n,"arguments":a})["result"]; return " ".join(c.get("text","") for c in r["content"] if c["type"]=="text")
out={}
def agent():
    rpc("initialize",{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"x","version":"0"}})
    call("open_file",{"path":A+"/remove-bkgd_/pexels-cottonbro-7170768-org.jpg"})
    out["rb"]=call("remove_background")
    time.sleep(2)
    out["doc"]=call("get_document")
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    th=threading.Thread(target=agent); th.start()
    while th.is_alive():
        pg.wait_for_timeout(300)
        a=pg.locator("button:text-is('Allow') >> visible=true")
        if a.count(): a.first.click()
    print(out["rb"]); print(out["doc"][:1200])
    print("page layers:",pg.evaluate("window.formvis.engine.current.doc.layers.map(l=>[l.name,!!l.mask])"))
    vis=pg.locator(".cv-dialog >> visible=true"); print("visible dialogs:",[vis.nth(i).inner_text()[:40] for i in range(vis.count())])
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/18_mcp_rb.png")
    b.close()
