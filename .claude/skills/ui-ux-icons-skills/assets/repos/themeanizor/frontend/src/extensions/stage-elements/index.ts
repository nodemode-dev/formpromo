// extension: stage — add and manage positioned elements (specimen panels,
// iframes, images, video, audio with editable waveform styles, notes).
// Drag elements by their headers on the stage; resize from the corner grip.
// Layout persists in the spec and exports into demo.html.

import type { Engine } from "../../engine";
import type { StageElement, CustomRow } from "../../engine/spec";
import { register } from "../registry";
import { actionRow, chip, slider, selectInput, colorInput, button } from "../../ui/components/controls";
import { icon, allGlyphNames } from "../../ui/icons";

register({
  id: "stage",
  title: "Stage",
  glyph: "stage",
  rebuildOnElements: true,
  order: 6,
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-body";

    box.appendChild(
      actionRow(
        "Add element",
        chip("Specimen", () => engine.addElement("specimen", { title: "Specimen panel" })),
        chip("Custom", () => engine.addElement("custom", { title: "Custom panel" })),
        chip("Image", () => engine.addElement("image", { title: "Image" })),
        chip("Video", () => engine.addElement("video", { title: "Video clip" })),
        chip("Audio", () => engine.addElement("audio", { title: "Audio clip" })),
        chip("Iframe", () => engine.addElement("iframe", { title: "Embedded window" })),
        chip("Note", () => engine.addElement("note", { title: "Text note" }))
      )
    );

    const list = document.createElement("div");
    list.className = "el-list";
    for (const el of engine.spec.stage.elements) list.appendChild(elementRow(engine, el));
    if (engine.spec.stage.elements.length === 0) {
      const hint = document.createElement("div");
      hint.className = "tz-mini";
      hint.textContent = "No elements yet — add one above and drag it around the stage.";
      list.appendChild(hint);
    }
    box.appendChild(list);
    return box;
  },
});

function elementRow(engine: Engine, el: StageElement): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "el-item";

  const head = document.createElement("div");
  head.className = "el-head";
  head.innerHTML = `${icon(glyphFor(el.kind))}`;

  const title = document.createElement("input");
  title.className = "ins-text el-title";
  title.value = el.title;
  title.addEventListener("change", () => engine.updateElement(el.id, { title: title.value }));

  const del = document.createElement("button");
  del.className = "tz-hd-btn";
  del.title = "Remove";
  del.innerHTML = icon("trash");
  del.addEventListener("click", () => engine.removeElement(el.id));

  head.append(title, del);
  wrap.appendChild(head);

  if (el.kind !== "specimen" && el.kind !== "note") {
    const src = document.createElement("input");
    src.className = "ins-text el-src";
    src.placeholder = el.kind === "iframe" ? "https://example.com" : "URL (or use the folder button on the element)";
    const embedded = el.src.startsWith("data:");
    const session = el.src.startsWith("blob:");
    src.value = embedded || session ? "" : el.src;
    if (embedded) src.placeholder = "embedded upload (base64, exports with the kit) — paste a URL to replace";
    if (session) src.placeholder = "session-only file (too large to embed) — paste a URL to replace";
    src.addEventListener("change", () => engine.updateElement(el.id, { src: src.value }));
    wrap.appendChild(src);
  }

  if (el.kind === "custom") {
    wrap.appendChild(rowsEditor(engine, el));
  }

  if (el.kind === "audio" && el.wave) {
    const base = `stage.elements.${engine.spec.stage.elements.indexOf(el)}.wave`;
    wrap.append(
      selectInput(engine, `${base}.style`, "Waveform style", [
        { label: "Bars (bottom)", value: "bars" },
        { label: "Bars (mirrored)", value: "mirror" },
        { label: "Line", value: "line" },
      ]),
      slider(engine, `${base}.barW`, { label: "Bar width", min: 1, max: 10, step: 1, fmt: px }),
      slider(engine, `${base}.gap`, { label: "Bar gap", min: 0, max: 10, step: 1, fmt: px }),
      slider(engine, `${base}.round`, { label: "Bar rounding", min: 0, max: 5, step: 0.5, fmt: px }),
      selectInput(engine, `${base}.colorMode`, "Waveform color", [
        { label: "Accent", value: "accent" },
        { label: "Custom", value: "custom" },
      ]),
      colorInput(engine, `${base}.custom`, "Custom color")
    );
  }

  return wrap;
}

/** Row designer for custom panels: per row pick a glyph (builtin or from the
    icon library), a label, and a control. */
function rowsEditor(engine: Engine, el: StageElement): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "el-rows";
  const rows = el.rows ?? [];

  rows.forEach((row, i) => {
    const line = document.createElement("div");
    line.className = "el-rowline";

    const iconSel = document.createElement("select");
    iconSel.className = "ins-select el-rowicon";
    for (const name of allGlyphNames()) {
      const o = document.createElement("option");
      o.value = name;
      o.textContent = name;
      if (name === row.icon) o.selected = true;
      iconSel.appendChild(o);
    }

    const label = document.createElement("input");
    label.className = "ins-text el-rowlabel";
    label.value = row.label;
    label.placeholder = "label";

    const ctrlSel = document.createElement("select");
    ctrlSel.className = "ins-select el-rowctrl";
    for (const c of ["none", "button", "toggle", "slider", "chips", "text"] as const) {
      const o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      if (c === row.control) o.selected = true;
      ctrlSel.appendChild(o);
    }

    const patchRows = (mut: (rs: CustomRow[]) => void): void => {
      const next = (engine.element(el.id)?.rows ?? []).map((r) => ({ ...r }));
      mut(next);
      engine.updateElement(el.id, { rows: next });
    };

    iconSel.addEventListener("change", () => patchRows((rs) => (rs[i].icon = iconSel.value)));
    label.addEventListener("change", () => patchRows((rs) => (rs[i].label = label.value)));
    ctrlSel.addEventListener("change", () => patchRows((rs) => (rs[i].control = ctrlSel.value as CustomRow["control"])));

    const del = document.createElement("button");
    del.className = "tz-hd-btn";
    del.title = "Remove row";
    del.innerHTML = icon("trash");
    del.addEventListener("click", () => patchRows((rs) => rs.splice(i, 1)));

    line.append(iconSel, label, ctrlSel, del);
    wrap.appendChild(line);
  });

  wrap.appendChild(
    button("Add row", icon("plus"), () => {
      const next = [...(engine.element(el.id)?.rows ?? []), { icon: "dot", label: "New row", control: "none" } as CustomRow];
      engine.updateElement(el.id, { rows: next });
    })
  );
  return wrap;
}

function glyphFor(kind: StageElement["kind"]): string {
  switch (kind) {
    case "image": return "image";
    case "video": return "video";
    case "audio": return "audio";
    case "iframe": return "browser";
    case "note": return "note";
    default: return "panel";
  }
}

function px(v: number): string {
  return v + "px";
}
