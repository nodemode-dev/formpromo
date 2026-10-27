// extension: export — turn the design into real, standalone scripts:
// theme.json, tokens.css, glass.css, background.js, icons.js, demo.html and
// AGENT_README.md — individually or as one kit zip.

import type { Engine } from "../../engine";
import { register } from "../registry";
import { button, actionRow } from "../../ui/components/controls";
import { buildKitFiles, buildKitZip, slugify } from "../../engine/export";
import { downloadBlob } from "../../ui/components/header";
import { icon } from "../../ui/icons";

const MIME: Record<string, string> = {
  json: "application/json",
  css: "text/css",
  js: "text/javascript",
  html: "text/html",
  md: "text/markdown",
};

register({
  id: "export",
  title: "Export",
  glyph: "export",
  order: 7,
  build(engine: Engine): HTMLElement {
    const box = document.createElement("div");
    box.className = "ins-body";

    const note = document.createElement("div");
    note.className = "tz-text";
    note.textContent =
      "Everything you designed becomes real files: tokens, the glass stylesheet, the background module, the icon pack, a standalone demo and an agent brief.";

    const zipBtn = button(
      "Download kit (.zip)",
      icon("download"),
      () => downloadBlob(buildKitZip(engine.spec), `${slugify(engine.spec.meta.name)}-theme-kit.zip`),
      true
    );

    const copyBtn = button("Copy theme.json", icon("copy"), () => {
      void navigator.clipboard.writeText(engine.exportJson()).then(
        () => flash(copyBtn, "Copied"),
        () => flash(copyBtn, "Copy failed")
      );
    });

    const demoBtn = button("Open demo.html", icon("browser"), () => {
      const file = buildKitFiles(engine.spec).find((f) => f.name === "demo.html")!;
      const url = URL.createObjectURL(new Blob([file.text], { type: "text/html" }));
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    });

    const fileChips = buildKitFiles(engine.spec).map((f) =>
      button(f.name, icon("export"), () => {
        // regenerate at click time so the file reflects the latest spec
        const fresh = buildKitFiles(engine.spec).find((x) => x.name === f.name)!;
        const ext = f.name.split(".").pop() ?? "txt";
        downloadBlob(new Blob([fresh.text], { type: MIME[ext] ?? "text/plain" }), fresh.name);
      })
    );
    fileChips.forEach((c) => c.classList.add("ghost", "file-chip"));

    box.append(note, actionRow(null, zipBtn), actionRow(null, demoBtn, copyBtn), actionRow("Single files", ...fileChips));
    return box;
  },
});

function flash(btn: HTMLElement, text: string): void {
  const span = btn.querySelector("span");
  if (!span) return;
  const prev = span.textContent;
  span.textContent = text;
  setTimeout(() => (span.textContent = prev), 1200);
}
