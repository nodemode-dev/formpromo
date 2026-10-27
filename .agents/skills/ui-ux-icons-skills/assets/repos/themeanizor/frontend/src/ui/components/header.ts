// Top header bar: theme name, undo/redo, import theme.json, export the full
// kit zip, reset. The bar itself is a glass panel, so it previews the
// material too.

import type { Engine } from "../../engine";
import { buildKitZip, slugify } from "../../engine/export";
import { icon, fixedIcon } from "../icons";

export function downloadBlob(blob: Blob, filename: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function mountHeader(host: HTMLElement, engine: Engine): HTMLElement {
  const bar = document.createElement("header");
  bar.className = "glass topbar";
  host.appendChild(bar);

  const brand = document.createElement("div");
  brand.className = "brand";
  brand.innerHTML = `${fixedIcon("logo", 22, 1.8)}<span class="brand-name">themeanizor</span>`;

  const name = document.createElement("input");
  name.className = "ins-text theme-name";
  name.value = engine.spec.meta.name;
  name.title = "Theme name (used for the exported kit)";
  name.addEventListener("change", () => engine.set("meta.name", name.value || "untitled-theme"));

  const spacer = document.createElement("div");
  spacer.className = "spacer";

  const mkBtn = (glyph: string, label: string, onClick: () => void, primary = false): HTMLButtonElement => {
    const b = document.createElement("button");
    b.className = "tz-btn top" + (primary ? " primary" : "");
    b.innerHTML = `${icon(glyph)}<span>${label}</span>`;
    b.title = label;
    b.addEventListener("click", onClick);
    return b;
  };

  const undoBtn = mkBtn("undo", "Undo", () => engine.undo());
  const redoBtn = mkBtn("redo", "Redo", () => engine.redo());

  const importBtn = mkBtn("upload", "Import", () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return;
      void file.text().then((text) => {
        if (!engine.importSpec(text)) window.alert("Not a valid theme.json for themeanizor.");
      });
    });
    input.click();
  });

  const exportBtn = mkBtn(
    "download",
    "Export kit",
    () => downloadBlob(buildKitZip(engine.spec), `${slugify(engine.spec.meta.name)}-theme-kit.zip`),
    true
  );

  const resetBtn = mkBtn("reset", "Reset", () => {
    if (window.confirm("Reset the theme to defaults? (This is undoable.)")) engine.reset();
  });

  const syncButtons = (): void => {
    undoBtn.disabled = !engine.canUndo;
    redoBtn.disabled = !engine.canRedo;
    name.value = engine.spec.meta.name;
  };
  engine.events.on("change", syncButtons);
  engine.events.on("replace", syncButtons);
  syncButtons();

  window.addEventListener("keydown", (e) => {
    const meta = e.metaKey || e.ctrlKey;
    if (!meta || (e.target as HTMLElement)?.tagName === "INPUT") return;
    if (e.key === "z" && !e.shiftKey) {
      e.preventDefault();
      engine.undo();
    } else if ((e.key === "z" && e.shiftKey) || e.key === "y") {
      e.preventDefault();
      engine.redo();
    }
  });

  bar.append(brand, name, spacer, undoBtn, redoBtn, importBtn, resetBtn, exportBtn);
  return bar;
}
