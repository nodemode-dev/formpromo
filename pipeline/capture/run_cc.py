import subprocess, threading, json, time, sys
from lib import *
import fpconfig
OUTDIR = sys.argv[1]
PROMPT = open(sys.argv[2]).read().strip()
events=[]; t0=[None]
def run():
    argv,env=fpconfig.claude(["-p","--mcp-config",f"{fpconfig.CAPTURE}/cc/mcp.json","--allowedTools","mcp__formvis__*",
        "--output-format","stream-json","--verbose"])
    p=subprocess.Popen(argv,cwd=f"{fpconfig.CAPTURE}/cc",env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding="utf-8",errors="replace")
    p.stdin.write(PROMPT); p.stdin.close()
    t0[0]=time.time()
    for line in p.stdout:
        try: ev=json.loads(line); ev["_t"]=round(time.time()-t0[0],2); events.append(ev)
        except Exception: events.append({"raw":line[:300],"_t":round(time.time()-t0[0],2)})
    p.wait()
with sync_playwright() as pw:
    b,ctx,pg=boot(pw)
    th=threading.Thread(target=run); th.start(); k=0; last=0
    while th.is_alive():
        pg.wait_for_timeout(250)
        a=pg.locator("button:text-is('Allow') >> visible=true")
        if a.count(): a.first.click()
        if t0[0] and time.time()-last>2.0:
            last=time.time(); pg.screenshot(path=f"{OUTDIR}/w_{k:04d}_{last-t0[0]:07.2f}.jpg",type="jpeg",quality=80); k+=1
    pg.wait_for_timeout(2000)
    pg.screenshot(path=f"{OUTDIR}/final.png")
    vis=pg.locator(".cv-dialog >> visible=true"); print("visible dialogs at end:",[vis.nth(i).inner_text()[:50] for i in range(vis.count())])
    print("layers:", pg.evaluate("window.formvis.engine.current ? window.formvis.engine.current.doc.layers.map(l=>[l.name,!!l.mask,l.kind||'']) : null"))
    b.close()
json.dump(events,open(f"{OUTDIR}/events.json","w"),indent=1)
for ev in events:
    if ev.get("type")=="assistant":
        for c in ev["message"]["content"]:
            if c["type"]=="tool_use": print(ev["_t"],"TOOL",c["name"].replace("mcp__formvis__",""),json.dumps(c["input"])[:150])
            elif c["type"]=="text": print(ev["_t"],"TEXT",c["text"][:220].replace("\n"," "))
    elif ev.get("type")=="user":
        for c in ev["message"]["content"]:
            if c.get("type")=="tool_result" and c.get("is_error"): print(ev["_t"],"  ERR",str(c.get("content"))[:200])
    elif ev.get("type")=="result": print("RESULT",ev.get("subtype"),ev.get("duration_ms"),"ms")
    elif "raw" in ev and "stdin" not in ev["raw"]: print("RAW",ev["raw"])
