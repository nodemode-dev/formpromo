import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import preview from '@src/panels/preview';
import { click, key, makeCtx, makeKit, makeTemplate, mountPanel, pick, type AnyObj } from '../_support/PF03';

const h = vi.hoisted(() => ({ players: [] as AnyObj[] }));

vi.mock('@src/ui/player', async () => {
  const support = await import('../_support/PF03');
  return {
    createPlayer: () => {
      const p = support.makeFakePlayer();
      h.players.push(p);
      return p;
    },
  };
});

const ready = (over: AnyObj = {}): AnyObj => ({
  key: 'k1',
  base: '/b',
  entry: 'index.html',
  frames: 90,
  fps: 30,
  width: 1920,
  height: 1080,
  markers: {},
  bed_url: null,
  shots: [
    { id: 's1', scene: 'intro', type: 'title', start: 0, frames: 30 },
    { id: 's2', scene: 'body', type: 'feature', start: 30, frames: 60 },
  ],
  claims_under_check: [],
  notes: [],
  ...over,
});

function setup(initial: AnyObj = {}) {
  const base = {
    kitId: 'acme',
    kit: makeKit(),
    templateId: 'launch',
    template: makeTemplate(),
    selection: { cut: 'c15', aspect: '16:9', track: null },
    ...initial,
  };
  const ctx = makeCtx(base);
  const m = mountPanel(preview, ctx);
  const player = h.players[h.players.length - 1];
  return { ctx, store: ctx.store, player, ...m };
}

const $ = (root: ParentNode, sel: string): HTMLElement => root.querySelector(sel) as HTMLElement;
const $$ = (root: ParentNode, sel: string): HTMLElement[] => Array.from(root.querySelectorAll(sel)) as HTMLElement[];

beforeEach(() => {
  h.players.length = 0;
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('preview panel chooser', () => {
  it('shows the chooser with the kit button when no kit is picked', () => {
    const { root } = setup({ kitId: null, kit: null });
    expect($(root, '.pv-chooser').hidden).toBe(false);
    expect($(root, '.pv-ch-kit').hidden).toBe(false);
  });

  it('shows the chooser without the kit button when only the template is missing', () => {
    const { root } = setup({ templateId: null, template: null });
    expect($(root, '.pv-chooser').hidden).toBe(false);
    expect($(root, '.pv-ch-kit').hidden).toBe(true);
  });

  it('hides the chooser when a kit and a template are both loaded', () => {
    const { root } = setup();
    expect($(root, '.pv-chooser').hidden).toBe(true);
  });

  it('sends the person to the kits and templates pages from the chooser', () => {
    const { root, ctx } = setup({ kitId: null, kit: null });
    click($(root, '.pv-ch-kit'));
    click($(root, '.pv-ch-tpl'));
    expect(ctx.go.mock.calls).toEqual([['kits'], ['templates']]);
  });

  it('names a different chooser title for a missing kit than for a missing template', () => {
    const noKit = setup({ kitId: null, kit: null });
    const noKitTitle = $(noKit.root, '.pv-chooser-title').textContent;
    const noTpl = setup({ templateId: null, template: null });
    const noTplTitle = $(noTpl.root, '.pv-chooser-title').textContent;
    expect(noKitTitle).toBeTruthy();
    expect(noTplTitle).toBeTruthy();
    expect(noKitTitle).not.toBe(noTplTitle);
  });
});

describe('preview panel header controls', () => {
  it('lists one cut button per template cut with its length in seconds', () => {
    const { root } = setup();
    const cuts = $$(root, '.pv-cut');
    expect(cuts.map((c) => c.querySelector('b')!.textContent)).toEqual(['c15', 'c30']);
    expect(cuts.map((c) => c.querySelector('span')!.textContent)).toEqual(['15s', '30s']);
  });

  it('marks the selected cut active', () => {
    const { root } = setup({ selection: { cut: 'c30', aspect: '16:9', track: null } });
    const cuts = $$(root, '.pv-cut');
    expect(cuts.map((c) => c.classList.contains('is-active'))).toEqual([false, true]);
  });

  it('selects a cut when its button is clicked', () => {
    const { root, store } = setup();
    click($$(root, '.pv-cut')[1]);
    expect(store.setSelection).toHaveBeenCalledWith({ cut: 'c30' });
  });

  it('re-renders the cut buttons when the template changes', () => {
    const { root, store } = setup();
    store.set({ template: makeTemplate({ cuts: [{ id: 'only', seconds: 8, sequence: [] }] }) }, 'template');
    expect($$(root, '.pv-cut').map((c) => c.querySelector('b')!.textContent)).toEqual(['only']);
  });

  it('enables only the aspects the template offers', () => {
    const { root } = setup();
    const state = Object.fromEntries($$(root, '.pv-aspects button').map((b) => [b.dataset.v, (b as HTMLButtonElement).disabled]));
    expect(state['16:9']).toBe(false);
    expect(state['9:16']).toBe(false);
    expect(state['1:1']).toBe(true);
    expect(state['4:5']).toBe(true);
  });

  it('disables every aspect when no template is loaded', () => {
    const { root } = setup({ templateId: null, template: null });
    expect($$(root, '.pv-aspects button').every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  });

  it('marks the selected aspect active and sizes the player to it', () => {
    const { root, player } = setup({ selection: { cut: 'c15', aspect: '9:16', track: null } });
    const active = $$(root, '.pv-aspects button').filter((b) => b.classList.contains('is-active'));
    expect(active.map((b) => b.dataset.v)).toEqual(['9:16']);
    expect(player.setAspect).toHaveBeenLastCalledWith(9, 16);
  });

  it('selects an aspect and resizes the player when an aspect button is clicked', () => {
    const { root, store, player } = setup();
    click($(root, '.pv-aspects button[data-v="9:16"]'));
    expect(store.setSelection).toHaveBeenCalledWith({ aspect: '9:16' });
    expect(player.setAspect).toHaveBeenLastCalledWith(9, 16);
  });

  it('offers only a silent choice when the kit has no music', () => {
    const { root } = setup();
    const opts = $$(root, '.pv-track option');
    expect(opts).toHaveLength(1);
    expect(opts[0].getAttribute('value')).toBe('');
  });

  it('lists the kit tracks after the silent choice and falls back to the id for an untitled track', () => {
    const kit = makeKit({ music: [{ id: 'm1', asset: 'a', title: 'Dawn', bpm: 90 }, { id: 'm2', asset: 'b', bpm: 100 }] });
    const { root } = setup({ kit });
    const opts = $$(root, '.pv-track option');
    expect(opts.map((o) => o.getAttribute('value'))).toEqual(['', 'm1', 'm2']);
    expect(opts.map((o) => o.textContent)).toEqual([opts[0].textContent, 'Dawn', 'm2']);
  });

  it('selects the track chosen in the dropdown', () => {
    const kit = makeKit({ music: [{ id: 'm1', asset: 'a', title: 'Dawn', bpm: 90 }] });
    const { root, store } = setup({ kit });
    pick($(root, '.pv-track') as HTMLSelectElement, 'm1');
    expect(store.setSelection).toHaveBeenCalledWith({ track: 'm1' });
  });

  it('disables the build button without a kit or template and while building', () => {
    const none = setup({ kitId: null, kit: null });
    expect(($(none.root, '.pv-build') as HTMLButtonElement).disabled).toBe(true);
    const ok = setup();
    expect(($(ok.root, '.pv-build') as HTMLButtonElement).disabled).toBe(false);
    ok.store.set({ preview: { state: 'building', key: null, result: null, error: null } }, 'preview');
    expect(($(ok.root, '.pv-build') as HTMLButtonElement).disabled).toBe(true);
    expect(ok.player.setBusy).toHaveBeenLastCalledWith(true);
  });

  it('starts a build when the build button is pressed', () => {
    const { root, store } = setup();
    click($(root, '.pv-build'));
    expect(store.buildPreview).toHaveBeenCalledTimes(1);
  });

  it('shows an error state class only when the build failed', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'error', key: null, result: null, error: 'boom' } }, 'preview');
    expect($(root, '.pv-state').classList.contains('is-error')).toBe(true);
    store.set({ preview: { state: 'ready', key: 'k', result: ready(), error: null } }, 'preview');
    expect($(root, '.pv-state').classList.contains('is-error')).toBe(false);
  });
});

describe('preview panel build report', () => {
  it('shows Not built facts and empty counts before any build', () => {
    const { root } = setup();
    expect($(root, '.pv-f-size').textContent).toBe('');
    expect($(root, '.pv-f-checks').textContent).toBe('');
    expect($$(root, '.pv-tab-n').every((n) => n.textContent === '')).toBe(true);
  });

  it('reports the length in seconds with frames and frame rate', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready({ frames: 450, fps: 25 }), error: null } }, 'preview');
    const text = $(root, '.pv-f-len').textContent!;
    expect(text).toContain('18.0 s');
    expect(text).toContain('450 frames');
    expect(text).toContain('25 fps');
  });

  it('falls back to 30 fps when the result reports zero', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready({ frames: 90, fps: 0 }), error: null } }, 'preview');
    const text = $(root, '.pv-f-len').textContent!;
    expect(text).toContain('3.0 s');
    expect(text).toContain('30 fps');
  });

  it('reports the pixel size of the build', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready({ width: 1080, height: 1920 }), error: null } }, 'preview');
    expect($(root, '.pv-f-size').textContent).toBe('1080 x 1920');
  });

  it('reports the named track, or a silent bed when none was used', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready({ track: 'dawn' }), error: null } }, 'preview');
    expect($(root, '.pv-f-track').textContent).toBe('dawn');
    store.set({ preview: { state: 'ready', key: 'k2', result: ready({ track: null }), error: null } }, 'preview');
    expect($(root, '.pv-f-track').textContent).not.toBe('dawn');
    expect($(root, '.pv-f-track').textContent).not.toBe('');
  });

  it('flags claims under check with a count and the warn class', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready({ claims_under_check: ['c1', 'c2'] }), error: null } }, 'preview');
    const checks = $(root, '.pv-f-checks');
    expect(checks.textContent).toContain('2');
    expect(checks.classList.contains('is-warn')).toBe(true);
    store.set({ preview: { state: 'ready', key: 'k2', result: ready({ claims_under_check: [] }), error: null } }, 'preview');
    expect(checks.classList.contains('is-warn')).toBe(false);
    expect(checks.textContent).not.toContain('2');
    expect(checks.textContent).not.toBe('');
  });

  it('uses the singular wording for one claim under check', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready({ claims_under_check: ['c1'] }), error: null } }, 'preview');
    const one = $(root, '.pv-f-checks').textContent;
    store.set({ preview: { state: 'ready', key: 'k2', result: ready({ claims_under_check: ['c1', 'c2'] }), error: null } }, 'preview');
    const two = $(root, '.pv-f-checks').textContent;
    expect(one).not.toContain('claims');
    expect(two).toContain('claims');
  });

  it('shows the error text and shows it with the failed build state', () => {
    const { root, store, player } = setup();
    store.set({ preview: { state: 'error', key: null, result: null, error: 'renderer exploded' } }, 'preview');
    expect($(root, '.pv-error').hidden).toBe(false);
    expect($(root, '.pv-error').textContent).toBe('renderer exploded');
    expect(player.setError).toHaveBeenLastCalledWith('renderer exploded');
  });

  it('hides the error again once the build is ready', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'error', key: null, result: null, error: 'bad' } }, 'preview');
    store.set({ preview: { state: 'ready', key: 'k', result: ready(), error: null } }, 'preview');
    expect($(root, '.pv-error').hidden).toBe(true);
  });

  it('lists a row per shot with id, type, start time and frame count', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready(), error: null } }, 'preview');
    const rows = $$(root, '.pv-shots .pv-shot-row');
    expect(rows).toHaveLength(2);
    expect(Array.from(rows[1].children).map((c) => c.textContent)).toEqual(['s2', 'feature', '1.0s', '60']);
  });

  it('seeks the player to the shot start when a shot row is clicked', () => {
    const { root, store, player } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready(), error: null } }, 'preview');
    click($$(root, '.pv-shots .pv-shot-row')[1]);
    expect(player.seek).toHaveBeenCalledWith(30);
  });

  it('sizes the scene strip by frames and records the frame span of each shot', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready(), error: null } }, 'preview');
    const shots = $$(root, '.pv-strip .pv-shot');
    expect(shots.map((s) => s.style.getPropertyValue('flex-grow'))).toEqual(['30', '60']);
    expect(shots.map((s) => [s.dataset.start, s.dataset.end])).toEqual([['0', '30'], ['30', '90']]);
  });

  it('gives shots of the same scene type the same colour index within range', () => {
    const { root, store } = setup();
    const r = ready({
      shots: [
        { id: 'a', scene: 'x', type: 'title', start: 0, frames: 10 },
        { id: 'b', scene: 'y', type: 'title', start: 10, frames: 10 },
        { id: 'c', scene: 'z', type: 'outro', start: 20, frames: 10 },
      ],
    });
    store.set({ preview: { state: 'ready', key: 'k', result: r, error: null } }, 'preview');
    const hues = $$(root, '.pv-strip .pv-shot').map((s) => Number(s.dataset.c));
    expect(hues[0]).toBe(hues[1]);
    expect(hues.every((x) => Number.isInteger(x) && x >= 0 && x <= 5)).toBe(true);
  });

  it('highlights the strip shot containing the playing frame and moves on at the boundary', () => {
    const { root, store, player } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready(), error: null } }, 'preview');
    const current = (): boolean[] => $$(root, '.pv-strip .pv-shot').map((s) => s.classList.contains('is-current'));
    player.events.emit('frame', { frame: 29, total: 90, fps: 30 });
    expect(current()).toEqual([true, false]);
    player.events.emit('frame', { frame: 30, total: 90, fps: 30 });
    expect(current()).toEqual([false, true]);
    player.events.emit('frame', { frame: 90, total: 90, fps: 30 });
    expect(current()).toEqual([false, false]);
  });

  it('lists used claims with status, text and source, treating a missing status as verified', () => {
    const { root, store } = setup();
    const r = ready({
      claims: [
        { id: 'k1', text: 'It is fast', source: { kind: 'doc', ref: 'README' } },
        { id: 'k2', text: 'It is small', source: 'plain note', status: 'check' },
      ],
    });
    store.set({ preview: { state: 'ready', key: 'k', result: r, error: null } }, 'preview');
    const rows = $$(root, '.pv-claims .pv-claim');
    expect(rows).toHaveLength(2);
    expect($(rows[0], '.pv-claim-src').textContent).toBe('doc README');
    expect($(rows[0], '.chip').textContent).toBe('verified');
    expect($(rows[0], '.chip').getAttribute('data-tone')).toBe('ok');
    expect($(rows[1], '.pv-claim-src').textContent).toBe('plain note');
    expect($(rows[1], '.chip').textContent).toBe('check');
    expect($(rows[1], '.chip').getAttribute('data-tone')).toBe('warn');
    expect($(rows[1], '.pv-claim-text').textContent).toBe('It is small');
  });

  it('resolves claims under check by id, accepting strings and objects', () => {
    const { root, store } = setup();
    const r = ready({
      claims: [{ id: 'k1', text: 'It is fast', source: { kind: 'url', ref: 'x.test' }, status: 'check' }],
      claims_under_check: ['k1', { id: 'k9', text: 'Orphan' }],
    });
    store.set({ preview: { state: 'ready', key: 'k', result: r, error: null } }, 'preview');
    const rows = $$(root, '.pv-checks .pv-claim');
    expect(rows.map((x) => $(x, '.pv-claim-id').textContent)).toEqual(['k1', 'k9']);
    expect($(rows[0], '.pv-claim-text').textContent).toBe('It is fast');
    expect($(rows[1], '.pv-claim-text').textContent).toBe('');
    expect($(root, '.pv-check').classList.contains('has-items')).toBe(true);
  });

  it('keeps repeated notes as separate rows', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready({ notes: ['same', 'same', 'other'] }), error: null } }, 'preview');
    expect($$(root, '.pv-notes .pv-note').map((n) => n.textContent)).toEqual(['same', 'same', 'other']);
  });

  it('lists the credits with licence and credit line', () => {
    const { root, store } = setup();
    const r = ready({ assets: [{ id: 'hero', kind: 'image', licence: 'CC0', credit: 'Ann' }, { id: 'snd', kind: 'audio', licence: 'Owner' }] });
    store.set({ preview: { state: 'ready', key: 'k', result: r, error: null } }, 'preview');
    const rows = $$(root, '.pv-credits .pv-credit');
    expect(rows.map((x) => Array.from(x.children).map((c) => c.textContent))).toEqual([['hero', 'CC0', 'Ann'], ['snd', 'Owner', '']]);
    expect(rows[0].title).toBe('image');
  });

  it('counts each tab and reveals the empty messages for an empty build', () => {
    const { root, store } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready({ shots: [], claims: [], claims_under_check: [], notes: [], assets: [] }), error: null } }, 'preview');
    expect($$(root, '.pv-tab-n').map((n) => n.textContent)).toEqual(['0', '0', '0', '0', '0']);
    for (const sel of ['.pv-claims', '.pv-checks', '.pv-notes', '.pv-credits']) {
      expect(($(root, `${sel} > .pv-none`)).hidden).toBe(false);
    }
  });

  it('counts the shots, claims, checks, notes and credits of a build', () => {
    const { root, store } = setup();
    const r = ready({
      claims: [{ id: 'k1', text: 't', source: 's' }],
      claims_under_check: ['k1'],
      notes: ['a', 'b', 'c'],
      assets: [{ id: 'x', kind: 'image', licence: 'CC0' }, { id: 'y', kind: 'image', licence: 'CC0' }],
    });
    store.set({ preview: { state: 'ready', key: 'k', result: r, error: null } }, 'preview');
    expect($$(root, '.pv-tab-n').map((n) => n.textContent)).toEqual(['2', '1', '1', '3', '2']);
    expect(($(root, '.pv-claims > .pv-none')).hidden).toBe(true);
  });
});

describe('preview panel tabs', () => {
  const tabs = (root: ParentNode): HTMLElement[] => $$(root, '.pv-tab');

  it('starts on the shots tab', () => {
    const { root } = setup();
    expect($(root, '.pv-lists').getAttribute('data-tab')).toBe('shots');
    expect(tabs(root).map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false', 'false', 'false']);
    expect(tabs(root).map((t) => t.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1', '-1']);
  });

  it('switches to the clicked tab', () => {
    const { root } = setup();
    click(tabs(root)[3]);
    expect($(root, '.pv-lists').getAttribute('data-tab')).toBe('notes');
    expect(tabs(root)[3].classList.contains('is-active')).toBe(true);
    expect(tabs(root)[0].classList.contains('is-active')).toBe(false);
  });

  it('moves right with the arrow key and wraps from the last tab to the first', () => {
    const { root } = setup();
    key(tabs(root)[0], 'ArrowRight');
    expect($(root, '.pv-lists').getAttribute('data-tab')).toBe('claims');
    key(tabs(root)[4], 'ArrowRight');
    expect($(root, '.pv-lists').getAttribute('data-tab')).toBe('shots');
  });

  it('moves left with the arrow key and wraps from the first tab to the last', () => {
    const { root } = setup();
    key(tabs(root)[0], 'ArrowLeft');
    expect($(root, '.pv-lists').getAttribute('data-tab')).toBe('credits');
  });

  it('ignores other keys on a tab', () => {
    const { root } = setup();
    const e = key(tabs(root)[0], 'Enter');
    expect(e.defaultPrevented).toBe(false);
    expect($(root, '.pv-lists').getAttribute('data-tab')).toBe('shots');
  });
});

describe('preview panel loading the player', () => {
  it('loads a ready result into the player once and not again for an identical result', () => {
    const { store, player } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready(), error: null } }, 'preview');
    store.events.emit('preview', store.state);
    expect(player.load).toHaveBeenCalledTimes(1);
    store.set({ preview: { state: 'ready', key: 'k2', result: ready({ key: 'k2' }), error: null } }, 'preview');
    expect(player.load).toHaveBeenCalledTimes(2);
  });

  it('reloads the same result after the build button is pressed', () => {
    const { root, store, player } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready(), error: null } }, 'preview');
    click($(root, '.pv-build'));
    store.events.emit('preview', store.state);
    expect(player.load).toHaveBeenCalledTimes(2);
  });

  it('clears the player error when a result loads', () => {
    const { store, player } = setup();
    store.set({ preview: { state: 'ready', key: 'k', result: ready(), error: null } }, 'preview');
    expect(player.setError).toHaveBeenCalledWith(null);
  });
});

describe('preview panel automatic build', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it('builds 200 ms after the panel is shown with a kit, template and cut', () => {
    const { handle, store } = setup();
    handle.shown();
    vi.advanceTimersByTime(199);
    expect(store.buildPreview).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(store.buildPreview).toHaveBeenCalledTimes(1);
  });

  it('does not build while the panel was never shown', () => {
    const { store } = setup();
    store.events.emit('selection', store.state);
    vi.advanceTimersByTime(1000);
    expect(store.buildPreview).not.toHaveBeenCalled();
  });

  it('does not build without a cut selected', () => {
    const { handle, store } = setup({ selection: { cut: null, aspect: '16:9', track: null } });
    handle.shown();
    vi.advanceTimersByTime(1000);
    expect(store.buildPreview).not.toHaveBeenCalled();
  });

  it('does not build twice for an unchanged selection', () => {
    const { handle, store } = setup();
    handle.shown();
    vi.advanceTimersByTime(300);
    handle.shown();
    vi.advanceTimersByTime(300);
    expect(store.buildPreview).toHaveBeenCalledTimes(1);
  });

  it('builds again after the selection changes', () => {
    const { handle, store } = setup();
    handle.shown();
    vi.advanceTimersByTime(300);
    store.set({ selection: { cut: 'c30', aspect: '16:9', track: null } }, 'selection');
    vi.advanceTimersByTime(300);
    expect(store.buildPreview).toHaveBeenCalledTimes(2);
  });

  it('builds again after the kit style changes', () => {
    const { handle, store, ctx } = setup();
    handle.shown();
    vi.advanceTimersByTime(300);
    const kit = makeKit();
    kit.style.palette.accent = '#00ff00';
    store.set({ kit }, 'kit');
    vi.advanceTimersByTime(300);
    expect(store.buildPreview).toHaveBeenCalledTimes(2);
    expect(ctx.go).not.toHaveBeenCalled();
  });

  it('debounces a burst of changes into one build', () => {
    const { handle, store } = setup();
    handle.shown();
    vi.advanceTimersByTime(300);
    store.buildPreview.mockClear();
    store.set({ selection: { cut: 'c30', aspect: '16:9', track: null } }, 'selection');
    vi.advanceTimersByTime(100);
    store.set({ selection: { cut: 'c30', aspect: '9:16', track: null } }, 'selection');
    vi.advanceTimersByTime(100);
    store.set({ selection: { cut: 'c30', aspect: '9:16', track: 'm1' } }, 'selection');
    vi.advanceTimersByTime(500);
    expect(store.buildPreview).toHaveBeenCalledTimes(1);
  });

  it('does not rebuild on its own preview updates', () => {
    const { handle, store } = setup();
    handle.shown();
    vi.advanceTimersByTime(300);
    store.buildPreview.mockClear();
    store.set({ preview: { state: 'building', key: null, result: null, error: null } }, 'preview');
    vi.advanceTimersByTime(1000);
    expect(store.buildPreview).not.toHaveBeenCalled();
  });

  it('cancels a pending build when the panel is hidden and pauses a playing film', () => {
    const { handle, store, player } = setup();
    player.isPlaying = true;
    handle.shown();
    vi.advanceTimersByTime(100);
    handle.hidden();
    vi.advanceTimersByTime(1000);
    expect(store.buildPreview).not.toHaveBeenCalled();
    expect(player.pause).toHaveBeenCalledTimes(1);
  });

  it('does not pause a film that is not playing when hidden', () => {
    const { handle, player } = setup();
    handle.hidden();
    expect(player.pause).not.toHaveBeenCalled();
  });

  it('stops reacting to the store and disposes the player after dispose', () => {
    const { handle, store, player, root } = setup();
    handle.dispose();
    expect(player.dispose).toHaveBeenCalledTimes(1);
    store.set({ template: makeTemplate({ cuts: [{ id: 'zz', seconds: 1, sequence: [] }] }) }, 'template');
    expect($$(root, '.pv-cut').map((c) => c.querySelector('b')!.textContent)).toEqual(['c15', 'c30']);
  });
});

describe('preview panel descriptor', () => {
  it('describes a page panel with the preview id', () => {
    expect(preview.id).toBe('preview');
    expect(preview.placement).toBe('page');
  });
});
