// Snapshot-based undo/redo. Snapshots are structuredClone'd objects, NOT
// JSON strings: JS strings are immutable, so clones share the (potentially
// multi-MB) base64 media strings and each history step stays cheap in both
// time and memory. Consecutive edits that share a coalesce key (e.g. one
// slider being dragged) within a short window collapse into a single step,
// so undo steps back over the whole drag, not every tick.

import type { ThemeSpec } from "./spec";

const LIMIT = 120;
const COALESCE_MS = 700;

export class History {
  private undoStack: ThemeSpec[] = [];
  private redoStack: ThemeSpec[] = [];
  private lastKey = "";
  private lastAt = 0;

  /** Record the state BEFORE a mutation is applied. */
  record(before: ThemeSpec, key: string): void {
    const now = Date.now();
    const coalesced = key !== "" && key === this.lastKey && now - this.lastAt < COALESCE_MS;
    if (!coalesced) {
      this.undoStack.push(before);
      if (this.undoStack.length > LIMIT) this.undoStack.shift();
    }
    this.lastKey = key;
    this.lastAt = now;
    this.redoStack.length = 0;
  }

  undo(current: ThemeSpec): ThemeSpec | null {
    const prev = this.undoStack.pop();
    if (!prev) return null;
    this.redoStack.push(structuredClone(current));
    this.lastKey = "";
    return prev;
  }

  redo(current: ThemeSpec): ThemeSpec | null {
    const next = this.redoStack.pop();
    if (!next) return null;
    this.undoStack.push(structuredClone(current));
    this.lastKey = "";
    return next;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }
  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }
}
