// Sidebar: navigation between "All", each icon set (with an expandable category
// list under the active set), and user groups; plus group management
// (create, rename, recolor, delete) and group import/export.
import type { Engine } from '../../engine/index.ts';
import { el, clear, downloadText } from '../../lib/dom.ts';
import { uiIcon } from '../icons/index.ts';
import { toast } from './toast.ts';
import { promptText, confirmDialog, textareaDialog } from './modal.ts';
import { pickColor } from './drawer.ts';

export class Sidebar {
  el: HTMLElement;
  private setsWrap: HTMLElement;
  private groupsWrap: HTMLElement;
  private onNav: () => void;

  constructor(private engine: Engine, onNav: () => void) {
    this.onNav = onNav;
    this.setsWrap = el('div', {});
    this.groupsWrap = el('div', {});

    const addGroupBtn = el('button', { title: 'New group', ariaLabel: 'New group' });
    addGroupBtn.innerHTML = uiIcon('folderPlus', 14);
    addGroupBtn.addEventListener('click', () => this.newGroup());

    const io = el('div', { class: 'side-io' }, [
      this.ioBtn('download', 'Export', () => this.exportGroups()),
      this.ioBtn('upload', 'Import', () => this.importGroups()),
    ]);

    this.el = el('nav', { class: 'sidebar' }, [
      el('div', { class: 'side-h' }, ['Library']),
      this.setsWrap,
      el('div', { class: 'side-h' }, [el('span', {}, ['Groups']), addGroupBtn]),
      this.groupsWrap,
      io,
    ]);
  }

  private ioBtn(icon: 'download' | 'upload', label: string, fn: () => void): HTMLElement {
    const b = el('button', {});
    b.innerHTML = `${uiIcon(icon, 13)}${label}`;
    b.addEventListener('click', fn);
    return b;
  }

  renderSets(): void {
    clear(this.setsWrap);
    const m = this.engine.manifest;
    if (!m) return;
    const v = this.engine.view;

    const allActive = v.activeSet === 'all' && !v.activeGroup;
    this.setsWrap.append(this.navItem({
      key: 'all', name: 'All icons', count: m.total, color: 'var(--accent)',
      active: allActive, onClick: () => this.selectSet('all'),
    }));

    for (const s of m.sets) {
      const active = v.activeSet === s.prefix && !v.activeGroup;
      this.setsWrap.append(this.navItem({
        key: s.prefix, name: s.name, count: s.count, color: s.accent,
        active, onClick: () => this.selectSet(s.prefix),
      }));
    }
  }

  renderGroups(): void {
    clear(this.groupsWrap);
    const groups = this.engine.groups;
    if (!groups.length) {
      this.groupsWrap.append(el('div', { class: 'side-empty' }, ['Create a group to collect icons across any set.']));
      return;
    }
    for (const g of groups) {
      const active = this.engine.view.activeGroup === g.id;
      const item = el('button', { class: `nav-item group-item${active ? ' on' : ''}` });
      item.style.setProperty('--nav-accent', g.color);
      const dot = el('span', { class: 'nav-dot' });
      const name = el('span', { class: 'nav-name' }, [g.name]);
      const count = el('span', { class: 'nav-count' }, [String(g.iconIds.length)]);

      const actions = el('span', { class: 'nav-actions' });
      const renameBtn = el('button', { title: 'Rename', ariaLabel: 'Rename group' });
      renameBtn.innerHTML = uiIcon('edit', 13);
      renameBtn.addEventListener('click', (e) => { e.stopPropagation(); this.renameGroup(g.id, g.name); });
      const colorInput = el('input', { type: 'color', value: normalizeHex(g.color), title: 'Group color', class: 'nav-color' });
      colorInput.style.cssText = 'width:20px;height:20px;padding:0;border:none;background:none;cursor:pointer';
      colorInput.addEventListener('click', (e) => e.stopPropagation());
      colorInput.addEventListener('input', () => { this.engine.recolorGroup(g.id, colorInput.value); this.renderGroups(); this.onNav(); });
      const delBtn = el('button', { title: 'Delete', ariaLabel: 'Delete group' });
      delBtn.innerHTML = uiIcon('trash', 13);
      delBtn.addEventListener('click', (e) => { e.stopPropagation(); this.deleteGroup(g.id, g.name); });
      actions.append(renameBtn, colorInput, delBtn);

      item.append(dot, name, count, actions);
      item.addEventListener('click', () => this.selectGroup(g.id));
      this.groupsWrap.append(item);
    }
  }

  private navItem(o: {
    key: string; name: string; count: number; color: string; active: boolean; onClick: () => void;
  }): HTMLElement {
    const item = el('button', { class: `nav-item${o.active ? ' on' : ''}` });
    item.style.setProperty('--nav-accent', o.color);
    const dot = el('span', { class: 'nav-dot' });
    dot.style.background = o.color;
    item.append(dot, el('span', { class: 'nav-name' }, [o.name]), el('span', { class: 'nav-count' }, [fmt(o.count)]));
    item.addEventListener('click', o.onClick);
    return item;
  }

  private selectSet(prefix: string): void {
    this.engine.patchView({ activeSet: prefix, activeGroup: null, styleFilter: 'all', catFilter: 'all' });
    this.renderSets();
    this.renderGroups();
    this.onNav();
  }

  private selectGroup(id: string): void {
    this.engine.patchView({ activeGroup: id, styleFilter: 'all', catFilter: 'all' });
    this.renderSets();
    this.renderGroups();
    this.onNav();
  }

  private async newGroup(): Promise<void> {
    const name = await promptText({ title: 'New group', placeholder: 'e.g. Toolbar, Media controls', confirmLabel: 'Create' });
    if (name == null) return;
    const g = this.engine.createGroup(name || 'Untitled group', pickColor(this.engine.groups.length));
    toast(`Created ${g.name}`);
    this.renderGroups();
    this.onNav();
  }

  private async renameGroup(id: string, current: string): Promise<void> {
    const name = await promptText({ title: 'Rename group', value: current, confirmLabel: 'Rename' });
    if (name == null) return;
    this.engine.renameGroup(id, name);
    this.renderGroups();
    this.onNav();
  }

  private async deleteGroup(id: string, name: string): Promise<void> {
    const ok = await confirmDialog({ title: `Delete "${name}"?`, message: 'The icons stay in the library; only this group is removed.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    this.engine.deleteGroup(id);
    toast('Group deleted');
    this.renderSets();
    this.renderGroups();
    this.onNav();
  }

  private exportGroups(): void {
    if (!this.engine.groups.length) { toast('No groups to export'); return; }
    downloadText('icolab-groups.json', this.engine.exportGroups(), 'application/json');
    toast('Exported groups');
  }

  private async importGroups(): Promise<void> {
    const json = await textareaDialog({
      title: 'Import groups',
      message: 'Paste a previously exported icolab-groups.json. Groups merge with your existing ones.',
      confirmLabel: 'Import',
    });
    if (json == null) return;
    try {
      const n = this.engine.importGroups(json, 'merge');
      toast(`Imported ${n} group${n === 1 ? '' : 's'}`);
      this.renderSets();
      this.renderGroups();
      this.onNav();
    } catch {
      toast('Invalid groups file');
    }
  }
}

function fmt(n: number): string { return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n); }
function normalizeHex(c: string): string { return /^#[0-9a-fA-F]{6}$/.test(c) ? c : '#f97316'; }
