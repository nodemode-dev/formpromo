import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import kits from '@src/panels/kits';
import { RpcFailure } from '@src/engine/client';
import { click, flush, key, makeAsset, makeCtx, makeKit, makeJob, mountPanel, pick, type, type AnyObj } from '../_support/PF03';

const h = vi.hoisted(() => ({ pickFiles: null as null | ((...a: unknown[]) => unknown) }));

vi.mock('@src/ui/file-dialog', () => ({ pickFiles: (...a: unknown[]) => h.pickFiles?.(...a) }));

const $ = (root: ParentNode, sel: string): HTMLElement => root.querySelector(sel) as HTMLElement;
const $$ = (root: ParentNode, sel: string): HTMLElement[] => Array.from(root.querySelectorAll(sel)) as HTMLElement[];

const mounted: AnyObj[] = [];

const assets = (): AnyObj[] => [
  makeAsset({ id: 'hero', kind: 'image', path: 'assets/hero.png', role: 'backdrop', licence: 'CC0', credit: 'Ann', bytes: 2048, width: 640, height: 480 }),
  makeAsset({ id: 'clip', kind: 'video', path: 'assets/clip.mp4', sha256: undefined, licence: "Owner's capture", duration: 12.34 }),
  makeAsset({ id: 'gone', kind: 'image', path: 'assets/gone.png', missing: true }),
  makeAsset({ id: 'song', kind: 'audio', path: 'assets/song.mp3', licence: 'CC BY 4.0', bytes: 5 * 1048576 }),
];

function setup(kitOver: AnyObj | null = {}, state: AnyObj = {}, extra: AnyObj = {}) {
  const kit = kitOver === null ? null : makeKit({ assets: assets(), ...kitOver });
  const ctx = makeCtx({
    kitId: kit ? kit.id : null,
    kit,
    kits: [{ id: 'acme', name: 'Acme', product: 'Acme Desk', assets: 4, claims: 0, path: '/k/acme' }, { id: 'zeta', name: '', product: '', assets: 1, claims: 2, path: '/k/zeta' }],
    kitCheck: { valid: true, errors: [], notes: [] },
    ...state,
  }, extra);
  const m = mountPanel(kits, ctx);
  mounted.push(m.handle);
  return { ctx, store: ctx.store, ...m };
}

const rows = (root: ParentNode): HTMLElement[] => $$(root, '.kt-table tbody tr');
const rowOf = (root: ParentNode, id: string): HTMLElement => rows(root).find((r) => $(r, '.cid-main').textContent === id)!;
const lastPatch = (store: AnyObj): AnyObj[] => store.patchSection.mock.calls[store.patchSection.mock.calls.length - 1];
const patchCalls = (ctx: AnyObj): AnyObj[][] => ctx.client.patch.mock.calls;

beforeEach(() => {
  document.body.innerHTML = '';
  h.pickFiles = null;
});

afterEach(() => {
  while (mounted.length) mounted.pop()?.dispose?.();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('kits panel list and empty states', () => {
  it('lists the kits with name, product and counts, falling back to the id and a no product label', () => {
    const { root } = setup();
    const items = $$(root, '.kt-list li');
    expect(items).toHaveLength(2);
    expect($(items[0], '.kr-name').textContent).toBe('Acme');
    expect($(items[0], '.kr-sub').textContent).toContain('Acme Desk');
    expect($(items[0], '.kr-sub').textContent).toContain('4 assets');
    expect($(items[1], '.kr-name').textContent).toBe('zeta');
    expect($(items[1], '.kr-sub').textContent).toContain('1 asset');
    expect($(items[1], '.kr-sub').textContent).not.toContain('1 assets');
    expect($(items[1], '.kr-sub').textContent).toContain('2 claims');
  });

  it('shows live counts for the open kit instead of the listed counts', () => {
    const { root } = setup({ info: { product: { name: 'Live' }, claims: [{ id: 'c1', text: 't', source: { kind: 'doc', ref: 'r' }, status: 'verified' }], features: [] } });
    const sub = $($$(root, '.kt-list li')[0], '.kr-sub').textContent!;
    expect(sub).toContain('Live');
    expect(sub).toContain('4 assets');
    expect(sub).toContain('1 claim');
    expect(sub).not.toContain('1 claims');
  });

  it('marks the open kit active and selects a kit when its row is clicked', () => {
    const { root, store } = setup();
    const buttons = $$(root, '.kt-list .kt-row-btn');
    expect(buttons.map((b) => b.classList.contains('is-active'))).toEqual([true, false]);
    click(buttons[1]);
    expect(store.selectKit).toHaveBeenCalledWith('zeta');
  });

  it('shows the empty state and hides the kit body when no kit is open', () => {
    const { root } = setup(null);
    expect($(root, '.kt-body').hidden).toBe(true);
    expect($(root, '.kt-empty').hidden).toBe(false);
  });

  it('words the empty state differently for no kits at all and for no kit picked', () => {
    const none = setup(null, { kits: [] });
    const some = setup(null);
    expect($(none.root, '.es-title').textContent).not.toBe($(some.root, '.es-title').textContent);
  });

  it('opens the new kit form from the empty state button', () => {
    const { root } = setup(null);
    click($(root, '.kt-empty button'));
    expect($(root, '.kt-new').classList.contains('is-closed')).toBe(false);
  });
});

describe('kits panel badge', () => {
  it('shows the number of kit check errors as an error badge', () => {
    const ctx = makeCtx({ kitCheck: { valid: false, errors: ['a', 'b'], notes: ['n'] } });
    expect(kits.badge?.(ctx.store)).toEqual({ text: '2', tone: 'error' });
  });

  it('shows no badge without errors or without a check', () => {
    expect(kits.badge?.(makeCtx({ kitCheck: { valid: true, errors: [], notes: ['n'] } }).store)).toBeNull();
    expect(kits.badge?.(makeCtx({ kitCheck: null }).store)).toBeNull();
  });
});

describe('kits panel new kit form', () => {
  const form = (root: ParentNode) => ({
    name: $(root, '.kt-new input[name=name]') as HTMLInputElement,
    id: $(root, '.kt-new input[name=id]') as HTMLInputElement,
    product: $(root, '.kt-new input[name=product]') as HTMLInputElement,
    err: $(root, '.kt-new-err'),
    el: $(root, '.kt-new') as HTMLFormElement,
  });
  const submit = (f: HTMLFormElement): void => {
    f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  };

  it('opens from the new kit button and closes with Escape', () => {
    const { root } = setup();
    expect(form(root).el.classList.contains('is-closed')).toBe(true);
    click($(root, '[data-act=new]'));
    expect(form(root).el.classList.contains('is-closed')).toBe(false);
    key(form(root).name, 'Escape');
    expect(form(root).el.classList.contains('is-closed')).toBe(true);
  });

  it('opens from the new kit event of the application', () => {
    const { root } = setup();
    document.dispatchEvent(new Event('formpromo:new-kit'));
    expect(form(root).el.classList.contains('is-closed')).toBe(false);
  });

  it('derives the id from the name as lowercase words joined with hyphens', () => {
    const { root } = setup();
    const f = form(root);
    type(f.name, 'Acme Desk 2.0!');
    expect(f.id.value).toBe('acme-desk-2-0');
  });

  it('drops leading digits and trailing hyphens from the derived id', () => {
    const { root } = setup();
    const f = form(root);
    type(f.name, '9 Lives');
    expect(f.id.value).toBe('lives');
    type(f.name, 'Rocket ***');
    expect(f.id.value).toBe('rocket');
  });

  it('caps the derived id at 32 characters', () => {
    const { root } = setup();
    const f = form(root);
    type(f.name, 'a'.repeat(50));
    expect(f.id.value).toHaveLength(32);
  });

  it('stops deriving the id once the person typed their own', () => {
    const { root } = setup();
    const f = form(root);
    type(f.id, 'mine');
    type(f.name, 'Something else');
    expect(f.id.value).toBe('mine');
  });

  it('derives again after the id is cleared', () => {
    const { root } = setup();
    const f = form(root);
    type(f.id, 'mine');
    type(f.id, '');
    type(f.name, 'Fresh');
    expect(f.id.value).toBe('fresh');
  });

  it('refuses an empty name, an invalid id and a taken id without calling the engine', () => {
    const { root, store } = setup();
    const f = form(root);
    submit(f.el);
    const noName = f.err.textContent;
    expect(noName).not.toBe('');
    type(f.name, 'Thing');
    type(f.id, 'Bad Id');
    submit(f.el);
    const badId = f.err.textContent;
    expect(badId).not.toBe('');
    type(f.id, 'acme');
    submit(f.el);
    expect(f.err.textContent).toContain('acme');
    expect(new Set([noName, badId, f.err.textContent]).size).toBe(3);
    expect(store.createKit).not.toHaveBeenCalled();
  });

  it('refuses ids that start with a digit or a hyphen or run past 32 characters', () => {
    for (const bad of ['1abc', '-abc', 'a'.repeat(33), 'ABC']) {
      const { root, store } = setup();
      const f = form(root);
      type(f.name, 'Thing');
      type(f.id, bad);
      submit(f.el);
      expect(store.createKit).not.toHaveBeenCalled();
    }
  });

  it('creates the kit and closes the form, leaving the product out when it is empty', async () => {
    const { root, store } = setup();
    const f = form(root);
    click($(root, '[data-act=new]'));
    type(f.name, 'New Kit');
    submit(f.el);
    await flush(6);
    expect(store.createKit).toHaveBeenCalledWith({ id: 'new-kit', name: 'New Kit', product: undefined });
    expect(f.el.classList.contains('is-closed')).toBe(true);
    expect(f.name.value).toBe('');
  });

  it('passes the trimmed product name', async () => {
    const { root, store } = setup();
    const f = form(root);
    type(f.name, 'New Kit');
    type(f.product, '  Widget  ');
    submit(f.el);
    await flush(6);
    expect(store.createKit.mock.calls[0][0].product).toBe('Widget');
  });

  it('shows the engine error and keeps the form open when the kit cannot be created', async () => {
    const { root, store } = setup();
    store.createKit.mockRejectedValueOnce(new Error('disk is read only'));
    const f = form(root);
    click($(root, '[data-act=new]'));
    type(f.name, 'New Kit');
    submit(f.el);
    await flush(6);
    expect(f.err.textContent).toBe('disk is read only');
    expect(f.el.classList.contains('is-closed')).toBe(false);
  });

  it('clears the error when the name or id is edited', () => {
    const { root } = setup();
    const f = form(root);
    submit(f.el);
    expect(f.err.textContent).not.toBe('');
    type(f.name, 'x');
    expect(f.err.textContent).toBe('');
  });
});

describe('kits panel check list', () => {
  it('lists errors then notes and sums them with the singular and plural wording', () => {
    const { root } = setup({}, { kitCheck: { valid: false, errors: ['bad one'], notes: ['n1', 'n2'] } });
    const items = $$(root, '.kt-check-item');
    expect(items.map((i) => i.getAttribute('data-tone'))).toEqual(['error', 'warn', 'warn']);
    expect(items.map((i) => $(i, '.kc-text').textContent)).toEqual(['bad one', 'n1', 'n2']);
    const sum = $(root, '.kt-check-sum').textContent!;
    expect(sum).toContain('1 error,');
    expect(sum).toContain('2 notes');
  });

  it('says there is nothing to fix for a clean kit', () => {
    const { root } = setup();
    expect($(root, '.kt-check-empty').textContent).not.toBe('');
    expect($$(root, '.kt-check-item')).toHaveLength(0);
  });

  it('shows no empty note while the check is still pending, and asks for a kit when none is open', () => {
    const pending = setup({}, { kitCheck: null });
    expect($(pending.root, '.kt-check-empty').textContent).toBe('');
    expect($(pending.root, '.kt-check-sum').textContent).not.toBe('');
    const none = setup(null, { kitCheck: null, kitId: null });
    expect($(none.root, '.kt-check-sum').textContent).toBe('');
    expect($(none.root, '.kt-check-empty').textContent).not.toBe('');
  });

  it('updates when the check result changes', () => {
    const { root, store } = setup();
    store.set({ kitCheck: { valid: false, errors: ['late problem'], notes: [] } }, 'kitCheck');
    expect($$(root, '.kt-check-item').map((i) => $(i, '.kc-text').textContent)).toEqual(['late problem']);
  });
});

describe('kits panel asset library', () => {
  it('lists a row per asset with kind, role, licence, credit and a short hash', () => {
    const { root } = setup();
    const hero = rowOf(root, 'hero');
    expect($(hero, '.c-kind .chip').textContent).toBe('image');
    expect(($(hero, '.c-role input') as HTMLInputElement).value).toBe('backdrop');
    expect(($(hero, '.c-lic input') as HTMLInputElement).value).toBe('CC0');
    expect(($(hero, '.c-credit input') as HTMLInputElement).value).toBe('Ann');
    expect($(hero, '.kt-sha').textContent).toBe('abcdef012345');
    expect($(hero, '.kt-sha').title).toBe('abcdef0123456789abcdef');
  });

  it('formats sizes in bytes, kilobytes and megabytes and shows dimensions and durations', () => {
    const { root } = setup({ assets: [makeAsset({ id: 'a', bytes: 512 }), makeAsset({ id: 'b', bytes: 2048, width: 640, height: 480 }), makeAsset({ id: 'c', bytes: 5 * 1048576, duration: 12.34 }), makeAsset({ id: 'd', bytes: 3 * 1073741824 })] });
    expect($(rowOf(root, 'a'), '.cm-a').textContent).toBe('512 B');
    expect($(rowOf(root, 'b'), '.cm-a').textContent).toBe('2 KB');
    expect($(rowOf(root, 'b'), '.cm-b').textContent).toContain('640x480');
    expect($(rowOf(root, 'c'), '.cm-a').textContent).toBe('5.0 MB');
    expect($(rowOf(root, 'c'), '.cm-b').textContent).toContain('12.3 s');
    expect($(rowOf(root, 'd'), '.cm-a').textContent).toBe('3.00 GB');
  });

  it('marks an asset missing, not ingested or ok', () => {
    const { root } = setup();
    const tone = (id: string): string | null => $(rowOf(root, id), '.c-status .chip').getAttribute('data-tone');
    expect(tone('hero')).toBe('ok');
    expect(tone('clip')).toBe('warn');
    expect(tone('gone')).toBe('error');
    expect($(rowOf(root, 'clip'), '.kt-sha').textContent).not.toBe('');
    expect(($(rowOf(root, 'clip'), '.kt-sha') as HTMLButtonElement).disabled).toBe(true);
  });

  it('takes problems from the kit check notes', () => {
    const { root } = setup({}, { kitCheck: { valid: false, errors: [], notes: ['asset hero: file is not in the kit', 'asset song: not ingested yet', 'asset gone: not ingested', 'unrelated note'] } });
    const tone = (id: string): string | null => $(rowOf(root, id), '.c-status .chip').getAttribute('data-tone');
    expect(tone('hero')).toBe('error');
    expect(tone('song')).toBe('warn');
    expect(tone('gone')).toBe('error');
  });

  it('counts the problems', () => {
    const { root } = setup();
    expect($(root, '.kt-problems-n').textContent).toBe('2');
  });

  it('builds the kind filter in a fixed order with counts and filters the rows', () => {
    const { root } = setup();
    const chips = $$(root, '.kt-kinds .chip');
    expect(chips.map((c) => c.textContent)).toEqual(['all 4', 'image 2', 'video 1', 'audio 1']);
    click(chips[1]);
    expect(rows(root).filter((r) => !r.hidden).map((r) => $(r, '.cid-main').textContent)).toEqual(['hero', 'gone']);
    expect($(root, '.kt-lib-count').textContent).toBe('2 of 4');
  });

  it('searches across id, path, role, licence, credit and hash', () => {
    const { root } = setup();
    const search = $(root, '.kt-search') as HTMLInputElement;
    const shown = (): string[] => rows(root).filter((r) => !r.hidden).map((r) => $(r, '.cid-main').textContent ?? '');
    type(search, 'ann');
    expect(shown()).toEqual(['hero']);
    type(search, 'CLIP.MP4');
    expect(shown()).toEqual(['clip']);
    type(search, 'backdrop');
    expect(shown()).toEqual(['hero']);
    type(search, 'abcdef0123');
    expect(shown()).toEqual(['hero', 'gone', 'song']);
    type(search, 'no such thing');
    expect(shown()).toEqual([]);
    expect($(root, '.kt-lib-empty').textContent).not.toBe('');
    type(search, '  ');
    expect(shown()).toHaveLength(4);
    expect($(root, '.kt-lib-empty').textContent).toBe('');
  });

  it('shows only problem assets when the problems chip is on and toggles it off again', () => {
    const { root } = setup();
    click($(root, '.kt-problems'));
    expect(rows(root).filter((r) => !r.hidden).map((r) => $(r, '.cid-main').textContent)).toEqual(['clip', 'gone']);
    expect($(root, '.kt-problems').classList.contains('is-active')).toBe(true);
    click($(root, '.kt-problems'));
    expect(rows(root).filter((r) => !r.hidden)).toHaveLength(4);
  });

  it('says the library is empty for a kit without assets', () => {
    const { root } = setup({ assets: [] });
    expect($(root, '.kt-lib-empty').textContent).not.toBe('');
    expect($(root, '.kt-lib-count').textContent).toBe('');
  });

  it('falls back to all kinds when the filtered kind disappears', () => {
    const { root, store } = setup();
    click($$(root, '.kt-kinds .chip')[3]);
    store.set({ kit: makeKit({ assets: [assets()[0]] }) }, 'kit');
    expect($$(root, '.kt-kinds .chip').map((c) => c.classList.contains('is-active'))).toEqual([true, false]);
    expect(rows(root).filter((r) => !r.hidden)).toHaveLength(1);
  });

  it('opens a detail drawer when a row is clicked and closes it with the close button', () => {
    const { root } = setup();
    click($(rowOf(root, 'hero'), '.cid-main'));
    expect(root.querySelector('.kits-root')!.classList.contains('has-drawer')).toBe(true);
    expect($(root, '.kd-title').textContent).toBe('hero');
    click($(root, '.kt-drawer [data-act=close]'));
    expect(root.querySelector('.kits-root')!.classList.contains('has-drawer')).toBe(false);
  });

  it('closes the drawer when a second click selects the same row', () => {
    const { root } = setup();
    click($(rowOf(root, 'hero'), '.cid-main'));
    click($(rowOf(root, 'hero'), '.cid-main'));
    expect(root.querySelector('.kits-root')!.classList.contains('has-drawer')).toBe(false);
  });
});

describe('kits panel editing assets', () => {
  const changeIn = (input: HTMLInputElement, value: string): void => {
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  it('saves a changed role to the asset endpoint and refreshes the kit', async () => {
    const { root, ctx, store } = setup();
    changeIn($(rowOf(root, 'hero'), '.c-role input') as HTMLInputElement, ' poster ');
    await flush(6);
    expect(patchCalls(ctx)).toEqual([['/api/kits/acme/assets/hero', { role: 'poster' }]]);
    expect(store.refreshKit).toHaveBeenCalled();
  });

  it('does not save an unchanged role', async () => {
    const { root, ctx } = setup();
    changeIn($(rowOf(root, 'hero'), '.c-role input') as HTMLInputElement, 'backdrop');
    await flush(6);
    expect(ctx.client.patch).not.toHaveBeenCalled();
  });

  it('refuses a role with capitals or spaces and says why on the row', async () => {
    const { root, ctx } = setup();
    const input = $(rowOf(root, 'hero'), '.c-role input') as HTMLInputElement;
    changeIn(input, 'Big Role');
    await flush(6);
    expect(ctx.client.patch).not.toHaveBeenCalled();
    expect(input.classList.contains('is-invalid')).toBe(true);
    expect($(rowOf(root, 'hero'), '.cid-sub').classList.contains('is-error')).toBe(true);
    expect(rowOf(root, 'hero').classList.contains('has-error')).toBe(true);
  });

  it('clears a role by saving an empty value', async () => {
    const { root, ctx } = setup();
    changeIn($(rowOf(root, 'hero'), '.c-role input') as HTMLInputElement, '');
    await flush(6);
    expect(patchCalls(ctx)).toEqual([['/api/kits/acme/assets/hero', { role: '' }]]);
  });

  it('refuses to empty a licence and restores the stored one', async () => {
    const { root, ctx } = setup();
    const input = $(rowOf(root, 'hero'), '.c-lic input') as HTMLInputElement;
    changeIn(input, '   ');
    await flush(6);
    expect(ctx.client.patch).not.toHaveBeenCalled();
    expect(input.value).toBe('CC0');
    expect(rowOf(root, 'hero').classList.contains('has-error')).toBe(true);
  });

  it('saves a changed licence and a changed credit', async () => {
    const { root, ctx } = setup();
    changeIn($(rowOf(root, 'hero'), '.c-lic input') as HTMLInputElement, 'CC BY 4.0');
    changeIn($(rowOf(root, 'hero'), '.c-credit input') as HTMLInputElement, 'Bob');
    await flush(6);
    expect(patchCalls(ctx).map((c) => c[1])).toEqual([{ licence: 'CC BY 4.0' }, { credit: 'Bob' }]);
  });

  it('shows the engine error on the row and still refreshes the kit', async () => {
    const { root, ctx, store } = setup();
    ctx.client.patch.mockRejectedValueOnce(new Error('licence is not allowed'));
    changeIn($(rowOf(root, 'hero'), '.c-lic input') as HTMLInputElement, 'Weird');
    await flush(6);
    expect($(rowOf(root, 'hero'), '.cid-sub').textContent).toBe('licence is not allowed');
    expect(store.refreshKit).toHaveBeenCalled();
  });

  it('forgets the row error after nine seconds', async () => {
    vi.useFakeTimers();
    const { root, ctx } = setup();
    ctx.client.patch.mockRejectedValueOnce(new Error('nope'));
    changeIn($(rowOf(root, 'hero'), '.c-lic input') as HTMLInputElement, 'Weird');
    await flush(6);
    expect(rowOf(root, 'hero').classList.contains('has-error')).toBe(true);
    vi.advanceTimersByTime(8999);
    expect(rowOf(root, 'hero').classList.contains('has-error')).toBe(true);
    vi.advanceTimersByTime(1);
    expect(rowOf(root, 'hero').classList.contains('has-error')).toBe(false);
    expect($(rowOf(root, 'hero'), '.cid-sub').textContent).toBe('assets/hero.png');
  });

  it('copies the full hash from the hash button', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const { root, ctx } = setup();
    click($(rowOf(root, 'hero'), '.kt-sha'));
    await flush(6);
    expect(writeText).toHaveBeenCalledWith('abcdef0123456789abcdef');
    expect(ctx.toast).toHaveBeenCalled();
  });
});

describe('kits panel removing assets', () => {
  const menu = (ctx: AnyObj): AnyObj[] => ctx.popup.below.mock.calls[ctx.popup.below.mock.calls.length - 1][1];
  const open = (root: ParentNode, id: string): void => click($(rowOf(root, id), '.c-more button'));
  const entry = (ctx: AnyObj, label: string): AnyObj => menu(ctx).find((e) => e !== '-' && e.label === label);

  it('offers copy, remove and delete entries in the row menu', () => {
    const { root, ctx } = setup();
    open(root, 'hero');
    const labels = menu(ctx).map((e) => (e === '-' ? '-' : e.label));
    expect(labels).toContain('Copy path');
    expect(labels).toContain('Remove from kit');
    expect(labels).toContain('Remove and delete file');
    expect(labels).toContain('-');
  });

  it('offers the folder reveal inside the desktop shell and a full path copy outside it', () => {
    const plain = setup();
    open(plain.root, 'hero');
    expect(menu(plain.ctx).some((e) => e !== '-' && e.label === 'Copy full path')).toBe(true);
    const reveal = vi.fn();
    const shell = setup({}, { boot: { roots: { kits: '/w/kits' } } }, { tauri: { reveal } });
    open(shell.root, 'hero');
    entry(shell.ctx, 'Show in folder').run();
    expect(reveal).toHaveBeenCalledWith('/w/kits/acme/assets/hero.png');
  });

  it('removes an asset from the kit without deleting its file', async () => {
    const { root, ctx, store } = setup();
    open(root, 'song');
    entry(ctx, 'Remove from kit').run();
    await flush(6);
    expect(store.removeAsset).toHaveBeenCalledWith('song', false);
  });

  it('deletes the file too only after the person confirms', async () => {
    const { root, ctx, store } = setup();
    open(root, 'song');
    entry(ctx, 'Remove and delete file').run();
    await flush(8);
    expect(ctx.dialogs.confirm).toHaveBeenCalledTimes(1);
    expect(store.removeAsset).not.toHaveBeenCalled();
    ctx.dialogs.confirm.mockResolvedValueOnce(true);
    open(root, 'song');
    entry(ctx, 'Remove and delete file').run();
    await flush(8);
    expect(store.removeAsset).toHaveBeenCalledWith('song', true);
  });

  it('refuses to remove an asset the kit still uses and names the users', async () => {
    const kit: AnyObj = {
      info: { product: { name: 'A', logo: 'hero' }, claims: [], features: [{ id: 'f1', title: 'F', take: 'clip', cuts: {} }] },
      music: [{ id: 'm1', asset: 'song', bpm: 90, beds: { c15: { asset: 'song', seconds: 15, markers: {} } } }],
    };
    const { root, ctx, store } = setup(kit);
    for (const id of ['hero', 'clip', 'song']) {
      open(root, id);
      entry(ctx, 'Remove from kit').run();
      await flush(4);
    }
    expect(store.removeAsset).not.toHaveBeenCalled();
    expect($(rowOf(root, 'hero'), '.cid-sub').textContent).toContain('info.product.logo');
    expect($(rowOf(root, 'clip'), '.cid-sub').textContent).toContain('feature f1');
    const songSub = $(rowOf(root, 'song'), '.cid-sub').textContent!;
    expect(songSub).toContain('music m1');
    expect(songSub).toContain('music m1 bed c15');
  });

  it('shows who uses an asset when the engine answers with a conflict', async () => {
    const { root, ctx, store } = setup();
    store.removeAsset.mockRejectedValueOnce(new RpcFailure('conflict', 409, { used_by: ['template launch', 'feature f9'] }));
    open(root, 'song');
    entry(ctx, 'Remove from kit').run();
    await flush(6);
    const sub = $(rowOf(root, 'song'), '.cid-sub').textContent!;
    expect(sub).toContain('template launch');
    expect(sub).toContain('feature f9');
  });

  it('shows the error message for another failure', async () => {
    const { root, ctx, store } = setup();
    store.removeAsset.mockRejectedValueOnce(new Error('disk gone'));
    open(root, 'song');
    entry(ctx, 'Remove from kit').run();
    await flush(6);
    expect($(rowOf(root, 'song'), '.cid-sub').textContent).toBe('disk gone');
  });
});

describe('kits panel asset drawer', () => {
  const pickRow = (root: ParentNode, id: string): void => click($(rowOf(root, id), '.cid-main'));
  const blur = (n: Element): void => {
    n.dispatchEvent(new Event('blur'));
  };

  it('lists the details of the asset and what uses it', () => {
    const { root } = setup({ info: { product: { name: 'A', logo: 'hero' }, claims: [], features: [] } });
    pickRow(root, 'hero');
    const meta = $$(root, '.kd-meta .kd-row').map((r) => $(r, 'dt').textContent);
    expect(meta).toContain('Path');
    expect(meta).toContain('Dimensions');
    expect(meta).not.toContain('Duration');
    expect($$(root, '.kd-used .chip').map((c) => c.textContent)).toEqual(['info.product.logo']);
  });

  it('shows the audio player for audio and the image for images', () => {
    const { root } = setup();
    pickRow(root, 'song');
    expect(($(root, '.kd-audio') as HTMLElement).hidden).toBe(false);
    expect(($(root, '.kd-img') as HTMLElement).hidden).toBe(true);
    pickRow(root, 'hero');
    expect(($(root, '.kd-audio') as HTMLElement).hidden).toBe(true);
    expect(($(root, '.kd-img') as HTMLElement).hidden).toBe(false);
  });

  it('shows neither media nor image for a missing file', () => {
    const { root } = setup();
    pickRow(root, 'gone');
    expect(($(root, '.kd-img') as HTMLElement).hidden).toBe(true);
    expect(($(root, '.kd-icon') as HTMLElement).hidden).toBe(false);
  });

  it('saves the source address of the asset', async () => {
    const { root, ctx } = setup();
    pickRow(root, 'hero');
    const input = $(root, '.kd-source') as HTMLInputElement;
    input.value = ' https://example.test/a ';
    input.dispatchEvent(new Event('change'));
    await flush(6);
    expect(patchCalls(ctx)).toEqual([['/api/kits/acme/assets/hero', { source_url: 'https://example.test/a' }]]);
  });

  it('saves valid hints JSON when the field loses focus', async () => {
    const { root, ctx } = setup();
    pickRow(root, 'hero');
    const area = $(root, '.kd-hints') as HTMLTextAreaElement;
    type(area, '{"fit": "cover"}');
    blur(area);
    await flush(6);
    expect(patchCalls(ctx)).toEqual([['/api/kits/acme/assets/hero', { hints: { fit: 'cover' } }]]);
  });

  it('refuses hints that are not valid JSON or not an object, without saving', async () => {
    const { root, ctx } = setup();
    pickRow(root, 'hero');
    const area = $(root, '.kd-hints') as HTMLTextAreaElement;
    const errText = (): string => $(root, '.kd-hints-err').textContent ?? '';
    type(area, '{broken');
    blur(area);
    const syntax = errText();
    expect(syntax).not.toBe('');
    type(area, '[1, 2]');
    blur(area);
    const array = errText();
    type(area, 'null');
    blur(area);
    expect(errText()).not.toBe('');
    expect(array).not.toBe(syntax);
    await flush(6);
    expect(ctx.client.patch).not.toHaveBeenCalled();
  });

  it('clears the hints by saving an empty value for empty text', async () => {
    const { root, ctx } = setup({ assets: [makeAsset({ id: 'hero', hints: { fit: 'cover' } })] });
    pickRow(root, 'hero');
    const area = $(root, '.kd-hints') as HTMLTextAreaElement;
    expect(JSON.parse(area.value)).toEqual({ fit: 'cover' });
    type(area, '   ');
    blur(area);
    await flush(6);
    expect(patchCalls(ctx)).toEqual([['/api/kits/acme/assets/hero', { hints: '' }]]);
  });

  it('does not save hints that were not edited', async () => {
    const { root, ctx } = setup();
    pickRow(root, 'hero');
    blur($(root, '.kd-hints'));
    await flush(6);
    expect(ctx.client.patch).not.toHaveBeenCalled();
  });

  describe('captions', () => {
    const transcriptKit = (hints: AnyObj | undefined): AnyObj => ({ assets: [makeAsset({ id: 't', kind: 'transcript', path: 'assets/t.srt', role: 'transcript', hints }), makeAsset({ id: 'hero' })] });
    const changeIn = (input: HTMLInputElement, value: string): void => {
      input.value = value;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    it('enables the caption fields only for a transcript and fills them from its hints', () => {
      const { root } = setup(transcriptKit({ offset: 1.5, cuts: ['c15', 'c30'] }));
      pickRow(root, 'hero');
      expect(($(root, '.kd-offset') as HTMLInputElement).disabled).toBe(true);
      pickRow(root, 'hero');
      pickRow(root, 't');
      expect(($(root, '.kd-offset') as HTMLInputElement).disabled).toBe(false);
      expect(($(root, '.kd-offset') as HTMLInputElement).value).toBe('1.5');
      expect(($(root, '.kd-cuts') as HTMLInputElement).value).toBe('c15, c30');
    });

    it('saves the offset and the cut list into the hints and keeps other hints', async () => {
      const { root, ctx } = setup(transcriptKit({ keep: 'me' }));
      pickRow(root, 't');
      changeIn($(root, '.kd-offset') as HTMLInputElement, '-2');
      changeIn($(root, '.kd-cuts') as HTMLInputElement, 'c15, c30  c45');
      await flush(8);
      const sent = patchCalls(ctx).map((c) => c[1].hints);
      expect(sent[0]).toEqual({ keep: 'me', offset: -2 });
      expect(sent[1]).toEqual({ keep: 'me', offset: -2, cuts: ['c15', 'c30', 'c45'] });
    });

    it('removes the offset and cuts hints when the fields are cleared and sends an empty value when nothing is left', async () => {
      const { root, ctx } = setup(transcriptKit({ offset: 1, cuts: ['c15'] }));
      pickRow(root, 't');
      changeIn($(root, '.kd-offset') as HTMLInputElement, '');
      await flush(6);
      expect(patchCalls(ctx)[0][1].hints).toEqual({ cuts: ['c15'] });
    });

    it('sends an empty hints value when both fields are cleared from a bare transcript', async () => {
      const { root, ctx } = setup(transcriptKit(undefined));
      pickRow(root, 't');
      changeIn($(root, '.kd-offset') as HTMLInputElement, '');
      await flush(6);
      expect(patchCalls(ctx)[0][1]).toEqual({ hints: '' });
    });

    it('refuses an offset that is not a number and a cut id with bad characters', async () => {
      const { root, ctx } = setup(transcriptKit(undefined));
      pickRow(root, 't');
      changeIn($(root, '.kd-offset') as HTMLInputElement, 'soon');
      const offsetNote = $(root, '.kd-cap-note').textContent;
      expect($(root, '.kd-cap-note').classList.contains('is-error')).toBe(true);
      ($(root, '.kd-offset') as HTMLInputElement).value = '';
      changeIn($(root, '.kd-cuts') as HTMLInputElement, 'c 15!');
      expect($(root, '.kd-cap-note').classList.contains('is-error')).toBe(true);
      expect($(root, '.kd-cap-note').textContent).not.toBe(offsetNote);
      await flush(6);
      expect(ctx.client.patch).not.toHaveBeenCalled();
    });
  });
});

describe('kits panel music', () => {
  const musicKit = (): AnyObj => ({
    music: [
      { id: 'm1', asset: 'song', title: 'Dawn', bpm: 120, beds: { c15: { seconds: 16, bar_seconds: 2, markers: { drop: 8, end: 15.5 } }, c30: { seconds: 15, bar_seconds: 2, markers: {} } } },
      { id: 'm2', asset: 'song', bpm: 90 },
    ],
  });

  it('lists one row per bed with bars and markers and a bare row for a track without beds', () => {
    const { root } = setup(musicKit());
    const trs = $$(root, '.kt-music tbody tr');
    expect(trs).toHaveLength(3);
    expect($(trs[0], '.mu-t').textContent).toBe('Dawn');
    expect($(trs[0], '.mu-bpm').textContent).toBe('120');
    expect($(trs[0], '.mu-cut').textContent).toBe('c15');
    expect($(trs[0], '.mu-sec').textContent).toBe('16.0');
    expect($(trs[0], '.mu-bars').textContent).toBe('8');
    expect($$(trs[0], '.mu-markers .chip').map((c) => c.textContent)).toEqual(['drop 8.0', 'end 15.5']);
    expect($(trs[1], '.mu-bars').textContent).toBe('7.5');
    expect($(trs[1], '.mu-bpm').textContent).toBe('');
    expect($(trs[2], '.mu-t').textContent).toBe('m2');
    expect($(trs[2], '.mu-cut').textContent).not.toBe('');
    expect($(trs[2], '.mu-sec').textContent).toBe('');
  });

  it('offers the cut a bed button only on the first row of each track', () => {
    const { root } = setup(musicKit());
    expect($$(root, '.kt-music tbody tr').map((r) => ($(r, '.mu-act button') as HTMLElement).hidden)).toEqual([false, true, false]);
  });

  it('shows the empty note only when the kit has no tracks', () => {
    const none = setup({ music: [] });
    expect(($(none.root, '.kt-music-box .kt-box-empty') as HTMLElement).hidden).toBe(false);
    const some = setup(musicKit());
    expect(($(some.root, '.kt-music-box .kt-box-empty') as HTMLElement).hidden).toBe(true);
  });

  it('asks for the cut and seconds and posts the request, then waits for the job', async () => {
    const { root, ctx } = setup(musicKit());
    ctx.dialogs.form.mockResolvedValueOnce({ cut: 'c26', seconds: '26', replace: true });
    click($$(root, '.kt-music tbody tr')[0].querySelector('button'));
    await flush(8);
    const spec = ctx.dialogs.form.mock.calls[0][0];
    const byName = Object.fromEntries(spec.fields.map((f: AnyObj) => [f.name, f]));
    expect(byName.cut.pattern.test('c26')).toBe(true);
    expect(byName.cut.pattern.test('c 26')).toBe(false);
    expect(byName.seconds.pattern.test('26.5')).toBe(true);
    expect(byName.seconds.pattern.test('26.')).toBe(false);
    expect(byName.seconds.pattern.test('-3')).toBe(false);
    expect(ctx.client.post).toHaveBeenCalledWith('/api/kits/acme/music/cut', { track: 'm1', cut: 'c26', seconds: 26, replace: true });
  });

  it('posts nothing when the dialog is cancelled', async () => {
    const { root, ctx } = setup(musicKit());
    click($$(root, '.kt-music tbody tr')[0].querySelector('button'));
    await flush(8);
    expect(ctx.client.post).not.toHaveBeenCalled();
  });

  it('toasts the error when the bed cannot be cut', async () => {
    const { root, ctx } = setup(musicKit());
    ctx.dialogs.form.mockResolvedValueOnce({ cut: 'c26', seconds: '26', replace: false });
    ctx.client.post.mockRejectedValueOnce(new Error('track is too short'));
    click($$(root, '.kt-music tbody tr')[0].querySelector('button'));
    await flush(8);
    expect(ctx.toast).toHaveBeenCalledWith('track is too short', 'error');
  });

  it('reports a finished bed job with a toast and refreshes the kit', async () => {
    const { root, ctx, store } = setup(musicKit());
    ctx.dialogs.form.mockResolvedValueOnce({ cut: 'c26', seconds: '26', replace: false });
    ctx.client.post.mockResolvedValueOnce({ id: 'bed-1' });
    click($$(root, '.kt-music tbody tr')[0].querySelector('button'));
    await flush(8);
    store.set({ jobs: { 'bed-1': makeJob({ id: 'bed-1', kind: 'music-cut', state: 'running' }) } }, 'jobs');
    expect(store.refreshKit).not.toHaveBeenCalled();
    ctx.toast.mockClear();
    store.set({ jobs: { 'bed-1': makeJob({ id: 'bed-1', kind: 'music-cut', state: 'done' }) } }, 'jobs');
    expect(ctx.toast.mock.calls[0][0]).toContain('m1 c26');
    expect(ctx.toast.mock.calls[0][1]).toBe('ok');
    expect(store.refreshKit).toHaveBeenCalledTimes(1);
    store.events.emit('jobs', store.state);
    expect(ctx.toast).toHaveBeenCalledTimes(1);
  });

  it('reports a failed bed job with its error', async () => {
    const { root, ctx, store } = setup(musicKit());
    ctx.dialogs.form.mockResolvedValueOnce({ cut: 'c26', seconds: '26', replace: false });
    ctx.client.post.mockResolvedValueOnce({ id: 'bed-2' });
    click($$(root, '.kt-music tbody tr')[0].querySelector('button'));
    await flush(8);
    ctx.toast.mockClear();
    store.set({ jobs: { 'bed-2': makeJob({ id: 'bed-2', kind: 'music-cut', state: 'error', error: 'encoder failed' }) } }, 'jobs');
    expect(ctx.toast).toHaveBeenCalledWith('encoder failed', 'error');
    expect(store.refreshKit).not.toHaveBeenCalled();
  });
});

describe('kits panel targets and look', () => {
  const addForm = (root: ParentNode) => ({
    el: $(root, '.kt-tg-add') as HTMLFormElement,
    id: $(root, '.kt-tg-add input[name=id]') as HTMLInputElement,
    cut: $(root, '.kt-tg-add input[name=cut]') as HTMLInputElement,
    aspect: $(root, '.kt-tg-add select[name=aspect]') as HTMLSelectElement,
    track: $(root, '.kt-tg-add select[name=track]') as HTMLSelectElement,
    err: $(root, '.kt-tg-err'),
  });
  const submit = (f: HTMLFormElement): void => {
    f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  };
  const withTargets = (): AnyObj => ({ targets: [{ id: 't1', cut: 'c15', aspect: '16:9', width: 1920, height: 1080, fps: 30 }, { id: 't2', cut: 'c30', aspect: '9:16', track: 'm1' }], music: [{ id: 'm1', asset: 'song', title: 'Dawn', bpm: 90 }] });

  it('lists the targets with size and track, saying none for a missing track', () => {
    const { root } = setup(withTargets());
    const trs = $$(root, '.kt-targets tbody tr');
    expect(trs).toHaveLength(2);
    expect($(trs[0], '.tg-size').textContent).toContain('1920x1080');
    expect($(trs[0], '.tg-size').textContent).toContain('30 fps');
    expect($(trs[0], '.tg-track').textContent).not.toBe('m1');
    expect($(trs[1], '.tg-track').textContent).toBe('m1');
    expect($(trs[1], '.tg-size').textContent).toBe('');
  });

  it('removes a target by saving the remaining ones', () => {
    const { root, store } = setup(withTargets());
    click($$(root, '.kt-targets tbody tr')[0].querySelector('button'));
    const [section, next] = lastPatch(store);
    expect(section).toBe('targets');
    expect(next.map((t: AnyObj) => t.id)).toEqual(['t2']);
  });

  it('adds a target with the aspect and track chosen', () => {
    const { root, store } = setup(withTargets());
    const f = addForm(root);
    f.id.value = 't3';
    f.cut.value = ' c45 ';
    pick(f.aspect, '1:1');
    pick(f.track, 'm1');
    submit(f.el);
    const [section, next] = lastPatch(store);
    expect(section).toBe('targets');
    expect(next[2]).toEqual({ id: 't3', cut: 'c45', aspect: '1:1', track: 'm1' });
    expect(f.id.value).toBe('');
    expect(f.cut.value).toBe('');
  });

  it('adds a target without a track when none is chosen', () => {
    const { root, store } = setup(withTargets());
    const f = addForm(root);
    f.id.value = 't3';
    f.cut.value = 'c45';
    submit(f.el);
    expect('track' in lastPatch(store)[1][2]).toBe(false);
    expect(lastPatch(store)[1][2].aspect).toBe('16:9');
  });

  it('refuses a bad target id, a bad cut id and a taken id', () => {
    const { root, store } = setup(withTargets());
    const f = addForm(root);
    f.id.value = 'bad id';
    f.cut.value = 'c45';
    submit(f.el);
    const a = f.err.textContent;
    f.id.value = 'ok';
    f.cut.value = '';
    submit(f.el);
    const b = f.err.textContent;
    f.id.value = 't1';
    f.cut.value = 'c45';
    submit(f.el);
    const c = f.err.textContent;
    expect([a, b, c].every((t) => t !== '')).toBe(true);
    expect(new Set([a, b, c]).size).toBe(3);
    expect(c).toContain('t1');
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('offers every kit track plus no track in the add form', () => {
    const { root } = setup(withTargets());
    expect($$(root, '.kt-tg-add select[name=track] option').map((o) => o.getAttribute('value'))).toEqual(['', 'm1']);
  });

  it('shows the empty note only when there are no targets', () => {
    const none = setup({ targets: [] });
    expect(($(none.root, '.kt-target-box .kt-box-empty') as HTMLElement).hidden).toBe(false);
    const some = setup(withTargets());
    expect(($(some.root, '.kt-target-box .kt-box-empty') as HTMLElement).hidden).toBe(true);
  });

  it('shows and saves the motion profile and keeps other motion settings', () => {
    const { root, store } = setup({ style: { palette: {}, type: { display: 'Inter' }, motion: { profile: 'calm', max_speed: 2 } } });
    const sel = $(root, '#kt-profile') as HTMLSelectElement;
    expect(sel.value).toBe('calm');
    const calmHint = $(root, '.kl-profile').textContent;
    pick(sel, 'lively');
    expect(lastPatch(store)).toEqual(['style', { motion: { profile: 'lively', max_speed: 2 } }]);
    expect($(root, '.kl-profile').textContent).not.toBe(calmHint);
    pick(sel, '');
    expect(lastPatch(store)[1].motion).toEqual({ max_speed: 2 });
  });

  it('shows and saves the safe zone preset and removes it when unset', () => {
    const { root, store } = setup({ style: { palette: {}, type: { display: 'Inter' }, safe_area: { x: 0.1, preset: 'stories' } } });
    const sel = $(root, '#kt-zone') as HTMLSelectElement;
    expect(sel.value).toBe('stories');
    pick(sel, 'feed');
    expect(lastPatch(store)).toEqual(['style', { safe_area: { x: 0.1, preset: 'feed' } }]);
    pick(sel, '');
    expect(lastPatch(store)[1].safe_area).toEqual({ x: 0.1 });
  });
});

describe('kits panel evidence', () => {
  const claim = (over: AnyObj = {}): AnyObj => ({ id: 'c1', text: 'It is fast', source: { kind: 'doc', ref: 'r' }, status: 'verified', ...over });
  const kitWith = (claims: AnyObj[]): AnyObj => ({ info: { product: { name: 'A' }, claims, features: [] } });
  const fields = (root: ParentNode) => ({
    evidence: $(root, '#kev-evidence') as HTMLSelectElement,
    title: $(root, '#kev-title') as HTMLInputElement,
    unit: $(root, '#kev-unit') as HTMLInputElement,
    points: $(root, '#kev-points') as HTMLTextAreaElement,
    msg: $(root, '.kev-msg'),
  });
  const change = (n: HTMLElement, value: string): void => {
    (n as HTMLInputElement).value = value;
    n.dispatchEvent(new Event('change', { bubbles: true }));
  };

  it('lists the claims with their evidence state and selects the first', () => {
    const { root } = setup(kitWith([claim(), claim({ id: 'c2', evidence: 'measured', data: { points: [{ label: 'a', value: 1 }] } })]));
    const chips = $$(root, '.kt-ev-list .ev-chip').map((c) => c.textContent);
    expect(chips[0]).not.toBe(chips[1]);
    expect(chips[1]).toContain('measured');
    expect(chips[1]).toContain('chart');
    expect($(root, '.kev-id').textContent).toBe('c1');
    expect($(root, '.kev-text').textContent).toBe('It is fast');
  });

  it('shows the empty note and disables the fields when there are no claims', () => {
    const { root } = setup(kitWith([]));
    expect(($(root, '.kt-ev-box .kt-box-empty') as HTMLElement).hidden).toBe(false);
    expect(fields(root).points.disabled).toBe(true);
    expect(fields(root).evidence.disabled).toBe(true);
  });

  it('switches the editor to the claim that is clicked', () => {
    const { root } = setup(kitWith([claim(), claim({ id: 'c2', text: 'Second' })]));
    click($$(root, '.kt-ev-list .ev-item')[1]);
    expect($(root, '.kev-id').textContent).toBe('c2');
    expect($(root, '.kev-text').textContent).toBe('Second');
  });

  it('shows the points of a claim as label, value and shown text lines', () => {
    const { root } = setup(kitWith([claim({ evidence: 'measured', data: { title: 'Speed', unit: 'ms', points: [{ label: 'Before', value: 120 }, { label: 'After', value: 40, shown: '40 ms' }] } })]));
    expect(fields(root).points.value).toBe('Before | 120\nAfter | 40 | 40 ms');
    expect(fields(root).title.value).toBe('Speed');
    expect(fields(root).unit.value).toBe('ms');
    expect(fields(root).evidence.value).toBe('measured');
  });

  it('saves the chart typed into the editor into the claim', () => {
    const { root, store } = setup(kitWith([claim(), claim({ id: 'c2', text: 'Second' })]));
    const f = fields(root);
    f.title.value = ' Speed ';
    f.unit.value = 'ms';
    f.evidence.value = 'measured';
    change(f.points, 'Before | 120\n\n After | 40 | 40 ms \n');
    const [section, payload] = lastPatch(store);
    expect(section).toBe('info');
    expect(payload.claims).toHaveLength(2);
    expect(payload.claims[1]).toEqual(claim({ id: 'c2', text: 'Second' }));
    expect(payload.claims[0].evidence).toBe('measured');
    expect(payload.claims[0].data).toEqual({ title: 'Speed', unit: 'ms', points: [{ label: 'Before', value: 120 }, { label: 'After', value: 40, shown: '40 ms' }] });
  });

  it('saves only the evidence kind when there are no points', () => {
    const { root, store } = setup(kitWith([claim()]));
    change(fields(root).evidence, 'target');
    expect(lastPatch(store)[1].claims[0].evidence).toBe('target');
    expect('data' in lastPatch(store)[1].claims[0]).toBe(false);
  });

  it('removes the chart and the evidence when both are cleared', () => {
    const { root, store } = setup(kitWith([claim({ evidence: 'sample', data: { points: [{ label: 'a', value: 1 }] } })]));
    const f = fields(root);
    f.evidence.value = '';
    change(f.points, '');
    const saved = lastPatch(store)[1].claims[0];
    expect('data' in saved).toBe(false);
    expect('evidence' in saved).toBe(false);
  });

  it('does not save when the evidence kind is set again to the same value', () => {
    const { root, store } = setup(kitWith([claim({ evidence: 'measured' })]));
    change(fields(root).evidence, 'measured');
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('does not save an unchanged chart stored with its keys in another order', () => {
    const stored = { data: { points: [{ value: 40, shown: '40 ms', label: 'After' }], unit: 'ms', title: 'Speed' }, evidence: 'measured', id: 'c1', status: 'verified', source: { ref: 'r', kind: 'doc' }, text: 'It is fast' };
    const { root, store } = setup(kitWith([stored]));
    change(fields(root).title, 'Speed');
    expect(store.patchSection).not.toHaveBeenCalled();
    change(fields(root).title, 'Pace');
    expect(lastPatch(store)[1].claims[0].data.title).toBe('Pace');
  });

  it('refuses a line without a number and quotes it in the message', () => {
    const { root, store } = setup(kitWith([claim()]));
    change(fields(root).points, 'Before | many');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(fields(root).msg.textContent).toContain('Before | many');
  });

  it('refuses a line with no value, an empty label and a value that is not finite', () => {
    for (const bad of ['Before', 'Before |', '| 4', 'x | Infinity', 'x | NaN']) {
      const { root, store } = setup(kitWith([claim()]));
      change(fields(root).points, bad);
      expect(store.patchSection).not.toHaveBeenCalled();
      expect(fields(root).msg.textContent).not.toBe('');
    }
  });

  it('accepts a negative, a decimal and an exponent value', () => {
    const { root, store } = setup(kitWith([claim()]));
    const f = fields(root);
    f.evidence.value = 'sample';
    change(f.points, 'a | -3\nb | 0.5\nc | 1e3');
    expect(lastPatch(store)[1].claims[0].data.points.map((p: AnyObj) => p.value)).toEqual([-3, 0.5, 1000]);
  });

  it('allows twelve points and refuses thirteen', () => {
    const lines = (n: number): string => Array.from({ length: n }, (_, i) => `p${i} | ${i}`).join('\n');
    const ok = setup(kitWith([claim()]));
    ok.root.querySelector<HTMLSelectElement>('#kev-evidence')!.value = 'sample';
    change(fields(ok.root).points, lines(12));
    expect(ok.store.patchSection).toHaveBeenCalledTimes(1);
    const bad = setup(kitWith([claim()]));
    bad.root.querySelector<HTMLSelectElement>('#kev-evidence')!.value = 'sample';
    change(fields(bad.root).points, lines(13));
    expect(bad.store.patchSection).not.toHaveBeenCalled();
    expect(fields(bad.root).msg.textContent).not.toBe('');
  });

  it('requires an evidence kind when there are points', () => {
    const { root, store } = setup(kitWith([claim()]));
    change(fields(root).points, 'a | 1');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(fields(root).msg.textContent).not.toBe('');
  });

  it('requires a point when a chart title or unit is given', () => {
    const { root, store } = setup(kitWith([claim()]));
    change(fields(root).title, 'Speed');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(fields(root).msg.textContent).not.toBe('');
  });

  it('keeps the typed text after a refused edit instead of reverting it', () => {
    const { root, store } = setup(kitWith([claim()]));
    change(fields(root).points, 'broken line');
    store.set({ kit: makeKit({ assets: assets(), ...kitWith([claim()]) }) }, 'kit');
    expect(fields(root).points.value).toBe('broken line');
  });
});

describe('kits panel tabs', () => {
  const tabs = (root: ParentNode): HTMLElement[] => $$(root, '.kt-tab');

  it('starts on the assets tab with counts on every tab', () => {
    const { root } = setup({ targets: [{ id: 't', cut: 'c', aspect: '16:9' }], music: [{ id: 'm', asset: 'song', bpm: 1 }, { id: 'n', asset: 'song', bpm: 1 }] });
    expect($(root, '.kt-body').getAttribute('data-tab')).toBe('assets');
    expect(tabs(root).map((t) => $(t, '.kt-tab-n').textContent)).toEqual(['4', '2', '1', '0']);
    expect(tabs(root).map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false']);
  });

  it('switches tabs by click and hides the other panes from assistive tools', () => {
    const { root } = setup();
    click(tabs(root)[2]);
    expect($(root, '.kt-body').getAttribute('data-tab')).toBe('targets');
    expect($$(root, '.kt-pane').map((p) => p.getAttribute('aria-hidden'))).toEqual(['true', 'true', 'false', 'true']);
    expect($(root, '.kt-tab-note').textContent).not.toBe('');
  });

  it('moves between tabs with the arrow keys and wraps around both ends', () => {
    const { root } = setup();
    key(tabs(root)[0], 'ArrowLeft');
    expect($(root, '.kt-body').getAttribute('data-tab')).toBe('evidence');
    key(tabs(root)[3], 'ArrowRight');
    expect($(root, '.kt-body').getAttribute('data-tab')).toBe('assets');
    key(tabs(root)[0], 'ArrowRight');
    expect($(root, '.kt-body').getAttribute('data-tab')).toBe('music');
  });

  it('ignores other keys on a tab', () => {
    const { root } = setup();
    const e = key(tabs(root)[0], 'x');
    expect(e.defaultPrevented).toBe(false);
    expect($(root, '.kt-body').getAttribute('data-tab')).toBe('assets');
  });
});

describe('kits panel adding files', () => {
  const file = (name: string): File => new File(['data'], name, { type: 'image/png' });
  const drop = (...names: string[]): void => {
    document.dispatchEvent(new CustomEvent('formpromo:drop-files', { detail: names.map((n) => ({ file: file(n), relpath: n })) }));
  };
  const licence = (root: ParentNode): HTMLInputElement => $(root, '.kt-dz input[name=licence]') as HTMLInputElement;
  const role = (root: ParentNode): HTMLInputElement => $(root, '.kt-dz input[name=role]') as HTMLInputElement;
  const credit = (root: ParentNode): HTMLInputElement => $(root, '.kt-dz input[name=credit]') as HTMLInputElement;
  const incoming = (root: ParentNode): HTMLElement[] => $$(root, '.kt-incoming .kt-inc');
  const hint = (root: ParentNode): HTMLElement => $(root, '.kt-dz-hint');

  const controllable = (ctx: AnyObj) => {
    const pending: Array<{ path: string; form: FormData; progress: (d: number, t: number) => void; resolve: (v: unknown) => void; reject: (e: unknown) => void }> = [];
    ctx.client.upload.mockImplementation((path: string, form: FormData, progress: (d: number, t: number) => void) => {
      let resolve: (v: unknown) => void = () => undefined;
      let reject: (e: unknown) => void = () => undefined;
      const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
      pending.push({ path, form, progress, resolve, reject });
      return { promise, abort: vi.fn() };
    });
    return pending;
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('refuses files without a licence and names the missing licence in the hint', () => {
    const { root, ctx } = setup();
    const before = hint(root).textContent;
    drop('a.png');
    expect(ctx.client.upload).not.toHaveBeenCalled();
    expect(licence(root).classList.contains('is-invalid')).toBe(true);
    expect(hint(root).classList.contains('is-error')).toBe(true);
    expect(hint(root).textContent).not.toBe(before);
    expect(incoming(root)).toHaveLength(0);
  });

  it('refuses a role with capitals or spaces', () => {
    const { root, ctx } = setup();
    type(licence(root), 'CC0');
    type(role(root), 'Back Drop');
    drop('a.png');
    expect(ctx.client.upload).not.toHaveBeenCalled();
    expect(role(root).classList.contains('is-invalid')).toBe(true);
  });

  it('clears the hint error once the licence is edited', () => {
    const { root } = setup();
    drop('a.png');
    type(licence(root), 'C');
    expect(hint(root).classList.contains('is-error')).toBe(false);
    expect(licence(root).classList.contains('is-invalid')).toBe(false);
  });

  it('uploads a dropped file to the kit with its licence, role and credit and remembers the licence and role', async () => {
    const { root, ctx } = setup();
    const pending = controllable(ctx);
    type(licence(root), "Owner's image");
    type(role(root), 'backdrop');
    type(credit(root), 'Ann');
    drop('a.png');
    await flush(4);
    expect(pending).toHaveLength(1);
    expect(pending[0].path).toBe('/api/kits/acme/assets');
    expect(pending[0].form.get('licence')).toBe("Owner's image");
    expect(pending[0].form.get('role')).toBe('backdrop');
    expect(pending[0].form.get('credit')).toBe('Ann');
    expect((pending[0].form.get('files') as File).name).toBe('a.png');
    expect(ctx.prefs.set).toHaveBeenCalledWith({ licence: "Owner's image", role: 'backdrop' });
  });

  it('leaves the role and credit out of the form when empty', async () => {
    const { root, ctx } = setup();
    const pending = controllable(ctx);
    type(licence(root), 'CC0');
    drop('a.png');
    await flush(4);
    expect(pending[0].form.has('role')).toBe(false);
    expect(pending[0].form.has('credit')).toBe(false);
  });

  it('uploads one file at a time and starts the next after the first finishes', async () => {
    const { root, ctx } = setup();
    const pending = controllable(ctx);
    type(licence(root), 'CC0');
    drop('a.png', 'b.png');
    await flush(4);
    expect(pending).toHaveLength(1);
    pending[0].resolve({ added: [{ id: 'a' }] });
    await flush(10);
    expect(pending).toHaveLength(2);
    expect((pending[1].form.get('files') as File).name).toBe('b.png');
  });

  it('shows the upload progress, then hashing, and drops the row after success while refreshing the kit', async () => {
    const { root, ctx, store } = setup();
    const pending = controllable(ctx);
    type(licence(root), 'CC0');
    drop('a.png');
    await flush(4);
    pending[0].progress(50, 100);
    vi.advanceTimersByTime(20);
    expect($(incoming(root)[0], '.ki-state').textContent).toContain('50%');
    expect(incoming(root)[0].getAttribute('data-state')).toBe('uploading');
    pending[0].progress(100, 100);
    vi.advanceTimersByTime(20);
    expect(incoming(root)[0].getAttribute('data-state')).toBe('hashing');
    expect(($(incoming(root)[0], 'button') as HTMLElement).hidden).toBe(true);
    pending[0].resolve({ added: [{ id: 'a' }] });
    await flush(10);
    vi.advanceTimersByTime(20);
    expect(incoming(root)).toHaveLength(0);
    expect(store.refreshKit).toHaveBeenCalled();
  });

  it('reports a duplicate with the id it matches, keeps the row and lets the person dismiss it', async () => {
    const { root, ctx, store } = setup();
    const pending = controllable(ctx);
    type(licence(root), 'CC0');
    drop('a.png');
    await flush(4);
    pending[0].resolve({ added: [{ id: 'hero', duplicate: true }] });
    await flush(10);
    vi.advanceTimersByTime(20);
    expect(incoming(root)[0].getAttribute('data-state')).toBe('duplicate');
    expect($(incoming(root)[0], '.ki-state').textContent).toContain('hero');
    expect(store.refreshKit).not.toHaveBeenCalled();
    click($(incoming(root)[0], 'button'));
    expect(incoming(root)).toHaveLength(0);
  });

  it('shows an upload failure with the short endpoint name and keeps the row', async () => {
    const { root, ctx } = setup();
    const pending = controllable(ctx);
    type(licence(root), 'CC0');
    drop('a.png');
    await flush(4);
    pending[0].reject(new Error('/api/kits/acme/assets: licence refused'));
    await flush(10);
    vi.advanceTimersByTime(20);
    expect(incoming(root)[0].getAttribute('data-state')).toBe('error');
    expect($(incoming(root)[0], '.ki-state').textContent).toBe('assets: licence refused');
  });

  it('keeps the queue moving after a failure', async () => {
    const { root, ctx } = setup();
    const pending = controllable(ctx);
    type(licence(root), 'CC0');
    drop('a.png', 'b.png');
    await flush(4);
    pending[0].reject(new Error('bad'));
    await flush(10);
    expect(pending).toHaveLength(2);
  });

  it('refuses a file from a folder and sends nothing for it', async () => {
    const { root, ctx } = setup();
    const pending = controllable(ctx);
    type(licence(root), 'CC0');
    drop('folder/inner.png');
    await flush(4);
    expect(pending).toHaveLength(0);
    expect(incoming(root)[0].getAttribute('data-state')).toBe('error');
  });

  it('ignores a drop when no kit is open', () => {
    const { root, ctx } = setup(null);
    drop('a.png');
    expect(ctx.client.upload).not.toHaveBeenCalled();
    expect(incoming(root)).toHaveLength(0);
  });

  it('stops listening for drops after dispose', async () => {
    const { root, ctx, handle } = setup();
    controllable(ctx);
    type(licence(root), 'CC0');
    handle.dispose();
    drop('a.png');
    await flush(4);
    expect(ctx.client.upload).not.toHaveBeenCalled();
  });

  it('keeps the licence and role in the fields from the saved preferences', () => {
    const ctx = makeCtx({ kitId: 'acme', kit: makeKit({ assets: [] }), kits: [] });
    ctx.prefs.value.licence = 'CC0';
    ctx.prefs.value.role = 'poster';
    const { root } = mountPanel(kits, ctx);
    mounted.push({ dispose: () => undefined });
    expect(licence(root).value).toBe('CC0');
    expect(role(root).value).toBe('poster');
  });

  it('saves the licence to the preferences when the field changes', () => {
    const { root, ctx } = setup();
    licence(root).value = '  CC BY 4.0 ';
    licence(root).dispatchEvent(new Event('change'));
    expect(ctx.prefs.set).toHaveBeenCalledWith({ licence: 'CC BY 4.0' });
  });

  it('adds files from disk with the licence, and refuses without one', async () => {
    const { root, store } = setup();
    h.pickFiles = vi.fn(async () => ['/a/x.png', '/a/y.png']);
    click($(root, '[data-act=disk]'));
    await flush(6);
    expect(store.addPaths).not.toHaveBeenCalled();
    expect(licence(root).classList.contains('is-invalid')).toBe(true);
    type(licence(root), 'CC0');
    type(credit(root), 'Ann');
    click($(root, '[data-act=disk]'));
    await flush(8);
    expect(store.addPaths).toHaveBeenCalledWith(['/a/x.png', '/a/y.png'], { licence: 'CC0', role: undefined, credit: 'Ann' });
    expect(incoming(root)).toHaveLength(0);
  });

  it('adds nothing when the disk dialog is cancelled', async () => {
    const { root, store } = setup();
    h.pickFiles = vi.fn(async () => null);
    type(licence(root), 'CC0');
    click($(root, '[data-act=disk]'));
    await flush(8);
    expect(store.addPaths).not.toHaveBeenCalled();
    expect(incoming(root)).toHaveLength(0);
  });

  it('keeps a failed disk import visible with its message', async () => {
    const { root, store } = setup();
    h.pickFiles = vi.fn(async () => ['/a/x.png']);
    store.addPaths.mockRejectedValueOnce(new Error('unreadable file'));
    type(licence(root), 'CC0');
    click($(root, '[data-act=disk]'));
    await flush(8);
    vi.advanceTimersByTime(20);
    expect(incoming(root)).toHaveLength(1);
    expect($(incoming(root)[0], '.ki-state').textContent).toBe('unreadable file');
  });
});
