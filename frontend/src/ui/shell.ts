import type { DockAppTab } from '../dock/adapter';
import { Dock } from '../dock/dock';
import { formpromoDock, reserveDock, type OwnKind } from '../dock-adapter';
import { dockTourDue } from '../dock-tour';
import { LOCAL_HEADERS } from '../engine/client';
import { PAGES, type PageId } from '../engine/prefs';
import { watchProviders } from '../engine/providers';
import type { State } from '../engine/store';
import type { Aspect } from '../engine/types';
import { importFlow } from '../panels/templates';
import { VERSION } from '../version';
import { onAndroid, sayNoSession } from './android';
import { mountAssistant, type WindowCommand } from './assistant';
import { anyDialogOpen } from './dialogs';
import { isMac, q, qa, setAttr, setClass, setHidden, setText, setTitle, syncOptions, el } from './dom';
import { collectDropped, filePicker } from './dropzone';
import { Commands, PALETTE_ID } from './commands';
import { HomeScreen } from './home';
import { t } from './i18n';
import { icon } from './icons';
import { MenuBar, type MenuDef } from './menu';
import { NativeMenus, wantsNativeMenus } from './native-menu';
import type { PanelDescriptor, PanelCtx, PanelHandle, PanelId } from './panel';
import { Preferences, type Section } from './preferences';
import { listSelects } from './select-list';
import { StatusBar } from './status';
import { inTauri } from './tauri';
import { DEFAULT_THEME, THEMES, readChoice, setTheme } from './themes';
import { TERMUX_TAB, mountTermux } from './termux';
import { bindTitlebar, ownsWindow, windowAction } from './titlebar';
import { scaleChord, zoomIn, zoomOut, zoomReset } from './ui-scale';

const APP = 'formpromo';
const ASSISTANT_TAB = 'assistant';
const INSTALLS: Array<[string, string]> = [['claude', 'Claude Code'], ['codex', 'Codex'], ['opencode', 'OpenCode'], ['grok', 'Grok Build'], ['cursor', 'Cursor'], ['antigravity', 'Antigravity'], ['ollama', 'Ollama']];

const modules = import.meta.glob<{ default: PanelDescriptor }>('../panels/*.ts', { eager: true });

interface Mounted {
  desc: PanelDescriptor;
  host: HTMLElement;
  handle: PanelHandle;
}

export class Shell {
  private readonly root = document.documentElement;
  private readonly mounted = new Map<PanelId, Mounted>();
  private readonly railButtons = new Map<string, HTMLButtonElement>();
  private readonly kitLabel: HTMLElement;
  private readonly tplName: HTMLElement;
  private readonly cutSelect: HTMLSelectElement;
  private readonly trackSelect: HTMLSelectElement;
  private readonly aspectButtons: HTMLButtonElement[];
  private readonly checkPill: HTMLElement;
  private readonly docTitle: HTMLElement;
  private readonly ttTerminal: HTMLButtonElement;
  private readonly status: StatusBar;
  private home: HomeScreen | null = null;
  private prefsDialog: Preferences | null = null;
  private readonly commands = new Commands();
  private lastField: HTMLElement | null = null;
  private templatePicker: { open(): void } | null = null;
  private refreshMenus: () => void = () => undefined;
  private windowTitle = '';
  private page: PageId;
  private dock: Dock<OwnKind> | null = null;
  private terminalOn: boolean | null = null;
  private assistantOn = false;

  private get dockOpen(): boolean {
    return this.dock?.isOpen() === true;
  }

  constructor(private readonly ctx: PanelCtx) {
    this.kitLabel = q(document, '#kit-switch .ks-label');
    this.tplName = q(document, '#tpl-chip .tpl-name');
    this.cutSelect = q(document, '#tpl-chip .tpl-cut');
    this.trackSelect = q(document, '#tpl-chip .tpl-track');
    this.aspectButtons = qa<HTMLButtonElement>(document, '#tpl-chip .tpl-aspect button');
    this.checkPill = q(document, '#check-badge');
    this.docTitle = q(document, '.cv-tb-doc');
    this.ttTerminal = q<HTMLButtonElement>(document, '.cv-tt-btn[data-tt="terminal"]');
    this.status = new StatusBar(q(document, '.cv-status'), ctx.store, ctx.client, () => this.activate('outputs', false));
    this.page = ctx.prefs.value.startOnTemplates ? 'templates' : ctx.prefs.value.page;
  }

  init(): void {
    bindTitlebar();
    this.bindRail();
    this.bindTitle();
    this.bindTopbar();
    this.bindKeys();
    this.mountPanels();
    this.mountHome();
    this.bindWindowDrop();
    if (!onAndroid()) listSelects();
    const s = this.ctx.store;
    const render = (): void => this.render(s.state);
    for (const ev of ['boot', 'conn', 'kits', 'templates', 'kit', 'kitCheck', 'template', 'selection', 'jobs', 'outputs', 'agents', 'asks', 'draft'] as const) s.events.on(ev, render);
    this.render(s.state);
    this.activate(this.page, true, false);
  }

  go(page: PageId | PanelId): void {
    if (page === 'terminal') {
      this.setDock(!this.dockOpen);
      return;
    }
    this.home?.dismiss();
    this.activate(page, false);
  }

  showHome(page?: 'start' | 'kits' | 'templates' | 'outputs'): void {
    this.home?.show(page);
  }

  openPreferences(section?: Section): void {
    if (!this.prefsDialog) {
      this.prefsDialog = new Preferences(this.ctx);
      this.prefsDialog.showDockTour = () => this.showDockTour();
    }
    this.prefsDialog.open(section);
  }

  private showDockTour(): boolean {
    if (!this.dock || !this.dockOpen || this.home?.isShown) return false;
    this.prefsDialog?.close();
    if (dockTourDue()) void this.dock.guide();
    return true;
  }

  private ownTabs(): DockAppTab[] {
    const termux: DockAppTab[] = onAndroid() ? [{ id: TERMUX_TAB, label: t('Termux'), icon: icon('terminal', 14), mount: (node: HTMLElement) => mountTermux(node, () => this.openPreferences('Providers')) }] : [];
    if (!this.assistantOn) return termux;
    return [...termux, { id: ASSISTANT_TAB, label: t('Assistant'), icon: icon('agents', 14), mount: (node: HTMLElement) => mountAssistant(node, () => this.windowCommands(), () => this.openPreferences('Providers')) }];
  }

  private windowCommands(): WindowCommand[] {
    return this.commands.list()
      .filter((c) => c.id !== 'assistant' && c.id !== PALETTE_ID && this.commands.enabled(c.id))
      .map((c) => ({ id: c.id, title: t(c.label), run: () => this.commands.run(c.id) }));
  }

  private showAssistant(): void {
    if (!this.assistantOn) {
      this.openPreferences('Providers');
      return;
    }
    this.showOwnTab(t('Assistant'));
  }

  private showOwnTab(title: string): void {
    this.setDock(true);
    const tab = Array.from(document.querySelectorAll<HTMLElement>('.ft-dock-tab.is-app')).find((x) => x.textContent?.trim() === title);
    tab?.click();
  }

  private mountHome(): void {
    const picker = filePicker((files) => void this.importTemplates(files), { multiple: false, accept: '.fptemplate' });
    document.body.appendChild(picker.input);
    this.templatePicker = picker;
    this.home = new HomeScreen(q(document, '#app'), {
      ctx: this.ctx,
      go: (page) => this.activate(page, false),
      newKit: () => this.newKit(),
      importTemplate: () => picker.open(),
      help: () => void this.help(),
      settings: () => this.openPreferences(),
    });
    q(document, '#rail .rail-logo').addEventListener('click', () => this.home?.show('start'));
  }

  private newKit(): void {
    this.home?.dismiss();
    this.activate('kits', false);
    document.dispatchEvent(new CustomEvent('formpromo:new-kit'));
  }

  private async importTemplates(files: File[]): Promise<void> {
    const file = files.find((f) => f.name.toLowerCase().endsWith('.fptemplate'));
    if (!file) return;
    const id = await importFlow(this.ctx, file);
    if (!id) return;
    this.home?.dismiss();
    this.activate('templates', false);
    void this.ctx.store.selectTemplate(id);
  }

  async openTemplateFile(path: string): Promise<void> {
    const name = path.split(/[\\/]/).pop() || path;
    try {
      const res = await fetch(`/api/open-file?path=${encodeURIComponent(path)}`, { headers: LOCAL_HEADERS, credentials: 'same-origin' });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { detail?: string } | null)?.detail ?? `request failed (${res.status})`);
      await this.importTemplates([new File([await res.blob()], name)]);
    } catch (e) {
      this.ctx.toast(`Could not open ${name}: ${e instanceof Error ? e.message : String(e)}`, 'error');
    }
  }

  private async help(): Promise<void> {
    const body = el(`<div class="st"><p class="st-text"><b>formpromo v${VERSION}</b><span>Promo films from your own media, style and sourced claims. GPL-3.0-only, by nodemode.ai.</span></p>
<p class="st-text"><b>How it works</b><span>Make a kit and fill it with images, video, music and logos, each with its licence. Set the style and the product's information and claims. Pick a template, preview it, then render the film or export it to FormCut, FormVFX or FormEncoder.</span></p>
<p class="st-text"><b>Keys</b><span>${isMac ? 'Cmd' : 'Ctrl'}+N new kit, ${isMac ? 'Cmd' : 'Ctrl'}+O open a kit, ${isMac ? 'Cmd' : 'Ctrl'}+Shift+H Home, ${isMac ? 'Cmd' : 'Ctrl'}+J terminal, Alt+1 to 8 the pages. The README in the repository covers every page and command.</span></p></div>`);
    await this.ctx.dialogs.show({ title: 'Help', width: 520, body, buttons: [{ label: 'Close', value: 'ok', kind: 'primary' }] });
  }

  private bindWindowDrop(): void {
    const overlay = q(document, '.cv-drop');
    const label = q(overlay, '.cv-drop-text');
    let depth = 0;
    const files = (e: DragEvent): boolean => !!e.dataTransfer && Array.from(e.dataTransfer.types ?? []).includes('Files');
    const local = (e: DragEvent): boolean => !!(e.target as Element | null)?.closest?.('.kt-dz');
    const show = (on: boolean): void => {
      if (on) setText(label, this.ctx.store.state.kitId ? 'Drop to add to the kit, or a .fptemplate to import it' : 'Drop a .fptemplate to import it, or media to start a kit');
      setHidden(overlay, !on);
    };
    window.addEventListener('dragenter', (e) => {
      if (!files(e) || anyDialogOpen()) return;
      depth += 1;
      show(!local(e));
    });
    window.addEventListener('dragover', (e) => {
      if (files(e)) show(!local(e) && !anyDialogOpen());
    });
    window.addEventListener('dragleave', () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) show(false);
    });
    window.addEventListener('drop', (e) => {
      depth = 0;
      show(false);
      if (!files(e) || !e.dataTransfer || local(e) || anyDialogOpen()) return;
      e.preventDefault();
      void collectDropped(e.dataTransfer).then((dropped) => {
        if (!dropped.length) return;
        const tpl = dropped.filter((d) => d.file.name.toLowerCase().endsWith('.fptemplate'));
        if (tpl.length) {
          void this.importTemplates(tpl.map((d) => d.file));
          return;
        }
        if (!this.ctx.store.state.kitId) {
          this.newKit();
          this.ctx.toast('Make or pick a kit first, then drop the files again', 'info');
          return;
        }
        this.home?.dismiss();
        this.activate('kits', false);
        document.dispatchEvent(new CustomEvent('formpromo:drop-files', { detail: dropped }));
      });
    });
  }

  currentPage(): PageId {
    return this.page;
  }

  showNoSession(): void {
    const n = q(document, '#no-session');
    sayNoSession(n);
    setHidden(n, false);
  }

  private bindRail(): void {
    for (const b of qa<HTMLButtonElement>(document, '#rail .rail-btn')) {
      const page = b.dataset.page;
      if (page) {
        this.railButtons.set(page, b);
        b.addEventListener('click', () => {
          this.home?.dismiss();
          this.activate(page as PageId, false);
        });
      }
    }
  }

  private bindTitle(): void {
    q(document, '.cv-tt-btn[data-tt="theme"]').addEventListener('click', () => setTheme(THEMES[readChoice().theme]?.light ? DEFAULT_THEME : 'light'));
    this.ttTerminal.addEventListener('click', () => this.setDock(!this.dockOpen));
    q(document, '.cv-tt-btn[data-tt="settings"]').addEventListener('click', () => this.openPreferences());
    const term = `Terminal (${isMac ? 'Cmd' : 'Ctrl'}+J)`;
    setTitle(this.ttTerminal, term);
  }

  private setWindowTitle(title: string): void {
    if (title === this.windowTitle) return;
    this.windowTitle = title;
    document.title = title;
    if (!inTauri()) return;
    try {
      const tauri = (window as unknown as { __TAURI_INTERNALS__?: { invoke?: (cmd: string, args?: unknown) => unknown } }).__TAURI_INTERNALS__;
      void Promise.resolve(tauri?.invoke?.('set_window_title', { title })).catch(() => undefined);
    } catch {
      return;
    }
  }

  private bindTopbar(): void {
    const s = this.ctx.store;
    const kitBtn = q<HTMLButtonElement>(document, '#kit-switch');
    kitBtn.addEventListener('click', () => {
      const rows = s.state.kits;
      const items = rows.map((k) => ({ label: k.name || k.id, hint: k.product, checked: k.id === s.state.kitId, run: () => void s.selectKit(k.id) }));
      this.ctx.popup.below(kitBtn, [
        ...items,
        ...(items.length ? (['-'] as const) : []),
        { label: 'Manage kits', run: () => this.activate('kits', false) },
      ], 240);
    });
    this.cutSelect.addEventListener('change', () => s.setSelection({ cut: this.cutSelect.value || null }));
    this.trackSelect.addEventListener('change', () => s.setSelection({ track: this.trackSelect.value }));
    for (const b of this.aspectButtons) b.addEventListener('click', () => s.setSelection({ aspect: b.dataset.aspect as Aspect }));
    this.checkPill.addEventListener('click', () => this.activate('kits', false));
  }

  mountDock(): void {
    if (this.dock) return;
    reserveDock(false);
    const s = this.ctx.store;
    const dock = new Dock(formpromoDock({
      context: () => {
        const st = s.state;
        const page = this.root.dataset.page;
        return st.kitId && st.templateId && (page === 'preview' || page === 'editor') ? `I am looking at kit ${st.kitId}, template ${st.templateId}.` : '';
      },
      folder: () => s.state.workspace?.folder || String(s.state.terminal.status?.folder ?? ''),
      terminalOn: () => s.state.terminal.status?.enabled !== false,
      openSettings: () => {
        this.home?.dismiss();
        this.activate('agents', false);
      },
      layerOpen: () => anyDialogOpen(),
      firstRun: () => !onAndroid() && !this.home?.isShown && !anyDialogOpen() && dockTourDue(),
      ownTabs: () => this.ownTabs(),
    }));
    this.dock = dock;
    watchProviders((v) => {
      if (v.assistant.enabled === this.assistantOn) return;
      this.assistantOn = v.assistant.enabled;
      dock.refresh();
    });
    dock.onChange = () => this.syncDock();
    dock.mount(q(document, '#app'), q(document, '.cv-status'));
    this.syncDock();
    s.events.on('terminal', () => {
      const on = s.state.terminal.status?.enabled !== false;
      if (on === this.terminalOn) return;
      this.terminalOn = on;
      dock.refresh();
    });
    s.events.on('activity', () => {
      const last = s.state.agents.activity[s.state.agents.activity.length - 1];
      if (last?.tool === 'terminal_open') void dock.sync();
    });
    void s.refreshTerminal();
  }

  private syncDock(): void {
    const open = this.dockOpen;
    setClass(this.ttTerminal, 'is-on', open);
    setAttr(this.ttTerminal, 'aria-pressed', open ? 'true' : 'false');
    this.refreshMenus();
    const was = this.ctx.prefs.value.dock;
    const h = Number(this.root.getAttribute('data-ft-dock-h')) || was.h;
    if (was.open !== open || was.h !== h) this.ctx.prefs.set({ dock: { open, h } });
  }

  private bindKeys(): void {
    const c = this.commands;
    const field = (n: EventTarget | null): HTMLElement | null => {
      const t = n as HTMLElement | null;
      if (!t || !(t instanceof HTMLElement)) return null;
      if (t.isContentEditable || t.tagName === 'TEXTAREA') return t;
      if (t.tagName === 'INPUT' && /^(text|search|url|email|number|password|tel|)$/.test((t as HTMLInputElement).type)) return t;
      return null;
    };
    document.addEventListener('focusin', (e) => {
      const f = field(e.target);
      if (f && !f.closest('.palette-scrim')) this.lastField = f;
    });
    const edit = (action: string): void => {
      const f = this.lastField;
      if (f && f.isConnected) f.focus();
      document.execCommand(action === 'select-all' ? 'selectAll' : action);
    };
    const pages: Array<[PageId, string]> = [['kits', 'Kits'], ['style', 'Style'], ['info', 'Info and Claims'], ['templates', 'Templates'], ['editor', 'Template Editor'], ['preview', 'Preview'], ['outputs', 'Outputs'], ['agents', 'Agents']];
    c.add(
      { id: 'new-kit', label: 'New Kit...', keys: ['Mod+N'], run: () => this.newKit() },
      { id: 'open-kit', label: 'Open Kit...', keys: ['Mod+O'], run: () => this.home?.show('kits') },
      { id: 'import-template', label: 'Import Template...', run: () => this.templatePicker?.open() },
      { id: 'home', label: 'Home', keys: ['Mod+Shift+H'], run: () => this.home?.show('start') },
      { id: 'undo', label: 'Undo', run: () => edit('undo') },
      { id: 'redo', label: 'Redo', run: () => edit('redo') },
      { id: 'cut', label: 'Cut', run: () => edit('cut') },
      { id: 'copy', label: 'Copy', run: () => edit('copy') },
      { id: 'paste', label: 'Paste', run: () => edit('paste') },
      { id: 'select-all', label: 'Select All', run: () => edit('select-all') },
      ...pages.map(([page, label], i) => ({
        id: `go-${page}`,
        label,
        keys: [`Alt+${i + 1}`],
        checked: () => this.page === page && !this.home?.isShown,
        run: () => {
          this.home?.dismiss();
          this.activate(page, false);
        },
      })),
      { id: 'terminal', label: 'Terminal', keys: ['Mod+J'], inFields: true, checked: () => this.dockOpen, run: () => this.setDock(!this.dockOpen) },
      ...(onAndroid() ? [{ id: 'termux-agents', label: 'Termux Agents', run: () => this.showOwnTab(t('Termux')) }] : [
        { id: 'new-terminal', label: 'New Terminal', run: () => void this.dock?.newTerminal() },
        { id: 'claude-code', label: 'Claude Code', run: () => void this.dock?.show('claude') },
        ...INSTALLS.map(([kind, name]) => ({ id: `install-${kind}`, label: `Install ${name}`, run: () => void this.dock?.install(kind) })),
      ]),
      { id: 'assistant', label: 'Assistant', run: () => this.showAssistant() },
      { id: 'zoom-in', label: 'Zoom In', keys: ['Mod+='], inFields: true, run: () => void zoomIn() },
      { id: 'zoom-out', label: 'Zoom Out', keys: ['Mod+-'], inFields: true, run: () => void zoomOut() },
      { id: 'zoom-reset', label: 'Actual Size', keys: ['Mod+0'], inFields: true, run: () => void zoomReset() },
      { id: 'light-theme', label: 'Light Theme', checked: () => !!THEMES[readChoice().theme]?.light, run: () => setTheme(THEMES[readChoice().theme]?.light ? DEFAULT_THEME : 'light') },
      { id: 'window-minimize', label: 'Minimize', enabled: ownsWindow, run: () => windowAction('min') },
      { id: 'window-zoom', label: 'Maximize or Restore', enabled: ownsWindow, run: () => windowAction('max') },
      { id: 'window-close', label: 'Close Window', enabled: inTauri, run: () => windowAction('close') },
      { id: 'settings', label: 'Preferences...', keys: ['Mod+,'], run: () => this.openPreferences() },
      { id: 'help', label: 'formpromo Help', keys: ['F1'], inFields: true, run: () => void this.help() },
      { id: 'about', label: 'About formpromo', run: () => void this.ctx.dialogs.notice(`formpromo v${VERSION}`, 'Promo films from your own media, style and sourced claims. Copyright (C) 2026 NodeAgentc, Inc. Free software under the GNU General Public License, version 3.') },
    );
    const menus: MenuDef[] = [
      { label: 'File', items: ['new-kit', 'open-kit', 'import-template', '-', 'home'] },
      { label: 'Edit', items: ['undo', 'redo', '-', 'cut', 'copy', 'paste', 'select-all', '-', 'settings'] },
      { label: 'View', items: [...pages.map(([p]) => `go-${p}`), '-', 'terminal', 'new-terminal', 'claude-code', 'termux-agents', 'assistant', 'light-theme', '-', 'zoom-in', 'zoom-out', 'zoom-reset'] },
      { label: 'Window', items: ['window-minimize', 'window-zoom', '-', 'window-fullscreen', '-', 'window-close'] },
      { label: 'Help', items: ['help', 'about'] },
    ];
    new MenuBar(q(document, '.cv-menubar'), c, menus, this.ctx.popup);
    if (wantsNativeMenus()) {
      const native = new NativeMenus(c, menus, APP);
      void native.build();
      for (const ev of ['kit', 'template', 'draft', 'selection'] as const) this.ctx.store.events.on(ev, () => native.refresh());
      document.addEventListener('nm:ui-settings-changed', () => native.refresh());
      this.refreshMenus = () => native.refresh();
    }
    window.addEventListener('keydown', (e) => {
      if (!e.defaultPrevented && scaleChord(e)) {
        e.preventDefault();
        return;
      }
      if (anyDialogOpen() || e.defaultPrevented) return;
      c.handleKey(e);
    });
  }

  private mountPanels(): void {
    const descs = Object.values(modules).map((m) => m.default).filter(Boolean).sort((a, b) => a.order - b.order);
    for (const desc of descs) {
      const host = desc.placement === 'dock' ? document.getElementById(`dock-${desc.id}`) : document.getElementById(`page-${desc.id}`);
      if (!host) continue;
      try {
        this.mounted.set(desc.id, { desc, host, handle: desc.mount(host, this.ctx) });
      } catch (e) {
        console.error(`[formpromo] panel ${desc.id} failed to mount`, e);
      }
    }
  }

  private activate(page: PageId, force: boolean, remember = true): void {
    if (!PAGES.includes(page)) return;
    if (page === this.page && !force) return;
    const prev = this.page;
    this.page = page;
    if (this.root.getAttribute('data-page') !== page) this.root.setAttribute('data-page', page);
    for (const [id, b] of this.railButtons) {
      if (b.dataset.page) setAttr(b, 'aria-current', id === page ? 'page' : null);
    }
    if (prev !== page) this.mounted.get(prev)?.handle.hidden?.();
    this.mounted.get(page)?.handle.shown?.();
    if (remember) this.ctx.prefs.set({ page });
    this.refreshMenus();
  }

  setDock(open: boolean): void {
    this.dock?.toggle(open);
  }

  private render(st: State): void {
    setText(this.kitLabel, st.kit?.name || st.kitId || 'No kit');
    setClass(this.kitLabel, 'is-empty', !st.kitId);

    const t = st.template;
    setText(this.tplName, t?.name || 'No template');
    setClass(this.tplName, 'is-empty', !t);
    setTitle(this.tplName, t ? `${t.name} ${t.version}` : 'Template');

    const cuts = t?.cuts ?? [];
    syncOptions(this.cutSelect, cuts.length ? cuts.map((c) => ({ value: c.id, label: c.seconds ? `${c.id}, ${c.seconds}s` : c.id })) : [{ value: '', label: 'Cut' }], st.selection.cut ?? '');
    if (this.cutSelect.disabled !== !cuts.length) this.cutSelect.disabled = !cuts.length;

    const tracks = st.kit?.music ?? [];
    syncOptions(this.trackSelect, [{ value: '', label: tracks.length ? 'Silent' : 'No music' }, ...tracks.map((m) => ({ value: m.id, label: m.title || m.id }))], st.selection.track ?? '');
    if (this.trackSelect.disabled !== !t) this.trackSelect.disabled = !t;

    const aspects = t?.aspects ?? [];
    for (const b of this.aspectButtons) {
      const a = b.dataset.aspect as Aspect;
      const off = !aspects.includes(a);
      if (b.disabled !== off) b.disabled = off;
      setClass(b, 'is-active', st.selection.aspect === a);
    }

    const docName = t?.name || st.kit?.name || '';
    const shown = docName ? `${t && st.dirty ? '• ' : ''}${docName}` : '';
    setText(this.docTitle, shown);
    setTitle(this.docTitle, t && st.kit ? `${t.name} with the ${st.kit.name || st.kitId} kit` : shown);
    this.setWindowTitle(shown ? `${shown} - ${APP}` : APP);

    const check = st.kitCheck;
    const pillText = q(this.checkPill, '.pill-text');
    if (!st.kitId) {
      setText(pillText, 'No kit');
      setAttr(this.checkPill, 'data-tone', null);
    } else if (!check) {
      setText(pillText, 'Checking');
      setAttr(this.checkPill, 'data-tone', null);
    } else if (check.errors.length) {
      setText(pillText, `${check.errors.length} ${check.errors.length === 1 ? 'error' : 'errors'}`);
      setAttr(this.checkPill, 'data-tone', 'error');
    } else if (check.notes.length) {
      setText(pillText, `${check.notes.length} ${check.notes.length === 1 ? 'note' : 'notes'}`);
      setAttr(this.checkPill, 'data-tone', 'warn');
    } else {
      setText(pillText, 'Kit ok');
      setAttr(this.checkPill, 'data-tone', 'ok');
    }

    this.status.render(st);

    for (const [id, m] of this.mounted) {
      const btn = this.railButtons.get(id);
      const badge = btn?.querySelector<HTMLElement>('.rail-badge');
      if (!btn || !badge) continue;
      const b = m.desc.badge?.(this.ctx.store) ?? null;
      setHidden(badge, !b);
      if (b) {
        setText(badge, b.text);
        setAttr(badge, 'data-tone', b.tone);
      }
    }
  }
}
