// Icon library — search 40,000+ inline currentColor SVG icons (12 sets,
// bundled under public/icons/) and add any of them to the theme as a named
// glyph. Glyphs live in spec.icons.customGlyphs, render everywhere the
// builtin glyphs do (panels, app chrome, exports), and OVERRIDE builtins on
// name collisions — name one "download" and the app reskins live. Also
// accepts direct SVG uploads and pasted SVG markup.

import type { Engine } from "../../engine";
import { register } from "../registry";
import { actionRow, button } from "../../ui/components/controls";
import { icon } from "../../ui/icons";
import { glyphSvg } from "../../lib/glyphs";
import {
  loadManifest,
  ensureSet,
  isSetLoaded,
  search,
  normalizeBody,
  parseSvgUpload,
  type IconSetMeta,
  type IconHit,
} from "../../lib/iconlib";

register({
  id: "icon-library",
  title: "Icon library",
  glyph: "star",
  order: 4.5,
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-stack";

    /* ---- search row ---- */
    const searchRow = document.createElement("div");
    searchRow.className = "ins-row";
    searchRow.innerHTML = `<span class="ins-label">Search</span>`;
    const input = document.createElement("input");
    input.className = "ins-text";
    input.placeholder = "search 40k+ icons\u2026";
    searchRow.appendChild(input);
    box.appendChild(searchRow);

    /* ---- set selector / loader ---- */
    const setRow = document.createElement("div");
    setRow.className = "ins-row";
    setRow.innerHTML = `<span class="ins-label">Set</span>`;
    const setSel = document.createElement("select");
    setSel.className = "ins-select";
    setSel.innerHTML = `<option value="">all loaded</option>`;
    setRow.appendChild(setSel);
    box.appendChild(setRow);

    const adaptRow = document.createElement("label");
    adaptRow.className = "ins-row iconlib-adapt";
    adaptRow.innerHTML = `<span class="ins-label">Adapt stroke to theme</span>`;
    const adapt = document.createElement("input");
    adapt.type = "checkbox";
    adapt.checked = true;
    adaptRow.appendChild(adapt);
    box.appendChild(adaptRow);

    const status = document.createElement("div");
    status.className = "tz-mini iconlib-status";
    box.appendChild(status);

    const grid = document.createElement("div");
    grid.className = "iconlib-grid";
    box.appendChild(grid);

    /* ---- upload / paste ---- */
    box.appendChild(
      actionRow(
        "Custom SVG",
        button("Upload", icon("upload"), () => uploadSvg(engine)),
        button("Paste", icon("copy"), () => pasteSvg(engine))
      )
    );

    /* ---- current custom glyphs ---- */
    const mine = document.createElement("div");
    mine.className = "iconlib-mine";
    box.appendChild(mine);

    const renderMine = (): void => {
      const glyphs = engine.spec.icons.customGlyphs;
      mine.innerHTML = glyphs.length ? `<div class="tz-group-title">Your glyphs</div>` : "";
      for (const g of glyphs) {
        const row = document.createElement("div");
        row.className = "ins-row iconlib-row";
        row.innerHTML = `<span class="icon">${glyphSvg({ body: g.body, w: g.w, h: g.h }, 18)}</span><span class="ins-label iconlib-name">${g.name}</span>`;
        const del = document.createElement("button");
        del.className = "tz-hd-btn";
        del.title = "Remove glyph";
        del.innerHTML = icon("trash");
        del.addEventListener("click", () => {
          engine.transaction((spec) => {
            spec.icons.customGlyphs = spec.icons.customGlyphs.filter((x) => x.name !== g.name);
          });
        });
        row.appendChild(del);
        mine.appendChild(row);
      }
    };
    renderMine();
    /* ---- dataset plumbing ---- */
    let sets: IconSetMeta[] = [];

    const renderResults = (): void => {
      const hits = search(input.value, setSel.value, 72);
      grid.innerHTML = "";
      if (hits.length === 0) {
        grid.innerHTML = `<div class="tz-mini">${input.value ? "no matches in loaded sets" : "type to search"}</div>`;
        return;
      }
      for (const hit of hits) grid.appendChild(resultCell(engine, hit, adapt));
    };

    const loadedCount = (): string => {
      const loaded = sets.filter((s) => isSetLoaded(s.prefix));
      const n = loaded.reduce((a, s) => a + s.count, 0);
      return `${n.toLocaleString()} icons in ${loaded.length}/${sets.length} sets loaded`;
    };

    const loadSet = async (prefix: string): Promise<void> => {
      status.textContent = `loading ${prefix}\u2026`;
      try {
        await ensureSet(prefix);
        status.textContent = loadedCount();
        renderResults();
      } catch {
        status.textContent = "icon data unavailable (is the dev server running?)";
      }
    };

    void loadManifest()
      .then(async (man) => {
        sets = man.sets;
        for (const s of sets) {
          const o = document.createElement("option");
          o.value = s.prefix;
          o.textContent = `${s.name} (${s.count.toLocaleString()})`;
          setSel.appendChild(o);
        }
        // preload the two most useful sets; others load on demand
        await loadSet("customized");
        await loadSet("lucide");
      })
      .catch(() => {
        status.textContent = "icon data unavailable (is the dev server running?)";
      });

    setSel.addEventListener("change", () => {
      if (setSel.value && !isSetLoaded(setSel.value)) void loadSet(setSel.value);
      else renderResults();
    });

    let t = 0;
    input.addEventListener("input", () => {
      window.clearTimeout(t);
      t = window.setTimeout(renderResults, 120);
    });

    return box;
  },
});

function resultCell(engine: Engine, hit: IconHit, adapt: HTMLInputElement): HTMLElement {
  const cell = document.createElement("button");
  cell.className = "iconlib-cell";
  cell.title = `${hit.set}:${hit.name}\nclick to add as a glyph`;
  cell.innerHTML = glyphSvg({ body: hit.body, w: hit.w, h: hit.h }, 20);
  cell.addEventListener("click", () => {
    const name = window.prompt(
      "Glyph name (use a builtin name like download / play / search to REPLACE that icon everywhere):",
      hit.name
    );
    if (!name) return;
    addGlyph(engine, name.trim(), normalizeBody(hit.body, adapt.checked), hit.w, hit.h);
  });
  return cell;
}

function addGlyph(engine: Engine, name: string, body: string, w: number, h: number): void {
  if (!name) return;
  engine.transaction((spec) => {
    spec.icons.customGlyphs = spec.icons.customGlyphs.filter((g) => g.name !== name);
    spec.icons.customGlyphs.push({ name, body, w, h });
  });
}

function uploadSvg(engine: Engine): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/svg+xml,.svg";
  input.multiple = true;
  input.addEventListener("change", () => {
    for (const file of input.files ?? []) {
      void file.text().then((text) => {
        const parsed = parseSvgUpload(text);
        if (!parsed) {
          window.alert(`Could not parse ${file.name} as SVG.`);
          return;
        }
        addGlyph(engine, file.name.replace(/\.svg$/i, ""), parsed.body, parsed.w, parsed.h);
      });
    }
  });
  input.click();
}

function pasteSvg(engine: Engine): void {
  const text = window.prompt("Paste full <svg>\u2026</svg> markup:", "");
  if (!text) return;
  const parsed = parseSvgUpload(text);
  if (!parsed) {
    window.alert("Could not parse that as SVG.");
    return;
  }
  const name = window.prompt("Glyph name:", "custom-icon");
  if (!name) return;
  addGlyph(engine, name.trim(), parsed.body, parsed.w, parsed.h);
}
