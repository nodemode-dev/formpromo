import threading, json, time, urllib.request
from lib import *
EP="http://127.0.0.1:8190/mcp"; rid=[0]; log=[]
def rpc(m,p=None):
    rid[0]+=1; i=rid[0]
    r=urllib.request.Request(EP,data=json.dumps({"jsonrpc":"2.0","id":i,"method":m,"params":p or {}}).encode(),headers={"Content-Type":"application/json","Accept":"application/json"})
    return json.loads(urllib.request.urlopen(r,timeout=900).read())
T0=[None]
def call(n,a={},tag=""):
    t=time.time(); r=rpc("tools/call",{"name":n,"arguments":a})["result"]; txt=" ".join(c.get("text","") for c in r["content"] if c["type"]=="text")
    log.append((tag or n, round(t-(T0[0] or t),1), round(time.time()-t,1), r.get("isError"), txt[:120]))
def long():
    rpc("initialize",{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"x","version":"0"}})
    call("open_file",{"path":A+"/remove-bkgd_/pexels-markusspiske-1679719.jpg"})
    T0[0]=time.time()
    call("apply_filter",{"kind":"motionBlur","settings":{"angle":20,"distance":70}},"long filter")
def second():
    while T0[0] is None: time.sleep(0.2)
    time.sleep(45); call("get_document",{},"get_document sent at +45 s")
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    t1=threading.Thread(target=long); t2=threading.Thread(target=second); t1.start(); t2.start()
    while t1.is_alive() or t2.is_alive():
        a=pg.locator("button:text-is('Allow') >> visible=true")
        if a.count(): a.first.click()
        pg.wait_for_timeout(500)
    b.close()
for l in log: print(l)
