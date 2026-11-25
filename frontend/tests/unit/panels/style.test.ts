import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import style from '@src/panels/style';
import { click, flush, key, makeAsset, makeCtx, makeKit, mountPanel, type, type AnyObj } from '../_support/PF03';

const $ = (root: ParentNode, sel: string): HTMLElement => root.querySelector(sel) as HTMLElement;
const $$ = (root: ParentNode, sel: string): HTMLElement[] => Array.from(root.querySelectorAll(sel)) as HTMLElement[];

function setup(kitOver: AnyObj | null = {}, selection: AnyObj = { cut: null, aspect: null, track: null }) {
  const kit = kitOver === null ? null : makeKit(kitOver);
  const ctx = makeCtx({ kitId: kit ? kit.id : null, kit, selection });
  const m = mountPanel(style, ctx);
  return { ctx, store: ctx.store, ...m };
}

const lastPatch = (store: AnyObj): AnyObj[] => store.patchSection.mock.calls[store.patchSection.mock.calls.length - 1];
const palette = (root: ParentNode): string[] => $$(root, '.st-prow').map((r) => $(r, '.st-pkey').textContent ?? '');
const hexInput = (root: ParentNode, k: string): HTMLInputElement => $(($$(root, '.st-prow').find((r) => $(r, '.st-pkey').textContent === k)!), 'input.input') as HTMLInputElement;
const err = (root: ParentNode): string => $(root, '.st-err').textContent ?? '';

beforeEach(() => {
  document.body.innerHTML = '';
  delete document.documentElement.dataset.page;
  document.documentElement.classList.remove('reduce-motion');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('style panel without a kit', () => {
  it('shows the empty state and hides the editor', () => {
    const { root } = setup(null);
    expect($(root, '.st-grid').hidden).toBe(true);
    expect($(root, '.st-empty').hidden).toBe(false);
  });

  it('opens the kits page from the empty state', () => {
    const { root, ctx } = setup(null);
    click($(root, '.st-empty button'));
    expect(ctx.go).toHaveBeenCalledWith('kits');
  });

  it('shows the editor once a kit arrives', () => {
    const { root, store } = setup(null);
    store.set({ kitId: 'acme', kit: makeKit() }, 'kit');
    expect($(root, '.st-grid').hidden).toBe(false);
    expect($(root, '.st-empty').hidden).toBe(true);
  });
});

describe('style panel palette', () => {
  it('lists the required colours first, then the others in kit order', () => {
    const { root } = setup({ style: { palette: { dim: '#111111', surface: '#222222', accent: '#ff0000', text: '#ffffff', void: '#000000' }, type: { display: 'Inter' } } });
    expect(palette(root)).toEqual(['void', 'text', 'accent', 'dim', 'surface']);
  });

  it('lists a required colour that the kit lacks and marks it as needed', () => {
    const { root } = setup({ style: { palette: { void: '#000000' }, type: { display: 'Inter' } } });
    expect(palette(root)).toEqual(['void', 'text', 'accent']);
    const rows = $$(root, '.st-prow');
    expect($(rows[0], '.st-preq').textContent).toBe('');
    expect($(rows[1], '.st-preq').textContent).not.toBe('');
    expect($(rows[2], '.st-preq').textContent).not.toBe('');
  });

  it('locks the required colours and offers removal only for the others', () => {
    const { root } = setup({ style: { palette: { void: '#000000', text: '#ffffff', accent: '#ff0000', dim: '#999999' }, type: { display: 'Inter' } } });
    const rows = $$(root, '.st-prow');
    expect(rows.map((r) => $(r, '.st-plock').hidden)).toEqual([false, false, false, true]);
    expect(rows.map((r) => $(r, 'button').hidden)).toEqual([true, true, true, false]);
  });

  it('counts the colours with the singular and plural wording', () => {
    const one = setup({ style: { palette: { void: '#000000' }, type: { display: 'Inter' } } });
    expect($(one.root, '.st-sec-pal .st-count').textContent).toMatch(/^1 colour$/);
    const three = setup();
    expect($(three.root, '.st-sec-pal .st-count').textContent).toMatch(/^3 colours$/);
  });

  it('shows each colour value in its text field', () => {
    const { root } = setup();
    expect(hexInput(root, 'accent').value).toBe('#ff0000');
  });

  it('saves a typed six digit colour in lower case', () => {
    const { root, store } = setup();
    type(hexInput(root, 'accent'), '#AB12CD');
    const [section, next] = lastPatch(store);
    expect(section).toBe('style');
    expect(next.palette.accent).toBe('#ab12cd');
    expect(next.palette.void).toBe('#000000');
  });

  it('expands a three digit colour to six digits', () => {
    const { root, store } = setup();
    type(hexInput(root, 'text'), '#ABC');
    expect(lastPatch(store)[1].palette.text).toBe('#aabbcc');
  });

  it('refuses a malformed colour, names it in an error and saves nothing', () => {
    const { root, store } = setup();
    type(hexInput(root, 'accent'), '#12');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(err(root)).toContain('accent');
    expect(err(root)).toContain('#12');
    expect(hexInput(root, 'accent').classList.contains('is-invalid')).toBe(true);
  });

  it('describes an emptied colour field as empty in the error', () => {
    const { root, store } = setup();
    type(hexInput(root, 'accent'), '');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(err(root)).toContain('empty');
  });

  it('clears the error and restores the stored colour when the field loses focus', () => {
    const { root } = setup();
    const input = hexInput(root, 'accent');
    type(input, '#12');
    input.dispatchEvent(new Event('blur'));
    expect(err(root)).toBe('');
    expect(hexInput(root, 'accent').value).toBe('#ff0000');
    expect(hexInput(root, 'accent').classList.contains('is-invalid')).toBe(false);
  });

  it('clears the error after a valid colour follows an invalid one', () => {
    const { root } = setup();
    type(hexInput(root, 'accent'), '#12');
    type(hexInput(root, 'accent'), '#123456');
    expect(err(root)).toBe('');
  });

  it('removes an optional colour and keeps the rest', () => {
    const { root, store } = setup({ style: { palette: { void: '#000000', text: '#ffffff', accent: '#ff0000', dim: '#999999' }, type: { display: 'Inter' } } });
    const row = $$(root, '.st-prow')[3];
    click($(row, 'button'));
    const [section, next] = lastPatch(store);
    expect(section).toBe('style');
    expect(Object.keys(next.palette)).toEqual(['void', 'text', 'accent']);
  });
});

describe('style panel adding a colour', () => {
  const add = (root: ParentNode, name: string, hex?: string): void => {
    type($(root, '.st-add input[name=key]') as HTMLInputElement, name);
    if (hex !== undefined) type($(root, '.st-add-colour input.input') as HTMLInputElement, hex);
    click($(root, '[data-act=add]'));
  };

  it('adds a named colour with the default grey', () => {
    const { root, store } = setup();
    add(root, 'surface');
    const [section, next] = lastPatch(store);
    expect(section).toBe('style');
    expect(next.palette.surface).toBe('#888888');
    expect(err(root)).toBe('');
  });

  it('adds a colour with the typed value in lower case and clears the name field', () => {
    const { root, store } = setup();
    add(root, 'surface', '#ABCDEF');
    expect(lastPatch(store)[1].palette.surface).toBe('#abcdef');
    expect(($(root, '.st-add input[name=key]') as HTMLInputElement).value).toBe('');
  });

  it('refuses a name with capitals, spaces or a leading digit', () => {
    for (const bad of ['Surface', 'my colour', '9lives', '', 'a'.repeat(33)]) {
      const { root, store } = setup();
      add(root, bad);
      expect(store.patchSection).not.toHaveBeenCalled();
      expect(err(root)).not.toBe('');
    }
  });

  it('accepts a name of exactly 32 characters', () => {
    const { root, store } = setup();
    add(root, `a${'b'.repeat(31)}`);
    expect(store.patchSection).toHaveBeenCalledTimes(1);
  });

  it('refuses a name that is already in the palette', () => {
    const { root, store } = setup();
    add(root, 'accent');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(err(root)).toContain('accent');
  });

  it('refuses a malformed colour value', () => {
    const { root, store } = setup();
    add(root, 'surface', 'red');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(err(root)).toContain('red');
  });

  it('clears the error as soon as the name is edited', () => {
    const { root } = setup();
    add(root, 'Bad');
    expect(err(root)).not.toBe('');
    type($(root, '.st-add input[name=key]') as HTMLInputElement, 'good');
    expect(err(root)).toBe('');
  });
});

describe('style panel type faces', () => {
  const field = (root: ParentNode, name: string): HTMLInputElement => $(root, `input[name=${name}]`) as HTMLInputElement;

  it('shows the faces of the kit', () => {
    const { root } = setup({ style: { palette: {}, type: { display: 'Inter', body: 'Slabby', mono: 'Sansy' } } });
    expect([field(root, 'display').value, field(root, 'body').value, field(root, 'mono').value]).toEqual(['Inter', 'Slabby', 'Sansy']);
  });

  it('saves a new display face and keeps the others', () => {
    const { root, store } = setup({ style: { palette: {}, type: { display: 'Inter', body: 'Slabby' } } });
    type(field(root, 'display'), '  Serifa ');
    expect(lastPatch(store)[1].type).toEqual({ display: 'Serifa', body: 'Slabby' });
  });

  it('refuses an emptied display face with an error and saves nothing', () => {
    const { root, store } = setup();
    type(field(root, 'display'), '   ');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(field(root, 'display').classList.contains('is-invalid')).toBe(true);
    expect($(root, '.st-type-err').textContent).not.toBe('');
  });

  it('drops the body face when its field is emptied', () => {
    const { root, store } = setup({ style: { palette: {}, type: { display: 'Inter', body: 'Slabby' } } });
    type(field(root, 'body'), '');
    expect(lastPatch(store)[1].type).toEqual({ display: 'Inter' });
  });

  it('restores the stored display face when the field loses focus after an invalid edit', () => {
    const { root } = setup();
    type(field(root, 'display'), '');
    field(root, 'display').dispatchEvent(new Event('blur'));
    expect(field(root, 'display').value).toBe('Inter');
    expect($(root, '.st-type-err').textContent).toBe('');
  });
});

describe('style panel motion and safe area', () => {
  it('saves the chosen motion character and keeps other motion settings', () => {
    const { root, store } = setup({ style: { palette: {}, type: { display: 'Inter' }, motion: { max_speed: 2 } } });
    click($(root, '.st-seg button[data-v="punchy"]'));
    expect(lastPatch(store)[1].motion).toEqual({ max_speed: 2, character: 'punchy' });
  });

  it('marks the stored character active and none when unset', () => {
    const set = setup({ style: { palette: {}, type: { display: 'Inter' }, motion: { character: 'calm' } } });
    expect($$(set.root, '.st-seg button').filter((b) => b.classList.contains('is-active')).map((b) => b.dataset.v)).toEqual(['calm']);
    const unset = setup();
    expect($$(unset.root, '.st-seg button').some((b) => b.classList.contains('is-active'))).toBe(false);
  });

  it('clamps a typed top speed to the 1 to 4 range', () => {
    const { root, store } = setup();
    const num = $(root, '.st-speed input.input') as HTMLInputElement;
    type(num, '9', 'change');
    expect(lastPatch(store)[1].motion.max_speed).toBe(4);
    type(num, '0', 'change');
    expect(lastPatch(store)[1].motion.max_speed).toBe(1);
    expect(num.value).toBe('1.0');
  });

  it('rounds the top speed from the range to one decimal', () => {
    const { root, store } = setup();
    const range = $(root, '.st-speed input.range') as HTMLInputElement;
    type(range, '2.3');
    expect(lastPatch(store)[1].motion.max_speed).toBe(2.3);
  });

  it('ignores a top speed that is not a number', () => {
    const { root, store } = setup();
    const num = $(root, '.st-speed input.input') as HTMLInputElement;
    type(num, 'fast', 'change');
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('rounds the dissolve to whole frames and clamps it to 0 to 30', () => {
    const { root, store } = setup();
    const num = $(root, '.st-dissolve input.input') as HTMLInputElement;
    type(num, '12.6', 'change');
    expect(lastPatch(store)[1].motion.dissolve_frames).toBe(13);
    type(num, '99', 'change');
    expect(lastPatch(store)[1].motion.dissolve_frames).toBe(30);
    type(num, '-4', 'change');
    expect(lastPatch(store)[1].motion.dissolve_frames).toBe(0);
  });

  it('saves the safe area margins to two decimals, clamped to 0.25', () => {
    const { root, store } = setup({ style: { palette: {}, type: { display: 'Inter' }, safe_area: { y: 0.05 } } });
    type($(root, '.st-sx input.input') as HTMLInputElement, '0.123', 'change');
    expect(lastPatch(store)[1].safe_area).toEqual({ y: 0.05, x: 0.12 });
    type($(root, '.st-sy input.input') as HTMLInputElement, '0.9', 'change');
    expect(lastPatch(store)[1].safe_area.y).toBe(0.25);
  });

  it('shows not set beside motion and safe area values the kit leaves out', () => {
    const unset = setup({ style: { palette: {}, type: { display: 'Inter' } } });
    const marks = (root: ParentNode): Record<string, string> => Object.fromEntries($$(root, '.st-unset').map((n) => [n.dataset.for, n.textContent ?? '']));
    const u = marks(unset.root);
    expect(Object.values(u).every((t) => t !== '')).toBe(true);
    const set = setup({ style: { palette: {}, type: { display: 'Inter' }, motion: { character: 'calm', max_speed: 2, dissolve_frames: 5 }, safe_area: { x: 0.1, y: 0.1 } } });
    expect(Object.values(marks(set.root)).every((t) => t === '')).toBe(true);
  });

  it('shows a value of zero for a margin as set', () => {
    const { root } = setup({ style: { palette: {}, type: { display: 'Inter' }, safe_area: { x: 0, y: 0 } } });
    expect($$(root, '.st-unset').filter((n) => n.dataset.for === 'x' || n.dataset.for === 'y').map((n) => n.textContent)).toEqual(['', '']);
  });
});

describe('style panel never rules', () => {
  const never = (root: ParentNode): HTMLInputElement => $(root, 'input[name=never]') as HTMLInputElement;
  const rows = (root: ParentNode): HTMLInputElement[] => $$(root, '.st-nrow input') as HTMLInputElement[];
  const withRules = (rules: string[]): AnyObj => ({ style: { palette: {}, type: { display: 'Inter' }, never: rules } });

  it('adds a rule with collapsed whitespace', () => {
    const { root, store } = setup();
    type(never(root), '  Nothing   bounces  ');
    click($(root, '[data-act=add-never]'));
    expect(lastPatch(store)[1].never).toEqual(['Nothing bounces']);
    expect(never(root).value).toBe('');
  });

  it('adds a rule with the Enter key and appends to existing rules', () => {
    const { root, store } = setup(withRules(['one']));
    type(never(root), 'two');
    const e = key(never(root), 'Enter');
    expect(e.defaultPrevented).toBe(true);
    expect(lastPatch(store)[1].never).toEqual(['one', 'two']);
  });

  it('ignores a blank rule', () => {
    const { root, store } = setup();
    type(never(root), '   ');
    click($(root, '[data-act=add-never]'));
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('lists the rules and counts them, saying none yet when empty', () => {
    const some = setup(withRules(['a', 'b']));
    expect(rows(some.root).map((r) => r.value)).toEqual(['a', 'b']);
    expect($(some.root, '.st-never-n').textContent).toBe('2');
    const none = setup();
    expect(rows(none.root)).toHaveLength(0);
    expect($(none.root, '.st-never-n').textContent).not.toBe('0');
  });

  it('removes one rule by its remove button', () => {
    const { root, store } = setup(withRules(['a', 'b', 'c']));
    click($$(root, '.st-nrow button')[1]);
    expect(lastPatch(store)[1].never).toEqual(['a', 'c']);
  });

  it('drops the never list entirely when the last rule is removed', () => {
    const { root, store } = setup(withRules(['only']));
    click($(root, '.st-nrow button'));
    expect('never' in lastPatch(store)[1]).toBe(false);
  });

  it('edits a rule in place and tidies it', () => {
    const { root, store } = setup(withRules(['a', 'b']));
    type(rows(root)[1], '  new   text ');
    expect(lastPatch(store)[1].never).toEqual(['a', 'new text']);
  });

  it('does not save while a rule is cleared mid edit, but removes it on blur', () => {
    const { root, store } = setup(withRules(['a', 'b']));
    type(rows(root)[0], '');
    expect(store.patchSection).not.toHaveBeenCalled();
    rows(root)[0].dispatchEvent(new Event('blur'));
    expect(lastPatch(store)[1].never).toEqual(['b']);
  });
});

describe('style panel live card', () => {
  it('feeds the palette and faces to the preview as variables', () => {
    const { root } = setup({ style: { palette: { void: '#010203', text: '#fefefe', accent: '#abcdef', dim: '#555555', surface: '#202020' }, type: { display: 'Slabby', body: 'Sansy', mono: 'Monoy' } } });
    const view = $(root, '.st-view');
    const v = (n: string): string => view.style.getPropertyValue(n);
    expect(v('--c-void')).toBe('#010203');
    expect(v('--c-text')).toBe('#fefefe');
    expect(v('--c-accent')).toBe('#abcdef');
    expect(v('--c-dim')).toBe('#555555');
    expect(v('--c-surface')).toBe('#202020');
    expect(v('--f-display')).toContain('"Slabby"');
    expect(v('--f-body')).toContain('"Sansy"');
    expect(v('--f-mono')).toContain('"Monoy"');
  });

  it('falls back to defaults for missing colours and faces', () => {
    const { root } = setup({ style: { palette: { void: '#010203' }, type: { display: 'Slabby' } } });
    const view = $(root, '.st-view');
    const v = (n: string): string => view.style.getPropertyValue(n);
    expect(v('--c-text')).not.toBe('');
    expect(v('--c-dim')).toBe(v('--c-text'));
    expect(v('--c-surface')).toBe('#010203');
    expect(v('--f-body')).toContain('"Slabby"');
    expect(v('--f-mono')).toContain('JetBrains Mono');
  });

  it('strips quotes and backslashes from a face name so it cannot break out of the font stack', () => {
    const { root } = setup({ style: { palette: {}, type: { display: 'Bad"; color: red\\' } } });
    const display = $(root, '.st-view').style.getPropertyValue('--f-display');
    expect(display.startsWith('"Bad; color: red"')).toBe(true);
  });

  it('draws one swatch per palette colour and titles it with name and value', () => {
    const { root } = setup();
    const sw = $$(root, '.stc-sw');
    expect(sw).toHaveLength(3);
    expect(sw[2].title).toContain('accent');
    expect(sw[2].title).toContain('#ff0000');
    expect(sw[2].style.getPropertyValue('--sw')).toBe('#ff0000');
  });

  it('selects a palette row when its swatch is clicked', () => {
    const { root } = setup();
    click($$(root, '.stc-sw')[1]);
    const selected = $$(root, '.st-prow').filter((r) => r.classList.contains('is-selected')).map((r) => $(r, '.st-pkey').textContent);
    expect(selected).toEqual(['text']);
  });

  it('shows the product name, tagline and address on the card', () => {
    const { root } = setup();
    expect($(root, '.stc-edit[data-field=name]').textContent).toBe('Acme Desk');
    expect($(root, '.stc-edit[data-field=tagline]').textContent).toBe('Plan fast');
    expect($(root, '.stc-edit[data-field=url]').textContent).toBe('acme.test');
  });

  it('follows the selected aspect of the store', () => {
    const { root } = setup({}, { cut: null, aspect: '9:16', track: null });
    const card = $(root, '.st-card');
    expect(card.getAttribute('data-aspect')).toBe('9:16');
    expect(card.style.getPropertyValue('--ar')).toBe((9 / 16).toFixed(4));
  });

  it('defaults to 16:9 and lets the preview aspect buttons override it until the store aspect changes', () => {
    const { root, store } = setup();
    const card = $(root, '.st-card');
    expect(card.getAttribute('data-aspect')).toBe('16:9');
    click($(root, '.st-aspect button[data-v="1:1"]'));
    expect(card.getAttribute('data-aspect')).toBe('1:1');
    expect(card.style.getPropertyValue('--ar')).toBe('1.0000');
    store.set({ selection: { cut: null, aspect: '9:16', track: null } }, 'selection');
    expect(card.getAttribute('data-aspect')).toBe('9:16');
  });

  it('keeps the override when the store re-announces the same aspect', () => {
    const { root, store } = setup();
    click($(root, '.st-aspect button[data-v="1:1"]'));
    store.set({ selection: { cut: 'c1', aspect: null, track: null } }, 'selection');
    expect($(root, '.st-card').getAttribute('data-aspect')).toBe('1:1');
  });

  it('disables the safe area switch when the style has no margins', () => {
    const { root } = setup();
    const toggle = $(root, '.st-safe-toggle');
    expect(toggle.classList.contains('is-off')).toBe(true);
    expect(($(toggle, 'input') as HTMLInputElement).disabled).toBe(true);
  });

  it('shows the safe area on the card only when the switch is on and margins exist', () => {
    const { root } = setup({ style: { palette: {}, type: { display: 'Inter' }, safe_area: { x: 0.1, y: 0.05 } } });
    const card = $(root, '.st-card');
    const input = $(root, '.st-safe-toggle input') as HTMLInputElement;
    expect(input.disabled).toBe(false);
    expect(card.classList.contains('is-safe')).toBe(false);
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    expect(card.classList.contains('is-safe')).toBe(true);
    expect(card.style.getPropertyValue('--sx')).toBe('0.1');
    expect(card.style.getPropertyValue('--sy')).toBe('0.05');
    expect($(root, '.st-safe-toggle').title).toContain('10%');
    expect($(root, '.st-safe-toggle').title).toContain('5%');
  });

  it('turns the safe area off again when the margins are removed', () => {
    const { root, store } = setup({ style: { palette: {}, type: { display: 'Inter' }, safe_area: { x: 0.1, y: 0.05 } } });
    const input = $(root, '.st-safe-toggle input') as HTMLInputElement;
    input.checked = true;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    store.set({ kit: makeKit({ style: { palette: {}, type: { display: 'Inter' }, safe_area: { x: 0, y: 0 } } }) }, 'kit');
    expect($(root, '.st-card').classList.contains('is-safe')).toBe(false);
    expect(input.disabled).toBe(true);
  });

  it('rerenders when the kit changes', () => {
    const { root, store } = setup();
    const kit = makeKit();
    kit.style.palette.accent = '#00ff00';
    store.set({ kit }, 'kit');
    expect(hexInput(root, 'accent').value).toBe('#00ff00');
  });
});

describe('style panel editing the product text on the card', () => {
  const name = (root: ParentNode): HTMLElement => $(root, '.stc-edit[data-field=name]');
  const edit = (node: HTMLElement, text: string, finish = 'Enter'): void => {
    click(node);
    node.textContent = text;
    key(node, finish);
  };

  it('saves an edited product name to the info section after a short delay', () => {
    const { root, store } = setup();
    edit(name(root), 'Acme Pro');
    const call = store.patchSection.mock.calls[0];
    expect(call[0]).toBe('info');
    expect(call[1].product.name).toBe('Acme Pro');
    expect(call[1].product.tagline).toBe('Plan fast');
    expect(call[2]).toBe(600);
  });

  it('collapses whitespace in the edited text', () => {
    const { root, store } = setup();
    edit(name(root), '  Acme \n  Pro  ');
    expect(store.patchSection.mock.calls[0][1].product.name).toBe('Acme Pro');
  });

  it('discards the edit on Escape', () => {
    const { root, store } = setup();
    edit(name(root), 'Changed', 'Escape');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(name(root).textContent).toBe('Acme Desk');
  });

  it('does not save when the text is unchanged', () => {
    const { root, store } = setup();
    edit(name(root), 'Acme Desk');
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('refuses to clear the product name and says so', () => {
    const { root, store } = setup();
    edit(name(root), '   ');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect($(root, '.st-server').textContent).not.toBe('');
  });

  it('removes the tagline from the product when it is cleared', () => {
    const { root, store } = setup();
    edit($(root, '.stc-edit[data-field=tagline]'), '');
    const product = store.patchSection.mock.calls[0][1].product;
    expect('tagline' in product).toBe(false);
    expect(product.name).toBe('Acme Desk');
  });

  it('starts an edit from the keyboard with Enter or Space and not with other keys', () => {
    const { root } = setup();
    const node = name(root);
    key(node, 'a');
    expect(node.classList.contains('is-editing')).toBe(false);
    const e = key(node, 'Enter');
    expect(e.defaultPrevented).toBe(true);
    expect(node.classList.contains('is-editing')).toBe(true);
  });

  it('leaves editing mode after the edit finishes', () => {
    const { root } = setup();
    edit(name(root), 'Acme Pro');
    expect(name(root).classList.contains('is-editing')).toBe(false);
  });
});

describe('style panel server errors', () => {
  it('shows a style or info error from the store and ignores other scopes', () => {
    const { root, store } = setup();
    store.events.emit('error', { scope: 'kit style', message: 'palette is invalid' });
    expect($(root, '.st-server').textContent).toBe('palette is invalid');
    store.events.emit('error', { scope: 'kit info', message: 'name is invalid' });
    expect($(root, '.st-server').textContent).toBe('name is invalid');
    store.events.emit('error', { scope: 'templates', message: 'unrelated' });
    expect($(root, '.st-server').textContent).toBe('name is invalid');
  });

  it('clears the server error when the next change is saved', () => {
    const { root, store } = setup();
    store.events.emit('error', { scope: 'kit style', message: 'palette is invalid' });
    type(hexInput(root, 'accent'), '#123456');
    expect($(root, '.st-server').textContent).toBe('');
  });
});

describe('style panel font menu', () => {
  const fontBtn = (root: ParentNode, face: string): HTMLElement => $(root, `.st-spec[data-face=${face}] .st-font-btn`);
  const entries = (ctx: AnyObj): AnyObj[] => ctx.popup.below.mock.calls[ctx.popup.below.mock.calls.length - 1][1];

  beforeEach(() => {
    vi.stubGlobal('FontFace', class {
      constructor(readonly family: string, readonly src: string) {}
      load(): Promise<unknown> { return Promise.resolve(this); }
    });
    Object.defineProperty(document, 'fonts', { value: { add: vi.fn() }, configurable: true });
  });

  const kitWithFont = (): AnyObj => makeKit({
    style: { palette: {}, type: { display: 'Inter', body: 'Scriptly' } },
    assets: [makeAsset({ id: 'brandface', kind: 'font', path: 'fonts/Brand.woff2', sha256: 'f'.repeat(64) })],
  });

  it('offers no unset choice for the display face and lists kit fonts then built in fonts', () => {
    const ctx = makeCtx({ kitId: 'acme', kit: kitWithFont() });
    const { root } = mountPanel(style, ctx);
    click(fontBtn(root, 'display'));
    const list = entries(ctx);
    const labels = list.map((e) => (typeof e === 'string' ? e : e.label));
    expect(labels).toEqual(['Brand', 'brandface', '-', 'Inter', 'JetBrains Mono', 'system-ui']);
    expect(list.find((e) => e.label === 'Inter').checked).toBe(true);
    expect(list.find((e) => e.label === 'Brand').checked).toBe(false);
  });

  it('offers a same as display choice for the body face and shows a typed face as checked', () => {
    const ctx = makeCtx({ kitId: 'acme', kit: kitWithFont() });
    const { root } = mountPanel(style, ctx);
    click(fontBtn(root, 'body'));
    const list = entries(ctx);
    expect(list[0].checked).toBe(false);
    const typed = list.find((e) => e.label === 'Scriptly');
    expect(typed.checked).toBe(true);
  });

  it('applies a chosen face to the style and removes the body face with the unset choice', () => {
    const ctx = makeCtx({ kitId: 'acme', kit: kitWithFont() });
    const { root } = mountPanel(style, ctx);
    click(fontBtn(root, 'body'));
    entries(ctx).find((e) => e.label === 'brandface').run();
    expect(ctx.store.patchSection.mock.calls[0][1].type).toEqual({ display: 'Inter', body: 'brandface' });
    click(fontBtn(root, 'body'));
    entries(ctx)[0].run();
    expect(ctx.store.patchSection.mock.calls[1][1].type).toEqual({ display: 'Inter' });
  });

  it('shows the face name on each font button', () => {
    const ctx = makeCtx({ kitId: 'acme', kit: kitWithFont() });
    const { root } = mountPanel(style, ctx);
    expect(fontBtn(root, 'display').textContent).toBe('Inter');
    expect(fontBtn(root, 'body').textContent).toBe('Scriptly');
  });

  it('lists kit fonts and built in fonts in the type suggestions without repeats', () => {
    const ctx = makeCtx({ kitId: 'acme', kit: kitWithFont() });
    const { root } = mountPanel(style, ctx);
    const names = $$(root, '#st-fonts option').map((o) => o.getAttribute('value'));
    expect(names).toEqual(['Brand', 'brandface', 'Inter', 'JetBrains Mono', 'system-ui']);
  });

  it('registers each font family once per file version and marks the card pending until it loads', async () => {
    const created: string[] = [];
    vi.stubGlobal('FontFace', class {
      constructor(readonly family: string, readonly src: string) { created.push(`${family} ${src}`); }
      load(): Promise<unknown> { return Promise.resolve(this); }
    });
    const ctx = makeCtx({ kitId: 'acme', kit: kitWithFont() });
    const { root, handle } = mountPanel(style, ctx);
    expect(created).toHaveLength(2);
    expect(created[0]).toContain('/api/kits/acme/asset/brandface/file?v=ffffffffffff');
    expect($(root, '.st-view').classList.contains('is-fonts-pending')).toBe(true);
    await flush(8);
    expect($(root, '.st-view').classList.contains('is-fonts-pending')).toBe(false);
    handle.shown();
    expect(created).toHaveLength(2);
  });

  it('does not register a font file that is missing or has another extension', () => {
    const created: string[] = [];
    vi.stubGlobal('FontFace', class {
      constructor(readonly family: string) { created.push(family); }
      load(): Promise<unknown> { return Promise.resolve(this); }
    });
    const kit = makeKit({ assets: [makeAsset({ id: 'gone', kind: 'font', path: 'f/a.woff2', missing: true }), makeAsset({ id: 'odd', kind: 'font', path: 'f/a.txt' }), makeAsset({ id: 'pic', kind: 'image', path: 'f/a.woff2' })] });
    const ctx = makeCtx({ kitId: 'acme', kit });
    mountPanel(style, ctx);
    expect(created).toEqual([]);
  });

  it('stops waiting for a font that never loads after three seconds', () => {
    vi.useFakeTimers();
    vi.stubGlobal('FontFace', class {
      load(): Promise<unknown> { return new Promise(() => undefined); }
    });
    const ctx = makeCtx({ kitId: 'acme', kit: kitWithFont() });
    const { root } = mountPanel(style, ctx);
    expect($(root, '.st-view').classList.contains('is-fonts-pending')).toBe(true);
    vi.advanceTimersByTime(2999);
    expect($(root, '.st-view').classList.contains('is-fonts-pending')).toBe(true);
    vi.advanceTimersByTime(1);
    expect($(root, '.st-view').classList.contains('is-fonts-pending')).toBe(false);
  });
});

describe('style panel motion demo', () => {
  let animate: ReturnType<typeof vi.fn>;
  let cancels: ReturnType<typeof vi.fn>[];

  beforeEach(() => {
    cancels = [];
    animate = vi.fn(() => {
      const cancel = vi.fn();
      cancels.push(cancel);
      return { cancel };
    });
    Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true, writable: true });
  });

  afterEach(() => {
    delete (HTMLElement.prototype as AnyObj).animate;
  });

  const motionKit = (motion: AnyObj): AnyObj => ({ style: { palette: {}, type: { display: 'Inter' }, motion } });

  it('names the character and dissolve in the caption', () => {
    const { root } = setup(motionKit({ character: 'punchy', dissolve_frames: 12 }));
    const cap = $(root, '.st-demo-cap').textContent!;
    expect(cap).toContain('Punchy');
    expect(cap).toContain('12');
  });

  it('describes a hard cut when the dissolve is zero frames', () => {
    const cut = setup(motionKit({ character: 'calm', dissolve_frames: 0 }));
    const dissolve = setup(motionKit({ character: 'calm', dissolve_frames: 5 }));
    expect($(cut.root, '.st-demo-cap').textContent).not.toBe($(dissolve.root, '.st-demo-cap').textContent);
    expect($(cut.root, '.st-demo-cap').textContent).not.toContain('0-frame');
  });

  it('defaults to a steady character with a seven frame dissolve', () => {
    const { root } = setup();
    const cap = $(root, '.st-demo-cap').textContent!;
    expect(cap).toContain('Steady');
    expect(cap).toContain('7');
  });

  it('does not animate while the page is not shown and marks the demo still', () => {
    const { root } = setup();
    expect(animate).not.toHaveBeenCalled();
    expect($(root, '.st-demo').classList.contains('is-still')).toBe(true);
  });

  it('animates both cards when shown, over a duration built from the character and dissolve', () => {
    const { handle } = setup(motionKit({ character: 'steady', dissolve_frames: 6 }));
    handle.shown();
    expect(animate).toHaveBeenCalledTimes(2);
    const opts = animate.mock.calls[0][1];
    expect(opts.duration).toBe(600 + 1100 + 200 + 900 + 240 + 420);
    expect(opts.iterations).toBe(Infinity);
    const frames = animate.mock.calls[0][0];
    expect(frames[0].offset).toBe(0);
    expect(frames[frames.length - 1].offset).toBe(1);
    expect(frames.every((f: AnyObj, i: number) => i === 0 || f.offset >= frames[i - 1].offset)).toBe(true);
  });

  it('does not restart the animation when the same motion is rendered again', () => {
    const { handle } = setup(motionKit({ character: 'steady', dissolve_frames: 6 }));
    handle.shown();
    handle.shown();
    expect(animate).toHaveBeenCalledTimes(2);
    expect(cancels.every((c) => c.mock.calls.length === 0)).toBe(true);
  });

  it('restarts the animation when the character changes and cancels the old one', () => {
    const { handle, store } = setup(motionKit({ character: 'steady', dissolve_frames: 6 }));
    handle.shown();
    store.set({ kit: makeKit(motionKit({ character: 'calm', dissolve_frames: 6 })) }, 'kit');
    expect(animate).toHaveBeenCalledTimes(4);
    expect(cancels.slice(0, 2).every((c) => c.mock.calls.length === 1)).toBe(true);
    expect(animate.mock.calls[2][1].duration).toBe(900 + 1100 + 200 + 900 + 240 + 420);
  });

  it('does not animate when reduce motion is on', () => {
    document.documentElement.classList.add('reduce-motion');
    const { handle, root } = setup();
    handle.shown();
    expect(animate).not.toHaveBeenCalled();
    expect($(root, '.st-demo').classList.contains('is-still')).toBe(true);
  });

  it('stops the animation when the panel is hidden and when it is disposed', () => {
    const a = setup();
    a.handle.shown();
    a.handle.hidden();
    expect(cancels.every((c) => c.mock.calls.length === 1)).toBe(true);
    expect($(a.root, '.st-demo').classList.contains('is-still')).toBe(true);
    const before = cancels.length;
    const b = setup();
    b.handle.shown();
    b.handle.dispose();
    expect(cancels.slice(before).every((c) => c.mock.calls.length === 1)).toBe(true);
  });
});

describe('style panel disposal', () => {
  it('stops listening to the store after dispose', () => {
    const { root, store, handle } = setup();
    handle.dispose();
    const kit = makeKit();
    kit.style.palette.accent = '#00ff00';
    store.set({ kit }, 'kit');
    expect(hexInput(root, 'accent').value).toBe('#ff0000');
  });
});

describe('style panel descriptor', () => {
  it('is a page panel with the style id', () => {
    expect(style.id).toBe('style');
    expect(style.placement).toBe('page');
  });
});
