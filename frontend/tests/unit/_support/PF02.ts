import { vi } from 'vitest';
import { Emitter } from '@src/engine/events';
import type { StoreEvents } from '@src/engine/store';
import type { AgentsState, Kit, SceneCatalogue, Template } from '@src/engine/types';
import { icon } from '@src/ui/icons';
import type { PanelCtx, PanelDescriptor, PanelHandle } from '@src/ui/panel';

export const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function makeKit(over: Partial<Kit> = {}): Kit {
  return {
    id: 'acme',
    name: 'Acme',
    info: {
      product: { name: 'Acme', by: 'Acme Inc', tagline: 'Do more', url: 'https://acme.test/', licence: 'MIT' },
      claims: [
        { id: 'fast', text: 'It starts fast', source: { kind: 'measurement', ref: 'bench.md' }, status: 'verified' },
        { id: 'free', text: 'It is free', source: { kind: 'doc', ref: 'LICENSE' }, status: 'check' },
        { id: 'old', text: 'It was first', source: { kind: 'owner', ref: 'the founder' }, status: 'cut' },
      ],
      copy: { hook: 'Make it', steps: ['one', 'two'] },
      features: [
        { id: 'feature-1', title: 'Timeline', claim: 'fast', take: 'take-a', cuts: { c15: { bars: 2 } } },
        { id: 'feature-2', title: 'Export', take: 'take-b', cuts: {} },
      ],
      platforms: ['Web'],
      cta: { text: 'Download', url: 'https://acme.test/get' },
    },
    style: { palette: { void: '#000000', text: '#ffffff', accent: '#ff8800' }, type: { display: 'Inter' } },
    assets: [
      { id: 'logo-1', kind: 'logo', path: 'logo.svg', licence: 'CC0', sha256: 'abcdef0123456789' },
      { id: 'take-a', kind: 'take', path: 'a.mp4', licence: 'CC0', role: 'agent-session' },
      { id: 'take-b', kind: 'take', path: 'b.mp4', licence: 'CC0' },
    ],
    music: [],
    targets: [{ id: 'c15-169', cut: 'c15', aspect: '16:9' }],
    ...over,
  };
}

export function makeTemplate(over: Partial<Template> = {}): Template {
  return {
    id: 'mine',
    name: 'Mine',
    origin: 'user',
    version: '1.0.0',
    hosts: ['preview'],
    aspects: ['16:9', '9:16'],
    tags: ['demo'],
    scenes: {
      intro: { type: 'logo-sting', act: 'open', slots: { logo: { role: 'logo' } } },
      body: { type: 'feature-wall', slots: { title: { from: 'info.product.name' } } },
    },
    cuts: [
      { id: 'c15', label: 'Fifteen', seconds: 15, sequence: [{ scene: 'intro', timing: { bars: 2 } }, { scene: 'body', timing: { fill: 1 } }] },
      { id: 'c30', label: 'Thirty', seconds: 30, sequence: [{ scene: 'body', timing: { fill: 2 } }] },
    ],
    ...over,
  };
}

export const emptyAgents = (over: Partial<AgentsState> = {}): AgentsState => ({
  policy: 'ask', forced: false, session: [], remembered: [], asking: 0, windows: 1, clients: {}, activity: [], ...over,
});

export function makeStore(initial: Record<string, unknown> = {}) {
  const events = new Emitter<StoreEvents>();
  const store = {
    events,
    state: {
      boot: null,
      conn: 'up',
      kits: [],
      templates: [],
      kitId: null,
      kit: null,
      kitCheck: null,
      kitRevision: '',
      templateId: null,
      template: null,
      templateDraft: null,
      dirty: false,
      validation: [] as string[],
      selection: { cut: null, aspect: null, track: null },
      preview: { state: 'idle', key: null, result: null, error: null },
      jobs: {},
      outputs: [],
      builds: null,
      agents: emptyAgents(),
      workspace: null,
      asks: [],
      terminal: { status: null, sessions: [] },
      ...initial,
    } as Record<string, any>,
    saved: [] as Array<{ section: string; value: any; delay?: number }>,
    set(patch: Record<string, unknown>, ...names: Array<keyof StoreEvents>): void {
      store.state = { ...store.state, ...patch };
      for (const n of names) events.emit(n, store.state as never);
    },
    patchSection: vi.fn((section: string, value: any, delay?: number) => {
      store.saved.push({ section, value, delay });
      const kit = store.state.kit;
      if (!kit) return;
      const current = kit[section];
      const merged = Array.isArray(value) || typeof value !== 'object' || value === null || typeof current !== 'object' || current === null || Array.isArray(current) ? value : { ...current, ...value };
      store.set({ kit: { ...kit, [section]: merged } }, 'kit');
    }),
    setSelection: vi.fn((patch: Record<string, unknown>) => {
      store.set({ selection: { ...store.state.selection, ...patch } }, 'selection');
    }),
    setDraft: vi.fn((next: any) => {
      const cur = store.state.templateDraft;
      if (!cur) return;
      const copy = clone(cur);
      const draft = typeof next === 'function' ? (next(copy) ?? copy) : next;
      store.set({ templateDraft: draft, dirty: JSON.stringify(draft) !== JSON.stringify(store.state.template) }, 'draft');
    }),
    revertDraft: vi.fn(() => {
      store.set({ templateDraft: clone(store.state.template), dirty: false, validation: [] }, 'draft');
    }),
    validateDraft: vi.fn(async () => store.state.validation as string[]),
    saveTemplate: vi.fn(async () => undefined),
    duplicateTemplate: vi.fn(async () => undefined),
    createTemplate: vi.fn(async () => undefined),
    selectTemplate: vi.fn(async () => undefined),
    setPolicy: vi.fn(async () => undefined),
    installAgents: vi.fn(async (_clients: string[], _dry?: boolean) => ['ok'] as string[]),
    forgetAgents: vi.fn(async () => undefined),
    refreshAgents: vi.fn(async () => undefined),
    refreshWorkspace: vi.fn(async () => undefined),
    jobs: { wait: vi.fn(async () => ({ state: 'done', result: {} })) },
  };
  return store;
}

export type FakeStore = ReturnType<typeof makeStore>;

export function makeCatalog(value: Partial<SceneCatalogue> = {}) {
  const v: SceneCatalogue = { types: {}, roles: ['backdrop', 'logo'], markers: [], hosts: ['preview'], aspects: ['16:9'], ...value };
  return {
    value: v,
    loaded: true,
    events: new Emitter<{ change: SceneCatalogue }>(),
    load: vi.fn(async () => undefined),
    roles: () => v.roles,
    sceneTypes: () => Object.keys(v.types).sort(),
  };
}

export function makeCtx(store: FakeStore, over: Record<string, unknown> = {}) {
  const ctx = {
    store,
    client: { get: vi.fn(async () => ({})), post: vi.fn(async () => ({})) },
    prefs: { get: vi.fn(), set: vi.fn() },
    catalog: makeCatalog(),
    toast: vi.fn(),
    dialogs: { confirm: vi.fn(async () => true), prompt: vi.fn(async () => null), form: vi.fn(async () => null) },
    popup: { below: vi.fn() },
    icons: icon,
    tauri: null,
    go: vi.fn(),
    ...over,
  };
  return ctx as unknown as PanelCtx & typeof ctx;
}

export function mountPanel(descriptor: PanelDescriptor, ctx: PanelCtx): { host: HTMLElement; handle: PanelHandle } {
  const host = document.createElement('div');
  host.innerHTML = '<div data-slot="body"></div>';
  document.body.appendChild(host);
  const handle = descriptor.mount(host, ctx);
  return { host, handle };
}

export function type(input: HTMLInputElement | HTMLTextAreaElement, value: string, event = 'input'): void {
  input.value = value;
  input.dispatchEvent(new Event(event, { bubbles: true }));
}

export function pick(select: HTMLSelectElement, value: string): void {
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

export function click(node: Element): void {
  node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}

export function submit(form: HTMLFormElement): void {
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

export async function flush(): Promise<void> {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
}

export function qs<T extends Element = HTMLElement>(root: ParentNode, sel: string): T {
  const n = root.querySelector(sel);
  if (!n) throw new Error(`missing ${sel}`);
  return n as T;
}

export const qsa = <T extends Element = HTMLElement>(root: ParentNode, sel: string): T[] => Array.from(root.querySelectorAll(sel)) as T[];

export const texts = (root: ParentNode, sel: string): string[] => qsa(root, sel).map((n) => n.textContent ?? '');
