// ../work/themeanizor/frontend/src/engine/spec.ts
function defaultView() {
  return { x: 0, y: 0, zoom: 1, snap: false, snapStep: 8 };
}
function defaultBgImage() {
  return { src: "", fit: "cover", opacity: 0.5, blur: 0, brightness: 1, hue: 0 };
}
function migrateSpec(parsed) {
  const merge = (base, over) => {
    if (over === void 0) return base;
    if (base === null || typeof base !== "object" || Array.isArray(base)) return over;
    if (over === null || typeof over !== "object" || Array.isArray(over)) return over;
    const out = { ...base };
    for (const k of Object.keys(over)) out[k] = merge(base[k], over[k]);
    return out;
  };
  return merge(defaultSpec(), parsed);
}
function defaultSpec() {
  return {
    meta: { name: "untitled-theme" },
    colors: {
      bg: "#000000",
      bloom: 0.06,
      text: "#f2f4f8",
      textMuted: "#9aa1b2",
      accent: "#4f8cff",
      accent2: "#6aa5ff"
    },
    glass: {
      tint: "#101116",
      tintAlpha: 0.38,
      blur: 36,
      saturate: 190,
      brightness: 1.08,
      radius: 14,
      shape: "rounded",
      rimWidth: 1,
      rimTop: 0.32,
      rimMid: 0.07,
      rimBottom: 0.02,
      sheen: 0.075,
      shadowY: 24,
      shadowBlur: 60,
      shadowAlpha: 0.65,
      innerGlow: 0.1
    },
    background: {
      enabled: true,
      pattern: "cells",
      cell: 56,
      inset: 3,
      corner: 10,
      lineWidth: 1,
      fillCells: false,
      radius: 320,
      shape: "circle",
      trail: "fade",
      attack: 0.16,
      release: 0.035,
      follow: 0.12,
      jitter: 0.55,
      strokeAlpha: 0.55,
      washAlpha: 0.045,
      customPatterns: [],
      customShapes: [],
      image: defaultBgImage()
    },
    type: {
      family: '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      mono: '"JetBrains Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace',
      baseSize: 13.5,
      scale: 1.18,
      titleWeight: 600,
      bodyWeight: 400,
      kerning: 0,
      titleKerning: 0.01,
      lineHeight: 1.45,
      uppercaseTitles: false,
      titleEffect: "none"
    },
    icons: {
      size: 18,
      stroke: 1.6,
      colorMode: "inherit",
      custom: "#8a7dff",
      placement: "left",
      gap: 8,
      plate: false,
      plateAlpha: 0.07,
      plateOutline: 0.1,
      plateRadius: 8,
      customGlyphs: []
    },
    panel: {
      padding: 14,
      rowGap: 10,
      headerHeight: 44,
      showHeader: true,
      showCollapse: true,
      showClose: true,
      headerDivider: true,
      titleAlign: "left",
      rowStyle: "inset",
      controlRadius: 10
    },
    stage: {
      elements: [
        {
          id: "specimen0",
          kind: "specimen",
          title: "Specimen panel",
          src: "",
          x: 40,
          y: 36,
          w: 380,
          h: 430,
          z: 1
        }
      ],
      view: defaultView()
    }
  };
}
function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [
    parseInt(n.slice(0, 2), 16) || 0,
    parseInt(n.slice(2, 4), 16) || 0,
    parseInt(n.slice(4, 6), 16) || 0
  ];
}
function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${round3(a)})`;
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastOn(hex) {
  return luminance(hex) > 0.55 ? "#0a0c12" : "#ffffff";
}
function round3(n) {
  return Math.round(n * 1e3) / 1e3;
}

// ../work/themeanizor/frontend/src/engine/export/tokens.ts
function mix(hexA, hexB, t) {
  const p = (h) => {
    const n = h.replace("#", "");
    const x = n.length === 3 ? n.split("").map((c2) => c2 + c2).join("") : n;
    return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)];
  };
  const a = p(hexA);
  const b = p(hexB);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
function glassRadius(spec) {
  const r = spec.glass.radius;
  switch (spec.glass.shape) {
    case "pill":
      return `${Math.min(Math.round(r * 2.4), 48)}px`;
    case "sharp":
      return `${Math.min(r, 3)}px`;
    case "scoop":
      return `${Math.round(r * 1.7)}px ${Math.max(3, Math.round(r * 0.25))}px`;
    default:
      return `${r}px`;
  }
}
function computeTheme(spec) {
  const c = spec.colors;
  const g = spec.glass;
  const t = spec.type;
  const ic2 = spec.icons;
  const p = spec.panel;
  const dark = luminance(c.bg) < 0.5;
  const rimBase = dark ? "#ffffff" : "#0a0f19";
  const shadow = [
    `0 ${g.shadowY}px ${g.shadowBlur}px rgba(0, 0, 0, ${round3(g.shadowAlpha)})`,
    `0 2px 10px rgba(0, 0, 0, ${round3(g.shadowAlpha * 0.6)})`,
    `inset 0 1px 0 rgba(255, 255, 255, ${round3(g.innerGlow)})`,
    `inset 0 0 0 0.5px rgba(255, 255, 255, ${round3(g.innerGlow * 0.35)})`,
    `inset 0 -14px 30px -18px rgba(0, 0, 0, ${round3(g.shadowAlpha * 0.85)})`
  ].join(",\n    ");
  const iconColor = ic2.colorMode === "inherit" ? "currentColor" : ic2.colorMode === "accent" ? c.accent : ic2.custom;
  const vars = {
    "--bg": c.bg,
    "--bg-elev": mix(c.bg, c.text, 0.04),
    "--text": c.text,
    "--text-muted": c.textMuted,
    "--text-faint": mix(c.textMuted, c.bg, 0.42),
    "--border": rgba(rimBase, dark ? 0.08 : 0.1),
    "--border-strong": rgba(rimBase, dark ? 0.14 : 0.16),
    "--bloom": String(round3(c.bloom)),
    "--accent": c.accent,
    "--accent-2": c.accent2,
    "--accent-contrast": contrastOn(c.accent),
    "--accent-glow": rgba(c.accent, 0.45),
    "--accent-soft": rgba(c.accent, 0.14),
    "--glass-bg": rgba(g.tint, g.tintAlpha),
    "--glass-bg-2": rgba(rimBase, dark ? 0.055 : 0.6),
    "--glass-hover": rgba(rimBase, dark ? 0.1 : 0.8),
    "--glass-border": rgba(rimBase, dark ? 0.085 : 0.1),
    "--glass-rim-top": rgba(rimBase, g.rimTop),
    "--glass-rim-mid": rgba(rimBase, g.rimMid),
    "--glass-rim-bottom": rgba(rimBase, g.rimBottom),
    "--glass-rim-w": `${g.rimWidth}px`,
    "--glass-sheen": rgba("#ffffff", g.sheen),
    "--glass-shadow": shadow,
    "--glass-blur": `${g.blur}px`,
    "--glass-saturate": `${g.saturate}%`,
    "--glass-brightness": String(round3(g.brightness)),
    "--radius": glassRadius(spec),
    "--radius-ctl": `${p.controlRadius}px`,
    "--font-ui": t.family,
    "--font-mono": t.mono,
    "--fs-base": `${t.baseSize}px`,
    "--fs-title": `${round3(t.baseSize * t.scale)}px`,
    "--w-title": String(t.titleWeight),
    "--w-body": String(t.bodyWeight),
    "--ls": `${round3(t.kerning)}em`,
    "--ls-title": `${round3(t.titleKerning)}em`,
    "--lh": String(round3(t.lineHeight)),
    "--icon-size": `${ic2.size}px`,
    "--icon-stroke": String(round3(ic2.stroke)),
    "--icon-color": iconColor,
    "--icon-gap": `${ic2.gap}px`,
    "--icon-plate-bg": rgba(rimBase, ic2.plateAlpha),
    "--icon-plate-outline": rgba(rimBase, ic2.plateOutline),
    "--icon-plate-r": `${ic2.plateRadius}px`,
    "--panel-pad": `${p.padding}px`,
    "--row-gap": `${p.rowGap}px`,
    "--header-h": `${p.headerHeight}px`,
    "--ease": "cubic-bezier(0.22, 0.61, 0.36, 1)",
    "--dur": "180ms"
  };
  const attrs = {
    "data-icon-placement": ic2.placement,
    "data-icon-plate": ic2.plate ? "1" : "0",
    "data-row-style": p.rowStyle,
    "data-title-align": p.titleAlign,
    "data-title-effect": t.titleEffect,
    "data-tt": t.uppercaseTitles ? "up" : "none",
    "data-hdr-divider": p.headerDivider ? "1" : "0",
    "data-show-header": p.showHeader ? "1" : "0",
    "data-show-collapse": p.showCollapse ? "1" : "0",
    "data-show-close": p.showClose ? "1" : "0"
  };
  return { vars, attrs };
}
function tokensCss(spec) {
  const { vars } = computeTheme(spec);
  const lines = Object.entries(vars).map(([k, v]) => v.includes("\n") ? `  ${k}:
    ${v};` : `  ${k}: ${v};`).join("\n");
  return `/* ${spec.meta.name} \u2014 design tokens generated by themeanizor.
   Single source of truth for the theme. Components must reference these
   variables only; retheme by overriding them, never by editing components. */

:root {
  color-scheme: ${luminance(spec.colors.bg) < 0.5 ? "dark" : "light"};
${lines}
}
`;
}

// ../work/themeanizor/frontend/src/engine/export/glasscss.ts
function glassCss() {
  return `/* liquid-glass component layer \u2014 generated by themeanizor.
   Requires tokens.css (the CSS custom properties) and the data-* attributes
   on the <html> element (see AGENT_README.md). Scope typography by putting
   class "tz-scope" on the container (or body). */

/* ---------- scope typography ---------- */
.tz-scope {
  font-family: var(--font-ui);
  font-size: var(--fs-base);
  font-weight: var(--w-body);
  line-height: var(--lh);
  letter-spacing: var(--ls);
  color: var(--text);
}

/* ---------- the liquid glass primitive ----------
   Three layers:
   1. the element  \u2014 low-alpha smoke fill + heavy backdrop blur/saturation
                     + the full inner/outer shadow stack;
   2. ::before     \u2014 hairline gradient RIM (bright top, fading), drawn with
                     the padding-mask trick so it hugs the rounded edge;
   3. ::after      \u2014 top specular SHEEN from an off-center light source.  */
.glass {
  position: relative;
  background: var(--glass-bg);
  border: none;
  border-radius: var(--radius);
  box-shadow: var(--glass-shadow);
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate)) brightness(var(--glass-brightness));
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate)) brightness(var(--glass-brightness));
}
.glass::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: var(--glass-rim-w);
  background: linear-gradient(
    172deg,
    var(--glass-rim-top),
    var(--glass-rim-mid) 32%,
    var(--glass-rim-bottom) 78%,
    var(--glass-rim-mid) 100%
  );
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
}
.glass::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background:
    radial-gradient(120% 60% at 18% -18%, var(--glass-sheen), transparent 55%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.035), transparent 26%);
  pointer-events: none;
}

/* ---------- icons (inline currentColor SVG) ---------- */
.icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 0;
  flex: none;
  color: var(--icon-color);
}
.icon svg {
  display: block;
  width: var(--icon-size);
  height: var(--icon-size);
  stroke-width: var(--icon-stroke);
}
[data-icon-plate="1"] .tz-btn .icon,
[data-icon-plate="1"] .tz-panel-hd .icon {
  padding: 5px;
  background: var(--icon-plate-bg);
  box-shadow: inset 0 0 0 1px var(--icon-plate-outline);
  border-radius: var(--icon-plate-r);
}

/* ---------- panel anatomy ---------- */
.tz-panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.tz-panel-hd {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  height: var(--header-h);
  padding: 0 calc(var(--panel-pad) - 2px) 0 var(--panel-pad);
  position: relative;
  z-index: 1;
}
[data-hdr-divider="1"] .tz-panel-hd {
  border-bottom: 1px solid var(--glass-border);
}
[data-show-header="0"] .tz-panel-hd {
  display: none;
}
.tz-panel-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--fs-title);
  font-weight: var(--w-title);
  letter-spacing: var(--ls-title);
}
[data-tt="up"] .tz-panel-title {
  text-transform: uppercase;
}
[data-title-align="center"] .tz-panel-title {
  text-align: center;
}
[data-title-effect="glow"] .tz-panel-title {
  text-shadow: 0 0 14px var(--accent-glow), 0 0 3px var(--accent-soft);
}
[data-title-effect="gradient"] .tz-panel-title {
  background: linear-gradient(92deg, var(--accent), var(--accent-2) 60%, var(--text));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
[data-title-effect="underline"] .tz-panel-title {
  text-decoration: underline;
  text-decoration-color: var(--accent);
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
}
.tz-hd-btn {
  width: 28px;
  height: 28px;
  flex: none;
  display: grid;
  place-items: center;
  background: transparent;
  border: none;
  border-radius: var(--radius-ctl);
  color: var(--text-muted);
  cursor: pointer;
  transition: background var(--dur) var(--ease), color var(--dur) var(--ease);
}
.tz-hd-btn:hover {
  background: var(--glass-hover);
  color: var(--text);
}
[data-show-collapse="0"] .tz-hd-btn.collapse {
  display: none;
}
[data-show-close="0"] .tz-hd-btn.close {
  display: none;
}
.tz-hd-btn.collapse .icon svg {
  transition: transform var(--dur) var(--ease);
}
.tz-panel.collapsed .tz-hd-btn.collapse .icon svg {
  transform: rotate(-90deg);
}
.tz-panel-bd {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: var(--row-gap);
  padding: var(--panel-pad);
}
.tz-panel.collapsed .tz-panel-bd {
  display: none;
}

/* ---------- rows & groupings ---------- */
.tz-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  border-radius: var(--radius-ctl);
  transition: background var(--dur) var(--ease);
}
[data-row-style="flat"] .tz-row {
  padding: 4px 2px;
}
[data-row-style="inset"] .tz-row {
  background: var(--glass-bg-2);
}
[data-row-style="outlined"] .tz-row {
  border: 1px solid var(--glass-border);
}
.tz-row-label {
  flex: 1;
  min-width: 0;
  color: var(--text-muted);
  font-size: calc(var(--fs-base) - 0.5px);
}
.tz-group-title {
  font-size: calc(var(--fs-base) - 2px);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-faint);
  margin: 4px 2px 0;
}

/* ---------- buttons ---------- */
.tz-btn {
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--icon-gap);
  padding: 8px 13px;
  border-radius: var(--radius-ctl);
  border: 1px solid var(--glass-border);
  background: var(--glass-bg-2);
  color: var(--text);
  font-family: inherit;
  font-size: var(--fs-base);
  font-weight: 500;
  letter-spacing: var(--ls);
  cursor: pointer;
  transition: background var(--dur) var(--ease), transform var(--dur) var(--ease),
    box-shadow var(--dur) var(--ease), border-color var(--dur) var(--ease);
}
.tz-btn:hover {
  background: var(--glass-hover);
}
.tz-btn:active {
  transform: translateY(1px);
}
.tz-btn.primary {
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  border-color: transparent;
  color: var(--accent-contrast);
  box-shadow: 0 6px 20px var(--accent-glow);
}
.tz-btn.ghost {
  background: transparent;
  border-color: transparent;
  color: var(--text-muted);
}
.tz-btn.ghost:hover {
  color: var(--text);
  background: var(--glass-hover);
}
[data-icon-placement="right"] .tz-btn {
  flex-direction: row-reverse;
}
[data-icon-placement="top"] .tz-btn {
  flex-direction: column;
  gap: calc(var(--icon-gap) * 0.6);
}
[data-icon-placement="only"] .tz-btn > span {
  display: none;
}

/* ---------- chips ---------- */
.tz-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--glass-border);
  background: var(--glass-bg-2);
  color: var(--text-muted);
  font-size: calc(var(--fs-base) - 1px);
  cursor: pointer;
  transition: background var(--dur) var(--ease), color var(--dur) var(--ease);
}
.tz-chip:hover {
  color: var(--text);
  background: var(--glass-hover);
}
.tz-chip.on {
  color: var(--accent-contrast);
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  border-color: transparent;
}

/* ---------- toggle ---------- */
.tz-toggle {
  flex: none;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  border: 1px solid var(--glass-border);
  background: var(--glass-bg-2);
  position: relative;
  cursor: pointer;
  transition: background var(--dur) var(--ease);
}
.tz-toggle::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--text-muted);
  transition: transform var(--dur) var(--ease), background var(--dur) var(--ease);
}
.tz-toggle.on {
  background: linear-gradient(135deg, var(--accent), var(--accent-2));
  border-color: transparent;
}
.tz-toggle.on::after {
  transform: translateX(16px);
  background: var(--accent-contrast);
}

/* ---------- slider ---------- */
.tz-range {
  -webkit-appearance: none;
  appearance: none;
  flex: 1;
  min-width: 60px;
  height: 4px;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--accent) var(--fill, 50%), var(--border-strong) var(--fill, 50%));
  outline: none;
  cursor: pointer;
}
.tz-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--text);
  border: none;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.5), 0 0 0 4px var(--accent-soft);
  transition: box-shadow var(--dur) var(--ease);
}
.tz-range::-webkit-slider-thumb:hover {
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.5), 0 0 0 6px var(--accent-soft);
}
.tz-range::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--text);
  border: none;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.5), 0 0 0 4px var(--accent-soft);
}

/* ---------- text specimens ---------- */
.tz-text {
  color: var(--text-muted);
  font-size: var(--fs-base);
}
.tz-mini {
  color: var(--text-faint);
  font-size: calc(var(--fs-base) - 2.5px);
  font-family: var(--font-mono);
  letter-spacing: 0.02em;
}
`;
}

// ../work/themeanizor/frontend/src/engine/export/backgroundjs.ts
function backgroundJs(spec) {
  const b = spec.background;
  const [ar, ag, ab] = hexToRgb(spec.colors.accent);
  const cfg = JSON.stringify(
    {
      enabled: b.enabled,
      pattern: b.pattern,
      cell: b.cell,
      inset: b.inset,
      corner: b.corner,
      lineWidth: b.lineWidth,
      fillCells: b.fillCells,
      radius: b.radius,
      shape: b.shape,
      trail: b.trail,
      attack: b.attack,
      release: b.release,
      follow: b.follow,
      jitter: b.jitter,
      strokeAlpha: b.strokeAlpha,
      washAlpha: b.washAlpha,
      customPatterns: b.customPatterns,
      customShapes: b.customShapes,
      image: b.image.src.startsWith("blob:") ? { ...b.image, src: "" } : b.image
    },
    null,
    2
  );
  return `// ${spec.meta.name} \u2014 interactive background, generated by themeanizor.
// Dependency-free ES module. Usage:
//   import { mountBackground } from "./background.js";
//   const dispose = mountBackground(document.body);        // uses DEFAULT_CONFIG
//   mountBackground(document.body, { radius: 500 });       // or override fields
// The canvas is fixed, full-viewport, pointer-transparent, z-index 0; put your
// UI above it (position relative/absolute with z-index >= 1).

export const DEFAULT_CONFIG = ${cfg};

const FALLBACK_ACCENT = [${ar}, ${ag}, ${ab}];

function accentRgb() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  const hex = raw.startsWith("#") ? raw.slice(1) : "";
  if (hex.length === 3) return [0, 1, 2].map((i) => parseInt(hex[i] + hex[i], 16));
  if (hex.length >= 6)
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  const m = raw.match(/rgba?\\(\\s*(\\d+)[,\\s]+(\\d+)[,\\s]+(\\d+)/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return FALLBACK_ACCENT;
}

function hash2(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function polyDist(dx, dy, s) {
  const step = Math.PI / Math.max(3, s.sides);
  let ang = Math.atan2(dy, dx) - (s.rotation * Math.PI) / 180;
  ang = ((ang % (2 * step)) + 2 * step) % (2 * step) - step;
  let b = Math.cos(step) / Math.cos(ang);
  if (s.star < 1) {
    const t = Math.abs(ang) / step;
    b *= s.star + (1 - s.star) * t;
  }
  return Math.hypot(dx, dy) / Math.max(0.2, b);
}

function shapedDist(dx, dy, cfg) {
  const shape = cfg.shape;
  if (shape.startsWith("custom:")) {
    const cs = (cfg.customShapes || []).find((c) => "custom:" + c.id === shape);
    if (cs) return polyDist(dx, dy, cs);
  }
  switch (shape) {
    case "square": return Math.max(Math.abs(dx), Math.abs(dy));
    case "diamond": return (Math.abs(dx) + Math.abs(dy)) * 0.72;
    case "ellipse-h": return Math.hypot(dx * 0.62, dy * 1.45);
    case "ellipse-v": return Math.hypot(dx * 1.45, dy * 0.62);
    default: return Math.hypot(dx, dy);
  }
}

export function mountBackground(host, config) {
  const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
  const layer = document.createElement("div");
  layer.style.cssText = "position:fixed;inset:0;z-index:0;pointer-events:none;";
  const im = cfg.image || {};
  if (im.src) {
    const img = document.createElement("div");
    const size = im.fit === "tile" ? "auto" : im.fit;
    const repeat = im.fit === "tile" ? "repeat" : "no-repeat";
    img.style.cssText =
      "position:absolute;inset:0;background-image:url('" + im.src + "');" +
      "background-size:" + size + ";background-repeat:" + repeat + ";background-position:center;" +
      "opacity:" + im.opacity + ";filter:blur(" + im.blur + "px) brightness(" + im.brightness + ") hue-rotate(" + im.hue + "deg);";
    layer.appendChild(img);
  }
  const canvas = document.createElement("canvas");
  layer.appendChild(canvas);
  host.prepend(layer);
  const ctx = canvas.getContext("2d");
  const pathCache = new Map();

  let [ar, ag, ab] = accentRgb();
  let w = 0, h = 0, dpr = 1;
  const cells = new Map();
  const key = (i, j) => i * 8192 + j;
  const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
  const trail = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    [ar, ag, ab] = accentRgb();
  }

  function onMove(e) { pointer.tx = e.clientX; pointer.ty = e.clientY; pointer.active = true; }
  function onLeave() { pointer.active = false; }

  function stamp(px, py, scale) {
    const R = cfg.radius * (scale < 1 ? 0.55 + 0.45 * scale : 1);
    const i0 = Math.floor((px - R) / cfg.cell);
    const i1 = Math.floor((px + R) / cfg.cell);
    const j0 = Math.floor((py - R) / cfg.cell);
    const j1 = Math.floor((py + R) / cfg.cell);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const cx = (i + 0.5) * cfg.cell;
        const cy = (j + 0.5) * cfg.cell;
        const d = shapedDist(cx - px, cy - py, cfg);
        if (d >= R) continue;
        let t = 1 - d / R;
        t = t * t * (3 - 2 * t);
        const jit = 1 - cfg.jitter + cfg.jitter * hash2(i, j);
        const target = t * t * jit * scale;
        const k = key(i, j);
        const cur = cells.get(k) || 0;
        if (cfg.trail === "pulse") {
          if (cur < 0.02 && target > 0.05) cells.set(k, target);
        } else if (target > cur) {
          cells.set(k, cur + (target - cur) * cfg.attack);
        }
      }
    }
  }

  function drawCell(x, y, size) {
    if (cfg.pattern.startsWith("custom:")) {
      const cp = (cfg.customPatterns || []).find((c) => "custom:" + c.id === cfg.pattern);
      if (cp) {
        let p = pathCache.get(cp.id);
        if (!p) { p = new Path2D(cp.path); pathCache.set(cp.id, p); }
        const s = size / 24;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.lineWidth = cfg.lineWidth / s;
        if (cfg.fillCells) ctx.fill(p); else ctx.stroke(p);
        ctx.restore();
        return;
      }
    }
    const half = size / 2;
    const cx = x + half;
    const cy = y + half;
    let strokeOnly = false;
    ctx.beginPath();
    switch (cfg.pattern) {
      case "dots":
        ctx.arc(cx, cy, Math.max(1.2, size * 0.14), 0, Math.PI * 2);
        break;
      case "crosses": {
        const a = size * 0.22;
        ctx.moveTo(cx - a, cy); ctx.lineTo(cx + a, cy);
        ctx.moveTo(cx, cy - a); ctx.lineTo(cx, cy + a);
        strokeOnly = true;
        break;
      }
      case "lines":
        ctx.moveTo(x, y + size); ctx.lineTo(x + size, y + size);
        ctx.moveTo(x + size, y); ctx.lineTo(x + size, y + size);
        strokeOnly = true;
        break;
      case "diamonds":
        ctx.moveTo(cx, y); ctx.lineTo(x + size, cy);
        ctx.lineTo(cx, y + size); ctx.lineTo(x, cy);
        ctx.closePath();
        break;
      case "hexagons": {
        const r = half * 0.92;
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 180) * (-90 + k * 60);
          const px2 = cx + Math.cos(a) * r;
          const py2 = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px2, py2);
          else ctx.lineTo(px2, py2);
        }
        ctx.closePath();
        break;
      }
      case "triangles": {
        const pad = size * 0.08;
        ctx.moveTo(cx, y + pad);
        ctx.lineTo(x + size - pad, y + size - pad);
        ctx.lineTo(x + pad, y + size - pad);
        ctx.closePath();
        break;
      }
      case "rings": {
        ctx.arc(cx, cy, size * 0.3, 0, Math.PI * 2);
        break;
      }
      case "chevrons": {
        ctx.moveTo(x + size * 0.2, cy + size * 0.16);
        ctx.lineTo(cx, cy - size * 0.16);
        ctx.lineTo(x + size * 0.8, cy + size * 0.16);
        strokeOnly = true;
        break;
      }
      case "slashes": {
        ctx.moveTo(x + size * 0.18, y + size * 0.82);
        ctx.lineTo(x + size * 0.82, y + size * 0.18);
        strokeOnly = true;
        break;
      }
      case "asterisks": {
        const r = size * 0.34;
        for (let k = 0; k < 3; k++) {
          const a = (Math.PI / 3) * k;
          ctx.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r);
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        strokeOnly = true;
        break;
      }
      case "waves": {
        ctx.moveTo(x + size * 0.08, cy);
        ctx.quadraticCurveTo(x + size * 0.29, cy - size * 0.38, cx, cy);
        ctx.quadraticCurveTo(x + size * 0.71, cy + size * 0.38, x + size * 0.92, cy);
        strokeOnly = true;
        break;
      }
      default: {
        const r = Math.min(cfg.corner, half);
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + size - r, y);
        ctx.arcTo(x + size, y, x + size, y + r, r);
        ctx.lineTo(x + size, y + size - r);
        ctx.arcTo(x + size, y + size, x + size - r, y + size, r);
        ctx.lineTo(x + r, y + size);
        ctx.arcTo(x, y + size, x, y + size - r, r);
        ctx.lineTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.closePath();
      }
    }
    if (cfg.fillCells && !strokeOnly) ctx.fill(); else ctx.stroke();
  }

  function draw() {
    if (cfg.enabled === false) { raf = requestAnimationFrame(draw); return; }
    pointer.x += (pointer.tx - pointer.x) * cfg.follow;
    pointer.y += (pointer.ty - pointer.y) * cfg.follow;
    ctx.clearRect(0, 0, w, h);
    const now = performance.now();
    const px = pointer.x, py = pointer.y;

    if (pointer.active) {
      stamp(px, py, 1);
      if (cfg.trail === "comet") {
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(px - last.x, py - last.y) > 14) trail.push({ x: px, y: py, t: now });
        const life = 260 + 5200 * Math.max(0.004, 0.12 - cfg.release);
        for (let i = trail.length - 1; i >= 0; i--) {
          const age = (now - trail[i].t) / life;
          if (age >= 1) { trail.splice(i, 1); continue; }
          stamp(trail[i].x, trail[i].y, (1 - age) * 0.85);
        }
      }
      if (cfg.washAlpha > 0.001) {
        const wash = ctx.createRadialGradient(px, py, 0, px, py, cfg.radius);
        wash.addColorStop(0, "rgba(" + ar + "," + ag + "," + ab + "," + cfg.washAlpha + ")");
        wash.addColorStop(1, "rgba(" + ar + "," + ag + "," + ab + ",0)");
        ctx.fillStyle = wash;
        ctx.fillRect(px - cfg.radius, py - cfg.radius, cfg.radius * 2, cfg.radius * 2);
      }
    } else {
      trail.length = 0;
    }

    const rel = cfg.trail === "pulse" ? Math.max(cfg.release, 0.02) * 1.6 : cfg.release;
    ctx.lineWidth = cfg.lineWidth;
    const col = "rgba(" + ar + "," + ag + "," + ab + "," + cfg.strokeAlpha + ")";
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    const size = cfg.cell - cfg.inset * 2;

    for (const [k, v] of cells) {
      const nv = v * (1 - rel);
      if (nv < 0.015) { cells.delete(k); continue; }
      cells.set(k, nv);
      const i = Math.floor(k / 8192);
      const j = k - i * 8192;
      ctx.globalAlpha = nv;
      drawCell(i * cfg.cell + cfg.inset + 0.5, j * cfg.cell + cfg.inset + 0.5, size);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(draw);
  }

  let raf = 0;
  resize();
  draw();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onMove);
  document.documentElement.addEventListener("pointerleave", onLeave);

  return function dispose() {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    layer.remove();
  };
}
`;
}

// ../work/themeanizor/frontend/src/lib/glyphs.ts
var GLYPHS = {
  logo: `<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8.2 15.5V8.5l3.8 4 3.8-4v7"/>`,
  undo: `<path d="M8.5 5.5L4.5 9.5l4 4"/><path d="M4.5 9.5h9a5.5 5.5 0 0 1 0 11H9"/>`,
  redo: `<path d="M15.5 5.5l4 4-4 4"/><path d="M19.5 9.5h-9a5.5 5.5 0 0 0 0 11H15"/>`,
  download: `<path d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4.5 20h15"/>`,
  upload: `<path d="M12 15.5v-11M7.5 8.5L12 4l4.5 4.5M4.5 20h15"/>`,
  reset: `<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.8 3.6v3.6h-3.6"/>`,
  chevron: `<path d="M8.5 5.5l7 6.5-7 6.5"/>`,
  chevronDown: `<path d="M5.5 9l6.5 7 6.5-7"/>`,
  close: `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  check: `<path d="M4.5 12.8l4.6 4.6L19.5 7"/>`,
  trash: `<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/>`,
  copy: `<rect x="9" y="9" width="11.5" height="11.5" rx="2.5"/><path d="M5 14.5V5.5A2 2 0 0 1 7 3.5h9"/>`,
  move: `<path d="M12 2.5v19M2.5 12h19M12 2.5L9.5 5M12 2.5L14.5 5M12 21.5L9.5 19M12 21.5l2.5-2.5M2.5 12L5 9.5M2.5 12L5 14.5M21.5 12L19 9.5M21.5 12L19 14.5"/>`,
  palette: `<path d="M12 3a9 9 0 1 0 .4 18c1.5 0 2.1-.9 2.1-1.9 0-.9-.6-1.3-.6-2.1 0-.9.7-1.5 1.7-1.5h1.9A3.5 3.5 0 0 0 21 12a9 9 0 0 0-9-9z"/><circle cx="7.6" cy="12.4" r="1.1" fill="currentColor" stroke="none"/><circle cx="9.3" cy="8" r="1.1" fill="currentColor" stroke="none"/><circle cx="13.8" cy="6.9" r="1.1" fill="currentColor" stroke="none"/><circle cx="17.2" cy="9.6" r="1.1" fill="currentColor" stroke="none"/>`,
  glass: `<rect x="3.5" y="5" width="17" height="14" rx="4"/><path d="M6.5 8.5c1.5-1.3 4-1.6 6-1"/>`,
  grid: `<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>`,
  type: `<path d="M5 7V4.5h14V7M12 4.5v15M9 19.5h6"/>`,
  shapes: `<circle cx="8" cy="8.5" r="4.5"/><rect x="11.5" y="11.5" width="9" height="9" rx="2"/>`,
  panel: `<rect x="3.5" y="4" width="17" height="16" rx="3.5"/><path d="M3.5 9.5h17"/><path d="M7 6.8h5"/>`,
  stage: `<rect x="3" y="4.5" width="18" height="12" rx="2.5"/><path d="M8.5 20.5h7M12 16.5v4"/>`,
  cursor: `<path d="M5.5 4.5l13 5.6-5.6 1.9-1.9 5.6z"/><path d="M12.9 12l5 5"/>`,
  image: `<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle cx="8.7" cy="9.6" r="1.7"/><path d="M4.5 17.5l4.6-4.6c.5-.5 1.3-.5 1.8 0l2.1 2.1 2.6-2.6c.5-.5 1.3-.5 1.8 0l3.6 3.6"/>`,
  video: `<rect x="2.75" y="5.5" width="13" height="13" rx="3"/><path d="M15.75 10.2l4.2-2.6c.5-.3 1.05.06 1.05.63v7.54c0 .57-.55.93-1.05.63l-4.2-2.6z"/>`,
  audio: `<path d="M4 10v4M8 7.5v9M12 4.5v15M16 8v8M20 10.5v3"/>`,
  browser: `<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 8.5h18M6.2 6.3h.01M8.7 6.3h.01"/>`,
  note: `<path d="M5 4.5h14v11l-4 4H5z"/><path d="M15 19.5v-4h4M8 9h8M8 12.5h5"/>`,
  play: `<path d="M8 5.5l11 6.5-11 6.5z"/>`,
  sliders: `<path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/>`,
  export: `<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>`,
  star: `<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>`,
  folder: `<path d="M3 7A2.25 2.25 0 0 1 5.25 4.75h3.4c.6 0 1.17.24 1.6.66l1.2 1.34h7.3A2.25 2.25 0 0 1 21 9v8A2.25 2.25 0 0 1 18.75 19.25H5.25A2.25 2.25 0 0 1 3 17z"/>`,
  search: `<circle cx="10.8" cy="10.8" r="6.3"/><path d="M20 20l-4.5-4.5"/>`,
  wave: `<path d="M3 12c1.8 0 1.8-5 3.6-5s1.8 8 3.6 8 1.8-10 3.6-10 1.8 12 3.6 12S19.2 12 21 12"/>`,
  dot: `<circle cx="12" cy="12" r="5" fill="currentColor" stroke="none"/>`,
  minus: `<path d="M5.5 12h13"/>`,
  fit: `<path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5V9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15M15 20h3.5a1.5 1.5 0 0 0 1.5-1.5V15"/><rect x="8.75" y="8.75" width="6.5" height="6.5" rx="1.5"/>`,
  map: `<path d="M9 4.75L4.6 6.4a1 1 0 0 0-.6.93V18.2a.7.7 0 0 0 .95.65L9 17.25l6 2 4.4-1.65a1 1 0 0 0 .6-.93V5.8a.7.7 0 0 0-.95-.65L15 6.75zM9 4.75v12.5M15 6.75v12.5"/>`,
  library: `<path d="M4.5 4.5h3v15h-3zM10 4.5h3v15h-3z"/><path d="M15.2 5.6l3-.7 3.3 14.1-3 .7z"/>`,
  save: `<path d="M5.5 4h10L20 8.5V18.5A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4z"/><path d="M8 4v4.5h7V4M8 20v-6h8v6"/>`,
  refresh: `<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.7 3.8v3.5h-3.5"/>`,
  swatch: `<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h4A1.5 1.5 0 0 1 11 5.5V16a3.5 3.5 0 1 1-7 0z"/><path d="M11 9.5l3.2-3.2a1.5 1.5 0 0 1 2.1 0l2.4 2.4a1.5 1.5 0 0 1 0 2.1L11 18.6M7.5 16h.01"/>`,
  shape: `<circle cx="8.2" cy="8.2" r="4.2"/><path d="M12.5 12.5H20V20h-7.5z"/>`
};
function resolveGlyph(name, customs) {
  const c = customs?.find((g) => g.name === name);
  if (c) return { body: c.body, w: c.w, h: c.h };
  return { body: GLYPHS[name] ?? GLYPHS.dot, w: 24, h: 24 };
}
function glyphSvg(def, size, stroke) {
  const dim = size ? ` width="${size}" height="${size}"` : "";
  const sw = stroke ? ` stroke-width="${stroke}"` : "";
  return `<svg viewBox="0 0 ${def.w} ${def.h}"${dim} fill="none" stroke="currentColor"${sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${def.body}</svg>`;
}

// ../work/themeanizor/frontend/src/engine/export/iconsjs.ts
function iconsJs(spec) {
  const merged = {};
  for (const [k, v] of Object.entries(GLYPHS)) merged[k] = { b: v, w: 24, h: 24 };
  for (const g of spec.icons.customGlyphs) merged[g.name] = { b: g.body, w: g.w, h: g.h };
  const glyphs = Object.entries(merged).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n");
  return `// ${spec.meta.name} \u2014 icon pack, generated by themeanizor.
// Inline currentColor SVG only: icons inherit the surrounding CSS "color"
// (set it via your tokens, e.g. color: var(--text-muted)). No icon-library
// dependency. Usage:
//   import { icon } from "./icons.js";
//   el.innerHTML = icon("download");                 // themed defaults
//   el.innerHTML = icon("download", { size: 24 });   // per-use override
// If you include glass.css, prefer omitting size/stroke so the icon tokens
// (--icon-size / --icon-stroke / --icon-color) control every icon centrally.

export const DEFAULTS = { size: ${spec.icons.size}, stroke: ${spec.icons.stroke} };

export const GLYPHS = {
${glyphs}
};

export function svg(name, opts) {
  const o = opts || {};
  const g = GLYPHS[name] || GLYPHS.dot;
  const dim = o.cssSized ? "" : ' width="' + (o.size || DEFAULTS.size) + '" height="' + (o.size || DEFAULTS.size) + '"';
  const sw = o.cssSized ? "" : ' stroke-width="' + (o.stroke || DEFAULTS.stroke) + '"';
  return '<svg viewBox="0 0 ' + g.w + ' ' + g.h + '"' + dim + ' fill="none" stroke="currentColor"' + sw +
    ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + g.b + "</svg>";
}

export function icon(name, opts) {
  return '<span class="icon">' + svg(name, opts) + "</span>";
}
`;
}

// ../work/themeanizor/frontend/src/lib/wavepeaks.ts
function synthPeaks(n, seed = 7) {
  const out = [];
  let s = seed >>> 0;
  const rnd = () => {
    s = s * 1664525 + 1013904223 >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const envelope = 0.35 + 0.65 * Math.abs(
      Math.sin(t * Math.PI * 2.2) * 0.6 + Math.sin(t * Math.PI * 9 + 1.7) * 0.25 + Math.sin(t * Math.PI * 23 + 0.4) * 0.15
    );
    out.push(Math.min(1, Math.max(0.06, envelope * (0.55 + 0.45 * rnd()))));
  }
  return out;
}
function waveSvg(peaks, w, h, wave, color) {
  const step = wave.barW + wave.gap;
  const count = Math.max(4, Math.floor(w / step));
  const parts = [];
  const pick = (i) => peaks[Math.floor(i / count * peaks.length)] ?? 0.3;
  if (wave.style === "line") {
    const pts = [];
    for (let i = 0; i <= count; i++) {
      const x = i * step;
      const y = h / 2 + (pick(i) - 0.5) * h * 0.9 * (i % 2 === 0 ? 1 : -1);
      pts.push(`${Math.round(x)},${Math.round(y)}`);
    }
    parts.push(
      `<polyline points="${pts.join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`
    );
  } else {
    for (let i = 0; i < count; i++) {
      const p = pick(i);
      const x = i * step;
      if (wave.style === "mirror") {
        const bh = Math.max(2, p * h * 0.92);
        parts.push(
          `<rect x="${x}" y="${(h - bh) / 2}" width="${wave.barW}" height="${bh.toFixed(1)}" rx="${wave.round}" fill="${color}"/>`
        );
      } else {
        const bh = Math.max(2, p * h * 0.95);
        parts.push(
          `<rect x="${x}" y="${(h - bh).toFixed(1)}" width="${wave.barW}" height="${bh.toFixed(1)}" rx="${wave.round}" fill="${color}"/>`
        );
      }
    }
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">${parts.join("")}</svg>`;
}

// ../work/themeanizor/frontend/src/engine/export/demohtml.ts
function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function panelShell(spec, el, inner, extraClass = "") {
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
function chev(spec) {
  return `<span class="icon">${ic(spec, "chevronDown")}</span>`;
}
function ic(spec, name) {
  return glyphSvg(resolveGlyph(name, spec.icons.customGlyphs));
}
function kindGlyph(kind) {
  switch (kind) {
    case "image":
      return "image";
    case "video":
      return "video";
    case "audio":
      return "audio";
    case "iframe":
      return "browser";
    case "note":
      return "note";
    case "custom":
      return "panel";
    default:
      return "panel";
  }
}
function mediaBody(el, spec) {
  const src = el.src && !el.src.startsWith("blob:") ? el.src : "";
  const missing = (what) => `        <div class="demo-missing"><span class="icon">${ic(spec, kindGlyph(el.kind))}</span><span>${what} \u2014 set src on this element</span></div>`;
  switch (el.kind) {
    case "image":
      return src ? `        <img class="demo-media" src="${esc(src)}" alt="${esc(el.title)}"/>` : missing("image placeholder");
    case "video":
      return src ? `        <video class="demo-media" src="${esc(src)}" controls playsinline></video>` : missing("video placeholder");
    case "iframe":
      return src ? `        <iframe class="demo-frame" src="${esc(src)}" title="${esc(el.title)}"></iframe>` : missing("iframe placeholder");
    case "audio": {
      const wave = el.wave ?? { style: "mirror", barW: 3, gap: 2, round: 2, colorMode: "accent", custom: "#4f8cff" };
      const color = wave.colorMode === "accent" ? spec.colors.accent : wave.custom;
      const svg = waveSvg(synthPeaks(160), Math.max(120, el.w - 2 * spec.panel.padding), 72, wave, color);
      const audioTag = src ? `
        <audio src="${esc(src)}" controls style="width:100%"></audio>` : "";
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
function customBody(rows, spec) {
  const control = (c) => {
    switch (c) {
      case "button":
        return `<button class="tz-btn"><span>Go</span></button>`;
      case "toggle":
        return `<button class="tz-toggle on" data-toggle aria-label="Toggle"></button>`;
      case "slider":
        return `<input class="tz-range" type="range" min="0" max="100" value="55"/>`;
      case "chips":
        return `<span class="tz-chip on">one</span><span class="tz-chip">two</span>`;
      case "text":
        return `<span class="tz-mini">value</span>`;
      default:
        return "";
    }
  };
  return rows.map(
    (r) => `        <div class="tz-row"><span class="icon">${ic(spec, r.icon)}</span><span class="tz-row-label">${esc(r.label)}</span>${control(r.control)}</div>`
  ).join("\n");
}
function specimenBody(spec) {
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
        <div class="tz-mini">mono caption \xB7 0123456789 \xB7 var(--font-mono)</div>`;
}
function demoHtml(spec) {
  const { attrs } = computeTheme(spec);
  const attrStr = Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ");
  const elements = [...spec.stage.elements].sort((a, b) => a.z - b.z).map((el) => panelShell(spec, el, el.kind === "specimen" ? specimenBody(spec) : mediaBody(el, spec))).join("\n");
  const bgModule = backgroundJs(spec);
  return `<!doctype html>
<html lang="en" ${attrStr}>
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>${esc(spec.meta.name)} \u2014 themeanizor demo</title>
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

// ../work/themeanizor/frontend/src/engine/export/readme.ts
function agentReadme(spec) {
  const b = spec.background;
  return `# ${spec.meta.name} \u2014 UI/UX theme kit

Generated by themeanizor. This kit is the FINAL visual design for the build.
Treat it as a hard design spec: wire functionality into it; do not restyle,
re-derive, or "improve" the aesthetic.

## Files

| File | What it is | How to use it |
| --- | --- | --- |
| theme.json | The full machine-readable design spec (every value: glass material, background physics, typography, icon rules, panel anatomy, element layout). | Source of truth. Re-import into themeanizor to edit the design later. |
| tokens.css | CSS custom properties \u2014 the only place colors/sizes/effects live. | Load first. Retheme by overriding variables; never hardcode values in components. |
| glass.css | The liquid-glass primitive (.glass) + panel/button/row/chip/toggle/slider/icon classes, all driven by the tokens and the html data-attributes. | Load after tokens.css. Reuse these classes for every new component. |
| background.js | The interactive pointer-reactive background as a standalone ES module with the designed physics inlined. | import { mountBackground } from "./background.js"; mountBackground(document.body); |
| icons.js | The inline currentColor SVG icon pack (no icon libraries). | import { icon } from "./icons.js"; el.innerHTML = icon("download"); |
| demo.html | Everything above assembled into one self-contained page, with the designed panels at their exact stage positions. | Open in a browser to SEE the target. Use it as the visual acceptance test. |

## Non-negotiable rules for building on this kit

1. Every color, radius, blur, shadow, font size and spacing comes from a
   variable in tokens.css. Adding a component means composing existing tokens.
2. Panels are the .glass + .tz-panel anatomy (header, title, collapse/close,
   .tz-panel-bd body, .tz-row groupings). Copy the structure from demo.html.
3. Icons are inline SVG using currentColor only. Add new glyphs to icons.js on
   the same 24px grid; never add an icon-library dependency, never use emojis.
4. The required data-attributes live on the <html> element (see demo.html):
   icon placement/plate, row style, title alignment/effect/case, header parts.
   Keep them; glass.css keys behavior off them.
5. The background is mounted once on body at z-index 0; all UI sits above it
   (z-index >= 1). Its physics are design decisions:
   pattern=${b.pattern}, influence shape=${b.shape}, radius=${b.radius}px,
   trail=${b.trail}, attack=${b.attack}, release=${b.release}.
6. Media/iframe elements in demo.html marked "set src" had local files at
   design time \u2014 wire real sources in, keep the frame styling.

## Suggested prompt for a coding agent

"Use this theme kit as the exact visual scaffold. Load tokens.css and
glass.css, mount background.js on body, use icons.js for all icons, and match
demo.html for panel anatomy and layout. Build the application logic inside
this design without altering the tokens, classes, or effect physics."
`;
}

// ../work/themeanizor/frontend/src/engine/export/zip.ts
var CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

// ../work/themeanizor/frontend/src/engine/export/index.ts
function buildKitFiles(spec) {
  return [
    { name: "theme.json", text: JSON.stringify(spec, null, 2) + "\n" },
    { name: "tokens.css", text: tokensCss(spec) },
    { name: "glass.css", text: glassCss() },
    { name: "background.js", text: backgroundJs(spec) },
    { name: "icons.js", text: iconsJs(spec) },
    { name: "demo.html", text: demoHtml(spec) },
    { name: "AGENT_README.md", text: agentReadme(spec) }
  ];
}
function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "theme";
}
export {
  agentReadme,
  backgroundJs,
  buildKitFiles,
  defaultSpec,
  demoHtml,
  glassCss,
  iconsJs,
  migrateSpec,
  slugify,
  tokensCss
};
