// extension: typography — families, sizes, weights, kerning, line height,
// case and title effects.
import type { Engine } from "../../engine";
import { register } from "../registry";
import { slider, selectInput, toggleInput, textInput } from "../../ui/components/controls";
import { FONT_CHOICES } from "../../engine/spec";

register({
  id: "typography",
  title: "Typography",
  glyph: "type",
  presetPaths: ["type"],
  order: 3,
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-body";
    box.append(
      selectInput(engine, "type.family", "UI font", FONT_CHOICES),
      textInput(engine, "type.family", "Custom font stack", "e.g. 'Space Grotesk', sans-serif"),
      slider(engine, "type.baseSize", { label: "Base size", min: 11, max: 19, step: 0.5, fmt: px }),
      slider(engine, "type.scale", { label: "Title scale", min: 1, max: 1.8, step: 0.02, fmt: (v) => "x" + v.toFixed(2) }),
      slider(engine, "type.bodyWeight", { label: "Body weight", min: 300, max: 700, step: 50 }),
      slider(engine, "type.titleWeight", { label: "Title weight", min: 300, max: 900, step: 50 }),
      slider(engine, "type.kerning", { label: "Kerning (body)", min: -0.04, max: 0.14, step: 0.005, fmt: em }),
      slider(engine, "type.titleKerning", { label: "Kerning (titles)", min: -0.04, max: 0.2, step: 0.005, fmt: em }),
      slider(engine, "type.lineHeight", { label: "Line height", min: 1.1, max: 2, step: 0.05 }),
      toggleInput(engine, "type.uppercaseTitles", "Uppercase titles"),
      selectInput(engine, "type.titleEffect", "Title effect", [
        { label: "None", value: "none" },
        { label: "Accent glow", value: "glow" },
        { label: "Gradient fill", value: "gradient" },
        { label: "Accent underline", value: "underline" },
      ])
    );
    return box;
  },
});

function px(v: number): string {
  return v + "px";
}
function em(v: number): string {
  return v.toFixed(3) + "em";
}
