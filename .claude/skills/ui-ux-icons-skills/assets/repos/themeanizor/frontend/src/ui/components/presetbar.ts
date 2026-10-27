// Generic preset bar mounted at the top of every inspector section: pick a
// saved preset to apply it (one undo step), save the section's current values
// under a name, or delete the selected preset.

import type { Engine } from "../../engine";
import { listPresets, savePreset, removePreset } from "../../lib/presets";
import { icon } from "../icons";

export function presetBar(engine: Engine, section: string, paths: string[]): HTMLElement {
  const row = document.createElement("div");
  row.className = "preset-bar";

  const sel = document.createElement("select");
  sel.className = "ins-select preset-sel";

  const fill = (): void => {
    sel.innerHTML = `<option value="">presets…</option>`;
    for (const p of listPresets(section)) {
      const o = document.createElement("option");
      o.value = p.name;
      o.textContent = p.name;
      sel.appendChild(o);
    }
  };
  fill();

  sel.addEventListener("change", () => {
    const p = listPresets(section).find((x) => x.name === sel.value);
    if (!p) return;
    engine.transaction((spec) => {
      for (const path of paths) {
        const data = p.data[path];
        if (data === undefined) continue;
        const parts = path.split(".");
        let cur: any = spec;
        for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
        // merge so presets saved before new fields existed still apply cleanly
        const clone = JSON.parse(JSON.stringify(data));
        const target = cur[parts[parts.length - 1]];
        if (target && typeof target === "object" && !Array.isArray(target) && clone && typeof clone === "object" && !Array.isArray(clone)) {
          Object.assign(target, clone);
        } else {
          cur[parts[parts.length - 1]] = clone;
        }
      }
    });
  });

  const saveBtn = document.createElement("button");
  saveBtn.className = "tz-hd-btn";
  saveBtn.title = "Save current values as a preset";
  saveBtn.innerHTML = icon("save");
  saveBtn.addEventListener("click", () => {
    const name = window.prompt("Preset name:", sel.value || "");
    if (!name) return;
    const data: Record<string, unknown> = {};
    for (const path of paths) data[path] = JSON.parse(JSON.stringify(engine.get(path)));
    savePreset(section, { name, data });
    fill();
    sel.value = name;
  });

  const delBtn = document.createElement("button");
  delBtn.className = "tz-hd-btn";
  delBtn.title = "Delete selected preset";
  delBtn.innerHTML = icon("trash");
  delBtn.addEventListener("click", () => {
    if (!sel.value) return;
    if (!window.confirm(`Delete preset "${sel.value}"?`)) return;
    removePreset(section, sel.value);
    fill();
  });

  row.append(sel, saveBtn, delBtn);
  return row;
}
