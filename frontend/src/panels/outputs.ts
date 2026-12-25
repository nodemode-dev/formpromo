import '../styles/p-outputs.css';
import { RpcFailure } from '../engine/client';
import { isActive } from '../engine/jobs';
import type { State } from '../engine/store';
import { ASPECTS, type Aspect, type BuildDocument, type EncoderPreset, type EncoderPresets, type Job, type OutputStatus } from '../engine/types';
import { el, escapeHtml, patchList, q, qa, setAttr, setChecked, setClass, setDisabled, setHidden, setText, setTitle, setValue } from '../ui/dom';
import { icon } from '../ui/icons';
import type { PanelCtx, PanelDescriptor } from '../ui/panel';
import { meter, slider, switchControl, type Meter } from '../ui/widgets';
import { signedUrl } from '../engine/signed-url';
import { onAndroid, saveFromLink } from '../ui/android';
import { cancelOnDevice, renderOnDevice } from '../ui/device-film';
import { t } from '../ui/i18n';

type OutName = 'film' | 'formcut' | 'formvfx' | 'formencoder';

interface Spec {
  name: OutName;
  label: string;
  makes: string;
  action: string;
  env: string;
}

const SPECS: Spec[] = [
  { name: 'film', label: 'Film', makes: "the finished MP4, rendered by FormPromo's own film renderer from the takes, with the bed", action: 'Render film', env: '' },
  { name: 'formcut', label: 'FormCut', makes: 'a FormCut project (.fc), written by FormCut', action: 'Export to FormCut', env: 'FORMCUT' },
  { name: 'formvfx', label: 'FormVFX', makes: "a FormVFX project (.fvxproj) with the template's slots as Template Controls, written by FormVFX", action: 'Export to FormVFX', env: 'FORMVFX' },
  { name: 'formencoder', label: 'FormEncoder', makes: 'delivery files, one per kit target, encoded by FormEncoder from FormCut projects and verified', action: 'Encode and deliver', env: 'FORMENCODER' },
];

const PRESETS: Record<string, string> = { '16:9': 'system/youtube-1080p', '9:16': 'system/instagram-reels', '1:1': 'system/instagram-feed-square' };
const ASPECT_TEXT: Record<string, string> = { '886:1920': '9:19' };
const POLL_MS = 5000;
const STORE_KEY = 'formpromo.outputs';

interface Opts {
  film: { blur: number; sfx: boolean; out: string; frames: string };
  formcut: { out: string };
  formvfx: { out: string };
  formencoder: { out: string; timeout: number; presets: Record<string, string>; aspects: Aspect[] | null };
}

const DEFAULT_OPTS: Opts = {
  film: { blur: 4, sfx: true, out: '', frames: '' },
  formcut: { out: '' },
  formvfx: { out: '' },
  formencoder: { out: '', timeout: 3600, presets: {}, aspects: null },
};

function loadOpts(): Opts {
  try {
    const j = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') as Partial<Opts>;
    return {
      film: { ...DEFAULT_OPTS.film, ...(j.film ?? {}) },
      formcut: { ...DEFAULT_OPTS.formcut, ...(j.formcut ?? {}) },
      formvfx: { ...DEFAULT_OPTS.formvfx, ...(j.formvfx ?? {}) },
      formencoder: { ...DEFAULT_OPTS.formencoder, ...(j.formencoder ?? {}), presets: { ...(j.formencoder?.presets ?? {}) } },
    };
  } catch {
    return structuredClone(DEFAULT_OPTS);
  }
}

const SHEET_ROW = (out: string): OutName => (out === 'formvfx' ? 'formvfx' : 'formcut');

function rowOf(j: Job): OutName | null {
  if (j.kind === 'film') return 'film';
  if (j.kind === 'formcut') return 'formcut';
  if (j.kind === 'formvfx') return 'formvfx';
  if (j.kind === 'encode') return 'formencoder';
  if (j.kind === 'contact-sheet') return SHEET_ROW(String(j.params.output ?? 'formcut'));
  return null;
}

const stamp = (j: Job): number => Number((j as unknown as { queued?: number }).queued ?? j.started ?? 0);

function when(at: number | null | undefined): string {
  if (!at) return '';
  const d = new Date(at * 1000);
  const same = d.toDateString() === new Date().toDateString();
  const t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return same ? t : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${t}`;
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

function fileName(p: string): string {
  return p.split(/[\\/]/).pop() || p;
}

const shownFile = (p: string): string => (onAndroid() ? fileName(p) : p);

function copyText(ctx: PanelCtx, text: string): void {
  const done = (): void => ctx.toast('Copied');
  const fallback = (): void => {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    try {
      document.execCommand('copy');
      done();
    } catch {
      ctx.toast('Copy is blocked here', 'error');
    }
    t.remove();
  };
  if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text).then(done, fallback);
  else fallback();
}

interface Row {
  spec: Spec;
  root: HTMLElement;
  chip: HTMLElement;
  meta: HTMLElement;
  fix: HTMLElement;
  exportBtn: HTMLButtonElement;
  sheetBtn: HTMLButtonElement | null;
  cancelBtn: HTMLButtonElement;
  last: HTMLElement;
  lastText: HTMLElement;
  lastWhen: HTMLElement;
  viewBtn: HTMLButtonElement;
  dlLink: HTMLAnchorElement;
  copyBtn: HTMLButtonElement;
  revealBtn: HTMLButtonElement;
  bar: Meter;
  msg: HTMLElement;
  pending: boolean;
  error: string;
  job: Job | undefined;
}

function rowHtml(s: Spec): string {
  const sheet = s.name === 'formcut' || s.name === 'formvfx' ? '<button type="button" class="btn" data-act="sheet" title="Render six frames of the project in the app and show them as one picture">Contact sheet</button>' : '';
  return `<article class="card out-row" data-out="${s.name}">
<header class="out-head">
<span class="out-icon">${icon(s.name, 18)}</span>
<div class="out-title"><h2 class="out-name" title="${escapeHtml(`${s.label}: ${s.makes}`)}">${escapeHtml(s.label)}</h2><p class="out-meta"></p></div>
<span class="chip out-chip">Checking</span>
</header>
<p class="out-fix"></p>
<div class="out-opts">${optsHtml(s.name)}</div>
<div class="out-foot">
<div class="out-actions">
<button type="button" class="btn btn-primary" data-act="export">${escapeHtml(s.action)}</button>
${sheet}
<button type="button" class="btn btn-danger" data-act="cancel" hidden>Cancel</button>
<div class="out-last" hidden>
<span class="out-last-text mono"></span><span class="out-last-when muted"></span>
<button type="button" class="btn btn-sm" data-act="view" hidden>View</button>
<a class="btn btn-sm" data-act="download" title="Download" aria-label="Download" hidden>${icon('download', 14)}<span class="out-dl-text">Download</span></a>
<button type="button" class="icon-btn" data-act="copy" title="Copy the path" aria-label="Copy the path">${icon('copy', 16)}</button>
<button type="button" class="icon-btn" data-act="reveal" title="Show in the folder" aria-label="Show in the folder" hidden>${icon('folderOpen', 16)}</button>
</div>
</div>
<div class="out-progress"></div>
<div class="out-msg-slot"><div class="out-msg" role="status" aria-live="polite" tabindex="-1"></div></div>
</div>
</article>`;
}

function field(label: string, control: string, cls = ''): string {
  return `<div class="field ${cls}"><label>${escapeHtml(label)}</label>${control}</div>`;
}

function optsHtml(name: OutName): string {
  const path = (key: string, ph: string, cls = 'out-f-wide'): string => field('Output', `<input class="input mono" type="text" data-opt="${key}" spellcheck="false" autocomplete="off" placeholder="${escapeHtml(ph)}">`, cls);
  if (name === 'film') {
    return `${field('Motion blur, 1 to 8', '<div data-slot="blur"></div>', 'out-f-blur')}
${field('Sound design', '<div class="out-switch" data-slot="sfx"></div>', 'out-f-sfx')}
${path('out', "A file or folder; default is the kit's builds folder", 'out-f-half')}
${field('Only these frames', '<input class="input mono" type="text" data-opt="frames" spellcheck="false" autocomplete="off" placeholder="0, 120, 600: stills, no video">', 'out-f-half')}`;
  }
  if (name === 'formcut') return path('out', "A .fc file or folder; default is the kit's builds folder");
  if (name === 'formvfx') return path('out', "A .fvxproj file or folder; default is the kit's builds folder");
  const aspects = ASPECTS.map((a) => `<label class="out-aspect" data-aspect="${a}"><input type="checkbox" value="${a}"><span class="out-aspect-name">${escapeHtml(ASPECT_TEXT[a] ?? a)}</span><input class="input mono" type="text" data-preset="${a}" spellcheck="false" autocomplete="off" list="out-presets" placeholder="${escapeHtml(PRESETS[a] ?? 'FormEncoder preset id')}" aria-label="Preset for ${escapeHtml(a)}"></label>`).join('');
  return `<div class="field out-f-wide"><label>Aspects and presets</label><div class="out-aspects">${aspects}</div></div>
${path('out', "A folder; default is the kit's builds/deliver folder", 'out-f-out')}
${field('Wait at most, seconds', '<input class="input tabular" type="text" inputmode="numeric" data-opt="timeout">', 'out-f-timeout')}
<datalist id="out-presets">${Object.values(PRESETS).map((p) => `<option data-key="${p}" value="${p}"></option>`).join('')}</datalist>`;
}

const mount: PanelDescriptor['mount'] = (host, ctx) => {
  const store = ctx.store;
  const slot = host.querySelector<HTMLElement>('[data-slot=body]') ?? host;
  const opts = loadOpts();
  const save = (): void => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(opts));
    } catch {
      return;
    }
  };

  const sumItem = (k: string, label: string): string => `<span class="out-sum-item" data-s="${k}" hidden><span class="out-sum-k">${label}</span><span class="out-sum-v"></span></span>`;
  const root = el(`<div class="out-wrap">
<div class="out-summary card" aria-live="polite">
<span class="out-sum-icon">${icon('outputs', 16)}</span>
<span class="out-sum-lead"></span>
<span class="out-sum-items">${sumItem('kit', 'Kit')}${sumItem('template', 'Template')}${sumItem('cut', 'Cut')}${sumItem('aspect', 'Aspect')}${sumItem('track', 'Track')}</span>
<span class="out-sum-hint muted">Change the cut, aspect and track in the top bar</span>
</div>
<div class="out-rows">${SPECS.map(rowHtml).join('')}</div>
<section class="out-builds">
<div class="card out-list">
<div class="out-sec-head"><h2>Builds in this kit</h2><span class="muted out-builds-count"></span></div>
<div class="out-scroll out-docs"><p class="out-empty muted">No builds in this kit yet. Preview or export a promo and it is listed here.</p></div>
</div>
<div class="card out-list">
<div class="out-sec-head"><h2>Files written</h2><span class="muted out-files-count"></span></div>
<div class="out-scroll out-files"><p class="out-empty muted">Nothing exported from this kit yet.</p></div>
</div>
</section>
</div>`);
  slot.appendChild(root);

  const rows = new Map<OutName, Row>();
  for (const spec of SPECS) {
    const r = q(root, `.out-row[data-out=${spec.name}]`);
    const bar = meter();
    q(r, '.out-progress').appendChild(bar.el);
    const row: Row = {
      spec,
      root: r,
      chip: q(r, '.out-chip'),
      meta: q(r, '.out-meta'),
      fix: q(r, '.out-fix'),
      exportBtn: q<HTMLButtonElement>(r, '[data-act=export]'),
      sheetBtn: r.querySelector<HTMLButtonElement>('[data-act=sheet]'),
      cancelBtn: q<HTMLButtonElement>(r, '[data-act=cancel]'),
      last: q(r, '.out-last'),
      lastText: q(r, '.out-last-text'),
      lastWhen: q(r, '.out-last-when'),
      viewBtn: q<HTMLButtonElement>(r, '[data-act=view]'),
      dlLink: q<HTMLAnchorElement>(r, '[data-act=download]'),
      copyBtn: q<HTMLButtonElement>(r, '[data-act=copy]'),
      revealBtn: q<HTMLButtonElement>(r, '[data-act=reveal]'),
      bar,
      msg: q(r, '.out-msg'),
      pending: false,
      error: '',
      job: undefined,
    };
    rows.set(spec.name, row);
  }

  const blur = slider({ min: 1, max: 8, step: 1, decimals: 0 }, (v) => {
    opts.film.blur = Math.round(v);
    save();
  });
  q(root, '[data-slot=blur]').appendChild(blur.el);
  const sfx = switchControl((on) => {
    opts.film.sfx = on;
    save();
  }, 'Sound design');
  q(root, '[data-slot=sfx]').appendChild(sfx.el);
  if (onAndroid()) for (const row of rows.values()) setHidden(q(row.root, row.spec.name === 'formencoder' ? '.out-f-out' : '.out-opts'), true);

  const input = (name: OutName, key: string): HTMLInputElement => q<HTMLInputElement>(rows.get(name)!.root, `[data-opt=${key}]`);
  const bindText = (name: OutName, key: 'out' | 'frames' | 'timeout'): void => {
    const node = input(name, key);
    node.addEventListener('input', () => {
      const bag = opts[name] as unknown as Record<string, unknown>;
      bag[key] = key === 'timeout' ? Number(node.value.replace(/\D/g, '')) || 0 : node.value;
      save();
    });
  };
  bindText('film', 'out');
  bindText('film', 'frames');
  bindText('formcut', 'out');
  bindText('formvfx', 'out');
  bindText('formencoder', 'out');
  bindText('formencoder', 'timeout');

  const encRow = rows.get('formencoder')!;
  const aspectBoxes = qa<HTMLElement>(encRow.root, '.out-aspect');
  const aspectsNow = (): Aspect[] => checkedAspects(store.state);
  for (const lab of aspectBoxes) {
    const a = lab.dataset.aspect as Aspect;
    q<HTMLInputElement>(lab, 'input[type=checkbox]').addEventListener('change', (e) => {
      const on = (e.target as HTMLInputElement).checked;
      const cur = new Set(aspectsNow());
      if (on) cur.add(a);
      else cur.delete(a);
      opts.formencoder.aspects = ASPECTS.filter((x) => cur.has(x));
      save();
      render();
    });
    q<HTMLInputElement>(lab, 'input[type=text]').addEventListener('input', (e) => {
      const v = (e.target as HTMLInputElement).value.trim();
      if (v) opts.formencoder.presets[a] = v;
      else delete opts.formencoder.presets[a];
      setTitle(e.target as HTMLInputElement, presetNames.get(v) ?? '');
      save();
    });
  }

  const presetList = q<HTMLElement>(encRow.root, '#out-presets');
  let presetNames = new Map<string, string>();
  let presetsFor = '';
  let presetsBusy = false;

  function showPresets(list: EncoderPreset[]): void {
    presetNames = new Map(list.map((p) => [p.id, p.name]));
    patchList(presetList, list, {
      key: (p) => p.id,
      create: () => document.createElement('option'),
      update: (node, p) => {
        setAttr(node, 'value', p.id);
        setAttr(node, 'label', [p.name, p.frameSize && p.frameSize !== 'Match source' ? p.frameSize : ''].filter(Boolean).join(', '));
      },
    });
    for (const lab of aspectBoxes) {
      const field = q<HTMLInputElement>(lab, 'input[type=text]');
      setTitle(field, presetNames.get(field.value.trim()) ?? '');
    }
  }

  function loadPresets(url: string | undefined): void {
    const key = url ?? '';
    if (key === presetsFor || presetsBusy) return;
    presetsBusy = true;
    store.client
      .get<EncoderPresets>('/api/outputs/formencoder/presets')
      .then((r) => {
        presetsFor = r.running ? key : '';
        showPresets(r.running && r.presets.length ? r.presets : Object.values(r.defaults ?? PRESETS).map((id) => ({ id, name: id })));
      })
      .catch(() => {
        presetsFor = '';
      })
      .finally(() => {
        presetsBusy = false;
      });
  }

  function checkedAspects(st: State): Aspect[] {
    const offered = st.template?.aspects ?? [];
    const chosen = opts.formencoder.aspects;
    if (chosen) return chosen.filter((a) => offered.includes(a));
    const fromKit = (st.kit?.targets ?? []).filter((t) => t.cut === st.selection.cut).map((t) => t.aspect).filter((a) => offered.includes(a));
    if (fromKit.length) return ASPECTS.filter((a) => fromKit.includes(a));
    return st.selection.aspect && offered.includes(st.selection.aspect) ? [st.selection.aspect] : [];
  }

  const sumLead = q(root, '.out-sum-lead');
  const sumHint = q(root, '.out-sum-hint');
  const docsBox = q(root, '.out-docs');
  const tableEmpty = q(docsBox, '.out-empty');
  const filesBox = q(root, '.out-files');
  const filesEmpty = q(filesBox, '.out-empty');

  function status(name: OutName): OutputStatus | undefined {
    return store.state.outputs.find((o) => o.name === name);
  }

  function jobFor(st: State, name: OutName): Job | undefined {
    const all = Object.values(st.jobs).filter((j) => rowOf(j) === name);
    const live = all.filter(isActive).sort((a, b) => stamp(b) - stamp(a))[0];
    return live ?? all.sort((a, b) => stamp(b) - stamp(a))[0];
  }

  function reasonOff(row: Row, st: State, forSheet: boolean): string {
    const name = row.spec.name;
    if (!st.kitId) return 'Pick a kit first';
    if (!st.templateId) return 'Pick a template first';
    if (!st.selection.cut) return 'Pick a cut in the top bar';
    if (name !== 'formencoder' && !st.selection.aspect) return 'Pick an aspect in the top bar';
    if (name === 'formencoder' && !aspectsNow().length) return 'Tick at least one aspect';
    const o = status(name);
    if (!o) return 'Checking what is installed';
    if (name === 'film' && !o.available) return o.reason || 'The film renderer is not ready';
    if (name !== 'film' && onAndroid() && o.reason) return o.reason;
    if (name !== 'film' && !o.running && !o.canStart) return `${o.label} is not running and was not found on this computer`;
    if (row.pending) return 'Starting';
    if (name === 'film' && device.busy) return t('The film is rendering on this device');
    if (row.job && isActive(row.job)) return 'A job for this output is already running';
    if (forSheet) {
      const other = Object.values(st.jobs).find((j) => j.kind === 'contact-sheet' && isActive(j));
      if (other) return 'A contact sheet is already being drawn';
    }
    return '';
  }

  function params(name: OutName, st: State): Record<string, unknown> | string {
    const base: Record<string, unknown> = { kit: st.kitId, template: st.templateId, cut: st.selection.cut, track: st.selection.track || undefined };
    if (name !== 'formencoder') base.aspect = st.selection.aspect;
    if (name === 'film') {
      base.blur = opts.film.blur;
      if (!opts.film.sfx) base.sfx = false;
      if (opts.film.out.trim()) base.out = opts.film.out.trim();
      const text = opts.film.frames.trim();
      if (text && !onAndroid()) {
        const list = text.split(/[\s,]+/).filter(Boolean);
        if (!list.every((f) => /^\d+$/.test(f))) return 'Frames are whole numbers separated by commas, for example 0, 120, 600';
        base.frames = list.map(Number);
      }
    } else if (name === 'formcut' || name === 'formvfx') {
      if (opts[name].out.trim()) base.out = opts[name].out.trim();
    } else {
      const aspects = aspectsNow();
      base.aspects = aspects;
      const presets: Record<string, string> = {};
      for (const a of aspects) if (opts.formencoder.presets[a]) presets[a] = opts.formencoder.presets[a];
      if (Object.keys(presets).length) base.presets = presets;
      if (opts.formencoder.out.trim()) base.out = opts.formencoder.out.trim();
      if (opts.formencoder.timeout >= 30) base.timeout = opts.formencoder.timeout;
    }
    return base;
  }

  const sheetWatch = new Set<string>();
  const device = { busy: false, said: '', tone: '', film: '', at: 0 };

  const filmSaid = (name: string, saved: string): string =>
    (saved ? t('Rendered {name} on this device and saved it as {saved}.') : t('Rendered {name} on this device; it was not saved.')).replace('{name}', () => name).replace('{saved}', () => saved);

  async function filmOnDevice(row: Row, body: Record<string, unknown>): Promise<void> {
    device.busy = true;
    device.said = t('Staging the film');
    device.tone = '';
    device.film = '';
    row.error = '';
    row.bar.set(0);
    render();
    try {
      const made = await renderOnDevice(ctx.client, body, (done, total) => {
        row.bar.set(total ? done / total : 0);
        const said = t('Drawing frame {done} of {total} on this device').replace('{done}', String(done)).replace('{total}', String(total));
        setText(row.msg, said);
        device.said = said;
      });
      device.said = made.ok
        ? filmSaid(made.name ?? '', made.saved ?? '')
        : made.said || t('The film did not render');
      device.tone = made.ok ? '' : 'error';
      device.film = made.ok ? made.name ?? '' : '';
      device.at = Date.now() / 1000;
      row.bar.set(made.ok ? 1 : 0);
    } catch (e) {
      device.said = e instanceof Error ? e.message : String(e);
      device.tone = 'error';
    } finally {
      device.busy = false;
      render();
    }
  }

  async function submit(row: Row, kind: string, body: Record<string, unknown>): Promise<void> {
    row.pending = true;
    row.error = '';
    render();
    try {
      const id = await store.runJob(kind, body);
      if (kind === 'contact-sheet') sheetWatch.add(id);
      await store.refreshJobs();
    } catch (e) {
      row.error = e instanceof RpcFailure || e instanceof Error ? e.message : String(e);
    } finally {
      row.pending = false;
      render();
    }
  }

  for (const row of rows.values()) {
    const name = row.spec.name;
    row.exportBtn.addEventListener('click', () => {
      const st = store.state;
      const why = reasonOff(row, st, false);
      if (why) {
        row.error = why;
        render();
        return;
      }
      const body = params(name, st);
      if (typeof body === 'string') {
        row.error = body;
        render();
        return;
      }
      if (name === 'film' && onAndroid()) {
        void filmOnDevice(row, body);
        return;
      }
      void submit(row, name === 'formencoder' ? 'encode' : name, body);
    });
    row.sheetBtn?.addEventListener('click', () => {
      const st = store.state;
      const why = reasonOff(row, st, true);
      if (why) {
        row.error = why;
        render();
        return;
      }
      const body = params(name, st);
      if (typeof body === 'string') return;
      void submit(row, 'contact-sheet', { kit: body.kit, template: body.template, cut: body.cut, track: body.track, aspect: body.aspect, output: name, width: 480 });
    });
    row.cancelBtn.addEventListener('click', () => {
      if (device.busy && name === 'film') {
        cancelOnDevice();
        return;
      }
      if (row.job) void store.cancelJob(row.job.id).catch((e: unknown) => ctx.toast(e instanceof Error ? e.message : String(e), 'error'));
    });
    row.viewBtn.addEventListener('click', () => {
      if (row.job) void openSheet(row.job);
    });
    saveFromLink(row.dlLink, () => (name === 'film' && device.film ? { film: device.film } : row.job ? { job: row.job.id } : null), (made, saved) => {
      if (!made.film || made.film !== device.film) return;
      device.said = filmSaid(made.film, saved);
      render();
    });
    setHidden(row.copyBtn, onAndroid());
    row.copyBtn.addEventListener('click', () => {
      const f = fileOf(row.job) || String(row.job?.result?.stills ?? '');
      if (f) copyText(ctx, f);
    });
    row.revealBtn.addEventListener('click', () => {
      const f = fileOf(row.job) || String(row.job?.result?.stills ?? '');
      if (f) ctx.tauri?.reveal(f);
    });
    row.msg.addEventListener('click', () => setClass(row.msg, 'is-open', !row.msg.classList.contains('is-open')));
  }

  function fileOf(j: Job | undefined): string {
    const r = j?.result ?? {};
    return String((r as Record<string, unknown>).file || (r as Record<string, unknown>).sheet || '');
  }

  async function openSheet(job: Job): Promise<void> {
    const img = new Image();
    img.decoding = 'async';
    img.src = signedUrl(`/api/jobs/${encodeURIComponent(job.id)}/file`);
    img.alt = 'Contact sheet';
    img.className = 'out-sheet';
    try {
      await img.decode();
    } catch {
      ctx.toast('The contact sheet picture could not be loaded', 'error');
      return;
    }
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    img.width = nw;
    img.height = nh;
    const wrap = el('<div class="out-sheet-wrap"></div>');
    wrap.appendChild(img);
    const times = (job.result?.times as number[] | undefined) ?? [];
    const label = times.length ? `Frames at ${times.map((t) => `${t}s`).join(', ')}` : '';
    if (label) wrap.appendChild(el(`<p class="muted out-sheet-note">${escapeHtml(label)}</p>`));
    const which = String(job.params.output ?? 'formcut') === 'formvfx' ? 'FormVFX' : 'FormCut';
    await ctx.dialogs.show({ title: `${which} contact sheet`, width: Math.min(1120, nw + 34), body: wrap, buttons: [{ label: 'Close', value: 'close', kind: 'primary' }] });
  }

  function chipFor(row: Row, o: OutputStatus | undefined, busy: boolean): { text: string; tone: 'ok' | 'warn' | 'info' | 'error' | null } {
    if (!o) return { text: 'Checking', tone: null };
    if (busy) return { text: 'Busy', tone: 'info' };
    if (row.spec.name === 'film') return o.available ? { text: 'Ready', tone: 'ok' } : { text: 'Needs setup', tone: 'warn' };
    if (o.running) return { text: 'Ready', tone: 'ok' };
    if (o.canStart) return { text: 'Starts on demand', tone: 'info' };
    return { text: 'Not found', tone: 'warn' };
  }

  function metaFor(row: Row, o: OutputStatus | undefined): { line: string; fix: string } {
    const s = row.spec;
    if (!o) return { line: 'Looking for it', fix: '' };
    if (s.name === 'film') {
      if (o.available && onAndroid()) return { line: t('Renders on this device: the window draws every frame and FFmpeg encodes the MP4, then the save sheet asks where to keep it'), fix: '' };
      if (o.available) return { line: "Renders here with FormPromo's own renderer, ffmpeg and Chromium", fix: '' };
      return { line: o.reason || 'The film renderer is not ready', fix: (o as unknown as { fix?: string }).fix ?? '' };
    }
    if (onAndroid() && o.reason) return { line: o.reason, fix: '' };
    if (o.running) return { line: `Running; found by ${o.found ?? 'its default port'}${o.version ? `, version ${o.version}` : ''}`, fix: o.url ?? '' };
    if (o.canStart) return { line: `${o.label} is closed; it starts headless when you export`, fix: '' };
    return { line: `${o.label} is not running and was not found on this computer`, fix: `${s.env}_URL names a running one; ${s.env}_ENGINE names the program` };
  }

  function render(): void {
    const st = store.state;
    const t = st.template;
    const ready = !!st.kitId && !!st.templateId;
    const bits: Record<string, string> = {
      kit: st.kit?.name || st.kitId || '',
      template: t?.name || st.templateId || '',
      cut: st.selection.cut || '',
      aspect: st.selection.aspect ? ASPECT_TEXT[st.selection.aspect] ?? st.selection.aspect : '',
      track: st.kit?.music.find((m) => m.id === st.selection.track)?.title || st.selection.track || '',
    };
    setText(sumLead, !st.kitId ? 'Pick a kit and a template to export' : !st.templateId ? 'Pick a template to export' : 'Exporting');
    for (const [k, v] of Object.entries(bits)) {
      const item = q(root, `.out-sum-item[data-s=${k}]`);
      setHidden(item, !ready || !v);
      setText(q(item, '.out-sum-v'), v);
      setTitle(item, v);
    }
    setHidden(sumHint, !ready);

    setValue(input('film', 'out'), opts.film.out);
    setValue(input('film', 'frames'), opts.film.frames);
    setValue(input('formcut', 'out'), opts.formcut.out);
    setValue(input('formvfx', 'out'), opts.formvfx.out);
    setValue(input('formencoder', 'out'), opts.formencoder.out);
    setValue(input('formencoder', 'timeout'), String(opts.formencoder.timeout));
    blur.set(opts.film.blur);
    sfx.set(opts.film.sfx);

    const offered = t?.aspects ?? [];
    const ticked = new Set(aspectsNow());
    for (const lab of aspectBoxes) {
      const a = lab.dataset.aspect as Aspect;
      const off = !offered.includes(a);
      setClass(lab, 'is-off', off);
      const cb = q<HTMLInputElement>(lab, 'input[type=checkbox]');
      setDisabled(cb, off);
      setChecked(cb, ticked.has(a));
      const preset = q<HTMLInputElement>(lab, 'input[type=text]');
      setDisabled(preset, off || !ticked.has(a));
      setValue(preset, opts.formencoder.presets[a] ?? '');
      setTitle(preset, presetNames.get(preset.value.trim()) ?? '');
    }
    const enc = status('formencoder');
    loadPresets(enc?.running ? enc.url : undefined);

    for (const row of rows.values()) {
      const name = row.spec.name;
      const o = status(name);
      const job = jobFor(st, name);
      row.job = job;
      const active = !!job && isActive(job);
      const c = chipFor(row, o, active);
      setText(row.chip, c.text);
      if (c.tone) setAttr(row.chip, 'data-tone', c.tone);
      else setAttr(row.chip, 'data-tone', null);
      if (o?.label) setText(q(row.root, '.out-name'), o.label);
      const m = metaFor(row, o);
      setText(row.meta, m.line);
      setTitle(row.meta, m.line);
      setText(row.fix, m.fix || `Makes ${row.spec.makes}`);
      setTitle(row.fix, m.fix || `Makes ${row.spec.makes}`);
      setClass(row.fix, 'is-fix', !!m.fix);

      const why = reasonOff(row, st, false);
      setAttr(row.exportBtn, 'aria-disabled', why ? 'true' : null);
      setTitle(row.exportBtn, why);
      setClass(row.exportBtn, 'is-off', !!why);
      if (row.sheetBtn) {
        const sw = reasonOff(row, st, true);
        setAttr(row.sheetBtn, 'aria-disabled', sw ? 'true' : null);
        setClass(row.sheetBtn, 'is-off', !!sw);
        setTitle(row.sheetBtn, sw || 'Render six frames of the project in the app and show them as one picture');
      }
      setHidden(row.cancelBtn, !(name === 'film' && (active || device.busy)));

      const isSheet = job?.kind === 'contact-sheet';
      const file = fileOf(job);
      const stills = String(job?.result?.stills ?? '');
      const doneOk = !!job && job.state === 'done';
      const shown = doneOk && !!(file || stills);
      setHidden(row.last, !shown);
      if (shown) {
        setText(row.lastText, file ? shownFile(file) : `Stills in ${shownFile(stills)}`);
        setTitle(row.lastText, shownFile(file || stills));
        setText(row.lastWhen, when(job?.ended));
        setHidden(row.viewBtn, !(isSheet && !!file));
        const dl = !!file && !isSheet;
        setHidden(row.dlLink, !dl);
        if (dl && job) setAttr(row.dlLink, 'href', signedUrl(`/api/jobs/${encodeURIComponent(job.id)}/file`));
        setAttr(row.dlLink, 'download', file ? fileName(file) : null);
        setHidden(row.revealBtn, !ctx.tauri);
      }
      if (name === 'film' && device.film) {
        setHidden(row.last, false);
        setText(row.lastText, device.film);
        setTitle(row.lastText, device.film);
        setText(row.lastWhen, when(device.at));
        setHidden(row.dlLink, false);
        setAttr(row.dlLink, 'href', '#');
      }

      if (!job) {
        row.bar.set(null);
        setClass(row.bar.el, 'is-indeterminate', false);
      } else {
        row.bar.set(active ? job.progress : job.state === 'done' ? 1 : 0);
        setClass(row.bar.el, 'is-indeterminate', active && job.progress === null);
      }
      setClass(row.bar.el, 'is-done', !!job && job.state === 'done');

      let msg = '';
      let tone = '';
      if (row.error) {
        msg = row.error;
        tone = 'error';
      } else if (job) {
        if (job.state === 'error') {
          msg = job.error || job.message || 'The job failed';
          tone = 'error';
        } else if (job.state === 'cancelled') {
          msg = 'Cancelled';
        } else if (active) {
          msg = job.message || (job.state === 'queued' ? 'Waiting to start' : 'Working');
        } else if (job.state === 'done') {
          const notes = (job.result?.notes as string[] | undefined) ?? [];
          const secs = job.started && job.ended ? Math.max(0, Math.round(job.ended - job.started)) : 0;
          const sum = name === 'formencoder' ? encodeSummary(job) : '';
          msg = [secs ? `Finished in ${secs < 90 ? `${secs} s` : `${Math.round(secs / 60)} min`}.` : 'Finished.', sum, ...notes].filter(Boolean).join(' ');
        }
      }
      if (name === 'film' && device.said && !row.error) {
        msg = device.said;
        tone = device.tone;
      }
      setText(row.msg, msg);
      setTitle(row.msg, msg);
      setAttr(row.msg, 'data-tone', tone || null);
    }

    for (const id of [...sheetWatch]) {
      const j = store.jobs.get(id);
      if (!j || isActive(j)) continue;
      sheetWatch.delete(id);
      if (j.state === 'done') void openSheet(j);
    }

    renderBuilds(st);
  }

  function encodeSummary(job: Job): string {
    const r = job.result as { verified?: boolean; targets?: Array<{ files?: Array<{ path?: string }> }> } | null;
    if (!r?.targets) return '';
    const n = r.targets.reduce((a, t) => a + (t.files?.length ?? 0), 0);
    return `${n} ${n === 1 ? 'file' : 'files'}${r.verified ? ', verified' : ', not verified'}.`;
  }

  function renderBuilds(st: State): void {
    const b = st.builds;
    const docs = b?.documents ?? [];
    setText(q(root, '.out-builds-count'), st.kitId ? `${docs.length} ${docs.length === 1 ? 'document' : 'documents'}` : '');
    setHidden(tableEmpty, docs.length > 0);
    patchList<BuildDocument>(docsBox, docs, {
      key: (d) => d.key,
      create: () => {
        const tr = el(`<div class="out-doc"><span class="mono out-c-key"></span><span class="out-c-when tabular muted"></span><button type="button" class="btn btn-sm out-c-act">Save as template</button><span class="out-c-tpl"></span><span class="mono out-c-cut"></span><span class="mono out-c-asp"></span><span class="out-c-trk"></span></div>`);
        q(tr, 'button').addEventListener('click', () => void saveAs(tr.dataset.key ?? ''));
        return tr;
      },
      update: (tr, d) => {
        setText(q(tr, '.out-c-key'), d.key);
        setTitle(q(tr, '.out-c-key'), shownFile(d.path));
        setText(q(tr, '.out-c-tpl'), d.template);
        setText(q(tr, '.out-c-cut'), d.cut);
        setText(q(tr, '.out-c-asp'), d.aspect ? ASPECT_TEXT[d.aspect] ?? d.aspect : '');
        setText(q(tr, '.out-c-trk'), d.track ?? '');
        setText(q(tr, '.out-c-when'), when(d.mtime));
      },
    });

    const files: Array<{ path: string; kind: string }> = [
      ...((b?.projects ?? []) as string[]).map((p) => ({ path: p, kind: p.endsWith('.fvxproj') ? 'FormVFX' : 'FormCut' })),
      ...((b?.sheets ?? []) as string[]).map((p) => ({ path: p, kind: 'Sheet' })),
      ...((b?.deliver ?? []) as string[]).map((p) => ({ path: p, kind: 'Delivered' })),
    ];
    setText(q(root, '.out-files-count'), st.kitId ? `${files.length} ${files.length === 1 ? 'file' : 'files'}` : '');
    setHidden(filesEmpty, files.length > 0);
    patchList(filesBox, files, {
      key: (f) => f.path,
      create: () => {
        const d = el(`<div class="out-file"><span class="chip"></span><span class="out-file-name mono"></span><span class="out-file-path muted mono"></span><button type="button" class="icon-btn" title="Copy the path" aria-label="Copy the path">${icon('copy', 16)}</button></div>`);
        q(d, 'button').addEventListener('click', () => copyText(ctx, d.dataset.key ?? ''));
        setHidden(q(d, 'button'), onAndroid());
        setHidden(q(d, '.out-file-path'), onAndroid());
        return d;
      },
      update: (d, f) => {
        setText(q(d, '.chip'), f.kind);
        setText(q(d, '.out-file-name'), fileName(f.path));
        setText(q(d, '.out-file-path'), f.path);
        setTitle(q(d, '.out-file-path'), shownFile(f.path));
      },
    });
  }

  async function saveAs(key: string): Promise<void> {
    const d = store.state.builds?.documents.find((x) => x.key === key);
    if (!d) return;
    const tplName = store.state.templates.find((t) => t.id === d.template)?.name ?? d.template;
    let id = slug(`${d.template}-${d.cut}`);
    let name = `${tplName} (${d.cut})`;
    let problem = '';
    for (;;) {
      const r = await ctx.dialogs.form({
        title: 'Save as template',
        ok: 'Save',
        intro: problem || `Keeps this build's cut (${d.cut}) and aspect (${d.aspect ?? ''}) of ${tplName} as a template of your own. It builds again from this or another kit.`,
        fields: [
          { name: 'name', label: 'Name', value: name, required: true },
          { name: 'id', label: 'Id', value: id, required: true, pattern: /^[a-z0-9][a-z0-9-]{0,63}$/, error: 'Lowercase letters, digits and hyphens' },
        ],
      });
      if (!r) return;
      name = String(r.name);
      id = String(r.id);
      try {
        const made = await store.saveAsTemplate({ key, id, name });
        ctx.toast(`Saved as the template ${made}`, 'ok');
        return;
      } catch (e) {
        problem = e instanceof Error ? e.message : String(e);
      }
    }
  }

  let timer: number | undefined;
  let visible = false;
  const poll = (): void => {
    if (visible && document.visibilityState === 'visible') void store.refreshOutputs();
  };
  const onFocus = (): void => poll();
  window.addEventListener('focus', onFocus);

  const events = ['outputs', 'jobs', 'selection', 'kit', 'template', 'builds', 'conn'] as const;
  const offs = [store.events.on('jobs', () => rows.forEach((r) => {
    const job = jobFor(store.state, r.spec.name);
    if (job && isActive(job)) r.error = '';
  }))];
  offs.push(...events.map((ev) => store.events.on(ev, render)));
  render();

  return {
    shown() {
      visible = true;
      poll();
      void store.refreshBuilds();
      window.clearInterval(timer);
      timer = window.setInterval(poll, POLL_MS);
    },
    hidden() {
      visible = false;
      window.clearInterval(timer);
    },
    dispose() {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      offs.forEach((off) => off());
    },
  };
};

const descriptor: PanelDescriptor = {
  id: 'outputs',
  title: 'Outputs',
  icon: 'outputs',
  order: 70,
  placement: 'page',
  badge: (store) => {
    const n = Object.values(store.state.jobs).filter((j) => isActive(j) && rowOf(j) !== null).length;
    return n ? { text: String(n), tone: 'ok' } : null;
  },
  mount,
};

export default descriptor;
