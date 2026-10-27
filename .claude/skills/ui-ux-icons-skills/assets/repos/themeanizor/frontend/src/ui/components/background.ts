// Interactive near-black background, generalized from the reference build:
// a lattice of shapes materializes under a pointer "spotlight" and trails it.
// Everything is driven live from spec.background + the accent color:
//   pattern     cells | dots | crosses | lines | diamonds | custom:<id> (SVG path)
//   shape       influence area: circle | square | diamond | ellipse-h/v |
//               custom:<id> (regular polygon / star)
//   trail       fade (attack/release) | comet (directional tail) | pulse
//   image       optional image layer under the lattice (fit/opacity/filters)
//   radius / attack / release / follow / jitter / alphas / cell geometry
// NOTE: src/engine/export/backgroundjs.ts emits the standalone twin of this
// renderer with the current config inlined. Keep the two in step.

import type { Engine } from "../../engine";
import { hexToRgb } from "../../engine/spec";
import type { ThemeSpec, CustomShape } from "../../engine/spec";

type Bg = ThemeSpec["background"];

function hash2(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

/** Distance under a regular-polygon / star influence area. */
function polyDist(dx: number, dy: number, s: CustomShape): number {
  const step = Math.PI / Math.max(3, s.sides);
  let ang = Math.atan2(dy, dx) - (s.rotation * Math.PI) / 180;
  ang = ((ang % (2 * step)) + 2 * step) % (2 * step) - step; // -step..step
  let b = Math.cos(step) / Math.cos(ang);
  if (s.star < 1) {
    const t = Math.abs(ang) / step; // 0 at sector center .. 1 at vertex
    b *= s.star + (1 - s.star) * t;
  }
  return Math.hypot(dx, dy) / Math.max(0.2, b);
}

function shapedDist(dx: number, dy: number, cfg: Bg): number {
  const shape = cfg.shape;
  if (shape.startsWith("custom:")) {
    const cs = cfg.customShapes.find((c) => "custom:" + c.id === shape);
    if (cs) return polyDist(dx, dy, cs);
  }
  switch (shape) {
    case "square":
      return Math.max(Math.abs(dx), Math.abs(dy));
    case "diamond":
      return (Math.abs(dx) + Math.abs(dy)) * 0.72;
    case "ellipse-h":
      return Math.hypot(dx * 0.62, dy * 1.45);
    case "ellipse-v":
      return Math.hypot(dx * 1.45, dy * 0.62);
    default:
      return Math.hypot(dx, dy);
  }
}

export function mountBackground(host: HTMLElement, engine: Engine): () => void {
  const layer = document.createElement("div");
  layer.className = "bg-fx";
  const img = document.createElement("div");
  img.className = "bg-img";
  const canvas = document.createElement("canvas");
  layer.append(img, canvas);
  host.prepend(layer);
  const ctx = canvas.getContext("2d")!;

  let cfg: Bg = { ...engine.spec.background };
  let [ar, ag, ab] = hexToRgb(engine.spec.colors.accent);
  const pathCache = new Map<string, Path2D>();

  const applyImage = (): void => {
    const im = cfg.image;
    if (!im.src) {
      img.style.display = "none";
      return;
    }
    img.style.display = "block";
    img.style.backgroundImage = `url("${im.src}")`;
    if (im.fit === "tile") {
      img.style.backgroundSize = "auto";
      img.style.backgroundRepeat = "repeat";
    } else {
      img.style.backgroundSize = im.fit;
      img.style.backgroundRepeat = "no-repeat";
      img.style.backgroundPosition = "center";
    }
    img.style.opacity = String(im.opacity);
    img.style.filter = `blur(${im.blur}px) brightness(${im.brightness}) hue-rotate(${im.hue}deg)`;
  };

  const refresh = (): void => {
    cfg = { ...engine.spec.background };
    [ar, ag, ab] = hexToRgb(engine.spec.colors.accent);
    canvas.style.display = cfg.enabled ? "block" : "none";
    if (!cfg.enabled) cells.clear();
    applyImage();
  };
  const offChange = engine.events.on("change", refresh);
  const offReplace = engine.events.on("replace", refresh);
  refresh();

  let w = 0;
  let h = 0;
  let dpr = 1;

  const cells = new Map<number, number>();
  const key = (i: number, j: number) => i * 8192 + j;
  const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
  const trail: { x: number; y: number; t: number }[] = [];

  function resize(): void {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function onMove(e: PointerEvent): void {
    pointer.tx = e.clientX;
    pointer.ty = e.clientY;
    pointer.active = true;
  }
  function onLeave(): void {
    pointer.active = false;
  }

  /** Raise cells around (px,py); scale caps the stamp strength (comet tail). */
  function stamp(px: number, py: number, scale: number): void {
    const R = cfg.radius * (scale < 1 ? 0.55 + 0.45 * scale : 1);
    const i0 = Math.floor((px - R) / cfg.cell);
    const i1 = Math.floor((px + R) / cfg.cell);
    const j0 = Math.floor((py - R) / cfg.cell);
    const j1 = Math.floor((py + R) / cfg.cell);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const cx = (i + 0.5) * cfg.cell;
        const cy = (j + 0.5) * cfg.cell;
        const d = shapedDist(cx - px, cy - py, cfg);
        if (d >= R) continue;
        let t = 1 - d / R;
        t = t * t * (3 - 2 * t); // smoothstep falloff
        const jit = 1 - cfg.jitter + cfg.jitter * hash2(i, j);
        const target = t * t * jit * scale;
        const k = key(i, j);
        const cur = cells.get(k) || 0;
        if (cfg.trail === "pulse") {
          // one-shot: only freshly-dark cells re-arm, then they burn down
          if (cur < 0.02 && target > 0.05) cells.set(k, target);
        } else if (target > cur) {
          cells.set(k, cur + (target - cur) * cfg.attack);
        }
      }
    }
  }

  /** Draw one cell at (x,y,size). Handles its own fill/stroke. */
  function drawCell(x: number, y: number, size: number): void {
    const pattern = cfg.pattern;
    if (pattern.startsWith("custom:")) {
      const cp = cfg.customPatterns.find((c) => "custom:" + c.id === pattern);
      if (cp) {
        let p = pathCache.get(cp.id);
        if (!p) {
          p = new Path2D(cp.path);
          pathCache.set(cp.id, p);
        }
        const s = size / 24;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.lineWidth = cfg.lineWidth / s;
        if (cfg.fillCells) ctx.fill(p);
        else ctx.stroke(p);
        ctx.restore();
        return;
      }
    }
    const half = size / 2;
    const cx = x + half;
    const cy = y + half;
    ctx.beginPath();
    let strokeOnly = false;
    switch (pattern) {
      case "dots": {
        ctx.arc(cx, cy, Math.max(1.2, size * 0.14), 0, Math.PI * 2);
        break;
      }
      case "crosses": {
        const a = size * 0.22;
        ctx.moveTo(cx - a, cy);
        ctx.lineTo(cx + a, cy);
        ctx.moveTo(cx, cy - a);
        ctx.lineTo(cx, cy + a);
        strokeOnly = true;
        break;
      }
      case "lines": {
        ctx.moveTo(x, y + size);
        ctx.lineTo(x + size, y + size);
        ctx.moveTo(x + size, y);
        ctx.lineTo(x + size, y + size);
        strokeOnly = true;
        break;
      }
      case "diamonds": {
        ctx.moveTo(cx, y);
        ctx.lineTo(x + size, cy);
        ctx.lineTo(cx, y + size);
        ctx.lineTo(x, cy);
        ctx.closePath();
        break;
      }
      case "hexagons": {
        const r = half * 0.92;
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 180) * (-90 + k * 60);
          const px2 = cx + Math.cos(a) * r;
          const py2 = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px2, py2);
          else ctx.lineTo(px2, py2);
        }
        ctx.closePath();
        break;
      }
      case "triangles": {
        const pad = size * 0.08;
        ctx.moveTo(cx, y + pad);
        ctx.lineTo(x + size - pad, y + size - pad);
        ctx.lineTo(x + pad, y + size - pad);
        ctx.closePath();
        break;
      }
      case "rings": {
        ctx.arc(cx, cy, size * 0.3, 0, Math.PI * 2);
        break;
      }
      case "chevrons": {
        ctx.moveTo(x + size * 0.2, cy + size * 0.16);
        ctx.lineTo(cx, cy - size * 0.16);
        ctx.lineTo(x + size * 0.8, cy + size * 0.16);
        strokeOnly = true;
        break;
      }
      case "slashes": {
        ctx.moveTo(x + size * 0.18, y + size * 0.82);
        ctx.lineTo(x + size * 0.82, y + size * 0.18);
        strokeOnly = true;
        break;
      }
      case "asterisks": {
        const r = size * 0.34;
        for (let k = 0; k < 3; k++) {
          const a = (Math.PI / 3) * k;
          ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        strokeOnly = true;
        break;
      }
      case "waves": {
        ctx.moveTo(x + size * 0.08, cy);
        ctx.quadraticCurveTo(x + size * 0.29, cy - size * 0.38, cx, cy);
        ctx.quadraticCurveTo(x + size * 0.71, cy + size * 0.38, x + size * 0.92, cy);
        strokeOnly = true;
        break;
      }
      default: {
        // rounded-corner square cells (the reference look)
        const r = Math.min(cfg.corner, half);
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + size - r, y);
        ctx.arcTo(x + size, y, x + size, y + r, r);
        ctx.lineTo(x + size, y + size - r);
        ctx.arcTo(x + size, y + size, x + size - r, y + size, r);
        ctx.lineTo(x + r, y + size);
        ctx.arcTo(x, y + size, x, y + size - r, r);
        ctx.lineTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.closePath();
      }
    }
    if (cfg.fillCells && !strokeOnly) ctx.fill();
    else ctx.stroke();
  }

  function draw(): void {
    if (!cfg.enabled) {
      raf = requestAnimationFrame(draw);
      return;
    }
    pointer.x += (pointer.tx - pointer.x) * cfg.follow;
    pointer.y += (pointer.ty - pointer.y) * cfg.follow;
    ctx.clearRect(0, 0, w, h);

    const now = performance.now();
    const px = pointer.x;
    const py = pointer.y;

    if (pointer.active) {
      stamp(px, py, 1);

      if (cfg.trail === "comet") {
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(px - last.x, py - last.y) > 14) trail.push({ x: px, y: py, t: now });
        const life = 260 + 5200 * Math.max(0.004, 0.12 - cfg.release);
        for (let i = trail.length - 1; i >= 0; i--) {
          const age = (now - trail[i].t) / life;
          if (age >= 1) {
            trail.splice(i, 1);
            continue;
          }
          stamp(trail[i].x, trail[i].y, (1 - age) * 0.85);
        }
      }

      // soft ambient wash under the cursor
      if (cfg.washAlpha > 0.001) {
        const wash = ctx.createRadialGradient(px, py, 0, px, py, cfg.radius);
        wash.addColorStop(0, `rgba(${ar},${ag},${ab},${cfg.washAlpha})`);
        wash.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
        ctx.fillStyle = wash;
        ctx.fillRect(px - cfg.radius, py - cfg.radius, cfg.radius * 2, cfg.radius * 2);
      }
    } else {
      trail.length = 0;
    }

    const rel = cfg.trail === "pulse" ? Math.max(cfg.release, 0.02) * 1.6 : cfg.release;
    ctx.lineWidth = cfg.lineWidth;
    const col = `rgba(${ar},${ag},${ab},${cfg.strokeAlpha})`;
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    const size = cfg.cell - cfg.inset * 2;

    for (const [k, v] of cells) {
      const nv = v * (1 - rel);
      if (nv < 0.015) {
        cells.delete(k);
        continue;
      }
      cells.set(k, nv);
      const i = Math.floor(k / 8192);
      const j = k - i * 8192;
      ctx.globalAlpha = nv;
      drawCell(i * cfg.cell + cfg.inset + 0.5, j * cfg.cell + cfg.inset + 0.5, size);
    }
    ctx.globalAlpha = 1;

    raf = requestAnimationFrame(draw);
  }

  let raf = 0;
  resize();
  draw();

  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onMove);
  document.documentElement.addEventListener("pointerleave", onLeave);

  return () => {
    cancelAnimationFrame(raf);
    offChange();
    offReplace();
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    layer.remove();
  };
}
