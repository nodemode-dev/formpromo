import threading, json, time, urllib.request
from lib import *
EP="http://127.0.0.1:8190/mcp"; rid=[0]; log=[]
def rpc(m,p=None):
    rid[0]+=1
    r=urllib.request.Request(EP,data=json.dumps({"jsonrpc":"2.0","id":rid[0],"method":m,"params":p or {}}).encode(),headers={"Content-Type":"application/json","Accept":"application/json"})
    return json.loads(urllib.request.urlopen(r,timeout=900).read())
def call(n,a={}):
    t=time.time(); r=rpc("tools/call",{"name":n,"arguments":a})["result"]; txt=" ".join(c.get("text","") for c in r["content"] if c["type"]=="text")
    log.append((n,round(time.time()-t,1),r.get("isError"),txt[:140])); return txt
T0=[0]
def agent():
    rpc("initialize",{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"x","version":"0"}})
    call("open_file",{"path":A+"/remove-bkgd_/pexels-markusspiske-1679719.jpg"})
    T0[0]=time.time()
    call("apply_filter",{"kind":"motionBlur","settings":{"angle":20,"distance":160}})
    call("get_document")
probe=[]
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    th=threading.Thread(target=agent); th.start()
    while th.is_alive():
        a=pg.locator("button:text-is('Allow') >> visible=true")
        try:
            if a.count(): a.first.click()
            t=time.time(); pg.evaluate("1"); probe.append((round(time.time()-(T0[0] or time.time()),1), round(time.time()-t,2)))
        except Exception as e: probe.append(("err",str(e)[:60]))
        time.sleep(1)
    b.close()
for l in log: print(l)
slow=[x for x in probe if isinstance(x[1],float) and x[1]>1.0]
print("page evaluate round trips over 1 s during the filter:", slow[:20], "max", max([x[1] for x in probe if isinstance(x[1],float)] or [0]))
