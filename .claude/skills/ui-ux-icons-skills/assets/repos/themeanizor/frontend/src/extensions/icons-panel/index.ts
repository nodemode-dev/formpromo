// extension: icons — sizing, stroke, color source (currentColor / accent /
// custom), placement inside buttons, gap, and the optional plate (fill +
// outline + rounding) behind icons.
import type { Engine } from "../../engine";
import { register } from "../registry";
import { slider, selectInput, toggleInput, colorInput } from "../../ui/components/controls";

register({
  id: "icons",
  title: "Icons",
  glyph: "shapes",
  presetPaths: ["icons"],
  order: 4,
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-body";
    box.append(
      slider(engine, "icons.size", { label: "Size", min: 12, max: 30, step: 1, fmt: px }),
      slider(engine, "icons.stroke", { label: "Stroke width", min: 0.8, max: 3.2, step: 0.1 }),
      selectInput(engine, "icons.colorMode", "Color source", [
        { label: "Inherit (currentColor)", value: "inherit" },
        { label: "Accent", value: "accent" },
        { label: "Custom", value: "custom" },
      ]),
      colorInput(engine, "icons.custom", "Custom color"),
      selectInput(engine, "icons.placement", "Placement in buttons", [
        { label: "Left of label", value: "left" },
        { label: "Right of label", value: "right" },
        { label: "Above label", value: "top" },
        { label: "Icon only", value: "only" },
      ]),
      slider(engine, "icons.gap", { label: "Icon-label gap", min: 0, max: 18, step: 1, fmt: px }),
      toggleInput(engine, "icons.plate", "Plate behind icon"),
      slider(engine, "icons.plateAlpha", { label: "Plate fill", min: 0, max: 0.35, step: 0.01, fmt: pc }),
      slider(engine, "icons.plateOutline", { label: "Plate outline", min: 0, max: 0.5, step: 0.01, fmt: pc }),
      slider(engine, "icons.plateRadius", { label: "Plate rounding", min: 0, max: 16, step: 1, fmt: px })
    );
    return box;
  },
});

function px(v: number): string {
  return v + "px";
}
function pc(v: number): string {
  return Math.round(v * 100) + "%";
}
