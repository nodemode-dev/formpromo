// App orchestrator. Owns the layout, wires components to the engine, and runs
// the debounced compute→render pipeline. Header is a single condensed row;
// search + category + style facets live inside the gallery. Multi-select bar
// docks at the bottom when icons are selected.
import type { Engine } from '../engine/index.ts';
import type { Icon, CategoryCount } from '../engine/types.ts';
import { el, clear, debounce } from '../lib/dom.ts';
import { Header } from './components/header.ts';
import { Sidebar } from './components/sidebar.ts';
import { SearchBar } from './components/search.ts';
import { Grid, setGroupColorLookup, loadingState, emptyState } from './components/grid.ts';
import { Drawer } from './components/drawer.ts';
import { SelectionBar } from './components/selection-bar.ts';

type BgKey = 'app' | 'dark' | 'mid' | 'light' | 'white' | 'check';

export class App {
  private header!: Header;
  private sidebar!: Sidebar;
  private search!: SearchBar;
  private grid!: Grid;
  private drawer!: Drawer;
  private selectionBar!: SelectionBar;
  private main!: HTMLElement;
  private mainInner!: HTMLElement;
  private catBar!: HTMLElement;
  private styleBar!: HTMLElement;
  private resultMeta!: HTMLElement;
  private gridHost!: HTMLElement;
  private galleryTop!: HTMLElement;
  private recompute: () => void;
  private lastShown = 0;

  constructor(private engine: Engine, private root: HTMLElement) {
    this.recompute = debounce(() => void this.compute(), 90);
  }

  mount(): void {
    setGroupColorLookup((iconId) => this.engine.groupsContaining(iconId).map((g) => g.color));

    this.header = new Header(this.engine, {
      onView: () => this.applyViewControls(),
      onBgChange: (bg) => this.applyBg(bg),
    });

    this.sidebar = new Sidebar(this.engine, () => {
      this.header.setStats(this.engine.manifest?.total ?? 0, this.lastShown);
      this.engine.clearSelection();
      this.recompute();
    });

    this.drawer = new Drawer(this.engine, () => {
      this.sidebar.renderGroups();
      this.header.setStats(this.engine.manifest?.total ?? 0, this.lastShown);
      void this.compute();
    });

    this.grid = new Grid(this.engine, (ic) => this.openIcon(ic));

    this.search = new SearchBar((q) => {
      this.engine.patchView({ query: q });
      this.recompute();
    }, this.engine.view.query);

    this.selectionBar = new SelectionBar(this.engine, () => {
      this.sidebar.renderGroups();
      this.header.setStats(this.engine.manifest?.total ?? 0, this.lastShown);
      void this.compute();
    });

    // gallery top row: result meta on the left, search on the right
    this.resultMeta = el('div', { class: 'result-meta' });
    this.galleryTop = el('div', { class: 'gallery-top' }, [this.resultMeta, this.search.el]);

    this.catBar = el('div', { class: 'facet-bar cat-bar' });
    this.styleBar = el('div', { class: 'facet-bar style-bar' });
    this.gridHost = el('div', {}, [this.grid.el]);

    this.mainInner = el('div', { class: 'main-inner' }, [
      this.galleryTop, this.catBar, this.styleBar, this.gridHost,
    ]);
    this.main = el('main', { class: 'main' }, [this.mainInner]);

    const shell = el('div', { class: 'app-shell' }, [this.sidebar.el, this.main]);
    this.root.append(this.header.el, shell, this.selectionBar.el);

    this.grid.setSize(this.engine.view.size);
    this.grid.setColor(this.engine.view.color);
    this.grid.setStrokeOnly(this.engine.view.strokeOnly);
    this.applyBg((this.engine.view.bg as BgKey) || 'app');

    this.sidebar.renderSets();
    this.sidebar.renderGroups();
    this.header.setStats(this.engine.manifest?.total ?? 0, 0);

    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') { e.preventDefault(); this.search.focus(); }
      if (e.key === 'Escape' && this.engine.selectionCount() > 0) this.engine.clearSelection();
    });

    void this.compute();
  }

  private applyViewControls(): void {
    this.grid.setSize(this.engine.view.size);
    this.grid.setColor(this.engine.view.color);
    this.grid.setStrokeOnly(this.engine.view.strokeOnly);
    this.drawer.refreshColor(this.engine.view.color);
  }

  private applyBg(bg: BgKey): void {
    this.main.dataset.bg = bg === 'app' ? '' : bg;
  }

  private renderCatBar(cats: CategoryCount[]): void {
    clear(this.catBar);
    if (cats.length <= 1) return;
    const cur = this.engine.view.catFilter;
    const label = el('span', { class: 'facet-label' }, ['Category']);
    this.catBar.append(label);
    const all = el('button', { class: `facet-chip${cur === 'all' ? ' on' : ''}` }, ['all']);
    all.addEventListener('click', () => this.setCat('all'));
    this.catBar.append(all);
    for (const [name, count] of cats) {
      const chip = el('button', { class: `facet-chip${cur === name ? ' on' : ''}`, dataset: { cat: name } }, [
        name, el('span', { class: 'facet-count' }, [String(count)]),
      ]);
      chip.addEventListener('click', () => this.setCat(name));
      this.catBar.append(chip);
    }
  }

  private setCat(cat: string): void {
    this.engine.patchView({ catFilter: cat });
    this.catBar.querySelectorAll('.facet-chip').forEach((c) => {
      const isAll = cat === 'all' && c.textContent === 'all';
      c.classList.toggle('on', (c as HTMLElement).dataset.cat === cat || isAll);
    });
    this.recompute();
  }

  private renderStyleBar(styles: string[]): void {
    clear(this.styleBar);
    if (styles.length <= 1) return;
    const cur = this.engine.view.styleFilter;
    this.styleBar.append(el('span', { class: 'facet-label' }, ['Style']));
    const all = el('button', { class: `facet-chip${cur === 'all' ? ' on' : ''}` }, ['all']);
    all.addEventListener('click', () => this.setStyle('all'));
    this.styleBar.append(all);
    for (const st of styles) {
      const chip = el('button', { class: `facet-chip${cur === st ? ' on' : ''}`, dataset: { style: st } }, [st]);
      chip.addEventListener('click', () => this.setStyle(st));
      this.styleBar.append(chip);
    }
  }

  private setStyle(style: string): void {
    this.engine.patchView({ styleFilter: style });
    this.styleBar.querySelectorAll('.facet-chip').forEach((c) => {
      const isAll = style === 'all' && c.textContent === 'all';
      c.classList.toggle('on', (c as HTMLElement).dataset.style === style || isAll);
    });
    this.recompute();
  }

  private async compute(): Promise<void> {
    const v = this.engine.view;
    const needLoad = v.activeGroup
      ? false
      : v.activeSet === 'all'
        ? (this.engine.manifest?.sets ?? []).some((s) => !this.engine.isLoaded(s.prefix))
        : !this.engine.isLoaded(v.activeSet);

    if (needLoad) this.showLoading();

    const { icons, total } = await this.engine.computeResults();
    this.lastShown = total;

    this.renderCatBar(this.engine.availableCategories());
    this.renderStyleBar(this.engine.availableStyles());
    this.renderMeta(total);

    if (total === 0) {
      clear(this.gridHost);
      this.gridHost.append(emptyState(v.query));
    } else {
      if (!this.gridHost.contains(this.grid.el)) {
        clear(this.gridHost);
        this.gridHost.append(this.grid.el);
      }
      this.grid.setItems(icons);
      this.main.scrollTop = 0;
    }

    this.header.setStats(this.engine.manifest?.total ?? 0, total);
  }

  private showLoading(): void {
    clear(this.gridHost);
    const label = this.engine.view.activeSet === 'all'
      ? 'Loading all icon sets'
      : `Loading ${this.engine.setMeta(this.engine.view.activeSet)?.name ?? 'icons'}`;
    this.gridHost.append(loadingState(label));
  }

  private renderMeta(total: number): void {
    const v = this.engine.view;
    let scope = 'All sets';
    if (v.activeGroup) {
      const g = this.engine.groups.find((x) => x.id === v.activeGroup);
      scope = g ? `Group: ${g.name}` : 'Group';
    } else if (v.activeSet !== 'all') {
      scope = this.engine.setMeta(v.activeSet)?.name ?? v.activeSet;
    }
    const catNote = v.catFilter !== 'all' ? ` · ${v.catFilter}` : '';
    const styleNote = v.styleFilter !== 'all' ? ` · ${v.styleFilter}` : '';
    const queryNote = v.query ? ` · "${v.query}"` : '';
    this.resultMeta.replaceChildren(
      el('b', {}, [String(total)]),
      ` ${total === 1 ? 'icon' : 'icons'} · ${scope}${catNote}${styleNote}${queryNote}`,
    );
  }

  private openIcon(ic: Icon): void {
    this.drawer.open(ic, this.engine.view.color);
  }
}
