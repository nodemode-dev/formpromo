// Bottom-center floating mini-panel: zoom out / percentage / zoom in / fit,
// plus the grid-snapping toggle. A glass chip, so it previews the material.

import type { Engine } from "../../engine";
import { icon } from "../icons";
import { fitView, usableRect } from "./stage";

export function mountCanvasBar(host: HTMLElement, engine: Engine, stageEl: HTMLElement): HTMLElement {
  const bar = document.createElement("div");
  bar.className = "glass canvasbar";
  host.appendChild(bar);

  const btn = (glyph: string, title: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement("button");
    b.className = "tz-hd-btn cb-btn";
    b.title = title;
    b.innerHTML = icon(glyph);
    b.addEventListener("click", onClick);
    return b;
  };

  const center = (): { x: number; y: number } => {
    const u = usableRect(stageEl);
    return { x: u.left + u.width / 2, y: u.top + u.height / 2 };
  };

  const zoomStep = (factor: number): void => {
    const v = engine.view;
    const next = Math.min(4, Math.max(0.2, v.zoom * factor));
    const c = center();
    const r = stageEl.getBoundingClientRect();
    const wx = (c.x - r.left - v.x) / v.zoom;
    const wy = (c.y - r.top - v.y) / v.zoom;
    engine.setView({ zoom: next, x: c.x - r.left - wx * next, y: c.y - r.top - wy * next });
  };

  const out = btn("minus", "Zoom out", () => zoomStep(1 / 1.2));

  const pct = document.createElement("button");
  pct.className = "cb-pct";
  pct.title = "Reset zoom to 100%";
  pct.addEventListener("click", () => engine.setView({ zoom: 1 }));

  const inn = btn("plus", "Zoom in", () => zoomStep(1.2));
  const fit = btn("fit", "Fit all elements", () => fitView(engine, stageEl));

  const sep = document.createElement("span");
  sep.className = "cb-sep";

  const snapBtn = document.createElement("button");
  snapBtn.className = "tz-hd-btn cb-btn cb-snap";
  snapBtn.title = "Toggle grid snapping";
  snapBtn.innerHTML = icon("grid");
  snapBtn.addEventListener("click", () => engine.setView({ snap: !engine.view.snap }));

  const sync = (): void => {
    pct.textContent = Math.round(engine.view.zoom * 100) + "%";
    snapBtn.classList.toggle("on", engine.view.snap);
  };
  engine.events.on("view", sync);
  engine.events.on("replace", sync);
  sync();

  bar.append(out, pct, inn, fit, sep, snapBtn);
  return bar;
}
