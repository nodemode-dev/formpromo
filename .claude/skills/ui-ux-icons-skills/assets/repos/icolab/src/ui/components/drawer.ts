// Icon detail drawer. Slides in from the right; shows a large preview on a
// checkerboard, the copy formats, and per-group membership toggles.
import type { Engine } from '../../engine/index.ts';
import type { Icon } from '../../engine/types.ts';
import { el, clear, copyText } from '../../lib/dom.ts';
import { uiIcon } from '../icons/index.ts';
import { svgMarkup, svgFile, jsxSnippet, dataUri } from '../../lib/render.ts';
import { toast } from './toast.ts';

export class Drawer {
  private scrim: HTMLElement;
  private panel: HTMLElement;
  private body: HTMLElement;
  private headT: HTMLElement;
  private headSub: HTMLElement;
  private current: Icon | null = null;

  constructor(private engine: Engine, private onGroupsChanged: () => void) {
    this.scrim = el('div', { class: 'drawer-scrim' });
    this.headT = el('div', { class: 't' });
    this.headSub = el('div', { class: 'sub' });
    this.body = el('div', { class: 'drawer-body' });
    const closeBtn = el('button', { class: 'icon-btn', title: 'Close', ariaLabel: 'Close details' });
    closeBtn.innerHTML = uiIcon('close', 15);
    closeBtn.addEventListener('click', () => this.close());
    this.panel = el('aside', { class: 'drawer' }, [
      el('div', { class: 'drawer-head' }, [
        el('div', {}, [this.headT, this.headSub]),
        closeBtn,
      ]),
      this.body,
    ]);
    document.body.append(this.scrim, this.panel);
    this.scrim.addEventListener('click', () => this.close());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.panel.classList.contains('open')) this.close();
    });
  }

  open(icon: Icon, color: string): void {
    this.current = icon;
    this.headT.textContent = icon.name;
    const meta = this.engine.setMeta(icon.prefix);
    this.headSub.textContent = `${meta?.name ?? icon.prefix} · ${icon.style} · ${meta?.license ?? ''}`;
    this.render(color);
    this.scrim.classList.add('open');
    this.panel.classList.add('open');
  }

  close(): void {
    this.scrim.classList.remove('open');
    this.panel.classList.remove('open');
  }

  /** Re-render if the color changed while open. */
  refreshColor(color: string): void {
    if (this.current && this.panel.classList.contains('open')) this.render(color);
  }

  private render(color: string): void {
    const ic = this.current;
    if (!ic) return;
    clear(this.body);

    const iconColor = color || 'var(--text)';

    // preview
    const glyph = el('div', { class: 'glyph' });
    glyph.style.width = '96px';
    glyph.style.height = '96px';
    glyph.innerHTML = svgMarkup(ic, 96, false);
    const preview = el('div', { class: 'preview-box' }, [glyph]);
    preview.style.setProperty('--icon-color', iconColor);

    // copy row (quick actions)
    const nameBtn = this.chip('copy', 'Name', () => this.copy(ic.name, 'Copied name'));
    const svgBtn = this.chip('copy', 'SVG', () => this.copy(svgFile(ic), 'Copied SVG'));
    const jsxBtn = this.chip('copy', 'JSX', () => this.copy(jsxSnippet(ic), 'Copied JSX'));
    const uriBtn = this.chip('copy', 'Data URI', () => this.copy(dataUri(ic), 'Copied data URI'));
    const idBtn = this.chip('copy', 'ID', () => this.copy(ic.id, 'Copied id'));
    const dlBtn = this.chip('download', 'Download', () => this.downloadSvg(ic));

    const actions = el('div', { class: 'drawer-section' }, [
      el('h4', {}, ['Copy & export']),
      el('div', { class: 'copy-row' }, [nameBtn, svgBtn, jsxBtn, uriBtn, idBtn, dlBtn]),
    ]);

    // raw svg
    const codeBox = el('div', { class: 'code' }, [svgFile(ic).trim()]);
    const codeSection = el('div', { class: 'drawer-section' }, [
      el('h4', {}, ['SVG source']),
      codeBox,
    ]);

    // groups
    const groupSection = this.renderGroups(ic);

    this.body.append(preview, actions, codeSection, groupSection);
  }

  private renderGroups(ic: Icon): HTMLElement {
    const list = el('div', { class: 'grp-toggle-list' });
    const rebuild = () => {
      clear(list);
      for (const g of this.engine.groups) {
        const on = this.engine.isInGroup(g.id, ic.id);
        const row = el('div', { class: `grp-toggle${on ? ' on' : ''}` });
        row.style.setProperty('--gc', g.color);
        const box = el('span', { class: 'box' });
        box.innerHTML = uiIcon('check', 13);
        row.append(
          box,
          el('span', { class: 'nm' }, [g.name]),
          el('span', { class: 'tick' }),
        );
        row.addEventListener('click', () => {
          const added = this.engine.toggleInGroup(g.id, ic.id);
          toast(added ? `Added to ${g.name}` : `Removed from ${g.name}`);
          rebuild();
          this.onGroupsChanged();
        });
        list.append(row);
      }
      if (!this.engine.groups.length) {
        list.append(el('div', { class: 'side-empty' }, ['No groups yet — create one below to start organizing.']));
      }
    };
    rebuild();

    // inline new-group
    const input = el('input', { type: 'text', placeholder: 'New group name' });
    const addBtn = el('button', {});
    addBtn.innerHTML = `${uiIcon('plus', 14)}Add`;
    const doAdd = () => {
      const name = input.value.trim();
      if (!name) return;
      const g = this.engine.createGroup(name, pickColor(this.engine.groups.length));
      this.engine.toggleInGroup(g.id, ic.id);
      input.value = '';
      toast(`Created ${g.name}`);
      rebuild();
      this.onGroupsChanged();
    };
    addBtn.addEventListener('click', doAdd);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doAdd(); });

    return el('div', { class: 'drawer-section' }, [
      el('h4', {}, ['Add to group']),
      list,
      el('div', { class: 'grp-new' }, [input, addBtn]),
    ]);
  }

  private chip(icon: 'copy' | 'download', label: string, fn: () => void): HTMLElement {
    const b = el('button', { class: 'chip-btn' });
    b.innerHTML = `${uiIcon(icon, 14)}${label}`;
    b.addEventListener('click', fn);
    return b;
  }

  private async copy(text: string, msg: string): Promise<void> {
    const ok = await copyText(text);
    toast(ok ? msg : 'Copy failed');
  }

  private downloadSvg(ic: Icon): void {
    const blob = new Blob([svgFile(ic)], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: `${ic.prefix}-${ic.name}.svg` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Downloaded SVG');
  }
}

const GROUP_COLORS = ['#f97316', '#22d3ee', '#a78bfa', '#34d399', '#fb7185', '#fbbf24', '#38bdf8', '#f472b6'];
export function pickColor(n: number): string {
  return GROUP_COLORS[n % GROUP_COLORS.length];
}
