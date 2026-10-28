import json
import time
from pathlib import Path

FILM_CLOCK = (Path(__file__).resolve().parent / "filmclock.js").read_text(encoding="utf-8")
RAF2 = "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(0))))"
REAL_RAF2 = "(window.__filmClock ? window.__filmClock.paint() : " + RAF2 + ")"


class Driver:
    name = "web"

    def __init__(self, url, ready=None, settle_ms=800, timeout_ms=60000, init_scripts=(), local_storage=None, idle=None, film_clock=False):
        self.url, self.ready, self.settle_ms, self.timeout_ms = url, ready, settle_ms, timeout_ms
        self.init_scripts, self.local_storage, self.idle, self.film_clock = list(init_scripts), dict(local_storage or {}), idle, film_clock

    def scripts(self):
        out = [FILM_CLOCK] if self.film_clock else []
        if self.local_storage:
            out.append("(() => { try { const s = " + json.dumps(self.local_storage) + "; for (const k in s) localStorage.setItem(k, typeof s[k] === 'string' ? s[k] : JSON.stringify(s[k])); } catch (e) {} })();")
        return out + [Path(p).read_text(encoding="utf-8") for p in self.init_scripts]

    def boot(self, p, args, w=1920, h=1080, scale=1, video=None, user_agent=None, init_scripts=(), url=None):
        b = p.chromium.launch(args=args)
        kw = dict(viewport={"width": w, "height": h}, device_scale_factor=scale)
        if user_agent:
            kw["user_agent"] = user_agent
        if video:
            kw.update(record_video_dir=video, record_video_size={"width": w, "height": h})
        ctx = b.new_context(**kw)
        for js in [*self.scripts(), *init_scripts]:
            ctx.add_init_script(js)
        pg = ctx.new_page(); pg.errs = []
        pg.on("pageerror", lambda e: pg.errs.append(str(e)))
        pg.goto(url or self.url, timeout=self.timeout_ms)
        self.wait_ready(pg)
        return b, ctx, pg

    def wait_ready(self, pg):
        if self.ready:
            pg.wait_for_function(self.ready, timeout=self.timeout_ms)
        else:
            pg.wait_for_load_state("load", timeout=self.timeout_ms)
        if self.idle:
            idle(pg, **self.idle)
        pg.wait_for_timeout(self.settle_ms)


class FormvisDriver(Driver):
    name = "formvis"

    def __init__(self, url="http://127.0.0.1:5190/"):
        super().__init__(url, ready="window.formvis && window.formvis.engine", settle_ms=800)


DRIVERS = {"web": Driver, "formvis": FormvisDriver}


def from_spec(spec, base=Path(".")):
    spec = dict(spec)
    kind = spec.pop("kind", "web")
    if kind not in DRIVERS:
        raise SystemExit(f"capture: no driver {kind!r} (drivers: {', '.join(DRIVERS)})")
    if "init_scripts" in spec:
        spec["init_scripts"] = [str((base / p).resolve()) for p in spec["init_scripts"]]
    return DRIVERS[kind](**spec)


def idle(pg, floor_ms=0, cap_ms=45000, quiet_ms=1500):
    state = {"n": 0, "last": time.monotonic()}

    def start(_):
        state["n"] += 1; state["last"] = time.monotonic()

    def done(_):
        state["n"] = max(0, state["n"] - 1); state["last"] = time.monotonic()

    pg.on("request", start); pg.on("requestfinished", done); pg.on("requestfailed", done)
    t0 = time.monotonic()
    try:
        while True:
            pg.wait_for_timeout(100)
            gone = (time.monotonic() - t0) * 1000
            if gone >= cap_ms or (gone >= floor_ms and state["n"] == 0 and (time.monotonic() - state["last"]) * 1000 >= quiet_ms):
                return gone
    finally:
        pg.remove_listener("request", start); pg.remove_listener("requestfinished", done); pg.remove_listener("requestfailed", done)
