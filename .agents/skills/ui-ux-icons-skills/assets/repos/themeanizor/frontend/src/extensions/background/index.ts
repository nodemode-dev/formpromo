// extension: background — the interactive pointer-reactive lattice: pattern,
// influence-area shape & radius, trail behavior, cell geometry, intensities.
import type { Engine } from "../../engine";
import { register } from "../registry";
import { slider, selectInput, toggleInput, actionRow, chip, button } from "../../ui/components/controls";
import { parseSvgUpload } from "../../lib/iconlib";
import { fileToDataUrl } from "../../lib/media";
import { icon } from "../../ui/icons";
import { nextId } from "../../engine/spec";

register({
  id: "background",
  title: "Background FX",
  glyph: "grid",
  order: 2,
  presetPaths: ["background"],
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-body";
    box.append(
      toggleInput(engine, "background.enabled", "Interactive background"),
      groupTitle("Pattern"),
      selectInput(engine, "background.pattern", "Pattern", [
        { label: "Rounded cells", value: "cells" },
        { label: "Dots", value: "dots" },
        { label: "Crosses", value: "crosses" },
        { label: "Grid lines", value: "lines" },
        { label: "Diamonds", value: "diamonds" },
        { label: "Hexagons", value: "hexagons" },
        { label: "Triangles", value: "triangles" },
        { label: "Rings", value: "rings" },
        { label: "Chevrons", value: "chevrons" },
        { label: "Slashes", value: "slashes" },
        { label: "Asterisks", value: "asterisks" },
        { label: "Waves", value: "waves" },
        ...engine.spec.background.customPatterns.map((p) => ({ label: p.name + " (custom)", value: "custom:" + p.id })),
      ]),
      actionRow(
        "Import pattern",
        button("SVG file", icon("upload"), () => importPatternFile(engine)),
        button("Paste path", icon("plus"), () => importPatternPath(engine)),
        ...(engine.spec.background.customPatterns.length
          ? [button("Remove", icon("trash"), () => removeCustom(engine, "customPatterns", "pattern"))]
          : [])
      ),
      slider(engine, "background.cell", { label: "Cell size", min: 24, max: 140, step: 2, fmt: px }),
      slider(engine, "background.inset", { label: "Cell gap", min: 0, max: 16, step: 1, fmt: px }),
      slider(engine, "background.corner", { label: "Cell corner", min: 0, max: 28, step: 1, fmt: px }),
      slider(engine, "background.lineWidth", { label: "Stroke width", min: 0.5, max: 5, step: 0.5, fmt: px }),
      toggleInput(engine, "background.fillCells", "Fill cells"),
      groupTitle("Pointer influence"),
      slider(engine, "background.radius", { label: "Effect radius", min: 80, max: 720, step: 10, fmt: px }),
      selectInput(engine, "background.shape", "Effect area shape", [
        { label: "Circle", value: "circle" },
        { label: "Square", value: "square" },
        { label: "Diamond", value: "diamond" },
        { label: "Ellipse (wide)", value: "ellipse-h" },
        { label: "Ellipse (tall)", value: "ellipse-v" },
        ...engine.spec.background.customShapes.map((c) => ({ label: c.name + " (custom)", value: "custom:" + c.id })),
      ]),
      actionRow(
        "New shape",
        chip("Triangle", () => addShape(engine, "Triangle", 3, 1, 0)),
        chip("Pentagon", () => addShape(engine, "Pentagon", 5, 1, -90)),
        chip("Hexagon", () => addShape(engine, "Hexagon", 6, 1, 0)),
        chip("Star", () => addShape(engine, "Star", 5, 0.45, -90)),
        chip("Burst", () => addShape(engine, "Burst", 10, 0.55, 0)),
        ...(engine.spec.background.customShapes.length
          ? [chip("Remove…", () => removeCustom(engine, "customShapes", "shape"))]
          : [])
      ),
      ...shapeTuning(engine),
      slider(engine, "background.follow", { label: "Pointer follow", min: 0.02, max: 1, step: 0.02 }),
      groupTitle("Trail"),
      selectInput(engine, "background.trail", "Trail mode", [
        { label: "Fade (attack/release)", value: "fade" },
        { label: "Comet (directional tail)", value: "comet" },
        { label: "Pulse (one-shot burn)", value: "pulse" },
      ]),
      slider(engine, "background.attack", { label: "Attack", min: 0.02, max: 1, step: 0.02 }),
      slider(engine, "background.release", { label: "Release", min: 0.005, max: 0.3, step: 0.005 }),
      slider(engine, "background.jitter", { label: "Cell jitter", min: 0, max: 1, step: 0.05, fmt: pc }),
      groupTitle("Intensity"),
      slider(engine, "background.strokeAlpha", { label: "Cell alpha", min: 0.05, max: 1, step: 0.05, fmt: pc }),
      slider(engine, "background.washAlpha", { label: "Cursor wash", min: 0, max: 0.2, step: 0.005, fmt: pc }),
      groupTitle("Background image"),
      actionRow(
        engine.spec.background.image.src ? "Image loaded" : "No image",
        button("Upload", icon("upload"), () => importBgImage(engine)),
        button("URL", icon("browser"), () => {
          const url = window.prompt("Image URL:", "");
          if (url) engine.set("background.image.src", url);
        }),
        ...(engine.spec.background.image.src
          ? [button("Clear", icon("trash"), () => engine.set("background.image.src", ""))]
          : [])
      ),
      selectInput(engine, "background.image.fit", "Fit", [
        { label: "Cover", value: "cover" },
        { label: "Contain", value: "contain" },
        { label: "Tile", value: "tile" },
      ]),
      slider(engine, "background.image.opacity", { label: "Opacity", min: 0, max: 1, step: 0.02, fmt: pc }),
      slider(engine, "background.image.blur", { label: "Blur", min: 0, max: 40, step: 1, fmt: px }),
      slider(engine, "background.image.brightness", { label: "Brightness", min: 0.2, max: 2, step: 0.05 }),
      slider(engine, "background.image.hue", { label: "Hue shift", min: -180, max: 180, step: 5, fmt: (v) => v + "\u00b0" })
    );
    return box;
  },
});

/** Sliders for the selected custom shape (sides / star ratio / rotation). */
function shapeTuning(engine: Engine): HTMLElement[] {
  const cur = engine.spec.background.shape;
  if (!cur.startsWith("custom:")) return [];
  const i = engine.spec.background.customShapes.findIndex((c) => "custom:" + c.id === cur);
  if (i === -1) return [];
  const base = `background.customShapes.${i}`;
  return [
    slider(engine, `${base}.sides`, { label: "Shape sides", min: 3, max: 16, step: 1 }),
    slider(engine, `${base}.star`, { label: "Star depth", min: 0.2, max: 1, step: 0.05, fmt: (v) => (v >= 1 ? "polygon" : Math.round(v * 100) + "%") }),
    slider(engine, `${base}.rotation`, { label: "Rotation", min: -180, max: 180, step: 5, fmt: (v) => v + "\u00b0" }),
  ];
}

function addShape(engine: Engine, name: string, sides: number, star: number, rotation: number): void {
  const id = nextId();
  engine.transaction((spec) => {
    spec.background.customShapes.push({ id, name, sides, star, rotation });
    spec.background.shape = "custom:" + id;
  });
}

function removeCustom(engine: Engine, key: "customPatterns" | "customShapes", label: string): void {
  const list = engine.spec.background[key];
  const names = list.map((c, i) => `${i + 1}. ${c.name}`).join("\n");
  const pick = window.prompt(`Remove which custom ${label}?\n${names}\n\nEnter the number:`, "1");
  const i = pick ? parseInt(pick, 10) - 1 : -1;
  if (i < 0 || i >= list.length) return;
  const removed = list[i];
  engine.transaction((spec) => {
    (spec.background[key] as { id: string }[]).splice(i, 1);
    if (key === "customPatterns" && spec.background.pattern === "custom:" + removed.id) spec.background.pattern = "cells";
    if (key === "customShapes" && spec.background.shape === "custom:" + removed.id) spec.background.shape = "circle";
  });
}

function addPattern(engine: Engine, name: string, path: string): void {
  const id = nextId();
  engine.transaction((spec) => {
    spec.background.customPatterns.push({ id, name, path });
    spec.background.pattern = "custom:" + id;
  });
}

function importPatternFile(engine: Engine): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/svg+xml,.svg";
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) return;
    void file.text().then((text) => {
      const parsed = parseSvgUpload(text);
      const m = text.match(/\sd="([^"]+)"/);
      if (!parsed || !m) {
        window.alert("Could not read a path from that SVG. Patterns need at least one <path d=\"...\">.");
        return;
      }
      // scale the path's coordinate space to the 24-grid via a wrapper group
      // is not possible in a bare path; require 24-box or accept as-is
      addPattern(engine, file.name.replace(/\.svg$/i, ""), m[1]);
    });
  });
  input.click();
}

function importPatternPath(engine: Engine): void {
  const d = window.prompt('SVG path "d" on a 24\u00d724 grid (e.g. M4 12h16M12 4v16):', "");
  if (!d) return;
  const name = window.prompt("Pattern name:", "my-pattern") || "my-pattern";
  addPattern(engine, name, d);
}

function importBgImage(engine: Engine): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      // large files as blob: works live, but won't persist or export
      engine.set("background.image.src", URL.createObjectURL(file));
      window.alert("Image over 2.5MB: loaded for this session only (too large to embed in the theme). Use a URL or a smaller file to make it persist and export.");
      return;
    }
    void fileToDataUrl(file).then((data) => {
      if (data) engine.set("background.image.src", data);
    });
  });
  input.click();
}

function groupTitle(t: string): HTMLElement {
  const d = document.createElement("div");
  d.className = "tz-group-title";
  d.textContent = t;
  return d;
}
function px(v: number): string {
  return v + "px";
}
function pc(v: number): string {
  return Math.round(v * 100) + "%";
}
