// Generates demo.html: one self-contained file (tokens + glass.css + the
// interactive background + the designed panels/elements at their stage
// positions). Open it in a browser and you're standing inside the theme;
// hand it to an agent and it IS the visual scaffold.

import type { ThemeSpec, StageElement } from "../spec";
import { computeTheme, tokensCss } from "./tokens";
import { glassCss } from "./glasscss";
import { backgroundJs } from "./backgroundjs";
import { resolveGlyph, glyphSvg } from "../../lib/glyphs";
import type { CustomRow } from "../spec";
import { synthPeaks, waveSvg } from "../../lib/wavepeaks";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function panelShell(spec: ThemeSpec, el: StageElement, inner: string, extraClass = ""): string {
  return `    <section class="glass tz-panel demo-el ${extraClass}" style="left:${el.x}px;top:${el.y}px;width:${el.w}px;height:${el.h}px;z-index:${el.z}">
      <header class="tz-panel-hd">
        <span class="icon">${ic(spec, kindGlyph(el.kind))}</span>
        <div class="tz-panel-title">${esc(el.title)}</div>
        <button class="tz-hd-btn collapse" data-collapse aria-label="Collapse">${chev(spec)}</button>
        <button class="tz-hd-btn close" data-close aria-label="Close">${ic(spec, "close")}</button>
      </header>
      <div class="tz-panel-bd">
${inner}
      </div>
    </section>`;
}

function chev(spec: ThemeSpec): string {
  return `<span class="icon">${ic(spec, "chevronDown")}</span>`;
}

function ic(spec: ThemeSpec, name: string): string {
  return glyphSvg(resolveGlyph(name, spec.icons.customGlyphs));
}

function kindGlyph(kind: StageElement["kind"]): string {
  switch (kind) {
    case "image": return "image";
    case "video": return "video";
    case "audio": return "audio";
    case "iframe": return "browser";
    case "note": return "note";
    case "custom": return "panel";
    default: return "panel";
  }
}

function mediaBody(el: StageElement, spec: ThemeSpec): string {
  const src = el.src && !el.src.startsWith("blob:") ? el.src : "";
  const missing = (what: string) =>
    `        <div class="demo-missing"><span class="icon">${ic(spec, kindGlyph(el.kind))}</span><span>${what} — set src on this element</span></div>`;
  switch (el.kind) {
    case "image":
      return src
        ? `        <img class="demo-media" src="${esc(src)}" alt="${esc(el.title)}"/>`
        : missing("image placeholder");
    case "video":
      return src
        ? `        <video class="demo-media" src="${esc(src)}" controls playsinline></video>`
        : missing("video placeholder");
    case "iframe":
      return src
        ? `        <iframe class="demo-frame" src="${esc(src)}" title="${esc(el.title)}"></iframe>`
        : missing("iframe placeholder");
    case "audio": {
      const wave = el.wave ?? { style: "mirror" as const, barW: 3, gap: 2, round: 2, colorMode: "accent" as const, custom: "#4f8cff" };
      const color = wave.colorMode === "accent" ? spec.colors.accent : wave.custom;
      const svg = waveSvg(synthPeaks(160), Math.max(120, el.w - 2 * spec.panel.padding), 72, wave, color);
      const audioTag = src ? `\n        <audio src="${esc(src)}" controls style="width:100%"></audio>` : "";
      return `        <div class="demo-wave">${svg}</div>${audioTag}`;
    }
    case "custom":
      return customBody(el.rows ?? [], spec);
    case "note":
      return `        <div class="tz-text">${esc(el.text ?? "")}</div>`;
    default:
      return specimenBody(spec);
  }
}

function customBody(rows: CustomRow[], spec: ThemeSpec): string {
  const control = (c: CustomRow["control"]): string => {
    switch (c) {
      case "button": return `<button class="tz-btn"><span>Go</span></button>`;
      case "toggle": return `<button class="tz-toggle on" data-toggle aria-label="Toggle"></button>`;
      case "slider": return `<input class="tz-range" type="range" min="0" max="100" value="55"/>`;
      case "chips": return `<span class="tz-chip on">one</span><span class="tz-chip">two</span>`;
      case "text": return `<span class="tz-mini">value</span>`;
      default: return "";
    }
  };
  return rows
    .map(
      (r) =>
        `        <div class="tz-row"><span class="icon">${ic(spec, r.icon)}</span><span class="tz-row-label">${esc(r.label)}</span>${control(r.control)}</div>`
    )
    .join("\n");
}

function specimenBody(spec: ThemeSpec): string {
  return `        <div class="tz-group-title">Actions</div>
        <div class="tz-row">
          <button class="tz-btn primary"><span class="icon">${ic(spec, "play")}</span><span>Run task</span></button>
          <button class="tz-btn"><span class="icon">${ic(spec, "download")}</span><span>Save</span></button>
          <button class="tz-btn ghost"><span class="icon">${ic(spec, "copy")}</span><span>Copy</span></button>
        </div>
        <div class="tz-group-title">Rows</div>
        <div class="tz-row"><span class="icon">${ic(spec, "folder")}</span><span class="tz-row-label">A row with an icon and a label</span><button class="tz-toggle on" data-toggle aria-label="Toggle"></button></div>
        <div class="tz-row"><span class="icon">${ic(spec, "search")}</span><span class="tz-row-label">Another grouped row</span><input class="tz-range" type="range" min="0" max="100" value="62"/></div>
        <div class="tz-row"><span class="tz-row-label">Chips</span><span class="tz-chip on">alpha</span><span class="tz-chip">beta</span><span class="tz-chip">gamma</span></div>
        <div class="tz-group-title">Type specimen</div>
        <div class="tz-text">Body text renders at the base size with the configured weight, kerning and line height. The quick brown fox jumps over the lazy dog.</div>
        <div class="tz-mini">mono caption · 0123456789 · var(--font-mono)</div>`;
}

export function demoHtml(spec: ThemeSpec): string {
  const { attrs } = computeTheme(spec);
  const attrStr = Object.entries(attrs)
    .map(([k, v]) => `${k}="${v}"`)
    .join(" ");

  const elements = [...spec.stage.elements]
    .sort((a, b) => a.z - b.z)
    .map((el) => panelShell(spec, el, el.kind === "specimen" ? specimenBody(spec) : mediaBody(el, spec)))
    .join("\n");

  const bgModule = backgroundJs(spec);

  return `<!doctype html>
<html lang="en" ${attrStr}>
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>${esc(spec.meta.name)} — themeanizor demo</title>
<style>
/* ===================== tokens.css ===================== */
${tokensCss(spec)}
/* ===================== glass.css ====================== */
${glassCss()}
/* ================= demo-only chrome =================== */
* { box-sizing: border-box; }
html, body { height: 100%; margin: 0; }
body { background: var(--bg); overflow: hidden; }
body::before {
  content: ""; position: fixed; inset: 0; z-index: 0; pointer-events: none;
  background:
    radial-gradient(52vw 42vw at 82% -12%, color-mix(in srgb, var(--accent) calc(var(--bloom) * 100%), transparent), transparent 62%),
    radial-gradient(46vw 40vw at -6% 112%, color-mix(in srgb, var(--accent) calc(var(--bloom) * 75%), transparent), transparent 60%);
}
.demo-stage { position: fixed; inset: 0; z-index: 1; }
.demo-el { position: absolute; }
.demo-media { width: 100%; height: 100%; object-fit: cover; border-radius: var(--radius-ctl); display: block; min-height: 0; }
.demo-frame { width: 100%; height: 100%; border: 0; border-radius: var(--radius-ctl); background: #fff; }
.demo-missing { flex: 1; display: flex; align-items: center; justify-content: center; gap: 10px; color: var(--text-faint); border: 1px dashed var(--border-strong); border-radius: var(--radius-ctl); font-size: calc(var(--fs-base) - 1px); }
.demo-wave { height: 84px; border-radius: var(--radius-ctl); background: var(--glass-bg-2); padding: 6px; }
button { font-family: inherit; }
::-webkit-scrollbar { width: 0; height: 0; }
</style>
</head>
<body class="tz-scope">
  <div class="demo-stage">
${elements}
  </div>
  <script type="module">
${bgModule}
mountBackground(document.body);

// minimal interactivity so the anatomy can be felt
document.querySelectorAll("[data-collapse]").forEach((b) =>
  b.addEventListener("click", () => b.closest(".tz-panel").classList.toggle("collapsed")));
document.querySelectorAll("[data-close]").forEach((b) =>
  b.addEventListener("click", () => (b.closest(".tz-panel").style.display = "none")));
document.querySelectorAll("[data-toggle]").forEach((b) =>
  b.addEventListener("click", () => b.classList.toggle("on")));
</script>
</body>
</html>
`;
}
