"""Act III, one take: a real Claude Code session drives formvis over MCP while the window is recorded in 4K.
A3: the consent dialog appears on the agent's first call; the cursor clicks Allow (frame-stepped, the agent waits).
A5: the session runs in real time; frames are captured as fast as 4K allows, each holding for the real time it covered.
A6: Window > History, then Cmd Z steps back one and Cmd Shift Z forward again.
The session's stream-json log (every tool call, timed) is saved beside the frames for the terminal panel in the edit."""
import json, os, subprocess, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lib2 import *
import fpconfig

SCALE = int(sys.argv[1]) if len(sys.argv) > 1 else 2
NAME = sys.argv[2] if len(sys.argv) > 2 else "A3-A6_agent"
EXPORTS = sys.argv[3] if len(sys.argv) > 3 else f"{fpconfig.CAPTURE}/exports_take"
os.makedirs(EXPORTS, exist_ok=True)
for f in os.listdir(EXPORTS):
    os.remove(os.path.join(EXPORTS, f))
R = f"{fpconfig.SRC}/assets/promo-assets_/remove-bkgd_/"
BRIEF = (f"In formvis, make a launch poster from {R}pexels-cottonbro-7170768-org.jpg: cut the astronaut out, put her on the "
         f"light-trails road from {R}pexels-markusspiske-1679719.jpg, match her light to the scene, add the headline FORMVIS "
         f"and a magenta light leak, fade the headline in over the first second on a short timeline, then export the poster "
         f"for Instagram (1:1), X (16:9) and Stories (9:16) into {EXPORTS}. Keep every step editable.")

events, t0 = [], [None]


def session():
    p = subprocess.Popen(["claude", "-p", BRIEF, "--mcp-config", f"{fpconfig.CAPTURE}/cc/mcp.json", "--allowedTools", "mcp__formvis__*",
                          "--output-format", "stream-json", "--verbose"], cwd=f"{fpconfig.CAPTURE}/cc", stdin=subprocess.DEVNULL,
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    t0[0] = time.time()
    for line in p.stdout:
        try:
            ev = json.loads(line); ev["_t"] = round(time.time() - t0[0], 3); ev["_wall"] = time.time(); events.append(ev)
        except Exception:
            events.append({"raw": line[:300], "_t": round(time.time() - t0[0], 3), "_wall": time.time()})
    p.wait()


with sync_playwright() as pw:
    b, ctx, pg = boot2(pw, scale=SCALE)
    s = Shot(pg, NAME)
    s.cursor(x=1180, y=640).snap(0.6)
    th = threading.Thread(target=session, daemon=True)
    th.start()
    allow = "button:text-is('Allow') >> visible=true"
    while not pg.locator(allow).count():
        pg.wait_for_timeout(200)
    s.mark("consent", wall=time.time(), session_t=round(time.time() - (t0[0] or time.time()), 3))
    pg.wait_for_timeout(400)
    s.snap(1.2)
    x, y = s.at("button:text-is('Allow')")
    s.move(x - 140, y - 60, sec=0.7)
    s.hold(0.5)
    s.move(x, y, sec=0.5)
    s.click(after=0.2, label="Allow")
    s.cursor(x=x, y=y)
    s.mark("allowed", wall=time.time())
    s.cursor("none")
    start = time.time()
    s.mark("session", wall=start)
    s.realtime(900, label="the agent at work", done=lambda: not th.is_alive())
    s.mark("session_end", wall=time.time(), real_s=round(time.time() - start, 2))
    th.join(timeout=5)
    pg.wait_for_timeout(1500)
    s.snap(1.0)
    # A6: the History panel, one step back and forward again
    s.cursor("arrow", x=1300, y=600)
    try:
        s.key("Meta+0", cap="Cmd 0", after=0.6)
        if not pg.locator(".cv-history-toggle >> visible=true").count():
            menu(s, ["Window", "History"], after=0.5)
        if pg.locator(".cv-history-toggle[aria-expanded='false'] >> visible=true").count():
            s.click_on(".cv-history-toggle", sec=0.7, after=0.6, label="History")
        s.snap(0.5)
        s.key("Meta+z", cap="Cmd Z", after=1.0)
        s.key("Meta+Shift+z", cap="Shift Cmd Z", after=1.2)
    except Exception as ex:
        s.mark("a6_failed", error=str(ex)[:200])
        print("A6 failed:", ex)
    layers = pg.evaluate("window.formvis.engine.current ? window.formvis.engine.current.doc.layers.map(l => [l.name, !!l.mask]) : null")
    s.save(brief=BRIEF, session_t0_wall=t0[0], layers=layers, exports=sorted(os.listdir(EXPORTS)))
    print(NAME, len(s.frames), "frames", round(s.t, 1), "s;", "layers", layers, "exports", sorted(os.listdir(EXPORTS)), pg.errs[:3])
    b.close()

json.dump(events, open(f"{fpconfig.REC}/{NAME}/session.json", "w"), indent=1)
for ev in events:
    if ev.get("type") == "assistant":
        for c in ev["message"]["content"]:
            if c["type"] == "tool_use": print(ev["_t"], "TOOL", c["name"].replace("mcp__formvis__", ""), json.dumps(c["input"])[:120])
            elif c["type"] == "text": print(ev["_t"], "TEXT", c["text"][:200].replace("\n", " "))
    elif ev.get("type") == "result":
        print("RESULT", ev.get("subtype"), ev.get("duration_ms"), "ms")
