// UI shell. Injects the SAME glass.css text that the exporter ships (parity
// by construction), applies the theme tokens live, mounts the interactive
// background, the header, the stage, and the inspector.

import type { Engine } from "../engine";
import { glassCss } from "../engine/export/glasscss";
import { bindThemeToDocument } from "./theme/apply";
import { mountBackground } from "./components/background";
import { mountHeader } from "./components/header";
import { mountStage } from "./components/stage";
import { mountInspector } from "./components/inspector";
import { mountCanvasBar } from "./components/canvasbar";
import { mountNavigator } from "./components/navigator";
import { setCustomGlyphs } from "./icons";

export function mountApp(root: HTMLElement, engine: Engine): void {
  // 0. user glyphs must resolve before anything renders, and stay live
  setCustomGlyphs(engine.spec.icons.customGlyphs);
  engine.events.on("change", () => setCustomGlyphs(engine.spec.icons.customGlyphs));
  engine.events.on("replace", () => setCustomGlyphs(engine.spec.icons.customGlyphs));

  // 1. themable component CSS — identical to the exported glass.css
  const style = document.createElement("style");
  style.dataset.origin = "glass-css";
  style.textContent = glassCss();
  document.head.appendChild(style);

  // 2. tokens + data-attributes, kept live
  bindThemeToDocument(engine);
  document.body.classList.add("tz-scope");

  // 3. shell
  const shell = document.createElement("div");
  shell.className = "shell";
  root.appendChild(shell);

  mountBackground(shell, engine);
  mountHeader(shell, engine);

  const content = document.createElement("div");
  content.className = "content";
  shell.appendChild(content);

  const stageEl = mountStage(content, engine);
  mountInspector(content, engine);

  // floating canvas chrome: zoom bar (bottom center) + navigator (bottom left)
  const overlay = document.createElement("div");
  overlay.className = "canvas-overlay";
  content.appendChild(overlay);
  mountCanvasBar(overlay, engine, stageEl);
  mountNavigator(overlay, engine, stageEl);
}
