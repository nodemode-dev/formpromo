import subprocess, threading, json, time
from lib import *
import fpconfig
PROMPT=(f"Open {fpconfig.SRC}/assets/promo-assets_/remove-bkgd_/pexels-cottonbro-7170768-org.jpg in formvis. "
        "Then add the headline FORMVIS in large white bold text across the top, and a magenta light leak from the right. Keep every step editable.")
events=[]
def run():
    argv,env=fpconfig.claude(["-p","--mcp-config",f"{fpconfig.CAPTURE}/cc/mcp_shim.json","--allowedTools","mcp__formvis__*",
        "--output-format","stream-json","--verbose"])
    p=subprocess.Popen(argv,cwd=f"{fpconfig.CAPTURE}/cc",env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding="utf-8",errors="replace")
    p.stdin.write(PROMPT); p.stdin.close()
    t0=time.time()
    for line in p.stdout:
        try: ev=json.loads(line); ev["_t"]=round(time.time()-t0,2); events.append(ev)
        except Exception: events.append({"raw":line[:200]})
    p.wait()
with sync_playwright() as pw:
    b,ctx,pg=boot(pw)
    th=threading.Thread(target=run); th.start()
    while th.is_alive():
        pg.wait_for_timeout(300)
        a=pg.locator("button:text-is('Allow') >> visible=true")
        if a.count(): a.first.click()
    pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{fpconfig.CAPTURE}/survey/21_claude_code_result_shim.png")
    b.close()
json.dump(events,open(f"{fpconfig.CAPTURE}/cc/events.json","w"),indent=1)
for ev in events:
    if ev.get("type")=="assistant":
        for c in ev["message"]["content"]:
            if c["type"]=="tool_use": print(ev["_t"],"TOOL",c["name"],json.dumps(c["input"])[:160])
            elif c["type"]=="text": print(ev["_t"],"TEXT",c["text"][:200])
    elif ev.get("type")=="result": print("RESULT",ev.get("subtype"),ev.get("duration_ms"),str(ev.get("result"))[:300])
    elif "raw" in ev: print("RAW",ev["raw"])
