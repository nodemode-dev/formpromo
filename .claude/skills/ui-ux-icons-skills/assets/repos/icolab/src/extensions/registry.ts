// Extension registry. Features register themselves here and are activated once
// the engine is ready. Adding a feature = new module that calls register();
// the core never changes. Extensions receive the engine and a UI mount context.

import type { Engine } from '../engine/index.ts';

export interface ExtensionContext {
  engine: Engine;
  /** Root app element, for extensions that add panels/toolbars. */
  root: HTMLElement;
}

export interface Extension {
  id: string;
  setup(ctx: ExtensionContext): void;
  dispose?(): void;
}

const registry = new Map<string, Extension>();

export function register(ext: Extension): void {
  if (registry.has(ext.id)) throw new Error(`duplicate extension: ${ext.id}`);
  registry.set(ext.id, ext);
}

export function activateAll(ctx: ExtensionContext): void {
  for (const ext of registry.values()) ext.setup(ctx);
}

export function disposeAll(): void {
  for (const ext of registry.values()) ext.dispose?.();
}
