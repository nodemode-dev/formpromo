import { isMac } from './dom';

const MODS = ['Mod', 'Ctrl', 'Alt', 'Shift'];

export function keyText(combo: string): string {
  return combo
    .split('+')
    .map((p) => (p === 'Mod' ? (isMac ? 'Cmd' : 'Ctrl') : p === 'Alt' && isMac ? 'Opt' : p))
    .join('+');
}

export function comboOf(e: KeyboardEvent): string {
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

export function isTypingTarget(t: EventTarget | null): boolean {
  const n = t as HTMLElement | null;
  return !!n && (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.tagName === 'SELECT' || n.isContentEditable || !!n.closest?.('.xterm'));
}

export function standsDown(combo: string, target: EventTarget | null, inFields: boolean | undefined): boolean {
  return isTypingTarget(target) && !inFields && !combo.startsWith('Mod');
}
