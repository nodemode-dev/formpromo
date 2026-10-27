// Collapsible navigator: a live mini-map of the infinite canvas. Elements
// draw as accent rectangles; the current viewport is the outlined window.
// Click or drag on the map to move the view. Collapses to just its header.

import type { Engine } from "../../engine";
import { icon } from "../icons";
import { usableRect } from "./stage";

const W = 208;
const H = 132;

export function mountNavigator(host: HTMLElement, engine: Engine, stageEl: HTMLElement): HTMLElement {
  const panel = document.createElement("div");
  panel.className = "glass navigator";

  const hd = document.createElement("div");
  hd.className = "nav-hd";
  hd.innerHTML = `${icon("map")}<span class="nav-title">Navigator</span><button class="tz-hd-btn collapse" aria-label="Collapse">${icon("chevronDown")}</button>`;
  const canvas = document.createElement("canvas");
  canvas.className = "nav-map";
  canvas.width = W * 2;
  canvas.height = H * 2;
  panel.append(hd, canvas);
  host.appendChild(panel);

  hd.addEventListener("click", () => panel.classList.toggle("collapsed"));

  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);

  interface Frame {
    scale: number;
    ox: number;
    oy: number;
  }

  /** World bounds covering all elements plus the current viewport. */
  function frame(): Frame {
    const v = engine.view;
    const r = usableRect(stageEl);
    let x0 = -v.x / v.zoom;
    let y0 = -v.y / v.zoom;
    let x1 = x0 + r.width / v.zoom;
    let y1 = y0 + r.height / v.zoom;
    for (const e of engine.spec.stage.elements) {
      x0 = Math.min(x0, e.x);
      y0 = Math.min(y0, e.y);
      x1 = Math.max(x1, e.x + e.w);
      y1 = Math.max(y1, e.y + e.h);
    }
    const pad = 60;
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const scale = Math.min(W / (x1 - x0), H / (y1 - y0));
    return { scale, ox: x0 - (W / scale - (x1 - x0)) / 2, oy: y0 - (H / scale - (y1 - y0)) / 2 };
  }

  let cur: Frame = { scale: 0.1, ox: 0, oy: 0 };

  function draw(): void {
    if (panel.classList.contains("collapsed")) return;
    cur = frame();
    const v = engine.view;
    const r = usableRect(stageEl);
    const css = getComputedStyle(document.documentElement);
    const accent = css.getPropertyValue("--accent").trim() || "#4f8cff";
    const text = css.getPropertyValue("--text").trim() || "#fff";
    ctx.clearRect(0, 0, W, H);

    for (const e of engine.spec.stage.elements) {
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.55;
      ctx.fillRect((e.x - cur.ox) * cur.scale, (e.y - cur.oy) * cur.scale, e.w * cur.scale, e.h * cur.scale);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = text;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(
      (-v.x / v.zoom - cur.ox) * cur.scale,
      (-v.y / v.zoom - cur.oy) * cur.scale,
      (r.width / v.zoom) * cur.scale,
      (r.height / v.zoom) * cur.scale
    );
  }

  function moveTo(mx: number, my: number): void {
    const v = engine.view;
    const r = usableRect(stageEl);
    const wx = mx / cur.scale + cur.ox;
    const wy = my / cur.scale + cur.oy;
    engine.setView({ x: r.width / 2 - wx * v.zoom, y: r.height / 2 - wy * v.zoom });
  }

  canvas.addEventListener("pointerdown", (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    moveTo(e.clientX - rect.left, e.clientY - rect.top);
    canvas.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent): void => moveTo(ev.clientX - rect.left, ev.clientY - rect.top);
    const up = (): void => {
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
  });

  engine.events.on("view", draw);
  engine.events.on("change", draw);
  engine.events.on("elements", draw);
  engine.events.on("replace", draw);
  hd.addEventListener("click", draw);
  draw();

  return panel;
}
