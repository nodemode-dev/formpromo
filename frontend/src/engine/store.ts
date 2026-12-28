import { Client, RpcFailure, onChanged, type ServerEvent } from './client';
import { Emitter } from './events';
import { JobRegistry, isFinished } from './jobs';
import type { Prefs } from './prefs';
import type {
  ActivityEntry, AgentsState, Aspect, Asset, BootInfo, BuildsInfo, ConsentAsk, Job, Kit, KitCheck, KitRow, OutputStatus,
  PreviewSlice, Selection, Template, TemplateRow, TemplateSection, TermInfo, TermStatus, Workspace,
} from './types';

export type Conn = 'up' | 'down' | 'denied';

export interface State {
  boot: BootInfo | null;
  conn: Conn;
  kits: KitRow[];
  templates: TemplateRow[];
  kitId: string | null;
  kit: Kit | null;
  kitCheck: KitCheck | null;
  kitRevision: string;
  templateId: string | null;
  template: Template | null;
  templateDraft: Template | null;
  dirty: boolean;
  validation: string[];
  selection: Selection;
  preview: PreviewSlice;
  jobs: Record<string, Job>;
  outputs: OutputStatus[];
  builds: BuildsInfo | null;
  agents: AgentsState;
  workspace: Workspace | null;
  asks: ConsentAsk[];
  terminal: { status: TermStatus | null; sessions: TermInfo[] };
}

export interface StoreEvents {
  boot: State;
  conn: State;
  kits: State;
  templates: State;
  kit: State;
  kitCheck: State;
  template: State;
  draft: State;
  selection: State;
  preview: State;
  jobs: State;
  outputs: State;
  builds: State;
  agents: State;
  activity: State;
  workspace: State;
  asks: State;
  terminal: State;
  error: { scope: string; message: string };
}

type Slice = Exclude<keyof StoreEvents, 'error'>;

const sig = (v: unknown): string => JSON.stringify(v ?? null);
const clone = <T>(v: T): T => (v === null || v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));
const msg = (e: unknown): string => (e instanceof RpcFailure ? e.message : e instanceof Error ? e.message : String(e));

const SLICE_OF: Record<keyof State, Slice> = {
  boot: 'boot', conn: 'conn', kits: 'kits', templates: 'templates', kitId: 'kit', kit: 'kit', kitCheck: 'kitCheck', kitRevision: 'kit',
  templateId: 'template', template: 'template', templateDraft: 'draft', dirty: 'draft', validation: 'draft', selection: 'selection',
  preview: 'preview', jobs: 'jobs', outputs: 'outputs', builds: 'builds', agents: 'agents', workspace: 'workspace', asks: 'asks', terminal: 'terminal',
};

const EMPTY_AGENTS: AgentsState = { policy: 'ask', forced: false, session: [], remembered: [], asking: 0, windows: 0, clients: {}, activity: [] };

export class Store {
  readonly events = new Emitter<StoreEvents>();
  readonly jobs = new JobRegistry();
  state: State = {
    boot: null,
    conn: 'down',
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
    validation: [],
    selection: { cut: null, aspect: null, track: null },
    preview: { state: 'idle', key: null, result: null, error: null },
    jobs: {},
    outputs: [],
    builds: null,
    agents: EMPTY_AGENTS,
    workspace: null,
    asks: [],
    terminal: { status: null, sessions: [] },
  };

  private readonly sigs: Partial<Record<keyof State, string>> = {};
  private readonly patches = new Map<string, { section: TemplateSection; base: unknown; value: unknown; timer: number; kit: string }>();
  private synced = false;
  private kitSeq = 0;
  private previewSeq = 0;
  private tplSeq = 0;
  private timers = new Map<string, number>();

  constructor(readonly client: Client, readonly prefs: Prefs) {
    this.jobs.events.on('job', () => this.commit('jobs', this.jobs.all(), 'jobs'));
  }

  private commit<K extends keyof State>(key: K, value: State[K], slice: Slice = SLICE_OF[key]): boolean {
    const s = sig(value);
    if (this.sigs[key] === s) return false;
    this.sigs[key] = s;
    this.state = { ...this.state, [key]: value };
    this.events.emit(slice, this.state as never);
    return true;
  }

  private fail(scope: string, e: unknown): void {
    this.events.emit('error', { scope, message: msg(e) });
  }

  private later(key: string, ms: number, fn: () => void): void {
    window.clearTimeout(this.timers.get(key));
    this.timers.set(key, window.setTimeout(fn, ms));
  }

  start(): void {
    const sock = this.client.socket;
    sock.events.on('open', () => {
      this.commit('conn', 'up');
      if (this.synced) void this.resync();
      this.synced = true;
    });
    sock.events.on('close', () => this.commit('conn', 'down'));
    sock.events.on('denied', () => this.commit('conn', 'denied'));
    sock.events.on('fail', (n) => {
      if (n !== 2) return;
      void this.client.get<BootInfo>('/api/boot').then((b) => {
        if (b.window === false) {
          sock.close();
          this.commit('conn', 'denied');
        }
      }, () => undefined);
    });
    sock.events.on('event', (ev) => this.handle(ev));
    onChanged(() => sock.check());
    sock.connect();
  }

  markDenied(): void {
    this.commit('conn', 'denied');
  }

  hydrate(boot: BootInfo): void {
    this.commit('boot', boot);
    this.commit('kits', boot.kits ?? []);
    this.commit('templates', boot.templates ?? []);
    const a = this.state.agents;
    const policy = boot.policy ?? a.policy;
    const windows = boot.windows ?? a.windows;
    if (policy !== a.policy || windows !== a.windows) this.commit('agents', { ...a, policy, windows });
  }

  async resync(): Promise<void> {
    try {
      const boot = await this.client.get<BootInfo>('/api/boot');
      this.hydrate(boot);
    } catch (e) {
      this.fail('boot', e);
    }
    await Promise.all([
      this.state.kitId ? this.refreshKit() : Promise.resolve(),
      this.state.templateId && !this.state.dirty ? this.reloadTemplate() : Promise.resolve(),
      this.refreshOutputs(),
      this.refreshJobs(),
      this.refreshAgents(),
    ]);
  }

  private handle(ev: ServerEvent): void {
    switch (ev.type) {
      case 'state':
        this.applyAgents(ev as unknown as Partial<AgentsState>);
        if (Array.isArray(ev.asking)) {
          const open = new Set((ev.asking as ConsentAsk[]).map((a) => a.id));
          this.commit('asks', this.state.asks.filter((a) => open.has(a.id)));
        }
        break;
      case 'policy':
        this.applyAgents({ policy: ev.policy as AgentsState['policy'], forced: ev.forced as boolean | undefined });
        break;
      case 'kits':
        void this.refreshKits();
        break;
      case 'kit':
        if (!ev.id || ev.id === this.state.kitId) this.later('kit', 150, () => void this.refreshKit());
        else void this.refreshKits();
        break;
      case 'templates':
        void this.refreshTemplates();
        if (this.state.templateId && !this.state.dirty) void this.reloadTemplate();
        break;
      case 'build':
        if (this.state.kitId) this.later('builds', 300, () => void this.refreshBuilds());
        break;
      case 'job':
        if (ev.job) {
          this.jobs.upsert(ev.job as Job);
          if ((ev.job as Job).state === 'done' && this.state.kitId) this.later('builds', 300, () => void this.refreshBuilds());
        }
        break;
      case 'outputs':
        this.later('outputs', 100, () => void this.refreshOutputs());
        break;
      case 'agents':
        void this.refreshAgents();
        break;
      case 'consent': {
        const ask = ev as unknown as ConsentAsk;
        if (!this.state.asks.some((a) => a.id === ask.id)) this.commit('asks', [...this.state.asks, ask]);
        break;
      }
      case 'consent-closed':
        this.commit('asks', this.state.asks.filter((a) => a.id !== ev.id));
        break;
      case 'activity': {
        const entry = (ev.entry ?? ev) as unknown as ActivityEntry;
        const rest = this.state.agents.activity.filter((a) => !(a.at === entry.at && a.client === entry.client && a.tool === entry.tool));
        this.commit('agents', { ...this.state.agents, activity: [...rest, entry].slice(-200) }, 'activity');
        break;
      }
      default:
        break;
    }
  }

  private applyAgents(p: Partial<AgentsState>): void {
    const a = this.state.agents;
    const next: AgentsState = {
      policy: p.policy ?? a.policy,
      forced: p.forced ?? a.forced,
      session: p.session ?? a.session,
      remembered: p.remembered ?? a.remembered,
      asking: p.asking ?? a.asking,
      windows: p.windows ?? a.windows,
      clients: p.clients ?? a.clients,
      activity: p.activity ?? a.activity,
    };
    this.commit('agents', next);
  }

  async refreshKits(): Promise<void> {
    try {
      const r = await this.client.get<{ kits: KitRow[] }>('/api/kits');
      this.commit('kits', r.kits);
      if (this.state.kitId && !r.kits.some((k) => k.id === this.state.kitId)) await this.selectKit(null);
    } catch (e) {
      this.fail('kits', e);
    }
  }

  async refreshTemplates(): Promise<void> {
    try {
      const r = await this.client.get<{ templates: TemplateRow[] }>('/api/templates');
      this.commit('templates', r.templates);
    } catch (e) {
      this.fail('templates', e);
    }
  }

  async selectKit(id: string | null): Promise<void> {
    if (id === this.state.kitId && (id === null || this.state.kit)) return;
    this.flushPatches();
    this.commit('kitId', id);
    this.prefs.set(id ? { kitId: id, recentKits: [id, ...this.prefs.value.recentKits.filter((k) => k !== id)].slice(0, 12) } : { kitId: id });
    if (!id) {
      this.commit('kit', null);
      this.commit('kitCheck', null);
      this.commit('builds', null);
      this.normaliseSelection();
      return;
    }
    await this.refreshKit();
  }

  async refreshKit(): Promise<void> {
    const id = this.state.kitId;
    if (!id) return;
    const seq = ++this.kitSeq;
    try {
      const [kit, check] = await Promise.all([
        this.client.get<Kit>(`/api/kits/${encodeURIComponent(id)}`),
        this.client.get<KitCheck>(`/api/kits/${encodeURIComponent(id)}/check`),
      ]);
      if (seq !== this.kitSeq || id !== this.state.kitId) return;
      let next = kit;
      for (const p of this.patches.values()) if (p.kit === id) next = { ...next, [p.section]: p.value } as Kit;
      this.commit('kitCheck', check);
      this.commit('kit', next);
      this.normaliseSelection();
      void this.refreshBuilds();
    } catch (e) {
      if (seq !== this.kitSeq) return;
      if (e instanceof RpcFailure && e.status === 404) {
        this.commit('kitId', null);
        this.commit('kit', null);
        this.commit('kitCheck', null);
        this.prefs.set({ kitId: null });
        return;
      }
      this.fail('kit', e);
    }
  }

  private refreshCheck(): void {
    this.later('check', 400, () => {
      const id = this.state.kitId;
      if (!id) return;
      void this.client
        .get<KitCheck>(`/api/kits/${encodeURIComponent(id)}/check`)
        .then((c) => {
          if (id === this.state.kitId) this.commit('kitCheck', c);
        })
        .catch(() => undefined);
    });
  }

  async refreshBuilds(): Promise<void> {
    const id = this.state.kitId;
    if (!id) return;
    try {
      const b = await this.client.get<BuildsInfo>(`/api/kits/${encodeURIComponent(id)}/builds`);
      if (id === this.state.kitId) this.commit('builds', b);
    } catch {
      return;
    }
  }

  async createKit(input: { id: string; name: string; product?: string }): Promise<string> {
    await this.client.post('/api/kits', input);
    await this.refreshKits();
    await this.selectKit(input.id);
    return input.id;
  }

  patchSection(section: TemplateSection, value: unknown, delay = 500): void {
    const id = this.state.kitId;
    const kit = this.state.kit;
    if (!id || !kit) return;
    const key = `${id}:${section}`;
    const prev = this.patches.get(key);
    if (prev) window.clearTimeout(prev.timer);
    const current = kit[section] as unknown;
    const merged = Array.isArray(value) || typeof value !== 'object' || value === null || typeof current !== 'object' || current === null || Array.isArray(current)
      ? value
      : { ...(current as object), ...(value as object) };
    this.commit('kit', { ...kit, [section]: merged } as Kit);
    const timer = window.setTimeout(() => void this.flush(key), delay);
    this.patches.set(key, { section, base: prev ? prev.base : current ?? null, value: merged, timer, kit: id });
  }

  flushPatches(): void {
    for (const key of [...this.patches.keys()]) void this.flush(key);
  }

  private async flush(key: string): Promise<void> {
    const p = this.patches.get(key);
    if (!p) return;
    window.clearTimeout(p.timer);
    this.patches.delete(key);
    try {
      const r = await this.client.patch<{ section: string; value: unknown; revision?: string }>(`/api/kits/${encodeURIComponent(p.kit)}/${p.section}`, { value: p.value, base: p.base, merge: false });
      if (p.kit !== this.state.kitId) return;
      if (!this.patches.has(key) && this.state.kit && r.value !== undefined) this.commit('kit', { ...this.state.kit, [p.section]: r.value } as Kit);
      if (r.revision) this.commit('kitRevision', r.revision);
      this.refreshCheck();
    } catch (e) {
      const newer = this.patches.get(key);
      if (newer) newer.base = p.base;
      this.fail(`kit ${p.section}`, e);
      void this.refreshKit();
    }
  }

  async editAsset(assetId: string, patch: Partial<Pick<Asset, 'role' | 'licence' | 'credit' | 'source_url' | 'hints' | 'id'>>): Promise<Asset | null> {
    const id = this.state.kitId;
    if (!id) return null;
    try {
      const a = await this.client.patch<Asset>(`/api/kits/${encodeURIComponent(id)}/assets/${encodeURIComponent(assetId)}`, patch);
      await this.refreshKit();
      return a;
    } catch (e) {
      this.fail('asset', e);
      throw e;
    }
  }

  async removeAsset(assetId: string, files = false): Promise<void> {
    const id = this.state.kitId;
    if (!id) return;
    await this.client.del(`/api/kits/${encodeURIComponent(id)}/assets/${encodeURIComponent(assetId)}?files=${files ? 1 : 0}`);
    await this.refreshKit();
  }

  async addPaths(paths: string[], opts: { licence: string; role?: string; credit?: string; in_place?: boolean }): Promise<unknown> {
    const id = this.state.kitId;
    if (!id) return null;
    const r = await this.client.post(`/api/kits/${encodeURIComponent(id)}/assets/paths`, { paths, ...opts });
    await this.refreshKit();
    return r;
  }

  private normaliseSelection(): void {
    const t = this.state.template;
    const kit = this.state.kit;
    const want = this.prefs.value.selection;
    const cur = this.state.selection;
    const cuts = t?.cuts.map((c) => c.id) ?? [];
    const aspects = t?.aspects ?? [];
    const pick = <T>(candidates: Array<T | null | undefined>, allowed: T[]): T | null => {
      for (const c of candidates) if (c !== null && c !== undefined && allowed.includes(c)) return c;
      return allowed[0] ?? null;
    };
    const cut = pick([cur.cut, want.cut], cuts);
    const tracks = (kit?.music ?? []).filter((m) => !cut || (m.beds ?? {})[cut]).map((m) => m.id);
    const next: Selection = {
      cut,
      aspect: pick<Aspect>([cur.aspect, want.aspect], aspects),
      track: cur.track === '' ? '' : (pick([cur.track, want.track], tracks) ?? ''),
    };
    this.commit('selection', next);
  }

  setSelection(patch: Partial<Selection>): void {
    this.commit('selection', { ...this.state.selection, ...patch });
    if (patch.cut !== undefined && patch.track === undefined) this.normaliseSelection();
    this.prefs.set({ selection: this.state.selection });
  }

  async selectTemplate(id: string | null): Promise<void> {
    this.commit('templateId', id);
    this.prefs.set({ templateId: id });
    if (!id) {
      this.commit('template', null);
      this.commit('templateDraft', null, 'draft');
      this.commit('dirty', false, 'draft');
      this.commit('validation', [], 'draft');
      this.normaliseSelection();
      return;
    }
    await this.reloadTemplate();
  }

  private async reloadTemplate(): Promise<void> {
    const id = this.state.templateId;
    if (!id) return;
    const seq = ++this.tplSeq;
    try {
      const t = await this.client.get<Template>(`/api/templates/${encodeURIComponent(id)}`);
      if (seq !== this.tplSeq || id !== this.state.templateId) return;
      this.commit('template', t);
      if (!this.state.dirty) {
        this.commit('templateDraft', clone(t), 'draft');
        this.commit('validation', [], 'draft');
      }
      this.normaliseSelection();
    } catch (e) {
      if (seq !== this.tplSeq) return;
      if (e instanceof RpcFailure && e.status === 404) {
        this.commit('templateId', null);
        this.commit('template', null);
        this.prefs.set({ templateId: null });
        return;
      }
      this.fail('template', e);
    }
  }

  setDraft(next: Template | ((t: Template) => Template | void)): void {
    const cur = this.state.templateDraft;
    if (!cur) return;
    let draft: Template;
    if (typeof next === 'function') {
      const copy = clone(cur);
      draft = (next(copy) as Template | undefined) ?? copy;
    } else draft = next;
    this.commit('templateDraft', draft, 'draft');
    this.commit('dirty', sig(draft) !== sig(this.state.template), 'draft');
    this.later('validate', 400, () => void this.validateDraft());
  }

  revertDraft(): void {
    if (!this.state.template) return;
    this.commit('templateDraft', clone(this.state.template), 'draft');
    this.commit('dirty', false, 'draft');
    this.commit('validation', [], 'draft');
  }

  async validateDraft(): Promise<string[]> {
    const doc = this.state.templateDraft;
    if (!doc) return [];
    try {
      const r = await this.client.post<{ valid: boolean; errors: string[] }>('/api/templates/validate', { document: doc });
      if (doc === this.state.templateDraft || sig(doc) === sig(this.state.templateDraft)) this.commit('validation', r.errors ?? [], 'draft');
      return r.errors ?? [];
    } catch (e) {
      this.fail('validate', e);
      return [];
    }
  }

  async saveTemplate(): Promise<void> {
    const doc = this.state.templateDraft;
    const id = this.state.templateId;
    if (!doc || !id) return;
    const r = await this.client.put<{ saved: string; document: Template }>(`/api/templates/${encodeURIComponent(id)}`, { document: doc });
    const saved = r.document ?? doc;
    this.commit('template', saved);
    this.commit('templateDraft', clone(saved), 'draft');
    this.commit('dirty', false, 'draft');
    this.commit('validation', [], 'draft');
    await this.refreshTemplates();
  }

  async duplicateTemplate(src: string, id: string, name?: string): Promise<string> {
    await this.client.post(`/api/templates/${encodeURIComponent(src)}/duplicate`, { id, name });
    await this.refreshTemplates();
    await this.selectTemplate(id);
    return id;
  }

  async createTemplate(id: string, name: string): Promise<string> {
    await this.client.post('/api/templates', { id, name });
    await this.refreshTemplates();
    await this.selectTemplate(id);
    return id;
  }

  async deleteTemplate(id: string): Promise<void> {
    await this.client.del(`/api/templates/${encodeURIComponent(id)}`);
    if (this.state.templateId === id) await this.selectTemplate(null);
    await this.refreshTemplates();
  }

  async saveAsTemplate(input: { key: string; id: string; name: string }): Promise<string> {
    const kit = this.state.kitId;
    if (!kit) throw new Error('Pick a kit first');
    const r = await this.client.post<{ created: string; id?: string }>('/api/templates/from-build', { kit, ...input });
    await this.refreshTemplates();
    return r.id ?? input.id;
  }

  async buildPreview(opts: { draft?: boolean } = {}): Promise<void> {
    const { kitId, templateId, selection, templateDraft } = this.state;
    const seq = ++this.previewSeq;
    if (!kitId || !templateId || !selection.cut) {
      this.commit('preview', { state: 'idle', key: null, result: null, error: null });
      return;
    }
    const keep = this.state.preview.result;
    this.commit('preview', { state: 'building', key: this.state.preview.key, result: keep, error: null });
    const body: Record<string, unknown> = { kit: kitId, cut: selection.cut, aspect: selection.aspect, track: selection.track || undefined };
    if (opts.draft && templateDraft) body.document = templateDraft;
    else body.template = templateId;
    try {
      const r = await this.client.post<{ id?: string; job?: string }>('/api/preview', body);
      const jid = r.id ?? r.job;
      if (!jid) throw new Error('the engine did not return a job');
      const job = await this.jobs.wait(jid, () => this.client.get<Job>(`/api/jobs/${encodeURIComponent(jid)}`));
      if (seq !== this.previewSeq) return;
      if (job.state === 'done' && job.result) {
        const result = job.result as unknown as PreviewSlice['result'];
        this.commit('preview', { state: 'ready', key: result?.key ?? null, result, error: null });
      } else {
        this.commit('preview', { state: 'error', key: null, result: keep, error: job.error || job.message || 'The preview did not build' });
      }
    } catch (e) {
      if (seq !== this.previewSeq) return;
      this.commit('preview', { state: 'error', key: null, result: keep, error: msg(e) });
    }
  }

  async refreshJobs(): Promise<void> {
    try {
      const r = await this.client.get<{ jobs: Job[] } | Job[]>('/api/jobs');
      this.jobs.replace(Array.isArray(r) ? r : r.jobs ?? []);
    } catch {
      return;
    }
  }

  async runJob(kind: string, params: Record<string, unknown> = {}): Promise<string> {
    const r = await this.client.post<{ id: string }>('/api/jobs', { kind, params });
    return r.id;
  }

  async cancelJob(id: string): Promise<void> {
    const j = await this.client.post<Job>(`/api/jobs/${encodeURIComponent(id)}/cancel`);
    if (j && j.id) this.jobs.upsert(j);
  }

  async refreshOutputs(): Promise<void> {
    try {
      const r = await this.client.get<{ outputs: OutputStatus[] }>('/api/outputs');
      this.commit('outputs', r.outputs ?? []);
    } catch {
      return;
    }
  }

  async refreshAgents(): Promise<void> {
    try {
      const r = await this.client.get<Partial<AgentsState>>('/api/agent/agents');
      this.applyAgents(r);
    } catch {
      return;
    }
  }

  async refreshWorkspace(): Promise<void> {
    try {
      this.commit('workspace', await this.client.get<Workspace>('/api/agent/workspace'));
    } catch {
      return;
    }
  }

  async installAgents(clients: string[], dry = false): Promise<string[]> {
    const r = await this.client.post<{ said: string[] }>('/api/agent/install', { clients, dry });
    if (!dry) await this.refreshWorkspace();
    return r.said ?? [];
  }

  async setPolicy(policy: AgentsState['policy']): Promise<void> {
    await this.client.post('/api/agent/agents/policy', { policy });
    await this.refreshAgents();
  }

  async forgetAgents(): Promise<void> {
    await this.client.post('/api/agent/agents/forget');
    await this.refreshAgents();
  }

  async answerConsent(id: number, allow: boolean, remember: boolean | 'always' = false): Promise<void> {
    this.commit('asks', this.state.asks.filter((a) => a.id !== id));
    try {
      await this.client.post('/api/agent/agents/consent', { id, allow, remember });
    } catch (e) {
      this.fail('consent', e);
    }
  }

  async refreshTerminal(): Promise<void> {
    try {
      const [status, list] = await Promise.all([
        this.client.get<TermStatus>('/api/terminal/status'),
        this.client.get<{ terminals?: TermInfo[]; sessions?: TermInfo[] } | TermInfo[]>('/api/terminal'),
      ]);
      const sessions = Array.isArray(list) ? list : list.terminals ?? list.sessions ?? [];
      this.commit('terminal', { status, sessions });
    } catch {
      return;
    }
  }

  isFinished(id: string): boolean {
    const j = this.jobs.get(id);
    return !!j && isFinished(j);
  }
}
