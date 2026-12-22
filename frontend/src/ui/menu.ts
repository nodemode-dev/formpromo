import { PALETTE_ID, type Commands } from './commands';
import { el, setClass } from './dom';
import { keyText } from './keys';
import { menubarKeys } from './menubar-keys';
import type { Popup, PopupEntry } from './popup';

export type MenuItem = string | '-';

export interface MenuDef {
  label: string;
  items: MenuItem[];
  nativeOnly?: boolean;
}

export function placePalette(commands: Commands, menus: MenuDef[]): void {
  const view = menus.find((m) => m.label === 'View') ?? menus.find((m) => !m.nativeOnly);
  if (view && !menus.some((m) => m.items.includes(PALETTE_ID))) view.items.unshift(PALETTE_ID, '-');
  for (const m of menus) for (const id of m.items) if (id !== '-' && !commands.groups.has(id)) commands.groups.set(id, m.label);
}

export function entriesOf(commands: Commands, items: MenuItem[]): PopupEntry[] {
  const out: PopupEntry[] = [];
  for (const id of items) {
    if (id === '-') {
      if (out.length && out[out.length - 1] !== '-') out.push('-');
      continue;
    }
    const c = commands.get(id);
    if (!c) continue;
    out.push({ label: c.label, key: c.keys?.[0] ? keyText(c.keys[0]) : undefined, enabled: commands.enabled(id), checked: c.checked?.(), run: () => commands.run(id) });
  }
  while (out.length && out[out.length - 1] === '-') out.pop();
  return out;
}

export class MenuBar {
  private readonly buttons: HTMLButtonElement[] = [];
  private open: number | null = null;

  constructor(host: HTMLElement, private readonly commands: Commands, private readonly menus: MenuDef[], private readonly popup: Popup) {
    placePalette(commands, menus);
    menus.forEach((m, i) => {
      if (m.nativeOnly) return;
      const b = el<HTMLButtonElement>('<button class="cv-menu-btn" type="button" role="menuitem" aria-haspopup="menu"></button>');
      b.textContent = m.label;
      b.dataset.menu = String(i);
      b.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        if (this.open === i) this.close();
        else this.show(i);
      });
      b.addEventListener('pointerenter', () => {
        if (this.open !== null && this.open !== i) this.show(i);
      });
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
          e.preventDefault();
          this.show(i);
        }
      });
      host.appendChild(b);
      this.buttons.push(b);
    });
    menubarKeys({
      buttons: () => this.buttons,
      isOpen: () => this.open !== null,
      openAt: (at) => this.show(Number(this.buttons[at].dataset.menu), true),
      taken: (e) => commands.owns(e),
    });
  }

  private side(step: 1 | -1): void {
    const at = this.buttons.findIndex((x) => x.dataset.menu === String(this.open));
    this.show(Number(this.buttons[(at + step + this.buttons.length) % this.buttons.length].dataset.menu), true);
  }

  private show(i: number, keyboard = false): void {
    const b = this.buttons.find((x) => x.dataset.menu === String(i));
    if (!b) return;
    for (const x of this.buttons) setClass(x, 'is-open', x === b);
    this.open = i;
    this.popup.onClose = null;
    this.popup.close();
    this.popup.below(b, entriesOf(this.commands, this.menus[i].items), 220, true);
    this.popup.onSide = (step) => this.side(step);
    if (keyboard) this.popup.focusFirst();
    this.popup.onClose = () => {
      this.popup.onSide = null;
      if (this.open === i) {
        this.open = null;
        setClass(b, 'is-open', false);
      }
    };
  }

  close(): void {
    if (this.open === null) return;
    this.popup.close();
  }
}
