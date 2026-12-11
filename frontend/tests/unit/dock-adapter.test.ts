import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOCK_KEY, DOCK_SIZES, formpromoDock, readOldDock, reserveDock, type DockHost } from '@src/dock-adapter';
import { PREFS_KEY } from '@src/engine/prefs';
import { RpcFailure } from '@src/engine/client';
import { FakeSocket, installSocket, json } from './_support/PF01';

let fetchMock: ReturnType<typeof vi.fn>;

const host = (over: Partial<DockHost> = {}): DockHost => ({
  context: () => '',
  folder: () => '',
  terminalOn: () => true,
  openSettings: vi.fn(),
  layerOpen: () => false,
  firstRun: () => false,
  ...over,
});

const queue = (...replies: Array<Response | Error>): void => {
  for (const r of replies) {
    if (r instanceof Error) fetchMock.mockRejectedValueOnce(r);
    else fetchMock.mockResolvedValueOnce(r);
  }
};

const sent = (i: number): { path: string; method: string | undefined; body: unknown } => {
  const [path, init] = fetchMock.mock.calls[i] as [string, RequestInit];
  return { path, method: init.method, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body };
};

const view = (w: number, h: number): void => {
  Object.defineProperty(window, 'innerWidth', { value: w, configurable: true, writable: true });
  Object.defineProperty(window, 'innerHeight', { value: h, configurable: true, writable: true });
};

const attr = (n: string): string | null => document.documentElement.getAttribute(n);

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  localStorage.clear();
  view(1200, 1000);
  for (const a of ['data-ft-dock', 'data-ft-dock-side', 'data-ft-dock-h', 'data-ft-dock-w']) document.documentElement.removeAttribute(a);
  document.documentElement.removeAttribute('style');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('readOldDock', () => {
  const mem = (entries: Record<string, string>) => ({ getItem: (k: string) => entries[k] ?? null, setItem: () => undefined, removeItem: () => undefined });

  it('reads the dock section of the preferences', () => {
    expect(readOldDock(mem({ [PREFS_KEY]: JSON.stringify({ dock: { open: true, h: 333 } }) }))).toEqual({ open: true, side: 'bottom', h: 333 });
  });

  it('falls back to the older ui key and leaves out a non numeric height', () => {
    expect(readOldDock(mem({ 'formpromo.ui': JSON.stringify({ dock: { open: true, h: 'tall' } }) }))).toEqual({ open: true, side: 'bottom' });
  });

  it('treats only a true open flag as open', () => {
    expect(readOldDock(mem({ [PREFS_KEY]: JSON.stringify({ dock: { open: 1 } }) }))?.open).toBe(false);
  });

  it('skips corrupt entries and returns null when nothing has a dock', () => {
    expect(readOldDock(mem({ [PREFS_KEY]: '{bad', 'formpromo.ui': JSON.stringify({ dock: { open: true } }) }))?.open).toBe(true);
    expect(readOldDock(mem({ [PREFS_KEY]: JSON.stringify({ page: 'kits' }) }))).toBeNull();
    expect(readOldDock(mem({}))).toBeNull();
  });
});

describe('reserveDock', () => {
  it('reserves a closed bottom dock with defaults when nothing is stored', () => {
    reserveDock(false);
    expect(attr('data-ft-dock')).toBe('closed');
    expect(attr('data-ft-dock-side')).toBe('bottom');
    expect(attr('data-ft-dock-h')).toBe(String(DOCK_SIZES.defaultHeight));
    expect(attr('data-ft-dock-w')).toBe(String(DOCK_SIZES.defaultWidth));
    expect(document.documentElement.style.getPropertyValue('--ft-dock-size')).toBe(`${DOCK_SIZES.defaultHeight}px`);
  });

  it('opens a stored open dock but forces it closed when no session', () => {
    localStorage.setItem(DOCK_KEY, JSON.stringify({ open: true }));
    reserveDock(false);
    expect(attr('data-ft-dock')).toBe('open');
    reserveDock(true);
    expect(attr('data-ft-dock')).toBe('closed');
  });

  it('clamps stored sizes to the window', () => {
    localStorage.setItem(DOCK_KEY, JSON.stringify({ h: 9999, w: 9999 }));
    view(1000, 800);
    reserveDock(false);
    expect(attr('data-ft-dock-h')).toBe('560');
    expect(attr('data-ft-dock-w')).toBe('560');
    localStorage.setItem(DOCK_KEY, JSON.stringify({ h: 1, w: 1 }));
    reserveDock(false);
    expect(attr('data-ft-dock-h')).toBe(String(DOCK_SIZES.minHeight));
    expect(attr('data-ft-dock-w')).toBe(String(DOCK_SIZES.minWidth));
  });

  it('uses the right side only on a wide enough window', () => {
    localStorage.setItem(DOCK_KEY, JSON.stringify({ side: 'right' }));
    view(1200, 800);
    reserveDock(false);
    expect(attr('data-ft-dock-side')).toBe('right');
    view(899, 800);
    reserveDock(false);
    expect(attr('data-ft-dock-side')).toBe('bottom');
    view(900, 800);
    reserveDock(false);
    expect(attr('data-ft-dock-side')).toBe('right');
  });

  it('reads the old preferences dock when there is no dock key', () => {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ dock: { open: true, h: 400 } }));
    reserveDock(false);
    expect(attr('data-ft-dock')).toBe('open');
    expect(attr('data-ft-dock-h')).toBe('400');
  });

  it('ignores a corrupt dock value', () => {
    localStorage.setItem(DOCK_KEY, '{bad');
    reserveDock(false);
    expect(attr('data-ft-dock')).toBe('closed');
    expect(attr('data-ft-dock-h')).toBe(String(DOCK_SIZES.defaultHeight));
  });
});

describe('formpromoDock words and keys', () => {
  const key = (init: KeyboardEventInit & { code: string }, target?: Element): KeyboardEvent => {
    const e = new KeyboardEvent('keydown', { bubbles: true, ...init });
    if (target) Object.defineProperty(e, 'target', { value: target });
    return e;
  };

  it('names the app and keeps the command line for starting it', () => {
    const a = formpromoDock(host());
    expect(a.words.app).toBe('FormPromo');
    expect(a.words.start).toContain('formpromo');
  });

  it("leaves consent to the window's own dialog, so the dock never answers a consent request", () => {
    const a = formpromoDock(host());
    expect(a.consent).toBeUndefined();
    expect(a.storedChoice).toBeUndefined();
  });

  it('fills app, noun and start into english text and leaves other braces', () => {
    const a = formpromoDock(host());
    expect(a.t('x', 'Open {app} for this {noun}')).toBe('Open FormPromo for this promo');
    expect(a.t('x', 'Run {start}')).toContain('formpromo');
    expect(a.t('x', 'keep {other}')).toBe('keep {other}');
  });

  it('treats Ctrl+J and Ctrl+backquote as the dock chord, but not with shift or alt', () => {
    const a = formpromoDock(host());
    expect(a.isDockChord?.(key({ code: 'KeyJ', ctrlKey: true }))).toBe(true);
    expect(a.isDockChord?.(key({ code: 'Backquote', ctrlKey: true }))).toBe(true);
    expect(a.isDockChord?.(key({ code: 'KeyJ', ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(a.isDockChord?.(key({ code: 'KeyJ', ctrlKey: true, altKey: true }))).toBe(false);
    expect(a.isDockChord?.(key({ code: 'KeyK', ctrlKey: true }))).toBe(false);
    expect(a.isDockChord?.(key({ code: 'KeyJ' }))).toBe(false);
  });

  it('blocks the chord while another layer is open unless focus is in the dock', () => {
    const a = formpromoDock(host({ layerOpen: () => true }));
    const outside = document.createElement('div');
    const inside = document.createElement('div');
    inside.className = 'ft-dock';
    const child = document.createElement('button');
    inside.append(child);
    document.body.append(outside, inside);
    expect(a.isDockChord?.(key({ code: 'KeyJ', ctrlKey: true }, outside))).toBe(false);
    expect(a.isDockChord?.(key({ code: 'KeyJ', ctrlKey: true }, child))).toBe(true);
    document.body.innerHTML = '';
  });

  it('lets Ctrl+Shift+P and Ctrl+Shift+backquote pass through to the page', () => {
    const a = formpromoDock(host());
    expect(a.passKey?.(key({ code: 'KeyP', ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(a.passKey?.(key({ code: 'Backquote', ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(a.passKey?.(key({ code: 'KeyP', ctrlKey: true }))).toBe(false);
    expect(a.passKey?.(key({ code: 'KeyP', ctrlKey: true, shiftKey: true, altKey: true }))).toBe(false);
    expect(a.passKey?.(key({ code: 'KeyX', ctrlKey: true, shiftKey: true }))).toBe(false);
  });

  it('labels the chord for the platform', async () => {
    expect(formpromoDock(host()).chordLabel?.()).toBe('Ctrl+J');
    vi.resetModules();
    vi.stubGlobal('navigator', { platform: 'MacIntel', userAgent: 'Mac' });
    const mac = await import('@src/dock-adapter');
    const a = mac.formpromoDock(host());
    expect(a.chordLabel?.()).toBe('Cmd+J');
    expect(a.isDockChord?.(key({ code: 'KeyJ', metaKey: true }))).toBe(true);
    expect(a.isDockChord?.(key({ code: 'KeyJ', ctrlKey: true }))).toBe(false);
  });

  it('offers terminal tabs only when the terminal is on', () => {
    expect(formpromoDock(host({ terminalOn: () => false })).tabs().builtin).toEqual([]);
    const on = formpromoDock(host()).tabs().builtin;
    expect(on).toEqual(expect.arrayContaining(['shell', 'claude', 'codex', 'cursor', 'antigravity', 'grok']));
  });

  it('passes first run and settings through to the host', () => {
    const openSettings = vi.fn();
    const a = formpromoDock(host({ firstRun: () => true, openSettings }));
    expect(a.firstRun?.()).toBe(true);
    a.openSettings?.();
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it('sends the local header with key requests', () => {
    expect(formpromoDock(host()).keyHeaders?.()).toEqual({ 'x-formpromo-local': '1' });
  });
});

describe('formpromoDock errors', () => {
  const a = formpromoDock(host());
  const kind = (e: unknown) => a.errors.kind?.(e);

  it('maps engine statuses to dock error kinds', () => {
    expect(kind(new RpcFailure('x', 403))).toBe('refused');
    expect(kind(new RpcFailure('x', 409))).toBe('notInstalled');
    expect(kind(new RpcFailure('x', 424))).toBeNull();
    expect(kind(new RpcFailure('x', 404))).toBe('oldEngine');
    expect(kind(new RpcFailure('x', 405))).toBe('oldEngine');
    for (const s of [0, 502, 503, 504]) expect(kind(new RpcFailure('x', s))).toBe('unreachable');
    expect(kind(new RpcFailure('x', 500))).toBeNull();
    expect(kind(new RpcFailure('x', 400))).toBeNull();
  });

  it('treats a network type error as unreachable and other errors as unknown', () => {
    expect(kind(new TypeError('Failed to fetch'))).toBe('unreachable');
    expect(kind(new Error('plain'))).toBeNull();
    expect(kind('text')).toBeNull();
  });

  it('shows only engine messages', () => {
    expect(a.errors.message(new RpcFailure('engine said no', 409))).toBe('engine said no');
    expect(a.errors.message(new Error('internal'))).toBeNull();
  });
});

describe('formpromoDock terminal list', () => {
  it('maps engine terminals and defaults title, kind and alive', async () => {
    queue(json({ terminals: [{ id: 'a' }, { id: 'b', title: 'Mine', kind: 'codex', alive: false }, { id: 'c', kind: 'nonsense' }] }));
    const list = await formpromoDock(host()).terminal.list();
    expect(list.map((t) => [t.id, t.title, t.kind, t.alive])).toEqual([['a', 'shell', 'shell', true], ['b', 'Mine', 'codex', false], ['c', 'shell', 'shell', true]]);
    expect(sent(0).path).toBe('/api/terminal');
  });

  it('reads the older sessions field and an empty reply', async () => {
    queue(json({ sessions: [{ id: 's' }] }), json({}));
    const a = formpromoDock(host());
    expect((await a.terminal.list()).map((t) => t.id)).toEqual(['s']);
    expect(await a.terminal.list()).toEqual([]);
  });

  it('shows agent opened terminals as read only agent kind with who opened them', async () => {
    queue(json({ terminals: [{ id: 'x', owner: 'agent:zed', kind: 'shell' }] }));
    const [t] = await formpromoDock(host()).terminal.list();
    expect(t?.kind).toBe('agent');
    expect(t?.tip).toContain('zed');
  });

  it('prefers the engine tip and status and falls back to a folder hint', async () => {
    queue(json({ terminals: [{ id: 'x', tip: 'engine tip', status: 'busy' }, { id: 'y' }] }));
    const [x, y] = await formpromoDock(host({ folder: () => '/work/promo' })).terminal.list();
    expect(x).toMatchObject({ tip: 'engine tip', status: 'busy' });
    expect(y?.tip).toContain('/work/promo');
    expect(y).not.toHaveProperty('status');
  });

  it('gives no tip when there is no folder and nothing from the engine', async () => {
    queue(json({ terminals: [{ id: 'y' }] }));
    const [y] = await formpromoDock(host()).terminal.list();
    expect(y).not.toHaveProperty('tip');
  });

  it('ignores non string tip and status values', async () => {
    queue(json({ terminals: [{ id: 'y', tip: 5, status: {} }] }));
    const [y] = await formpromoDock(host()).terminal.list();
    expect(y).not.toHaveProperty('status');
    expect(y).not.toHaveProperty('tip');
  });
});

describe('formpromoDock terminal open', () => {
  const ok = (extra: Record<string, unknown> = {}) => json({ id: 't1', ...extra });
  const opts = { cols: 80, rows: 24 };

  it('opens a shell through the terminal endpoint with its size', async () => {
    queue(ok());
    const t = await formpromoDock(host()).terminal.open('shell', opts);
    expect(sent(0)).toMatchObject({ path: '/api/terminal', method: 'POST', body: { kind: 'shell', cols: 80, rows: 24 } });
    expect(t.id).toBe('t1');
  });

  it('opens claude through its own endpoint with the context as the prompt', async () => {
    queue(ok());
    await formpromoDock(host({ context: () => 'kit acme' })).terminal.open('claude', opts);
    expect(sent(0)).toMatchObject({ path: '/api/agent/claude/open', body: { cols: 80, rows: 24, prompt: 'kit acme' } });
  });

  it('appends the context to a typed prompt', async () => {
    queue(ok());
    await formpromoDock(host({ context: () => 'kit acme' })).terminal.open('claude', { ...opts, prompt: 'make a cutdown' });
    expect((sent(0).body as { prompt: string }).prompt).toBe('make a cutdown (kit acme)');
  });

  it('sends a typed prompt unchanged when there is no context', async () => {
    queue(ok());
    await formpromoDock(host()).terminal.open('claude', { ...opts, prompt: 'hello' });
    expect((sent(0).body as { prompt: string }).prompt).toBe('hello');
  });

  it('resumes a session without adding the context and sends no prompt', async () => {
    queue(ok());
    await formpromoDock(host({ context: () => 'kit acme' })).terminal.open('claude', { ...opts, resume: 'sess-1' });
    const body = sent(0).body as Record<string, unknown>;
    expect(body.resume).toBe('sess-1');
    expect(body).not.toHaveProperty('prompt');
  });

  it('sends neither prompt nor resume when there is nothing to say', async () => {
    queue(ok());
    await formpromoDock(host()).terminal.open('claude', opts);
    expect(sent(0).body).toEqual({ cols: 80, rows: 24 });
  });

  it('opens other programs through their endpoint', async () => {
    queue(ok());
    await formpromoDock(host()).terminal.open('codex', opts);
    expect(sent(0)).toMatchObject({ path: '/api/agent/codex/open', body: { cols: 80, rows: 24 } });
  });

  it('falls back to a plain terminal of that kind when the engine has no endpoint for it', async () => {
    queue(json({ detail: 'nf' }, 404), ok());
    await formpromoDock(host()).terminal.open('cursor', opts);
    expect(sent(1)).toMatchObject({ path: '/api/terminal', body: { kind: 'cursor', cols: 80, rows: 24 } });
    queue(json({ detail: 'nope' }, 405), ok());
    await formpromoDock(host()).terminal.open('antigravity', opts);
    expect(sent(3)).toMatchObject({ path: '/api/terminal', body: { kind: 'antigravity' } });
  });

  it('does not fall back on other failures', async () => {
    queue(json({ detail: 'not installed' }, 409));
    await expect(formpromoDock(host()).terminal.open('codex', opts)).rejects.toThrow('not installed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('formpromoDock terminal control', () => {
  it('restarts a terminal by encoded id', async () => {
    queue(json({}));
    await formpromoDock(host()).terminal.restart?.('a b');
    expect(sent(0)).toMatchObject({ path: '/api/terminal/a%20b/restart', method: 'POST', body: {} });
  });

  it('closes a terminal and treats an already missing one as closed', async () => {
    const a = formpromoDock(host());
    queue(json({}));
    await a.terminal.close('t1');
    expect(sent(0)).toMatchObject({ path: '/api/terminal/t1', method: 'DELETE' });
    queue(json({ detail: 'gone' }, 404));
    await expect(a.terminal.close('t1')).resolves.toBeUndefined();
  });

  it('rethrows other close failures', async () => {
    queue(json({ detail: 'busy' }, 500));
    await expect(formpromoDock(host()).terminal.close('t1')).rejects.toThrow('busy');
  });
});

describe('formpromoDock agent status', () => {
  it('maps each known program and normalises odd values', async () => {
    queue(json({
      claude: { installed: true, version: '2.0', install: 'npm i', signedIn: true },
      codex: { installed: false, version: 5, install: 'brew', signedIn: 'maybe', said: 'not found' },
      cursor: { installed: 'yes' },
      other: { installed: true },
    }));
    const out = await formpromoDock(host()).agentStatus();
    expect(out?.claude).toEqual({ installed: true, version: '2.0', install: 'npm i', signedIn: true });
    expect(out?.codex).toEqual({ installed: false, version: null, install: 'brew', signedIn: null, note: 'not found' });
    expect(out?.cursor).toMatchObject({ installed: false, version: null, install: '' });
    expect(out).not.toHaveProperty('other');
    expect(out).not.toHaveProperty('antigravity');
  });

  it('drops the note for an installed program', async () => {
    queue(json({ claude: { installed: true, said: 'fine' } }));
    expect((await formpromoDock(host()).agentStatus())?.claude).not.toHaveProperty('note');
  });

  it('leaves a missing program to the dock sentence and keeps the note for one that does not start', async () => {
    queue(json({
      codex: { installed: false, finding: 'missing', install: 'npm i -g x', said: 'Codex was not found. Looked in: PATH (/usr/bin); ~/.local/bin. Install it with: npm i -g x.' },
      cursor: { installed: false, finding: 'broken', install: 'curl y', said: 'Cursor was found at /opt/c but does not start: denied.' },
    }));
    const out = await formpromoDock(host()).agentStatus();
    expect(out?.codex).toEqual({ installed: false, version: null, install: 'npm i -g x', signedIn: null });
    expect(out?.cursor?.note).toBe('Cursor was found at /opt/c but does not start: denied.');
  });

  it('asks the older claude only endpoint when the general one is missing', async () => {
    queue(json({ detail: 'x' }, 404), json({ installed: true, version: '1', install: '', signedIn: false }));
    const out = await formpromoDock(host()).agentStatus();
    expect(sent(1).path).toBe('/api/agent/claude/status');
    expect(out).toEqual({ claude: { installed: true, version: '1', install: '', signedIn: false } });
  });

  it('returns null when the engine is down or the fallback fails', async () => {
    queue(json({ detail: 'x' }, 500));
    expect(await formpromoDock(host()).agentStatus()).toBeNull();
    queue(json({ detail: 'x' }, 405), json({ detail: 'x' }, 500));
    expect(await formpromoDock(host()).agentStatus()).toBeNull();
    queue(new TypeError('offline'));
    expect(await formpromoDock(host()).agentStatus()).toBeNull();
  });
});

describe('formpromoDock terminal channel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    installSocket();
    window.happyDOM.setURL('http://127.0.0.1:8350/');
  });

  const frame = (s: string): unknown => JSON.parse(s);
  const exitFrame = (code: unknown): ArrayBuffer => new TextEncoder().encode(JSON.stringify({ type: 'exit', code })).buffer as ArrayBuffer;

  it('connects to the stream of the encoded terminal id', async () => {
    await formpromoDock(host()).terminal.channel('a b');
    expect(FakeSocket.last().url).toBe('ws://127.0.0.1:8350/api/terminal/a%20b/stream');
    expect(FakeSocket.last().binaryType).toBe('arraybuffer');
  });

  it('queues input and resize frames until the socket opens, then sends them in order', async () => {
    const ch = await formpromoDock(host()).terminal.channel('t');
    ch.send('ls\n');
    ch.resize(100, 30);
    expect(FakeSocket.last().sent).toEqual([]);
    FakeSocket.last().readyState = 1;
    FakeSocket.last().open();
    expect(FakeSocket.last().sent.map(frame)).toEqual([{ type: 'input', data: 'ls\n' }, { type: 'resize', cols: 100, rows: 30 }]);
    ch.send('x');
    expect(frame(FakeSocket.last().sent[2] ?? '')).toEqual({ type: 'input', data: 'x' });
  });

  it('passes text frames to the data handler', async () => {
    const ch = await formpromoDock(host()).terminal.channel('t');
    const data = vi.fn();
    ch.onData(data);
    FakeSocket.last().message('hello');
    expect(data).toHaveBeenCalledWith('hello');
  });

  it('reports an exit frame with its code and clears the status on new output', async () => {
    const ch = await formpromoDock(host()).terminal.channel('t');
    const exit = vi.fn();
    const status = vi.fn();
    ch.onExit(exit);
    ch.onStatus?.(status);
    FakeSocket.last().message(exitFrame(3));
    expect(exit).toHaveBeenCalledTimes(1);
    expect(status.mock.calls[0]?.[0]).toContain('3');
    FakeSocket.last().message('again');
    expect(status).toHaveBeenLastCalledWith('');
  });

  it('ignores binary frames that are not exit frames or not json', async () => {
    const ch = await formpromoDock(host()).terminal.channel('t');
    const exit = vi.fn();
    ch.onExit(exit);
    FakeSocket.last().message(new TextEncoder().encode('{"type":"other"}').buffer);
    FakeSocket.last().message(new TextEncoder().encode('garbage').buffer);
    expect(exit).not.toHaveBeenCalled();
  });

  it('an exit frame without a numeric code still ends without a status line', async () => {
    const ch = await formpromoDock(host()).terminal.channel('t');
    const exit = vi.fn();
    const status = vi.fn();
    ch.onExit(exit);
    ch.onStatus?.(status);
    FakeSocket.last().message(exitFrame('x'));
    expect(exit).toHaveBeenCalledTimes(1);
    expect(status).not.toHaveBeenCalled();
  });

  it('reconnects with growing delays, resets the screen and clears the status on reopen', async () => {
    const ch = await formpromoDock(host()).terminal.channel('t');
    const data = vi.fn();
    const status = vi.fn();
    ch.onData(data);
    ch.onStatus?.(status);
    FakeSocket.last().open();
    FakeSocket.last().drop(1006);
    expect(status).toHaveBeenLastCalledWith(expect.stringContaining('Reconnect'));
    vi.advanceTimersByTime(499);
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.last().open();
    expect(data).toHaveBeenCalledWith('\x1bc');
    expect(status).toHaveBeenLastCalledWith('');
  });

  it('gives up after four reconnect attempts and reports the channel closed', async () => {
    const ch = await formpromoDock(host()).terminal.channel('t');
    const closed = vi.fn();
    ch.onClose?.(closed);
    const delays: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const n = FakeSocket.all.length;
      FakeSocket.last().drop(1006);
      let waited = 0;
      while (FakeSocket.all.length === n) {
        vi.advanceTimersByTime(50);
        waited += 50;
      }
      delays.push(waited);
    }
    expect(delays).toEqual([500, 1000, 2000, 4000]);
    expect(closed).not.toHaveBeenCalled();
    FakeSocket.last().drop(1006);
    expect(closed).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.all).toHaveLength(5);
  });

  it('stops at once on the refusal codes', async () => {
    for (const code of [4403, 4404, 4429]) {
      FakeSocket.reset();
      const ch = await formpromoDock(host()).terminal.channel('t');
      const closed = vi.fn();
      ch.onClose?.(closed);
      FakeSocket.last().drop(code);
      expect(closed).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(10000);
      expect(FakeSocket.all).toHaveLength(1);
    }
  });

  it('close ends the channel for good and drops later input', async () => {
    const ch = await formpromoDock(host()).terminal.channel('t');
    FakeSocket.last().readyState = 1;
    FakeSocket.last().open();
    ch.close();
    expect(FakeSocket.last().readyState).toBe(3);
    ch.send('late');
    expect(FakeSocket.last().sent).toEqual([]);
    FakeSocket.last().drop(1006);
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.all).toHaveLength(1);
  });
});
