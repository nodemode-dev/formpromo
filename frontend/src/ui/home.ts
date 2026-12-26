import '../styles/home.css';
import type { PageId } from '../engine/prefs';
import type { Aspect, Job } from '../engine/types';
import { VERSION } from '../version';
import { anyDialogOpen } from './dialogs';
import { isMac, q, setAttr, setClass, setHidden, setStyleVar, setText, setTitle } from './dom';
import { HomeFiles, type HomeItem, type Tab, whenText } from './home-files';
import { icon } from './icons';
import { jobName } from './jobs-list';
import type { PanelCtx } from './panel';
import { toast } from './toast';
import { signedUrl } from '../engine/signed-url';

export interface HomeDeps {
  ctx: PanelCtx;
  go: (page: PageId) => void;
  newKit: () => void;
  importTemplate: () => void;
  help: () => void;
  settings: () => void;
}

type Page = 'start' | Tab;

const NAV_MIN = 180;
const NAV_MAX = 420;
const NAV_DEFAULT = 232;

const FORMATS = ['MP4', 'FC', 'FVXPROJ', 'FPTEMPLATE', 'GIF', 'SRT'];

const TILES: ReadonlyArray<{ aspect: Aspect; label: string; name: string; w: number; h: number }> = [
  { aspect: '16:9', label: '16:9', name: 'YouTube and sites', w: 1920, h: 1080 },
  { aspect: '9:16', label: '9:16', name: 'Reels and Stories', w: 1080, h: 1920 },
  { aspect: '1:1', label: '1:1', name: 'Feed square', w: 1080, h: 1080 },
  { aspect: '4:5', label: '4:5', name: 'Feed portrait', w: 1080, h: 1350 },
  { aspect: '3:4', label: '3:4', name: 'App Store portrait', w: 1200, h: 1600 },
  { aspect: '886:1920', label: '9:19', name: 'Tall phone', w: 886, h: 1920 },
];

const GO: ReadonlyArray<readonly [PageId, string, string]> = [
  ['kits', 'kits', 'Kits'],
  ['style', 'style', 'Style'],
  ['info', 'info', 'Info and claims'],
  ['templates', 'templates', 'Templates'],
  ['editor', 'editor', 'Template editor'],
  ['preview', 'preview', 'Preview'],
  ['outputs', 'outputs', 'Outputs'],
  ['agents', 'agents', 'Agents'],
];
const PAGE_LABEL = new Map<PageId, string>(GO.map(([p, , l]) => [p, l]));

const STATS: ReadonlyArray<readonly [string, string]> = [
  ['errors', 'Problems'],
  ['notes', 'Notes'],
  ['assets', 'Assets'],
  ['claims', 'Claims'],
];
const FACTS: ReadonlyArray<readonly [string, string]> = [
  ['cut', 'Cut'],
  ['aspect', 'Aspect'],
  ['music', 'Music'],
  ['outputs', 'Outputs'],
];

const OUTPUT_KINDS = new Set(['film', 'formcut', 'formvfx', 'encode']);
const baseName = (p: string): string => p.split(/[\\/]/).pop() || p;
const plural = (n: number, one: string): string => `${n} ${n === 1 ? one : `${one}s`}`;
const pageFor = (msg: string | undefined): PageId => (!msg ? 'kits' : /^(claim|feature|info)/.test(msg) ? 'info' : /^style/.test(msg) ? 'style' : 'kits');
const aspectLabel = (a: string): string => (a === '886:1920' ? '9:19' : a);

interface NextStep {
  text: string;
  title: string;
  label: string;
  run: () => void;
}

export class HomeScreen {
  readonly root: HTMLElement;
  private readonly lists = new Map<string, HomeFiles>();
  private page: Page = 'start';
  private forced = false;
  private lastWeight = 0;
  private hadKit = false;
  private readonly back: HTMLElement;
  private readonly kitCard: HTMLElement;
  private readonly tplCard: HTMLElement;
  private cardKit: string | null = null;
  private kitNext: NextStep | null = null;

  constructor(host: HTMLElement, private readonly d: HomeDeps) {
    const mod = isMac ? '⌘' : 'Ctrl';
    const alt = isMac ? '⌥' : 'Alt+';
    const navItem = (v: Page, ic: string, label: string): string => `<button class="cv-home-nav-item" type="button" data-v="${v}">${icon(ic, 16)}<span>${label}</span>${v === 'start' ? '' : '<span class="cv-home-count">0</span>'}</button>`;
    const cmdItem = (cmd: string, ic: string, label: string): string => `<button class="cv-home-nav-item" type="button" data-cmd="${cmd}">${icon(ic, 16)}<span>${label}</span></button>`;
    const goItem = ([page, ic, label]: readonly [PageId, string, string], i: number): string => `<button class="cv-home-nav-item" type="button" data-go="${page}" title="${label} (${alt}${i + 1})">${icon(ic, 16)}<span>${label}</span><kbd class="cv-home-nav-key">${alt}${i + 1}</kbd></button>`;
    const key = (k: string): string => `<kbd class="cv-key">${mod}</kbd><kbd class="cv-key">${k}</kbd>`;
    const formats = FORMATS.map((f) => `<span class="cv-home-format">${f}</span>`).join('');
    const tiles = TILES.map((t) => `<button class="cv-home-size" type="button" data-aspect="${t.aspect}"><span class="cv-home-size-box"><span style="aspect-ratio: ${t.w} / ${t.h}; ${t.w >= t.h ? 'width' : 'height'}: 100%"></span></span><span class="cv-home-size-text"><span class="cv-home-size-name">${t.label} · ${t.name}</span><span class="cv-home-size-meta">${t.w} × ${t.h} px</span></span></button>`).join('');
    const stats = STATS.map(([k, label]) => `<button class="cv-home-stat" type="button" data-stat="${k}"><b>0</b><span>${label}</span></button>`).join('');
    const facts = FACTS.map(([k, label]) => `<div class="cv-home-stat is-fact" data-fact="${k}"><b></b><span>${label}</span></div>`).join('');
    const nav = `${navItem('start', 'home', 'Start')}${navItem('kits', 'kits', 'Kits')}${navItem('templates', 'templates', 'Templates')}${navItem('outputs', 'outputs', 'Outputs')}`;
    this.root = document.createElement('section');
    this.root.className = 'cv-home';
    this.root.setAttribute('aria-label', 'Home');
    this.root.hidden = true;
    this.root.innerHTML = `<nav class="cv-home-nav" aria-label="Home">
      <div class="cv-home-brand"><img class="cv-home-brand-mark" src="/formpromo-logo.png" width="26" height="26" alt="" draggable="false">formpromo <span translate="no">by nodemode.ai</span></div>
      ${nav}
      <div class="cv-home-open" data-back-group hidden><div class="cv-home-nav-sep"></div><div class="cv-home-nav-title">Open kit</div><button class="cv-home-nav-item" type="button" data-back title="Back to the kit">${icon('kits', 16)}<span class="cv-home-open-name" data-no-i18n></span></button></div>
      <div class="cv-home-nav-sep"></div>
      <div class="cv-home-nav-title">Go to</div>
      ${GO.map(goItem).join('')}
      <div class="cv-home-nav-sep"></div>
      <div class="cv-home-nav-title">Create</div>
      ${cmdItem('new-kit', 'newFile', 'New kit')}${cmdItem('from-template', 'templates', 'New from a template')}${cmdItem('import-template', 'import', 'Import a template')}
      <div class="cv-home-nav-sep"></div>
      <div class="cv-home-nav-title">Agents</div>
      <button class="cv-home-nav-item" type="button" data-cmd="agent" title="Build with an agent">${icon('agents', 16)}<span>Claude Code, Codex, OpenCode, Grok Build, Cursor, Antigravity, Ollama</span></button>
      <div class="cv-home-nav-foot">${cmdItem('help', 'infoCircle', 'Help')}<button class="cv-home-nav-item" type="button" data-cmd="local" title="Your kits, templates and films stay on this computer">${icon('lock', 16)}<span>Local only</span></button><button class="cv-home-nav-item" type="button" data-cmd="settings" data-prefs-open aria-haspopup="dialog" aria-expanded="false">${icon('settings', 16)}<span>Preferences</span></button><div class="cv-home-version" translate="no">formpromo v${VERSION}</div></div>
    </nav>
    <div class="cv-home-resizer" role="separator" aria-orientation="vertical" aria-label="Resize the side panel" tabindex="0" aria-valuemin="${NAV_MIN}" aria-valuemax="${NAV_MAX}" aria-valuenow="${NAV_DEFAULT}" title="Drag to resize, double-click to reset"></div>
    <button class="cv-home-nav-hide" type="button" title="Hide the side panel" aria-label="Hide the side panel">${icon('chevronLeft', 14)}</button>
    <button class="cv-home-nav-show" type="button" title="Show the side panel" aria-label="Show the side panel">${icon('chevronRight', 14)}</button>
    <div class="cv-home-main">
      <div class="cv-home-narrow">${nav}</div>
      <div class="cv-home-page cv-home-start" data-page="start">
        <div class="cv-home-head"><div><h1 class="cv-home-title"></h1><p class="cv-home-sub">Open a kit, or pick a template and make a film.</p></div></div>
        <div class="cv-home-hero">
          <article class="cv-home-card cv-home-intro">
            <div class="cv-home-intro-top"><span class="cv-home-hero-icon">${icon('film', 22)}</span>
              <div class="cv-home-hero-text"><div class="cv-home-hero-title">Make a promo film</div>
                <div class="cv-home-hero-sub">Fill a kit with your images, video, music and sourced claims, pick a template, and render the film or hand it to FormCut, FormVFX or FormEncoder.</div></div></div>
            <div class="cv-home-formats">${formats}</div>
            <div class="cv-home-hero-actions">
              <button class="cv-home-action is-primary" type="button" data-cmd="new-kit">${icon('newFile', 16)}<span class="cv-home-label">New kit...</span>${key('N')}</button>
              <button class="cv-home-action" type="button" data-v="kits">${icon('folderOpen', 16)}<span class="cv-home-label">Open kit...</span>${key('O')}</button>
              <button class="cv-home-action is-ghost" type="button" data-cmd="agent" title="Build with an agent">${icon('agents', 16)}<span class="cv-home-label">Agent</span></button>
            </div>
          </article>
          <article class="cv-home-card" data-card="kit">
            <div class="cv-home-card-head"><span class="cv-home-eyebrow"></span><span class="cv-home-tone"></span></div>
            <div class="cv-home-card-title"><span class="cv-home-card-name"></span><span class="cv-home-card-meta"></span></div>
            <div class="cv-home-stats">${stats}</div>
            <div class="cv-home-next"></div>
            <div class="cv-home-card-foot"><button class="btn btn-ghost" type="button" data-v="kits">All kits</button><button class="btn btn-primary" type="button" data-cmd="kit-next"></button></div>
          </article>
          <article class="cv-home-card" data-card="template">
            <div class="cv-home-card-head"><span class="cv-home-eyebrow">Template and cut</span><span class="cv-home-tone"></span></div>
            <div class="cv-home-card-title"><span class="cv-home-card-name"></span><span class="cv-home-card-meta"></span></div>
            <div class="cv-home-stats">${facts}</div>
            <div class="cv-home-next"></div>
            <div class="cv-home-card-foot"><button class="btn" type="button" data-go="outputs">${icon('outputs', 14)}<span>Outputs</span></button><button class="btn btn-primary" type="button" data-tpl-main></button></div>
          </article>
        </div>
        <div class="cv-home-pair">
          <section class="cv-home-section cv-home-shelf cv-home-kits"><div class="cv-home-section-head"><h2 class="cv-home-section-title">Recent kits</h2><button class="btn btn-ghost" type="button" data-v="kits">See all</button></div><div class="cv-home-slot" data-slot="start-kits"></div></section>
          <section class="cv-home-section cv-home-fmt"><div class="cv-home-section-head"><h2 class="cv-home-section-title">Film formats</h2><button class="btn btn-ghost" type="button" data-cmd="from-template">More...</button></div><div class="cv-home-sizes">${tiles}</div></section>
        </div>
        <section class="cv-home-section cv-home-shelf"><div class="cv-home-section-head"><h2 class="cv-home-section-title">Templates</h2><button class="btn btn-ghost" type="button" data-v="templates">All templates</button></div><div class="cv-home-slot" data-slot="start-templates"></div></section>
      </div>
      <div class="cv-home-page" data-page="kits" hidden><div class="cv-home-head"><div><h1 class="cv-home-title">Kits</h1><p class="cv-home-sub">Every kit in the kits folder, the last opened first.</p></div><div class="cv-home-head-actions"><button class="btn btn-primary" type="button" data-cmd="new-kit">${icon('plus', 14)}<span>New kit</span></button></div></div><div class="cv-home-slot" data-slot="kits"></div></div>
      <div class="cv-home-page" data-page="templates" hidden><div class="cv-home-head"><div><h1 class="cv-home-title">Templates</h1><p class="cv-home-sub">Built in and your own films.</p></div><div class="cv-home-head-actions"><button class="btn" type="button" data-cmd="import-template">${icon('import', 14)}<span>Import a template...</span></button></div></div><div class="cv-home-slot" data-slot="templates"></div></div>
      <div class="cv-home-page" data-page="outputs" hidden><div class="cv-home-head"><div><h1 class="cv-home-title">Outputs</h1><p class="cv-home-sub">Films and projects made since the engine started, newest first.</p></div></div><div class="cv-home-slot" data-slot="outputs"></div></div>
    </div>`;
    this.back = q(this.root, '[data-back-group]');
    this.kitCard = q(this.root, '[data-card="kit"]');
    this.tplCard = q(this.root, '[data-card="template"]');
    const files = { list: (tab: Tab) => this.list(tab), open: (tab: Tab, item: HomeItem) => this.open(tab, item) };
    const count = (v: Tab) => (n: number): void => {
      for (const c of Array.from(this.root.querySelectorAll(`[data-v="${v}"] .cv-home-count`))) setText(c, String(n));
    };
    const mount = (slot: string, list: HomeFiles): void => {
      q(this.root, `[data-slot="${slot}"]`).appendChild(list.root);
      this.lists.set(slot, list);
    };
    const ready = (): boolean => d.ctx.store.state.boot !== null;
    mount('start-kits', new HomeFiles(files, { tab: 'kits', limit: 12, compact: true, ready, extra: `<button class="cv-hf-extra" type="button" data-cmd="new-kit"><span class="cv-hf-extra-icon">${icon('plus', 20)}</span><span class="cv-hf-name">New kit</span><span class="cv-hf-meta">Media, style and claims</span></button>` }));
    mount('start-templates', new HomeFiles(files, { tab: 'templates', limit: 12, compact: true, ready }));
    mount('kits', new HomeFiles(files, { tab: 'kits', ready, onCount: count('kits') }));
    mount('templates', new HomeFiles(files, { tab: 'templates', ready, onCount: count('templates') }));
    mount('outputs', new HomeFiles(files, { tab: 'outputs', ready, onCount: count('outputs') }));
    this.root.addEventListener('click', (e) => this.click(e));
    host.appendChild(this.root);
    this.sidePanel();
    const st = d.ctx.store;
    for (const ev of ['boot', 'kits', 'templates', 'kit', 'kitCheck', 'template', 'draft', 'selection', 'jobs'] as const) st.events.on(ev, () => this.changed());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isShown && this.weight() > 0 && !e.defaultPrevented && !anyDialogOpen()) {
        e.preventDefault();
        this.dismiss();
      }
    });
    this.paint();
    this.sync();
  }

  get isShown(): boolean {
    return !this.root.hidden;
  }

  show(page?: Page): void {
    if (page && page !== this.page) {
      this.page = page;
      this.paint();
    }
    this.forced = true;
    this.sync();
  }

  dismiss(): void {
    this.forced = false;
    setHidden(this.root, true);
  }

  private sidePanel(): void {
    const root = this.root;
    const bar = q(root, '.cv-home-resizer');
    const save = (): void => {
      try {
        localStorage.setItem('formpromo.homeNav', root.style.getPropertyValue('--cv-home-nav-w'));
        localStorage.setItem('formpromo.homeNavHidden', root.classList.contains('is-nav-hidden') ? '1' : '0');
      } catch {
        return;
      }
    };
    const hide = (on: boolean): void => {
      setClass(root, 'is-nav-hidden', on);
      save();
      q(root, on ? '.cv-home-nav-show' : '.cv-home-nav-hide').focus();
    };
    const paint = (px: number): void => {
      const w = Math.round(Math.max(NAV_MIN, Math.min(NAV_MAX, px)));
      setStyleVar(root, '--cv-home-nav-w', `${w}px`);
      setAttr(bar, 'aria-valuenow', String(w));
    };
    try {
      const w = parseFloat(localStorage.getItem('formpromo.homeNav') ?? '');
      if (Number.isFinite(w)) paint(w);
      if (localStorage.getItem('formpromo.homeNavHidden') === '1') root.classList.add('is-nav-hidden');
    } catch {
      void 0;
    }
    q(root, '.cv-home-nav-hide').addEventListener('click', () => hide(true));
    q(root, '.cv-home-nav-show').addEventListener('click', () => hide(false));
    bar.addEventListener('dblclick', () => {
      paint(NAV_DEFAULT);
      save();
    });
    bar.addEventListener('keydown', (e) => {
      const now = Number(bar.getAttribute('aria-valuenow'));
      const step = e.shiftKey ? 32 : 8;
      const to: Record<string, number> = { ArrowRight: now + step, ArrowLeft: now - step, Home: NAV_MIN, End: NAV_MAX, Enter: NAV_DEFAULT };
      if (!(e.key in to)) return;
      e.preventDefault();
      e.stopPropagation();
      paint(to[e.key]);
      save();
    });
    bar.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      const x0 = e.clientX;
      const start = q(root, '.cv-home-nav').getBoundingClientRect().width || 232;
      bar.classList.add('is-dragging');
      const mv = (ev: PointerEvent): void => {
        const raw = start + ev.clientX - x0;
        const collapse = raw < 120;
        setClass(root, 'is-nav-hidden', collapse);
        if (!collapse) paint(raw);
      };
      const up = (): void => {
        bar.classList.remove('is-dragging');
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        save();
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  }

  private click(e: MouseEvent): void {
    const t = e.target as HTMLElement;
    if (t.closest('[data-back]')) {
      this.dismiss();
      return;
    }
    const v = (t.closest('[data-v]') as HTMLElement | null)?.dataset.v as Page | undefined;
    if (v) {
      this.show(v);
      return;
    }
    const go = (t.closest('[data-go]') as HTMLElement | null)?.dataset.go as PageId | undefined;
    if (go) {
      const store = this.d.ctx.store;
      if (t.closest('[data-card="kit"]') && this.cardKit && this.cardKit !== store.state.kitId) void store.selectKit(this.cardKit);
      this.leave(go);
      return;
    }
    const aspect = (t.closest('[data-aspect]') as HTMLElement | null)?.dataset.aspect;
    if (aspect) {
      this.leave('templates');
      document.dispatchEvent(new CustomEvent('formpromo:template-aspect', { detail: aspect }));
      return;
    }
    const cmd = (t.closest('[data-cmd]') as HTMLElement | null)?.dataset.cmd;
    if (!cmd) return;
    if (cmd === 'new-kit') this.d.newKit();
    else if (cmd === 'kit-next') this.kitNext?.run();
    else if (cmd === 'from-template') {
      this.leave('templates');
      document.dispatchEvent(new CustomEvent('formpromo:template-aspect', { detail: '' }));
    } else if (cmd === 'import-template') this.d.importTemplate();
    else if (cmd === 'agent') this.leave('agents');
    else if (cmd === 'local') toast('Your kits, templates and films stay in your formpromo workspace on this computer.');
    else if (cmd === 'settings') this.d.settings();
    else if (cmd === 'help') this.d.help();
  }

  private leave(page: PageId): void {
    this.dismiss();
    this.d.go(page);
  }

  private open(tab: Tab, item: HomeItem): void {
    const store = this.d.ctx.store;
    if (tab === 'kits') {
      this.leave('kits');
      void store.selectKit(item.key);
    } else if (tab === 'templates') {
      this.leave(store.state.kitId ? 'preview' : 'templates');
      void store.selectTemplate(item.key);
    } else this.leave('outputs');
  }

  private list(tab: Tab): HomeItem[] {
    const st = this.d.ctx.store.state;
    if (tab === 'kits') {
      const recent = this.d.ctx.prefs.value.recentKits;
      return st.kits.map((k) => {
        const r = recent.indexOf(k.id);
        return {
          key: k.id,
          name: k.name || k.id,
          kind: k.product || 'Kit',
          meta: `${k.assets} ${k.assets === 1 ? 'asset' : 'assets'}, ${k.claims} ${k.claims === 1 ? 'claim' : 'claims'}`,
          when: k.updated ?? 0,
          rank: r >= 0 ? 1e13 - r : (k.updated ?? 0),
          glyph: 'kits',
          thumb: k.cover ? signedUrl(`/api/kits/${encodeURIComponent(k.id)}/thumb/${encodeURIComponent(k.cover)}`) : undefined,
          current: k.id === st.kitId,
        };
      });
    }
    if (tab === 'templates') {
      return st.templates.map((t, i) => ({
        key: t.id,
        name: t.name || t.id,
        kind: t.origin === 'builtin' ? 'Built in' : 'Yours',
        meta: [t.cuts.join(', '), t.aspects.map((a) => (a === '886:1920' ? '9:19' : a)).join(' ')].filter(Boolean).join(' · '),
        when: 0,
        rank: (t.id === st.templateId ? 1e6 : 0) + (t.origin === 'user' ? 1e5 : 0) - i,
        glyph: 'templates',
        thumb: t.poster ? signedUrl(`/api/templates/${encodeURIComponent(t.id)}/poster?v=${encodeURIComponent(t.version)}`) : undefined,
        current: t.id === st.templateId,
      }));
    }
    return Object.values(st.jobs)
      .filter((j: Job) => j.state === 'done' && OUTPUT_KINDS.has(j.kind))
      .map((j) => {
        const file = typeof j.result?.file === 'string' ? j.result.file : '';
        const params = j.params as { template?: string; kit?: string; cut?: string };
        return {
          key: j.id,
          name: file ? baseName(file) : jobName(j),
          kind: jobName(j),
          meta: [params.template, params.cut, params.kit].filter(Boolean).join(' · '),
          when: j.ended ?? 0,
          rank: j.ended ?? 0,
          glyph: j.kind === 'film' ? 'film' : j.kind === 'encode' ? 'formencoder' : j.kind === 'formvfx' ? 'formvfx' : 'formcut',
        };
      });
  }

  private weight(): number {
    return this.d.ctx.store.state.kitId ? 1 : 0;
  }

  private changed(): void {
    this.sync();
    if (this.isShown) this.fill();
  }

  private paint(): void {
    for (const n of Array.from(this.root.querySelectorAll<HTMLElement>('.cv-home-page'))) setHidden(n, n.dataset.page !== this.page);
    for (const n of Array.from(this.root.querySelectorAll<HTMLElement>('.cv-home-nav-item[data-v]'))) setClass(n, 'is-active', n.dataset.v === this.page);
    const h = new Date().getHours();
    setText(q(this.root, '[data-page="start"] .cv-home-title'), h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
  }

  private fill(): void {
    for (const l of this.lists.values()) l.refresh();
    this.fillKit();
    this.fillTemplate();
  }

  private fillKit(): void {
    const st = this.d.ctx.store.state;
    const c = this.kitCard;
    const row = st.kits.find((k) => k.id === st.kitId) ?? [...this.list('kits')].sort((a, b) => b.rank - a.rank).map((i) => st.kits.find((k) => k.id === i.key))[0];
    const open = !!row && row.id === st.kitId;
    const check = open ? st.kitCheck : null;
    this.cardKit = row?.id ?? null;
    const errors = check?.errors ?? [];
    const notes = check?.notes ?? [];
    const assets = open && st.kit ? st.kit.assets.length : (row?.assets ?? 0);
    const claims = open && st.kit ? (st.kit.info?.claims?.length ?? 0) : (row?.claims ?? 0);
    const leaveTo = (page: PageId) => (): void => {
      if (row && !open) void this.d.ctx.store.selectKit(row.id);
      this.leave(page);
    };
    let next: NextStep;
    if (!row) next = { text: 'A kit holds your media, style and claims.', title: '', label: 'New kit...', run: () => this.d.newKit() };
    else if (!open) next = { text: 'Open it to see what it needs next.', title: '', label: 'Open kit', run: leaveTo('kits') };
    else if (!check) next = { text: 'Checking the kit...', title: '', label: 'Open in Kits', run: leaveTo('kits') };
    else if (errors.length) next = { text: `Fix ${plural(errors.length, 'problem')} first: ${errors[0]}`, title: errors.join('\n'), label: `Fix in ${PAGE_LABEL.get(pageFor(errors[0]))}`, run: leaveTo(pageFor(errors[0])) };
    else if (!assets) next = { text: 'Add images, video and music to the kit.', title: '', label: 'Add media', run: leaveTo('kits') };
    else if (!claims) next = { text: 'Add the claims the film will make, with sources.', title: '', label: 'Add claims', run: leaveTo('info') };
    else if (notes.length) next = { text: `${plural(notes.length, 'note')} to review before publishing: ${notes[0]}`, title: notes.join('\n'), label: `Review in ${PAGE_LABEL.get(pageFor(notes[0]))}`, run: leaveTo(pageFor(notes[0])) };
    else if (!st.templateId) next = { text: 'The kit checks clean. Pick a template for it next.', title: '', label: 'Open in Kits', run: leaveTo('kits') };
    else next = { text: 'The kit is ready to preview.', title: '', label: 'Preview', run: leaveTo('preview') };
    this.kitNext = next;
    setStyleVar(q(this.root, '.cv-home-pair'), '--kits', String(Math.min(st.kits.length + 1, 4)));
    setText(q(c, '.cv-home-eyebrow'), !row ? 'No kit yet' : open ? 'Open kit' : 'Last kit');
    const tone = q(c, '.cv-home-tone');
    const [toneText, toneKind] = !row ? ['', null] : !open ? ['Not open', null] : !check ? ['Checking', null] : errors.length ? [plural(errors.length, 'problem'), 'error'] : notes.length ? [plural(notes.length, 'note'), 'warn'] : ['Ready', 'ok'];
    setText(tone, toneText);
    setAttr(tone, 'data-tone', toneKind);
    setText(q(c, '.cv-home-card-name'), row ? row.name || row.id : 'Start with a kit');
    setText(q(c, '.cv-home-card-meta'), row ? [row.product, whenText(row.updated ?? 0)].filter(Boolean).join(' · ') : 'Images, video, music, a style and sourced claims');
    const known = !!check;
    const stat = (k: string, value: string, go: PageId | null, tone: string | null, title: string): void => {
      const b = q<HTMLButtonElement>(c, `[data-stat="${k}"]`);
      setText(q(b, 'b'), value);
      setAttr(b, 'data-go', go);
      setAttr(b, 'data-tone', tone);
      setTitle(b, title);
      if (b.disabled !== !go) b.disabled = !go;
    };
    stat('errors', known ? String(errors.length) : '-', row ? pageFor(errors[0]) : null, errors.length ? 'error' : null, errors.length ? errors.join('\n') : known ? 'No problems' : 'Open the kit to check it');
    stat('notes', known ? String(notes.length) : '-', row ? pageFor(notes[0]) : null, notes.length ? 'warn' : null, notes.length ? notes.join('\n') : known ? 'No notes' : 'Open the kit to check it');
    stat('assets', String(assets), row ? 'kits' : null, row && !assets ? 'warn' : null, 'Images, video, audio and logos in the kit');
    stat('claims', String(claims), row ? 'info' : null, row && !claims ? 'warn' : null, 'Sourced claims in Info and claims');
    const nextText = q(c, '.cv-home-next');
    setText(nextText, next.text);
    setTitle(nextText, next.title || next.text);
    setText(q(c, '[data-cmd="kit-next"]'), next.label);
  }

  private fillTemplate(): void {
    const st = this.d.ctx.store.state;
    const c = this.tplCard;
    const t = st.templateDraft ?? st.template;
    const row = st.templates.find((r) => r.id === st.templateId);
    const outs = this.list('outputs').sort((a, b) => b.rank - a.rank);
    const tone = q(c, '.cv-home-tone');
    setText(tone, !t ? '' : st.dirty ? 'Unsaved' : t.origin === 'builtin' ? 'Built in' : 'Yours');
    setAttr(tone, 'data-tone', t && st.dirty ? 'warn' : null);
    setText(q(c, '.cv-home-card-name'), t?.name || row?.name || 'No template chosen');
    setText(q(c, '.cv-home-card-meta'), t ? [t.version ? `v${t.version.replace(/^v/, '')}` : '', plural(t.cuts.length, 'cut'), t.aspects.map(aspectLabel).join(' ')].filter(Boolean).join(' · ') : 'Pick one of the built in films or one of yours');
    const cut = t?.cuts.find((x) => x.id === st.selection.cut);
    const track = st.kit?.music.find((m) => m.id === st.selection.track);
    const fact = (k: string, value: string): void => setText(q(c, `[data-fact="${k}"] b`), value);
    fact('cut', cut ? (cut.seconds ? `${cut.id} · ${cut.seconds}s` : cut.id) : '-');
    fact('aspect', st.selection.aspect ? aspectLabel(st.selection.aspect) : '-');
    fact('music', !t ? '-' : track ? track.title || track.id : 'Silent');
    fact('outputs', String(outs.length));
    const nextText = q(c, '.cv-home-next');
    setText(nextText, !t ? 'Templates set the scenes, cuts and sizes.' : st.dirty ? 'The template has edits not yet saved.' : outs[0] ? `Last output: ${outs[0].name} · ${whenText(outs[0].when)}` : 'No outputs yet. Preview, then render.');
    const main = q(c, '[data-tpl-main]');
    setAttr(main, 'data-go', t ? 'editor' : 'templates');
    setText(main, t ? 'Open in Editor' : 'Pick a template');
  }

  sync(): void {
    const n = this.weight();
    if (n > this.lastWeight) this.forced = false;
    this.lastWeight = n;
    if (n > 0) this.hadKit = true;
    const on = this.forced || (n === 0 && !this.hadKit && this.d.ctx.prefs.value.autoShowHome);
    if (on && this.root.hidden) {
      this.paint();
      this.fill();
    }
    setHidden(this.root, !on);
    setHidden(this.back, n === 0);
    const st = this.d.ctx.store.state;
    const kit = st.kits.find((k) => k.id === st.kitId);
    setText(q(this.back, '.cv-home-open-name'), kit ? kit.name || kit.id : (st.kitId ?? ''));
  }
}
