import base64, json, math, os, subprocess, time
from pathlib import Path
from lib import sync_playwright, boot, open_file, A  # noqa: F401
import fpconfig

REC = Path(fpconfig.REC)
ACCENT = "#f97316"

CURSOR_JS = r"""
(() => {
  if (window.__cur) return;
  const root = document.createElement('div');
  root.id = '__cur';
  root.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none';
  root.innerHTML = `
    <div id="__ring" style="position:absolute;border-radius:50%;border:2.5px solid ACCENT;opacity:0;transform:translate(-50%,-50%)"></div>
    <svg id="__arrow" width="42" height="42" viewBox="-40 -40 676 676" style="position:absolute;left:-5.3px;top:-5.3px;transform-origin:5.3px 5.3px;overflow:visible">
      <defs><filter id="__cs" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="18" flood-color="#000" flood-opacity=".55"/></filter></defs>
      <path filter="url(#__cs)" fill="#fff" d="M323.02,397.03l-53.46,110.66c-18.62,38.55-76.75,30.71-90.87-12.25L39.03,70.3C26.7,32.76,59.76-.3,97.3,12.03l425.14,139.66c42.96,14.11,50.8,72.25,12.25,90.87l-110.66,53.46c-44.29,21.39-79.62,56.72-101.01,101.01Z"/>
    </svg>
    <svg id="__cross" width="30" height="30" viewBox="0 0 30 30" style="position:absolute;left:-15px;top:-15px;display:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))">
      <path d="M15 2 V12 M15 18 V28 M2 15 H12 M18 15 H28" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
      <path d="M15 2 V12 M15 18 V28 M2 15 H12 M18 15 H28" stroke="#111" stroke-width="1.6" stroke-linecap="round"/>
    </svg>
    <svg id="__beam" width="14" height="28" viewBox="0 0 14 28" style="position:absolute;left:-7px;top:-14px;display:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))">
      <path d="M2 2 Q7 2 7 6 V22 Q7 26 2 26 M12 2 Q7 2 7 6 M7 22 Q7 26 12 26 M4 14 H10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
      <path d="M2 2 Q7 2 7 6 V22 Q7 26 2 26 M12 2 Q7 2 7 6 M7 22 Q7 26 12 26 M4 14 H10" fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round"/>
    </svg>
    <div id="__brush" style="position:absolute;border-radius:50%;border:1.5px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.6),inset 0 0 0 1px rgba(0,0,0,.6);transform:translate(-50%,-50%);display:none"></div>`.replaceAll('ACCENT', '%ACCENT%');
  document.documentElement.appendChild(root);
  const ring = root.querySelector('#__ring'), kinds = {arrow: root.querySelector('#__arrow'), cross: root.querySelector('#__cross'), beam: root.querySelector('#__beam'), brush: root.querySelector('#__brush')};
  window.__cur = {
    set(x, y, kind, press, ringR, ringA, size) {
      root.style.transform = `translate(${x}px,${y}px)`;
      root.style.display = kind === 'none' ? 'none' : 'block';
      for (const [k, el] of Object.entries(kinds)) el.style.display = k === kind ? 'block' : 'none';
      if (kind === 'brush') { kinds.brush.style.width = kinds.brush.style.height = `${size}px`; }
      kinds.arrow.style.transform = press ? 'scale(.9)' : '';
      ring.style.width = ring.style.height = `${ringR * 2}px`;
      ring.style.opacity = String(ringA);
    },
  };
})();
""".replace("%ACCENT%", ACCENT)


CLOCK_JS = r"""
(() => {
  const RS = window.setTimeout.bind(window), RC = window.clearTimeout.bind(window), RSI = window.setInterval.bind(window), RCI = window.clearInterval.bind(window);
  const recs = new Map(); let next = 1, manual = false, now = 0;
  const run = (r) => { try { typeof r.fn === 'function' ? r.fn(...r.args) : (0, eval)(r.fn); } catch (e) { console.error(e); } };
  function add(fn, ms, args, repeat) {
    ms = Math.max(0, Number(ms) || 0);
    const id = next++, r = { id, fn, ms, args, repeat, due: now + Math.max(ms, 1), real: null };
    if (ms < 16) { r.real = repeat ? RSI(() => run(r), ms) : RS(() => { recs.delete(id); run(r); }, ms); recs.set(id, r); r.always = true; return id; }
    const arm = () => { r.real = repeat ? RSI(() => { if (!manual) run(r); }, ms) : RS(() => { if (!manual) { recs.delete(id); run(r); } else r.late = true; }, ms); };
    arm(); recs.set(id, r); return id;
  }
  function clear(id) { const r = recs.get(id); if (!r) { RC(id); RCI(id); return; } recs.delete(id); r.repeat ? RCI(r.real) : RC(r.real); }
  window.setTimeout = (fn, ms, ...a) => add(fn, ms, a, false);
  window.setInterval = (fn, ms, ...a) => add(fn, ms, a, true);
  window.clearTimeout = clear; window.clearInterval = clear;
  const seen = new WeakMap();
  function anims() {
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) { seen.set(a, { base: Number(a.currentTime) || 0, at: now }); }
      const s = seen.get(a); a.pause(); a.currentTime = s.base + (now - s.at);
    }
  }
  window.__clock = {
    get manual() { return manual; },
    on() { if (manual) return; manual = true; now = 0; for (const r of recs.values()) if (!r.always) r.due = r.ms; anims(); },
    off() { if (!manual) return; manual = false;
      for (const a of document.getAnimations()) if (seen.has(a)) { if (a.playState !== 'finished') a.play(); }
      for (const r of [...recs.values()]) if (!r.repeat && !r.always && r.late) { recs.delete(r.id); run(r); } },
    tick(ms) {
      const end = now + ms;
      for (;;) {
        let first = null;
        for (const r of recs.values()) if (!r.always && r.due <= end && (!first || r.due < first.due)) first = r;
        if (!first) break;
        now = first.due;
        if (first.repeat) first.due += Math.max(first.ms, 1); else { recs.delete(first.id); first.repeat ? RCI(first.real) : RC(first.real); }
        run(first);
      }
      now = end; anims();
    },
  };
})();
"""

RAF2 = "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(0))))"


def ease(u):
    u = max(0.0, min(1.0, u))
    s = u * u * (3 - 2 * u)
    return s * s * (3 - 2 * s) * 0.35 + s * 0.65


class Shot:
    def __init__(self, pg, name, fps=30, fmt="jpeg", quality=95):
        self.pg, self.name, self.fps, self.fmt, self.quality = pg, name, fps, fmt, quality
        self.dir = REC / name
        (self.dir / "f").mkdir(parents=True, exist_ok=True)
        for old in (self.dir / "f").glob("*"):
            old.unlink()
        self.cdp = pg.context.new_cdp_session(pg)
        self.dpr = pg.evaluate("devicePixelRatio")
        vw, vh = pg.viewport_size["width"], pg.viewport_size["height"]
        self.clip = {"x": 0, "y": 0, "width": vw, "height": vh, "scale": self.dpr}
        self.frames, self.events, self.path = [], [], []
        self.nfile = 0
        self.t = 0.0
        self.x, self.y, self.kind, self.size = 960.0, 600.0, "arrow", 20
        self.ring = None
        self.pressed = False
        pg.evaluate(CURSOR_JS)
        self._cursor()

    def _cursor(self):
        r, a = 0, 0
        if self.ring is not None:
            k = len(self.frames) - self.ring
            if 0 <= k < 10:
                u = k / 9
                r, a = 7 + 22 * (1 - (1 - u) ** 2), 0.95 * (1 - u)
        self.pg.evaluate("([x,y,k,p,r,a,s]) => window.__cur && window.__cur.set(x,y,k,p,r,a,s)",
                         [self.x, self.y, self.kind, self.pressed, r, a, self.size])

    def _grab(self, settle=True):
        i = self.nfile
        self.nfile += 1
        f = self.dir / "f" / f"{i:05d}.{'jpg' if self.fmt == 'jpeg' else 'png'}"
        if settle:
            try:
                self.pg.evaluate(RAF2)
            except Exception:
                pass
        params = {"format": self.fmt, "captureBeyondViewport": False, "clip": self.clip}
        if self.fmt == "jpeg":
            params["quality"] = self.quality
        else:
            params["optimizeForSpeed"] = True
        data = self.cdp.send("Page.captureScreenshot", params)["data"]
        f.write_bytes(base64.b64decode(data))
        return f

    def snap(self, dur=None):
        dur = (1 / self.fps) if dur is None else dur
        self._cursor()
        f = self._grab()
        self.frames.append({"file": f.name, "t": round(self.t, 4), "dur": dur, "x": round(self.x, 1), "y": round(self.y, 1), "kind": self.kind})
        self.t += dur
        return self

    def hold(self, sec):
        n = round(sec * self.fps)
        if self.ring is not None and len(self.frames) - self.ring < 10:
            k = min(n, 10 - (len(self.frames) - self.ring))
            for _ in range(k):
                self.snap()
            n -= k
        if n > 0:
            if not self.frames:
                self.snap(n / self.fps)
            else:
                self.frames[-1]["dur"] += n / self.fps
                self.t += n / self.fps
        return self

    def mark(self, kind, **kw):
        self.events.append({"t": round(self.t, 4), "frame": len(self.frames), "kind": kind, **kw})
        return self

    def cut(self, label, js=None, timeout=600_000, settle=300):
        t0 = time.time()
        if js:
            self.pg.wait_for_function(js, timeout=timeout, polling=250)
        self.pg.wait_for_timeout(settle)
        self.mark("cut", label=label, real_s=round(time.time() - t0, 2))
        return self

    def cursor(self, kind=None, size=None, x=None, y=None):
        if kind: self.kind = kind
        if size: self.size = size
        if x is not None: self.x, self.y = x, y
        return self

    def move(self, x, y, sec=0.45, real=True, arc=0.08):
        n = max(1, round(sec * self.fps))
        x0, y0 = self.x, self.y
        dx, dy = x - x0, y - y0
        nx, ny = -dy * arc, dx * arc
        for i in range(1, n + 1):
            u = ease(i / n)
            bend = math.sin(math.pi * u)
            self.x, self.y = x0 + dx * u + nx * bend, y0 + dy * u + ny * bend
            if real:
                self.pg.mouse.move(self.x, self.y)
            self.path.append([round(self.t, 4), round(self.x, 1), round(self.y, 1)])
            self.snap()
        return self

    def click(self, x=None, y=None, sec=0.45, after=0.25, label=None, button="left"):
        if x is not None:
            self.move(x, y, sec)
        self.pg.mouse.move(self.x, self.y)
        self.pressed = True
        self.ring = len(self.frames)
        self.pg.mouse.down(button=button)
        self.mark("click", x=round(self.x, 1), y=round(self.y, 1), label=label)
        self.snap()
        self.pg.mouse.up(button=button)
        self.pressed = False
        self.snap()
        if after:
            self.hold(after)
        return self

    def at(self, sel, dx=0.5, dy=0.5):
        loc = self.pg.locator(f"{sel} >> visible=true").first
        b = loc.bounding_box()
        if not b:
            raise RuntimeError(f"no box for {sel}")
        return b["x"] + b["width"] * dx, b["y"] + b["height"] * dy

    def click_on(self, sel, sec=0.45, after=0.25, dx=0.5, dy=0.5, label=None):
        x, y = self.at(sel, dx, dy)
        return self.click(x, y, sec, after, label=label or sel)

    def drag(self, pts, sec, modifiers=(), label=None):
        seg = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
        total = sum(seg) or 1
        n = max(2, round(sec * self.fps))
        def point(s):
            for i, L in enumerate(seg):
                if s <= L or i == len(seg) - 1:
                    u = 0 if L == 0 else min(1, s / L)
                    return pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u
                s -= L
            return pts[-1]
        self.x, self.y = pts[0]
        self.pg.mouse.move(self.x, self.y)
        for m in modifiers:
            self.pg.keyboard.down(m)
        self.pressed = True
        self.pg.mouse.down()
        self.mark("drag", label=label, modifiers=list(modifiers), frames=n)
        self.snap()
        for i in range(1, n + 1):
            self.x, self.y = point(total * ease(i / n))
            self.pg.mouse.move(self.x, self.y)
            self.path.append([round(self.t, 4), round(self.x, 1), round(self.y, 1)])
            self.snap()
        self.pg.mouse.up()
        self.pressed = False
        for m in reversed(modifiers):
            self.pg.keyboard.up(m)
        self.snap()
        return self

    def type(self, text, frames_per_char=3, label=None):
        self.mark("type", text=text, label=label)
        for ch in text:
            self.pg.keyboard.type(ch)
            self.snap(frames_per_char / self.fps)
        return self

    def key(self, combo, cap=None, after=0.2):
        self.mark("key", combo=combo, cap=cap or combo)
        self.pg.keyboard.press(combo)
        self.snap()
        if after:
            self.hold(after)
        return self

    def realtime(self, sec, label=None, done=None):
        self.mark("realtime", label=label, sec=sec)
        t0 = time.time()
        stamps = []
        while True:
            now = time.time() - t0
            if now >= sec:
                break
            self._cursor()
            f = self._grab(settle=False)
            stamps.append((now, f))
            if done and done():
                break
        end = min(sec, time.time() - t0)
        for i, (s, f) in enumerate(stamps):
            nxt = stamps[i + 1][0] if i + 1 < len(stamps) else end
            d = nxt - s
            self.frames.append({"file": f.name, "t": round(self.t, 4), "dur": d, "x": round(self.x, 1), "y": round(self.y, 1), "kind": self.kind, "real": True})
            self.t += d
        return self

    def app_clock(self, sec, label=None, keep=False):
        n = round(sec * self.fps)
        self.mark("app_clock", label=label, sec=sec)
        self.pg.evaluate("window.__clock.on()")
        for _ in range(n):
            self.pg.evaluate(f"window.__clock.tick({1000 / self.fps})")
            self.snap()
        if not keep:
            self.pg.evaluate("window.__clock.off()")
        return self

    def release_clock(self):
        self.pg.evaluate("window.__clock.off()")
        return self

    def save(self, **meta):
        info = {"name": self.name, "fps": self.fps, "length_s": round(self.t, 4), "size": [round(self.clip["width"] * self.dpr), round(self.clip["height"] * self.dpr)],
                "frames": self.frames, "events": self.events, "cursor_path": self.path, **meta}
        (self.dir / "shot.json").write_text(json.dumps(info, indent=1))
        lines = []
        for fr in self.frames:
            lines += [f"file 'f/{fr['file']}'", f"duration {fr['dur']:.6f}"]
        if self.frames:
            lines.append(f"file 'f/{self.frames[-1]['file']}'")
        (self.dir / "concat.txt").write_text("\n".join(lines) + "\n")
        return info

    def encode(self, crf=14):
        out = self.dir / f"{self.name}.mp4"
        cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "concat.txt",
               "-vf", f"fps={self.fps},format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", str(crf),
               "-profile:v", "high", "-movflags", "+faststart", out.name]
        subprocess.run(cmd, cwd=self.dir, check=True)
        return out


MAC_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36"


def boot2(p, scale=2, w=1920, h=1080, mac=True):
    from lib import ARGS
    b = p.chromium.launch(args=ARGS)
    kw = {"viewport": {"width": w, "height": h}, "device_scale_factor": scale}
    if mac:
        kw["user_agent"] = MAC_UA
    ctx = b.new_context(**kw)
    if mac:
        ctx.add_init_script("Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' });")
    ctx.add_init_script(CLOCK_JS)
    pg = ctx.new_page(); pg.errs = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    pg.goto("http://127.0.0.1:5190/")
    pg.wait_for_function("window.formvis && window.formvis.engine", timeout=60000)
    pg.wait_for_timeout(800)
    return b, ctx, pg


def doc_to_page(pg, x, y):
    return pg.evaluate("""([x,y]) => { const e = window.formvis.engine, v = e.current.viewport;
      const c = document.querySelector('.cv-overlay-canvas'); const r = c.getBoundingClientRect();
      const s = v.toScreen(x, y); return [r.left + s.x * r.width / c.clientWidth, r.top + s.y * r.height / c.clientHeight]; }""", [x, y])


def view_region(pg, x0, y0, x1, y1, margin=0.06):
    pg.evaluate("""([x0,y0,x1,y1,m]) => { const e = window.formvis.engine, v = e.current.viewport;
      const w = v.width - (v.constructor.insetRight || 0);
      const z = Math.min(w / ((x1 - x0) * (1 + 2*m)), v.height / ((y1 - y0) * (1 + 2*m)));
      v.zoom = z; v.panX = w / 2 - (x0 + x1) / 2 * z; v.panY = v.height / 2 - (y0 + y1) / 2 * z; v.fitted = false;
      e.emit('viewport', null); e.emit('render', null); }""", [x0, y0, x1, y1, margin])
    pg.wait_for_timeout(400)


def run(pg, cmd):
    pg.evaluate(f"window.formvis.commands.run({json.dumps(cmd)})")


def clear_toasts(pg):
    pg.evaluate("document.querySelectorAll('.cv-toast, [class*=toast]').forEach(t => t.remove())")


def _q(label):
    return json.dumps(label)


def menu(s, path, sec=0.45, after=0.3):
    s.click_on(f"button.cv-menu-btn:text-is({_q(path[0])})", sec=sec, after=0.18, label=path[0])
    for label in path[1:-1]:
        x, y = s.at(f"[role=menuitem]:has(.cv-menu-label:text-is({_q(label)}))", 0.6, 0.5)
        s.move(x, y, sec=0.35)
        s.hold(0.2)
    x, y = s.at(f"[role=menuitem]:has(.cv-menu-label:text-is({_q(path[-1])}))", 0.3, 0.5)
    if len(path) > 2:
        s.move(x, s.y, sec=0.22, arc=0)
    s.click(x, y, sec=0.3, after=after, label=path[-1])
    return s


def layer_row(name):
    return f".cv-layer:has(.cv-layer-label:text-is({_q(name)}))"


def ok_button():
    return "button.cv-btn-primary:has-text('OK')"


def wait_visible(pg, sel, timeout=120_000):
    pg.wait_for_selector(f"{sel} >> visible=true", timeout=timeout)


def prep(pg, path, name=None, tool="v"):
    open_file(pg, path)
    if name:
        pg.evaluate("([n]) => { const e = window.formvis.engine; e.renameLayer(e.current.activeLayer.id, n); }", [name])
    if tool:
        pg.keyboard.press(tool)
    pg.wait_for_timeout(500)
    clear_toasts(pg)
