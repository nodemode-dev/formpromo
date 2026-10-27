// Header toolbar: a single condensed row — brand + live stats on the left, the
// view controls (size, preview background, icon color, stroke, theme) on the
// right. Search lives inside the gallery (top-right), not here.
import type { Engine } from '../../engine/index.ts';
import { setTheme, getTheme, setAccent } from '../../engine/index.ts';
import type { SizePreset } from '../../engine/types.ts';
import { el } from '../../lib/dom.ts';
import { uiIcon } from '../icons/index.ts';

type BgKey = 'app' | 'dark' | 'mid' | 'light' | 'white' | 'check';
const BG_KEYS: BgKey[] = ['app', 'dark', 'mid', 'light', 'white', 'check'];
const BG_SWATCH: Record<BgKey, string> = {
  app: 'var(--surface)', dark: '#141414', mid: '#555', light: '#d8d8d8', white: '#fff', check: 'var(--surface)',
};

/** Default icon color; also seeds the toolbar gradient tint. */
const DEFAULT_ICON_COLOR = '#F3710D';

/**
 * Drive the toolbar's gradient tint from the selected icon color. The gradient
 * itself lives in CSS and reads `--gradient-accent`; here we just keep that
 * variable in sync with whatever color the user picks. An empty value falls
 * back to the theme accent so the gradient never disappears.
 */
function syncGradientAccent(color: string): void {
  const c = /^#[0-9a-fA-F]{6}$/.test(color) ? color : 'var(--accent)';
  document.documentElement.style.setProperty('--gradient-accent', c);
}

export class Header {
  el: HTMLElement;
  private statEl: HTMLElement;
  private onView: () => void;
  private onBgChange: (bg: BgKey) => void;

  constructor(
    private engine: Engine,
    handlers: { onView: () => void; onBgChange: (bg: BgKey) => void },
  ) {
    this.onView = handlers.onView;
    this.onBgChange = handlers.onBgChange;

    const brandIco = el('span', { class: 'ui-ic brand-mark' });
    brandIco.innerHTML = uiIcon('logo', 22);
    const brand = el('div', { class: 'brand' }, [
      brandIco,
      el('h1', { innerHTML: 'Ico<b>Lab</b>' }),
    ]);
    this.statEl = el('div', { class: 'stat' });

    const controls = el('div', { class: 'ctrl-row' }, [
      this.sizeSegment(),
      this.bgSegment(),
      this.colorControl(),
      this.strokeToggle(),
      this.themeToggle(),
    ]);

    this.el = el('header', { class: 'hdr' }, [
      el('div', { class: 'hdr-row' }, [
        brand,
        this.statEl,
        el('div', { class: 'hdr-spacer' }),
        controls,
      ]),
    ]);
  }

  setStats(total: number, shown: number): void {
    const m = this.engine.manifest;
    const sets = m?.sets.length ?? 0;
    this.statEl.replaceChildren();
    const parts: [string, string][] = [
      [fmt(total), 'icons'],
      [fmt(shown), 'shown'],
      [String(sets), 'sets'],
      [String(this.engine.groups.length), 'groups'],
    ];
    for (const [v, label] of parts) {
      this.statEl.append(el('span', {}, [el('b', { class: 'hl' }, [v]), ` ${label}`]));
    }
  }

  private sizeSegment(): HTMLElement {
    const seg = el('div', { class: 'seg' });
    seg.append(el('span', { class: 'label' }, ['Size']));
    const sizes: [SizePreset, string][] = [['sm', 'S'], ['md', 'M'], ['lg', 'L'], ['xl', 'XL']];
    for (const [key, label] of sizes) {
      const b = el('button', { class: this.engine.view.size === key ? 'on' : '' }, [label]);
      b.addEventListener('click', () => {
        this.engine.setSize(key);
        seg.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        this.onView();
      });
      seg.append(b);
    }
    return seg;
  }

  private bgSegment(): HTMLElement {
    const seg = el('div', { class: 'seg seg-bg' });
    seg.append(el('span', { class: 'label' }, ['BG']));
    const initial = (this.engine.view.bg as BgKey) || 'app';
    for (const key of BG_KEYS) {
      const b = el('button', { class: `bg-btn${key === initial ? ' on' : ''}`, title: key });
      const sw = el('span', { class: 'swatch' });
      sw.style.background = BG_SWATCH[key];
      if (key === 'check') {
        sw.style.backgroundImage = 'var(--checker)';
        sw.style.backgroundSize = '8px 8px';
        sw.style.backgroundColor = 'var(--surface-2)';
      }
      b.append(sw);
      b.addEventListener('click', () => {
        seg.querySelectorAll('button').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        this.engine.patchView({ bg: key });
        this.onBgChange(key);
      });
      seg.append(b);
    }
    return seg;
  }

  private colorControl(): HTMLElement {
    const wrap = el('label', { class: 'color-ctl ctrl-label', title: 'Icon color' });
    const dot = el('span', { class: 'ui-ic' });
    dot.style.width = '13px'; dot.style.height = '13px';
    dot.innerHTML = uiIcon('dot', 13);
    const input = el('input', { class: 'color-input', type: 'color', value: this.engine.view.color || DEFAULT_ICON_COLOR }) as HTMLInputElement;
    input.addEventListener('input', () => {
      this.engine.setColor(input.value);
      syncGradientAccent(input.value);
      this.onView();
    });
    const resetBtn = el('button', { class: 'auto-btn', title: 'Reset to default color', innerHTML: 'AUTO' });
    resetBtn.addEventListener('click', () => {
      this.engine.setColor(DEFAULT_ICON_COLOR);
      input.value = DEFAULT_ICON_COLOR;
      syncGradientAccent(DEFAULT_ICON_COLOR);
      this.onView();
    });
    // initialize the gradient accent from the current color on first render
    syncGradientAccent(this.engine.view.color || DEFAULT_ICON_COLOR);
    wrap.append(dot, input, resetBtn);
    return wrap;
  }

  private strokeToggle(): HTMLElement {
    const b = el('button', { class: `icon-btn${this.engine.view.strokeOnly ? ' active' : ''}`, title: 'Outline / filled', ariaLabel: 'Toggle outline rendering' });
    const paint = () => { b.innerHTML = uiIcon(this.engine.view.strokeOnly ? 'stroke' : 'fill', 15); };
    paint();
    b.addEventListener('click', () => {
      this.engine.patchView({ strokeOnly: !this.engine.view.strokeOnly });
      b.classList.toggle('active', this.engine.view.strokeOnly);
      paint();
      this.onView();
    });
    return b;
  }

  private themeToggle(): HTMLElement {
    const b = el('button', { class: 'icon-btn', title: 'Toggle theme (right-click sets accent)', ariaLabel: 'Toggle light/dark theme' });
    const paint = () => { b.innerHTML = uiIcon(getTheme() === 'dark' ? 'sun' : 'moon', 15); };
    paint();
    b.addEventListener('click', () => {
      setTheme(getTheme() === 'dark' ? 'light' : 'dark');
      paint();
      // switching theme resets the preview background to the app surface
      this.setBg('app');
    });
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const picker = el('input', { type: 'color', value: readAccent() }) as HTMLInputElement;
      picker.style.position = 'fixed'; picker.style.opacity = '0';
      document.body.append(picker);
      picker.addEventListener('input', () => setAccent(picker.value));
      picker.addEventListener('change', () => picker.remove());
      picker.click();
    });
    return b;
  }

  /** Set the preview background, update the BG segment's active button, and notify. */
  private setBg(bg: BgKey): void {
    this.engine.patchView({ bg });
    const seg = this.el.querySelector('.seg-bg');
    if (seg) {
      seg.querySelectorAll('button').forEach((x) => {
        x.classList.toggle('on', (x as HTMLElement).title === bg);
      });
    }
    this.onBgChange(bg);
  }
}

function readAccent(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v : '#f97316';
}
function fmt(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n);
}
