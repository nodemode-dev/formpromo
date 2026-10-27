// extension: colors — shell + accent colors, corner bloom, accent presets.
import type { Engine } from "../../engine";
import { register } from "../registry";
import { slider, colorInput, actionRow, chip, button } from "../../ui/components/controls";
import { icon } from "../../ui/icons";

const PRESETS: { label: string; a: string; b: string }[] = [
  { label: "Azure", a: "#4f8cff", b: "#6aa5ff" },
  { label: "Aurora", a: "#2ee6c4", b: "#4ff5da" },
  { label: "Magma", a: "#ff9448", b: "#ffb06e" },
  { label: "Orchid", a: "#c661ff", b: "#d688ff" },
  { label: "Lime", a: "#7ee262", b: "#9bef82" },
];

register({
  id: "colors",
  title: "Colors",
  glyph: "palette",
  order: 0,
  presetPaths: ["colors"],
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-body";
    box.append(
      actionRow(
        "Accent presets",
        ...PRESETS.map((p) =>
          chip(p.label, () =>
            engine.transaction((spec) => {
              spec.colors.accent = p.a;
              spec.colors.accent2 = p.b;
            }),
          p.a)
        )
      ),
      actionRow(
        "Derive from accent",
        button("Accents", icon("swatch"), () => derive(engine, false)),
        button("Full palette", icon("palette"), () => derive(engine, true))
      ),
      colorInput(engine, "colors.accent", "Accent"),
      colorInput(engine, "colors.accent2", "Accent 2 (gradients)"),
      colorInput(engine, "colors.bg", "Background"),
      colorInput(engine, "colors.text", "Text"),
      colorInput(engine, "colors.textMuted", "Muted text"),
      slider(engine, "colors.bloom", { label: "Corner bloom", min: 0, max: 0.2, step: 0.005, fmt: pc })
    );
    return box;
  },
});

function pc(v: number): string {
  return Math.round(v * 100) + "%";
}

/* ---------- palette derivation ---------- */

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h * 360, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  s = Math.min(1, Math.max(0, s));
  l = Math.min(1, Math.max(0, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb: [number, number, number];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  const to = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return "#" + to(rgb[0]) + to(rgb[1]) + to(rgb[2]);
}

/** Generate the rest of the palette from the current accent. "Accents"
    derives accent2 only; "Full palette" also tints bg / text / muted with
    the accent's hue so the whole theme keys off one base color. */
function derive(engine: Engine, full: boolean): void {
  const [h, s, l] = hexToHsl(engine.spec.colors.accent);
  engine.transaction((spec) => {
    spec.colors.accent2 = hslToHex(h + 14, Math.min(1, s * 1.05), Math.min(0.86, l + 0.09));
    if (full) {
      spec.colors.bg = hslToHex(h, Math.min(0.5, s * 0.55), 0.025);
      spec.colors.text = hslToHex(h, Math.min(0.3, s * 0.18), 0.955);
      spec.colors.textMuted = hslToHex(h, Math.min(0.25, s * 0.14), 0.66);
      spec.glass.tint = hslToHex(h, Math.min(0.4, s * 0.3), 0.07);
    }
  });
}
