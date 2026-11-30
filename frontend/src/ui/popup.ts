import { el, patchList, q, setClass, setDisabled, setText } from './dom';
import { icon } from './icons';

export interface PopupItem {
  label: string;
  key?: string;
  hint?: string;
  enabled?: boolean;
  checked?: boolean;
  run?: () => void;
}

export type PopupEntry = PopupItem | '-';

const MENU_SHARE = 0.75, MENU_PAD = 4;
const menuCap = (top: number): number => Math.max(0, Math.min(Math.floor(window.innerHeight * MENU_SHARE), Math.floor(window.innerHeight - top - MENU_PAD)));
const barFloor = (): number => {
  const r = document.querySelector('.cv-menubar')?.getBoundingClientRect();
  return r && r.height > 0 ? r.bottom + MENU_PAD : MENU_PAD;
};

export class Popup {
  private readonly panel: HTMLElement;
  private readonly list: HTMLElement;
  private rows: HTMLButtonElement[] = [];
  private focusIndex = -1;
  private anchor: HTMLElement | null = null;
  private pressedAnchor: HTMLElement | null = null;
  onClose: (() => void) | null = null;

  constructor() {
    this.panel = el('<div class="menu" role="menu" tabindex="-1" hidden><div class="menu-list" role="none"></div><div class="menu-more" aria-hidden="true"><svg viewBox="0 0 12 8"><path d="M1.5 1.5 6 6l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>');
    this.list = q(this.panel, '.menu-list');
    this.list.addEventListener('scroll', () => this.showMore(), { passive: true });
    document.getElementById('overlay-root')?.appendChild(this.panel);
    this.panel.addEventListener('contextmenu', (e) => e.preventDefault());
    this.panel.addEventListener('keydown', (e) => this.key(e));
    document.addEventListener(
      'pointerdown',
      (e) => {
        this.pressedAnchor = null;
        if (this.panel.hidden) return;
        const t = e.target as Node;
        if (this.anchor?.contains(t)) {
          this.pressedAnchor = this.anchor;
          return;
        }
        if (this.panel.contains(t)) return;
        this.close();
      },
      true,
    );
    document.addEventListener(
      'click',
      (e) => {
        const pressed = this.pressedAnchor;
        this.pressedAnchor = null;
        if (!pressed || !pressed.contains(e.target as Node)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.close();
      },
      true,
    );
    window.addEventListener('blur', () => this.close());
    window.addEventListener('resize', () => this.close());
    document.addEventListener('formpromo:dialog-open', () => this.close());
  }

  get isOpen(): boolean {
    return !this.panel.hidden;
  }

  private fill(items: PopupEntry[]): void {
    const entries = items.map((item, i) => ({ item, id: item === '-' ? `sep-${i}` : `${i}:${item.label}` }));
    patchList(this.list, entries, {
      key: (e) => e.id,
      create: (e) => {
        if (e.item === '-') return el('<div class="menu-sep" role="separator"></div>');
        return el<HTMLButtonElement>(`<button class="menu-item" role="menuitem" type="button"><span class="mi-check">${icon('check', 14)}</span><span class="mi-label"></span><span class="mi-keys"></span></button>`);
      },
      update: (node, e) => {
        if (e.item === '-') return;
        const it = e.item;
        setText(q(node, '.mi-label'), it.label);
        setText(q(node, '.mi-keys'), it.key ?? it.hint ?? '');
        setDisabled(node as HTMLButtonElement, it.enabled === false);
        setClass(node, 'is-checked', !!it.checked);
        (node as HTMLButtonElement).onclick = () => {
          this.close();
          it.run?.();
        };
      },
    });
    this.rows = Array.from(this.panel.querySelectorAll<HTMLButtonElement>('.menu-item'));
  }

  openAt(x: number, y: number, items: PopupEntry[], anchor: HTMLElement | null = null): void {
    this.anchor = anchor;
    this.fill(items);
    this.panel.style.visibility = 'hidden';
    this.panel.hidden = false;
    const floor = barFloor();
    this.panel.style.maxHeight = `${menuCap(floor)}px`;
    this.list.scrollTop = 0;
    const w = this.panel.offsetWidth;
    const h = this.panel.offsetHeight;
    const left = Math.max(4, Math.min(x + w <= window.innerWidth - 4 ? x : x - w, window.innerWidth - w - 4));
    const top = Math.max(floor, Math.min(y + h <= window.innerHeight - 4 ? y : y - h, window.innerHeight - h - 4));
    this.panel.style.left = `${Math.round(left)}px`;
    this.panel.style.top = `${Math.round(top)}px`;
    this.showMore(true);
    this.panel.style.visibility = '';
    this.focusIndex = -1;
    this.panel.focus({ preventScroll: true });
  }

  openUnder(x: number, y: number, items: PopupEntry[], anchor: HTMLElement | null = null): void {
    this.anchor = anchor;
    this.fill(items);
    this.panel.style.visibility = 'hidden';
    this.panel.hidden = false;
    this.panel.style.maxHeight = `${menuCap(y)}px`;
    this.list.scrollTop = 0;
    const w = this.panel.offsetWidth;
    const left = Math.max(MENU_PAD, Math.min(x, window.innerWidth - w - MENU_PAD));
    this.panel.style.left = `${Math.round(left)}px`;
    this.panel.style.top = `${Math.round(y)}px`;
    this.showMore(true);
    this.panel.style.visibility = '';
    this.focusIndex = -1;
    this.panel.focus({ preventScroll: true });
  }

  below(anchor: HTMLElement, items: PopupEntry[], minWidth?: number, under = false): void {
    const r = anchor.getBoundingClientRect();
    this.panel.style.minWidth = `${Math.round(minWidth ?? r.width)}px`;
    if (under) this.openUnder(r.left, r.bottom + 4, items, anchor);
    else this.openAt(r.left, r.bottom + 4, items, anchor);
  }

  private key(e: KeyboardEvent): void {
    const enabled = this.rows.filter((r) => !r.disabled);
    if (!enabled.length && e.key !== 'Escape') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const at = enabled.indexOf(document.activeElement as HTMLButtonElement);
      const from = at >= 0 ? at : this.focusIndex;
      const down = e.key === 'ArrowDown';
      this.focusIndex = from < 0 ? (down ? 0 : enabled.length - 1) : (from + (down ? 1 : -1) + enabled.length) % enabled.length;
      enabled[this.focusIndex].focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      this.focusIndex = e.key === 'Home' ? 0 : enabled.length - 1;
      enabled[this.focusIndex].focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    }
  }

  private showMore(instant = false): void {
    const l = this.list;
    const more = !this.panel.hidden && l.scrollHeight - l.clientHeight - l.scrollTop > 1;
    if (instant) setClass(this.panel, 'no-fade', true);
    setClass(this.panel, 'has-more', more);
    if (instant) {
      void getComputedStyle(this.panel.lastElementChild ?? this.panel).opacity;
      setClass(this.panel, 'no-fade', false);
    }
  }

  close(): void {
    if (this.panel.hidden) return;
    this.panel.hidden = true;
    this.anchor = null;
    this.onClose?.();
  }
}
