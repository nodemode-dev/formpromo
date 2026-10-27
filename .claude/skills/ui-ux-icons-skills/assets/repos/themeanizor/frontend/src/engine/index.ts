// The power engine. Headless: no DOM access, usable in tests. Owns the
// ThemeSpec document, path-based get/set with undo/redo, stage element CRUD,
// import/export of theme.json, and localStorage persistence. The UI renders
// engine state and dispatches through this API only.

import { defaultSpec, nextId, defaultWave, migrateSpec, ELEMENT_SIZES } from "./spec";
import type { ThemeSpec, StageElement, ElementKind, StageView, CustomRow } from "./spec";
import { Emitter } from "./events";
import { History } from "./history";
import { idbGet, idbSet } from "../lib/store";

const STORE_KEY = "themeanizor-spec-v1";
/** localStorage mirror only below this size; IndexedDB is the source of truth
    and holds specs with embedded base64 media that would blow the LS quota. */
const LS_MIRROR_MAX = 3_500_000;
const PERSIST_DEBOUNCE_MS = 250;

function deepGet(obj: unknown, path: string): unknown {
  let cur: any = obj;
  for (const part of path.split(".")) {
    if (cur == null) return undefined;
    cur = cur[part];
  }
  return cur;
}

function deepSet(obj: unknown, path: string, value: unknown): void {
  const parts = path.split(".");
  let cur: any = obj;
  for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
  cur[parts[parts.length - 1]] = value;
}

export class Engine {
  spec: ThemeSpec;
  readonly events = new Emitter();
  private history = new History();
  /** last known stage viewport in screen px, reported by the stage component */
  private viewport = { w: 1200, h: 800 };

  private persistTimer = 0;

  constructor(initial?: ThemeSpec) {
    this.spec = initial ?? this.loadSync() ?? defaultSpec();
    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", () => this.persistNow());
    }
  }

  /** Async factory: prefers the IndexedDB copy (which can carry embedded
      media), falling back to the localStorage mirror, then defaults. */
  static async create(): Promise<Engine> {
    let spec: ThemeSpec | null = null;
    try {
      const raw = await idbGet(STORE_KEY);
      if (raw) spec = migrateSpec(JSON.parse(raw));
    } catch {
      /* fall through */
    }
    return new Engine(spec ?? undefined);
  }

  /* ---------- generic path commands ---------- */

  get<T = unknown>(path: string): T {
    return deepGet(this.spec, path) as T;
  }

  /** Set a value at a dotted path. Pass coalesce=path for slider drags. */
  set(path: string, value: unknown, coalesce = ""): void {
    if (deepGet(this.spec, path) === value) return;
    this.history.record(this.snapshot(), coalesce);
    deepSet(this.spec, path, value);
    this.persist();
    this.events.emit("change", { path });
  }

  undo(): void {
    const prev = this.history.undo(this.spec);
    if (prev) this.swap(prev);
  }

  redo(): void {
    const next = this.history.redo(this.spec);
    if (next) this.swap(next);
  }

  get canUndo(): boolean {
    return this.history.canUndo;
  }
  get canRedo(): boolean {
    return this.history.canRedo;
  }

  reset(): void {
    this.history.record(this.snapshot(), "");
    this.swap(defaultSpec());
  }

  /** Apply several edits as one undo step; UI rebuilds via "replace". */
  transaction(mutate: (spec: ThemeSpec) => void): void {
    this.history.record(this.snapshot(), "");
    mutate(this.spec);
    this.persist();
    this.events.emit("replace");
  }

  importSpec(raw: string): boolean {
    try {
      const parsed = JSON.parse(raw) as Partial<ThemeSpec>;
      if (!parsed || typeof parsed !== "object" || !("glass" in parsed)) return false;
      this.history.record(this.snapshot(), "");
      // deep-merge over defaults so older/partial specs still load
      this.swap(migrateSpec(parsed));
      return true;
    } catch {
      return false;
    }
  }

  exportJson(): string {
    return JSON.stringify(this.spec, null, 2);
  }

  /* ---------- stage elements ---------- */

  /** Stage reports its screen size so new elements can spawn in view. */
  setViewportSize(w: number, h: number): void {
    this.viewport = { w, h };
  }

  addElement(kind: ElementKind, opts: Partial<StageElement> = {}): StageElement {
    this.history.record(this.snapshot(), "");
    const els = this.spec.stage.elements;
    const view = this.spec.stage.view;
    const z = els.reduce((m, e) => Math.max(m, e.z), 0) + 1;
    const size = ELEMENT_SIZES[kind];
    const w = opts.w ?? size.w;
    const h = opts.h ?? size.h;
    // spawn centered in the CURRENT viewport (world coords), cascading so
    // repeated adds don't stack exactly on top of each other
    const cascade = (els.length % 8) * 28;
    const cx = (-view.x + this.viewport.w / 2) / view.zoom;
    const cy = (-view.y + this.viewport.h / 2) / view.zoom;
    const el: StageElement = {
      id: nextId(),
      kind,
      title: opts.title ?? kind,
      src: opts.src ?? "",
      x: opts.x ?? Math.round(cx - w / 2 + cascade),
      y: opts.y ?? Math.round(cy - h / 2 + cascade),
      w,
      h,
      z,
      wave: kind === "audio" ? defaultWave() : undefined,
      text:
        kind === "note"
          ? "Edit me. This block exists so you can feel the typography: weight, kerning, line height, size."
          : undefined,
      rows:
        kind === "custom"
          ? ([
              { icon: "star", label: "A row you designed", control: "toggle" },
              { icon: "sliders", label: "Adjust something", control: "slider" },
              { icon: "play", label: "Do the thing", control: "button" },
            ] as CustomRow[])
          : undefined,
      ...(opts.id ? { id: opts.id } : {}),
    };
    els.push(el);
    this.persist();
    this.events.emit("elements", { id: el.id, op: "add" });
    return el;
  }

  removeElement(id: string): void {
    const els = this.spec.stage.elements;
    const i = els.findIndex((e) => e.id === id);
    if (i === -1) return;
    this.history.record(this.snapshot(), "");
    els.splice(i, 1);
    this.persist();
    this.events.emit("elements", { id, op: "remove" });
  }

  /** Patch element fields. Geometry and note text patch nodes in place
      ("change"); anything structural (src, title, kind, rows, wave) emits
      "elements" so the stage rebuilds the element immediately — this is what
      makes freshly picked media appear without any further interaction. */
  updateElement(id: string, patch: Partial<StageElement>, coalesce = ""): void {
    const el = this.spec.stage.elements.find((e) => e.id === id);
    if (!el) return;
    this.history.record(this.snapshot(), coalesce ? `el:${id}:${coalesce}` : "");
    Object.assign(el, patch);
    this.persist();
    const structural = Object.keys(patch).some((k) => !["x", "y", "w", "h", "z", "text"].includes(k));
    if (structural) this.events.emit("elements", { id, op: "update" });
    else this.events.emit("change", { path: `stage.el.${id}` });
  }

  bringToFront(id: string): void {
    const els = this.spec.stage.elements;
    const el = els.find((e) => e.id === id);
    if (!el) return;
    const top = els.reduce((m, e) => Math.max(m, e.z), 0);
    if (el.z !== top || top === 0) {
      el.z = top + 1;
      this.persist();
      this.events.emit("change", { path: `stage.el.${id}.z` });
    }
  }

  element(id: string): StageElement | undefined {
    return this.spec.stage.elements.find((e) => e.id === id);
  }

  /* ---------- canvas view (pan / zoom / snap) — not part of undo history ---------- */

  get view(): StageView {
    return this.spec.stage.view;
  }

  setView(patch: Partial<StageView>): void {
    Object.assign(this.spec.stage.view, patch);
    this.persist();
    this.events.emit("view");
  }

  /* ---------- internals ---------- */

  private snapshot(): ThemeSpec {
    // structuredClone shares immutable strings, so embedded base64 media
    // costs ~nothing per history step (vs. JSON round-trips)
    return structuredClone(this.spec);
  }

  private swap(spec: ThemeSpec): void {
    this.spec = spec;
    this.persist();
    this.events.emit("replace");
  }

  /** Debounced: serializing a media-heavy spec is not free, so writes trail
      the last edit instead of running on every slider tick. */
  private persist(): void {
    if (this.persistTimer) window.clearTimeout(this.persistTimer);
    this.persistTimer = window.setTimeout(() => this.persistNow(), PERSIST_DEBOUNCE_MS);
  }

  private persistNow(): void {
    if (this.persistTimer) {
      window.clearTimeout(this.persistTimer);
      this.persistTimer = 0;
    }
    try {
      const raw = JSON.stringify(this.spec);
      void idbSet(STORE_KEY, raw);
      // small specs also mirror to localStorage (privacy modes, old browsers)
      try {
        if (raw.length <= LS_MIRROR_MAX) localStorage.setItem(STORE_KEY, raw);
        else localStorage.removeItem(STORE_KEY);
      } catch {
        /* quota / privacy mode */
      }
    } catch {
      /* serialization failure — keep the app alive */
    }
  }

  private loadSync(): ThemeSpec | null {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<ThemeSpec>;
      return migrateSpec(parsed);
    } catch {
      return null;
    }
  }
}
