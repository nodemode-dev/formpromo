// Multi-select action bar. Slides up when one or more grid icons are selected.
// Lets the user add all selected icons to a group at once (existing or new),
// or clear the selection.
import type { Engine } from '../../engine/index.ts';
import { el, clear } from '../../lib/dom.ts';
import { uiIcon } from '../icons/index.ts';
import { toast } from './toast.ts';
import { promptText } from './modal.ts';
import { pickColor } from './drawer.ts';

export class SelectionBar {
  el: HTMLElement;
  private countEl: HTMLElement;
  private menu: HTMLElement;
  private open = false;

  constructor(private engine: Engine, private onChange: () => void) {
    this.countEl = el('span', { class: 'sel-count' });

    const addBtn = el('button', { class: 'sel-add' });
    addBtn.innerHTML = `${uiIcon('folderPlus', 15)}Add to group`;
    addBtn.addEventListener('click', (e) => { e.stopPropagation(); this.toggleMenu(); });

    const clearBtn = el('button', { class: 'sel-clear', title: 'Clear selection' });
    clearBtn.innerHTML = `${uiIcon('close', 14)}Clear`;
    clearBtn.addEventListener('click', () => { this.engine.clearSelection(); });

    this.menu = el('div', { class: 'sel-menu' });

    this.el = el('div', { class: 'selection-bar', dataset: { open: 'false' } }, [
      el('div', { class: 'sel-left' }, [
        el('span', { class: 'sel-check' }, [(() => { const s = el('span', { class: 'ui-ic' }); s.innerHTML = uiIcon('check', 14); return s; })()]),
        this.countEl,
      ]),
      el('div', { class: 'sel-right' }, [
        el('div', { class: 'sel-add-wrap' }, [addBtn, this.menu]),
        clearBtn,
      ]),
    ]);

    // dismiss menu on outside click
    document.addEventListener('click', () => { if (this.open) this.closeMenu(); });

    this.engine.on('selection-change', () => this.render());
    this.render();
  }

  private render(): void {
    const n = this.engine.selectionCount();
    this.countEl.textContent = `${n} selected`;
    this.el.dataset.visible = n > 0 ? 'true' : 'false';
    if (n === 0) this.closeMenu();
  }

  private toggleMenu(): void {
    if (this.open) { this.closeMenu(); return; }
    this.buildMenu();
    this.open = true;
    this.el.dataset.open = 'true';
  }

  private closeMenu(): void {
    this.open = false;
    this.el.dataset.open = 'false';
  }

  private buildMenu(): void {
    clear(this.menu);
    // existing groups
    for (const g of this.engine.groups) {
      const row = el('button', { class: 'sel-menu-item' });
      const dot = el('span', { class: 'sel-dot' });
      dot.style.background = g.color;
      row.append(dot, el('span', { class: 'sel-menu-name' }, [g.name]), el('span', { class: 'sel-menu-count' }, [String(g.iconIds.length)]));
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        const added = this.engine.addSelectionToGroup(g.id);
        toast(added ? `Added ${added} to ${g.name}` : `Already in ${g.name}`);
        this.closeMenu();
        this.onChange();
      });
      this.menu.append(row);
    }
    // new group
    const newRow = el('button', { class: 'sel-menu-item new' });
    newRow.innerHTML = `${uiIcon('plus', 14)}New group from selection`;
    newRow.addEventListener('click', async (e) => {
      e.stopPropagation();
      this.closeMenu();
      const name = await promptText({ title: 'New group from selection', placeholder: 'Group name', confirmLabel: 'Create' });
      if (name == null) return;
      const g = this.engine.createGroup(name || 'Untitled group', pickColor(this.engine.groups.length));
      const added = this.engine.addSelectionToGroup(g.id);
      toast(`Created ${g.name} with ${added} icon${added === 1 ? '' : 's'}`);
      this.onChange();
    });
    this.menu.append(newRow);
  }
}
