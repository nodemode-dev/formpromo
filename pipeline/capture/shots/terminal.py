"""The terminal panel for the agent act, drawn from the real session log: one transparent 2x still per state (the brief
typing in, then each tool call and its real result as they arrived), each stamped with its session time, so the
edit can lay it beside the window footage at any speed. usage: terminal.py SESSION_JSON OUT_NAME [a2]"""
import base64, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from playwright.sync_api import sync_playwright
import fpconfig

SRC, NAME = sys.argv[1], sys.argv[2]
MODE = sys.argv[3] if len(sys.argv) > 3 else "a5"
OUT = f"{fpconfig.REC}/{NAME}"
os.makedirs(f"{OUT}/f", exist_ok=True)
for f in os.listdir(f"{OUT}/f"):
    os.remove(f"{OUT}/f/{f}")
W, H = (1100, 420) if MODE == "a2" else (860, 1000)


def short(v):
    v = re.sub(re.escape(fpconfig.SRC) + r"/assets/promo-assets_/remove-bkgd_/", "~/promo/", str(v))
    v = re.sub(re.escape(fpconfig.CAPTURE) + r"/exports\w*/?", "~/exports/", v)
    return v


def args_of(inp):
    if not inp:
        return "()"
    parts = []
    for k, v in inp.items():
        v = short(v)
        if isinstance(inp[k], str) and len(v) > 46:
            v = v[:43] + "..."
        parts.append(f"{k}: {json.dumps(v) if isinstance(inp[k], str) else v}")
    s = ", ".join(parts)
    return f"({s if len(s) < 120 else s[:117] + '...'})"


def say(t):
    t = short(t.strip().splitlines()[0]).replace("`", "")
    if len(t) <= 200:
        return t
    cut = max(t.rfind(". ", 0, 200), t.rfind("; ", 0, 200))
    return t[:cut + 1] if cut > 60 else t[:197] + "..."


def result_text(c):
    cont = c.get("content")
    if isinstance(cont, list):
        if any(isinstance(x, dict) and x.get("type") == "image" for x in cont):
            return "[image of the canvas]"
        cont = " ".join(x.get("text", "") for x in cont if isinstance(x, dict))
    t = short((cont or "").strip().splitlines()[0] if cont else "")
    if t.startswith("[Image") or "tool-results" in t:
        return "[image of the canvas]"
    return t if len(t) < 96 else t[:93] + "..."


states = []   # (session time, items)
if MODE == "a2":
    lines = open(SRC).read().rstrip("\n").split("\n")
    items, t = [], 0.0
    for ln in lines:
        if ln.startswith("$ "):
            cmd = ln[2:]
            for k in range(0, len(cmd) + 1, 3):
                states.append((t, items + [{"kind": "sh", "text": cmd[:k], "caret": True}])); t += 0.05
            items = items + [{"kind": "sh", "text": cmd}]
            states.append((t, list(items))); t += 0.5
        else:
            items = items + [{"kind": "out", "text": ln}] if ln.strip() else items
            states.append((t, list(items))); t += 0.25
else:
    ev = json.load(open(SRC))
    meta = json.load(open(os.path.join(os.path.dirname(SRC), "shot.json")))
    brief = short(meta["brief"])
    for k in range(0, len(brief) + 1, 12):
        states.append((round(k / len(brief) * 1.5, 3), [{"kind": "prompt", "text": brief[:k], "caret": True}]))
    items = [{"kind": "prompt", "text": brief}]
    states.append((1.6, list(items)))
    pending = {}
    for e in ev:
        t = e.get("_t", 0)
        if e.get("type") == "assistant":
            for c in e["message"]["content"]:
                if c["type"] == "tool_use":
                    n = c["name"]
                    if n.startswith("mcp__formvis__"):
                        items = items + [{"kind": "tool", "name": n.replace("mcp__formvis__", ""), "args": args_of(c["input"])}]
                        pending[c["id"]] = True
                        states.append((t, list(items)))
                    elif n == "SendUserMessage":
                        items = items + [{"kind": "say", "text": say(c["input"].get("message", ""))}]
                        states.append((t, list(items)))
                elif c["type"] == "text" and c["text"].strip():
                    items = items + [{"kind": "say", "text": say(c["text"])}]
                    states.append((t, list(items)))
        elif e.get("type") == "user":
            for c in e["message"]["content"]:
                if c.get("type") == "tool_result" and pending.pop(c.get("tool_use_id"), None):
                    items = items + [{"kind": "res", "text": result_text(c)}]
                    states.append((t, list(items)))
        elif e.get("type") == "result":
            states.append((t, list(items)))

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": W + 40, "height": H + 40}, device_scale_factor=2)
    pg.goto(f"file://{fpconfig.CAPTURE}/term/term.html")
    pg.evaluate(f"document.fonts.ready.then(() => 0)")
    pg.evaluate(f"window.size({W}, {H})")
    if MODE == "a2":
        pg.add_style_tag(content=".body { justify-content: flex-start; }")
    pg.wait_for_timeout(500)
    cdp = pg.context.new_cdp_session(pg)
    cdp.send("Emulation.setDefaultBackgroundColorOverride", {"color": {"r": 0, "g": 0, "b": 0, "a": 0}})
    frames = []
    for i, (t, items) in enumerate(states):
        pg.evaluate("(items) => window.draw(items)", items)
        d = cdp.send("Page.captureScreenshot", {"format": "png", "clip": {"x": 0, "y": 0, "width": W + 40, "height": H + 40, "scale": 2}})["data"]
        fn = f"{i:05d}.png"
        open(f"{OUT}/f/{fn}", "wb").write(base64.b64decode(d))
        frames.append({"file": fn, "session_t": t, "lines": len(items)})
    b.close()
json.dump({"name": NAME, "source": SRC, "mode": MODE, "size": [(W + 40) * 2, (H + 40) * 2], "alpha": True, "frames": frames}, open(f"{OUT}/shot.json", "w"), indent=1)
print(NAME, len(frames), "states")
