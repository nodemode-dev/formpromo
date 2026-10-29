import '../styles/param-controls.css';
import { el, escapeHtml, patchList, q, setAttr, setClass, setDisabled, setHidden, setStyleVar, setText, setTitle, setValue, syncOptions } from './dom';
import { icon } from './icons';
import { HEX, colorField, segmented, slider, switchControl } from './widgets';

export type ParamKind = 'choice' | 'number' | 'toggle' | 'colour' | 'text';

export interface ParamOption {
  value: string | number | boolean;
  label: string;
  help?: string;
}

export interface ParamWhen {
  key: string;
  in?: unknown[];
  not_in?: unknown[];
  equals?: unknown;
}

export interface ParamSpec {
  key: string;
  label: string;
  kind: ParamKind;
  default?: unknown;
  options?: ParamOption[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  help?: string;
  placeholder?: string;
  when?: ParamWhen;
}

export interface ParamGroup {
  id: string;
  label: string;
  help?: string;
  params: ParamSpec[];
}

export interface SceneParamType {
  label?: string;
  description?: string;
  groups: ParamGroup[];
}

export interface SceneParams {
  format?: string;
  format_version?: number;
  types: Record<string, SceneParamType>;
}

export interface PaletteEntry {
  name: string;
  hex: string;
}

export interface ParamState {
  own: Record<string, unknown>;
  base?: Record<string, unknown>;
  disabled: boolean;
  palette: PaletteEntry[];
  overridden?: Set<string>;
  overrideNote?: string;
  pathOf: (key: string) => string;
}

export interface ParamPanel {
  el: HTMLElement;
  type: string;
  keys(): string[];
  set(state: ParamState): void;
}

export interface ParamPanelOptions {
  onChange(key: string, value: unknown): void;
  onReset(keys: string[]): void;
  folded: Set<string>;
  openGroups?: number;
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function readableType(type: string): string {
  const s = type.replace(/[-_]+/g, ' ').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : type;
}

export function decimalsOf(step: number | undefined): number {
  if (!step || !Number.isFinite(step)) return 0;
  const s = String(step);
  if (s.includes('e-')) return Number(s.split('e-')[1]) || 0;
  return s.includes('.') ? s.split('.')[1].length : 0;
}

export function whenHolds(when: ParamWhen | undefined, value: (key: string) => unknown): boolean {
  if (!when || !when.key) return true;
  const v = value(when.key);
  if (Array.isArray(when.in) && !when.in.some((x) => same(x, v))) return false;
  if (Array.isArray(when.not_in) && when.not_in.some((x) => same(x, v))) return false;
  if ('equals' in when && !same(when.equals, v)) return false;
  return true;
}

export function formatValue(p: ParamSpec, v: unknown): string {
  if (v === undefined || v === null || v === '') return 'not set';
  if (p.kind === 'choice') return p.options?.find((o) => same(o.value, v))?.label ?? String(v);
  if (p.kind === 'toggle') return v ? 'On' : 'Off';
  if (p.kind === 'number' && typeof v === 'number') return `${v.toFixed(decimalsOf(p.step))}${p.unit ? ` ${p.unit}` : ''}`;
  return String(v);
}

interface Row {
  spec: ParamSpec;
  node: HTMLElement;
  set(value: unknown, st: ParamState): void;
}

function buildRow(spec: ParamSpec, emit: (v: unknown) => void, reset: () => void): Row {
  const node = el(`<div class="pc-row" data-kind="${escapeHtml(spec.kind)}"><div class="pc-head"><i class="pc-mark" aria-hidden="true"></i><span class="pc-label"></span><span class="pc-note"></span><span class="pc-inline"></span><button type="button" class="icon-btn pc-reset" aria-label="Back to the default" title="Back to the default">${icon('refresh', 13)}</button></div><div class="pc-ctl"></div><div class="pc-help"></div></div>`);
  setText(q(node, '.pc-label'), spec.label);
  setTitle(q(node, '.pc-label'), spec.key);
  const help = q(node, '.pc-help');
  setText(help, spec.help ?? '');
  setHidden(help, !spec.help);
  q(node, '.pc-reset').addEventListener('click', reset);
  const ctl = q(node, '.pc-ctl');
  const inline = q(node, '.pc-inline');
  const opts = spec.options ?? [];
  const optionOf = (raw: string): unknown => opts.find((o) => String(o.value) === raw)?.value ?? raw;

  if (spec.kind === 'choice' && opts.length > 0 && opts.length <= 5) {
    const seg = segmented<string>(opts.map((o) => ({ value: String(o.value), label: o.label, title: o.help ?? o.label })), (v) => emit(optionOf(v)), spec.label);
    seg.el.classList.add('pc-seg');
    setStyleVar(seg.el, '--seg-min', `${Math.max(48, Math.round(Math.max(...opts.map((o) => o.label.length)) * 6.4 + 18))}px`);
    ctl.appendChild(seg.el);
    return {
      spec,
      node,
      set: (v, st) => {
        seg.set(v === undefined ? null : String(v));
        seg.enable(st.disabled ? [] : null);
      },
    };
  }
  if (spec.kind === 'choice') {
    const sel = el<HTMLSelectElement>(`<select class="select pc-select" aria-label="${escapeHtml(spec.label)}"></select>`);
    sel.addEventListener('change', () => emit(optionOf(sel.value)));
    ctl.appendChild(sel);
    return {
      spec,
      node,
      set: (v, st) => {
        syncOptions(sel, opts.map((o) => ({ value: String(o.value), label: o.label })), v === undefined ? '' : String(v));
        setDisabled(sel, st.disabled);
      },
    };
  }
  if (spec.kind === 'number') {
    const min = Number.isFinite(spec.min) ? (spec.min as number) : 0;
    const max = Number.isFinite(spec.max) ? (spec.max as number) : Math.max(1, min + 1);
    const step = spec.step && spec.step > 0 ? spec.step : (max - min) / 100;
    const decimals = decimalsOf(step);
    const sl = slider({ min, max, step, decimals }, (n) => emit(Math.round(n * 10 ** decimals) / 10 ** decimals));
    const wrap = el('<div class="pc-num"><span class="pc-unit"></span></div>');
    wrap.prepend(sl.el);
    setText(q(wrap, '.pc-unit'), spec.unit ?? '');
    const range = q<HTMLInputElement>(sl.el, '.range');
    const num = q<HTMLInputElement>(sl.el, '.input');
    range.setAttribute('aria-label', spec.label);
    num.setAttribute('aria-label', `${spec.label}${spec.unit ? ` in ${spec.unit}` : ''}`);
    ctl.appendChild(wrap);
    return {
      spec,
      node,
      set: (v, st) => {
        const n = typeof v === 'number' && Number.isFinite(v) ? v : min;
        sl.set(n);
        setStyleVar(range, '--fill', `${Math.max(0, Math.min(100, ((n - min) / Math.max(1e-9, max - min)) * 100)).toFixed(2)}%`);
        setDisabled(range, st.disabled);
        setDisabled(num, st.disabled);
      },
    };
  }
  if (spec.kind === 'toggle') {
    const sw = switchControl((on) => emit(on), spec.label);
    inline.appendChild(sw.el);
    setHidden(ctl, true);
    const input = q<HTMLInputElement>(sw.el, 'input');
    return {
      spec,
      node,
      set: (v, st) => {
        sw.set(!!v);
        setDisabled(input, st.disabled);
      },
    };
  }
  if (spec.kind === 'colour') {
    const wrap = el('<div class="pc-colour"><div class="pc-swatches" role="group"></div></div>');
    setAttr(q(wrap, '.pc-swatches'), 'aria-label', `${spec.label} from the kit palette`);
    const field = colorField((hex) => emit(hex));
    field.el.classList.add('pc-custom');
    wrap.appendChild(field.el);
    ctl.appendChild(wrap);
    const swatches = q(wrap, '.pc-swatches');
    const text = q<HTMLInputElement>(field.el, 'input.input');
    const picker = q<HTMLInputElement>(field.el, 'input[type=color]');
    text.setAttribute('aria-label', `${spec.label} as a hex colour`);
    text.setAttribute('placeholder', '#rrggbb');
    return {
      spec,
      node,
      set: (v, st) => {
        const value = typeof v === 'string' ? v : '';
        patchList(swatches, st.palette, {
          key: (p) => p.name,
          create: () => {
            const b = el<HTMLButtonElement>('<button type="button" class="pc-sw"><i></i><span></span></button>');
            b.addEventListener('click', () => emit(b.dataset.key));
            return b;
          },
          update: (b, p) => {
            setStyleVar(q(b, 'i'), '--swatch', HEX.test(p.hex) ? p.hex : 'transparent');
            setText(q(b, 'span'), p.name);
            setTitle(b, `${p.name}  ${p.hex}`);
            setClass(b, 'is-active', value === p.name);
            setDisabled(b as HTMLButtonElement, st.disabled);
          },
        });
        const named = st.palette.find((p) => p.name === value);
        field.set(named ? named.hex : value);
        setClass(field.el, 'is-active', !!value && !named);
        setDisabled(text, st.disabled);
        setDisabled(picker, st.disabled);
      },
    };
  }
  const input = el<HTMLInputElement>('<input class="input pc-text" type="text" spellcheck="false" autocomplete="off">');
  setAttr(input, 'aria-label', spec.label);
  if (spec.placeholder) input.setAttribute('placeholder', spec.placeholder);
  input.addEventListener('input', () => emit(input.value === '' ? undefined : input.value));
  ctl.appendChild(input);
  return {
    spec,
    node,
    set: (v, st) => {
      setValue(input, v === undefined || v === null ? '' : String(v));
      setDisabled(input, st.disabled);
    },
  };
}

export function paramPanel(typeName: string, def: SceneParamType, opts: ParamPanelOptions): ParamPanel {
  const root = el('<div class="pc"></div>');
  root.dataset.type = typeName;
  let last: ParamState | null = null;
  const valueOf = (spec: ParamSpec, st: ParamState): unknown => {
    if (spec.key in st.own) return st.own[spec.key];
    if (st.base && spec.key in st.base) return st.base[spec.key];
    return spec.default;
  };
  const baseOf = (spec: ParamSpec, st: ParamState): unknown => (st.base && spec.key in st.base ? st.base[spec.key] : spec.default);
  const specs = new Map<string, ParamSpec>();
  const groups: Array<{ group: ParamGroup; node: HTMLElement; rows: Row[] }> = [];

  const seenKey = `${typeName}:`;
  const firstBuild = !opts.folded.has(seenKey);
  opts.folded.add(seenKey);
  (def.groups ?? []).forEach((group, index) => {
    const foldKey = `${typeName}:${group.id}`;
    if (firstBuild && index >= (opts.openGroups ?? 2)) opts.folded.add(foldKey);
    const node = el(`<section class="pc-group"><div class="pc-ghead"><button type="button" class="pc-gtoggle" aria-expanded="true"><span class="pc-chev">${icon('chevronDown', 14)}</span><span class="pc-gtitle"></span><span class="pc-gcount"></span></button><button type="button" class="btn btn-sm pc-greset" title="Put every setting in this group back to its default">${icon('refresh', 13)}<span>Reset</span></button></div><div class="pc-ghelp"></div><div class="pc-gbody"></div></section>`);
    setText(q(node, '.pc-gtitle'), group.label);
    setText(q(node, '.pc-ghelp'), group.help ?? '');
    setHidden(q(node, '.pc-ghelp'), !group.help);
    const toggle = q<HTMLButtonElement>(node, '.pc-gtoggle');
    const applyFold = (): void => {
      const closed = opts.folded.has(foldKey);
      setClass(node, 'is-folded', closed);
      setAttr(toggle, 'aria-expanded', closed ? 'false' : 'true');
    };
    toggle.addEventListener('click', () => {
      if (opts.folded.has(foldKey)) opts.folded.delete(foldKey);
      else opts.folded.add(foldKey);
      applyFold();
    });
    applyFold();
    const body = q(node, '.pc-gbody');
    const rows: Row[] = [];
    for (const spec of group.params ?? []) {
      if (!spec || !spec.key || specs.has(spec.key)) continue;
      specs.set(spec.key, spec);
      const row = buildRow(
        spec,
        (v) => {
          const st = last;
          if (!st || st.disabled) return;
          opts.onChange(spec.key, v === undefined || same(v, baseOf(spec, st)) ? undefined : v);
        },
        () => opts.onReset([spec.key]),
      );
      row.node.dataset.key = spec.key;
      rows.push(row);
      body.appendChild(row.node);
    }
    q(node, '.pc-greset').addEventListener('click', () => {
      const st = last;
      if (!st) return;
      opts.onReset(rows.map((r) => r.spec.key).filter((k) => k in st.own));
    });
    groups.push({ group, node, rows });
    root.appendChild(node);
  });

  return {
    el: root,
    type: typeName,
    keys: () => [...specs.keys()],
    set(st) {
      last = st;
      const lookup = (key: string): unknown => {
        const s = specs.get(key);
        if (s) return valueOf(s, st);
        if (key in st.own) return st.own[key];
        return st.base?.[key];
      };
      for (const g of groups) {
        let changed = 0;
        let visible = 0;
        for (const r of g.rows) {
          const v = valueOf(r.spec, st);
          r.set(v, st);
          const mine = r.spec.key in st.own;
          const differs = mine && !same(st.own[r.spec.key], r.spec.default);
          const shown = whenHolds(r.spec.when, lookup);
          setHidden(r.node, !shown);
          if (shown) visible += 1;
          if (mine) changed += 1;
          setClass(r.node, 'is-set', mine);
          setClass(r.node, 'is-changed', differs || (mine && st.base !== undefined));
          setAttr(r.node, 'data-path', st.pathOf(r.spec.key));
          const over = st.overridden?.has(r.spec.key) ?? false;
          setText(q(r.node, '.pc-note'), over ? st.overrideNote ?? '' : '');
          setClass(r.node, 'is-overridden', over);
          const resetBtn = q<HTMLButtonElement>(r.node, '.pc-reset');
          setClass(resetBtn, 'is-off', !mine);
          setDisabled(resetBtn, !mine || st.disabled);
          setTitle(resetBtn, mine ? `Back to ${formatValue(r.spec, baseOf(r.spec, st))}` : 'At its default');
        }
        setText(q(g.node, '.pc-gcount'), changed ? `${changed} changed` : '');
        const gr = q<HTMLButtonElement>(g.node, '.pc-greset');
        setClass(gr, 'is-off', changed === 0);
        setDisabled(gr, changed === 0 || st.disabled);
        setHidden(g.node, visible === 0);
      }
    },
  };
}
