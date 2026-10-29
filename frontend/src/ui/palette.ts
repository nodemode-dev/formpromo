import '../styles/palette.css';
import type { Commands } from './commands';
import { anyDialogOpen, holdOverlay } from './dialogs';
import { el, patchList, q, setAttr, setClass, setText } from './dom';
import { icon } from './icons';
import { comboOf, keyText, normalize } from './keys';

export const PALETTE_ID = 'command-palette';

interface Row {
  id: string;
  label: string;
  group: string;
  keys: string;
  enabled: boolean;
  checked: boolean;
  order: number;
}

class Palette {
  private readonly root: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly list: HTMLElement;
  private readonly empty: HTMLElement;
  private readonly count: HTMLElement;
  private rows: Row[] = [];
  private shown: Row[] = [];
  private picked = 0;
  private release: (() => void) | null = null;
  private lastFocus: HTMLElement | null = null;
  private toggles = new Set<string>();

  constructor(private readonly commands: Commands) {
    this.root = el(`<div class="scrim palette-scrim" hidden><div class="palette" role="dialog" aria-modal="true" aria-label="Command palette"><div class="palette-field"><span class="palette-search">${icon('search', 16)}</span><input class="palette-input" type="text" placeholder="Type a command" spellcheck="false" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="palette-list" aria-autocomplete="list"></div><div class="palette-body"><div class="palette-list" id="palette-list" role="listbox" aria-label="Commands"></div><div class="palette-empty" hidden>No matching commands</div></div><div class="palette-foot"><span>Enter runs</span><span>Esc closes</span><span class="palette-count"></span></div></div></div>`);
    this.input = q<HTMLInputElement>(this.root, '.palette-input');
    this.list = q(this.root, '.palette-list');
    this.empty = q(this.root, '.palette-empty');
    this.count = q(this.root, '.palette-count');
    this.root.addEventListener('pointerdown', (e) => {
      if (e.target === this.root) this.close();
      else if (e.target !== this.input) e.preventDefault();
    });
    this.input.addEventListener('input', () => {
      this.picked = 0;
      this.render();
    });
    this.root.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.move(e.key === 'ArrowDown' ? 1 : -1);
      } else if (e.key === 'PageDown' || e.key === 'PageUp') {
        e.preventDefault();
        this.move(e.key === 'PageDown' ? 8 : -8);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.runAt(this.picked);
      } else if (e.key === 'Tab') {
        e.preventDefault();
      } else if (this.toggles.has(normalize(comboOf(e)))) {
        e.preventDefault();
        this.close();
      }
    });
    document.getElementById('overlay-root')?.appendChild(this.root);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    if (this.isOpen || anyDialogOpen()) return;
    document.dispatchEvent(new CustomEvent('formpromo:dialog-open'));
    this.toggles = new Set((this.commands.get(PALETTE_ID)?.keys ?? []).map(normalize));
    this.rows = this.commands
      .list()
      .filter((c) => c.id !== PALETTE_ID)
      .map((c, order) => ({
        id: c.id,
        label: c.label.replace(/\.\.\.$/, ''),
        group: this.commands.groups.get(c.id) ?? '',
        keys: (c.keys ?? []).map(keyText).join('  '),
        enabled: this.commands.enabled(c.id),
        checked: !!c.checked?.(),
        order,
      }));
    this.lastFocus = document.activeElement as HTMLElement | null;
    this.input.value = '';
    this.picked = 0;
    this.render();
    this.root.hidden = false;
    this.release = holdOverlay();
    this.input.focus({ preventScroll: true });
    this.list.scrollTop = 0;
  }

  close(): void {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.release?.();
    this.release = null;
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.lastFocus?.focus?.({ preventScroll: true });
  }

  private runAt(i: number): void {
    const r = this.shown[i];
    if (!r || !r.enabled) return;
    this.close();
    this.commands.run(r.id);
  }

  private move(by: number): void {
    if (!this.shown.length) return;
    this.picked = Math.max(0, Math.min(this.shown.length - 1, this.picked + by));
    this.highlight(true);
  }

  private score(r: Row, qy: string): number {
    if (!qy) return 1;
    const l = r.label.toLowerCase();
    const g = r.group.toLowerCase();
    if (l === qy) return 100;
    if (l.startsWith(qy)) return 80;
    if (l.split(/\s+/).some((w) => w.startsWith(qy))) return 70;
    if (l.includes(qy)) return 60;
    if (r.id.includes(qy)) return 40;
    if (g.includes(qy)) return 20;
    const words = qy.split(/\s+/).filter(Boolean);
    if (words.length > 1 && words.every((w) => l.includes(w) || g.includes(w))) return 30;
    return 0;
  }

  private render(): void {
    const qy = this.input.value.trim().toLowerCase();
    this.shown = this.rows
      .map((r) => [r, this.score(r, qy)] as const)
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1] || a[0].order - b[0].order)
      .map(([r]) => r);
    if (this.picked >= this.shown.length) this.picked = 0;
    setText(this.count, `${this.shown.length} of ${this.rows.length}`);
    this.empty.hidden = this.shown.length > 0;
    patchList(this.list, this.shown, {
      key: (r) => r.id,
      create: (r) => {
        const n = el(`<div class="palette-item" role="option"><span class="palette-check">${icon('check', 14)}</span><span class="palette-label"></span><span class="palette-group"></span><span class="palette-keys"></span></div>`);
        n.id = `palette-opt-${r.id}`;
        n.addEventListener('pointermove', () => {
          const i = this.shown.findIndex((x) => x.id === r.id);
          if (i >= 0 && i !== this.picked) {
            this.picked = i;
            this.highlight(false);
          }
        });
        n.addEventListener('click', () => this.runAt(this.shown.findIndex((x) => x.id === r.id)));
        return n;
      },
      update: (n, r) => {
        setText(n.children[1], r.label);
        setText(n.children[2], r.group);
        setText(n.children[3], r.keys);
        setClass(n, 'is-disabled', !r.enabled);
        setClass(n, 'is-checked', r.checked);
        setAttr(n, 'aria-disabled', r.enabled ? null : 'true');
        setAttr(n, 'aria-checked', r.checked ? 'true' : null);
      },
    });
    this.highlight(true);
  }

  private highlight(scroll: boolean): void {
    const kids = this.list.children;
    for (let i = 0; i < kids.length; i += 1) {
      setClass(kids[i], 'is-picked', i === this.picked);
      setAttr(kids[i], 'aria-selected', i === this.picked ? 'true' : 'false');
    }
    const cur = kids[this.picked] as HTMLElement | undefined;
    setAttr(this.input, 'aria-activedescendant', cur ? cur.id : null);
    if (scroll) cur?.scrollIntoView({ block: 'nearest' });
  }
}

let palette: Palette | null = null;

export function openPalette(commands: Commands): void {
  if (anyDialogOpen()) return;
  palette ??= new Palette(commands);
  palette.open();
}
