import { describe, expect, it, vi } from 'vitest';
import {
  decimalsOf,
  formatValue,
  paramPanel,
  readableType,
  whenHolds,
  type ParamPanelOptions,
  type ParamSpec,
  type ParamState,
  type SceneParamType,
} from '@src/ui/param-controls';

const lookup = (values: Record<string, unknown>) => (key: string): unknown => values[key];

describe('readableType', () => {
  it('turns separators into spaces and capitalises the first letter', () => {
    expect(readableType('lower-third')).toBe('Lower third');
    expect(readableType('title_card')).toBe('Title card');
  });

  it('collapses runs of separators', () => {
    expect(readableType('a--b__c')).toBe('A b c');
  });

  it('returns the input when nothing is left after trimming', () => {
    expect(readableType('--')).toBe('--');
    expect(readableType('')).toBe('');
  });
});

describe('decimalsOf', () => {
  it('counts the decimals of a step', () => {
    expect(decimalsOf(1)).toBe(0);
    expect(decimalsOf(0.5)).toBe(1);
    expect(decimalsOf(0.05)).toBe(2);
    expect(decimalsOf(0.125)).toBe(3);
  });

  it('reads a step written in exponent form', () => {
    expect(decimalsOf(1e-7)).toBe(7);
  });

  it('is zero for a missing, zero or non finite step', () => {
    expect(decimalsOf(undefined)).toBe(0);
    expect(decimalsOf(0)).toBe(0);
    expect(decimalsOf(Number.NaN)).toBe(0);
    expect(decimalsOf(Infinity)).toBe(0);
  });
});

describe('whenHolds', () => {
  it('holds when there is no condition or no key', () => {
    expect(whenHolds(undefined, lookup({}))).toBe(true);
    expect(whenHolds({ key: '' }, lookup({}))).toBe(true);
  });

  it('checks membership with in', () => {
    const when = { key: 'mode', in: ['a', 'b'] };
    expect(whenHolds(when, lookup({ mode: 'a' }))).toBe(true);
    expect(whenHolds(when, lookup({ mode: 'c' }))).toBe(false);
    expect(whenHolds(when, lookup({}))).toBe(false);
  });

  it('checks exclusion with not_in', () => {
    const when = { key: 'mode', not_in: ['off'] };
    expect(whenHolds(when, lookup({ mode: 'on' }))).toBe(true);
    expect(whenHolds(when, lookup({ mode: 'off' }))).toBe(false);
  });

  it('checks equality with equals including false and zero', () => {
    expect(whenHolds({ key: 'x', equals: false }, lookup({ x: false }))).toBe(true);
    expect(whenHolds({ key: 'x', equals: false }, lookup({ x: 0 }))).toBe(false);
    expect(whenHolds({ key: 'x', equals: 0 }, lookup({ x: 0 }))).toBe(true);
  });

  it('compares structured values by content', () => {
    expect(whenHolds({ key: 'x', in: [[1, 2]] }, lookup({ x: [1, 2] }))).toBe(true);
    expect(whenHolds({ key: 'x', equals: { a: 1 } }, lookup({ x: { a: 1 } }))).toBe(true);
  });

  it('needs every present condition to hold', () => {
    const when = { key: 'x', in: [1, 2], not_in: [2] };
    expect(whenHolds(when, lookup({ x: 1 }))).toBe(true);
    expect(whenHolds(when, lookup({ x: 2 }))).toBe(false);
  });
});

describe('formatValue', () => {
  const choice: ParamSpec = { key: 'k', label: 'K', kind: 'choice', options: [{ value: 1, label: 'One' }, { value: 'b', label: 'Bee' }] };

  it('says not set for undefined, null and the empty string', () => {
    for (const v of [undefined, null, '']) expect(formatValue(choice, v)).toBe('not set');
  });

  it('shows the label of a matching choice and the raw value of an unknown one', () => {
    expect(formatValue(choice, 1)).toBe('One');
    expect(formatValue(choice, 'zzz')).toBe('zzz');
  });

  it('shows On and Off for a toggle', () => {
    const t: ParamSpec = { key: 't', label: 'T', kind: 'toggle' };
    expect(formatValue(t, true)).toBe('On');
    expect(formatValue(t, false)).toBe('Off');
  });

  it('shows a number with the decimals of its step and its unit', () => {
    const n: ParamSpec = { key: 'n', label: 'N', kind: 'number', step: 0.25, unit: 's' };
    expect(formatValue(n, 2)).toBe('2.00 s');
    expect(formatValue({ ...n, unit: undefined, step: 1 }, 2.6)).toBe('3');
  });

  it('shows zero rather than not set for a numeric zero', () => {
    expect(formatValue({ key: 'n', label: 'N', kind: 'number', step: 1 }, 0)).toBe('0');
  });

  it('shows text as it is', () => {
    expect(formatValue({ key: 'x', label: 'X', kind: 'text' }, 'hello')).toBe('hello');
  });
});

const state = (patch: Partial<ParamState> = {}): ParamState => ({ own: {}, disabled: false, palette: [], pathOf: (k) => `scene.${k}`, ...patch });

const options = (patch: Partial<ParamPanelOptions> = {}): ParamPanelOptions => ({ onChange: vi.fn(), onReset: vi.fn(), folded: new Set(), ...patch });

const def: SceneParamType = {
  groups: [
    {
      id: 'look',
      label: 'Look',
      params: [
        { key: 'align', label: 'Align', kind: 'choice', default: 'left', options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }] },
        { key: 'size', label: 'Size', kind: 'number', default: 2, min: 0, max: 10, step: 0.5, unit: 'em' },
        { key: 'shadow', label: 'Shadow', kind: 'toggle', default: false },
      ],
    },
    {
      id: 'copy',
      label: 'Copy',
      params: [
        { key: 'text', label: 'Text', kind: 'text', placeholder: 'Type' },
        { key: 'tint', label: 'Tint', kind: 'colour', default: 'ink' },
        { key: 'depth', label: 'Depth', kind: 'number', default: 1, min: 0, max: 5, step: 1, when: { key: 'shadow', equals: true } },
      ],
    },
  ],
};

const row = (p: { el: HTMLElement }, key: string): HTMLElement => p.el.querySelector(`.pc-row[data-key="${key}"]`) as HTMLElement;

const type = (input: HTMLInputElement, value: string, event = 'input'): void => {
  input.value = value;
  input.dispatchEvent(new Event(event, { bubbles: true }));
};

describe('paramPanel structure', () => {
  it('builds a group per definition group and a row per parameter', () => {
    const p = paramPanel('lower-third', def, options());
    expect(p.type).toBe('lower-third');
    expect(p.el.dataset.type).toBe('lower-third');
    expect(p.el.querySelectorAll('.pc-group')).toHaveLength(2);
    expect(p.keys()).toEqual(['align', 'size', 'shadow', 'text', 'tint', 'depth']);
  });

  it('ignores a repeated key and an entry without a key', () => {
    const odd = { groups: [{ id: 'g', label: 'G', params: [{ key: 'a', label: 'A', kind: 'text' }, { key: 'a', label: 'Again', kind: 'text' }, { key: '', label: 'Blank', kind: 'text' }] }] } as SceneParamType;
    const p = paramPanel('t', odd, options());
    expect(p.keys()).toEqual(['a']);
    expect(p.el.querySelectorAll('.pc-row')).toHaveLength(1);
    expect(p.el.querySelector('.pc-label')?.textContent).toBe('A');
  });

  it('copes with a definition without groups', () => {
    const p = paramPanel('t', {} as SceneParamType, options());
    expect(p.keys()).toEqual([]);
    expect(() => p.set(state())).not.toThrow();
  });

  it('uses a segmented control for up to five options and a select for more', () => {
    const few = paramPanel('t', { groups: [{ id: 'g', label: 'G', params: [{ key: 'c', label: 'C', kind: 'choice', options: [1, 2, 3, 4, 5].map((n) => ({ value: n, label: `n${n}` })) }] }] }, options());
    expect(few.el.querySelectorAll('.pc-seg button')).toHaveLength(5);
    const many = paramPanel('t', { groups: [{ id: 'g', label: 'G', params: [{ key: 'c', label: 'C', kind: 'choice', options: [1, 2, 3, 4, 5, 6].map((n) => ({ value: n, label: `n${n}` })) }] }] }, options());
    expect(many.el.querySelector('.pc-seg')).toBeNull();
    expect(many.el.querySelector('select')).not.toBeNull();
  });

  it('opens the first two groups and folds the rest on first build', () => {
    const groups = Array.from({ length: 4 }, (_, i) => ({ id: `g${i}`, label: `G${i}`, params: [{ key: `k${i}`, label: 'K', kind: 'text' as const }] }));
    const folded = new Set<string>();
    const p = paramPanel('t', { groups }, options({ folded }));
    const nodes = Array.from(p.el.querySelectorAll('.pc-group'));
    expect(nodes.map((n) => n.classList.contains('is-folded'))).toEqual([false, false, true, true]);
    expect(folded.has('t:g2')).toBe(true);
    expect(folded.has('t:g0')).toBe(false);
  });

  it('honours openGroups and does not refold a group the user opened on a rebuild', () => {
    const groups = Array.from({ length: 3 }, (_, i) => ({ id: `g${i}`, label: `G${i}`, params: [{ key: `k${i}`, label: 'K', kind: 'text' as const }] }));
    const folded = new Set<string>();
    paramPanel('t', { groups }, options({ folded, openGroups: 1 }));
    expect([...folded].filter((k) => k !== 't:').sort()).toEqual(['t:g1', 't:g2']);
    folded.delete('t:g2');
    const again = paramPanel('t', { groups }, options({ folded, openGroups: 1 }));
    expect(again.el.querySelectorAll('.pc-group')[2].classList.contains('is-folded')).toBe(false);
  });

  it('toggles a group fold from its header and records it', () => {
    const folded = new Set<string>();
    const p = paramPanel('t', def, options({ folded }));
    const head = p.el.querySelector('.pc-gtoggle') as HTMLButtonElement;
    head.click();
    expect(folded.has('t:look')).toBe(true);
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(head.closest('.pc-group')?.classList.contains('is-folded')).toBe(true);
    head.click();
    expect(folded.has('t:look')).toBe(false);
    expect(head.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('paramPanel set', () => {
  it('shows the own value, then the base value, then the default', () => {
    const p = paramPanel('t', def, options());
    const text = row(p, 'text').querySelector('input') as HTMLInputElement;
    p.set(state({ own: { text: 'mine' }, base: { text: 'base' } }));
    expect(text.value).toBe('mine');
    p.set(state({ own: {}, base: { text: 'base' } }));
    expect(text.value).toBe('base');
    const size = row(p, 'size').querySelector('.pc-num .input') as HTMLInputElement;
    p.set(state());
    expect(size.value).toBe('2.0');
  });

  it('marks rows that are set and counts them in the group header', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { align: 'right', size: 4 } }));
    expect(row(p, 'align').classList.contains('is-set')).toBe(true);
    expect(row(p, 'shadow').classList.contains('is-set')).toBe(false);
    expect(p.el.querySelector('.pc-gcount')?.textContent).toBe('2 changed');
    p.set(state());
    expect(p.el.querySelector('.pc-gcount')?.textContent).toBe('');
  });

  it('marks a row changed only when its own value differs from the default', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { align: 'left', size: 4 } }));
    expect(row(p, 'align').classList.contains('is-changed')).toBe(false);
    expect(row(p, 'size').classList.contains('is-changed')).toBe(true);
  });

  it('marks an own value changed when it sits over a base', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { align: 'left' }, base: { align: 'right' } }));
    expect(row(p, 'align').classList.contains('is-changed')).toBe(true);
  });

  it('hides a row whose when condition fails and shows it when it holds', () => {
    const p = paramPanel('t', def, options());
    p.set(state());
    expect(row(p, 'depth').hidden).toBe(true);
    p.set(state({ own: { shadow: true } }));
    expect(row(p, 'depth').hidden).toBe(false);
  });

  it('evaluates when against the default of a sibling that has no own value', () => {
    const custom: SceneParamType = { groups: [{ id: 'g', label: 'G', params: [{ key: 'a', label: 'A', kind: 'toggle', default: true }, { key: 'b', label: 'B', kind: 'text', when: { key: 'a', equals: true } }] }] };
    const p = paramPanel('t', custom, options());
    p.set(state());
    expect(row(p, 'b').hidden).toBe(false);
    p.set(state({ own: { a: false } }));
    expect(row(p, 'b').hidden).toBe(true);
  });

  it('hides a whole group when none of its rows are visible', () => {
    const custom: SceneParamType = { groups: [{ id: 'g', label: 'G', params: [{ key: 'b', label: 'B', kind: 'text', when: { key: 'a', equals: 1 } }] }] };
    const p = paramPanel('t', custom, options());
    p.set(state());
    expect((p.el.querySelector('.pc-group') as HTMLElement).hidden).toBe(true);
    p.set(state({ own: { a: 1 } }));
    expect((p.el.querySelector('.pc-group') as HTMLElement).hidden).toBe(false);
  });

  it('writes the data path of each row', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ pathOf: (k) => `shots.0.${k}` }));
    expect(row(p, 'align').getAttribute('data-path')).toBe('shots.0.align');
  });

  it('shows the override note only on overridden rows', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ overridden: new Set(['size']), overrideNote: 'Set by the shot' }));
    expect(row(p, 'size').querySelector('.pc-note')?.textContent).toBe('Set by the shot');
    expect(row(p, 'size').classList.contains('is-overridden')).toBe(true);
    expect(row(p, 'align').querySelector('.pc-note')?.textContent).toBe('');
  });

  it('enables reset only for rows that are set and titles it with the value it returns to', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { size: 4 } }));
    const reset = row(p, 'size').querySelector('.pc-reset') as HTMLButtonElement;
    expect(reset.disabled).toBe(false);
    expect(reset.title).toBe('Back to 2.0 em');
    const other = row(p, 'align').querySelector('.pc-reset') as HTMLButtonElement;
    expect(other.disabled).toBe(true);
    expect(other.title).toBe('At its default');
  });

  it('titles the reset with the base value when a base exists', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { align: 'left' }, base: { align: 'right' } }));
    expect((row(p, 'align').querySelector('.pc-reset') as HTMLButtonElement).title).toBe('Back to Right');
  });

  it('disables the reset buttons and controls when the state is disabled', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { size: 4, text: 'x' }, disabled: true }));
    expect((row(p, 'size').querySelector('.pc-reset') as HTMLButtonElement).disabled).toBe(true);
    expect((row(p, 'text').querySelector('input') as HTMLInputElement).disabled).toBe(true);
    expect((row(p, 'size').querySelector('.range') as HTMLInputElement).disabled).toBe(true);
    expect(Array.from(row(p, 'align').querySelectorAll('button')).every((b) => b.disabled)).toBe(true);
    expect((p.el.querySelector('.pc-greset') as HTMLButtonElement).disabled).toBe(true);
  });

  it('fills the number range proportion from its min and max', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { size: 2.5 } }));
    const range = row(p, 'size').querySelector('.range') as HTMLInputElement;
    expect(range.style.getPropertyValue('--fill')).toBe('25.00%');
  });

  it('falls back to the minimum for a non numeric number value', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { size: 'big' } }));
    expect((row(p, 'size').querySelector('.range') as HTMLInputElement).style.getPropertyValue('--fill')).toBe('0.00%');
  });

  it('marks the active segment of a choice', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { align: 'right' } }));
    const active = Array.from(row(p, 'align').querySelectorAll('.seg button')).filter((b) => b.classList.contains('is-active'));
    expect(active.map((b) => (b as HTMLElement).dataset.v)).toEqual(['right']);
  });

  it('lists the palette as swatches and marks the one named by the value', () => {
    const p = paramPanel('t', def, options());
    const palette = [{ name: 'ink', hex: '#111111' }, { name: 'sun', hex: '#ffcc00' }];
    p.set(state({ own: { tint: 'sun' }, palette }));
    const sw = Array.from(row(p, 'tint').querySelectorAll('.pc-sw'));
    expect(sw.map((b) => b.querySelector('span')?.textContent)).toEqual(['ink', 'sun']);
    expect(sw.map((b) => b.classList.contains('is-active'))).toEqual([false, true]);
    const hex = row(p, 'tint').querySelector('input.input') as HTMLInputElement;
    expect(hex.value).toBe('#ffcc00');
    expect(row(p, 'tint').querySelector('.colour')?.classList.contains('is-active')).toBe(false);
  });

  it('marks the custom field active when the colour is not in the palette', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { tint: '#123456' }, palette: [{ name: 'ink', hex: '#111111' }] }));
    expect(row(p, 'tint').querySelector('.colour')?.classList.contains('is-active')).toBe(true);
    expect((row(p, 'tint').querySelector('input.input') as HTMLInputElement).value).toBe('#123456');
  });

  it('draws a swatch with an unusable colour as transparent', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ palette: [{ name: 'odd', hex: 'nope' }] }));
    expect((row(p, 'tint').querySelector('.pc-sw i') as HTMLElement).style.getPropertyValue('--swatch')).toBe('transparent');
  });
});

describe('paramPanel changes', () => {
  it('reports a choice with its original typed value', () => {
    const numeric: SceneParamType = { groups: [{ id: 'g', label: 'G', params: [{ key: 'n', label: 'N', kind: 'choice', default: 1, options: [{ value: 1, label: 'One' }, { value: 2, label: 'Two' }] }] }] };
    const onChange = vi.fn();
    const p = paramPanel('t', numeric, options({ onChange }));
    p.set(state());
    (p.el.querySelector('.seg button[data-v="2"]') as HTMLButtonElement).click();
    expect(onChange).toHaveBeenCalledWith('n', 2);
  });

  it('reports undefined when the new value equals the default', () => {
    const onChange = vi.fn();
    const p = paramPanel('t', def, options({ onChange }));
    p.set(state({ own: { align: 'right' } }));
    (row(p, 'align').querySelector('.seg button[data-v="left"]') as HTMLButtonElement).click();
    expect(onChange).toHaveBeenCalledWith('align', undefined);
  });

  it('reports undefined when the new value equals the base rather than the default', () => {
    const onChange = vi.fn();
    const p = paramPanel('t', def, options({ onChange }));
    p.set(state({ own: {}, base: { align: 'right' } }));
    (row(p, 'align').querySelector('.seg button[data-v="right"]') as HTMLButtonElement).click();
    expect(onChange).toHaveBeenCalledWith('align', undefined);
    (row(p, 'align').querySelector('.seg button[data-v="left"]') as HTMLButtonElement).click();
    expect(onChange).toHaveBeenLastCalledWith('align', 'left');
  });

  it('reports a toggle as a boolean', () => {
    const onChange = vi.fn();
    const p = paramPanel('t', def, options({ onChange }));
    p.set(state());
    const input = row(p, 'shadow').querySelector('input') as HTMLInputElement;
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    expect(onChange).toHaveBeenCalledWith('shadow', true);
  });

  it('reports a text edit and undefined when it is cleared', () => {
    const onChange = vi.fn();
    const p = paramPanel('t', def, options({ onChange }));
    p.set(state());
    const input = row(p, 'text').querySelector('input') as HTMLInputElement;
    type(input, 'Hello');
    expect(onChange).toHaveBeenLastCalledWith('text', 'Hello');
    type(input, '');
    expect(onChange).toHaveBeenLastCalledWith('text', undefined);
  });

  it('rounds a number to the decimals of its step', () => {
    const onChange = vi.fn();
    const fine: SceneParamType = { groups: [{ id: 'g', label: 'G', params: [{ key: 'n', label: 'N', kind: 'number', default: 0, min: 0, max: 1, step: 0.1 }] }] };
    const p = paramPanel('t', fine, options({ onChange }));
    p.set(state());
    type(row(p, 'n').querySelector('.range') as HTMLInputElement, '0.30000000000000004');
    expect(onChange).toHaveBeenLastCalledWith('n', 0.3);
  });

  it('clamps a typed number to the maximum', () => {
    const onChange = vi.fn();
    const p = paramPanel('t', def, options({ onChange }));
    p.set(state());
    type(row(p, 'size').querySelector('.pc-num .input') as HTMLInputElement, '99', 'change');
    expect(onChange).toHaveBeenLastCalledWith('size', 10);
  });

  it('reports a swatch click by palette name and a typed hex by value', () => {
    const onChange = vi.fn();
    const p = paramPanel('t', def, options({ onChange }));
    p.set(state({ palette: [{ name: 'sun', hex: '#ffcc00' }] }));
    (row(p, 'tint').querySelector('.pc-sw') as HTMLButtonElement).click();
    expect(onChange).toHaveBeenLastCalledWith('tint', 'sun');
    type(row(p, 'tint').querySelector('input.input') as HTMLInputElement, '#abcdef');
    expect(onChange).toHaveBeenLastCalledWith('tint', '#abcdef');
  });

  it('ignores an invalid typed hex', () => {
    const onChange = vi.fn();
    const p = paramPanel('t', def, options({ onChange }));
    p.set(state());
    const input = row(p, 'tint').querySelector('input.input') as HTMLInputElement;
    type(input, '#zzz');
    expect(onChange).not.toHaveBeenCalled();
    expect(input.classList.contains('is-invalid')).toBe(true);
  });

  it('reports nothing before a state was set and nothing while disabled', () => {
    const onChange = vi.fn();
    const p = paramPanel('t', def, options({ onChange }));
    (row(p, 'align').querySelector('.seg button[data-v="right"]') as HTMLButtonElement).click();
    expect(onChange).not.toHaveBeenCalled();
    p.set(state({ disabled: true }));
    type(row(p, 'text').querySelector('input') as HTMLInputElement, 'x');
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('paramPanel resets', () => {
  it('resets one key from its row button', () => {
    const onReset = vi.fn();
    const p = paramPanel('t', def, options({ onReset }));
    p.set(state({ own: { size: 4 } }));
    (row(p, 'size').querySelector('.pc-reset') as HTMLButtonElement).click();
    expect(onReset).toHaveBeenCalledWith(['size']);
  });

  it('resets only the keys of a group that are set', () => {
    const onReset = vi.fn();
    const p = paramPanel('t', def, options({ onReset }));
    p.set(state({ own: { size: 4, shadow: true, text: 'x' } }));
    (p.el.querySelector('.pc-greset') as HTMLButtonElement).click();
    expect(onReset).toHaveBeenCalledWith(['size', 'shadow']);
  });

  it('disables a group reset when nothing in the group is set', () => {
    const p = paramPanel('t', def, options());
    p.set(state({ own: { text: 'x' } }));
    const resets = Array.from(p.el.querySelectorAll('.pc-greset')) as HTMLButtonElement[];
    expect(resets.map((b) => b.disabled)).toEqual([true, false]);
  });
});
