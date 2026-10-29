import '../styles/p-editor.css';
import { barSeconds, rulerTicks } from '../engine/timing';
import type { State } from '../engine/store';
import type { Aspect, Cut, PreviewResult, Scene, Step, Template } from '../engine/types';
import { ASPECTS } from '../engine/types';
import { el, escapeHtml, patchList, q, qa, setAttr, setClass, setDisabled, setHidden, setStyleVar, setText, setTitle, setValue } from '../ui/dom';
import type { PanelCtx, PanelDescriptor, PanelHandle } from '../ui/panel';
import { createPlayer } from '../ui/player';
import { segmented, switchControl } from '../ui/widgets';
import { importFlow } from './templates';

type J = any;
type Tab = 'template' | 'cut' | 'scene' | 'step';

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
const KINDS = [
  { value: 'none', label: 'Unbound' },
  { value: 'text', label: 'Text' },
  { value: 'from', label: 'Kit field' },
  { value: 'claim', label: 'Claim' },
  { value: 'role', label: 'Asset role' },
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

const valueOf = (b: J): string => {
  const k = kindOf(b);
  return k === 'none' ? '' : String(b[k] ?? '');
};

const fallbackOf = (b: J): string => {
  const k = kindOf(b);
  if (k === 'from') return String(b.fallback_from ?? b.fallback ?? '');
  if (k === 'role') return String(b.fallback_role ?? '');
  return '';
};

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
<div class="ed-sec-head ed-problems-head"><span>Problems</span><span class="badge ed-problems-count">0</span></div>
<div class="ed-problems"></div>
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
<div class="ed-tabs"></div>
<div class="ed-panes">
<div class="ed-pane" data-pane="template"></div>
<div class="ed-pane" data-pane="cut"></div>
<div class="ed-pane" data-pane="scene"></div>
<div class="ed-pane" data-pane="step"></div>
</div>
</div>
<div class="ed-chooser" hidden><div class="ed-chooser-box"><div class="ed-chooser-icon">${icon('editor', 22)}</div><div class="ed-chooser-title">Pick a template to edit</div><div class="ed-chooser-text">Built-in templates are read only. Duplicate one to make it yours, or start from a blank template.</div><div class="ed-chooser-actions"><button type="button" class="btn btn-primary ed-ch-dup">Duplicate a built-in</button><button type="button" class="btn ed-ch-blank">Start blank</button></div></div></div>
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
  let paramsInvalid = false;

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

  const sPane = section('Scene');
  const sceneIdText = el(`<div class="ed-idrow"><span class="ed-idrow-id mono"></span><button type="button" class="btn btn-sm ed-rename">Rename</button></div>`);
  sPane.appendChild(sceneIdText);
  sPane.append(
    selectInput({
      label: 'Type',
      options: () => [...new Set([...catalog.sceneTypes(), curScene()?.type ?? ''].filter(Boolean))].sort().map((t) => ({ value: t, label: t })),
      get: () => curScene()?.type ?? '',
      set: (v) => edit((t) => void (t.scenes[sceneId] && (t.scenes[sceneId].type = v))),
      path: () => `scenes/${sceneId}/type`,
    }),
    textInput({ label: 'Act', list: 'ed-dl-act', get: () => curScene()?.act ?? '', set: (v) => edit((t) => {
      const s = t.scenes[sceneId];
      if (!s) return;
      if (v) s.act = v;
      else delete s.act;
    }), path: () => `scenes/${sceneId}/act` }),
    textInput({ label: 'Label', get: () => curScene()?.label ?? '', set: (v) => edit((t) => {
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
  sPane.appendChild(trans);
  const paramsArea = el<HTMLTextAreaElement>('<textarea class="textarea ed-json mono" rows="6" spellcheck="false"></textarea>');
  const paramsField = field('Params (JSON)', paramsArea, '');
  paramsArea.addEventListener('input', () => {
    let parsed: unknown;
    try {
      parsed = paramsArea.value.trim() === '' ? {} : JSON.parse(paramsArea.value);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Params must be a JSON object');
    } catch (e) {
      paramsInvalid = true;
      paramsArea.classList.add('is-invalid');
      setText(q(paramsField, '.field-error'), e instanceof Error ? e.message : 'Not valid JSON');
      q(paramsField, '.field-error').classList.remove('is-hint');
      return;
    }
    paramsInvalid = false;
    paramsArea.classList.remove('is-invalid');
    q(paramsField, '.field-error').classList.add('is-hint');
    edit((t) => {
      const s = t.scenes[sceneId];
      if (!s) return;
      if (Object.keys(parsed as object).length) s.params = parsed as J;
      else delete s.params;
    });
  });
  refreshers.push(() => {
    const s = curScene();
    if (!paramsInvalid) setValue(paramsArea, s?.params && Object.keys(s.params).length ? JSON.stringify(s.params, null, 2) : '');
    setAttr(paramsArea, 'data-path', `scenes/${sceneId}/params`);
    setDisabled(paramsArea, readOnly());
    if (!paramsInvalid) {
      const keys = s ? catalog.value.types[s.type]?.params ?? [] : [];
      setText(q(paramsField, '.field-error'), keys.length ? `Keys this type reads: ${keys.join(', ')}` : 'This type reads no params');
    }
  });
  sPane.appendChild(paramsField);
  const slotsWrap = el('<div class="ed-slots"><div class="ed-pane-title">Slots</div><div class="ed-slotlist"></div></div>');
  sPane.appendChild(slotsWrap);
  paneOf('scene').appendChild(sPane);

  const setBinding = (slotName: string, kind: string, value: string, fb: string, many: boolean): void => {
    edit((t) => {
      const s = t.scenes[sceneId];
      if (!s) return;
      s.slots = s.slots ?? {};
      let b: J;
      if (kind === 'none') {
        delete s.slots[slotName];
        if (!Object.keys(s.slots).length) delete s.slots;
        return;
      }
      if (kind === 'text') b = { text: value };
      else if (kind === 'claim') b = { claim: value };
      else if (kind === 'from') {
        b = { from: value };
        if (fb) b[/^(info|style|item)\./.test(fb) ? 'fallback_from' : 'fallback'] = fb;
      } else {
        b = { role: value };
        if (fb) b.fallback_role = fb;
        if (many) b.many = true;
      }
      s.slots[slotName] = b;
    });
  };

  const slotCreate = (): HTMLElement => {
    const row = el(`<div class="ed-slot"><div class="ed-slot-name mono"></div><select class="select ed-slot-kind"></select><input class="input ed-slot-value" type="text" spellcheck="false" autocomplete="off"><input class="input ed-slot-fb" type="text" spellcheck="false" autocomplete="off" placeholder="Fallback"><label class="ed-slot-many"><input type="checkbox"><span>many</span></label></div>`);
    const kind = q<HTMLSelectElement>(row, '.ed-slot-kind');
    const value = q<HTMLInputElement>(row, '.ed-slot-value');
    const fb = q<HTMLInputElement>(row, '.ed-slot-fb');
    const many = q<HTMLInputElement>(row, '.ed-slot-many input');
    const apply = (): void => setBinding(row.dataset.key ?? '', kind.value, value.value, fb.value, many.checked);
    kind.addEventListener('change', apply);
    value.addEventListener('input', apply);
    fb.addEventListener('input', apply);
    many.addEventListener('change', apply);
    return row;
  };
  const slotUpdate = (row: HTMLElement, name: string): void => {
    const b = curScene()?.slots?.[name] as J;
    const k = kindOf(b);
    setText(q(row, '.ed-slot-name'), name);
    const kind = q<HTMLSelectElement>(row, '.ed-slot-kind');
    syncOptions(kind, KINDS, k);
    const value = q<HTMLInputElement>(row, '.ed-slot-value');
    const fb = q<HTMLInputElement>(row, '.ed-slot-fb');
    const many = q<HTMLInputElement>(row, '.ed-slot-many input');
    setValue(value, valueOf(b));
    setValue(fb, fallbackOf(b));
    if (many.checked !== !!b?.many) many.checked = !!b?.many;
    setAttr(value, 'list', k === 'from' ? 'ed-dl-from' : k === 'claim' ? 'ed-dl-claim' : k === 'role' ? 'ed-dl-role' : null);
    setAttr(fb, 'list', k === 'from' ? 'ed-dl-from' : k === 'role' ? 'ed-dl-role' : null);
    setAttr(row, 'data-path', `scenes/${sceneId}/slots/${name}`);
    setAttr(value, 'data-path', `scenes/${sceneId}/slots/${name}`);
    setAttr(value, 'placeholder', k === 'text' ? 'Fixed wording' : k === 'from' ? 'info.product.name' : k === 'claim' ? 'claim id' : k === 'role' ? 'asset role' : '');
    setHidden(value, k === 'none');
    setHidden(fb, k !== 'from' && k !== 'role');
    setHidden(q(row, '.ed-slot-many'), k !== 'role');
    const ro = readOnly();
    for (const c of [kind, value, fb, many]) setDisabled(c, ro);
  };
  refreshers.push(() => {
    const s = curScene();
    const names = s ? [...new Set([...(catalog.value.types[s.type]?.slots ?? []), ...Object.keys(s.slots ?? {})])] : [];
    patchList(q(slotsWrap, '.ed-slotlist'), names, { key: (n) => n, create: slotCreate, update: slotUpdate });
    setText(q(sceneIdText, '.ed-idrow-id'), sceneId);
    setDisabled(q<HTMLButtonElement>(sceneIdText, '.ed-rename'), readOnly() || !s);
  });
  q(sceneIdText, '.ed-rename').addEventListener('click', async () => {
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
    edit((_t, cut) => void (cut && cut.sequence.splice(stepIndex, 1)));
    stepIndex = Math.max(0, stepIndex - 1);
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
    const row = el(`<div class="ed-scene"><i class="ed-act"></i><div class="ed-scene-main"><span class="ed-scene-id mono"></span><span class="ed-scene-type"></span></div><span class="ed-scene-ops"><button type="button" class="icon-btn ed-sc-up" aria-label="Move up" title="Move up">${icon('arrowUp', 16)}</button><button type="button" class="icon-btn ed-sc-down" aria-label="Move down" title="Move down">${icon('arrowDown', 16)}</button><button type="button" class="icon-btn ed-sc-dup" aria-label="Duplicate scene" title="Duplicate scene">${icon('duplicate', 16)}</button><button type="button" class="icon-btn ed-sc-del" aria-label="Delete scene" title="Delete scene">${icon('trash', 16)}</button></span></div>`);
    const id = (): string => row.dataset.key ?? '';
    row.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.ed-scene-ops')) return;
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

  q(root, '.ed-addscene').addEventListener('click', (e) => {
    const types = catalog.sceneTypes();
    ctx.popup.below(e.currentTarget as HTMLElement, types.map((t) => ({
      label: t,
      hint: (catalog.value.types[t]?.slots ?? []).length ? `${catalog.value.types[t].slots.length} slots` : '',
      run: () => {
        const t0 = draft();
        if (!t0) return;
        let id = t;
        let n = 2;
        while (t0.scenes[id]) id = `${t}-${n++}`;
        const sample = clone((catalog.value.types[t]?.sample ?? { type: t }) as Scene);
        edit((tt) => void (tt.scenes[id] = sample));
        sceneId = id;
        tab = 'scene';
        render();
      },
    })), 240);
  });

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
      const up = (): void => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
        lane.classList.remove('is-dragging');
        setAttr(lane, 'data-tip', null);
        lane.style.removeProperty('--drag-end');
        if (Math.abs(delta) < 1) return;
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
    drawTimeline();
  };

  let pvTimer = 0;
  const schedulePreview = (): void => {
    window.clearTimeout(pvTimer);
    pvTimer = window.setTimeout(() => void runPreview(), 800);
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
    const href = `/api/templates/${encodeURIComponent(d.id)}/export`;
    if (exp.getAttribute('href') !== href) exp.setAttribute('href', href);
    setText(q(root, '.ed-problems-count'), String(errs.length));
    setAttr(root.querySelector('.ed-problems-count'), 'data-tone', errs.length ? 'error' : 'ok');
    patchList(problemsEl, errs, {
      key: (e) => e,
      create: (e) => {
        const b = el<HTMLButtonElement>('<button type="button" class="ed-problem"></button>');
        b.addEventListener('click', () => focusPath(e));
        return b;
      },
      update: (n, e) => {
        setText(n, e);
        setTitle(n, e);
      },
    });
    patchList(scenesEl, Object.entries(d.scenes), {
      key: ([id]) => id,
      create: sceneRow,
      update: (n, [id, s]) => {
        setText(q(n, '.ed-scene-id'), id);
        setText(q(n, '.ed-scene-type'), `${s.type}${s.act ? `, ${s.act}` : ''}`);
        q(n, '.ed-act').dataset.act = String(actHue(s.act ?? ''));
        setClass(n, 'is-selected', tab === 'scene' && id === sceneId);
        for (const b of qa<HTMLButtonElement>(n, '.ed-scene-ops button')) setDisabled(b, ro);
      },
    });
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
    ctx.toast(errs.length ? `${errs.length} ${errs.length === 1 ? 'problem' : 'problems'} found` : 'The template is valid', errs.length ? 'error' : 'ok');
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
  render();

  return {
    shown() {
      active = true;
      tl.sig = '';
      previewSig = '';
      render();
      measure();
      schedulePreview();
    },
    hidden() {
      active = false;
      if (player.playing()) player.pause();
    },
    dispose() {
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
