// extension: glass — the liquid-glass material: fill, blur stack, rim, sheen,
// shadows, corner rounding and shape.
import type { Engine } from "../../engine";
import { register } from "../registry";
import { slider, colorInput, selectInput } from "../../ui/components/controls";

register({
  id: "glass",
  title: "Liquid glass",
  glyph: "glass",
  presetPaths: ["glass"],
  order: 1,
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-body";
    box.append(
      groupTitle("Material"),
      colorInput(engine, "glass.tint", "Tint"),
      slider(engine, "glass.tintAlpha", { label: "Tint opacity", min: 0, max: 1, step: 0.01, fmt: pc }),
      slider(engine, "glass.blur", { label: "Backdrop blur", min: 0, max: 80, step: 1, fmt: px }),
      slider(engine, "glass.saturate", { label: "Saturation", min: 60, max: 300, step: 5, fmt: (v) => v + "%" }),
      slider(engine, "glass.brightness", { label: "Brightness", min: 0.8, max: 1.4, step: 0.01 }),
      groupTitle("Shape"),
      selectInput(engine, "glass.shape", "Corner shape", [
        { label: "Rounded", value: "rounded" },
        { label: "Pill", value: "pill" },
        { label: "Sharp", value: "sharp" },
        { label: "Scoop (asymmetric)", value: "scoop" },
      ]),
      slider(engine, "glass.radius", { label: "Corner radius", min: 0, max: 32, step: 1, fmt: px }),
      groupTitle("Rim & sheen"),
      slider(engine, "glass.rimWidth", { label: "Rim width", min: 0, max: 3, step: 0.5, fmt: px }),
      slider(engine, "glass.rimTop", { label: "Rim top", min: 0, max: 0.8, step: 0.01, fmt: pc }),
      slider(engine, "glass.rimMid", { label: "Rim mid", min: 0, max: 0.4, step: 0.01, fmt: pc }),
      slider(engine, "glass.rimBottom", { label: "Rim bottom", min: 0, max: 0.3, step: 0.01, fmt: pc }),
      slider(engine, "glass.sheen", { label: "Specular sheen", min: 0, max: 0.3, step: 0.005, fmt: pc }),
      groupTitle("Shadow"),
      slider(engine, "glass.shadowY", { label: "Drop offset", min: 0, max: 48, step: 1, fmt: px }),
      slider(engine, "glass.shadowBlur", { label: "Drop blur", min: 0, max: 120, step: 2, fmt: px }),
      slider(engine, "glass.shadowAlpha", { label: "Drop strength", min: 0, max: 1, step: 0.02, fmt: pc }),
      slider(engine, "glass.innerGlow", { label: "Inner top glow", min: 0, max: 0.3, step: 0.005, fmt: pc })
    );
    return box;
  },
});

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
