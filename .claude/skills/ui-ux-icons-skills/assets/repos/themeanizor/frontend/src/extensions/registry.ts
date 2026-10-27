// Extension registry. Each inspector section is a self-contained extension
// that contributes a titled panel. Adding a capability to themeanizor = add
// a folder here, register it, import it from main.ts. The core never changes.

import type { Engine } from "../engine";

export interface SectionExtension {
  id: string;
  title: string;
  glyph: string;                       // icon name from the shared glyph set
  order: number;                       // sort position in the inspector
  presetPaths?: string[];              // spec subtrees captured by section presets
  rebuildOnElements?: boolean;         // re-render this section on stage element changes
  build(engine: Engine): HTMLElement;  // section body (rebuilt on "replace")
}

const registry = new Map<string, SectionExtension>();

export function register(ext: SectionExtension): void {
  if (registry.has(ext.id)) throw new Error(`duplicate extension: ${ext.id}`);
  registry.set(ext.id, ext);
}

export function allSections(): SectionExtension[] {
  return [...registry.values()].sort((a, b) => a.order - b.order);
}
