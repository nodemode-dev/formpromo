import { isMac } from './dom';

export interface Command {
  id: string;
  label: string;
  keys?: string[];
  run: () => void;
  enabled?: () => boolean;
  checked?: () => boolean;
  inFields?: boolean;
}

const MODS = ['Mod', 'Ctrl', 'Alt', 'Shift'];

export function keyText(combo: string): string {
  return combo
    .split('+')
    .map((p) => (p === 'Mod' ? (isMac ? 'Cmd' : 'Ctrl') : p === 'Alt' && isMac ? 'Opt' : p))
    .join('+');
}

function comboOf(e: KeyboardEvent): string {
  const parts: string[] = [];
  if (isMac ? e.metaKey : e.ctrlKey) parts.push('Mod');
  if (isMac && e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  let key = '';
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^Digit[0-9]$/.test(e.code)) key = e.code.slice(5);
  else if (/^F([1-9]|1[0-2])$/.test(e.code)) key = e.code;
  else if (e.code === 'Comma') key = ',';
  else return '';
  return [...parts, key].join('+');
}

export function normalize(combo: string): string {
  const parts = combo.split('+');
  const mods = MODS.filter((m) => parts.includes(m));
  const key = parts.filter((p) => !MODS.includes(p)).map((k) => (k.length === 1 ? k.toUpperCase() : k));
  return [...mods, ...key].join('+');
}

const typing = (t: EventTarget | null): boolean => {
  const n = t as HTMLElement | null;
  return !!n && (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.tagName === 'SELECT' || n.isContentEditable || !!n.closest?.('.xterm'));
};

export class Commands {
  private readonly map = new Map<string, Command>();
  private readonly byKey = new Map<string, string>();
  readonly owned = new Set<string>();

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

  handleKey(e: KeyboardEvent): boolean {
    const combo = comboOf(e);
    if (!combo) return false;
    const id = this.byKey.get(normalize(combo));
    if (!id) return false;
    const c = this.map.get(id);
    if (!c) return false;
    if (typing(e.target) && !c.inFields && !combo.startsWith('Mod')) return false;
    if (this.owned.has(normalize(combo))) return false;
    e.preventDefault();
    this.run(id);
    return true;
  }
}
