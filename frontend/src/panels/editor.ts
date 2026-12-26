import '../styles/p-editor.css';
import { barSeconds, rulerTicks } from '../engine/timing';
import type { State } from '../engine/store';
import type { Aspect, Asset, Claim, Cut, PreviewResult, Scene, Step, Template } from '../engine/types';
import { ASPECTS } from '../engine/types';
import { el, escapeHtml, patchList, q, qa, setAttr, setClass, setDisabled, setHidden, setHtml, setStyleVar, setText, setTitle, setValue } from '../ui/dom';
import { saveFromLink } from '../ui/android';
import type { PanelCtx, PanelDescriptor, PanelHandle } from '../ui/panel';
import { paramPanel, readableType, type ParamPanel, type SceneParams } from '../ui/param-controls';
import { createPlayer } from '../ui/player';
import { segmented, switchControl, type Segmented, type Switch } from '../ui/widgets';
import { importFlow } from './templates';
import { signedUrl } from '../engine/signed-url';

type J = any;
type Tab = 'template' | 'cut' | 'scene' | 'step';

const TAB_HINTS: Record<Tab, string> = {
  template: 'The name, tags and aspects of the whole template. Pick a scene on the left to change how it looks.',
  cut: 'A cut is one length of the promo. Its steps play in order on the timeline below.',
  scene: 'How the selected scene looks and moves, and what fills it from the kit.',
  step: 'When the selected step plays in this cut, and for how long. Click a lane on the timeline to pick one.',
};

const TYPE_ICONS: Array<[RegExp, string]> = [
  [/wall|grid|bento|family|tiles|logo-grid|name-grid|icon-grid/, 'viewGrid'],
  [/logo|sting|bumper|morph/, 'logo'],
  [/terminal|cli|keycaps/, 'terminal'],
  [/agent|consent|chat/, 'agents'],
  [/quote/, 'quote'],
  [/chart|bar-race|line-growth|kpi|stat|audiogram/, 'audio'],
  [/take|reel|talking|montage|broll|loop|hero|camera/, 'take'],
  [/screenshot|app-|device|platform|micro-ui|frame|zoom/, 'preview'],
  [/list|agenda|changelog|faq|roadmap|milestone|compare|dont|issue/, 'viewList'],
  [/end-|credits|chapter|slide|transition|wipe|exit|boot/, 'film'],
  [/headline|kinetic|keynote|type|statement|title|word|poster|specimen/, 'font'],
  [/card|plan|signup|speaker|maker|event|session|step|use-case/, 'templates'],
  [/map/, 'pin'],
  [/palette/, 'style'],
];

const iconForType = (type: string): string => TYPE_ICONS.find(([re]) => re.test(type))?.[1] ?? 'editor';

const FROM_LABELS: Record<string, string> = {
  'info.product.name': 'Product name',
  'info.product.by': 'Maker',
  'info.product.tagline': 'Tagline',
  'info.product.url': 'Web address',
  'info.product.repository': 'Repository',
  'info.product.licence': 'Licence',
  'info.cta.text': 'Call to action',
  'info.cta.url': 'Call to action link',
  'info.platforms': 'Platforms',
  'info.features.title': 'Feature titles',
  'item.title': "Each item's title",
  'item.sub': "Each item's subtitle",
  'item.id': "Each item's id",
  'item.claim': "Each item's claim",
};

const fromLabel = (path: string): string => {
  if (FROM_LABELS[path]) return FROM_LABELS[path];
  if (path.startsWith('info.copy.')) return `Copy: ${readableType(path.slice(10)).toLowerCase()}`;
  if (path.startsWith('style.palette.')) return `Palette: ${path.slice(14)}`;
  return path;
};

const roleLabel = (role: string): string => (role === 'features.take' ? "Every feature's take" : role === 'item.take' ? "Each item's take" : readableType(role));

const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}...` : s);

const THUMB_KINDS = new Set(['image', 'video', 'logo', 'take', 'still-set']);

function dig(root: unknown, parts: string[]): unknown {
  let v: unknown = root;
  for (const p of parts) {
    if (v === null || typeof v !== 'object') return undefined;
    v = (v as Record<string, unknown>)[p];
  }
  return v;
}

function placeOf(path: string): string {
  const parts = path.split('/');
  if (parts[0] === 'scenes' && parts[1]) {
    const tail = parts[2] === 'slots' && parts[3] ? `, slot ${parts[3]}` : parts[2] === 'params' && parts[3] ? `, setting ${parts[3]}` : parts[2] === 'layouts' && parts[3] ? `, ${parts[3]} settings` : parts[2] ? `, ${parts[2]}` : '';
    return `Scene ${parts[1]}${tail}`;
  }
  if (parts[0] === 'cuts' && parts[1]) {
    const tail = parts[2] === 'sequence' && /^\d+$/.test(parts[3] ?? '') ? `, step ${Number(parts[3]) + 1}` : parts[2] ? `, ${parts[2]}` : '';
    return `Cut ${parts[1]}${tail}`;
  }
  return parts[0] ? readableType(parts[0]) : 'Template';
}

interface DrySpan {
  id: string;
  start: number;
  frames: number;
}

interface DryBuild {
  frames: number;
  fps: number;
  markers: Record<string, number>;
  shots: Array<{ id: string; type: string; start: number; frames: number }>;
}

interface Lane {
  key: string;
  index: number;
  step: Step;
  label: string;
  act: string;
  spans: DrySpan[];
  start: number;
  end: number;
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const REF = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const HOSTS = ['preview', 'formcut', 'formvfx'];
const EACH = [
  { value: '', label: 'One scene' },
  { value: 'info.features', label: 'Each feature' },
  { value: 'info.claims', label: 'Each claim' },
  { value: 'info.platforms', label: 'Each platform' },
];

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function syncOptions(select: HTMLSelectElement, options: Array<{ value: string; label: string }>, value: string): void {
  patchList(select, options, {
    key: (o) => o.value || '__empty',
    create: (o) => new Option(o.label, o.value),
    update: (n, o) => {
      if (n.getAttribute('value') !== o.value) n.setAttribute('value', o.value);
      setText(n, o.label);
    },
  });
  if (select.value !== value && document.activeElement !== select) select.value = value;
}

function actHue(act: string): number {
  let h = 0;
  for (const c of act) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 6;
}

function kindOf(b: J): string {
  if (!b || typeof b !== 'object') return 'none';
  if ('text' in b) return 'text';
  if ('from' in b) return 'from';
  if ('claim' in b) return 'claim';
  if ('role' in b) return 'role';
  return 'none';
}

function mapLanes(cut: Cut | undefined, scenes: Record<string, Scene>, shots: DryBuild['shots']): Lane[] {
  if (!cut) return [];
  const lanes: Lane[] = [];
  let p = 0;
  cut.sequence.forEach((step, index) => {
    const mine: DrySpan[] = [];
    if (!step.each) {
      const s = shots[p];
      if (s && s.id === step.scene) {
        mine.push({ id: s.id, start: s.start, frames: s.frames });
        p += 1;
      }
    } else {
      const types = new Set<string>();
      for (const sid of [step.scene, ...Object.values(step.scene_for ?? {})]) if (scenes[sid]) types.add(scenes[sid].type);
      const stops = new Set<string>(cut.sequence.slice(index + 1).filter((x) => !x.each).map((x) => x.scene));
      while (p < shots.length && types.has(shots[p].type) && !stops.has(shots[p].id)) {
        mine.push({ id: shots[p].id, start: shots[p].start, frames: shots[p].frames });
        p += 1;
      }
    }
    const start = mine.length ? mine[0].start : 0;
    const last = mine[mine.length - 1];
    lanes.push({
      key: `${cut.id}:${index}`,
      index,
      step,
      label: step.each ? `${step.scene} x ${step.each.replace('info.', '')}` : step.scene,
      act: scenes[step.scene]?.act ?? '',
      spans: mine,
      start,
      end: last ? last.start + last.frames : 0,
    });
  });
  return lanes;
}

function mountEditor(host: HTMLElement, ctx: PanelCtx): PanelHandle {
  const { store, icons: icon, catalog } = ctx;
  const slot = host.querySelector<HTMLElement>('[data-slot=body]') ?? host;
  const root = el(`<div class="ed">
<div class="ed-toolbar">
<div class="ed-title"><span class="ed-name"></span><span class="chip ed-origin"></span><span class="ed-dirty" hidden>Unsaved</span></div>
<span class="ed-spacer"></span>
<button type="button" class="btn btn-sm ed-validate">${icon('check', 14)}<span>Validate</span></button>
<button type="button" class="btn btn-sm ed-revert">${icon('refresh', 14)}<span>Revert</span></button>
<button type="button" class="btn btn-sm ed-import">${icon('import', 14)}<span>Import</span></button>
<a class="btn btn-sm ed-export" download>${icon('export', 14)}<span>Export</span></a>
<button type="button" class="btn btn-sm ed-saveas">${icon('duplicate', 14)}<span>Save as</span></button>
<button type="button" class="btn btn-sm btn-primary ed-save">${icon('check', 14)}<span>Save</span></button>
<input class="ed-file" type="file" accept=".fptemplate,.zip" hidden>
</div>
<div class="ed-banner"><span class="ed-banner-text"></span><button type="button" class="btn btn-sm ed-dup">${icon('duplicate', 14)}<span>Duplicate to edit</span></button></div>
<div class="ed-left">
<div class="ed-sec-head"><span>Scenes</span><button type="button" class="icon-btn ed-addscene" aria-label="Add scene" title="Add scene">${icon('plus', 16)}</button></div>
<div class="ed-scenes"></div>
<div class="ed-empty ed-scenes-empty" hidden><b>No scenes yet</b><span>A scene is one kind of shot, like a wall of cards or an end card. Add one with the + above, then place it in a cut with + Step.</span><button type="button" class="btn btn-sm ed-addscene2">${icon('plus', 14)}<span>Add a scene</span></button></div>
<div class="ed-sec-head ed-problems-head"><span>Problems</span><span class="badge ed-problems-count">0</span></div>
<div class="ed-problems"></div>
<div class="ed-empty ed-problems-empty"><span>Nothing to fix. Problems show here as you edit; click one to go to its field.</span></div>
</div>
<div class="ed-centre">
<div class="ed-preview">
<div class="ed-preview-head"><span class="ed-cuts"></span><span class="ed-aspects"></span><span class="ed-preview-state"></span></div>
<div class="ed-player"></div>
</div>
<div class="ed-timeline">
<div class="ed-tl-head"><span class="ed-tl-title">Timeline</span><span class="ed-tl-status"></span><span class="ed-spacer"></span><button type="button" class="btn btn-sm ed-addstep">${icon('plus', 14)}<span>Step</span></button></div>
<div class="ed-tl-body">
<div class="ed-tl-ruler"><div class="ed-tl-gutter"></div><div class="ed-tl-rtrack"><div class="ed-tl-rticks"></div><div class="ed-tl-pins"></div></div></div>
<div class="ed-tl-lanes"></div>
<div class="ed-tl-over"><div class="ed-tl-lines"></div><div class="ed-tl-playhead"></div></div>
</div>
</div>
</div>
<div class="ed-right">
<div class="ed-split" role="separator" aria-orientation="vertical" aria-label="Resize the inspector" title="Drag to resize the inspector, double-click to reset"></div>
<div class="ed-tabs"></div>
<div class="ed-tabhint"></div>
<div class="ed-panes">
<div class="ed-pane" data-pane="template"></div>
<div class="ed-pane" data-pane="cut"></div>
<div class="ed-pane" data-pane="scene"></div>
<div class="ed-pane" data-pane="step"></div>
</div>
</div>
<div class="ed-chooser" hidden><div class="ed-chooser-box"><div class="ed-chooser-icon">${icon('editor', 22)}</div><div class="ed-chooser-title">Pick a template to edit</div><div class="ed-chooser-text">Built-in templates are read only. Duplicate one to make it yours, or start from a blank template.</div><div class="ed-chooser-actions"><button type="button" class="btn btn-primary ed-ch-dup">Duplicate a built-in</button><button type="button" class="btn ed-ch-blank">Start blank</button></div></div></div>
<div class="ed-picker" hidden role="dialog" aria-label="Add a scene"><div class="ed-picker-head"><div><div class="ed-picker-title">Add a scene</div><div class="ed-picker-sub">Pick the kind of shot. You can change everything about it afterwards.</div></div><button type="button" class="icon-btn ed-picker-close" aria-label="Close" title="Close">${icon('close', 16)}</button></div><input class="input ed-picker-search" type="search" placeholder="Search scene types" spellcheck="false" autocomplete="off"><div class="ed-picker-list"></div><div class="ed-picker-none" hidden>No scene type matches that.</div></div>
<datalist id="ed-dl-from"></datalist><datalist id="ed-dl-claim"></datalist><datalist id="ed-dl-role"></datalist><datalist id="ed-dl-act"></datalist>
</div>`);
  slot.appendChild(root);

  const refreshers: Array<() => void> = [];
  let tab: Tab = 'template';
  let sceneId = '';
  let stepIndex = 0;
  let active = false;
  let tl: { dry: DryBuild | null; error: string | null; sig: string; seq: number } = { dry: null, error: null, sig: '', seq: 0 };
  let lanes: Lane[] = [];
  let previewSig = '';
  let previewSeq = 0;
  let aspectOnly = false;
  let fastPreview = false;
  let sceneParams: SceneParams = { types: {} };
  let sceneParamsState: 'loading' | 'ready' | 'missing' = 'loading';
  const folded = new Set<string>();
  const loadSceneParams = async (): Promise<void> => {
    if (sceneParamsState === 'ready') return;
    try {
      const r = await ctx.client.get<SceneParams>('/api/scene-params');
      sceneParams = r && typeof r === 'object' && r.types ? r : { types: {} };
      sceneParamsState = 'ready';
    } catch {
      sceneParamsState = 'missing';
    }
    render();
  };
  const typeLabel = (type: string): string => sceneParams.types[type]?.label ?? readableType(type);
  const typeBlurb = (type: string): string => {
    const d = sceneParams.types[type]?.description;
    if (d) return d;
    const slots = catalog.value.types[type]?.slots ?? [];
    return slots.length ? `Fills ${slots.join(', ')}` : 'No slots to fill';
  };
  const curAspect = (): string => store.state.selection.aspect ?? draft()?.aspects[0] ?? '16:9';

  const draft = (): Template | null => store.state.templateDraft;
  const readOnly = (): boolean => {
    const d = draft();
    return !d || d.origin === 'builtin';
  };
  const curCut = (): Cut | undefined => draft()?.cuts.find((c) => c.id === store.state.selection.cut) ?? draft()?.cuts[0];
  const curScene = (): Scene | undefined => draft()?.scenes[sceneId];
  const curStep = (): Step | undefined => curCut()?.sequence[stepIndex];
  const edit = (fn: (t: Template, cut: Cut | undefined) => void): void => {
    if (readOnly()) return;
    const id = curCut()?.id;
    store.setDraft((t) => {
      fn(t, t.cuts.find((c) => c.id === id));
    });
  };

  const field = (label: string, control: HTMLElement, hint = ''): HTMLElement => {
    const f = el('<div class="field"><label></label><div class="control"></div><div class="field-error is-hint"></div></div>');
    setText(q(f, 'label'), label);
    q(f, '.control').appendChild(control);
    setText(q(f, '.field-error'), hint);
    return f;
  };

  const textInput = (o: { label: string; get: () => string; set: (v: string) => void; path: () => string; area?: boolean; list?: string; hint?: string; commit?: 'input' | 'change'; rows?: number }): HTMLElement => {
    const input = o.area ? el<HTMLTextAreaElement>(`<textarea class="textarea" rows="${o.rows ?? 3}" spellcheck="false"></textarea>`) : el<HTMLInputElement>('<input class="input" type="text" spellcheck="false" autocomplete="off">');
    if (o.list) input.setAttribute('list', o.list);
    input.addEventListener(o.commit ?? 'input', () => o.set(input.value));
    refreshers.push(() => {
      setValue(input, o.get());
      setAttr(input, 'data-path', o.path());
      setDisabled(input, readOnly());
    });
    return field(o.label, input, o.hint ?? '');
  };

  const selectInput = (o: { label: string; options: () => Array<{ value: string; label: string }>; get: () => string; set: (v: string) => void; path: () => string }): HTMLElement => {
    const sel = el<HTMLSelectElement>('<select class="select"></select>');
    sel.addEventListener('change', () => o.set(sel.value));
    refreshers.push(() => {
      syncOptions(sel, o.options(), o.get());
      setAttr(sel, 'data-path', o.path());
      setDisabled(sel, readOnly());
    });
    return field(o.label, sel);
  };

  const checkGroup = (o: { label: string; items: string[]; get: () => string[]; set: (v: string[]) => void; path: string }): HTMLElement => {
    const wrap = el(`<div class="ed-checks" data-path="${o.path}">${o.items.map((i) => `<label class="ed-check"><input type="checkbox" value="${escapeHtml(i)}"><span>${escapeHtml(i)}</span></label>`).join('')}</div>`);
    const boxes = qa<HTMLInputElement>(wrap, 'input');
    for (const b of boxes) b.addEventListener('change', () => o.set(boxes.filter((x) => x.checked).map((x) => x.value)));
    refreshers.push(() => {
      const now = o.get();
      for (const b of boxes) {
        if (b.checked !== now.includes(b.value)) b.checked = now.includes(b.value);
        setDisabled(b, readOnly());
      }
    });
    return field(o.label, wrap);
  };

  const switchField = (o: { label: string; get: () => boolean; set: (v: boolean) => void }): HTMLElement => {
    const sw = switchControl((on) => o.set(on), o.label);
    const row = el('<div class="ed-switch"><span class="ed-switch-label"></span></div>');
    setText(q(row, '.ed-switch-label'), o.label);
    row.appendChild(sw.el);
    refreshers.push(() => {
      sw.set(o.get());
      setDisabled(q<HTMLInputElement>(sw.el, 'input'), readOnly());
    });
    return row;
  };

  const numberText = (v: unknown): string => (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
  const parseNum = (s: string): number | undefined => {
    const n = Number(s);
    return s.trim() !== '' && Number.isFinite(n) ? n : undefined;
  };

  const paneOf = (name: Tab): HTMLElement => q(root, `.ed-pane[data-pane="${name}"]`);
  const section = (title: string): HTMLElement => el(`<div class="ed-fields"><div class="ed-pane-title">${escapeHtml(title)}</div></div>`);

  const tPane = section('Template');
  tPane.append(
    textInput({ label: 'Name', get: () => draft()?.name ?? '', set: (v) => edit((t) => void (t.name = v)), path: () => 'name' }),
    textInput({ label: 'Description', area: true, get: () => draft()?.description ?? '', set: (v) => edit((t) => void (v ? (t.description = v) : delete t.description)), path: () => 'description' }),
    textInput({ label: 'Tags', get: () => (draft()?.tags ?? []).join(', '), set: (v) => edit((t) => {
      const tags = [...new Set(v.split(',').map((s) => s.trim()).filter(Boolean))];
      if (tags.length) t.tags = tags;
      else delete t.tags;
    }), path: () => 'tags', hint: 'Separated by commas' }),
    textInput({ label: 'Version', get: () => draft()?.version ?? '', set: (v) => edit((t) => void (t.version = v)), path: () => 'version', hint: 'Like 1.0.0' }),
    checkGroup({ label: 'Hosts', items: HOSTS, get: () => draft()?.hosts ?? [], set: (v) => edit((t) => void (t.hosts = v)), path: 'hosts' }),
    checkGroup({ label: 'Aspects (the layouts the preview shows)', items: ASPECTS, get: () => draft()?.aspects ?? [], set: (v) => edit((t) => void (t.aspects = v as Aspect[])), path: 'aspects' }),
  );
  const needsRow = el(`<div class="field"><label>Needs</label><div class="ed-needs mono" data-path="needs"></div><button type="button" class="btn btn-sm ed-recompute">${icon('refresh', 14)}<span>Recompute</span></button></div>`);
  tPane.appendChild(needsRow);
  refreshers.push(() => {
    const n = (draft()?.needs ?? {}) as J;
    const parts = ['markers', 'roles', 'lists'].filter((k) => n[k]?.length).map((k) => `${k}: ${n[k].join(', ')}`);
    setText(q(needsRow, '.ed-needs'), parts.join('\n') || 'Nothing is needed from a kit');
    setDisabled(q<HTMLButtonElement>(needsRow, '.ed-recompute'), readOnly());
  });
  q(needsRow, '.ed-recompute').addEventListener('click', () => {
    edit((t) => {
      const markers = new Set<string>();
      const roles = new Set<string>();
      const lists = new Set<string>();
      for (const cut of t.cuts) {
        for (const s of cut.sequence) {
          if (s.start_at?.marker) markers.add(s.start_at.marker);
          if (s.each) lists.add(s.each.replace('info.', ''));
          if (s.optional) continue;
          const sc = [s.scene, ...Object.values(s.scene_for ?? {})].map((id) => t.scenes[id]).filter(Boolean);
          for (const scene of sc) {
            for (const b of Object.values(scene.slots ?? {}) as J[]) {
              if (b.role && !b.fallback_role && !/^(item|features)\./.test(b.role)) roles.add(b.role);
              if (typeof b.from === 'string' && /^info\.(features|claims|platforms)/.test(b.from)) lists.add(b.from.split('.')[1]);
            }
          }
        }
      }
      const needs: J = {};
      if (markers.size) needs.markers = [...markers].sort();
      if (roles.size) needs.roles = [...roles].sort();
      if (lists.size) needs.lists = [...lists].sort();
      if (Object.keys(needs).length) t.needs = needs;
      else delete t.needs;
    });
  });
  paneOf('template').appendChild(tPane);

  const cutId = (): string => curCut()?.id ?? '';
  const cPane = section('Cut');
  cPane.append(
    textInput({
      label: 'Id',
      commit: 'change',
      get: () => cutId(),
      set: (v) => {
        const old = cutId();
        if (!REF.test(v) || v === old) return;
        edit((_t, cut) => void (cut && (cut.id = v)));
        store.setSelection({ cut: v });
      },
      path: () => `cuts/${cutId()}/id`,
      hint: 'Beds in the kit are keyed by this id',
    }),
    textInput({ label: 'Label', get: () => curCut()?.label ?? '', set: (v) => edit((_t, c) => void (c && (c.label = v))), path: () => `cuts/${cutId()}/label` }),
    textInput({ label: 'Seconds', get: () => numberText(curCut()?.seconds), set: (v) => edit((_t, c) => {
      const n = parseNum(v);
      if (c && n !== undefined) c.seconds = n;
    }), path: () => `cuts/${cutId()}/seconds`, hint: 'The bed length wins when it differs' }),
  );
  const cutActions = el(`<div class="ed-actions"><button type="button" class="btn btn-sm ed-addcut">${icon('plus', 14)}<span>Add cut</span></button><button type="button" class="btn btn-sm btn-danger ed-delcut">${icon('trash', 14)}<span>Delete cut</span></button></div>`);
  cPane.appendChild(cutActions);
  refreshers.push(() => {
    setDisabled(q<HTMLButtonElement>(cutActions, '.ed-addcut'), readOnly());
    setDisabled(q<HTMLButtonElement>(cutActions, '.ed-delcut'), readOnly() || (draft()?.cuts.length ?? 0) < 2);
  });
  q(cutActions, '.ed-addcut').addEventListener('click', () => {
    const t = draft();
    if (!t) return;
    let n = t.cuts.length + 1;
    while (t.cuts.some((c) => c.id === `cut${n}`)) n += 1;
    const id = `cut${n}`;
    edit((tt) => {
      tt.cuts.push({ id, label: `Cut ${n}`, seconds: 15, sequence: [{ scene: Object.keys(tt.scenes)[0], timing: { fill: 1 } }] });
    });
    store.setSelection({ cut: id });
  });
  q(cutActions, '.ed-delcut').addEventListener('click', () => {
    const id = cutId();
    edit((t) => void (t.cuts = t.cuts.filter((c) => c.id !== id)));
    const first = draft()?.cuts[0]?.id ?? null;
    store.setSelection({ cut: first });
  });
  paneOf('cut').appendChild(cPane);

  const fold = (title: string, hint: string, open: boolean): { node: HTMLElement; body: HTMLElement; extra: HTMLElement } => {
    const node = el(`<section class="ed-fold"><div class="ed-fold-head"><button type="button" class="ed-fold-toggle" aria-expanded="true"><span class="ed-fold-chev">${icon('chevronDown', 14)}</span><span class="ed-fold-title"></span></button><span class="ed-fold-extra"></span></div><div class="ed-fold-hint"></div><div class="ed-fold-body"></div></section>`);
    setText(q(node, '.ed-fold-title'), title);
    setText(q(node, '.ed-fold-hint'), hint);
    setHidden(q(node, '.ed-fold-hint'), !hint);
    const toggle = q<HTMLButtonElement>(node, '.ed-fold-toggle');
    const apply = (o: boolean): void => {
      setClass(node, 'is-folded', !o);
      setAttr(toggle, 'aria-expanded', o ? 'true' : 'false');
    };
    apply(open);
    toggle.addEventListener('click', () => apply(node.classList.contains('is-folded')));
    return { node, body: q(node, '.ed-fold-body'), extra: q(node, '.ed-fold-extra') };
  };

  const sPane = el('<div class="ed-fields ed-scenepane"></div>');
  const sNone = el('<div class="ed-empty ed-scene-none"><b>No scene selected</b><span>Pick a scene in the list on the left, or click a bar on the timeline, to see how it looks and what fills it.</span></div>');
  const sHead = el(`<div class="ed-shead"><span class="ed-shead-icon"></span><div class="ed-shead-main"><div class="ed-shead-name"></div><div class="ed-shead-sub"><span class="ed-shead-id mono"></span><span class="ed-shead-act"></span></div></div><button type="button" class="btn btn-sm ed-rename">${icon('edit', 13)}<span>Rename</span></button></div>`);
  const sDesc = el('<div class="ed-shead-desc"></div>');
  sPane.append(sNone, sHead, sDesc);

  const look = fold('Look and motion', '', true);
  const aspectSw = switchControl((on) => {
    aspectOnly = on;
    render();
  }, 'Edit for this aspect only');
  const aspectRow = el('<div class="ed-aspectonly"><span class="ed-aspectonly-text">Edit for this aspect only</span><span class="chip ed-aspectonly-chip"></span></div>');
  aspectRow.appendChild(aspectSw.el);
  const lookNote = el('<div class="ed-looknote"></div>');
  const paramsHost = el('<div class="ed-params"></div>');
  const paramsEmpty = el('<div class="ed-empty ed-params-empty"><span></span></div>');
  look.body.append(aspectRow, lookNote, paramsHost, paramsEmpty);
  sPane.appendChild(look.node);
  const panels = new Map<string, ParamPanel>();
  const layoutsOf = (s: Scene | undefined): Record<string, Record<string, unknown>> => (((s as J)?.layouts ?? {}) as Record<string, Record<string, unknown>>);
  const writeParams = (fn: (target: Record<string, unknown>) => void): void => {
    const aspect = curAspect();
    const only = aspectOnly;
    fastPreview = true;
    edit((t) => {
      const s = t.scenes[sceneId] as J;
      if (!s) return;
      if (only) {
        const layouts = { ...(s.layouts ?? {}) };
        const target = { ...(layouts[aspect] ?? {}) };
        fn(target);
        if (Object.keys(target).length) layouts[aspect] = target;
        else delete layouts[aspect];
        if (Object.keys(layouts).length) s.layouts = layouts;
        else delete s.layouts;
      } else {
        const target = { ...(s.params ?? {}) };
        fn(target);
        if (Object.keys(target).length) s.params = target;
        else delete s.params;
      }
    });
  };
  const panelFor = (type: string): ParamPanel | null => {
    const def = sceneParams.types[type];
    if (!def || !def.groups?.length) return null;
    let p = panels.get(type);
    if (!p) {
      p = paramPanel(type, def, {
        folded,
        onChange: (key, value) => writeParams((t) => {
          if (value === undefined) delete t[key];
          else t[key] = value;
        }),
        onReset: (keys) => writeParams((t) => {
          for (const k of keys) delete t[k];
        }),
      });
      panels.set(type, p);
      paramsHost.appendChild(p.el);
    }
    return p;
  };
  refreshers.push(() => {
    const s = curScene();
    const type = s?.type ?? '';
    const aspect = curAspect();
    const ro = readOnly();
    setHidden(sNone, !!s);
    for (const n of [sHead, sDesc, look.node]) setHidden(n, !s);
    setHtml(q(sHead, '.ed-shead-icon'), icon(iconForType(type), 20), type);
    setText(q(sHead, '.ed-shead-name'), s ? typeLabel(type) : '');
    setTitle(q(sHead, '.ed-shead-name'), type);
    setText(q(sHead, '.ed-shead-id'), sceneId);
    setText(q(sHead, '.ed-shead-act'), s?.act ? `in ${s.act}` : '');
    setText(sDesc, s ? s.label || typeBlurb(type) : '');
    setDisabled(q<HTMLButtonElement>(sHead, '.ed-rename'), ro || !s);
    const panel = s ? panelFor(type) : null;
    for (const [k, p] of panels) setHidden(p.el, k !== type || !panel);
    setHidden(aspectRow, !panel);
    setHidden(lookNote, !panel);
    setHidden(paramsEmpty, !!panel || !s);
    setText(q(paramsEmpty, 'span'), sceneParamsState === 'loading' ? 'Loading the settings for this kind of scene.' : sceneParamsState === 'missing' ? 'The engine sent no settings catalogue, so this scene\'s settings can only be changed as JSON under Advanced.' : `${typeLabel(type)} has no settings to adjust. What fills it is under Content.`);
    if (!s || !panel) return;
    const layouts = layoutsOf(s);
    const mineHere = Object.keys(layouts[aspect] ?? {});
    aspectSw.set(aspectOnly);
    setDisabled(q<HTMLInputElement>(aspectSw.el, 'input'), ro);
    setText(q(aspectRow, '.ed-aspectonly-chip'), aspect);
    const others = Object.keys(layouts).filter((a) => a !== aspect);
    setText(lookNote, aspectOnly
      ? `Changes apply to ${aspect} only, over the scene's own settings. Reset a setting to follow the scene again.`
      : mineHere.length
        ? `Changes apply to every aspect. ${aspect} keeps its own value for ${mineHere.length === 1 ? 'one setting' : `${mineHere.length} settings`}, marked below.`
        : others.length
          ? `Changes apply to every aspect. ${others.join(' and ')} keep${others.length === 1 ? 's' : ''} its own values for some settings.`
          : 'Changes apply to every aspect and show in the preview straight away.');
    setClass(lookNote, 'is-aspect', aspectOnly);
    panel.set({
      own: (aspectOnly ? layouts[aspect] : s.params) ?? {},
      base: aspectOnly ? s.params ?? {} : undefined,
      disabled: ro,
      palette: Object.entries(store.state.kit?.style.palette ?? {}).map(([name, hex]) => ({ name, hex: String(hex) })),
      overridden: aspectOnly ? undefined : new Set(mineHere),
      overrideNote: `${aspect} has its own`,
      pathOf: (key) => (aspectOnly ? `scenes/${sceneId}/layouts/${aspect}/${key}` : `scenes/${sceneId}/params/${key}`),
    });
  });

  const content = fold('Content', 'What fills each part of this scene, taken from the kit.', true);
  const slotList = el('<div class="ed-slotlist"></div>');
  const slotsEmpty = el('<div class="ed-empty"><span>This kind of scene has nothing to fill.</span></div>');
  content.body.append(slotList, slotsEmpty);
  sPane.appendChild(content.node);

  const details = fold('Details', 'The kind of scene, the act it belongs to, its label and its fades.', false);
  sPane.appendChild(details.node);
  details.body.append(
    selectInput({
      label: 'Kind of scene',
      options: () => [...new Set([...catalog.sceneTypes(), ...Object.keys(sceneParams.types), curScene()?.type ?? ''].filter(Boolean))].map((t) => ({ value: t, label: typeLabel(t) })).sort((a, b) => a.label.localeCompare(b.label)),
      get: () => curScene()?.type ?? '',
      set: (v) => edit((t) => void (t.scenes[sceneId] && (t.scenes[sceneId].type = v))),
      path: () => `scenes/${sceneId}/type`,
    }),
    textInput({ label: 'Act', list: 'ed-dl-act', hint: 'Scenes in one act share a colour in the list and on the timeline', get: () => curScene()?.act ?? '', set: (v) => edit((t) => {
      const s = t.scenes[sceneId];
      if (!s) return;
      if (v) s.act = v;
      else delete s.act;
    }), path: () => `scenes/${sceneId}/act` }),
    textInput({ label: 'Label', hint: 'A note on what this scene is for', get: () => curScene()?.label ?? '', set: (v) => edit((t) => {
      const s = t.scenes[sceneId];
      if (!s) return;
      if (v) s.label = v;
      else delete s.label;
    }), path: () => `scenes/${sceneId}/label` }),
  );
  const trans = el('<div class="ed-pair"></div>');
  for (const side of ['in', 'out'] as const) {
    trans.appendChild(textInput({
      label: `Fade ${side} (frames)`,
      get: () => numberText((curScene() as J)?.transition?.[side]),
      set: (v) => edit((t) => {
        const s = t.scenes[sceneId] as J;
        if (!s) return;
        const n = parseNum(v);
        const tr = { ...(s.transition ?? {}) };
        if (n === undefined) delete tr[side];
        else tr[side] = Math.max(0, Math.min(60, Math.round(n)));
        if (Object.keys(tr).length) s.transition = tr;
        else delete s.transition;
      }),
      path: () => `scenes/${sceneId}/transition/${side}`,
    }));
  }
  details.body.appendChild(trans);

  const jsonField = (o: { label: string; hint: () => string; get: () => unknown; set: (v: Record<string, unknown> | undefined) => void; path: () => string }): HTMLElement => {
    const area = el<HTMLTextAreaElement>('<textarea class="textarea ed-json mono" rows="5" spellcheck="false"></textarea>');
    const f = field(o.label, area, '');
    const err = q(f, '.field-error');
    let bad = false;
    let shownFor = '';
    area.addEventListener('input', () => {
      let parsed: unknown;
      try {
        parsed = area.value.trim() === '' ? {} : JSON.parse(area.value);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('This must be a JSON object');
      } catch (e) {
        bad = true;
        area.classList.add('is-invalid');
        setText(err, e instanceof Error ? e.message : 'Not valid JSON');
        err.classList.remove('is-hint');
        return;
      }
      bad = false;
      area.classList.remove('is-invalid');
      err.classList.add('is-hint');
      const obj = parsed as Record<string, unknown>;
      o.set(Object.keys(obj).length ? obj : undefined);
    });
    refreshers.push(() => {
      if (shownFor !== sceneId) {
        shownFor = sceneId;
        bad = false;
        area.classList.remove('is-invalid');
        err.classList.add('is-hint');
      }
      const v = o.get();
      if (!bad) {
        setValue(area, v && typeof v === 'object' && Object.keys(v).length ? JSON.stringify(v, null, 2) : '');
        setText(err, o.hint());
      }
      setAttr(area, 'data-path', o.path());
      setDisabled(area, readOnly());
    });
    return f;
  };
  const writeScene = (key: 'params' | 'layouts' | 'slots', v: Record<string, unknown> | undefined): void => edit((t) => {
    const s = t.scenes[sceneId] as J;
    if (!s) return;
    if (v) s[key] = v;
    else delete s[key];
  });
  const advanced = fold('Advanced', 'The same scene as raw JSON, for agents and power users. Edits here and above stay in step.', false);
  advanced.body.append(
    jsonField({
      label: 'Settings (params)',
      hint: () => {
        const keys = curScene() ? catalog.value.types[curScene()?.type ?? '']?.params ?? [] : [];
        return keys.length ? `Keys built-in templates set: ${keys.join(', ')}` : 'Every aspect reads these';
      },
      get: () => curScene()?.params,
      set: (v) => writeScene('params', v),
      path: () => `scenes/${sceneId}/params`,
    }),
    jsonField({ label: 'Per aspect settings (layouts)', hint: () => 'Keyed by aspect, merged over the settings above', get: () => (curScene() as J)?.layouts, set: (v) => writeScene('layouts', v), path: () => `scenes/${sceneId}/layouts` }),
    jsonField({ label: 'Slot bindings (slots)', hint: () => 'text, from, claim or role, as in contracts/README.md', get: () => curScene()?.slots, set: (v) => writeScene('slots', v), path: () => `scenes/${sceneId}/slots` }),
  );
  sPane.appendChild(advanced.node);
  refreshers.push(() => {
    const s = !!curScene();
    for (const n of [content.node, details.node, advanced.node]) setHidden(n, !s);
  });
  paneOf('scene').appendChild(sPane);

  const slotSample = (type: string, name: string): J => (catalog.value.types[type]?.sample?.slots as J)?.[name];
  const isAssetSlot = (type: string, name: string, b: J): boolean => {
    const k = kindOf(b);
    if (k !== 'none') return k === 'role';
    const sk = kindOf(slotSample(type, name));
    if (sk !== 'none') return sk === 'role';
    return /still|image|logo|take|asset|picture|video|backdrop|poster|shot|clip/.test(name);
  };
  const setSlot = (name: string, b: J | null): void => edit((t) => {
    const s = t.scenes[sceneId];
    if (!s) return;
    const slots = { ...(s.slots ?? {}) } as Record<string, J>;
    if (b === null) delete slots[name];
    else slots[name] = b;
    if (Object.keys(slots).length) s.slots = slots;
    else delete s.slots;
  });
  const kitText = (path: string): string | undefined => {
    const kit = store.state.kit as J;
    if (!kit) return undefined;
    const [head, ...rest] = path.split('.');
    if (head === 'item') return undefined;
    const v = dig(kit[head], rest);
    if (v === undefined || v === null || v === '') return undefined;
    if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? (x as J)?.title ?? (x as J)?.text ?? '' : String(x))).filter(Boolean).join(', ');
    return typeof v === 'object' ? JSON.stringify(v) : String(v);
  };
  const fromPaths = (): string[] => [
    'info.product.name', 'info.product.by', 'info.product.tagline', 'info.product.url', 'info.product.repository', 'info.product.licence', 'info.cta.text', 'info.cta.url', 'info.platforms',
    ...Object.keys(store.state.kit?.info.copy ?? {}).map((k) => `info.copy.${k}`),
    'item.title', 'item.sub',
  ];
  const roleAssets = (role: string): Asset[] => {
    const kit = store.state.kit;
    if (!kit) return [];
    if (role === 'features.take' || role === 'item.take') {
      const byId = new Map(kit.assets.map((a) => [a.id, a]));
      return (kit.info.features ?? []).map((f) => byId.get(f.take)).filter((a): a is Asset => !!a);
    }
    return kit.assets.filter((a) => a.role === role);
  };
  const boundAssets = (b: J): Asset[] => {
    const first = roleAssets(String(b?.role ?? ''));
    const list = first.length ? first : b?.fallback_role ? roleAssets(String(b.fallback_role)) : [];
    return b?.many || b?.role === 'item.take' ? list : list.slice(0, 1);
  };
  const roleChoices = (): string[] => [...new Set(['features.take', 'item.take', ...(store.state.kit?.assets ?? []).map((a) => a.role ?? '').filter(Boolean), ...catalog.roles()])];
  const thumbOf = (a: Asset): string => signedUrl(`/api/kits/${encodeURIComponent(store.state.kitId ?? '')}/thumb/${encodeURIComponent(a.id)}?v=${(a.sha256 ?? '').slice(0, 12)}`);
  const claimOf = (id: string): Claim | undefined => store.state.kit?.info.claims.find((c) => c.id === id);
  const slotSegs = new WeakMap<HTMLElement, Segmented<string>>();
  const slotMany = new WeakMap<HTMLElement, Switch>();
  const SLOT_KINDS = [{ value: 'from', label: 'Kit text', title: 'A field of the kit, such as the product name or a line of copy' }, { value: 'claim', label: 'Claim', title: 'One of the kit\'s checked claims' }, { value: 'text', label: 'Wording', title: 'Words that belong to this template' }];

  const slotCreate = (): HTMLElement => {
    const row = el(`<div class="ed-slot"><div class="ed-slot-head"><span class="ed-slot-icon"></span><span class="ed-slot-name"></span><span class="ed-slot-kind"></span><button type="button" class="icon-btn ed-slot-clear" aria-label="Leave this slot empty" title="Leave this slot empty">${icon('close', 13)}</button></div><button type="button" class="ed-pick"><span class="ed-pick-main"><span class="ed-pick-label"></span><span class="ed-pick-sub"></span></span>${icon('chevronDown', 14)}</button><input class="input ed-slot-text" type="text" spellcheck="true" autocomplete="off" placeholder="The words to show"><div class="ed-slot-say"></div><div class="ed-thumbs"></div><div class="ed-slot-note"></div><label class="ed-slot-fbwrap"><span>If the kit has none, show</span><input class="input ed-slot-fb" type="text" spellcheck="false" autocomplete="off" placeholder="Nothing"></label><div class="ed-slot-line ed-slot-many"><span>Use every asset, not only the first</span></div><div class="ed-slot-line ed-slot-fbrole"><span>If the kit has none, use</span><select class="select"></select></div><button type="button" class="btn btn-sm ed-slot-info">${icon('infoCircle', 13)}<span>Change or reorder on the Info page</span></button></div>`);
    const name = (): string => row.dataset.key ?? '';
    const cur = (): J => curScene()?.slots?.[name()] as J;
    const seg = segmented<string>(SLOT_KINDS, (k) => {
      const b = cur();
      const was = kindOf(b);
      if (k === was) return;
      const text = was === 'text' ? String(b.text) : was === 'from' ? kitText(String(b.from)) ?? String(b.fallback ?? '') : was === 'claim' ? claimOf(String(b.claim))?.text ?? '' : '';
      if (k === 'text') setSlot(name(), { text });
      else if (k === 'from') {
        const copy = Object.keys(store.state.kit?.info.copy ?? {});
        const guess = copy.find((c) => c === name() || c.endsWith(`_${name()}`));
        setSlot(name(), { from: guess ? `info.copy.${guess}` : 'info.product.name', ...(text ? { fallback: text } : {}) });
      } else {
        const first = store.state.kit?.info.claims.find((c) => c.status !== 'cut');
        setSlot(name(), { claim: first?.id ?? 'item.claim' });
      }
    }, 'Comes from');
    q(row, '.ed-slot-kind').appendChild(seg.el);
    slotSegs.set(row, seg);
    const many = switchControl((on) => {
      const b = { ...cur() };
      if (on) b.many = true;
      else delete b.many;
      setSlot(name(), b);
    }, 'Use every asset');
    q(row, '.ed-slot-many').appendChild(many.el);
    slotMany.set(row, many);
    q(row, '.ed-slot-clear').addEventListener('click', () => setSlot(name(), null));
    const text = q<HTMLInputElement>(row, '.ed-slot-text');
    text.addEventListener('input', () => setSlot(name(), { text: text.value }));
    const fb = q<HTMLInputElement>(row, '.ed-slot-fb');
    fb.addEventListener('input', () => {
      const b = { ...cur() };
      if (fb.value) b.fallback = fb.value;
      else delete b.fallback;
      setSlot(name(), b);
    });
    const fbRole = q<HTMLSelectElement>(row, '.ed-slot-fbrole select');
    fbRole.addEventListener('change', () => {
      const b = { ...cur() };
      if (fbRole.value) b.fallback_role = fbRole.value;
      else delete b.fallback_role;
      setSlot(name(), b);
    });
    q(row, '.ed-slot-info').addEventListener('click', () => ctx.go('info'));
    q(row, '.ed-pick').addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLElement;
      const b = cur();
      const k = kindOf(b);
      const type = curScene()?.type ?? '';
      const asset = isAssetSlot(type, name(), b);
      const clear = { label: 'Leave empty', hint: 'the scene leaves it out', run: () => setSlot(name(), null) };
      let items: Array<J>;
      if (asset) {
        items = roleChoices().map((r) => {
          const n = roleAssets(r).length;
          return { label: roleLabel(r), hint: r === 'item.take' ? 'per item' : `${n} ${n === 1 ? 'asset' : 'assets'}`, checked: b?.role === r, run: () => setSlot(name(), { ...(k === 'role' ? b : {}), role: r, ...(r === 'features.take' ? { many: true } : {}) }) };
        });
      } else if (k === 'claim') {
        items = [
          { label: "Each item's claim", hint: 'per item', checked: b.claim === 'item.claim', run: () => setSlot(name(), { claim: 'item.claim' }) },
          ...(store.state.kit?.info.claims ?? []).map((c) => ({ label: clip(c.text, 52), hint: c.status === 'verified' ? c.id : `${c.id}, ${c.status}`, enabled: c.status !== 'cut', checked: b.claim === c.id, run: () => setSlot(name(), { claim: c.id }) })),
        ];
      } else {
        items = fromPaths().map((p) => ({ label: fromLabel(p), hint: clip(kitText(p) ?? (p.startsWith('item.') ? 'per item' : 'not in this kit'), 30), checked: k === 'from' && b.from === p, run: () => setSlot(name(), { ...(k === 'from' ? b : {}), from: p }) }));
      }
      ctx.popup.below(btn, [...items, '-', clear], Math.max(260, btn.getBoundingClientRect().width));
    });
    return row;
  };
  const slotUpdate = (row: HTMLElement, name: string): void => {
    const s = curScene();
    const b = s?.slots?.[name] as J;
    const k = kindOf(b);
    const ro = readOnly();
    const asset = isAssetSlot(s?.type ?? '', name, b);
    const path = `scenes/${sceneId}/slots/${name}`;
    setAttr(row, 'data-path', path);
    setClass(row, 'is-empty', k === 'none');
    setText(q(row, '.ed-slot-name'), readableType(name));
    setTitle(q(row, '.ed-slot-name'), `Slot ${name}`);
    const ic = asset ? 'image' : k === 'claim' ? 'claim' : k === 'text' ? 'quote' : 'font';
    setHtml(q(row, '.ed-slot-icon'), icon(ic, 14), ic);
    const seg = slotSegs.get(row);
    seg?.set(k === 'none' ? null : k);
    seg?.enable(ro ? [] : null);
    setHidden(q(row, '.ed-slot-kind'), asset);
    setDisabled(q<HTMLButtonElement>(row, '.ed-slot-clear'), ro || k === 'none');
    const pick = q<HTMLButtonElement>(row, '.ed-pick');
    setHidden(pick, k === 'text');
    setDisabled(pick, ro);
    let label = '';
    let sub = '';
    let say = '';
    if (k === 'from') {
      label = fromLabel(String(b.from));
      sub = String(b.from);
      const v = kitText(String(b.from));
      say = v ?? (String(b.from).startsWith('item.') ? 'Comes from each item when a step repeats this scene for each feature or claim.' : b.fallback ? `Not in this kit, so it shows: ${b.fallback}` : 'Not in this kit, so the scene leaves it out.');
      setClass(q(row, '.ed-slot-say'), 'is-missing', v === undefined);
    } else if (k === 'claim') {
      const c = b.claim === 'item.claim' ? undefined : claimOf(String(b.claim));
      label = b.claim === 'item.claim' ? "Each item's claim" : c ? `Claim ${c.id}` : `Claim ${b.claim}`;
      sub = c && c.status !== 'verified' ? `marked ${c.status}` : '';
      say = b.claim === 'item.claim' ? 'Each item shows its own claim.' : c ? c.text : 'The kit has no claim with this id.';
      setClass(q(row, '.ed-slot-say'), 'is-missing', b.claim !== 'item.claim' && !c);
    } else if (k === 'role') {
      const list = boundAssets(b);
      label = roleLabel(String(b.role));
      sub = b.role === 'item.take' ? 'per item' : `${list.length} ${list.length === 1 ? 'asset' : 'assets'}${b.many ? ', all of them' : ''}`;
    } else if (k === 'none') {
      label = asset ? 'Choose assets' : 'Choose what fills it';
      sub = 'empty';
      say = 'Nothing fills this, so the scene leaves it out.';
      setClass(q(row, '.ed-slot-say'), 'is-missing', false);
    }
    setText(q(row, '.ed-pick-label'), label);
    setText(q(row, '.ed-pick-sub'), sub);
    setText(q(row, '.ed-slot-say'), say);
    setHidden(q(row, '.ed-slot-say'), !say || k === 'role' || k === 'text');
    const text = q<HTMLInputElement>(row, '.ed-slot-text');
    setHidden(text, k !== 'text');
    if (k === 'text') setValue(text, String(b.text ?? ''));
    setDisabled(text, ro);
    setAttr(text, 'data-path', k === 'text' ? path : null);
    const assets = k === 'role' ? boundAssets(b) : [];
    const thumbs = q(row, '.ed-thumbs');
    setHidden(thumbs, k !== 'role' || assets.length === 0);
    patchList(thumbs, assets.slice(0, 12), {
      key: (a) => a.id,
      create: () => el('<div class="ed-thumb"><span class="ed-thumb-icon"></span><img alt="" decoding="async" loading="lazy"></div>'),
      update: (n, a) => {
        const img = q<HTMLImageElement>(n, 'img');
        const ok = THUMB_KINDS.has(a.kind) && !a.missing && !!store.state.kitId;
        setHtml(q(n, '.ed-thumb-icon'), icon(a.kind === 'logo' ? 'logo' : a.kind === 'take' || a.kind === 'video' ? 'take' : 'image', 16), a.kind);
        if (ok) setAttr(img, 'src', thumbOf(a));
        setHidden(img, !ok);
        setTitle(n, `${a.id}${a.role ? `, ${a.role}` : ''}`);
      },
    });
    let note = '';
    if (k === 'role') {
      const role = String(b.role);
      const n = assets.length;
      if (role === 'features.take') note = n ? `The takes of the kit's ${n} features, in the kit's order${n > 12 ? `; the first 12 shown` : ''}.` : 'The kit has no features with takes yet.';
      else if (role === 'item.take') note = n ? `Each repeat shows its own item's take; the kit has ${n}.` : 'The kit has no features with takes yet.';
      else note = n ? '' : `The kit has no asset with the role ${role}. Give one that role on the Kits page.`;
    }
    setText(q(row, '.ed-slot-note'), note);
    setHidden(q(row, '.ed-slot-note'), !note);
    const fb = q<HTMLInputElement>(row, '.ed-slot-fb');
    setHidden(q(row, '.ed-slot-fbwrap'), k !== 'from');
    if (k === 'from') setValue(fb, String(b.fallback ?? ''));
    setDisabled(fb, ro);
    setHidden(q(row, '.ed-slot-many'), k !== 'role' || b.role === 'item.take');
    const many = slotMany.get(row);
    many?.set(!!b?.many);
    if (many) setDisabled(q<HTMLInputElement>(many.el, 'input'), ro);
    const fbRole = q<HTMLSelectElement>(row, '.ed-slot-fbrole select');
    setHidden(q(row, '.ed-slot-fbrole'), k !== 'role');
    if (k === 'role') syncOptions(fbRole, [{ value: '', label: 'Nothing' }, ...roleChoices().filter((r) => r !== b.role).map((r) => ({ value: r, label: roleLabel(r) }))], String(b.fallback_role ?? ''));
    setDisabled(fbRole, ro);
    setHidden(q(row, '.ed-slot-info'), !(k === 'role' && (b.role === 'features.take' || b.role === 'item.take')));
  };
  refreshers.push(() => {
    const s = curScene();
    const names = s ? [...new Set([...(catalog.value.types[s.type]?.slots ?? []), ...Object.keys(s.slots ?? {})])] : [];
    patchList(slotList, names, { key: (n) => n, create: slotCreate, update: slotUpdate });
    setHidden(slotsEmpty, !s || names.length > 0);
  });
  q(sHead, '.ed-rename').addEventListener('click', async () => {
    const old = sceneId;
    const next = await ctx.dialogs.prompt({ title: 'Rename scene', label: 'Scene id', value: old, pattern: REF, error: 'Letters, digits, dot, dash and underscore' });
    const t = draft();
    if (!next || next === old || !t) return;
    if (t.scenes[next]) {
      ctx.toast(`There is already a scene ${next}`, 'error');
      return;
    }
    edit((tt) => {
      const scenes: Record<string, Scene> = {};
      for (const [k, v] of Object.entries(tt.scenes)) scenes[k === old ? next : k] = v;
      tt.scenes = scenes;
      for (const c of tt.cuts) {
        for (const s of c.sequence) {
          if (s.scene === old) s.scene = next;
          for (const [kk, vv] of Object.entries(s.scene_for ?? {})) if (vv === old) (s.scene_for as J)[kk] = next;
        }
      }
    });
    sceneId = next;
    render();
  });

  const stepPath = (leaf: string): string => `cuts/${cutId()}/sequence/${stepIndex}/${leaf}`;
  const editStep = (fn: (s: Step, t: Template) => void): void => edit((t, cut) => {
    const s = cut?.sequence[stepIndex];
    if (s) fn(s, t);
  });
  const stPane = section('Step');
  const stepOps = el(`<div class="ed-actions"><button type="button" class="icon-btn ed-st-up" aria-label="Move earlier" title="Move earlier">${icon('arrowUp', 16)}</button><button type="button" class="icon-btn ed-st-down" aria-label="Move later" title="Move later">${icon('arrowDown', 16)}</button><button type="button" class="btn btn-sm ed-st-dup">${icon('duplicate', 14)}<span>Duplicate</span></button><button type="button" class="btn btn-sm btn-danger ed-st-del">${icon('trash', 14)}<span>Delete</span></button></div>`);
  stPane.appendChild(stepOps);
  const moveStep = (d: number): void => {
    const to = stepIndex + d;
    const len = curCut()?.sequence.length ?? 0;
    if (to < 0 || to >= len) return;
    edit((_t, cut) => {
      if (!cut) return;
      const [s] = cut.sequence.splice(stepIndex, 1);
      cut.sequence.splice(to, 0, s);
    });
    stepIndex = to;
    render();
  };
  q(stepOps, '.ed-st-up').addEventListener('click', () => moveStep(-1));
  q(stepOps, '.ed-st-down').addEventListener('click', () => moveStep(1));
  q(stepOps, '.ed-st-dup').addEventListener('click', () => {
    edit((_t, cut) => void (cut && cut.sequence.splice(stepIndex + 1, 0, clone(cut.sequence[stepIndex]))));
    stepIndex += 1;
    render();
  });
  q(stepOps, '.ed-st-del').addEventListener('click', () => {
    if ((curCut()?.sequence.length ?? 0) < 2) {
      ctx.toast('A cut needs at least one step', 'error');
      return;
    }
    const at = stepIndex;
    edit((_t, cut) => void (cut && cut.sequence.splice(at, 1)));
    stepIndex = Math.max(0, at - 1);
    render();
  });
  refreshers.push(() => {
    const ro = readOnly();
    const len = curCut()?.sequence.length ?? 0;
    setDisabled(q<HTMLButtonElement>(stepOps, '.ed-st-up'), ro || stepIndex < 1);
    setDisabled(q<HTMLButtonElement>(stepOps, '.ed-st-down'), ro || stepIndex >= len - 1);
    setDisabled(q<HTMLButtonElement>(stepOps, '.ed-st-dup'), ro);
    setDisabled(q<HTMLButtonElement>(stepOps, '.ed-st-del'), ro);
  });
  const sceneOptions = (): Array<{ value: string; label: string }> => Object.keys(draft()?.scenes ?? {}).map((id) => ({ value: id, label: id }));
  stPane.append(
    selectInput({ label: 'Scene', options: sceneOptions, get: () => curStep()?.scene ?? '', set: (v) => editStep((s) => void (s.scene = v)), path: () => stepPath('scene') }),
    selectInput({ label: 'Repeat for', options: () => EACH, get: () => curStep()?.each ?? '', set: (v) => editStep((s) => {
      if (v) s.each = v;
      else {
        delete s.each;
        delete s.scene_for;
        delete s.per_item;
        delete s.limit;
        delete s.skip;
        if ('fit' in s.timing) s.timing = { fill: 1 };
      }
    }), path: () => stepPath('each') }),
  );
  const sceneFor = el('<div class="ed-pair ed-scenefor"></div>');
  for (const kind of ['take', 'wall']) {
    sceneFor.appendChild(selectInput({
      label: `Scene for ${kind} items`,
      options: () => [{ value: '', label: 'Same scene' }, ...sceneOptions()],
      get: () => curStep()?.scene_for?.[kind] ?? '',
      set: (v) => editStep((s) => {
        const m = { ...(s.scene_for ?? {}) } as Record<string, string>;
        if (v) m[kind] = v;
        else delete m[kind];
        if (Object.keys(m).length) s.scene_for = m;
        else delete s.scene_for;
      }),
      path: () => stepPath(`scene_for/${kind}`),
    }));
  }
  stPane.appendChild(sceneFor);
  const timingMode = segmented<string>([{ value: 'bars', label: 'Bars' }, { value: 'fill', label: 'Fill' }, { value: 'fit', label: 'Fit item' }], (v) => editStep((s) => {
    s.timing = v === 'bars' ? { bars: 2 } : v === 'fill' ? { fill: 1 } : { fit: 'item' };
  }), 'Timing');
  const timingBox = el('<div class="field"><label>Timing</label><div class="ed-timing"><span class="ed-timing-mode"></span><input class="input ed-timing-n" type="text" inputmode="decimal" aria-label="Timing value"></div><div class="field-error is-hint">Bars are whole bars of the bed. Fill is a weight against the other fill steps.</div></div>');
  q(timingBox, '.ed-timing-mode').appendChild(timingMode.el);
  const timingN = q<HTMLInputElement>(timingBox, '.ed-timing-n');
  timingN.addEventListener('input', () => editStep((s) => {
    const n = parseNum(timingN.value);
    if (n === undefined) return;
    if ('bars' in s.timing) s.timing = { bars: Math.max(1, Math.round(n)) };
    else if ('fill' in s.timing) s.timing = { fill: Math.max(0.1, n) };
  }));
  const modeOf = (s?: Step): string => (!s ? '' : 'bars' in s.timing ? 'bars' : 'fill' in s.timing ? 'fill' : 'fit');
  refreshers.push(() => {
    const s = curStep();
    const m = modeOf(s);
    timingMode.set(m);
    timingMode.enable(readOnly() ? [] : null);
    setValue(timingN, m === 'bars' ? numberText((s?.timing as J).bars) : m === 'fill' ? numberText((s?.timing as J).fill) : '');
    setHidden(timingN, m === 'fit');
    setDisabled(timingN, readOnly());
    setAttr(timingN, 'data-path', stepPath('timing'));
  });
  stPane.appendChild(timingBox);
  stPane.append(
    selectInput({
      label: 'Start at marker',
      options: () => [{ value: '', label: 'After the previous step' }, ...markerNames().map((m) => ({ value: m, label: m }))],
      get: () => curStep()?.start_at?.marker ?? '',
      set: (v) => editStep((s) => {
        if (v) s.start_at = { marker: v, ...(s.start_at?.offset_bars !== undefined ? { offset_bars: s.start_at.offset_bars } : {}) };
        else delete s.start_at;
      }),
      path: () => stepPath('start_at'),
    }),
    textInput({
      label: 'Offset (bars)',
      get: () => numberText(curStep()?.start_at?.offset_bars),
      set: (v) => editStep((s) => {
        if (!s.start_at) return;
        const n = parseNum(v);
        if (n === undefined) delete s.start_at.offset_bars;
        else s.start_at.offset_bars = n;
      }),
      path: () => stepPath('start_at/offset_bars'),
    }),
  );
  const perItem = el('<div class="ed-triple"></div>');
  for (const k of ['ideal', 'min', 'grow']) {
    perItem.appendChild(textInput({
      label: `Per item ${k}`,
      get: () => numberText((curStep()?.per_item as J)?.[k]),
      set: (v) => editStep((s) => {
        const p = { ...((s.per_item as J) ?? {}) };
        const n = parseNum(v);
        if (n === undefined) delete p[k];
        else p[k] = Math.round(n);
        if (Object.keys(p).length) s.per_item = p;
        else delete s.per_item;
      }),
      path: () => stepPath(`per_item/${k}`),
    }));
  }
  stPane.appendChild(perItem);
  stPane.append(
    textInput({ label: 'Limit (items)', get: () => numberText(curStep()?.limit), set: (v) => editStep((s) => {
      const n = parseNum(v);
      if (n === undefined) delete s.limit;
      else s.limit = Math.max(1, Math.round(n));
    }), path: () => stepPath('limit') }),
    textInput({ label: 'Skip (claim ids)', get: () => (Array.isArray(curStep()?.skip) ? ((curStep()?.skip as unknown) as string[]).join(', ') : ''), set: (v) => editStep((s) => {
      const list = v.split(',').map((x) => x.trim()).filter(Boolean);
      if (list.length) (s as J).skip = list;
      else delete s.skip;
    }), path: () => stepPath('skip') }),
    switchField({ label: 'Optional', get: () => !!curStep()?.optional, set: (on) => editStep((s) => {
      if (on) s.optional = true;
      else {
        delete s.optional;
        delete s.requires;
      }
    }) }),
    textInput({ label: 'Requires role', list: 'ed-dl-role', get: () => String(curStep()?.requires ?? ''), set: (v) => editStep((s) => {
      if (v) s.requires = v;
      else delete s.requires;
    }), path: () => stepPath('requires') }),
  );
  const hasEach = (): boolean => !!curStep()?.each;
  refreshers.push(() => {
    setHidden(sceneFor, curStep()?.each !== 'info.features');
    setHidden(perItem, !hasEach());
  });
  paneOf('step').appendChild(stPane);

  const tabs = segmented<Tab>([{ value: 'template', label: 'Template' }, { value: 'cut', label: 'Cut' }, { value: 'scene', label: 'Scene' }, { value: 'step', label: 'Step' }], (v) => {
    tab = v;
    render();
  }, 'Inspector');
  q(root, '.ed-tabs').appendChild(tabs.el);

  const markerNames = (): string[] => {
    const set = new Set<string>(catalog.value.markers);
    for (const t of store.state.kit?.music ?? []) for (const bed of Object.values(t.beds ?? {})) for (const m of Object.keys(bed.markers ?? {})) set.add(m);
    const cur = curStep()?.start_at?.marker;
    if (cur) set.add(cur);
    return [...set].sort();
  };

  const player = createPlayer(q(root, '.ed-player'), { emptyText: 'Pick a kit and a cut to preview the draft' });
  const cutSel = el<HTMLSelectElement>('<select class="select ed-cut-select" aria-label="Cut"></select>');
  cutSel.addEventListener('change', () => store.setSelection({ cut: cutSel.value }));
  q(root, '.ed-cuts').appendChild(cutSel);
  const aspectSeg = segmented<string>(ASPECTS.map((a) => ({ value: a, label: a })), (a) => {
    const [w, h] = a.split(':').map(Number);
    player.setAspect(w, h);
    store.setSelection({ aspect: a as Aspect });
  }, 'Aspect');
  q(root, '.ed-aspects').appendChild(aspectSeg.el);

  const playerHost = q(root, '.ed-player');
  const roPlayer = new ResizeObserver(() => {
    const hs = getComputedStyle(playerHost);
    const pl = playerHost.querySelector<HTMLElement>('.pl');
    const bar = playerHost.querySelector<HTMLElement>('.pl-bar');
    const gap = pl ? parseFloat(getComputedStyle(pl).rowGap) || 0 : 0;
    const h = playerHost.clientHeight - (parseFloat(hs.paddingTop) || 0) - (parseFloat(hs.paddingBottom) || 0) - (bar?.offsetHeight ?? 0) - gap;
    setStyleVar(playerHost, '--pl-maxh', `${Math.max(120, Math.floor(h))}px`);
  });
  roPlayer.observe(playerHost);

  const scenesEl = q(root, '.ed-scenes');
  const sceneRow = (): HTMLElement => {
    const row = el(`<div class="ed-scene"><i class="ed-act"></i><span class="ed-scene-icon"></span><div class="ed-scene-main"><span class="ed-scene-id mono"></span><span class="ed-scene-type"></span></div><span class="ed-scene-dur tabular"></span><span class="ed-scene-ops"><button type="button" class="icon-btn ed-sc-more" aria-label="Scene actions" title="Move, duplicate or delete">${icon('more', 16)}</button></span><span hidden><button type="button" class="ed-sc-up"></button><button type="button" class="ed-sc-down"></button><button type="button" class="ed-sc-dup"></button><button type="button" class="ed-sc-del"></button></span></div>`);
    const id = (): string => row.dataset.key ?? '';
    q(row, '.ed-sc-more').addEventListener('click', (e) => {
      const keys = Object.keys(draft()?.scenes ?? {});
      const i = keys.indexOf(id());
      ctx.popup.below(e.currentTarget as HTMLElement, [
        { label: 'Move up', enabled: i > 0, run: () => q<HTMLButtonElement>(row, '.ed-sc-up').click() },
        { label: 'Move down', enabled: i >= 0 && i < keys.length - 1, run: () => q<HTMLButtonElement>(row, '.ed-sc-down').click() },
        { label: 'Duplicate', run: () => q<HTMLButtonElement>(row, '.ed-sc-dup').click() },
        '-',
        { label: 'Delete', run: () => q<HTMLButtonElement>(row, '.ed-sc-del').click() },
      ], 160);
    });
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.ed-scene-ops, .ed-sc-up, .ed-sc-down, .ed-sc-dup, .ed-sc-del')) return;
      sceneId = id();
      tab = 'scene';
      render();
    });
    const move = (d: number): void => {
      edit((t) => {
        const keys = Object.keys(t.scenes);
        const i = keys.indexOf(id());
        const j = i + d;
        if (i < 0 || j < 0 || j >= keys.length) return;
        [keys[i], keys[j]] = [keys[j], keys[i]];
        const next: Record<string, Scene> = {};
        for (const k of keys) next[k] = t.scenes[k];
        t.scenes = next;
      });
    };
    q(row, '.ed-sc-up').addEventListener('click', () => move(-1));
    q(row, '.ed-sc-down').addEventListener('click', () => move(1));
    q(row, '.ed-sc-dup').addEventListener('click', () => {
      const src = id();
      let n = 2;
      while (draft()?.scenes[`${src}-${n}`]) n += 1;
      const nid = `${src}-${n}`;
      edit((t) => {
        const keys = Object.keys(t.scenes);
        const next: Record<string, Scene> = {};
        for (const k of keys) {
          next[k] = t.scenes[k];
          if (k === src) next[nid] = clone(t.scenes[k]);
        }
        t.scenes = next;
      });
      sceneId = nid;
      render();
    });
    q(row, '.ed-sc-del').addEventListener('click', async () => {
      const sid = id();
      const used = (draft()?.cuts ?? []).some((c) => c.sequence.some((s) => s.scene === sid || Object.values(s.scene_for ?? {}).includes(sid)));
      if (used) {
        const ok = await ctx.dialogs.confirm({ title: 'Delete scene', text: `Steps use the scene ${sid}. Delete it anyway? Those steps will show as problems until you point them elsewhere.`, ok: 'Delete', danger: true });
        if (!ok) return;
      }
      edit((t) => void delete t.scenes[sid]);
      if (sceneId === sid) sceneId = Object.keys(draft()?.scenes ?? {})[0] ?? '';
      render();
    });
    return row;
  };

  const picker = q(root, '.ed-picker');
  const pickerList = q(root, '.ed-picker-list');
  const pickerSearch = q<HTMLInputElement>(root, '.ed-picker-search');
  const addScene = (t: string): void => {
    const t0 = draft();
    if (!t0) return;
    let id = t;
    let n = 2;
    while (t0.scenes[id]) id = `${t}-${n++}`;
    const sample = clone((catalog.value.types[t]?.sample ?? { type: t }) as Scene);
    edit((tt) => void (tt.scenes[id] = sample));
    sceneId = id;
    tab = 'scene';
    closePicker();
    render();
  };
  const pickerTypes = (): string[] => [...new Set([...catalog.sceneTypes(), ...Object.keys(sceneParams.types)])].sort((a, b) => typeLabel(a).localeCompare(typeLabel(b)));
  const filterPicker = (): void => {
    const needle = pickerSearch.value.trim().toLowerCase();
    let shown = 0;
    for (const n of Array.from(pickerList.children) as HTMLElement[]) {
      const hit = !needle || (n.dataset.search ?? '').includes(needle);
      setHidden(n, !hit);
      if (hit) shown += 1;
    }
    setHidden(q(root, '.ed-picker-none'), shown > 0);
  };
  const fillPicker = (): void => {
    patchList(pickerList, pickerTypes(), {
      key: (t) => t,
      create: () => {
        const b = el<HTMLButtonElement>('<button type="button" class="ed-ptype"><span class="ed-ptype-icon"></span><span class="ed-ptype-main"><span class="ed-ptype-label"></span><span class="ed-ptype-desc"></span></span><span class="ed-ptype-meta"></span></button>');
        b.addEventListener('click', () => addScene(b.dataset.key ?? ''));
        return b;
      },
      update: (n, t) => {
        setHtml(q(n, '.ed-ptype-icon'), icon(iconForType(t), 18), t);
        setText(q(n, '.ed-ptype-label'), typeLabel(t));
        setText(q(n, '.ed-ptype-desc'), typeBlurb(t));
        const used = catalog.value.types[t]?.used_by?.length ?? 0;
        const groups = sceneParams.types[t]?.groups?.reduce((a, g) => a + (g.params?.length ?? 0), 0) ?? 0;
        setText(q(n, '.ed-ptype-meta'), groups ? `${groups} settings` : used ? `in ${used} ${used === 1 ? 'template' : 'templates'}` : '');
        n.dataset.search = `${t} ${typeLabel(t)} ${typeBlurb(t)}`.toLowerCase();
      },
    });
    filterPicker();
  };
  const openPicker = (): void => {
    if (readOnly()) return;
    fillPicker();
    setHidden(picker, false);
    pickerSearch.value = '';
    filterPicker();
    pickerList.scrollTop = 0;
    pickerSearch.focus({ preventScroll: true });
  };
  function closePicker(): void {
    setHidden(picker, true);
  }
  pickerSearch.addEventListener('input', filterPicker);
  pickerSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePicker();
    if (e.key === 'Enter') {
      const first = (Array.from(pickerList.children) as HTMLElement[]).find((n) => !n.hidden);
      if (first) addScene(first.dataset.key ?? '');
    }
  });
  picker.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePicker();
  });
  q(root, '.ed-picker-close').addEventListener('click', closePicker);
  const onDocDown = (e: PointerEvent): void => {
    if (picker.hidden) return;
    const t = e.target as HTMLElement;
    if (picker.contains(t) || t.closest('.ed-addscene, .ed-addscene2')) return;
    closePicker();
  };
  document.addEventListener('pointerdown', onDocDown);
  q(root, '.ed-addscene').addEventListener('click', () => (picker.hidden ? openPicker() : closePicker()));
  q(root, '.ed-addscene2').addEventListener('click', openPicker);

  q(root, '.ed-addstep').addEventListener('click', () => {
    const t = draft();
    if (!t || !curCut()) return;
    const first = Object.keys(t.scenes)[0];
    edit((_t, cut) => void cut?.sequence.push({ scene: first, timing: { fill: 1 } }));
    stepIndex = (curCut()?.sequence.length ?? 1) - 1;
    tab = 'step';
    render();
  });

  const problemsEl = q(root, '.ed-problems');
  const focusPath = (raw: string): void => {
    const t = draft();
    if (!t) return;
    const text = raw.split(':')[0].trim();
    const parts = text.split('/');
    if (parts[0] === 'cuts' && parts[1] !== undefined && /^\d+$/.test(parts[1])) parts[1] = t.cuts[Number(parts[1])]?.id ?? parts[1];
    const path = parts.join('/');
    if (parts[0] === 'scenes' && parts[1]) {
      sceneId = parts[1];
      tab = 'scene';
    } else if (parts[0] === 'cuts' && parts[1]) {
      if (t.cuts.some((c) => c.id === parts[1])) store.setSelection({ cut: parts[1] });
      if (parts[2] === 'sequence' && /^\d+$/.test(parts[3] ?? '')) {
        stepIndex = Number(parts[3]);
        tab = 'step';
      } else tab = 'cut';
    } else tab = 'template';
    render();
    const candidates = qa<HTMLElement>(root, '[data-path]').filter((n) => {
      const p = n.getAttribute('data-path') ?? '';
      return p !== '' && (path === p || path.startsWith(`${p}/`) || p.startsWith(`${path}/`));
    });
    candidates.sort((a, b) => (b.getAttribute('data-path') ?? '').length - (a.getAttribute('data-path') ?? '').length);
    const target = candidates.find((n) => !n.closest('[hidden]'));
    if (target && target.offsetParent === null) {
      for (let f = target.closest<HTMLElement>('.ed-fold.is-folded, .pc-group.is-folded'); f; f = f.parentElement?.closest<HTMLElement>('.ed-fold.is-folded, .pc-group.is-folded') ?? null) {
        f.querySelector<HTMLButtonElement>('.ed-fold-toggle, .pc-gtoggle')?.click();
      }
    }
    const hit = candidates.find((n) => n.offsetParent !== null);
    if (hit) {
      hit.scrollIntoView({ block: 'nearest' });
      hit.focus?.({ preventScroll: true });
      hit.classList.add('is-flash');
      window.setTimeout(() => hit.classList.remove('is-flash'), 1200);
    }
  };

  const gutter = 132;
  let trackW = 600;
  const px = (f: number, total: number): string => `${((f / Math.max(1, total)) * trackW).toFixed(2)}px`;
  const lanesEl = q(root, '.ed-tl-lanes');
  const bodyEl = q(root, '.ed-tl-body');
  const playhead = q(root, '.ed-tl-playhead');
  const totalFrames = (): number => tl.dry?.frames ?? Math.round((curCut()?.seconds ?? 15) * 30);
  const fpsNow = (): number => tl.dry?.fps ?? 30;
  const effTrack = (st: State): string | undefined => {
    const track = st.kit?.music.find((m) => m.id === st.selection.track);
    return track && st.selection.cut && track.beds?.[st.selection.cut] ? track.id : undefined;
  };
  const barFrames = (): number => {
    const kit = store.state.kit;
    const cid = cutId();
    const trackId = store.state.selection.track;
    const track = kit?.music.find((m) => m.id === trackId);
    const bed = track?.beds?.[cid];
    const secs = bed?.bar_seconds ?? (track?.bpm ? barSeconds(track.bpm) : 2);
    return Math.max(1, secs * fpsNow());
  };

  const laneCreate = (): HTMLElement => {
    const lane = el(`<div class="ed-lane"><div class="ed-lane-label"><span class="ed-lane-pin">${icon('pin', 12)}</span><span class="ed-lane-text"></span></div><div class="ed-lane-track"><div class="ed-lane-bars"></div><div class="ed-lane-handle" title="Drag to change the timing"></div></div></div>`);
    const idx = (): number => Number(lane.dataset.index);
    lane.addEventListener('pointerdown', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.ed-lane-handle')) return;
      stepIndex = idx();
      tab = 'step';
      const track = q(lane, '.ed-lane-track').getBoundingClientRect();
      const f = ((e.clientX - track.left) / track.width) * totalFrames();
      player.seek(f);
      render();
    });
    const handle = q(lane, '.ed-lane-handle');
    handle.addEventListener('pointerdown', (e) => {
      const ln = lanes[idx()];
      if (!ln || readOnly() || ln.spans.length === 0) return;
      const timing = ln.step.timing as J;
      if (!('bars' in timing) && !('fill' in timing)) {
        ctx.toast('Fit steps take their time from the kit items; edit the items or the per item bars instead', 'info');
        return;
      }
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const track = q(lane, '.ed-lane-track').getBoundingClientRect();
      const total = totalFrames();
      const x0 = e.clientX;
      const len = ln.end - ln.start;
      let delta = 0;
      lane.classList.add('is-dragging');
      const move = (m: PointerEvent): void => {
        delta = ((m.clientX - x0) / track.width) * total;
        const nf = Math.max(1, len + delta);
        setStyleVar(lane, '--drag-end', px(ln.start + nf, total));
        setAttr(lane, 'data-tip', 'bars' in timing ? `${Math.max(1, Math.round(timing.bars + (delta / Math.max(1, ln.spans.length)) / barFrames()))} bars` : `weight ${Math.max(0.1, Math.round(timing.fill * (nf / len) * 10) / 10)}`);
      };
      const up = (ev: PointerEvent): void => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
        lane.classList.remove('is-dragging');
        setAttr(lane, 'data-tip', null);
        lane.style.removeProperty('--drag-end');
        if (ev.type === 'pointercancel' || Math.abs(delta) < 1) return;
        stepIndex = ln.index;
        editStep((s) => {
          const tm = s.timing as J;
          if ('bars' in tm) s.timing = { bars: Math.max(1, Math.round(tm.bars + (delta / Math.max(1, ln.spans.length)) / barFrames())) };
          else if ('fill' in tm) s.timing = { fill: Math.max(0.1, Math.round(tm.fill * ((len + delta) / len) * 10) / 10) };
        });
        render();
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
    return lane;
  };

  const laneUpdate = (node: HTMLElement, ln: Lane): void => {
    node.dataset.index = String(ln.index);
    setText(q(node, '.ed-lane-text'), `${ln.index + 1}. ${ln.label}`);
    setTitle(q(node, '.ed-lane-text'), ln.label);
    setHidden(q(node, '.ed-lane-pin'), !ln.step.start_at);
    setTitle(q(node, '.ed-lane-pin'), ln.step.start_at ? `Starts at ${ln.step.start_at.marker}` : '');
    setClass(node, 'is-selected', tab === 'step' && ln.index === stepIndex);
    setClass(node, 'is-dropped', tl.dry !== null && ln.spans.length === 0);
    const timing = ln.step.timing as J;
    setClass(node, 'is-fixed', !('bars' in timing) && !('fill' in timing));
    const total = totalFrames();
    const act = actHue(ln.act);
    patchList(q(node, '.ed-lane-bars'), ln.spans, {
      key: (s) => s.id,
      create: () => el('<div class="ed-bar"><span></span></div>'),
      update: (b, s) => {
        setStyleVar(b, '--l', px(s.start, total));
        setStyleVar(b, '--w', px(s.frames, total));
        setAttr(b, 'data-act', String(act));
        setText(b.firstElementChild, s.id);
        setTitle(b, `${s.id}  ${s.frames} frames`);
      },
    });
    const h = q(node, '.ed-lane-handle');
    setStyleVar(h, '--l', px(ln.end, total));
    setHidden(h, ln.spans.length === 0);
  };

  const rticks = q(root, '.ed-tl-rticks');
  const pins = q(root, '.ed-tl-pins');
  const lines = q(root, '.ed-tl-lines');
  const drawRuler = (): void => {
    const total = totalFrames();
    const fps = fpsNow();
    const width = trackW;
    const ticks = rulerTicks(total, fps, (width / total) * fps, 64);
    patchList(rticks, ticks, {
      key: (t) => String(t.frame),
      create: () => el('<i class="ed-tick"><b></b></i>'),
      update: (n, t) => {
        setStyleVar(n, '--p', px(t.frame, total));
        setText(n.firstElementChild, t.label);
      },
    });
    const markers = Object.entries(tl.dry?.markers ?? {}).sort((a, b) => a[1] - b[1]);
    const rowOf = new Map<string, number>();
    let lastAt = -1e9;
    let lastRow = 1;
    for (const [name, at] of markers) {
      const row = (at - lastAt) / total < 0.07 ? 1 - lastRow : 0;
      rowOf.set(name, row);
      lastAt = at;
      lastRow = row;
    }
    patchList(pins, markers, {
      key: ([name]) => name,
      create: () => el(`<i class="ed-pin"><span>${icon('pin', 12)}</span><b></b></i>`),
      update: (n, [name, at]) => {
        setStyleVar(n, '--p', px(at, total));
        setStyleVar(n, '--row', String(rowOf.get(name) ?? 0));
        setText(n.querySelector('b'), name);
      },
    });
    const bar = barFrames();
    const bl: Array<{ id: string; f: number; kind: string }> = [];
    for (let f = 0, i = 0; f <= total && i < 400; f += bar, i += 1) bl.push({ id: `b${i}`, f, kind: 'bar' });
    for (const [name, at] of markers) bl.push({ id: `m${name}`, f: at, kind: 'marker' });
    patchList(lines, bl, {
      key: (b) => b.id,
      create: () => el('<i class="ed-line"></i>'),
      update: (n, b) => {
        setStyleVar(n, '--p', px(b.f, total));
        n.dataset.kind = b.kind;
      },
    });
  };

  const drawTimeline = (): void => {
    trackW = Math.max(200, bodyEl.clientWidth - gutter - 10);
    const t = draft();
    lanes = t ? mapLanes(curCut(), t.scenes, tl.dry?.shots ?? []) : [];
    patchList(lanesEl, lanes, { key: (l) => l.key, create: laneCreate, update: laneUpdate });
    drawRuler();
    setText(q(root, '.ed-tl-status'), tl.error ? tl.error : tl.dry ? `${(tl.dry.frames / tl.dry.fps).toFixed(1)} s, ${tl.dry.frames} frames` : store.state.kit ? 'Measuring' : 'Pick a kit to measure the steps');
    setClass(q(root, '.ed-tl-status'), 'is-error', !!tl.error);
    setStyleVar(playhead, '--p', px(player.frame(), totalFrames()));
  };

  const ruler = q(root, '.ed-tl-ruler');
  ruler.addEventListener('pointerdown', (e) => {
    const r = q(root, '.ed-tl-rtrack').getBoundingClientRect();
    const seek = (ev: PointerEvent): void => player.seek(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * totalFrames());
    seek(e);
    ruler.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent): void => seek(m);
    const up = (): void => {
      ruler.removeEventListener('pointermove', move);
      ruler.removeEventListener('pointerup', up);
      ruler.removeEventListener('pointercancel', up);
      ruler.removeEventListener('lostpointercapture', up);
    };
    ruler.addEventListener('pointermove', move);
    ruler.addEventListener('pointerup', up);
    ruler.addEventListener('pointercancel', up);
    ruler.addEventListener('lostpointercapture', up);
  });
  const roBody = new ResizeObserver(() => drawTimeline());
  roBody.observe(bodyEl);
  const offFrame = player.events.on('frame', ({ frame }) => setStyleVar(playhead, '--p', px(frame, totalFrames())));

  let tlTimer = 0;
  const measure = (): void => {
    window.clearTimeout(tlTimer);
    tlTimer = window.setTimeout(() => void runMeasure(), 450);
  };
  const runMeasure = async (): Promise<void> => {
    const st = store.state;
    const d = st.templateDraft;
    if (!active || !st.kitId || !d || st.validation.length > 0 || !st.selection.cut || !d.cuts.some((c) => c.id === st.selection.cut)) return;
    const body = { kit: st.kitId, document: d, cut: st.selection.cut, aspect: st.selection.aspect ?? d.aspects[0], track: effTrack(st), dry: true };
    const sig = JSON.stringify(body) + JSON.stringify(st.kit?.music);
    if (sig === tl.sig) return;
    if ((await store.validateDraft()).length > 0) return;
    if (store.state.templateDraft !== d) return;
    const seq = ++tl.seq;
    try {
      const r = await ctx.client.post<DryBuild>('/api/builds', body);
      if (seq !== tl.seq) return;
      tl = { dry: r, error: null, sig, seq };
    } catch (e) {
      if (seq !== tl.seq) return;
      tl = { dry: tl.dry, error: e instanceof Error ? e.message.split('\n')[0] : String(e), sig, seq };
    }
    render();
  };

  let pvTimer = 0;
  const schedulePreview = (): void => {
    window.clearTimeout(pvTimer);
    const wait = fastPreview ? 280 : 800;
    fastPreview = false;
    pvTimer = window.setTimeout(() => void runPreview(), wait);
  };
  const runPreview = async (): Promise<void> => {
    const st = store.state;
    const d = st.templateDraft;
    if (!active || !st.kitId || !d || st.validation.length > 0 || !st.selection.cut || !d.cuts.some((c) => c.id === st.selection.cut)) return;
    const body = { kit: st.kitId, document: d, cut: st.selection.cut, aspect: st.selection.aspect ?? d.aspects[0], track: effTrack(st) };
    const sig = JSON.stringify(body) + JSON.stringify(st.kit?.assets) + JSON.stringify(st.kit?.info);
    if (sig === previewSig) return;
    if ((await store.validateDraft()).length > 0) return;
    if (store.state.templateDraft !== d) {
      schedulePreview();
      return;
    }
    previewSig = sig;
    const seq = ++previewSeq;
    player.setBusy(true);
    setText(q(root, '.ed-preview-state'), 'Building');
    try {
      const r = await ctx.client.post<{ id: string }>('/api/preview', body);
      const job = await store.jobs.wait(r.id, () => ctx.client.get(`/api/jobs/${encodeURIComponent(r.id)}`));
      if (seq !== previewSeq) return;
      if (job.state === 'done' && job.result) {
        player.setError(null);
        await player.load(job.result as unknown as PreviewResult);
        setText(q(root, '.ed-preview-state'), 'Draft preview');
      } else {
        previewSig = '';
        player.setError(job.error || job.message || 'The preview did not build');
        setText(q(root, '.ed-preview-state'), 'Not built');
      }
    } catch (e) {
      if (seq !== previewSeq) return;
      previewSig = '';
      player.setError(e instanceof Error ? e.message : String(e));
      setText(q(root, '.ed-preview-state'), 'Not built');
    } finally {
      if (seq === previewSeq) player.setBusy(false);
    }
  };

  const fillList = (id: string, values: string[]): void => {
    const dl = q(root, `#${id}`);
    patchList(dl, [...new Set(values)].sort(), { key: (v) => v, create: () => document.createElement('option'), update: (n, v) => void ((n as HTMLOptionElement).value = v) });
  };

  const render = (): void => {
    const st: State = store.state;
    const d = st.templateDraft;
    setHidden(q(root, '.ed-chooser'), !!d);
    if (!d) {
      setText(q(root, '.ed-name'), 'No template');
      return;
    }
    if (!d.scenes[sceneId]) sceneId = Object.keys(d.scenes)[0] ?? '';
    const cut = curCut();
    if (cut && stepIndex >= cut.sequence.length) stepIndex = Math.max(0, cut.sequence.length - 1);
    const ro = readOnly();
    setText(q(root, '.ed-name'), d.name);
    const origin = q(root, '.ed-origin');
    setText(origin, d.origin === 'builtin' ? 'Built-in' : 'User');
    setAttr(origin, 'data-tone', d.origin === 'builtin' ? '' : 'info');
    setHidden(q(root, '.ed-dirty'), !st.dirty);
    setClass(root, 'is-readonly', ro);
    const errs = st.validation;
    const banner = q(root, '.ed-banner');
    setClass(banner, 'is-readonly', ro);
    setClass(banner, 'is-bad', !ro && errs.length > 0);
    setText(q(root, '.ed-banner-text'), ro ? 'Built-in templates are read only. Duplicate this one to change it.' : errs.length ? `${errs.length} ${errs.length === 1 ? 'problem' : 'problems'} to fix before this can be saved` : st.dirty ? 'Valid. Unsaved changes.' : 'Valid and saved.');
    setHidden(q(root, '.ed-dup'), !ro);
    setDisabled(q<HTMLButtonElement>(root, '.ed-save'), ro || !st.dirty || errs.length > 0);
    setDisabled(q<HTMLButtonElement>(root, '.ed-revert'), !st.dirty);
    setDisabled(q<HTMLButtonElement>(root, '.ed-saveas'), false);
    setDisabled(q<HTMLButtonElement>(root, '.ed-addscene'), ro);
    setDisabled(q<HTMLButtonElement>(root, '.ed-addstep'), ro);
    const exp = q<HTMLAnchorElement>(root, '.ed-export');
    const href = signedUrl(`/api/templates/${encodeURIComponent(d.id)}/export`);
    if (exp.getAttribute('href') !== href) exp.setAttribute('href', href);
    setText(q(root, '.ed-problems-count'), String(errs.length));
    setAttr(root.querySelector('.ed-problems-count'), 'data-tone', errs.length ? 'error' : 'ok');
    patchList(problemsEl, errs, {
      key: (e) => e,
      create: (e) => {
        const b = el<HTMLButtonElement>(`<button type="button" class="ed-problem"><span class="ed-problem-where"></span><span class="ed-problem-what"></span><span class="ed-problem-go">${icon('chevronRight', 12)}</span></button>`);
        b.addEventListener('click', () => focusPath(e));
        return b;
      },
      update: (n, e) => {
        const cut = e.indexOf(': ');
        const where = cut > 0 && !e.slice(0, cut).includes(' ') ? e.slice(0, cut) : '';
        setText(q(n, '.ed-problem-where'), where ? placeOf(where) : 'Template');
        setText(q(n, '.ed-problem-what'), where ? e.slice(cut + 2) : e);
        setTitle(n, `${e}\nClick to go to this field`);
      },
    });
    setHidden(q(root, '.ed-problems-empty'), errs.length > 0);
    const fps = tl.dry?.fps ?? 30;
    const durs = new Map<string, number>();
    for (const ln of mapLanes(cut, d.scenes, tl.dry?.shots ?? [])) {
      const f = ln.spans.reduce((a, s) => a + s.frames, 0);
      if (f > 0) durs.set(ln.step.scene, (durs.get(ln.step.scene) ?? 0) + f);
    }
    patchList(scenesEl, Object.entries(d.scenes), {
      key: ([id]) => id,
      create: sceneRow,
      update: (n, [id, s]) => {
        setText(q(n, '.ed-scene-id'), id);
        setText(q(n, '.ed-scene-type'), `${typeLabel(s.type)}${s.act ? `, ${s.act}` : ''}`);
        setTitle(q(n, '.ed-scene-type'), s.label ?? s.type);
        setHtml(q(n, '.ed-scene-icon'), icon(iconForType(s.type), 16), s.type);
        const f = durs.get(id);
        setText(q(n, '.ed-scene-dur'), f ? `${(f / fps).toFixed(1)} s` : tl.dry ? 'unused' : '');
        setTitle(q(n, '.ed-scene-dur'), f ? `${f} frames in cut ${cut?.id ?? ''}` : tl.dry ? `Cut ${cut?.id ?? ''} does not play this scene` : '');
        setClass(n, 'is-unused', !!tl.dry && !f);
        q(n, '.ed-act').dataset.act = String(actHue(s.act ?? ''));
        setClass(n, 'is-selected', tab === 'scene' && id === sceneId);
        for (const b of qa<HTMLButtonElement>(n, '.ed-scene-ops button')) setDisabled(b, ro);
      },
    });
    setHidden(q(root, '.ed-scenes-empty'), Object.keys(d.scenes).length > 0);
    setDisabled(q<HTMLButtonElement>(root, '.ed-addscene2'), ro);
    setText(q(root, '.ed-tabhint'), TAB_HINTS[tab]);
    syncOptions(cutSel, d.cuts.map((c) => ({ value: c.id, label: `${c.id}, ${c.seconds}s` })), st.selection.cut ?? '');
    aspectSeg.set(st.selection.aspect);
    aspectSeg.enable(d.aspects);
    if (st.selection.aspect) {
      const [aw, ah] = st.selection.aspect.split(':').map(Number);
      player.setAspect(aw, ah);
    }
    tabs.set(tab);
    for (const name of ['template', 'cut', 'scene', 'step'] as const) setHidden(paneOf(name), tab !== name);
    const kit = st.kit;
    fillList('ed-dl-from', [
      'info.product.name', 'info.product.by', 'info.product.tagline', 'info.product.url', 'info.product.repository', 'info.product.licence',
      'info.platforms', 'info.features.title', 'info.cta.text', 'info.cta.url', 'item.title', 'item.sub', 'item.id', 'item.claim',
      ...Object.keys(kit?.info.copy ?? {}).map((k) => `info.copy.${k}`),
      ...Object.keys(kit?.style.palette ?? {}).map((k) => `style.palette.${k}`),
    ]);
    fillList('ed-dl-claim', ['item.claim', 'item.id', ...(kit?.info.claims ?? []).map((c) => c.id)]);
    fillList('ed-dl-role', ['item.take', 'features.take', ...catalog.roles(), ...(kit?.assets ?? []).map((a) => a.role ?? '').filter(Boolean)]);
    fillList('ed-dl-act', Object.values(d.scenes).map((s) => s.act ?? '').filter(Boolean));
    for (const fn of refreshers) fn();
    drawTimeline();
  };

  const run = async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    try {
      return await fn();
    } catch (e) {
      ctx.toast(e instanceof Error ? e.message : String(e), 'error');
      return null;
    }
  };

  const duplicateDialog = async (): Promise<boolean> => {
    const d = draft();
    if (!d) return false;
    const r = await ctx.dialogs.form({
      title: 'Save as a new template',
      ok: 'Save as',
      fields: [
        { name: 'id', label: 'Id', value: `${d.id}-copy`.slice(0, 60), required: true, pattern: SLUG, hint: 'Lowercase letters, digits and dashes', error: 'Use lowercase letters, digits and dashes' },
        { name: 'name', label: 'Name', value: d.origin === 'builtin' ? `${d.name} copy` : d.name, required: true },
      ],
    });
    if (!r) return false;
    const edited = clone(d);
    const wasBuiltin = d.origin === 'builtin';
    const done = await run(async () => {
      await store.duplicateTemplate(d.id, String(r.id), String(r.name));
      if (!wasBuiltin) {
        store.revertDraft();
        const copy = store.state.templateDraft as Template;
        store.setDraft(() => ({ ...edited, id: copy.id, name: String(r.name), origin: 'user' as const, based_on: copy.based_on ?? `${d.id}@${d.version}`, version: copy.version }));
        await store.saveTemplate();
      }
      return true;
    });
    if (done) ctx.toast('Saved as a new template', 'ok');
    return !!done;
  };

  saveFromLink(q<HTMLAnchorElement>(root, '.ed-export'), () => {
    const id = draft()?.id;
    return id ? { template: id } : null;
  });
  q(root, '.ed-dup').addEventListener('click', () => void duplicateDialog());
  q(root, '.ed-saveas').addEventListener('click', () => void duplicateDialog());
  q(root, '.ed-save').addEventListener('click', async () => {
    const ok = await run(async () => {
      await store.saveTemplate();
      return true;
    });
    if (ok) ctx.toast('Template saved', 'ok');
  });
  q(root, '.ed-revert').addEventListener('click', () => store.revertDraft());
  q(root, '.ed-validate').addEventListener('click', async () => {
    const errs = await store.validateDraft();
    ctx.toast(errs.length ? `${errs.length} ${errs.length === 1 ? 'problem' : 'problems'} found; showing the first` : 'The template is valid', errs.length ? 'error' : 'ok');
    if (errs.length) focusPath(errs[0]);
  });

  const SPLIT_KEY = 'formpromo.editor.inspector';
  const split = q(root, '.ed-split');
  const clampRight = (w: number): number => Math.round(Math.max(320, Math.min(w, Math.max(320, root.clientWidth - 240 - 520))));
  const applyRight = (w: number | null): void => {
    if (w === null) root.style.removeProperty('--ed-right');
    else setStyleVar(root, '--ed-right', `${clampRight(w)}px`);
  };
  try {
    const saved = Number(localStorage.getItem(SPLIT_KEY));
    if (saved > 0) applyRight(saved);
  } catch {
    applyRight(null);
  }
  split.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    split.setPointerCapture(e.pointerId);
    const right = root.getBoundingClientRect().right;
    setClass(root, 'is-resizing', true);
    const move = (m: PointerEvent): void => applyRight(right - m.clientX);
    const up = (): void => {
      split.removeEventListener('pointermove', move);
      split.removeEventListener('pointerup', up);
      split.removeEventListener('pointercancel', up);
      setClass(root, 'is-resizing', false);
      try {
        localStorage.setItem(SPLIT_KEY, String(q(root, '.ed-right').getBoundingClientRect().width | 0));
      } catch {
        return;
      }
    };
    split.addEventListener('pointermove', move);
    split.addEventListener('pointerup', up);
    split.addEventListener('pointercancel', up);
  });
  split.addEventListener('dblclick', () => {
    applyRight(null);
    try {
      localStorage.removeItem(SPLIT_KEY);
    } catch {
      return;
    }
  });
  const fileInput = q<HTMLInputElement>(root, '.ed-file');
  q(root, '.ed-import').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    fileInput.value = '';
    if (!f) return;
    const id = await importFlow(ctx, f);
    if (id) await store.selectTemplate(id);
  });
  q(root, '.ed-ch-dup').addEventListener('click', () => ctx.go('templates'));
  q(root, '.ed-ch-blank').addEventListener('click', async () => {
    const r = await ctx.dialogs.form({
      title: 'New blank template',
      ok: 'Create',
      fields: [
        { name: 'name', label: 'Name', required: true },
        { name: 'id', label: 'Id', required: true, pattern: SLUG, hint: 'Lowercase letters, digits and dashes', error: 'Use lowercase letters, digits and dashes' },
      ],
    });
    if (r) await run(() => store.createTemplate(String(r.id), String(r.name)));
  });

  const onChange = (): void => {
    render();
    if (active) {
      measure();
      schedulePreview();
    }
  };
  const offs = (['draft', 'template', 'selection', 'kit'] as const).map((ev) => store.events.on(ev, onChange));
  offs.push(catalog.events.on('change', render));
  void catalog.load();
  void loadSceneParams();
  render();

  return {
    shown() {
      active = true;
      tl.sig = '';
      previewSig = '';
      if (sceneParamsState === 'missing') void loadSceneParams();
      render();
      measure();
      schedulePreview();
    },
    hidden() {
      active = false;
      closePicker();
      if (player.playing()) player.pause();
    },
    dispose() {
      document.removeEventListener('pointerdown', onDocDown);
      offs.forEach((off) => off());
      offFrame();
      roPlayer.disconnect();
      roBody.disconnect();
      player.dispose();
    },
  };
}

const descriptor: PanelDescriptor = { id: 'editor', title: 'Template editor', icon: 'editor', order: 50, placement: 'page', mount: mountEditor };

export default descriptor;
