import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RpcFailure } from '@src/engine/client';
import type { Job, KitRow } from '@src/engine/types';
import { deferred, flush, kitOf, makeStore, templateOf, type Handler } from '../_support/PF01store';

const rows = (...ids: string[]): KitRow[] => ids.map((id) => ({ id, name: id, product: '', assets: 0, claims: 0, path: '' }));
const notFound = (): RpcFailure => new RpcFailure('gone', 404);

const standard = (over: Record<string, unknown> = {}): Handler => (method, path) => {
  const key = `${method} ${path}`;
  if (key in over) {
    const v = over[key];
    if (typeof v === 'function') return (v as () => unknown)();
    if (v instanceof Error) throw v;
    return v;
  }
  if (method === 'GET' && /^\/api\/kits\/[^/]+$/.test(path)) return kitOf(decodeURIComponent(path.split('/')[3] ?? ''));
  if (method === 'GET' && path.endsWith('/check')) return { valid: true, errors: [], notes: [] };
  if (method === 'GET' && path.endsWith('/builds')) return { builds: [] };
  if (method === 'GET' && /^\/api\/templates\/[^/]+$/.test(path)) return templateOf(decodeURIComponent(path.split('/')[3] ?? ''));
  throw new Error(`unhandled ${key}`);
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Store change tracking', () => {
  it('hydrate fills boot, kits and templates and emits each slice once', () => {
    const { store } = makeStore(standard());
    const seen: string[] = [];
    store.events.on('boot', () => seen.push('boot'));
    store.events.on('kits', () => seen.push('kits'));
    store.events.on('templates', () => seen.push('templates'));
    const boot = { app: 'formpromo', kits: rows('a', 'b'), templates: [], window: true } as never;
    store.hydrate(boot);
    store.hydrate(boot);
    expect(store.state.kits.map((k) => k.id)).toEqual(['a', 'b']);
    expect(seen).toEqual(['boot', 'kits', 'templates']);
  });

  it('hydrate tolerates a boot without kits or templates', () => {
    const { store } = makeStore(standard());
    store.hydrate({ app: 'formpromo' } as never);
    expect(store.state.kits).toEqual([]);
    expect(store.state.templates).toEqual([]);
  });

  it('hydrate adopts a changed policy together with the window count', () => {
    const { store } = makeStore(standard());
    store.hydrate({ kits: [], templates: [], policy: 'allow', windows: 2 } as never);
    expect(store.state.agents.policy).toBe('allow');
    expect(store.state.agents.windows).toBe(2);
  });

  it('hydrate adopts the window count when the policy is unchanged', () => {
    const { store } = makeStore(standard());
    store.hydrate({ kits: [], templates: [], policy: 'ask', windows: 2 } as never);
    expect(store.state.agents.policy).toBe('ask');
    expect(store.state.agents.windows).toBe(2);
  });

  it('markDenied sets the connection to denied', () => {
    const { store } = makeStore(standard());
    store.markDenied();
    expect(store.state.conn).toBe('denied');
  });
});

describe('Store kit selection', () => {
  it('loads the kit and its check, remembers it in prefs and moves it to the front of recent kits', async () => {
    const { store, prefs } = makeStore(standard());
    await store.selectKit('a');
    await store.selectKit('b');
    await store.selectKit('a');
    expect(store.state.kitId).toBe('a');
    expect(store.state.kit?.id).toBe('a');
    expect(store.state.kitCheck?.valid).toBe(true);
    expect(prefs.value.kitId).toBe('a');
    expect(prefs.value.recentKits).toEqual(['a', 'b']);
  });

  it('caps recent kits at twelve', async () => {
    const { store, prefs } = makeStore(standard());
    for (let i = 0; i < 15; i += 1) await store.selectKit(`k${i}`);
    expect(prefs.value.recentKits).toHaveLength(12);
    expect(prefs.value.recentKits[0]).toBe('k14');
  });

  it('does not reload a kit that is already open', async () => {
    const { store, calls } = makeStore(standard());
    await store.selectKit('a');
    const n = calls.length;
    await store.selectKit('a');
    expect(calls).toHaveLength(n);
  });

  it('url encodes the kit id in requests', async () => {
    const { store, calls } = makeStore(standard());
    await store.selectKit('a b/c');
    expect(calls.some((c) => c.path === '/api/kits/a%20b%2Fc')).toBe(true);
  });

  it('selecting null clears kit, check and builds and forgets the kit id in prefs', async () => {
    const { store, prefs } = makeStore(standard());
    await store.selectKit('a');
    await store.selectKit(null);
    expect(store.state.kitId).toBeNull();
    expect(store.state.kit).toBeNull();
    expect(store.state.kitCheck).toBeNull();
    expect(store.state.builds).toBeNull();
    expect(prefs.value.kitId).toBeNull();
    expect(prefs.value.recentKits).toEqual(['a']);
  });

  it('drops the selection when the kit no longer exists on the engine', async () => {
    const { store, prefs } = makeStore(standard({ 'GET /api/kits/a': notFound() }));
    await store.selectKit('a');
    expect(store.state.kitId).toBeNull();
    expect(store.state.kit).toBeNull();
    expect(prefs.value.kitId).toBeNull();
  });

  it('reports other load failures through the error event and keeps the kit id', async () => {
    const { store } = makeStore(standard({ 'GET /api/kits/a': new RpcFailure('engine down', 500) }));
    const errors: Array<{ scope: string; message: string }> = [];
    store.events.on('error', (e) => errors.push(e));
    await store.selectKit('a');
    expect(errors).toEqual([{ scope: 'kit', message: 'engine down' }]);
    expect(store.state.kitId).toBe('a');
  });

  it('ignores a slow response for a kit that was replaced meanwhile', async () => {
    const slow = deferred<unknown>();
    const handler = standard({ 'GET /api/kits/a': () => slow.promise });
    const { store } = makeStore(handler);
    const first = store.selectKit('a');
    await flush();
    await store.selectKit('b');
    slow.resolve(kitOf('a'));
    await first;
    expect(store.state.kitId).toBe('b');
    expect(store.state.kit?.id).toBe('b');
  });

  it('refreshKits clears the selection when the open kit vanished from the list', async () => {
    const { store } = makeStore(standard({ 'GET /api/kits': { kits: rows('b') } }));
    await store.selectKit('a');
    await store.refreshKits();
    expect(store.state.kitId).toBeNull();
    expect(store.state.kits.map((k) => k.id)).toEqual(['b']);
  });

  it('createKit posts, refreshes the list and opens the new kit', async () => {
    const { store, calls } = makeStore(standard({ 'POST /api/kits': {}, 'GET /api/kits': { kits: rows('new') } }));
    await expect(store.createKit({ id: 'new', name: 'New' })).resolves.toBe('new');
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ id: 'new', name: 'New' });
    expect(store.state.kitId).toBe('new');
  });
});

describe('Store kit section patches', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  const open = async (over: Record<string, unknown> = {}) => {
    const ctx = makeStore(standard(over));
    await ctx.store.selectKit('k1');
    ctx.calls.length = 0;
    return ctx;
  };

  it('applies a patch to the state at once and sends it after the delay', async () => {
    const { store, calls } = await open({ 'PATCH /api/kits/k1/style': { section: 'style', value: { s: 2, t: 3 }, revision: 'r2' } });
    store.patchSection('style', { s: 2, t: 3 });
    expect(store.state.kit?.style).toEqual({ s: 2, t: 3 });
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(499);
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    const sent = calls.filter((c) => c.method === 'PATCH');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.path).toBe('/api/kits/k1/style');
    expect(sent[0]?.body).toEqual({ value: { s: 2, t: 3 }, base: { s: 1 }, merge: false });
    expect(store.state.kitRevision).toBe('r2');
  });

  it('merges an object patch into the existing section and replaces arrays and scalars', async () => {
    const { store } = await open();
    store.patchSection('info', { b: 2 });
    expect(store.state.kit?.info).toEqual({ a: 1, b: 2 });
    store.patchSection('music', [{ id: 'm' }]);
    expect(store.state.kit?.music).toEqual([{ id: 'm' }]);
    store.patchSection('music', [{ id: 'n' }]);
    expect(store.state.kit?.music).toEqual([{ id: 'n' }]);
    store.patchSection('info', 'flat');
    expect(store.state.kit?.info).toBe('flat');
  });

  it('coalesces rapid patches of one section into a single request with the final value', async () => {
    const { store, calls } = await open({ 'PATCH /api/kits/k1/info': { section: 'info', value: { a: 1, x: 3 } } });
    store.patchSection('info', { x: 1 });
    await vi.advanceTimersByTimeAsync(300);
    store.patchSection('info', { x: 2 });
    await vi.advanceTimersByTimeAsync(300);
    store.patchSection('info', { x: 3 });
    await vi.advanceTimersByTimeAsync(500);
    const sent = calls.filter((c) => c.method === 'PATCH');
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toEqual({ value: { a: 1, x: 3 }, base: { a: 1 }, merge: false });
  });

  it('flushPatches sends pending patches immediately and only once', async () => {
    const { store, calls } = await open({ 'PATCH /api/kits/k1/info': { section: 'info', value: { a: 1, y: 1 } } });
    store.patchSection('info', { y: 1 });
    store.flushPatches();
    await vi.advanceTimersByTimeAsync(2000);
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(1);
  });

  it('does nothing when no kit is open', () => {
    const { store, calls } = makeStore(standard());
    store.patchSection('info', { a: 1 });
    vi.advanceTimersByTime(5000);
    expect(calls).toHaveLength(0);
  });

  it('keeps a pending patch on top of a reload of the kit', async () => {
    const { store } = await open();
    store.patchSection('style', { s: 99 }, 10000);
    await store.refreshKit();
    expect(store.state.kit?.style).toEqual({ s: 99 });
  });

  it('reports a failed save and reloads the kit from the engine', async () => {
    const { store, calls } = await open({ 'PATCH /api/kits/k1/info': new RpcFailure('refused', 422) });
    const errors: string[] = [];
    store.events.on('error', (e) => errors.push(`${e.scope}:${e.message}`));
    store.patchSection('info', { z: 1 });
    await vi.advanceTimersByTimeAsync(500);
    expect(errors).toEqual(['kit info:refused']);
    expect(calls.filter((c) => c.method === 'GET' && c.path === '/api/kits/k1')).toHaveLength(1);
    expect(store.state.kit?.info).toEqual({ a: 1 });
  });

  it('flushes pending patches before switching to another kit', async () => {
    const { store, calls } = await open({ 'PATCH /api/kits/k1/info': { section: 'info', value: { a: 1, q: 1 } } });
    store.patchSection('info', { q: 1 });
    await store.selectKit('k2');
    expect(calls.filter((c) => c.method === 'PATCH' && c.path === '/api/kits/k1/info')).toHaveLength(1);
    expect(store.state.kitId).toBe('k2');
  });

  it('re-checks the kit 400 ms after a successful save', async () => {
    const { store, calls } = await open({ 'PATCH /api/kits/k1/info': { section: 'info', value: { a: 1, w: 1 } } });
    store.patchSection('info', { w: 1 }, 0);
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(399);
    expect(calls.filter((c) => c.path.endsWith('/check'))).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls.filter((c) => c.path.endsWith('/check'))).toHaveLength(1);
  });
});

describe('Store assets', () => {
  it('removeAsset encodes the id, passes the files flag and reloads the kit', async () => {
    const { store, calls } = makeStore(standard({ 'DELETE /api/kits/k1/assets/a%2F1?files=1': {} }));
    await store.selectKit('k1');
    calls.length = 0;
    await store.removeAsset('a/1', true);
    expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/api/kits/k1/assets/a%2F1?files=1' });
    expect(calls.some((c) => c.path === '/api/kits/k1')).toBe(true);
    await store.removeAsset('b').catch(() => undefined);
    expect(calls.some((c) => c.path === '/api/kits/k1/assets/b?files=0')).toBe(true);
  });

  it('asset operations do nothing without an open kit', async () => {
    const { store, calls } = makeStore(standard());
    await store.removeAsset('x');
    await expect(store.editAsset('x', { role: 'logo' })).resolves.toBeNull();
    await expect(store.addPaths(['/a'], { licence: 'CC0' })).resolves.toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('addPaths posts paths with the options and reloads', async () => {
    const { store, calls } = makeStore(standard({ 'POST /api/kits/k1/assets/paths': { added: 1 } }));
    await store.selectKit('k1');
    await expect(store.addPaths(['/a.png'], { licence: 'CC0', role: 'logo' })).resolves.toEqual({ added: 1 });
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.body).toEqual({ paths: ['/a.png'], licence: 'CC0', role: 'logo' });
  });

  it('editAsset reports a failure and rethrows it', async () => {
    const { store } = makeStore(standard({ 'PATCH /api/kits/k1/assets/a1': new RpcFailure('bad role', 422) }));
    await store.selectKit('k1');
    const errors: string[] = [];
    store.events.on('error', (e) => errors.push(e.message));
    await expect(store.editAsset('a1', { role: 'x' })).rejects.toThrow('bad role');
    expect(errors).toEqual(['bad role']);
  });
});

describe('Store templates and selection', () => {
  it('selecting a template loads it, copies it into the draft and picks the first cut and aspect', async () => {
    const { store, prefs } = makeStore(standard());
    await store.selectTemplate('t1');
    expect(store.state.template?.id).toBe('t1');
    expect(store.state.templateDraft).toEqual(store.state.template);
    expect(store.state.templateDraft).not.toBe(store.state.template);
    expect(store.state.dirty).toBe(false);
    expect(store.state.selection).toEqual({ cut: 'main', aspect: '16:9', track: '' });
    expect(prefs.value.templateId).toBe('t1');
  });

  it('keeps a remembered cut and aspect when the template offers them', async () => {
    const { store, prefs } = makeStore(standard());
    prefs.set({ selection: { cut: 'short', aspect: '9:16', track: null } });
    await store.selectTemplate('t1');
    expect(store.state.selection.cut).toBe('short');
    expect(store.state.selection.aspect).toBe('9:16');
  });

  it('falls back to the first cut when the remembered one does not exist', async () => {
    const { store, prefs } = makeStore(standard());
    prefs.set({ selection: { cut: 'gone', aspect: null, track: null } });
    await store.selectTemplate('t1');
    expect(store.state.selection.cut).toBe('main');
  });

  it('offers only tracks that have a bed for the chosen cut', async () => {
    const kit = kitOf('k1', { music: [{ id: 'm1', beds: { main: 'a' } }, { id: 'm2', beds: { short: 'b' } }] as never });
    const { store } = makeStore(standard({ 'GET /api/kits/k1': kit }));
    await store.selectKit('k1');
    await store.selectTemplate('t1');
    expect(store.state.selection.track).toBe('m1');
    store.setSelection({ cut: 'short' });
    expect(store.state.selection).toMatchObject({ cut: 'short', track: 'm2' });
  });

  it('keeps an explicit empty track meaning no music', async () => {
    const kit = kitOf('k1', { music: [{ id: 'm1', beds: { main: 'a' } }] as never });
    const { store } = makeStore(standard({ 'GET /api/kits/k1': kit }));
    await store.selectKit('k1');
    await store.selectTemplate('t1');
    store.setSelection({ track: '' });
    store.setSelection({ cut: 'main' });
    expect(store.state.selection.track).toBe('');
  });

  it('setSelection stores the choice in prefs', async () => {
    const { store, prefs } = makeStore(standard());
    await store.selectTemplate('t1');
    store.setSelection({ aspect: '9:16' });
    expect(prefs.value.selection.aspect).toBe('9:16');
  });

  it('selecting no template clears template, draft, validation and selection', async () => {
    const { store, prefs } = makeStore(standard());
    await store.selectTemplate('t1');
    await store.selectTemplate(null);
    expect(store.state.template).toBeNull();
    expect(store.state.templateDraft).toBeNull();
    expect(store.state.selection).toEqual({ cut: null, aspect: null, track: '' });
    expect(prefs.value.templateId).toBeNull();
  });

  it('forgets a template that is gone from the engine', async () => {
    const { store, prefs } = makeStore(standard({ 'GET /api/templates/t1': notFound() }));
    await store.selectTemplate('t1');
    expect(store.state.templateId).toBeNull();
    expect(prefs.value.templateId).toBeNull();
  });
});

describe('Store template draft', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('marks the draft dirty on change and clean again when it matches the saved template', async () => {
    const { store } = makeStore(standard());
    await store.selectTemplate('t1');
    store.setDraft((d) => {
      d.name = 'changed';
    });
    expect(store.state.dirty).toBe(true);
    expect(store.state.template?.name).toBe('t1');
    store.setDraft((d) => {
      d.name = 't1';
    });
    expect(store.state.dirty).toBe(false);
  });

  it('accepts a replacement document or a function returning one', async () => {
    const { store } = makeStore(standard());
    await store.selectTemplate('t1');
    store.setDraft(templateOf('t1', { name: 'whole' }));
    expect(store.state.templateDraft?.name).toBe('whole');
    store.setDraft((d) => ({ ...d, name: 'returned' }));
    expect(store.state.templateDraft?.name).toBe('returned');
  });

  it('setDraft without an open template does nothing', () => {
    const { store } = makeStore(standard());
    store.setDraft((d) => {
      d.name = 'x';
    });
    expect(store.state.templateDraft).toBeNull();
    expect(store.state.dirty).toBe(false);
  });

  it('validates the draft 400 ms after the last edit and stores the errors', async () => {
    const { store, calls } = makeStore(standard({ 'POST /api/templates/validate': { valid: false, errors: ['cut missing'] } }));
    await store.selectTemplate('t1');
    store.setDraft((d) => {
      d.name = 'a';
    });
    await vi.advanceTimersByTimeAsync(200);
    store.setDraft((d) => {
      d.name = 'b';
    });
    await vi.advanceTimersByTimeAsync(399);
    expect(calls.filter((c) => c.path === '/api/templates/validate')).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    const sent = calls.filter((c) => c.path === '/api/templates/validate');
    expect(sent).toHaveLength(1);
    expect((sent[0]?.body as { document: { name: string } }).document.name).toBe('b');
    expect(store.state.validation).toEqual(['cut missing']);
  });

  it('validateDraft returns an empty list without a draft and on failure', async () => {
    const { store } = makeStore(standard({ 'POST /api/templates/validate': new RpcFailure('x', 500) }));
    await expect(store.validateDraft()).resolves.toEqual([]);
    await store.selectTemplate('t1');
    await expect(store.validateDraft()).resolves.toEqual([]);
  });

  it('revertDraft restores the saved template and clears dirty and validation', async () => {
    const { store } = makeStore(standard());
    await store.selectTemplate('t1');
    store.setDraft((d) => {
      d.name = 'oops';
    });
    store.revertDraft();
    expect(store.state.templateDraft?.name).toBe('t1');
    expect(store.state.dirty).toBe(false);
    expect(store.state.validation).toEqual([]);
  });

  it('saveTemplate puts the draft, adopts the saved document and clears dirty', async () => {
    const saved = templateOf('t1', { name: 'saved by engine' });
    const { store, calls } = makeStore(standard({ 'PUT /api/templates/t1': { saved: 't1', document: saved }, 'GET /api/templates': { templates: [] } }));
    await store.selectTemplate('t1');
    store.setDraft((d) => {
      d.name = 'draft';
    });
    await store.saveTemplate();
    expect((calls.find((c) => c.method === 'PUT')?.body as { document: { name: string } }).document.name).toBe('draft');
    expect(store.state.template?.name).toBe('saved by engine');
    expect(store.state.templateDraft?.name).toBe('saved by engine');
    expect(store.state.dirty).toBe(false);
  });

  it('saveTemplate does nothing without a draft', async () => {
    const { store, calls } = makeStore(standard());
    await store.saveTemplate();
    expect(calls).toHaveLength(0);
  });

  it('deleteTemplate deselects it when it is the open one', async () => {
    const { store } = makeStore(standard({ 'DELETE /api/templates/t1': {}, 'GET /api/templates': { templates: [] } }));
    await store.selectTemplate('t1');
    await store.deleteTemplate('t1');
    expect(store.state.templateId).toBeNull();
  });

  it('deleteTemplate keeps another template open', async () => {
    const { store } = makeStore(standard({ 'DELETE /api/templates/t2': {}, 'GET /api/templates': { templates: [] } }));
    await store.selectTemplate('t1');
    await store.deleteTemplate('t2');
    expect(store.state.templateId).toBe('t1');
  });

  it('createTemplate and duplicateTemplate open the new template and return its id', async () => {
    const { store } = makeStore(standard({ 'POST /api/templates': {}, 'POST /api/templates/t1/duplicate': {}, 'GET /api/templates': { templates: [] } }));
    await expect(store.createTemplate('n1', 'N')).resolves.toBe('n1');
    expect(store.state.templateId).toBe('n1');
    await expect(store.duplicateTemplate('t1', 'n2', 'Copy')).resolves.toBe('n2');
    expect(store.state.templateId).toBe('n2');
  });

  it('saveAsTemplate needs a kit and returns the id the engine chose', async () => {
    const { store, calls } = makeStore(standard({ 'POST /api/templates/from-build': { created: 'x', id: 'engine-id' }, 'GET /api/templates': { templates: [] } }));
    await expect(store.saveAsTemplate({ key: 'k', id: 'i', name: 'n' })).rejects.toThrow('Pick a kit first');
    await store.selectKit('k1');
    await expect(store.saveAsTemplate({ key: 'k', id: 'i', name: 'n' })).resolves.toBe('engine-id');
    expect(calls.find((c) => c.path === '/api/templates/from-build')?.body).toEqual({ kit: 'k1', key: 'k', id: 'i', name: 'n' });
  });
});

describe('Store preview', () => {
  const ready = async (over: Record<string, unknown> = {}) => {
    const ctx = makeStore(standard(over));
    await ctx.store.selectKit('k1');
    await ctx.store.selectTemplate('t1');
    ctx.calls.length = 0;
    return ctx;
  };
  const doneJob = (id: string, result: unknown): Job => ({ id, kind: 'preview', state: 'done', result }) as unknown as Job;

  it('stays idle without a kit, template or cut', async () => {
    const { store, calls } = makeStore(standard());
    await store.buildPreview();
    expect(store.state.preview.state).toBe('idle');
    expect(calls).toHaveLength(0);
  });

  it('requests the preview for the template and waits for the finished job', async () => {
    const result = { key: 'abc', frames: 10 };
    const { store, calls } = await ready({ 'POST /api/preview': { id: 'j1' } });
    const p = store.buildPreview();
    await flush();
    expect(store.state.preview.state).toBe('building');
    store.jobs.upsert(doneJob('j1', result));
    await p;
    expect(calls.find((c) => c.path === '/api/preview')?.body).toEqual({ kit: 'k1', cut: 'main', aspect: '16:9', template: 't1' });
    expect(store.state.preview).toMatchObject({ state: 'ready', key: 'abc', error: null });
  });

  it('sends the draft document instead of the template id when asked and a draft exists', async () => {
    const { store, calls } = await ready({ 'POST /api/preview': { job: 'j2' } });
    const p = store.buildPreview({ draft: true });
    await flush();
    store.jobs.upsert(doneJob('j2', { key: 'k' }));
    await p;
    const body = calls.find((c) => c.path === '/api/preview')?.body as Record<string, unknown>;
    expect(body.document).toBeTruthy();
    expect(body).not.toHaveProperty('template');
  });

  it('includes the chosen track and leaves it out when empty', async () => {
    const kit = kitOf('k1', { music: [{ id: 'm1', beds: { main: 'a' } }] as never });
    const { store, calls } = await ready({ 'GET /api/kits/k1': kit, 'POST /api/preview': { id: 'j3' } });
    store.setSelection({ track: 'm1' });
    const p = store.buildPreview();
    await flush();
    store.jobs.upsert(doneJob('j3', { key: 'k' }));
    await p;
    expect((calls.find((c) => c.path === '/api/preview')?.body as Record<string, unknown>).track).toBe('m1');
  });

  it('shows the job error and keeps the previous result when the job fails', async () => {
    const { store } = await ready({ 'POST /api/preview': { id: 'j4' } });
    const p = store.buildPreview();
    await flush();
    store.jobs.upsert({ id: 'j4', kind: 'preview', state: 'error', error: 'ffmpeg missing' } as unknown as Job);
    await p;
    expect(store.state.preview).toMatchObject({ state: 'error', error: 'ffmpeg missing' });
  });

  it('falls back to the job message and then a generic text', async () => {
    const { store } = await ready({ 'POST /api/preview': { id: 'j5' } });
    let p = store.buildPreview();
    await flush();
    store.jobs.upsert({ id: 'j5', kind: 'preview', state: 'cancelled', message: 'cancelled by user' } as unknown as Job);
    await p;
    expect(store.state.preview.error).toBe('cancelled by user');
    const again = await ready({ 'POST /api/preview': { id: 'j6' } });
    p = again.store.buildPreview();
    await flush();
    again.store.jobs.upsert({ id: 'j6', kind: 'preview', state: 'done', result: null } as unknown as Job);
    await p;
    expect(again.store.state.preview.state).toBe('error');
    expect(again.store.state.preview.error).toBeTruthy();
  });

  it('reports an engine reply without a job id as an error', async () => {
    const { store } = await ready({ 'POST /api/preview': {} });
    await store.buildPreview();
    expect(store.state.preview.state).toBe('error');
  });

  it('reports a rejected request as an error', async () => {
    const { store } = await ready({ 'POST /api/preview': new RpcFailure('no ffmpeg', 424) });
    await store.buildPreview();
    expect(store.state.preview).toMatchObject({ state: 'error', error: 'no ffmpeg' });
  });

  it('lets only the newest preview request decide the final state', async () => {
    const ids = ['old', 'new'];
    const { store } = await ready({ 'POST /api/preview': () => ({ id: ids.shift() }) });
    const first = store.buildPreview();
    await flush();
    const second = store.buildPreview();
    await flush();
    store.jobs.upsert(doneJob('old', { key: 'old-key' }));
    await first;
    expect(store.state.preview.state).toBe('building');
    store.jobs.upsert(doneJob('new', { key: 'new-key' }));
    await second;
    expect(store.state.preview).toMatchObject({ state: 'ready', key: 'new-key' });
  });
});

describe('Store jobs and engine calls', () => {
  it('refreshJobs accepts a bare list or an object with a jobs list', async () => {
    const a = makeStore(standard({ 'GET /api/jobs': [{ id: '1', kind: 'x', state: 'running' }] }));
    await a.store.refreshJobs();
    expect(Object.keys(a.store.state.jobs)).toEqual(['1']);
    const b = makeStore(standard({ 'GET /api/jobs': { jobs: [{ id: '2', kind: 'x', state: 'done' }] } }));
    await b.store.refreshJobs();
    expect(Object.keys(b.store.state.jobs)).toEqual(['2']);
    const c = makeStore(standard({ 'GET /api/jobs': {} }));
    await c.store.refreshJobs();
    expect(c.store.state.jobs).toEqual({});
  });

  it('a job change flows into the jobs slice once per change', () => {
    const { store } = makeStore(standard());
    const seen = vi.fn();
    store.events.on('jobs', seen);
    const j = { id: '1', kind: 'x', state: 'queued' } as unknown as Job;
    store.jobs.upsert(j);
    store.jobs.upsert({ ...j });
    store.jobs.upsert({ ...j, state: 'running' } as Job);
    expect(seen).toHaveBeenCalledTimes(2);
    expect(store.isFinished('1')).toBe(false);
    store.jobs.upsert({ ...j, state: 'done' } as Job);
    expect(store.isFinished('1')).toBe(true);
    expect(store.isFinished('nope')).toBe(false);
  });

  it('runJob posts the kind and params and returns the job id', async () => {
    const { store, calls } = makeStore(standard({ 'POST /api/jobs': { id: 'new-job' } }));
    await expect(store.runJob('render', { q: 1 })).resolves.toBe('new-job');
    expect(calls[0]?.body).toEqual({ kind: 'render', params: { q: 1 } });
    await store.runJob('probe');
    expect(calls[1]?.body).toEqual({ kind: 'probe', params: {} });
  });

  it('cancelJob stores the job the engine returns and encodes the id', async () => {
    const { store, calls } = makeStore(standard({ 'POST /api/jobs/a%20b/cancel': { id: 'a b', kind: 'x', state: 'cancelled' } }));
    await store.cancelJob('a b');
    expect(calls[0]?.path).toBe('/api/jobs/a%20b/cancel');
    expect(store.state.jobs['a b']?.state).toBe('cancelled');
  });

  it('refresh calls swallow failures without an error event', async () => {
    const fail = new RpcFailure('x', 500);
    const { store } = makeStore(standard({ 'GET /api/jobs': fail, 'GET /api/outputs': fail, 'GET /api/agent/agents': fail, 'GET /api/agent/workspace': fail, 'GET /api/terminal/status': fail }));
    const errors = vi.fn();
    store.events.on('error', errors);
    await store.refreshJobs();
    await store.refreshOutputs();
    await store.refreshAgents();
    await store.refreshWorkspace();
    await store.refreshTerminal();
    expect(errors).not.toHaveBeenCalled();
  });

  it('refreshTerminal reads sessions from any of the three list shapes', async () => {
    const status = { 'GET /api/terminal/status': { available: true } };
    const s = [{ id: 't1' }];
    for (const list of [s, { terminals: s }, { sessions: s }]) {
      const { store } = makeStore(standard({ ...status, 'GET /api/terminal': list }));
      await store.refreshTerminal();
      expect(store.state.terminal.sessions).toEqual(s);
    }
  });

  it('installAgents refreshes the workspace only for a real install and returns what was said', async () => {
    const { store, calls } = makeStore(standard({ 'POST /api/agent/install': { said: ['done'] }, 'GET /api/agent/workspace': { path: '/w' } }));
    await expect(store.installAgents(['claude'], true)).resolves.toEqual(['done']);
    expect(calls.some((c) => c.path === '/api/agent/workspace')).toBe(false);
    await store.installAgents(['claude']);
    expect(calls.some((c) => c.path === '/api/agent/workspace')).toBe(true);
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ clients: ['claude'], dry: true });
  });

  it('installAgents returns an empty list when the engine says nothing', async () => {
    const { store } = makeStore(standard({ 'POST /api/agent/install': {}, 'GET /api/agent/workspace': {} }));
    await expect(store.installAgents([])).resolves.toEqual([]);
  });

  it('setPolicy posts the policy and reloads the agent state', async () => {
    const { store, calls } = makeStore(standard({ 'POST /api/agent/agents/policy': {}, 'GET /api/agent/agents': { policy: 'allow' } }));
    await store.setPolicy('allow');
    expect(calls[0]?.body).toEqual({ policy: 'allow' });
    expect(store.state.agents.policy).toBe('allow');
  });

  it('refreshAgents keeps existing fields the engine leaves out', async () => {
    const { store } = makeStore(standard({ 'GET /api/agent/agents': { asking: 3 } }));
    store.hydrate({ kits: [], templates: [], policy: 'allow', windows: 1 } as never);
    await store.refreshAgents();
    expect(store.state.agents).toMatchObject({ policy: 'allow', windows: 1, asking: 3 });
  });
});

describe('Store engine events', () => {
  const started = (over: Record<string, unknown> = {}) => {
    const ctx = makeStore(standard(over));
    ctx.store.start();
    const emit = (ev: Record<string, unknown>): void => ctx.socket.events.emit('event' as never, ev as never);
    const state = (key: string, value?: unknown): void => ctx.socket.events.emit(key as never, value as never);
    return { ...ctx, emit, state };
  };

  it('start connects the socket and follows open, close and denied', () => {
    const { store, socket, state } = started();
    expect(socket.connect).toHaveBeenCalledTimes(1);
    expect(store.state.conn).toBe('down');
    state('open');
    expect(store.state.conn).toBe('up');
    state('close');
    expect(store.state.conn).toBe('down');
    state('denied');
    expect(store.state.conn).toBe('denied');
  });

  it('resyncs from the engine on a reconnect but not on the first open', async () => {
    const { calls, state } = started({ 'GET /api/boot': { kits: [], templates: [] }, 'GET /api/outputs': { outputs: [] }, 'GET /api/jobs': [], 'GET /api/agent/agents': {} });
    state('open');
    await flush();
    expect(calls).toHaveLength(0);
    state('close');
    state('open');
    await flush();
    expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining(['/api/boot', '/api/outputs', '/api/jobs', '/api/agent/agents']));
  });

  it('after the second failed connect it asks the engine and goes denied when this is not a window', async () => {
    const { store, socket, state } = started({ 'GET /api/boot': { window: false } });
    state('fail', 1);
    await flush();
    expect(store.state.conn).toBe('down');
    state('fail', 2);
    await flush();
    expect(socket.close).toHaveBeenCalledTimes(1);
    expect(store.state.conn).toBe('denied');
  });

  it('does not go denied when the engine says this is a window or cannot be asked', async () => {
    const a = started({ 'GET /api/boot': { window: true } });
    a.state('fail', 2);
    await flush();
    expect(a.store.state.conn).toBe('down');
    const b = started({ 'GET /api/boot': new RpcFailure('x', 500) });
    b.state('fail', 2);
    await flush();
    expect(b.store.state.conn).toBe('down');
    expect(b.socket.close).not.toHaveBeenCalled();
  });

  it('policy and state events update the agent state', () => {
    const { store, emit } = started();
    emit({ type: 'policy', policy: 'block', forced: true });
    expect(store.state.agents).toMatchObject({ policy: 'block', forced: true });
    emit({ type: 'state', asking: 2, windows: 1 });
    expect(store.state.agents).toMatchObject({ policy: 'block', asking: 2, windows: 1 });
  });

  it('consent asks are queued once per id and removed when closed', () => {
    const { store, emit } = started();
    emit({ type: 'consent', id: 1, tool: 'a' });
    emit({ type: 'consent', id: 1, tool: 'a' });
    emit({ type: 'consent', id: 2, tool: 'b' });
    expect(store.state.asks.map((a) => a.id)).toEqual([1, 2]);
    emit({ type: 'consent-closed', id: 1 });
    expect(store.state.asks.map((a) => a.id)).toEqual([2]);
    emit({ type: 'consent-closed', id: 99 });
    expect(store.state.asks).toHaveLength(1);
  });

  it('answerConsent removes the ask before the engine answers and posts the choice', async () => {
    const reply = deferred<unknown>();
    const { store, emit, calls } = started({ 'POST /api/agent/agents/consent': () => reply.promise });
    emit({ type: 'consent', id: 5 });
    const p = store.answerConsent(5, true, 'always');
    expect(store.state.asks).toEqual([]);
    reply.resolve({});
    await p;
    expect(calls[0]?.body).toEqual({ id: 5, allow: true, remember: 'always' });
  });

  it('answerConsent reports a failed answer without restoring the ask', async () => {
    const { store, emit } = started({ 'POST /api/agent/agents/consent': new RpcFailure('late', 410) });
    const errors: string[] = [];
    store.events.on('error', (e) => errors.push(`${e.scope}:${e.message}`));
    emit({ type: 'consent', id: 5 });
    await store.answerConsent(5, false);
    expect(errors).toEqual(['consent:late']);
    expect(store.state.asks).toEqual([]);
  });

  it('activity entries replace an identical earlier entry and keep the newest two hundred', () => {
    const { store, emit } = started();
    const entry = { at: 1, client: 'c', tool: 't' };
    emit({ type: 'activity', entry });
    emit({ type: 'activity', entry: { ...entry, extra: 1 } });
    expect(store.state.agents.activity).toHaveLength(1);
    for (let i = 0; i < 250; i += 1) emit({ type: 'activity', entry: { at: 10 + i, client: 'c', tool: 't' } });
    const list = store.state.agents.activity;
    expect(list).toHaveLength(200);
    expect(list[list.length - 1]).toMatchObject({ at: 259 });
  });

  it('activity events without an entry field use the event itself', () => {
    const { store, emit } = started();
    emit({ type: 'activity', at: 7, client: 'x', tool: 'y' });
    expect(store.state.agents.activity[0]).toMatchObject({ at: 7, tool: 'y' });
  });

  it('job events feed the registry and a finished job refreshes builds after 300 ms', async () => {
    vi.useFakeTimers();
    const { store, emit, calls } = started({ 'GET /api/kits/k1/builds': { builds: [] } });
    await store.selectKit('k1');
    calls.length = 0;
    emit({ type: 'job', job: { id: 'j', kind: 'x', state: 'running' } });
    expect(store.jobs.get('j')?.state).toBe('running');
    await vi.advanceTimersByTimeAsync(500);
    expect(calls.filter((c) => c.path.endsWith('/builds'))).toHaveLength(0);
    emit({ type: 'job', job: { id: 'j', kind: 'x', state: 'done' } });
    await vi.advanceTimersByTimeAsync(299);
    expect(calls.filter((c) => c.path.endsWith('/builds'))).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls.filter((c) => c.path.endsWith('/builds'))).toHaveLength(1);
  });

  it('a kit event for another kit refreshes the list instead of the open kit', async () => {
    vi.useFakeTimers();
    const { store, emit, calls } = started({ 'GET /api/kits': { kits: rows('k1', 'other') } });
    await store.selectKit('k1');
    calls.length = 0;
    emit({ type: 'kit', id: 'other' });
    await vi.advanceTimersByTimeAsync(500);
    expect(calls.map((c) => c.path)).toEqual(['/api/kits']);
  });

  it('kit events for the open kit are debounced into one reload', async () => {
    vi.useFakeTimers();
    const { store, emit, calls } = started();
    await store.selectKit('k1');
    calls.length = 0;
    emit({ type: 'kit', id: 'k1' });
    emit({ type: 'kit' });
    emit({ type: 'kit', id: 'k1' });
    await vi.advanceTimersByTimeAsync(149);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls.filter((c) => c.path === '/api/kits/k1')).toHaveLength(1);
  });

  it('a templates event reloads the open template only while the draft is clean', async () => {
    vi.useFakeTimers();
    const { store, emit, calls } = started({ 'GET /api/templates': { templates: [] }, 'POST /api/templates/validate': { errors: [] } });
    await store.selectTemplate('t1');
    calls.length = 0;
    emit({ type: 'templates' });
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.filter((c) => c.path === '/api/templates/t1')).toHaveLength(1);
    store.setDraft((d) => {
      d.name = 'edited';
    });
    calls.length = 0;
    emit({ type: 'templates' });
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.filter((c) => c.path === '/api/templates/t1')).toHaveLength(0);
    expect(store.state.templateDraft?.name).toBe('edited');
  });

  it('outputs events are debounced by 100 ms and unknown events are ignored', async () => {
    vi.useFakeTimers();
    const { emit, calls } = started({ 'GET /api/outputs': { outputs: [{ name: 'o' }] } });
    emit({ type: 'outputs' });
    emit({ type: 'outputs' });
    emit({ type: 'whatever' });
    await vi.advanceTimersByTimeAsync(99);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toHaveLength(1);
  });
});
