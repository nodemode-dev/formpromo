// Shared types for the IcoLab engine.

/** Compact icon tuple as stored in data JSON: [name, body, w, h, style, cat, tags]. */
export type RawIcon = [
  name: string,
  body: string,
  w: number,
  h: number,
  style: string,
  cat: string,
  tags: string[],
];

/** [categoryName, count] pairs shipped per set for the category facet. */
export type CategoryCount = [name: string, count: number];

/** Metadata for a single icon set, from manifest.json. */
export interface SetMeta {
  prefix: string;
  name: string;
  license: string;
  family: string;      // line | multi | brand | custom
  accent: string;
  count: number;
  styles: string[];
  categories: number;  // number of categories present in this set
  bytes: number;
  file: string;
  note?: string;
}

export interface Manifest {
  generated: string;
  total: number;
  categoryOrder: string[];
  sets: SetMeta[];
}

/** A fully-resolved icon ready to render/search. */
export interface Icon {
  id: string;          // `${prefix}:${name}` — globally unique
  prefix: string;
  name: string;
  body: string;        // inner SVG markup, uses currentColor
  w: number;
  h: number;
  style: string;       // default | line | fill | bold | duotone | ...
  cat: string;         // browsable category
  tags: string[];      // extra search terms (Lucide has real tags)
}

/** Loaded set payload (icons materialized). */
export interface LoadedSet {
  meta: SetMeta;
  icons: Icon[];
  categories: CategoryCount[];
}

/** A user-created collection of icon ids. Persisted locally. */
export interface Group {
  id: string;
  name: string;
  color: string;       // token-ish hex used as the group tint
  iconIds: string[];   // ordered
  createdAt: number;
}

export type SizePreset = 'sm' | 'md' | 'lg' | 'xl';
export type RenderStyle = 'as-is' | 'outline' | 'fill';

export interface ViewState {
  query: string;
  activeSet: string;       // prefix | 'all'
  activeGroup: string | null;
  styleFilter: string;     // 'all' | a style name
  catFilter: string;       // 'all' | a category name
  size: SizePreset;
  color: string;           // icon fill/stroke color (independent of theme)
  bg: string;              // preview background token/name
  strokeOnly: boolean;     // force stroke rendering when possible
}
