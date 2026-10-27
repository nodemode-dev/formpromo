import threading, json, time, urllib.request
from lib import *
import fpconfig
EP="http://127.0.0.1:8190/mcp"
rid=[0]; log=[]
def rpc(method, params=None):
    rid[0]+=1
    body=json.dumps({"jsonrpc":"2.0","id":rid[0],"method":method,"params":params or {}}).encode()
    req=urllib.request.Request(EP,data=body,headers={"Content-Type":"application/json","Accept":"application/json, text/event-stream","MCP-Protocol-Version":"2025-11-25"})
    with urllib.request.urlopen(req,timeout=300) as r: txt=r.read().decode()
    return json.loads(txt) if txt.strip().startswith("{") else txt
def call(name,args):
    t=time.time(); r=rpc("tools/call",{"name":name,"arguments":args})
    res=r.get("result",{}) if isinstance(r,dict) else {}
    texts=[c.get("text","")[:300] for c in res.get("content",[]) if c.get("type")=="text"]
    log.append((name,round(time.time()-t,1),res.get("isError"),texts)); return r
def agent():
    print(rpc("initialize",{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"probe","version":"0"}})["result"]["serverInfo"])
    tl=rpc("tools/list"); print("tools",len(tl["result"]["tools"]))
    call("get_document",{})
    call("open_file",{"path":A+"/remove-bkgd_/pexels-cottonbro-7170768-org.jpg"})
    call("get_document",{})
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    th=threading.Thread(target=agent); th.start()
    shot=False
    for i in range(240):
        pg.wait_for_timeout(500)
        allow=pg.locator("button:has-text('Allow') >> visible=true")
        if allow.count():
            pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/15_agent_consent.png"); print("consent shown"); allow.first.click()
        if not th.is_alive(): break
    pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/16_agent_opened.png")
    for l in log: print(l)
    print(pg.errs)
    b.close()
