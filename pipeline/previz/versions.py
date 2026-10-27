import json, glob
from playwright.sync_api import sync_playwright
import fpconfig
E=f"{fpconfig.AUDIO}/edl"; B=f"{fpconfig.AUDIO}/beds"
col={"S":"#c9c9d6","C":"#f9a15a","A":"#ff6f91","E":"#8fb3ff"}
labels={"master":"2:19 master","c67":"67-second cut","c26":"26-second cut"}
tracks=["graphite-run","open-horizon","precision-velocity","the-snap-point"]
html=["<html><head><meta charset=utf-8><style>body{margin:0;background:#0b0b0e;color:#eee;font-family:Inter,sans-serif;width:2400px}",
".g{padding:26px 60px 10px}.h{font:700 24px Inter;margin-bottom:14px}.r{display:flex;align-items:center;margin:8px 0}.n{width:230px;font:600 16px 'JetBrains Mono',monospace;color:#bbb}",
".bar{position:relative;height:46px;width:2050px;background:#151519;border-radius:6px;overflow:hidden}.s{position:absolute;top:0;height:46px;border-right:1px solid rgba(0,0,0,.6);font:600 12px 'JetBrains Mono',monospace;color:#0b0b0e;display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap}",
".mk{position:absolute;top:-4px;bottom:-4px;width:0;border-left:2px dashed #fff}.ax{position:relative;height:22px;width:2050px;margin-left:230px}.t{position:absolute;font:12px 'JetBrains Mono',monospace;color:#888;transform:translateX(-50%)}",
".lg{padding:6px 60px 26px;font:15px Inter;color:#aaa}.lg i{display:inline-block;width:14px;height:14px;border-radius:3px;margin:0 6px -2px 18px}</style></head><body>"]
for cut in ["master","c67","c26"]:
    html.append(f"<div class=g><div class=h>{labels[cut]}</div>")
    for tr in tracks:
        d=json.load(open(f"{E}/{cut}__{tr}.json")); bed=json.load(open(f"{B}/{cut}__{tr}.json"))
        T=d["frames"]/30; x=lambda s: s/T*2050
        segs="".join(f"<div class=s style='left:{x(s['start'])}px;width:{x(s['end']-s['start'])}px;background:{col[s['shot'][0]]}'>{s['shot'] if s['end']-s['start']>T/70 else ''}</div>" for s in d["shots"])
        m=bed["markers"]; mk="".join(f"<div class=mk style='left:{x(m[k])}px' title={k}></div>" for k in ("drop1","launch") if k in m)
        html.append(f"<div class=r><div class=n>{tr}<br><span style='font-size:12px;color:#777'>{bed['bpm']:.0f} BPM{' · 2 music edits' if bed['splices_at'] and cut=='master' else ''}</span></div><div class=bar>{segs}{mk}</div></div>")
    step={"master":10,"c67":5,"c26":2}[cut]; T={"master":139,"c67":67,"c26":26}[cut]
    html.append("<div class=ax>"+"".join(f"<div class=t style='left:{s/T*2050}px'>{s//60}:{s%60:02d}</div>" for s in range(0,T+1,step))+"</div></div>")
html.append("<div class=lg><i style='background:#c9c9d6'></i>Cold open <i style='background:#f9a15a'></i>Feature cards <i style='background:#ff6f91'></i>AI agents <i style='background:#8fb3ff'></i>Close &nbsp;&nbsp; dashed lines: the first drop (Meet formvis.) and the biggest drop (the agent launches)</div></body></html>")
open(f"{fpconfig.PREVIZ}/versions.html","w").write("".join(html))
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":2400,"height":400}); pg.goto(f"file://{fpconfig.PREVIZ}/versions.html"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{fpconfig.PREVIZ}/versions.png",full_page=True); b.close()
