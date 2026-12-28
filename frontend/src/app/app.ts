import { reserveDock } from '../dock-adapter';
import { loadDockTour } from '../dock-tour';
import { Catalog } from '../engine/catalog';
import { Client, RpcFailure, onDenied } from '../engine/client';
import { Prefs } from '../engine/prefs';
import { Store } from '../engine/store';
import type { BootInfo } from '../engine/types';
import { claimWindow, keptWindowKey, loadSigningKey, takeClaim, useWindowKey } from '../engine/window-key';
import { offerReopen, startAndroid } from '../ui/android';
import { mountConsent } from '../ui/consent';
import { announceEntry } from '../ui/desktop-entry';
import { revealApp, setHidden, setText } from '../ui/dom';
import { guardWindowDrops } from '../ui/dropzone';
import { Shell } from '../ui/shell';
import { applyTheme } from '../ui/themes';
import { toast } from '../ui/toast';
import { createCtx } from './ctx';

const FONT_CAP_MS = 2500;
const OPENED_KEY = 'formpromo.opened';

const openQueue: string[] = [];
let openTemplate: ((path: string) => void) | null = null;
window.addEventListener('formpromo:open-file', (e) => {
  const path = (e as CustomEvent<unknown>).detail;
  if (typeof path !== 'string' || !path.toLowerCase().endsWith('.fptemplate')) return;
  if (openTemplate) openTemplate(path);
  else openQueue.push(path);
});

function fontsReady(): Promise<void> {
  const loads = Promise.all(['400 13px Inter', '500 13px Inter', '600 13px Inter', '400 12px "JetBrains Mono"'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready);
  const cap = new Promise<void>((r) => window.setTimeout(r, FONT_CAP_MS));
  return Promise.race([loads.then(() => undefined), cap]);
}

async function loadBoot(client: Client): Promise<BootInfo | null> {
  try {
    return await client.get<BootInfo>('/api/boot');
  } catch (e) {
    if (!(e instanceof RpcFailure) || e.status !== 404) return null;
  }
  try {
    const [k, t, a] = await Promise.all([
      client.get<{ kits: BootInfo['kits'] }>('/api/kits'),
      client.get<{ templates: BootInfo['templates'] }>('/api/templates'),
      client.get<{ policy: BootInfo['policy']; windows: number }>('/api/agent/agents'),
    ]);
    return {
      app: 'formpromo',
      version: '',
      window: true,
      roots: { workspace: '', kits: '', templates_user: '', film: '' },
      tools: { ffmpeg: false, chromium: false, terminal: false },
      kits: k.kits,
      templates: t.templates,
      policy: a.policy,
      windows: a.windows,
    };
  } catch {
    return null;
  }
}

async function start(): Promise<void> {
  applyTheme();
  const client = new Client();
  const prefs = new Prefs();
  const store = new Store(client, prefs);
  const catalog = new Catalog();
  onDenied(() => store.markDenied());
  guardWindowDrops();

  const code = takeClaim();
  const kept = keptWindowKey();
  if (!code || !(await claimWindow(code))) {
    if (kept) useWindowKey(kept);
    else if (code) store.markDenied();
  }
  await loadSigningKey();

  const boot = await loadBoot(client);

  let shell: Shell | null = null;
  const ctx = createCtx({ client, prefs, store, catalog }, (page) => shell?.go(page));
  shell = new Shell(ctx);

  if (boot && !boot.window) {
    shell.init();
    reserveDock(true);
    shell.showNoSession();
    await fontsReady();
    revealApp();
    return;
  }

  const tour = loadDockTour();
  if (boot) {
    store.hydrate(boot);
    const want = prefs.value;
    if (want.reopenLast && want.kitId && boot.kits.some((k) => k.id === want.kitId)) await store.selectKit(want.kitId);
    if (want.reopenLast && want.templateId && boot.templates.some((t) => t.id === want.templateId)) await store.selectTemplate(want.templateId);
    prefs.events.on('change', (p) => document.documentElement.classList.toggle('reduce-motion', p.reduceMotion));
    void Promise.all([store.refreshOutputs(), store.refreshJobs(), store.refreshAgents(), catalog.load()]);
    store.start();
  } else {
    store.start();
  }

  store.events.on('error', (e) => {
    if (e.scope !== 'boot') toast(e.message, 'error');
  });
  window.addEventListener('pagehide', () => store.flushPatches());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') store.flushPatches();
  });

  await tour;
  shell.init();
  shell.mountDock();
  mountConsent(store);
  startAndroid(store, () => ({ licence: prefs.value.licence, role: prefs.value.role }));

  if (import.meta.env.DEV) (window as unknown as { __formpromo: unknown }).__formpromo = { store, client, prefs, shell, catalog };

  await fontsReady();
  revealApp();
  void announceEntry();

  const opener = shell;
  let chain = Promise.resolve();
  openTemplate = (path) => {
    chain = chain.then(() => opener.openTemplateFile(path));
  };
  const first = boot?.open && boot.open.toLowerCase().endsWith('.fptemplate') && sessionStorage.getItem(OPENED_KEY) !== boot.open ? [boot.open] : [];
  if (first.length) sessionStorage.setItem(OPENED_KEY, first[0]);
  const pending = [...new Set([...first, ...openQueue.splice(0)])];
  if (pending.length) requestAnimationFrame(() => requestAnimationFrame(() => pending.forEach((p) => openTemplate?.(p))));
}

function failStart(err: unknown): void {
  console.error('[formpromo] start failed', err);
  const message = err instanceof Error ? err.message : String(err);
  try {
    const card = document.querySelector<HTMLElement>('#no-session');
    if (card) {
      setText(card.querySelector('.ns-title'), 'FormPromo could not start');
      setText(card.querySelector('.ns-text'), `${(message || 'An unknown error stopped the window from loading').replace(/[.!?]?\s*$/, '.')} Close the window and open FormPromo again; if it keeps happening, the engine log has the details.`);
      offerReopen(card);
      setHidden(card, false);
    } else {
      toast(`FormPromo could not start: ${message}`, 'error');
    }
  } catch {
    toast(`FormPromo could not start: ${message}`, 'error');
  }
  revealApp();
}

export function startApp(): void {
  void start().catch(failStart);
}
