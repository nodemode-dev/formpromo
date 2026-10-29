import { PAGES, type PageId } from '../engine/prefs';
import type { State } from '../engine/store';
import type { Aspect } from '../engine/types';
import { importFlow } from '../panels/templates';
import { VERSION } from '../version';
import { anyDialogOpen } from './dialogs';
import { isMac, q, qa, setAttr, setClass, setHidden, setStyleVar, setText, setTitle, syncOptions, el } from './dom';
import { collectDropped, filePicker } from './dropzone';
import { HomeScreen } from './home';
import type { PanelDescriptor, PanelCtx, PanelHandle, PanelId } from './panel';
import { openSettings } from './settings';
import { StatusBar } from './status';
import { inTauri } from './tauri';
import { THEMES, readChoice, setTheme } from './themes';

const APP = 'formpromo';

const modules = import.meta.glob<{ default: PanelDescriptor }>('../panels/*.ts', { eager: true });

const DOCK_MIN = 140;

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
  private windowTitle = '';
  private page: PageId;
  private dockOpen = false;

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
    this.bindRail();
    this.bindTitle();
    this.bindTopbar();
    this.bindDock();
    this.bindKeys();
    this.mountPanels();
    this.mountHome();
    this.bindWindowDrop();
    const s = this.ctx.store;
    const render = (): void => this.render(s.state);
    for (const ev of ['boot', 'conn', 'kits', 'templates', 'kit', 'kitCheck', 'template', 'selection', 'jobs', 'outputs', 'agents', 'asks', 'draft'] as const) s.events.on(ev, render);
    this.render(s.state);
    this.activate(this.page, true, false);
    if (this.ctx.prefs.value.dock.open) this.setDock(true, true);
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

  private mountHome(): void {
    const picker = filePicker((files) => void this.importTemplates(files), { multiple: false, accept: '.fptemplate' });
    document.body.appendChild(picker.input);
    this.home = new HomeScreen(q(document, '#app'), {
      ctx: this.ctx,
      go: (page) => this.activate(page, false),
      newKit: () => this.newKit(),
      importTemplate: () => picker.open(),
      help: () => void this.help(),
      settings: () => void openSettings(this.ctx),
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
    q(document, '.cv-tt-btn[data-tt="theme"]').addEventListener('click', () => setTheme(THEMES[readChoice().theme]?.light ? 'studio' : 'light'));
    this.ttTerminal.addEventListener('click', () => this.setDock(!this.dockOpen));
    q(document, '.cv-tt-btn[data-tt="settings"]').addEventListener('click', () => void openSettings(this.ctx));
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

  private bindDock(): void {
    const handle = q(document, '#dock-resizer');
    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const startY = e.clientY;
      const from = q(document, '#dock').getBoundingClientRect().height;
      handle.setPointerCapture(e.pointerId);
      setClass(handle, 'is-dragging', true);
      const move = (ev: PointerEvent): void => {
        const h = Math.round(Math.max(DOCK_MIN, Math.min(window.innerHeight * 0.7, from - (ev.clientY - startY))));
        setStyleVar(this.root, '--dock-h', `${h}px`);
      };
      const up = (): void => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
        setClass(handle, 'is-dragging', false);
        const h = Math.round(q(document, '#dock').getBoundingClientRect().height);
        this.ctx.prefs.set({ dock: { open: true, h } });
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
  }

  private bindKeys(): void {
    window.addEventListener('keydown', (e) => {
      if (anyDialogOpen()) return;
      const mod = isMac ? e.metaKey : e.ctrlKey;
      if (mod && !e.shiftKey && !e.altKey && e.code === 'KeyJ') {
        e.preventDefault();
        this.setDock(!this.dockOpen);
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && e.code === 'KeyN') {
        e.preventDefault();
        this.newKit();
        return;
      }
      if (mod && !e.shiftKey && !e.altKey && e.code === 'KeyO') {
        e.preventDefault();
        this.home?.show('kits');
        return;
      }
      if (mod && e.shiftKey && !e.altKey && e.code === 'KeyH') {
        e.preventDefault();
        this.home?.show('start');
        return;
      }
      if (e.altKey && !mod && !e.shiftKey && /^Digit[1-8]$/.test(e.code)) {
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
        e.preventDefault();
        this.home?.dismiss();
        this.activate(PAGES[Number(e.code.slice(5)) - 1], false);
      }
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
  }

  setDock(open: boolean, silent = false): void {
    this.dockOpen = open;
    const prefsDock = this.ctx.prefs.value.dock;
    if (open) {
      const h = Math.max(DOCK_MIN, Math.min(prefsDock.h || 280, Math.round(window.innerHeight * 0.7)));
      setStyleVar(this.root, '--dock-h', `${h}px`);
      this.root.setAttribute('data-dock', 'open');
    } else {
      this.root.style.removeProperty('--dock-h');
      this.root.removeAttribute('data-dock');
    }
    setClass(this.ttTerminal, 'is-on', open);
    setAttr(this.ttTerminal, 'aria-pressed', open ? 'true' : 'false');
    const m = this.mounted.get('terminal');
    if (open) m?.handle.shown?.();
    else m?.handle.hidden?.();
    if (!silent) this.ctx.prefs.set({ dock: { open, h: prefsDock.h } });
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
