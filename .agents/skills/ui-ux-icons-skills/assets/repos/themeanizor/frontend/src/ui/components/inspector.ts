// The inspector column. Sections come from the extension registry and are
// rendered as real .tz-panel glass panels — so the panel-anatomy controls you
// tweak restyle the very panels you're tweaking them in. Rebuilds fully on
// engine "replace" (undo/redo/import/reset/transactions); on stage element
// changes only sections that opted in (rebuildOnElements) re-render, so the
// rest of the column never flashes or drops focus.

import type { Engine } from "../../engine";
import { allSections } from "../../extensions/registry";
import { icon } from "../icons";
import { presetBar } from "./presetbar";

const openState = new Map<string, boolean>();

export function mountInspector(host: HTMLElement, engine: Engine): HTMLElement {
  const col = document.createElement("aside");
  col.className = "inspector";
  host.appendChild(col);

  const bodies = new Map<string, HTMLElement>();

  function buildBody(sectionId: string): void {
    const section = allSections().find((s) => s.id === sectionId);
    const bd = bodies.get(sectionId);
    if (!section || !bd) return;
    bd.innerHTML = "";
    if (section.presetPaths?.length) bd.appendChild(presetBar(engine, section.id, section.presetPaths));
    bd.appendChild(section.build(engine));
  }

  function render(): void {
    col.innerHTML = "";
    bodies.clear();
    for (const section of allSections()) {
      const open = openState.get(section.id) ?? section.order < 2;
      const panel = document.createElement("section");
      panel.className = "glass tz-panel ins-panel" + (open ? "" : " collapsed");

      const hd = document.createElement("header");
      hd.className = "tz-panel-hd";
      hd.innerHTML = `${icon(section.glyph)}<div class="tz-panel-title">${section.title}</div>
        <button class="tz-hd-btn collapse" aria-label="Collapse">${icon("chevronDown")}</button>`;
      hd.addEventListener("click", (e) => {
        if ((e.target as HTMLElement).closest("input,select,button:not(.collapse)")) return;
        const collapsed = panel.classList.toggle("collapsed");
        openState.set(section.id, !collapsed);
      });

      const bd = document.createElement("div");
      bd.className = "tz-panel-bd";
      bodies.set(section.id, bd);
      buildBody(section.id);

      panel.append(hd, bd);
      col.appendChild(panel);
    }
  }

  engine.events.on("replace", render);
  engine.events.on("elements", () => {
    for (const section of allSections()) if (section.rebuildOnElements) buildBody(section.id);
  });
  render();
  return col;
}
