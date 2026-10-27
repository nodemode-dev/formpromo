// Inspector control builders. Every control binds a dotted spec path on the
// engine; slider/color drags coalesce into one undo step via their path.
// Controls are rebuilt wholesale on engine "replace" (undo/redo/import), so
// they never need to watch for external changes themselves.

import type { Engine } from "../../engine";

function rowEl(label: string, control: HTMLElement, wide = false): HTMLElement {
  const row = document.createElement("div");
  row.className = "ins-row" + (wide ? " wide" : "");
  const lab = document.createElement("label");
  lab.className = "ins-label";
  lab.textContent = label;
  row.append(lab, control);
  return row;
}

export function slider(
  engine: Engine,
  path: string,
  o: { label: string; min: number; max: number; step: number; fmt?: (v: number) => string }
): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "ins-ctl slider";
  const input = document.createElement("input");
  input.type = "range";
  input.className = "tz-range";
  input.min = String(o.min);
  input.max = String(o.max);
  input.step = String(o.step);
  const out = document.createElement("span");
  out.className = "ins-val";
  const fmt = o.fmt ?? ((v: number) => String(v));

  const sync = (): void => {
    const v = engine.get<number>(path);
    input.value = String(v);
    out.textContent = fmt(v);
    input.style.setProperty("--fill", `${((v - o.min) / (o.max - o.min)) * 100}%`);
  };
  sync();
  input.addEventListener("input", () => {
    engine.set(path, Number(input.value), path);
    sync();
  });
  wrap.append(input, out);
  return rowEl(o.label, wrap);
}

export function colorInput(engine: Engine, path: string, label: string): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "ins-ctl color";
  const input = document.createElement("input");
  input.type = "color";
  input.value = engine.get<string>(path);
  const hex = document.createElement("span");
  hex.className = "ins-val mono";
  hex.textContent = input.value;
  input.addEventListener("input", () => {
    engine.set(path, input.value, path);
    hex.textContent = input.value;
  });
  wrap.append(input, hex);
  return rowEl(label, wrap);
}

export function selectInput(
  engine: Engine,
  path: string,
  label: string,
  options: { label: string; value: string }[]
): HTMLElement {
  const sel = document.createElement("select");
  sel.className = "ins-select";
  for (const opt of options) {
    const o = document.createElement("option");
    o.value = opt.value;
    o.textContent = opt.label;
    sel.appendChild(o);
  }
  const cur = engine.get<string>(path);
  sel.value = cur;
  if (sel.value !== cur) {
    // current value isn't among presets (e.g. hand-edited font stack)
    const o = document.createElement("option");
    o.value = cur;
    o.textContent = "(current)";
    sel.appendChild(o);
    sel.value = cur;
  }
  sel.addEventListener("change", () => engine.set(path, sel.value));
  return rowEl(label, sel);
}

export function toggleInput(engine: Engine, path: string, label: string): HTMLElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tz-toggle" + (engine.get<boolean>(path) ? " on" : "");
  btn.setAttribute("aria-label", label);
  btn.addEventListener("click", () => {
    const next = !engine.get<boolean>(path);
    engine.set(path, next);
    btn.classList.toggle("on", next);
  });
  return rowEl(label, btn);
}

export function textInput(
  engine: Engine,
  path: string,
  label: string,
  placeholder = ""
): HTMLElement {
  const input = document.createElement("input");
  input.type = "text";
  input.className = "ins-text";
  input.placeholder = placeholder;
  input.value = engine.get<string>(path);
  input.addEventListener("change", () => engine.set(path, input.value));
  return rowEl(label, input, true);
}

/** Free-form action row (chips, buttons) with an optional leading label. */
export function actionRow(label: string | null, ...els: HTMLElement[]): HTMLElement {
  const row = document.createElement("div");
  row.className = "ins-row wide actions";
  if (label) {
    const lab = document.createElement("label");
    lab.className = "ins-label";
    lab.textContent = label;
    row.appendChild(lab);
  }
  const box = document.createElement("div");
  box.className = "ins-actions";
  box.append(...els);
  row.appendChild(box);
  return row;
}

export function chip(label: string, onClick: () => void, swatch?: string): HTMLElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tz-chip";
  if (swatch) {
    const dot = document.createElement("span");
    dot.className = "chip-swatch";
    dot.style.background = swatch;
    b.appendChild(dot);
  }
  const span = document.createElement("span");
  span.textContent = label;
  b.appendChild(span);
  b.addEventListener("click", onClick);
  return b;
}

export function button(label: string, iconHtml: string, onClick: () => void, primary = false): HTMLElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tz-btn" + (primary ? " primary" : "");
  b.innerHTML = `${iconHtml}<span>${label}</span>`;
  b.addEventListener("click", onClick);
  return b;
}
