import { vi } from 'vitest';
import { Emitter } from '@src/engine/events';
import { icon } from '@src/ui/icons';

export type AnyObj = Record<string, any>;

if (typeof (globalThis as AnyObj).Option !== 'function' || !(() => { try { new (globalThis as AnyObj).Option('a', 'b'); return true; } catch { return false; } })()) {
  (globalThis as AnyObj).Option = function OptionStub(label = '', value = ''): HTMLOptionElement {
    const o = document.createElement('option');
    o.textContent = label;
    o.setAttribute('value', value);
    return o;
  };
}

export const flush = async (n = 4): Promise<void> => {
  for (let i = 0; i < n; i += 1) await Promise.resolve();
};

export function makeKit(over: AnyObj = {}): AnyObj {
  return {
    id: 'acme',
    name: 'Acme',
    info: { product: { name: 'Acme Desk', tagline: 'Plan fast', url: 'acme.test' }, claims: [], features: [] },
    style: { palette: { void: '#000000', text: '#ffffff', accent: '#ff0000' }, type: { display: 'Inter' }, motion: {}, safe_area: {} },
    assets: [],
    music: [],
    targets: [],
    ...over,
  };
}

export function makeTemplate(over: AnyObj = {}): AnyObj {
  return {
    id: 'launch',
    name: 'Launch',
    origin: 'builtin',
    version: '1',
    hosts: ['preview'],
    aspects: ['16:9', '9:16'],
    scenes: {},
    cuts: [{ id: 'c15', seconds: 15, sequence: [] }, { id: 'c30', seconds: 30, sequence: [] }],
    ...over,
  };
}

export function makeAsset(over: AnyObj = {}): AnyObj {
  return { id: 'hero', kind: 'image', path: 'assets/hero.png', licence: 'CC0', sha256: 'abcdef0123456789abcdef', bytes: 2048, ...over };
}

export function makeJob(over: AnyObj = {}): AnyObj {
  return { id: 'j1', kind: 'film', params: {}, state: 'running', progress: 0.5, message: '', started: 100, ended: null, result: null, error: null, ...over };
}

export function makeFakePlayer(): AnyObj {
  const events = new Emitter<AnyObj>();
  const p: AnyObj = {
    events,
    calls: [] as Array<[string, unknown?]>,
    isPlaying: false,
    load: vi.fn(async (r: unknown) => { p.calls.push(['load', r]); }),
    seek: vi.fn((f: number) => { p.calls.push(['seek', f]); }),
    pause: vi.fn(() => { p.isPlaying = false; }),
    playing: () => p.isPlaying,
    setBusy: vi.fn(),
    setAspect: vi.fn(),
    setError: vi.fn(),
    dispose: vi.fn(),
  };
  return p;
}

export function makeStore(initial: AnyObj = {}): AnyObj {
  const events = new Emitter<AnyObj>();
  const store: AnyObj = {
    events,
    jobs: new Map<string, AnyObj>(),
    state: {
      boot: null,
      conn: 'up',
      kits: [],
      templates: [],
      kitId: null,
      kit: null,
      kitCheck: null,
      templateId: null,
      template: null,
      selection: { cut: null, aspect: null, track: null },
      preview: { state: 'idle', key: null, result: null, error: null },
      jobs: {},
      outputs: [],
      builds: null,
      ...initial,
    },
    setSelection: vi.fn(),
    buildPreview: vi.fn(async () => undefined),
    patchSection: vi.fn(),
    selectKit: vi.fn(async () => undefined),
    createKit: vi.fn(async () => undefined),
    removeAsset: vi.fn(async () => undefined),
    refreshKit: vi.fn(async () => undefined),
    refreshJobs: vi.fn(async () => undefined),
    refreshOutputs: vi.fn(async () => undefined),
    refreshBuilds: vi.fn(async () => undefined),
    runJob: vi.fn(async () => 'job-new'),
    cancelJob: vi.fn(async () => undefined),
    saveAsTemplate: vi.fn(async () => 'saved-id'),
    addPaths: vi.fn(async () => undefined),
    set(patch: AnyObj, ...slices: string[]): void {
      store.state = { ...store.state, ...patch };
      if (patch.jobs) {
        store.jobs = new Map(Object.entries(patch.jobs));
      }
      for (const s of slices) events.emit(s, store.state);
    },
    client: {
      get: vi.fn(async () => ({ running: false, presets: [], defaults: {} })),
      patch: vi.fn(async () => ({})),
      post: vi.fn(async () => ({ id: 'cut-job' })),
      upload: vi.fn(),
    },
  };
  return store;
}

export function makeCtx(initial: AnyObj = {}, extra: AnyObj = {}): AnyObj {
  const store = makeStore(initial);
  const prefsEvents = new Emitter<AnyObj>();
  const prefsValue: AnyObj = { licence: '', role: '' };
  const catalogEvents = new Emitter<AnyObj>();
  const ctx: AnyObj = {
    store,
    client: store.client,
    prefs: {
      value: prefsValue,
      events: prefsEvents,
      set: vi.fn((p: AnyObj) => {
        Object.assign(prefsValue, p);
        prefsEvents.emit('change', prefsValue);
      }),
    },
    catalog: { events: catalogEvents, roles: () => ['backdrop', 'logo'], load: vi.fn(async () => undefined) },
    toast: vi.fn(),
    dialogs: { show: vi.fn(async () => 'close'), form: vi.fn(async () => null), confirm: vi.fn(async () => false) },
    popup: { below: vi.fn() },
    icons: icon,
    tauri: null,
    go: vi.fn(),
    ...extra,
  };
  return ctx;
}

export function mountPanel(descriptor: AnyObj, ctx: AnyObj): { host: HTMLElement; handle: AnyObj; root: HTMLElement } {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const handle = descriptor.mount(host, ctx);
  return { host, handle, root: host };
}

export function click(node: Element | null): void {
  if (!node) throw new Error('click target missing');
  node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}

export function type(input: HTMLInputElement | HTMLTextAreaElement, value: string, event = 'input'): void {
  input.value = value;
  input.dispatchEvent(new Event(event, { bubbles: true }));
}

export function pick(select: HTMLSelectElement, value: string): void {
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

export function key(node: Element, k: string): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
  node.dispatchEvent(e);
  return e;
}
