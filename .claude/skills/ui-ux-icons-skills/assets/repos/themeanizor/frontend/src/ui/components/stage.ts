// The stage: an infinite canvas where the designed UI lives. Elements sit in
// WORLD coordinates inside .stage-world, which is panned/zoomed via a CSS
// transform (view state persists in spec.stage.view, outside undo history).
//   pan   drag empty canvas, or scroll wheel / trackpad
//   zoom  ctrl/cmd + wheel (zooms toward the cursor), or the bottom bar
//   snap  optional grid snapping for move/resize (bottom bar toggle)
// Every element (specimen, custom panel, iframe, image, video, audio-with-
// waveform, note) is a draggable, resizable liquid-glass panel. Structural
// changes ("elements") rebuild; geometry patches update nodes in place.

import type { Engine } from "../../engine";
import type { StageElement, CustomRow } from "../../engine/spec";
import { icon, fixedIcon } from "../icons";
import { mountWaveform } from "./waveform";
import { importMedia } from "../../lib/media";

const KIND_GLYPH: Record<string, string> = {
  specimen: "panel",
  custom: "panel",
  image: "image",
  video: "video",
  audio: "audio",
  iframe: "browser",
  note: "note",
};

/** The stage rect minus the strip covered by the floating inspector — the
    area the user actually sees. All centering math keys off this. */
export function usableRect(stageEl: HTMLElement): { left: number; top: number; width: number; height: number } {
  const r = stageEl.getBoundingClientRect();
  const parent = stageEl.parentElement;
  const allow = parent ? parseFloat(getComputedStyle(parent).getPropertyValue("--inspector-w")) || 0 : 0;
  return { left: r.left, top: r.top, width: Math.max(120, r.width - allow), height: r.height };
}

export function mountStage(host: HTMLElement, engine: Engine): HTMLElement {
  const stage = document.createElement("div");
  stage.className = "stage";
  const world = document.createElement("div");
  world.className = "stage-world";
  stage.appendChild(world);
  host.appendChild(stage);

  const disposers = new Map<string, (() => void)[]>();

  function dispose(id: string): void {
    for (const d of disposers.get(id) ?? []) d();
    disposers.delete(id);
  }
  function addDisposer(id: string, d: () => void): void {
    const list = disposers.get(id) ?? [];
    list.push(d);
    disposers.set(id, list);
  }

  /* ---------- view transform ---------- */

  function applyView(): void {
    const v = engine.view;
    world.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.zoom})`;
  }

  function reportViewport(): void {
    const u = usableRect(stage);
    engine.setViewportSize(u.width, u.height);
  }

  function snap(n: number): number {
    const v = engine.view;
    return v.snap ? Math.round(n / v.snapStep) * v.snapStep : Math.round(n);
  }

  /** screen -> world */
  function toWorld(sx: number, sy: number): { x: number; y: number } {
    const v = engine.view;
    const r = stage.getBoundingClientRect();
    return { x: (sx - r.left - v.x) / v.zoom, y: (sy - r.top - v.y) / v.zoom };
  }

  function zoomAt(sx: number, sy: number, factor: number): void {
    const v = engine.view;
    const next = Math.min(4, Math.max(0.2, v.zoom * factor));
    if (next === v.zoom) return;
    const r = stage.getBoundingClientRect();
    const wx = (sx - r.left - v.x) / v.zoom;
    const wy = (sy - r.top - v.y) / v.zoom;
    engine.setView({ zoom: next, x: sx - r.left - wx * next, y: sy - r.top - wy * next });
  }

  stage.addEventListener(
    "wheel",
    (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0016));
      } else {
        const v = engine.view;
        engine.setView({ x: v.x - e.deltaX, y: v.y - e.deltaY });
      }
    },
    { passive: false }
  );

  // pan by dragging empty canvas
  stage.addEventListener("pointerdown", (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest(".stage-el")) return;
    const v0 = { ...engine.view };
    const sx = e.clientX;
    const sy = e.clientY;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add("panning");
    const move = (ev: PointerEvent): void =>
      engine.setView({ x: v0.x + ev.clientX - sx, y: v0.y + ev.clientY - sy });
    const up = (): void => {
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.classList.remove("panning");
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
  });

  /* ---------- element rendering ---------- */

  function clear(): void {
    for (const list of disposers.values()) for (const d of list) d();
    disposers.clear();
    world.innerHTML = "";
  }

  function showEmptyHint(): void {
    if (engine.spec.stage.elements.length > 0 || world.querySelector(".stage-empty")) return;
    const empty = document.createElement("div");
    empty.className = "stage-empty";
    empty.innerHTML = `${fixedIcon("stage", 28, 1.5)}<div>The canvas is empty. Add elements from the Stage panel on the right.</div>`;
    world.appendChild(empty);
  }

  function render(): void {
    clear();
    showEmptyHint();
    for (const el of [...engine.spec.stage.elements].sort((a, b) => a.z - b.z)) {
      world.appendChild(buildElement(el));
    }
  }

  /** Incremental updates: only the touched element is (re)built, so playing
      video/audio and loaded iframes elsewhere are never reset. */
  function patchElements(id: string | undefined, op: string | undefined): void {
    if (!id || !op) {
      render();
      return;
    }
    const node = world.querySelector<HTMLElement>(`.stage-el[data-id="${id}"]`);
    if (op === "remove") {
      dispose(id);
      node?.remove();
      showEmptyHint();
      return;
    }
    const el = engine.element(id);
    if (!el) return;
    if (op === "add") {
      world.querySelector(".stage-empty")?.remove();
      world.appendChild(buildElement(el));
      return;
    }
    // update: rebuild just this one in place
    dispose(id);
    const fresh = buildElement(el);
    if (node) node.replaceWith(fresh);
    else world.appendChild(fresh);
  }

  function buildElement(el: StageElement): HTMLElement {
    const node = document.createElement("section");
    node.className = "glass tz-panel stage-el";
    node.dataset.id = el.id;
    applyGeometry(node, el);

    const hd = document.createElement("header");
    hd.className = "tz-panel-hd";
    hd.innerHTML = `
      ${icon(KIND_GLYPH[el.kind] ?? "panel")}
      <div class="tz-panel-title">${escapeHtml(el.title)}</div>
      ${needsSrc(el.kind) ? `<button class="tz-hd-btn src" title="Set source" aria-label="Set source">${icon("folder")}</button>` : ""}
      <button class="tz-hd-btn collapse" title="Collapse" aria-label="Collapse">${icon("chevronDown")}</button>
      <button class="tz-hd-btn close" title="Remove element" aria-label="Remove">${icon("close")}</button>`;
    node.appendChild(hd);

    const bd = document.createElement("div");
    bd.className = "tz-panel-bd";
    fillBody(bd, el);
    node.appendChild(bd);

    const grip = document.createElement("div");
    grip.className = "stage-grip";
    grip.innerHTML = fixedIcon("chevron", 12, 2);
    node.appendChild(grip);

    node.addEventListener("pointerdown", () => engine.bringToFront(el.id));
    hd.querySelector<HTMLButtonElement>(".collapse")!.addEventListener("click", () =>
      node.classList.toggle("collapsed")
    );
    hd.querySelector<HTMLButtonElement>(".close")!.addEventListener("click", () =>
      engine.removeElement(el.id)
    );
    hd.querySelector<HTMLButtonElement>(".src")?.addEventListener("click", () => pickSource(el));

    makeDraggable(hd, el.id);
    makeResizable(grip, el.id);
    return node;
  }

  function fillBody(bd: HTMLElement, el: StageElement): void {
    switch (el.kind) {
      case "specimen": {
        bd.innerHTML = specimenHtml();
        wireDummies(bd);
        break;
      }
      case "custom": {
        bd.innerHTML = customHtml(el.rows ?? []);
        wireDummies(bd);
        break;
      }
      case "image": {
        bd.innerHTML = el.src
          ? `<img class="stage-media" src="${escapeAttr(el.src)}" alt="${escapeAttr(el.title)}"/>`
          : missingHtml("image", "No image yet — click the folder button to pick a file or paste a URL in the Stage panel.");
        break;
      }
      case "video": {
        bd.innerHTML = el.src
          ? `<video class="stage-media" src="${escapeAttr(el.src)}" controls playsinline></video>`
          : missingHtml("video", "No video yet — click the folder button to pick a file or paste a URL in the Stage panel.");
        break;
      }
      case "iframe": {
        bd.innerHTML = el.src
          ? `<iframe class="stage-frame" src="${escapeAttr(el.src)}" title="${escapeAttr(el.title)}"></iframe>`
          : missingHtml("browser", "No URL yet — click the folder button and enter one.");
        break;
      }
      case "audio": {
        bd.innerHTML = `
          <div class="stage-wavebox"><canvas class="stage-wave"></canvas></div>
          ${el.src ? `<audio src="${escapeAttr(el.src)}" controls style="width:100%"></audio>` : `<div class="tz-mini">synthetic waveform — click the folder button to load audio; the waveform style panel is under Stage</div>`}`;
        const canvas = bd.querySelector<HTMLCanvasElement>(".stage-wave")!;
        addDisposer(el.id, mountWaveform(canvas, el.id, engine));
        break;
      }
      case "note": {
        const div = document.createElement("div");
        div.className = "tz-text stage-note";
        div.contentEditable = "true";
        div.spellcheck = false;
        div.textContent = el.text ?? "";
        div.addEventListener("input", () =>
          engine.updateElement(el.id, { text: div.textContent ?? "" }, "text")
        );
        bd.appendChild(div);
        break;
      }
    }
  }

  function wireDummies(bd: HTMLElement): void {
    bd.querySelectorAll<HTMLElement>(".tz-toggle").forEach((t) =>
      t.addEventListener("click", () => t.classList.toggle("on"))
    );
    bd.querySelectorAll<HTMLElement>(".tz-chip").forEach((c) =>
      c.addEventListener("click", () => c.classList.toggle("on"))
    );
  }

  function pickSource(el: StageElement): void {
    if (el.kind === "iframe") {
      const url = window.prompt("URL to load in the iframe:", el.src || "https://");
      if (url) engine.updateElement(el.id, { src: url });
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = el.kind === "image" ? "image/*" : el.kind === "video" ? "video/*" : "audio/*";
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return;
      // embeds as base64 within the size caps -> persists, exports, reloads
      void importMedia(file, el.kind).then((src) =>
        engine.updateElement(el.id, { src, title: file.name })
      );
    });
    input.click();
  }

  function makeDraggable(handle: HTMLElement, id: string): void {
    handle.addEventListener("pointerdown", (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("button")) return;
      const el = engine.element(id);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const start = toWorld(e.clientX, e.clientY);
      const ox = el.x;
      const oy = el.y;
      handle.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent): void => {
        const p = toWorld(ev.clientX, ev.clientY);
        engine.updateElement(id, { x: snap(ox + p.x - start.x), y: snap(oy + p.y - start.y) }, "pos");
      };
      const up = (): void => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
    });
  }

  function makeResizable(grip: HTMLElement, id: string): void {
    grip.addEventListener("pointerdown", (e: PointerEvent) => {
      const el = engine.element(id);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const start = toWorld(e.clientX, e.clientY);
      const ow = el.w;
      const oh = el.h;
      grip.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent): void => {
        const p = toWorld(ev.clientX, ev.clientY);
        engine.updateElement(
          id,
          {
            w: Math.max(180, snap(ow + p.x - start.x)),
            h: Math.max(110, snap(oh + p.y - start.y)),
          },
          "size"
        );
      };
      const up = (): void => {
        grip.removeEventListener("pointermove", move);
        grip.removeEventListener("pointerup", up);
      };
      grip.addEventListener("pointermove", move);
      grip.addEventListener("pointerup", up);
    });
  }

  function applyGeometry(node: HTMLElement, el: StageElement): void {
    node.style.left = `${el.x}px`;
    node.style.top = `${el.y}px`;
    node.style.width = `${el.w}px`;
    node.style.height = `${el.h}px`;
    node.style.zIndex = String(el.z);
  }

  // geometry-only patches update styles in place; structural changes rebuild
  engine.events.on("change", (payload) => {
    const path = payload?.path ?? "";
    if (!path.startsWith("stage.el.")) return;
    const id = path.split(".")[2];
    const el = engine.element(id);
    const node = world.querySelector<HTMLElement>(`.stage-el[data-id="${id}"]`);
    if (el && node) applyGeometry(node, el);
  });
  engine.events.on("elements", (payload) => patchElements(payload?.id, payload?.op));
  engine.events.on("replace", () => {
    applyView();
    render();
  });
  engine.events.on("view", applyView);

  const ro = new ResizeObserver(reportViewport);
  ro.observe(stage);
  reportViewport();
  applyView();
  render();

  return stage;
}

/** Fit-all helper used by the bottom bar: frame every element with margin. */
export function fitView(engine: Engine, stageEl: HTMLElement): void {
  const els = engine.spec.stage.elements;
  const r = usableRect(stageEl);
  if (els.length === 0) {
    engine.setView({ x: 0, y: 0, zoom: 1 });
    return;
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const e of els) {
    x0 = Math.min(x0, e.x);
    y0 = Math.min(y0, e.y);
    x1 = Math.max(x1, e.x + e.w);
    y1 = Math.max(y1, e.y + e.h);
  }
  const pad = 48;
  const zoom = Math.min(2, Math.max(0.2, Math.min(r.width / (x1 - x0 + pad * 2), r.height / (y1 - y0 + pad * 2))));
  engine.setView({
    zoom,
    x: (r.width - (x1 - x0) * zoom) / 2 - x0 * zoom,
    y: (r.height - (y1 - y0) * zoom) / 2 - y0 * zoom,
  });
}

function customHtml(rows: CustomRow[]): string {
  if (rows.length === 0)
    return `<div class="tz-mini">No rows yet — design this panel's rows in the Stage section of the inspector.</div>`;
  const control = (c: CustomRow["control"]): string => {
    switch (c) {
      case "button": return `<button class="tz-btn"><span>Go</span></button>`;
      case "toggle": return `<button class="tz-toggle on" aria-label="Toggle"></button>`;
      case "slider": return `<input class="tz-range" type="range" min="0" max="100" value="55"/>`;
      case "chips": return `<span class="tz-chip on">one</span><span class="tz-chip">two</span>`;
      case "text": return `<span class="tz-mini">value</span>`;
      default: return "";
    }
  };
  return rows
    .map((r) => `<div class="tz-row">${icon(r.icon)}<span class="tz-row-label">${escapeHtml(r.label)}</span>${control(r.control)}</div>`)
    .join("");
}

function needsSrc(kind: StageElement["kind"]): boolean {
  return kind === "image" || kind === "video" || kind === "audio" || kind === "iframe";
}

function specimenHtml(): string {
  return `
    <div class="tz-group-title">Actions</div>
    <div class="tz-row">
      <button class="tz-btn primary">${icon("play")}<span>Run task</span></button>
      <button class="tz-btn">${icon("download")}<span>Save</span></button>
      <button class="tz-btn ghost">${icon("copy")}<span>Copy</span></button>
    </div>
    <div class="tz-group-title">Rows</div>
    <div class="tz-row">${icon("folder")}<span class="tz-row-label">A row with an icon and a label</span><button class="tz-toggle on" aria-label="Toggle"></button></div>
    <div class="tz-row">${icon("search")}<span class="tz-row-label">Another grouped row</span><input class="tz-range" type="range" min="0" max="100" value="62"/></div>
    <div class="tz-row"><span class="tz-row-label">Chips</span><span class="tz-chip on">alpha</span><span class="tz-chip">beta</span><span class="tz-chip">gamma</span></div>
    <div class="tz-group-title">Type specimen</div>
    <div class="tz-text">Body text renders at the base size with the configured weight, kerning and line height. The quick brown fox jumps over the lazy dog.</div>
    <div class="tz-mini">mono caption · 0123456789 · var(--font-mono)</div>`;
}

function missingHtml(glyph: string, msg: string): string {
  return `<div class="stage-missing">${icon(glyph)}<span>${msg}</span></div>`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/"/g, "&quot;");
}
