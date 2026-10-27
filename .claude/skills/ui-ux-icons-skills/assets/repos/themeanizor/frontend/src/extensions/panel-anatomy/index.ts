// extension: panel anatomy — header/title/expand-collapse/close, dividers,
// row style and groupings, padding and control rounding.
import type { Engine } from "../../engine";
import { register } from "../registry";
import { slider, selectInput, toggleInput } from "../../ui/components/controls";

register({
  id: "panel",
  title: "Panel anatomy",
  glyph: "panel",
  presetPaths: ["panel"],
  order: 5,
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-body";
    box.append(
      toggleInput(engine, "panel.showHeader", "Show header"),
      toggleInput(engine, "panel.showCollapse", "Collapse button"),
      toggleInput(engine, "panel.showClose", "Close button"),
      toggleInput(engine, "panel.headerDivider", "Header divider"),
      selectInput(engine, "panel.titleAlign", "Title alignment", [
        { label: "Left", value: "left" },
        { label: "Center", value: "center" },
      ]),
      slider(engine, "panel.headerHeight", { label: "Header height", min: 32, max: 68, step: 1, fmt: px }),
      slider(engine, "panel.padding", { label: "Body padding", min: 4, max: 30, step: 1, fmt: px }),
      slider(engine, "panel.rowGap", { label: "Row gap", min: 2, max: 26, step: 1, fmt: px }),
      selectInput(engine, "panel.rowStyle", "Row style", [
        { label: "Inset (filled)", value: "inset" },
        { label: "Outlined", value: "outlined" },
        { label: "Flat", value: "flat" },
      ]),
      slider(engine, "panel.controlRadius", { label: "Control rounding", min: 0, max: 22, step: 1, fmt: px })
    );
    return box;
  },
});

function px(v: number): string {
  return v + "px";
}
