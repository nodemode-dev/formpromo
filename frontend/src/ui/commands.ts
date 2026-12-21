import { anyDialogOpen } from './dialogs';
import { isMac } from './dom';
import { comboOf, normalize, standsDown } from './keys';
import { PALETTE_ID, openPalette } from './palette';

export { keyText, normalize } from './keys';
export { PALETTE_ID } from './palette';

export interface Command {
  id: string;
  label: string;
  keys?: string[];
  run: () => void;
  enabled?: () => boolean;
  checked?: () => boolean;
  inFields?: boolean;
}

export class Commands {
  private readonly map = new Map<string, Command>();
  private readonly byKey = new Map<string, string>();
  readonly owned = new Set<string>();
  readonly groups = new Map<string, string>();

  constructor() {
    this.add({ id: PALETTE_ID, label: 'Command Palette...', keys: isMac ? ['Mod+Shift+P', 'Mod+K'] : ['Mod+Shift+P'], enabled: () => !anyDialogOpen(), run: () => openPalette(this) });
  }

  list(): Command[] {
    return [...this.map.values()];
  }

  add(...cmds: Command[]): void {
    for (const c of cmds) {
      this.map.set(c.id, c);
      for (const k of c.keys ?? []) this.byKey.set(normalize(k), c.id);
    }
  }

  get(id: string): Command | undefined {
    return this.map.get(id);
  }

  enabled(id: string): boolean {
    const c = this.map.get(id);
    return !!c && (c.enabled ? c.enabled() : true);
  }

  run(id: string): void {
    const c = this.map.get(id);
    if (c && this.enabled(id)) c.run();
  }

  owns(e: KeyboardEvent): boolean {
    const combo = comboOf(e);
    return !!combo && this.byKey.has(normalize(combo));
  }

  handleKey(e: KeyboardEvent): boolean {
    const combo = comboOf(e);
    if (!combo) return false;
    const id = this.byKey.get(normalize(combo));
    if (!id) return false;
    const c = this.map.get(id);
    if (!c) return false;
    if (standsDown(combo, e.target, c.inFields)) return false;
    if (this.owned.has(normalize(combo))) return false;
    e.preventDefault();
    this.run(id);
    return true;
  }
}
