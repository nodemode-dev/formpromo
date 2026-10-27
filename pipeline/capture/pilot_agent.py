import threading, json, time, urllib.request, base64
from lib import *
import fpconfig
EP="http://127.0.0.1:8190/mcp"
rid=[0]; log=[]
def rpc(method, params=None):
    rid[0]+=1
    req=urllib.request.Request(EP,data=json.dumps({"jsonrpc":"2.0","id":rid[0],"method":method,"params":params or {}}).encode(),headers={"Content-Type":"application/json","Accept":"application/json, text/event-stream"})
    return json.loads(urllib.request.urlopen(req,timeout=300).read())
def call(name,args={}):
    t=time.time(); r=rpc("tools/call",{"name":name,"arguments":args}); res=r.get("result",{})
    txt=" ".join(c.get("text","") for c in res.get("content",[]) if c.get("type")=="text")
    log.append((name,round(time.time()-t,1),res.get("isError"),txt[:160])); return txt
def doc(): return json.loads(call("get_document"))
def agent():
    rpc("initialize",{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"claude-code","version":"0"}})
    call("open_file",{"path":A+"/remove-bkgd_/pexels-cottonbro-7170768-org.jpg"})
    call("remove_background")
    from PIL import Image; import io
    im=Image.open(A+"/remove-bkgd_/pexels-markusspiske-1679719.jpg").convert("RGB")
    W,H=3500,2333; s=max(W/im.width,H/im.height); im=im.resize((round(im.width*s),round(im.height*s)))
    im=im.crop(((im.width-W)//2,(im.height-H)//2,(im.width-W)//2+W,(im.height-H)//2+H))
    buf=io.BytesIO(); im.save(buf,"JPEG",quality=92)
    call("place_image",{"data":base64.b64encode(buf.getvalue()).decode(),"name":"Light trails"})
    d=doc(); print([ (l["name"],l["id"]) for l in d["layers"]])
    lt=[l for l in d["layers"] if l["name"]=="Light trails"][0]["id"]
    astro=[l for l in d["layers"] if l["name"] in ("Background",) or l["name"].startswith("pexels")][0]["id"]
    print(call("move_layer",{"id":lt,"target":astro,"where":"below"} ))
    call("color_match",{"id":astro,"to":"beneath","amount":0.6})
    call("add_adjustment",{"kind":"halation"})
    call("add_text",{"text":"FORMVIS","x":250,"y":160,"size":420,"color":"#ffffff","bold":True})
    call("add_film_layer",{"kind":"leak","color":"magenta","from":"right"})
    d=doc(); print([l["name"] for l in d["layers"]])
with sync_playwright() as p:
    b,ctx,pg=boot(p)
    th=threading.Thread(target=agent); th.start()
    while th.is_alive():
        pg.wait_for_timeout(400)
        a=pg.locator("button:text-is('Allow') >> visible=true")
        if a.count(): a.first.click()
    pg.wait_for_timeout(2500)
    vis=pg.locator(".cv-dialog >> visible=true")
    print("visible dialogs:", [vis.nth(i).inner_text()[:60] for i in range(vis.count())])
    pg.locator("button:has-text('Cancel') >> visible=true").first.click() if pg.locator("button:has-text('Cancel') >> visible=true").count() else None
    pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/17_agent_poster.png")
    for l in log: print(l)
    print(pg.errs); b.close()
