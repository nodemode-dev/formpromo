// Tiny typed event bus for the engine. "change" fires on every mutation
// (path tells listeners what moved); "replace" fires when the whole spec is
// swapped (undo/redo/import/reset) so the UI knows to rebuild controls;
// "elements" fires when the stage element list changes shape.

export type EngineEvent = "change" | "replace" | "elements" | "view";

export interface ChangePayload {
  path?: string;
  /** for "elements": which element and what happened */
  id?: string;
  op?: "add" | "remove" | "update";
}

type Handler = (payload?: ChangePayload) => void;

export class Emitter {
  private map = new Map<EngineEvent, Set<Handler>>();

  on(ev: EngineEvent, fn: Handler): () => void {
    let set = this.map.get(ev);
    if (!set) {
      set = new Set();
      this.map.set(ev, set);
    }
    set.add(fn);
    return () => set!.delete(fn);
  }

  emit(ev: EngineEvent, payload?: ChangePayload): void {
    const set = this.map.get(ev);
    if (set) for (const fn of set) fn(payload);
  }
}
