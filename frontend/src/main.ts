import { Catalog } from './engine/catalog';
import { Client, RpcFailure, onDenied } from './engine/client';
import { Prefs } from './engine/prefs';
import { Store } from './engine/store';
import type { BootInfo } from './engine/types';
import { mountConsent } from './ui/consent';
import { Dialogs } from './ui/dialogs';
import { revealApp } from './ui/dom';
import { guardWindowDrops } from './ui/dropzone';
import { startLanguage, startPageTranslator } from './ui/i18n';
import { icon } from './ui/icons';
import type { PanelCtx } from './ui/panel';
import { Popup } from './ui/popup';
import { Shell } from './ui/shell';
import { tauriBridge } from './ui/tauri';
import { applyTheme } from './ui/themes';
import { toast } from './ui/toast';

const FONT_CAP_MS = 2500;

function readToken(): string | null {
  const m = /[#&]k=([^&]+)/.exec(location.hash);
  return m ? decodeURIComponent(m[1]) : null;
}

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

  const token = readToken();
  if (token) {
    try {
      await client.openSession(token);
    } catch {
      store.markDenied();
    }
    history.replaceState(null, '', `${location.pathname}${location.search}`);
  }

  const boot = await loadBoot(client);

  const popup = new Popup();
  const dialogs = new Dialogs();
  let shell: Shell | null = null;
  const ctx: PanelCtx = {
    store,
    client,
    prefs,
    catalog,
    toast,
    dialogs,
    popup,
    icons: icon,
    tauri: tauriBridge(),
    go: (page) => shell?.go(page),
  };
  shell = new Shell(ctx);

  if (boot && !boot.window) {
    shell.init();
    shell.showNoSession();
    await fontsReady();
    revealApp();
    return;
  }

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

  shell.init();
  mountConsent(store);

  if (import.meta.env.DEV) (window as unknown as { __formpromo: unknown }).__formpromo = { store, client, prefs, shell, catalog };

  await fontsReady();
  revealApp();
}

void startLanguage().finally(() => {
  void start();
  startPageTranslator();
});
