import type { DockAdapter, DockAgentStatus, DockAppTab, DockChannel, DockKind, DockLegacy, DockProgram, DockState, DockStore, DockTerminal, PtyKind } from './dock/adapter';
import { LOCAL_HEADERS, RpcFailure, api, wsUrl } from './engine/client';
import { PREFS_KEY } from './engine/prefs';
import { signedUrl } from './engine/signed-url';
import { isMac } from './ui/dom';
import { t } from './ui/i18n';

export const DOCK_KEY = 'formpromo.dock';
export const DOCK_SIZES = { minHeight: 140, maxHeightShare: 0.7, defaultHeight: 280, minWidth: 460, maxWidthShare: 0.6, defaultWidth: 460, keepWidth: 440 };
const RIGHT_FROM = 900;
export type OwnKind = 'antigravity' | 'grok' | 'opencode' | 'ollama';
const KINDS: Array<PtyKind | OwnKind> = ['shell', 'claude', 'codex', 'opencode', 'grok', 'cursor', 'antigravity', 'ollama', 'agent'];
const PROGRAMS = ['claude', 'codex', 'opencode', 'grok', 'cursor', 'antigravity', 'ollama'] as const;
const BUILTIN: Array<DockKind | OwnKind> =['shell', 'claude', 'codex', 'cursor', 'antigravity', 'grok', 'opencode', 'ollama'];
const LABELS: Record<string, string> = { opencode: 'OpenCode', ollama: 'Ollama' };

export interface DockHost {
  context(): string;
  folder(): string;
  terminalOn(): boolean;
  openSettings(): void;
  layerOpen(): boolean;
  firstRun(): boolean;
  ownTabs?(): DockAppTab[];
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

export function readOldDock(store: DockStore): (Partial<DockState> & { seen?: boolean }) | null {
  for (const key of [PREFS_KEY, 'formpromo.ui']) {
    try {
      const raw = store.getItem(key);
      const dock = raw ? (JSON.parse(raw) as { dock?: { open?: unknown; h?: unknown } }).dock : null;
      if (dock && typeof dock === 'object') return { open: dock.open === true, side: 'bottom', ...(typeof dock.h === 'number' ? { h: dock.h } : {}) };
    } catch { continue; }
  }
  return null;
}

const LEGACY: DockLegacy = { keys: [], read: readOldDock };

export function reserveDock(none: boolean): void {
  const html = document.documentElement;
  let s: Partial<DockState> = {};
  try {
    const raw = localStorage.getItem(DOCK_KEY);
    const own: unknown = raw ? JSON.parse(raw) : null;
    s = own && typeof own === 'object' ? own as Partial<DockState> : readOldDock(localStorage) ?? {};
  } catch { s = {}; }
  const z = DOCK_SIZES;
  const maxW = Math.min(window.innerWidth * z.maxWidthShare, window.innerWidth - z.keepWidth);
  const h = Math.round(Math.max(z.minHeight, Math.min(window.innerHeight * z.maxHeightShare, typeof s.h === 'number' ? s.h : z.defaultHeight)));
  const w = Math.round(Math.max(z.minWidth, Math.min(maxW, typeof s.w === 'number' ? s.w : z.defaultWidth)));
  const right = s.side === 'right' && window.innerWidth >= RIGHT_FROM && maxW >= z.minWidth;
  const want: Array<[string, string]> = [['data-ft-dock', s.open === true && !none ? 'open' : 'closed'], ['data-ft-dock-side', right ? 'right' : 'bottom'], ['data-ft-dock-h', String(h)], ['data-ft-dock-w', String(w)]];
  for (const [name, value] of want) if (html.getAttribute(name) !== value) html.setAttribute(name, value);
  const sizes: Array<[string, string]> = [['--ft-dock-size', `${h}px`], ['--ft-dock-wsize', `${w}px`]];
  for (const [name, value] of sizes) if (html.style.getPropertyValue(name) !== value) html.style.setProperty(name, value);
}

const SHUT = new Set([4403, 4404, 4429]);

function socketChannel(id: string): DockChannel {
  let data = (_chunk: string | Uint8Array): void => undefined;
  let exit = (): void => undefined;
  let closed = (): void => undefined;
  let status = (_text: string): void => undefined;
  let socket: WebSocket;
  let ended = false;
  let done = false;
  let tries = 0;
  let timer: number | undefined;
  const queued: string[] = [];
  const connect = (again: boolean): void => {
    const s = new WebSocket(wsUrl(signedUrl(`/api/terminal/${encodeURIComponent(id)}/stream`)));
    socket = s;
    s.binaryType = 'arraybuffer';
    s.addEventListener('open', () => {
      if (again) { data('\x1bc'); status(''); }
      tries = 0;
      for (const frame of queued.splice(0)) s.send(frame);
    });
    s.addEventListener('message', (msg) => {
      if (typeof msg.data === 'string') {
        if (ended) { ended = false; status(''); }
        data(msg.data);
        return;
      }
      try {
        const said = JSON.parse(new TextDecoder().decode(msg.data as ArrayBuffer)) as { type?: string; code?: unknown };
        if (said.type !== 'exit') return;
        ended = true;
        if (typeof said.code === 'number') status(t('Exited with code {code}').replace('{code}', String(said.code)));
        exit();
      } catch { return; }
    });
    s.addEventListener('close', (ev) => {
      if (socket !== s || done) return;
      if (SHUT.has(ev.code) || tries >= 4) { done = true; status(''); closed(); return; }
      tries += 1;
      status(t('Reconnecting'));
      timer = window.setTimeout(() => connect(true), Math.min(4000, 250 * 2 ** tries));
    });
  };
  connect(false);
  const send = (frame: string): void => {
    if (socket.readyState === WebSocket.OPEN) socket.send(frame);
    else if (!done) queued.push(frame);
  };
  return {
    send: (chunk) => send(JSON.stringify({ type: 'input', data: chunk })),
    resize: (cols, rows) => send(JSON.stringify({ type: 'resize', cols, rows })),
    onData: (handler) => { data = handler; },
    onExit: (handler) => { exit = handler; },
    onClose: (handler) => { closed = handler; },
    onStatus: (handler) => { status = handler; },
    close: () => { done = true; window.clearTimeout(timer); socket.close(); },
  };
}

interface EngineTerminal { id: string; title?: string; kind?: string; alive?: boolean; owner?: unknown; tip?: unknown; status?: unknown }

const missing = (err: unknown): boolean => err instanceof RpcFailure && (err.status === 404 || err.status === 405);

export function formpromoDock(host: DockHost): DockAdapter<OwnKind> {
  const words = { app: 'FormPromo', noun: 'promo', start: './formpromo' };
  const record = (x: EngineTerminal): DockTerminal<OwnKind> => {
    const owner = text(x.owner);
    const agent = owner.startsWith('agent:');
    const kind = agent ? 'agent' : KINDS.find((k) => k === x.kind) ?? 'shell';
    const folder = host.folder();
    const tip = text(x.tip) || (agent ? t('Opened by {agent}').replace('{agent}', owner.slice(6)) : folder ? t('Opened in {folder}; the formpromo MCP server and the formpromo-harness skill are already loaded').replace('{folder}', folder) : '');
    return { id: x.id, title: x.title || kind, alive: x.alive !== false, kind, ...(tip ? { tip } : {}), ...(text(x.status) ? { status: text(x.status) } : {}) };
  };
  const mod = (e: KeyboardEvent): boolean => (isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey);
  const inDock = (e: KeyboardEvent): boolean => e.target instanceof Element && e.target.closest('.ft-dock') !== null;
  return {
    words: { ...words, example: 'make a 15 second cutdown of this promo', lead: 'Chat with an assistant about this promo' },
    strings: {
      empty: 'No terminal is open. Start a shell with the plus button, or Claude Code, Codex, OpenCode, Grok Build, Cursor, Antigravity or Ollama with their buttons, in the agent folder where FormPromo is already loaded.',
      agentTab: "An agent's terminal, read only",
      grok: 'Grok Build',
      tourClose: 'Skip',
    },
    placement: {
      mode: 'own',
      storage: { key: DOCK_KEY, legacy: LEGACY },
      sizes: DOCK_SIZES,
      canDockRight: () => window.innerWidth >= RIGHT_FROM,
    },
    isDockChord: (e) => mod(e) && !e.altKey && !e.shiftKey && (e.code === 'Backquote' || e.code === 'KeyJ') && !(host.layerOpen() && !inDock(e)),
    chordLabel: () => `${isMac ? 'Cmd' : 'Ctrl'}+J`,
    passKey: (e) => mod(e) && e.shiftKey && !e.altKey && (e.code === 'Backquote' || e.code === 'KeyP'),
    tabs: () => ({ builtin: host.terminalOn() ? BUILTIN : [], own: host.ownTabs?.() ?? [] }),
    classes: { iconButton: 'icon-btn', button: 'btn btn-sm', primaryButton: 'btn-primary', input: 'input', select: 'select', note: 'muted' },
    t: (key, english) => t((LABELS[key] ?? english).replace(/\{(app|noun|start)\}/g, (_m, name: 'app' | 'noun' | 'start') => words[name])),
    onTheme: (handler) => { document.addEventListener('nm:ui-settings-changed', handler); },
    keyHeaders: () => ({ ...LOCAL_HEADERS }),
    errors: {
      message: (err) => (err instanceof RpcFailure ? err.message : null),
      kind: (err) => {
        if (err instanceof TypeError) return 'unreachable';
        if (!(err instanceof RpcFailure)) return null;
        if (err.status === 403) return 'refused';
        if (err.status === 409) return 'notInstalled';
        if (err.status === 404 || err.status === 405) return 'oldEngine';
        return err.status === 0 || err.status === 502 || err.status === 503 || err.status === 504 ? 'unreachable' : null;
      },
    },
    firstRun: () => host.firstRun(),
    terminal: {
      list: async () => {
        const said = await api<{ terminals?: EngineTerminal[]; sessions?: EngineTerminal[] }>('/api/terminal');
        return (said.terminals ?? said.sessions ?? []).map(record);
      },
      open: async (kind, o) => {
        const size = { cols: o.cols, rows: o.rows };
        if (kind === 'shell') return record(await api<EngineTerminal>('/api/terminal', { method: 'POST', body: JSON.stringify({ kind, ...size }) }));
        if (kind !== 'claude') {
          try {
            return record(await api<EngineTerminal>(`/api/agent/${kind}/open`, { method: 'POST', body: JSON.stringify(size) }));
          } catch (err) {
            if (!missing(err)) throw err;
            return record(await api<EngineTerminal>('/api/terminal', { method: 'POST', body: JSON.stringify({ kind, ...size }) }));
          }
        }
        const extra = host.context();
        const prompt = o.prompt ? (extra ? `${o.prompt} (${extra})` : o.prompt) : o.resume ? '' : extra;
        return record(await api<EngineTerminal>('/api/agent/claude/open', { method: 'POST', body: JSON.stringify({ ...size, ...(prompt ? { prompt } : {}), ...(o.resume ? { resume: o.resume } : {}) }) }));
      },
      restart: async (id) => { await api(`/api/terminal/${encodeURIComponent(id)}/restart`, { method: 'POST', body: '{}' }); },
      close: async (id) => {
        try { await api(`/api/terminal/${encodeURIComponent(id)}`, { method: 'DELETE' }); } catch (err) { if (!(err instanceof RpcFailure && err.status === 404)) throw err; }
      },
      channel: (id) => socketChannel(id),
    },
    install: async (kind, o) => record(await api<EngineTerminal>('/api/terminal/install', { method: 'POST', body: JSON.stringify({ kind, cols: o.cols, rows: o.rows }) })),
    agentStatus: async () => {
      let said: Partial<Record<DockProgram | OwnKind, { installed?: unknown; version?: unknown; install?: unknown; signedIn?: unknown; said?: unknown; finding?: unknown; label?: unknown }>>;
      try {
        said = await api('/api/agent/status');
      } catch (err) {
        if (!missing(err)) return null;
        try { said = { claude: await api('/api/agent/claude/status') }; } catch { return null; }
      }
      const out: DockAgentStatus<OwnKind> = {};
      for (const kind of PROGRAMS) {
        const s = said[kind];
        if (s) out[kind] = { installed: s.installed === true, version: text(s.version) || null, install: text(s.install), signedIn: typeof s.signedIn === 'boolean' ? s.signedIn : null, ...(text(s.label) ? { label: t(text(s.label)) } : {}), ...(s.installed !== true && (s.finding !== 'missing' || kind === 'ollama' || kind === 'grok') && text(s.said) ? { note: text(s.said) } : {}) };
      }
      return out;
    },
    openSettings: () => host.openSettings(),
  };
}
