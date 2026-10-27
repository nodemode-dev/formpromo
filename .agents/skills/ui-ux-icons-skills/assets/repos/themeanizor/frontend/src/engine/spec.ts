// ThemeSpec — the single document the whole app edits. Every slider, picker
// and toggle in the inspector reads/writes a path in this object; the UI shell
// itself is styled from it, so the app IS the live preview. Exporters turn a
// spec into real, standalone files (tokens.css / glass.css / background.js /
// icons.js / demo.html / theme.json).

export type GlassShape = "rounded" | "pill" | "sharp" | "scoop";
export type BgPatternBuiltin =
  | "cells" | "dots" | "crosses" | "lines" | "diamonds"
  | "hexagons" | "triangles" | "rings" | "chevrons" | "slashes" | "asterisks" | "waves";
export type BgShapeBuiltin = "circle" | "square" | "diamond" | "ellipse-h" | "ellipse-v";
/** builtin id, or "custom:<id>" referencing customPatterns / customShapes */
export type BgPattern = BgPatternBuiltin | (string & {});
export type BgShape = BgShapeBuiltin | (string & {});

/** A user-imported cell pattern: an SVG path in a 24x24 box, drawn per cell. */
export interface CustomPattern {
  id: string;
  name: string;
  path: string;              // svg path "d" on a 24x24 grid
}

/** A user-defined influence-area shape: regular polygon or star. */
export interface CustomShape {
  id: string;
  name: string;
  sides: number;             // 3..16
  star: number;              // 0.2..1 inner-radius ratio; 1 = regular polygon
  rotation: number;          // degrees
}

/** Optional image layer behind the interactive lattice. */
export interface BgImage {
  src: string;               // url or data: uri ("" = none); blob: works live only
  fit: "cover" | "contain" | "tile";
  opacity: number;           // 0..1
  blur: number;              // px
  brightness: number;        // 0.2..2
  hue: number;               // -180..180 deg
}

/** A user-added inline SVG glyph (from the icon library or an upload). */
export interface CustomGlyph {
  name: string;
  body: string;              // inner svg markup, currentColor, 24-box normalized
  w: number;
  h: number;
}

/** One designable row inside a user-built custom panel. */
export interface CustomRow {
  icon: string;              // glyph name (builtin or custom)
  label: string;
  control: "none" | "button" | "toggle" | "slider" | "chips" | "text";
}

export interface StageView {
  x: number;                 // canvas pan, screen px
  y: number;
  zoom: number;              // 0.2..4
  snap: boolean;
  snapStep: number;          // px in world units
}
export type BgTrail = "fade" | "comet" | "pulse";
export type IconPlacement = "left" | "right" | "top" | "only";
export type IconColorMode = "inherit" | "accent" | "custom";
export type RowStyle = "flat" | "inset" | "outlined";
export type TitleEffect = "none" | "glow" | "gradient" | "underline";
export type WaveStyle = "bars" | "mirror" | "line";

export interface WaveSpec {
  style: WaveStyle;
  barW: number;      // bar width px
  gap: number;       // gap px
  round: number;     // bar corner radius px
  colorMode: "accent" | "custom";
  custom: string;
}

export type ElementKind = "specimen" | "iframe" | "image" | "video" | "audio" | "note" | "custom";

export interface StageElement {
  id: string;
  kind: ElementKind;
  title: string;
  src: string;               // url; blob: urls work live but are not exportable
  x: number; y: number;      // px within the stage
  w: number; h: number;
  z: number;
  wave?: WaveSpec;           // audio only
  text?: string;             // note only
  rows?: CustomRow[];        // custom panels only
}

export interface ThemeSpec {
  meta: { name: string };
  colors: {
    bg: string;
    bloom: number;           // 0..0.2 accent bloom strength in the corners
    text: string;
    textMuted: string;
    accent: string;
    accent2: string;
  };
  glass: {
    tint: string;            // fill color of the material
    tintAlpha: number;       // 0..1
    blur: number;            // px
    saturate: number;        // %
    brightness: number;      // 0.8..1.4
    radius: number;          // px corner rounding
    shape: GlassShape;
    rimWidth: number;        // px hairline width
    rimTop: number;          // 0..1 alphas of the gradient rim
    rimMid: number;
    rimBottom: number;
    sheen: number;           // 0..0.3 top specular alpha
    shadowY: number;         // px drop shadow offset
    shadowBlur: number;      // px
    shadowAlpha: number;     // 0..1
    innerGlow: number;       // 0..0.3 inset top highlight
  };
  background: {
    enabled: boolean;        // master switch for the interactive lattice
    pattern: BgPattern;
    cell: number;            // grid pitch px
    inset: number;           // gap between cells px
    corner: number;          // cell corner radius px
    lineWidth: number;       // stroke width px
    fillCells: boolean;      // fill instead of stroke
    radius: number;          // pointer influence radius px
    shape: BgShape;          // the shape of the influence area
    trail: BgTrail;          // how the effect trails the pointer
    attack: number;          // 0..1 how fast cells light
    release: number;         // 0..0.4 how fast cells fade
    follow: number;          // 0..1 pointer easing (1 = locked to cursor)
    jitter: number;          // 0..1 per-cell brightness variance
    strokeAlpha: number;     // 0..1 lit-cell alpha
    washAlpha: number;       // 0..0.2 radial wash under the cursor
    customPatterns: CustomPattern[];
    customShapes: CustomShape[];
    image: BgImage;
  };
  type: {
    family: string;
    mono: string;
    baseSize: number;        // px body size
    scale: number;           // title = base * scale
    titleWeight: number;
    bodyWeight: number;
    kerning: number;         // em letter-spacing, body
    titleKerning: number;    // em letter-spacing, titles
    lineHeight: number;
    uppercaseTitles: boolean;
    titleEffect: TitleEffect;
  };
  icons: {
    size: number;            // px
    stroke: number;          // svg stroke-width
    colorMode: IconColorMode;
    custom: string;
    placement: IconPlacement;
    gap: number;             // px between icon and label
    plate: boolean;          // chip behind the icon
    plateAlpha: number;      // fill of the plate
    plateOutline: number;    // outline alpha of the plate
    plateRadius: number;     // px
    customGlyphs: CustomGlyph[];
  };
  panel: {
    padding: number;         // px
    rowGap: number;          // px
    headerHeight: number;    // px
    showHeader: boolean;
    showCollapse: boolean;
    showClose: boolean;
    headerDivider: boolean;
    titleAlign: "left" | "center";
    rowStyle: RowStyle;
    controlRadius: number;   // px radius of buttons/inputs inside panels
  };
  stage: { elements: StageElement[]; view: StageView };
}

/** Standardized spawn sizes per element kind so media panels are born usable. */
export const ELEMENT_SIZES: Record<ElementKind, { w: number; h: number }> = {
  specimen: { w: 380, h: 430 },
  custom: { w: 340, h: 300 },
  image: { w: 440, h: 320 },   // 16:10-ish body + header
  video: { w: 480, h: 330 },
  audio: { w: 360, h: 168 },
  iframe: { w: 520, h: 380 },
  note: { w: 320, h: 190 },
};

export function defaultView(): StageView {
  return { x: 0, y: 0, zoom: 1, snap: false, snapStep: 8 };
}

export function defaultBgImage(): BgImage {
  return { src: "", fit: "cover", opacity: 0.5, blur: 0, brightness: 1, hue: 0 };
}

/** Deep-merge defaults <- stored/imported spec. Arrays and scalars replace;
    plain objects merge, so specs from older versions gain new fields. */
export function migrateSpec(parsed: unknown): ThemeSpec {
  const merge = (base: any, over: any): any => {
    if (over === undefined) return base;
    if (base === null || typeof base !== "object" || Array.isArray(base)) return over;
    if (over === null || typeof over !== "object" || Array.isArray(over)) return over;
    const out: any = { ...base };
    for (const k of Object.keys(over)) out[k] = merge(base[k], over[k]);
    return out;
  };
  return merge(defaultSpec(), parsed) as ThemeSpec;
}

let idSeq = 1;
export function nextId(): string {
  return "el" + Date.now().toString(36) + (idSeq++).toString(36);
}

export function defaultWave(): WaveSpec {
  return { style: "mirror", barW: 3, gap: 2, round: 2, colorMode: "accent", custom: "#4f8cff" };
}

export function defaultSpec(): ThemeSpec {
  return {
    meta: { name: "untitled-theme" },
    colors: {
      bg: "#000000",
      bloom: 0.06,
      text: "#f2f4f8",
      textMuted: "#9aa1b2",
      accent: "#4f8cff",
      accent2: "#6aa5ff",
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
      innerGlow: 0.1,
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
      image: defaultBgImage(),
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
      titleEffect: "none",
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
      customGlyphs: [],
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
      controlRadius: 10,
    },
    stage: {
      elements: [
        {
          id: "specimen0",
          kind: "specimen",
          title: "Specimen panel",
          src: "",
          x: 40, y: 36, w: 380, h: 430, z: 1,
        },
      ],
      view: defaultView(),
    },
  };
}

export const FONT_CHOICES: { label: string; value: string }[] = [
  { label: "Inter / system sans", value: '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { label: "System UI", value: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  { label: "Geometric (Futura-ish)", value: '"Futura", "Century Gothic", "Avant Garde", ui-sans-serif, sans-serif' },
  { label: "Grotesk (Helvetica-ish)", value: '"Helvetica Neue", Helvetica, Arial, ui-sans-serif, sans-serif' },
  { label: "Serif (Georgia)", value: "Georgia, 'Times New Roman', ui-serif, serif" },
  { label: "Serif (Palatino)", value: "'Palatino Linotype', Palatino, 'Book Antiqua', ui-serif, serif" },
  { label: "Mono (JetBrains-ish)", value: '"JetBrains Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace' },
  { label: "Mono (Courier)", value: "'Courier New', Courier, ui-monospace, monospace" },
];

/* ---------- small color helpers shared by UI + exporters ---------- */

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [
    parseInt(n.slice(0, 2), 16) || 0,
    parseInt(n.slice(2, 4), 16) || 0,
    parseInt(n.slice(4, 6), 16) || 0,
  ];
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${round3(a)})`;
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastOn(hex: string): string {
  return luminance(hex) > 0.55 ? "#0a0c12" : "#ffffff";
}

export function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
