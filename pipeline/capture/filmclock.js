(() => {
  if (window.__filmClock) return;
  const real = {
    raf: window.requestAnimationFrame.bind(window), caf: window.cancelAnimationFrame.bind(window),
    st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window),
    si: window.setInterval.bind(window), ci: window.clearInterval.bind(window),
    pnow: performance.now.bind(performance), dnow: Date.now, Date: window.Date,
  };
  let manual = false, now = 0, perfBase = 0, wallBase = 0, next = 1, frame = 0;
  const frames = new Map(), timers = new Map(), seen = new WeakMap();
  const vnow = () => (manual ? now : real.pnow());
  const wnow = () => (manual ? wallBase + (now - perfBase) : real.dnow());
  const call = (fn, args) => { try { typeof fn === 'function' ? fn(...args) : (0, eval)(String(fn)); } catch (e) { console.error(e); } };

  performance.now = vnow;
  function FilmDate(...a) {
    if (!new.target) return new real.Date(wnow()).toString();
    return Reflect.construct(real.Date, a.length ? a : [wnow()], new.target);
  }
  FilmDate.prototype = real.Date.prototype;
  FilmDate.now = wnow;
  FilmDate.parse = real.Date.parse;
  FilmDate.UTC = real.Date.UTC;
  window.Date = FilmDate;

  window.requestAnimationFrame = (cb) => {
    const id = next++;
    frames.set(id, { cb, real: manual ? null : real.raf((t) => { frames.delete(id); cb(t); }) });
    return id;
  };
  window.cancelAnimationFrame = (id) => { const r = frames.get(id); if (!r) return; frames.delete(id); if (r.real !== null) real.caf(r.real); };

  function arm(r) {
    const left = Math.max(0, r.due - vnow());
    r.real = r.repeat ? real.si(() => call(r.fn, r.args), r.ms) : real.st(() => { timers.delete(r.id); call(r.fn, r.args); }, left);
  }
  function add(fn, ms, args, repeat) {
    ms = Math.max(0, Number(ms) || 0);
    const id = next++, r = { id, fn, ms, args, repeat, due: vnow() + ms, real: null };
    timers.set(id, r);
    if (!manual) arm(r);
    return id;
  }
  function clear(id) {
    const r = timers.get(id);
    if (!r) { real.ct(id); real.ci(id); return; }
    timers.delete(id);
    if (r.real !== null) (r.repeat ? real.ci : real.ct)(r.real);
  }
  window.setTimeout = (fn, ms, ...a) => add(fn, ms, a, false);
  window.setInterval = (fn, ms, ...a) => add(fn, ms, a, true);
  window.clearTimeout = clear;
  window.clearInterval = clear;

  function media() {
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) seen.set(a, { base: Number(a.currentTime) || 0, at: now });
      const s = seen.get(a);
      a.pause();
      a.currentTime = s.base + (now - s.at);
    }
    for (const v of document.querySelectorAll('video, audio')) {
      if (!seen.has(v)) seen.set(v, { base: v.currentTime, at: now });
      const s = seen.get(v);
      if (!v.paused) v.pause();
      v.currentTime = s.base + (now - s.at) / 1000;
    }
  }

  window.__filmClock = {
    get manual() { return manual; },
    get now() { return now; },
    get frame() { return frame; },
    on() {
      if (manual) return;
      now = real.pnow(); perfBase = now; wallBase = real.dnow(); manual = true; frame = 0;
      for (const r of frames.values()) if (r.real !== null) { real.caf(r.real); r.real = null; }
      for (const r of timers.values()) if (r.real !== null) { (r.repeat ? real.ci : real.ct)(r.real); r.real = null; }
      media();
    },
    off() {
      if (!manual) return;
      manual = false;
      const offset = real.pnow() - now;
      for (const [id, r] of frames) if (r.real === null) r.real = real.raf((t) => { frames.delete(id); r.cb(t); });
      for (const r of timers.values()) { r.due += offset; arm(r); }
      for (const a of document.getAnimations()) if (seen.has(a) && a.playState !== 'finished') a.play();
    },
    step(ms) {
      if (!manual) this.on();
      const end = now + ms;
      for (;;) {
        let first = null;
        for (const r of timers.values()) if (r.due <= end && (!first || r.due < first.due)) first = r;
        if (!first) break;
        now = Math.max(now, first.due);
        if (first.repeat) first.due += Math.max(first.ms, 1); else timers.delete(first.id);
        call(first.fn, first.args);
      }
      now = end;
      frame += 1;
      const due = [...frames.entries()].filter(([, r]) => r.real === null);
      for (const [id] of due) frames.delete(id);
      for (const [, r] of due) call(r.cb, [now]);
      media();
      return now;
    },
    paint() { return new Promise((r) => real.raf(() => real.raf(() => r(0)))); },
  };
})();
