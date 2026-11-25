import { describe, expect, it, vi } from 'vitest';
import { HEX, badge, chip, colorField, emptyState, kbd, meter, segmented, slider, switchControl } from '@src/ui/widgets';

const fire = (node: Element, event: string): void => void node.dispatchEvent(new Event(event, { bubbles: true }));

describe('HEX', () => {
  it('accepts three and six digit hex colours in either case', () => {
    for (const ok of ['#fff', '#FFF', '#a1b2c3', '#A1B2C3']) expect(HEX.test(ok)).toBe(true);
  });

  it('rejects other lengths, missing hash and non hex digits', () => {
    for (const bad of ['fff', '#ff', '#ffff', '#fffff', '#fffffff', '#ggg', '#12345g', '', ' #fff']) expect(HEX.test(bad)).toBe(false);
  });
});

describe('segmented', () => {
  const items = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta', title: 'The second' }, { value: 'c', label: 'Gamma' }];

  it('builds a button per item with the label and a title that defaults to it', () => {
    const seg = segmented(items, () => undefined, 'Pick');
    const buttons = Array.from(seg.el.querySelectorAll('button'));
    expect(buttons.map((b) => b.textContent)).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(buttons.map((b) => b.title)).toEqual(['Alpha', 'The second', 'Gamma']);
    expect(seg.el.getAttribute('aria-label')).toBe('Pick');
  });

  it('escapes markup in labels and values', () => {
    const seg = segmented([{ value: 'x"y', label: '<b>bold</b>' }], () => undefined);
    const b = seg.el.querySelector('button') as HTMLButtonElement;
    expect(b.textContent).toBe('<b>bold</b>');
    expect(b.querySelector('b')).toBeNull();
    expect(b.dataset.v).toBe('x"y');
  });

  it('calls back with the value of the clicked button', () => {
    const onChange = vi.fn();
    const seg = segmented(items, onChange);
    (seg.el.querySelectorAll('button')[2] as HTMLButtonElement).click();
    expect(onChange).toHaveBeenCalledWith('c');
  });

  it('marks exactly one button active and none for null or an unknown value', () => {
    const seg = segmented(items, () => undefined);
    const active = (): string[] => Array.from(seg.el.querySelectorAll('.is-active')).map((b) => (b as HTMLElement).dataset.v as string);
    seg.set('b');
    expect(active()).toEqual(['b']);
    seg.set('c');
    expect(active()).toEqual(['c']);
    seg.set(null);
    expect(active()).toEqual([]);
    seg.set('zzz' as 'a');
    expect(active()).toEqual([]);
  });

  it('disables the buttons outside the allowed list and enables all for null', () => {
    const seg = segmented(items, () => undefined);
    const disabled = (): boolean[] => Array.from(seg.el.querySelectorAll('button')).map((b) => b.disabled);
    seg.enable(['a', 'c']);
    expect(disabled()).toEqual([false, true, false]);
    seg.enable([]);
    expect(disabled()).toEqual([true, true, true]);
    seg.enable(null);
    expect(disabled()).toEqual([false, false, false]);
  });
});

describe('switchControl', () => {
  it('reports the checked state on change', () => {
    const onChange = vi.fn();
    const sw = switchControl(onChange, 'Dark');
    const input = sw.el.querySelector('input') as HTMLInputElement;
    expect(input.getAttribute('aria-label')).toBe('Dark');
    input.checked = true;
    fire(input, 'change');
    input.checked = false;
    fire(input, 'change');
    expect(onChange.mock.calls).toEqual([[true], [false]]);
  });

  it('sets the state without calling back', () => {
    const onChange = vi.fn();
    const sw = switchControl(onChange);
    sw.set(true);
    expect((sw.el.querySelector('input') as HTMLInputElement).checked).toBe(true);
    sw.set(false);
    expect((sw.el.querySelector('input') as HTMLInputElement).checked).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('slider', () => {
  const build = (onChange = vi.fn(), opts = { min: 0, max: 10, step: 0.5, decimals: 1 }) => {
    const s = slider(opts, onChange);
    return { s, onChange, range: s.el.querySelector('.range') as HTMLInputElement, num: s.el.querySelector('.input') as HTMLInputElement };
  };

  it('passes the bounds and step to the range input', () => {
    const { range } = build();
    expect([range.min, range.max, range.step]).toEqual(['0', '10', '0.5']);
  });

  it('shows and reports the value when the range moves', () => {
    const { range, num, onChange } = build();
    range.value = '3.5';
    fire(range, 'input');
    expect(num.value).toBe('3.5');
    expect(onChange).toHaveBeenCalledWith(3.5);
  });

  it('formats with the given decimals and one decimal by default', () => {
    const two = build(vi.fn(), { min: 0, max: 1, step: 0.01, decimals: 2 });
    two.range.value = '0.5';
    fire(two.range, 'input');
    expect(two.num.value).toBe('0.50');
    const dflt = build(vi.fn(), { min: 0, max: 10, step: 1 } as never);
    dflt.range.value = '4';
    fire(dflt.range, 'input');
    expect(dflt.num.value).toBe('4.0');
  });

  it('clamps a typed value to the maximum and the minimum', () => {
    const { range, num, onChange } = build();
    num.value = '50';
    fire(num, 'change');
    expect(onChange).toHaveBeenLastCalledWith(10);
    expect(num.value).toBe('10.0');
    expect(range.value).toBe('10');
    num.value = '-5';
    fire(num, 'change');
    expect(onChange).toHaveBeenLastCalledWith(0);
  });

  it('accepts a typed in range value and moves the range to it', () => {
    const { range, num, onChange } = build();
    num.value = '7.25';
    fire(num, 'change');
    expect(onChange).toHaveBeenCalledWith(7.25);
    expect(num.value).toBe('7.3');
    expect(range.value).not.toBe('0');
  });

  it('puts the old value back when the typed text is not a number', () => {
    const { s, num, onChange } = build();
    s.set(4);
    num.value = 'abc';
    fire(num, 'change');
    expect(num.value).toBe('4.0');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('puts the old value back when the typed text is empty or blank', () => {
    const { s, num, range, onChange } = build();
    s.set(4);
    for (const text of ['', '   ']) {
      num.value = text;
      fire(num, 'change');
      expect(num.value).toBe('4.0');
      expect(range.value).toBe('4');
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('set shows a value in both inputs without calling back', () => {
    const { s, range, num, onChange } = build();
    s.set(4);
    expect(num.value).toBe('4.0');
    expect(range.value).toBe('4');
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('colorField', () => {
  const build = () => {
    const onChange = vi.fn();
    const f = colorField(onChange);
    return { f, onChange, picker: f.el.querySelector('input[type=color]') as HTMLInputElement, text: f.el.querySelector('input.input') as HTMLInputElement, swatch: f.el.querySelector('.colour-swatch') as HTMLElement };
  };

  it('reports a valid typed colour and paints the swatch', () => {
    const { text, swatch, onChange } = build();
    text.value = '#336699';
    fire(text, 'input');
    expect(onChange).toHaveBeenCalledWith('#336699');
    expect(swatch.style.getPropertyValue('--swatch')).toBe('#336699');
    expect(text.classList.contains('is-invalid')).toBe(false);
  });

  it('flags an invalid typed colour and does not report it', () => {
    const { text, onChange } = build();
    text.value = '#12';
    fire(text, 'input');
    expect(onChange).not.toHaveBeenCalled();
    expect(text.classList.contains('is-invalid')).toBe(true);
  });

  it('clears the invalid flag once the text is valid again', () => {
    const { text } = build();
    text.value = 'x';
    fire(text, 'input');
    text.value = '#fff';
    fire(text, 'input');
    expect(text.classList.contains('is-invalid')).toBe(false);
  });

  it('copies the picker colour into the text and reports it', () => {
    const { picker, text, onChange } = build();
    text.classList.add('is-invalid');
    picker.value = '#00ff00';
    fire(picker, 'input');
    expect(text.value).toBe('#00ff00');
    expect(text.classList.contains('is-invalid')).toBe(false);
    expect(onChange).toHaveBeenCalledWith('#00ff00');
  });

  it('set shows a six digit colour in the text, swatch and picker without calling back', () => {
    const { f, text, picker, swatch, onChange } = build();
    f.set('#abcdef');
    expect(text.value).toBe('#abcdef');
    expect(picker.value).toBe('#abcdef');
    expect(swatch.style.getPropertyValue('--swatch')).toBe('#abcdef');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('set with a three digit colour paints the swatch but leaves the picker alone', () => {
    const { f, text, picker, swatch } = build();
    const before = picker.value;
    f.set('#abc');
    expect(text.value).toBe('#abc');
    expect(swatch.style.getPropertyValue('--swatch')).toBe('#abc');
    expect(picker.value).toBe(before);
  });

  it('set with text that is not a colour shows it without painting', () => {
    const { f, text, swatch } = build();
    f.set('sun');
    expect(text.value).toBe('sun');
    expect(swatch.style.getPropertyValue('--swatch')).toBe('');
  });
});

describe('meter', () => {
  const value = (m: ReturnType<typeof meter>): string => m.el.style.getPropertyValue('--v');

  it('sets a fraction between zero and one', () => {
    const m = meter();
    m.set(0.25);
    expect(value(m)).toBe('0.25');
  });

  it('clamps outside the range and treats null as empty', () => {
    const m = meter();
    m.set(3);
    expect(value(m)).toBe('1');
    m.set(-1);
    expect(value(m)).toBe('0');
    m.set(0.5);
    m.set(null);
    expect(value(m)).toBe('0');
  });

  it('is a progress bar', () => {
    expect(meter().el.getAttribute('role')).toBe('progressbar');
  });
});

describe('badge, chip and kbd', () => {
  it('shows text safely and carries the tone', () => {
    const b = badge('<i>x</i>', 'warn');
    expect(b.textContent).toBe('<i>x</i>');
    expect(b.querySelector('i')).toBeNull();
    expect(b.dataset.tone).toBe('warn');
    expect(b.className).toBe('badge');
    const c = chip('Tag', 'ok');
    expect(c.className).toBe('chip');
    expect(c.dataset.tone).toBe('ok');
  });

  it('has no tone attribute when none is given', () => {
    expect(badge('x').hasAttribute('data-tone')).toBe(false);
    expect(chip('x').hasAttribute('data-tone')).toBe(false);
  });

  it('makes a key cap element', () => {
    const k = kbd('Ctrl');
    expect(k.tagName).toBe('KBD');
    expect(k.textContent).toBe('Ctrl');
  });
});

describe('emptyState', () => {
  it('fills the title and text safely and appends the actions in order', () => {
    const a = document.createElement('button');
    const b = document.createElement('button');
    const root = emptyState({ icon: '<svg></svg>', title: 'None <b>yet</b>', text: 'Add one', actions: [a, b] });
    expect(root.querySelector('.es-title')?.textContent).toBe('None <b>yet</b>');
    expect(root.querySelector('.es-title b')).toBeNull();
    expect(root.querySelector('.es-text')?.textContent).toBe('Add one');
    expect(root.querySelector('.es-icon svg')).not.toBeNull();
    expect(Array.from(root.querySelector('.es-actions')?.children ?? [])).toEqual([a, b]);
  });

  it('works without actions', () => {
    const root = emptyState({ icon: '', title: 't', text: 'x' });
    expect(root.querySelector('.es-actions')?.children).toHaveLength(0);
  });
});
