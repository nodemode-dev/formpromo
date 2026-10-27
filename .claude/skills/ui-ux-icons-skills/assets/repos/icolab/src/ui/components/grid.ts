// The icon grid. Renders large result sets incrementally: an initial batch is
// painted, then more batches append as a sentinel scrolls into view. Cells have
// a fixed footprint (CSS grid + fixed cell size), so appending never shifts rows
// already on screen — no flicker, no reflow jumps. content-visibility skips
// offscreen cell layout.
//
// Multi-select: each cell has a checkbox (top-left) that toggles selection.
// Ctrl/Cmd+click or Shift+click anywhere on a cell also toggles selection;
// a plain click opens the detail drawer. Selected cells show a ring + checked box.

import type { Engine } from '../../engine/index.ts';
import type { Icon } from '../../engine/types.ts';
import { el, clear } from '../../lib/dom.ts';
import { uiIcon } from '../icons/index.ts';
import { svgMarkup } from '../../lib/render.ts';

const BATCH = 240;

export class Grid {
  el: HTMLElement;
  private gridEl: HTMLElement;
  private sentinel: HTMLElement;
  private observer: IntersectionObserver;
  private items: Icon[] = [];
  private rendered = 0;
  private color = '';
  private strokeOnly = false;
  private onOpen: (ic: Icon) => void;

  constructor(private engine: Engine, onOpen: (ic: Icon) => void) {
    this.onOpen = onOpen;
    this.gridEl = el('div', { class: 'grid size-md' });
    this.sentinel = el('div', { class: 'grid-sentinel', ariaHidden: 'true' });
    this.el = el('div', {}, [this.gridEl, this.sentinel]);

    this.observer = new IntersectionObserver(
      (entries) => { for (const e of entries) if (e.isIntersecting) this.renderMore(); },
      { root: this.el.closest('.main'), rootMargin: '600px 0px' },
    );
    this.observer.observe(this.sentinel);

    // delegated click — one listener for the whole grid
    this.gridEl.addEventListener('click', (e) => {
      const cell = (e.target as HTMLElement).closest<HTMLElement>('.cell');
      if (!cell) return;
      const idx = Number(cell.dataset.idx);
      const ic = this.items[idx];
      if (!ic) return;

      const onCheck = (e.target as HTMLElement).closest('.cell-check');
      if (onCheck || e.ctrlKey || e.metaKey || e.shiftKey) {
        // selection toggle
        e.preventDefault();
        this.engine.toggleSelect(ic.id);
        return;
      }
      this.onOpen(ic);
    });

    // reflect selection changes onto painted cells without a full re-render
    this.engine.on('selection-change', (sel) => this.syncSelection(sel));
  }

  setSize(size: 'sm' | 'md' | 'lg' | 'xl'): void { this.gridEl.className = `grid size-${size}`; }

  setColor(color: string): void {
    this.color = color;
    this.gridEl.style.setProperty('--icon-color', color || 'var(--text)');
  }

  setStrokeOnly(v: boolean): void {
    if (this.strokeOnly === v) return;
    this.strokeOnly = v;
    this.setItems(this.items);
  }

  setItems(items: Icon[]): void {
    this.items = items;
    this.rendered = 0;
    clear(this.gridEl);
    this.gridEl.style.setProperty('--icon-color', this.color || 'var(--text)');
    this.renderMore();
    this.observer.unobserve(this.sentinel);
    this.observer.observe(this.sentinel);
  }

  private renderMore(): void {
    if (this.rendered >= this.items.length) return;
    const end = Math.min(this.rendered + BATCH, this.items.length);
    const frag = document.createDocumentFragment();
    for (let i = this.rendered; i < end; i++) frag.append(this.cell(this.items[i], i));
    this.gridEl.append(frag);
    this.rendered = end;
  }

  private cell(ic: Icon, idx: number): HTMLElement {
    const selected = this.engine.isSelected(ic.id);
    const cell = el('div', {
      class: `cell${selected ? ' selected' : ''}`,
      dataset: { idx: String(idx), id: ic.id },
      title: `${ic.prefix}:${ic.name}`,
      role: 'button', tabIndex: 0,
    });

    // selection checkbox
    const check = el('span', { class: 'cell-check', ariaLabel: 'Select icon' });
    check.innerHTML = uiIcon('check', 12);

    const glyph = el('span', { class: 'glyph' });
    glyph.innerHTML = svgMarkup(ic, 100, this.strokeOnly);
    const cap = el('span', { class: 'cap' }, [ic.name]);
    cell.append(check, glyph, cap);

    const groups = groupsOf(ic.id);
    if (groups.length) {
      const badge = el('span', { class: 'grp-badge' });
      badge.style.background = groups[0];
      cell.append(badge);
    }
    return cell;
  }

  private syncSelection(sel: Set<string>): void {
    for (const cell of this.gridEl.querySelectorAll<HTMLElement>('.cell')) {
      const id = cell.dataset.id!;
      cell.classList.toggle('selected', sel.has(id));
    }
  }

  dispose(): void { this.observer.disconnect(); }
}

let groupColorLookup: (iconId: string) => string[] = () => [];
export function setGroupColorLookup(fn: (iconId: string) => string[]): void { groupColorLookup = fn; }
function groupsOf(id: string): string[] { return groupColorLookup(id); }

export function loadingState(label = 'Loading icons'): HTMLElement {
  return el('div', { class: 'state' }, [el('div', { class: 'spin' }), el('p', {}, [label])]);
}

export function emptyState(query: string): HTMLElement {
  const wrap = el('div', { class: 'state' });
  const ico = el('div', { class: 'ui-ic' });
  ico.innerHTML = uiIcon('search', 30);
  wrap.append(
    ico,
    el('h3', {}, [query ? 'No icons match' : 'No icons here']),
    el('p', {}, [
      query
        ? `Nothing found for "${query}". Try a different term, switch sets, or clear the filters.`
        : 'This group is empty. Open any icon and add it to a group, or select several and add them at once.',
    ]),
  );
  return wrap;
}
