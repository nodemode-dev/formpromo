import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import editor from '@src/panels/editor';
import type { Kit, Template } from '@src/engine/types';
import { click, clone, flush, makeCatalog, makeCtx, makeKit, makeStore, makeTemplate, mountPanel, pick, qs, qsa, type } from '../_support/PF02';

const hoisted = vi.hoisted(() => ({ players: [] as Array<Record<string, any>> }));

vi.mock('@src/ui/player', async () => {
  const { Emitter } = await import('@src/engine/events');
  return {
    createPlayer: () => {
      const p = {
        events: new Emitter<any>(),
        load: vi.fn(async () => undefined),
        clear: vi.fn(),
        play: vi.fn(),
        pause: vi.fn(),
        toggle: vi.fn(),
        seek: vi.fn(),
        frame: () => 0,
        total: () => 0,
        setBusy: vi.fn(),
        setAspect: vi.fn(),
        result: () => null,
        playing: () => false,
        setError: vi.fn(),
        setLoop: vi.fn(),
        setMuted: vi.fn(),
        dispose: vi.fn(),
      };
      hoisted.players.push(p);
      return p;
    },
  };
});

const SCENE_PARAMS = {
  types: {
    'logo-sting': {
      label: 'Logo sting',
      groups: [{
        id: 'look',
        label: 'Look',
        params: [{ key: 'speed', label: 'Speed', kind: 'choice', default: 'calm', options: [{ value: 'calm', label: 'Calm' }, { value: 'fast', label: 'Fast' }] }],
      }],
    },
  },
};

const CATALOG_TYPES = {
  'logo-sting': { slots: ['logo', 'caption'], params: [], used_by: ['a', 'b'], sample: { type: 'logo-sting', slots: { logo: { role: 'logo' } } } },
  'feature-wall': { slots: ['title'], params: [], used_by: [], sample: { type: 'feature-wall' } },
  'end-card': { slots: [], params: [], used_by: [] },
};

interface Opts {
  draft?: Template | null;
  kit?: Kit | null;
  validation?: string[];
  dirty?: boolean;
  selection?: Record<string, unknown>;
  scenes?: 'ok' | 'none' | 'fail';
}

function setup(o: Opts = {}) {
  const draft = o.draft === undefined ? makeTemplate() : o.draft;
  const kit = o.kit === undefined ? makeKit() : o.kit;
  const store = makeStore({
    template: draft ? clone(draft) : null,
    templateDraft: draft,
    templateId: draft?.id ?? null,
    kit,
    kitId: kit?.id ?? null,
    validation: o.validation ?? [],
    dirty: o.dirty ?? false,
    selection: { cut: draft?.cuts[0]?.id ?? null, aspect: '16:9', track: null, ...(o.selection ?? {}) },
  });
  const catalog = makeCatalog({ types: CATALOG_TYPES as never, markers: ['drop'] });
  const ctx = makeCtx(store, { catalog });
  ctx.client.get.mockImplementation((async (url: string) => {
    if (url !== '/api/scene-params') return {};
    if (o.scenes === 'fail') throw new Error('no route');
    return o.scenes === 'none' ? {} : SCENE_PARAMS;
  }) as never);
  const view = mountPanel(editor, ctx);
  const player = hoisted.players[hoisted.players.length - 1];
  return { store, ctx, catalog, player, ...view };
}

const draftOf = (store: ReturnType<typeof makeStore>): Template => store.state.templateDraft as Template;
const byPath = <T extends HTMLElement = HTMLInputElement>(host: HTMLElement, path: string): T => qs<T>(host, `[data-path="${path}"]`);
const pane = (host: HTMLElement, name: string): HTMLElement => qs(host, `.ed-pane[data-pane=${name}]`);
const tabTo = (host: HTMLElement, name: string): void => click(qs(host, `.ed-tabs [data-v=${name}]`));
const sceneRow = (host: HTMLElement, id: string): HTMLElement => qs(host, `.ed-scene[data-key="${id}"]`);
const slotRow = (host: HTMLElement, name: string): HTMLElement => qs(host, `.ed-slot[data-key="${name}"]`);
const visiblePane = (host: HTMLElement): string[] => qsa(host, '.ed-pane').filter((p) => !p.hidden).map((p) => p.dataset.pane as string);

beforeAll(() => {
  if (typeof (globalThis as Record<string, unknown>).Option !== 'function') {
    (globalThis as Record<string, unknown>).Option = function Option(text = '', value = ''): HTMLOptionElement {
      const o = document.createElement('option');
      o.textContent = text;
      o.setAttribute('value', value);
      return o;
    };
  }
});

beforeEach(() => {
  hoisted.players.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('editor chooser and toolbar', () => {
  it('shows the chooser and no template name when nothing is open', () => {
    const { host } = setup({ draft: null });
    expect(qs(host, '.ed-chooser').hidden).toBe(false);
    expect(qs(host, '.ed-name').textContent).toBe('No template');
  });

  it('hides the chooser and shows the template name when a draft is open', () => {
    const { host } = setup();
    expect(qs(host, '.ed-chooser').hidden).toBe(true);
    expect(qs(host, '.ed-name').textContent).toBe('Mine');
  });

  it('sends the person to the Templates page to duplicate a built-in', () => {
    const { host, ctx } = setup({ draft: null });
    click(qs(host, '.ed-ch-dup'));
    expect(ctx.go).toHaveBeenCalledWith('templates');
  });

  it('creates a blank template from the dialog answer', async () => {
    const { host, ctx, store } = setup({ draft: null });
    ctx.dialogs.form.mockResolvedValueOnce({ name: 'Fresh', id: 'fresh' });
    click(qs(host, '.ed-ch-blank'));
    await flush();
    expect(store.createTemplate).toHaveBeenCalledWith('fresh', 'Fresh');
  });

  it('creates nothing when the dialog is dismissed', async () => {
    const { host, store } = setup({ draft: null });
    click(qs(host, '.ed-ch-blank'));
    await flush();
    expect(store.createTemplate).not.toHaveBeenCalled();
  });

  it('reports a failure to create a blank template', async () => {
    const { host, ctx, store } = setup({ draft: null });
    ctx.dialogs.form.mockResolvedValueOnce({ name: 'Fresh', id: 'fresh' });
    store.createTemplate.mockRejectedValueOnce(new Error('id taken'));
    click(qs(host, '.ed-ch-blank'));
    await flush();
    expect(ctx.toast).toHaveBeenCalledWith('id taken', 'error');
  });

  it('asks for a slug id when creating a blank template', async () => {
    const { host, ctx } = setup({ draft: null });
    click(qs(host, '.ed-ch-blank'));
    await flush();
    const spec = ctx.dialogs.form.mock.calls[0][0] as { fields: Array<{ name: string; pattern?: RegExp }> };
    const pattern = spec.fields.find((f) => f.name === 'id')?.pattern as RegExp;
    expect(pattern.test('my-template-2')).toBe(true);
    expect(pattern.test('My Template')).toBe(false);
    expect(pattern.test('-lead')).toBe(false);
  });

  it('enables Save only for a changed valid user template', () => {
    const saved = (o: Opts): boolean => !qs<HTMLButtonElement>(setup(o).host, '.ed-save').disabled;
    expect(saved({ dirty: true })).toBe(true);
    document.body.innerHTML = '';
    expect(saved({ dirty: false })).toBe(false);
    document.body.innerHTML = '';
    expect(saved({ dirty: true, validation: ['name: required'] })).toBe(false);
    document.body.innerHTML = '';
    expect(saved({ dirty: true, draft: makeTemplate({ origin: 'builtin' }) })).toBe(false);
  });

  it('shows the unsaved mark and enables Revert only when changed', () => {
    const clean = setup();
    expect(qs(clean.host, '.ed-dirty').hidden).toBe(true);
    expect(qs<HTMLButtonElement>(clean.host, '.ed-revert').disabled).toBe(true);
    document.body.innerHTML = '';
    const dirty = setup({ dirty: true });
    expect(qs(dirty.host, '.ed-dirty').hidden).toBe(false);
    expect(qs<HTMLButtonElement>(dirty.host, '.ed-revert').disabled).toBe(false);
  });

  it('marks a built-in template read only and offers to duplicate it', () => {
    const { host } = setup({ draft: makeTemplate({ origin: 'builtin' }) });
    expect(qs(host, '.ed').classList.contains('is-readonly')).toBe(true);
    expect(qs(host, '.ed-dup').hidden).toBe(false);
    expect(qs<HTMLButtonElement>(host, '.ed-addscene').disabled).toBe(true);
    expect(qs<HTMLButtonElement>(host, '.ed-addstep').disabled).toBe(true);
  });

  it('keeps a user template editable with no duplicate offer', () => {
    const { host } = setup();
    expect(qs(host, '.ed').classList.contains('is-readonly')).toBe(false);
    expect(qs(host, '.ed-dup').hidden).toBe(true);
    expect(qs<HTMLButtonElement>(host, '.ed-addscene').disabled).toBe(false);
  });

  it('flags the banner as bad when problems exist on an editable template', () => {
    const { host } = setup({ validation: ['name: required'] });
    expect(qs(host, '.ed-banner').classList.contains('is-bad')).toBe(true);
    expect(qs(host, '.ed-banner-text').textContent).toContain('1');
  });

  it('points the export link at the template', () => {
    const { host } = setup({ draft: makeTemplate({ id: 'a b' }) });
    expect(qs(host, '.ed-export').getAttribute('href')).toBe('/api/templates/a%20b/export');
  });

  it('saves through the store and confirms', async () => {
    const { host, store, ctx } = setup({ dirty: true });
    click(qs(host, '.ed-save'));
    await flush();
    expect(store.saveTemplate).toHaveBeenCalledTimes(1);
    expect(ctx.toast).toHaveBeenCalledWith('Template saved', 'ok');
  });

  it('shows the error and no confirmation when saving fails', async () => {
    const { host, store, ctx } = setup({ dirty: true });
    store.saveTemplate.mockRejectedValueOnce(new Error('disk full'));
    click(qs(host, '.ed-save'));
    await flush();
    expect(ctx.toast).toHaveBeenCalledWith('disk full', 'error');
    expect(ctx.toast).not.toHaveBeenCalledWith('Template saved', 'ok');
  });

  it('reverts the draft', () => {
    const { host, store } = setup({ dirty: true });
    click(qs(host, '.ed-revert'));
    expect(store.revertDraft).toHaveBeenCalledTimes(1);
  });

  it('says the template is valid when validation finds nothing', async () => {
    const { host, ctx } = setup();
    click(qs(host, '.ed-validate'));
    await flush();
    expect(ctx.toast).toHaveBeenCalledWith('The template is valid', 'ok');
  });

  it('counts the problems and jumps to the first one when validation fails', async () => {
    const { host, ctx, store } = setup({ validation: ['scenes/body/params/x: bad value', 'name: required'] });
    click(qs(host, '.ed-validate'));
    await flush();
    expect(store.validateDraft).toHaveBeenCalled();
    expect(ctx.toast).toHaveBeenCalledWith(expect.stringContaining('2'), 'error');
    expect(visiblePane(host)).toEqual(['scene']);
    expect(qs(host, '.ed-shead-id').textContent).toBe('body');
  });

  it('saves a built-in as a new template with the id and name from the dialog', async () => {
    const { host, store, ctx } = setup({ draft: makeTemplate({ origin: 'builtin', id: 'wall', name: 'Wall' }) });
    ctx.dialogs.form.mockResolvedValueOnce({ id: 'wall-mine', name: 'Wall mine' });
    click(qs(host, '.ed-dup'));
    await flush();
    expect(store.duplicateTemplate).toHaveBeenCalledWith('wall', 'wall-mine', 'Wall mine');
    expect(ctx.toast).toHaveBeenCalledWith('Saved as a new template', 'ok');
    expect(store.saveTemplate).not.toHaveBeenCalled();
  });

  it('proposes a copy id and name in the save as dialog', async () => {
    const { host, ctx } = setup({ draft: makeTemplate({ origin: 'builtin', id: 'wall', name: 'Wall' }) });
    click(qs(host, '.ed-dup'));
    await flush();
    const spec = ctx.dialogs.form.mock.calls[0][0] as { fields: Array<{ name: string; value: string; pattern?: RegExp }> };
    expect(spec.fields.find((f) => f.name === 'id')?.value).toBe('wall-copy');
    expect(spec.fields.find((f) => f.name === 'name')?.value).toBe('Wall copy');
    expect((spec.fields.find((f) => f.name === 'id')?.pattern as RegExp).test('Wall Copy')).toBe(false);
  });

  it('does nothing when the save as dialog is dismissed', async () => {
    const { host, store } = setup();
    click(qs(host, '.ed-saveas'));
    await flush();
    expect(store.duplicateTemplate).not.toHaveBeenCalled();
  });

  it('keeps the edits of a user template when it is saved as a new one', async () => {
    const { host, store, ctx } = setup({ draft: makeTemplate({ id: 'mine', name: 'Mine', version: '2.0.0' }), dirty: true });
    store.duplicateTemplate.mockImplementationOnce((async () => {
      store.set({ template: makeTemplate({ id: 'mine-2', name: 'Copy', version: '1.0.0', based_on: 'mine@2.0.0' }), templateDraft: makeTemplate({ id: 'mine-2', name: 'Copy', version: '1.0.0', based_on: 'mine@2.0.0' }) }, 'draft');
    }) as never);
    ctx.dialogs.form.mockResolvedValueOnce({ id: 'mine-2', name: 'Copy' });
    click(qs(host, '.ed-saveas'));
    await flush();
    expect(store.revertDraft).toHaveBeenCalled();
    expect(store.saveTemplate).toHaveBeenCalledTimes(1);
    const final = draftOf(store);
    expect(final.id).toBe('mine-2');
    expect(final.name).toBe('Copy');
    expect(final.origin).toBe('user');
    expect(final.based_on).toBe('mine@2.0.0');
    expect(Object.keys(final.scenes)).toEqual(['intro', 'body']);
  });
});

describe('editor problems list', () => {
  it('lists each problem with a readable place and message', () => {
    const { host } = setup({ validation: ['scenes/intro/params/speed: must be a number', 'cuts/c15/sequence/1/timing: bad timing', 'something odd'] });
    const where = qsa(host, '.ed-problem-where').map((n) => n.textContent);
    const what = qsa(host, '.ed-problem-what').map((n) => n.textContent);
    expect(where).toEqual(['Scene intro, setting speed', 'Cut c15, step 2', 'Template']);
    expect(what).toEqual(['must be a number', 'bad timing', 'something odd']);
    expect(qs(host, '.ed-problems-count').textContent).toBe('3');
    expect(qs(host, '.ed-problems-empty').hidden).toBe(true);
  });

  it('says there is nothing to fix without problems', () => {
    const { host } = setup();
    expect(qsa(host, '.ed-problem')).toHaveLength(0);
    expect(qs(host, '.ed-problems-empty').hidden).toBe(false);
    expect(qs(host, '.ed-problems-count').textContent).toBe('0');
  });

  it('names slot and layout places', () => {
    const { host } = setup({ validation: ['scenes/body/slots/title: unknown role', 'scenes/body/layouts/9:16: bad'] });
    expect(qsa(host, '.ed-problem-where').map((n) => n.textContent)).toEqual(['Scene body, slot title', 'Scene body, 9:16 settings']);
  });

  it('goes to the scene a problem belongs to', () => {
    const { host } = setup({ validation: ['scenes/body/label: too long'] });
    click(qs(host, '.ed-problem'));
    expect(visiblePane(host)).toEqual(['scene']);
    expect(qs(host, '.ed-shead-id').textContent).toBe('body');
  });

  it('goes to the step a problem belongs to', () => {
    const { host } = setup({ validation: ['cuts/c15/sequence/1/timing: bad'] });
    click(qs(host, '.ed-problem'));
    expect(visiblePane(host)).toEqual(['step']);
    expect(byPath<HTMLSelectElement>(host, 'cuts/c15/sequence/1/scene').value).toBe('body');
  });

  it('turns a numeric cut position into the cut id and selects that cut', () => {
    const { host, store } = setup({ validation: ['cuts/1/seconds: must be positive'] });
    click(qs(host, '.ed-problem'));
    expect(store.setSelection).toHaveBeenCalledWith({ cut: 'c30' });
    expect(visiblePane(host)).toEqual(['cut']);
  });

  it('falls back to the template tab for other problems', () => {
    const { host } = setup({ validation: ['name: required'] });
    tabTo(host, 'step');
    click(qs(host, '.ed-problem'));
    expect(visiblePane(host)).toEqual(['template']);
  });
});

describe('editor template pane', () => {
  it('shows the template fields', () => {
    const { host } = setup();
    expect(byPath(host, 'name').value).toBe('Mine');
    expect(byPath(host, 'version').value).toBe('1.0.0');
    expect(byPath(host, 'tags').value).toBe('demo');
  });

  it('edits the name through the store', () => {
    const { host, store } = setup();
    type(byPath(host, 'name'), 'Renamed');
    expect(draftOf(store).name).toBe('Renamed');
    expect(store.state.dirty).toBe(true);
    expect(qs(host, '.ed-name').textContent).toBe('Renamed');
  });

  it('cleans tags: trims, drops blanks and duplicates, and removes the key when empty', () => {
    const { host, store } = setup();
    type(byPath(host, 'tags'), ' a, b ,, a ,');
    expect(draftOf(store).tags).toEqual(['a', 'b']);
    type(byPath(host, 'tags'), ' , ');
    expect('tags' in draftOf(store)).toBe(false);
  });

  it('removes the description when it is cleared', () => {
    const { host, store } = setup({ draft: makeTemplate({ description: 'Some words' }) });
    expect(byPath<HTMLTextAreaElement>(host, 'description').value).toBe('Some words');
    type(byPath<HTMLTextAreaElement>(host, 'description'), '');
    expect('description' in draftOf(store)).toBe(false);
  });

  it('toggles hosts and aspects from the check boxes', () => {
    const { host, store } = setup();
    const hosts = qsa<HTMLInputElement>(byPath<HTMLElement>(host, 'hosts'), 'input');
    expect(hosts.filter((b) => b.checked).map((b) => b.value)).toEqual(['preview']);
    const formcut = hosts.find((b) => b.value === 'formcut') as HTMLInputElement;
    formcut.checked = true;
    formcut.dispatchEvent(new Event('change', { bubbles: true }));
    expect(draftOf(store).hosts).toEqual(['preview', 'formcut']);
    const aspects = qsa<HTMLInputElement>(byPath<HTMLElement>(host, 'aspects'), 'input');
    const wide = aspects.find((b) => b.value === '16:9') as HTMLInputElement;
    wide.checked = false;
    wide.dispatchEvent(new Event('change', { bubbles: true }));
    expect(draftOf(store).aspects).toEqual(['9:16']);
  });

  it('ignores edits and disables the fields on a built-in template', () => {
    const { host, store } = setup({ draft: makeTemplate({ origin: 'builtin' }) });
    expect(byPath(host, 'name').disabled).toBe(true);
    type(byPath(host, 'name'), 'Hacked');
    expect(store.setDraft).not.toHaveBeenCalled();
    expect(draftOf(store).name).toBe('Mine');
  });

  it('recomputes what the template needs from its markers, roles and lists', () => {
    const draft = makeTemplate();
    draft.scenes.body.slots = {
      hero: { role: 'backdrop' },
      per: { role: 'item.take' },
      many: { role: 'features.take' },
      guarded: { role: 'poster', fallback_role: 'backdrop' },
      names: { from: 'info.features.title' },
      plain: { from: 'info.product.name' },
    } as never;
    draft.scenes.intro.slots = { skipme: { role: 'optional-only' } } as never;
    draft.cuts[0].sequence = [
      { scene: 'intro', timing: { bars: 1 }, optional: true, start_at: { marker: 'late' } },
      { scene: 'body', each: 'info.claims', timing: { fill: 1 }, start_at: { marker: 'drop' } },
    ];
    const { host, store } = setup({ draft });
    click(qs(host, '.ed-recompute'));
    expect(draftOf(store).needs).toEqual({ markers: ['drop', 'late'], roles: ['backdrop'], lists: ['claims', 'features'] });
  });

  it('removes the needs when nothing is required', () => {
    const draft = makeTemplate({ needs: { roles: ['x'] } as never });
    draft.scenes.body.slots = {};
    draft.scenes.intro.slots = {};
    const { host, store } = setup({ draft });
    click(qs(host, '.ed-recompute'));
    expect('needs' in draftOf(store)).toBe(false);
    expect(qs(host, '.ed-needs').textContent).not.toBe('');
  });

  it('shows what the template needs', () => {
    const { host } = setup({ draft: makeTemplate({ needs: { markers: ['drop'], roles: ['logo', 'poster'] } as never }) });
    const text = qs(host, '.ed-needs').textContent ?? '';
    expect(text).toContain('markers: drop');
    expect(text).toContain('roles: logo, poster');
  });
});

describe('editor tabs and selectors', () => {
  it('opens on the template pane and switches panes with the tabs', () => {
    const { host } = setup();
    expect(visiblePane(host)).toEqual(['template']);
    for (const name of ['cut', 'scene', 'step', 'template']) {
      tabTo(host, name);
      expect(visiblePane(host)).toEqual([name]);
    }
  });

  it('changes the hint with the tab', () => {
    const { host } = setup();
    const hints = new Set<string>();
    for (const name of ['template', 'cut', 'scene', 'step']) {
      tabTo(host, name);
      hints.add(qs(host, '.ed-tabhint').textContent ?? '');
    }
    expect(hints.size).toBe(4);
    expect(hints.has('')).toBe(false);
  });

  it('lists the cuts and selects another one', () => {
    const { host, store } = setup();
    const sel = qs<HTMLSelectElement>(host, '.ed-cut-select');
    expect(Array.from(sel.options).map((o) => o.value)).toEqual(['c15', 'c30']);
    expect(sel.value).toBe('c15');
    pick(sel, 'c30');
    expect(store.setSelection).toHaveBeenCalledWith({ cut: 'c30' });
  });

  it('allows only the aspects of the template and tells the player the shape', () => {
    const { host, store, player } = setup();
    const buttons = qsa<HTMLButtonElement>(host, '.ed-aspects button');
    const enabled = buttons.filter((b) => !b.disabled).map((b) => b.dataset.v);
    expect(enabled).toEqual(['16:9', '9:16']);
    click(qs(host, '.ed-aspects [data-v="9:16"]'));
    expect(store.setSelection).toHaveBeenCalledWith({ aspect: '9:16' });
    expect(player.setAspect).toHaveBeenCalledWith(9, 16);
    expect(qs(host, '.ed-aspects [data-v="9:16"]').classList.contains('is-active')).toBe(true);
  });
});

describe('editor cuts', () => {
  it('shows the selected cut and its fields', () => {
    const { host } = setup();
    expect(byPath(host, 'cuts/c15/id').value).toBe('c15');
    expect(byPath(host, 'cuts/c15/label').value).toBe('Fifteen');
    expect(byPath(host, 'cuts/c15/seconds').value).toBe('15');
  });

  it('renames a cut and follows it with the selection', () => {
    const { host, store } = setup();
    type(byPath(host, 'cuts/c15/id'), 'teaser', 'change');
    expect(draftOf(store).cuts.map((c) => c.id)).toEqual(['teaser', 'c30']);
    expect(store.setSelection).toHaveBeenCalledWith({ cut: 'teaser' });
  });

  it('ignores an invalid or unchanged cut id', () => {
    const { host, store } = setup();
    type(byPath(host, 'cuts/c15/id'), 'bad id!', 'change');
    type(byPath(host, 'cuts/c15/id'), 'c15', 'change');
    type(byPath(host, 'cuts/c15/id'), '', 'change');
    expect(store.setDraft).not.toHaveBeenCalled();
    expect(store.setSelection).not.toHaveBeenCalled();
  });

  it('sets the seconds only from a real number', () => {
    const { host, store } = setup();
    type(byPath(host, 'cuts/c15/seconds'), '22.5');
    expect(draftOf(store).cuts[0].seconds).toBe(22.5);
    store.setDraft.mockClear();
    type(byPath(host, 'cuts/c15/seconds'), 'soon');
    type(byPath(host, 'cuts/c15/seconds'), '  ');
    expect(draftOf(store).cuts[0].seconds).toBe(22.5);
  });

  it('adds a numbered cut that plays the first scene and selects it', () => {
    const { host, store } = setup();
    click(qs(host, '.ed-addcut'));
    const added = draftOf(store).cuts[2];
    expect(added).toEqual({ id: 'cut3', label: 'Cut 3', seconds: 15, sequence: [{ scene: 'intro', timing: { fill: 1 } }] });
    expect(store.setSelection).toHaveBeenCalledWith({ cut: 'cut3' });
  });

  it('skips cut ids that are taken when adding a cut', () => {
    const draft = makeTemplate();
    draft.cuts[1].id = 'cut3';
    const { host, store } = setup({ draft });
    click(qs(host, '.ed-addcut'));
    expect(draftOf(store).cuts[2].id).toBe('cut4');
  });

  it('deletes the selected cut and selects the first remaining one', () => {
    const { host, store } = setup({ selection: { cut: 'c30' } });
    click(qs(host, '.ed-delcut'));
    expect(draftOf(store).cuts.map((c) => c.id)).toEqual(['c15']);
    expect(store.setSelection).toHaveBeenCalledWith({ cut: 'c15' });
  });

  it('will not delete the only cut', () => {
    const draft = makeTemplate();
    draft.cuts = [draft.cuts[0]];
    const { host } = setup({ draft });
    expect(qs<HTMLButtonElement>(host, '.ed-delcut').disabled).toBe(true);
  });

  it('disables cut changes on a built-in template', () => {
    const { host } = setup({ draft: makeTemplate({ origin: 'builtin' }) });
    expect(qs<HTMLButtonElement>(host, '.ed-addcut').disabled).toBe(true);
    expect(qs<HTMLButtonElement>(host, '.ed-delcut').disabled).toBe(true);
  });
});

describe('editor scene list', () => {
  it('lists the scenes with their kind and act', () => {
    const { host } = setup();
    expect(qsa(host, '.ed-scene .ed-scene-id').map((n) => n.textContent)).toEqual(['intro', 'body']);
    expect(qs(sceneRow(host, 'intro'), '.ed-scene-type').textContent).toContain('open');
    expect(qs(host, '.ed-scenes-empty').hidden).toBe(true);
  });

  it('shows the empty hint without scenes', () => {
    const { host } = setup({ draft: makeTemplate({ scenes: {} }) });
    expect(qs(host, '.ed-scenes-empty').hidden).toBe(false);
  });

  it('selects a scene and opens the scene tab when its row is clicked', () => {
    const { host } = setup();
    click(sceneRow(host, 'body'));
    expect(visiblePane(host)).toEqual(['scene']);
    expect(qs(host, '.ed-shead-id').textContent).toBe('body');
    expect(sceneRow(host, 'body').classList.contains('is-selected')).toBe(true);
  });

  it('moves a scene up and down in the list', () => {
    const { host, store } = setup();
    click(qs(sceneRow(host, 'body'), '.ed-sc-up'));
    expect(Object.keys(draftOf(store).scenes)).toEqual(['body', 'intro']);
    click(qs(sceneRow(host, 'body'), '.ed-sc-down'));
    expect(Object.keys(draftOf(store).scenes)).toEqual(['intro', 'body']);
  });

  it('does not move the first scene up or the last one down', () => {
    const { host, store } = setup();
    click(qs(sceneRow(host, 'intro'), '.ed-sc-up'));
    click(qs(sceneRow(host, 'body'), '.ed-sc-down'));
    expect(Object.keys(draftOf(store).scenes)).toEqual(['intro', 'body']);
  });

  it('duplicates a scene next to the original with a deep copy and numbers further copies', () => {
    const { host, store } = setup();
    click(qs(sceneRow(host, 'intro'), '.ed-sc-dup'));
    const scenes = draftOf(store).scenes;
    expect(Object.keys(scenes)).toEqual(['intro', 'intro-2', 'body']);
    expect(scenes['intro-2']).toEqual(scenes.intro);
    expect(scenes['intro-2']).not.toBe(scenes.intro);
    click(qs(sceneRow(host, 'intro'), '.ed-sc-dup'));
    expect(Object.keys(draftOf(store).scenes)).toEqual(['intro', 'intro-3', 'intro-2', 'body']);
  });

  it('selects the copy after a duplicate from the row menu', () => {
    const { host } = setup();
    click(qs(sceneRow(host, 'intro'), '.ed-sc-dup'));
    tabTo(host, 'scene');
    expect(qs(host, '.ed-shead-id').textContent).toBe('intro-2');
  });

  it('keeps the open tab when a scene is moved or deleted from its row menu', async () => {
    const draft = makeTemplate();
    draft.scenes.spare = { type: 'end-card' };
    const { host } = setup({ draft });
    tabTo(host, 'step');
    click(qs(sceneRow(host, 'body'), '.ed-sc-up'));
    expect(visiblePane(host)).toEqual(['step']);
    click(qs(sceneRow(host, 'spare'), '.ed-sc-del'));
    await flush();
    expect(visiblePane(host)).toEqual(['step']);
  });

  it('deletes a scene that no step uses without asking', async () => {
    const draft = makeTemplate();
    draft.scenes.spare = { type: 'end-card' };
    const { host, store, ctx } = setup({ draft });
    click(qs(sceneRow(host, 'spare'), '.ed-sc-del'));
    await flush();
    expect(ctx.dialogs.confirm).not.toHaveBeenCalled();
    expect(Object.keys(draftOf(store).scenes)).toEqual(['intro', 'body']);
  });

  it('asks before deleting a scene a step uses and keeps it when declined', async () => {
    const { host, store, ctx } = setup();
    ctx.dialogs.confirm.mockResolvedValueOnce(false);
    click(qs(sceneRow(host, 'body'), '.ed-sc-del'));
    await flush();
    expect(ctx.dialogs.confirm).toHaveBeenCalledTimes(1);
    expect(Object.keys(draftOf(store).scenes)).toEqual(['intro', 'body']);
  });

  it('deletes a used scene once confirmed and moves the selection', async () => {
    const { host, store } = setup();
    click(sceneRow(host, 'intro'));
    click(qs(sceneRow(host, 'intro'), '.ed-sc-del'));
    await flush();
    expect(Object.keys(draftOf(store).scenes)).toEqual(['body']);
    expect(qs(host, '.ed-shead-id').textContent).toBe('body');
  });

  it('treats a scene named only in a scene for map as used', async () => {
    const draft = makeTemplate();
    draft.scenes.alt = { type: 'end-card' };
    draft.cuts[0].sequence[1].scene_for = { wall: 'alt' };
    const { host, ctx } = setup({ draft });
    click(qs(sceneRow(host, 'alt'), '.ed-sc-del'));
    await flush();
    expect(ctx.dialogs.confirm).toHaveBeenCalledTimes(1);
  });

  it('offers the row actions in a menu with the right ones enabled', () => {
    const { host, ctx } = setup();
    click(qs(sceneRow(host, 'intro'), '.ed-sc-more'));
    const items = ctx.popup.below.mock.calls[0][1] as Array<{ label?: string; enabled?: boolean } | string>;
    const objs = items.filter((i): i is { label: string; enabled?: boolean } => typeof i !== 'string');
    expect(objs.map((i) => i.label)).toHaveLength(4);
    expect(objs[0].enabled).toBe(false);
    expect(objs[1].enabled).toBe(true);
    expect(items).toContain('-');
  });

  it('shows the time each scene plays once the timeline is measured and marks unused scenes', async () => {
    vi.useFakeTimers();
    const draft = makeTemplate();
    draft.scenes.spare = { type: 'end-card' };
    const { host, ctx, handle } = setup({ draft });
    ctx.client.post.mockImplementation((async (url: string) => (url === '/api/builds' ? DRY : { id: 'j1' })) as never);
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    expect(qs(qs(host, '.ed-scene[data-key="intro"]'), '.ed-scene-dur').textContent).toBe('4.0 s');
    expect(qs(qs(host, '.ed-scene[data-key="body"]'), '.ed-scene-dur').textContent).toBe('6.0 s');
    expect(qs(qs(host, '.ed-scene[data-key="spare"]'), '.ed-scene-dur').textContent).toBe('unused');
    expect(qs(host, '.ed-scene[data-key="spare"]').classList.contains('is-unused')).toBe(true);
  });
});

const DRY = {
  frames: 300,
  fps: 30,
  markers: { drop: 150 },
  shots: [
    { id: 'intro', type: 'logo-sting', start: 0, frames: 120 },
    { id: 'body', type: 'feature-wall', start: 120, frames: 180 },
  ],
};

describe('editor scene picker', () => {
  it('opens with every known scene type and filters by what is typed', () => {
    const { host } = setup();
    click(qs(host, '.ed-addscene'));
    const picker = qs(host, '.ed-picker');
    expect(picker.hidden).toBe(false);
    expect(qsa(picker, '.ed-ptype').map((b) => b.dataset.key).sort()).toEqual(['end-card', 'feature-wall', 'logo-sting']);
    type(qs<HTMLInputElement>(picker, '.ed-picker-search'), 'wall');
    expect(qsa(picker, '.ed-ptype').filter((b) => !b.hidden).map((b) => b.dataset.key)).toEqual(['feature-wall']);
    type(qs<HTMLInputElement>(picker, '.ed-picker-search'), 'nothing like it');
    expect(qs(picker, '.ed-picker-none').hidden).toBe(false);
  });

  it('adds a scene from the catalogue sample with a fresh copy and selects it', () => {
    const { host, store } = setup();
    click(qs(host, '.ed-addscene'));
    click(qs(host, '.ed-ptype[data-key="end-card"]'));
    expect(draftOf(store).scenes['end-card']).toEqual({ type: 'end-card' });
    expect(qs(host, '.ed-picker').hidden).toBe(true);
    expect(qs(host, '.ed-shead-id').textContent).toBe('end-card');
    expect(visiblePane(host)).toEqual(['scene']);
  });

  it('numbers the id of a scene type that is already in the template', () => {
    const { host, store } = setup();
    click(qs(host, '.ed-addscene'));
    click(qs(host, '.ed-ptype[data-key="logo-sting"]'));
    click(qs(host, '.ed-addscene'));
    click(qs(host, '.ed-ptype[data-key="logo-sting"]'));
    expect(Object.keys(draftOf(store).scenes)).toEqual(['intro', 'body', 'logo-sting', 'logo-sting-2']);
    expect(draftOf(store).scenes['logo-sting'].slots).toEqual({ logo: { role: 'logo' } });
  });

  it('does not share the catalogue sample between added scenes', () => {
    const { host, store, catalog } = setup();
    click(qs(host, '.ed-addscene'));
    click(qs(host, '.ed-ptype[data-key="logo-sting"]'));
    const added = draftOf(store).scenes['logo-sting'];
    (added.slots as Record<string, unknown>).logo = { text: 'changed' };
    expect((catalog.value.types['logo-sting'].sample as { slots: Record<string, unknown> }).slots.logo).toEqual({ role: 'logo' });
  });

  it('adds the first visible type on Enter and closes on Escape', () => {
    const { host, store } = setup();
    click(qs(host, '.ed-addscene'));
    const search = qs<HTMLInputElement>(host, '.ed-picker-search');
    type(search, 'end');
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(Object.keys(draftOf(store).scenes)).toContain('end-card');
    click(qs(host, '.ed-addscene'));
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(qs(host, '.ed-picker').hidden).toBe(true);
  });

  it('closes when the person presses elsewhere but not inside it', () => {
    const { host } = setup();
    click(qs(host, '.ed-addscene'));
    qs(host, '.ed-picker-list').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(qs(host, '.ed-picker').hidden).toBe(false);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(qs(host, '.ed-picker').hidden).toBe(true);
  });

  it('toggles from the add button', () => {
    const { host } = setup();
    click(qs(host, '.ed-addscene'));
    click(qs(host, '.ed-addscene'));
    expect(qs(host, '.ed-picker').hidden).toBe(true);
  });

  it('stays closed on a built-in template', () => {
    const { host } = setup({ draft: makeTemplate({ origin: 'builtin' }) });
    click(qs(host, '.ed-addscene2'));
    expect(qs(host, '.ed-picker').hidden).toBe(true);
  });
});

describe('editor scene pane', () => {
  it('names the selected scene and its act', () => {
    const { host } = setup();
    expect(qs(host, '.ed-shead-id').textContent).toBe('intro');
    expect(qs(host, '.ed-shead-name').textContent).toBe('Logo sting');
    expect(qs(host, '.ed-shead-act').textContent).toContain('open');
  });

  it('shows the no scene hint when the template has none', () => {
    const { host } = setup({ draft: makeTemplate({ scenes: {} }) });
    expect(qs(host, '.ed-scene-none').hidden).toBe(false);
    expect(qs(host, '.ed-shead').hidden).toBe(true);
  });

  it('sets and clears the act and the label', () => {
    const { host, store } = setup();
    type(byPath(host, 'scenes/intro/act'), 'closing');
    expect(draftOf(store).scenes.intro.act).toBe('closing');
    type(byPath(host, 'scenes/intro/act'), '');
    expect('act' in draftOf(store).scenes.intro).toBe(false);
    type(byPath(host, 'scenes/intro/label'), 'Opener');
    expect(draftOf(store).scenes.intro.label).toBe('Opener');
    type(byPath(host, 'scenes/intro/label'), '');
    expect('label' in draftOf(store).scenes.intro).toBe(false);
  });

  it('changes the kind of scene', () => {
    const { host, store } = setup();
    pick(byPath<HTMLSelectElement>(host, 'scenes/intro/type'), 'end-card');
    expect(draftOf(store).scenes.intro.type).toBe('end-card');
  });

  it('keeps fades whole, between 0 and 60 frames, and removes them when cleared', () => {
    const { host, store } = setup();
    const fadeIn = byPath(host, 'scenes/intro/transition/in');
    const fadeOut = byPath(host, 'scenes/intro/transition/out');
    type(fadeIn, '12.6');
    expect((draftOf(store).scenes.intro as Record<string, any>).transition).toEqual({ in: 13 });
    type(fadeIn, '400');
    expect((draftOf(store).scenes.intro as Record<string, any>).transition).toEqual({ in: 60 });
    type(fadeOut, '-5');
    expect((draftOf(store).scenes.intro as Record<string, any>).transition).toEqual({ in: 60, out: 0 });
    type(fadeIn, '');
    type(fadeOut, '');
    expect('transition' in draftOf(store).scenes.intro).toBe(false);
  });

  it('renames a scene everywhere it is used and keeps its place', async () => {
    const draft = makeTemplate();
    draft.cuts[0].sequence[1].scene_for = { take: 'body' };
    const { host, store, ctx } = setup({ draft });
    click(sceneRow(host, 'body'));
    ctx.dialogs.prompt.mockResolvedValueOnce('main');
    click(qs(host, '.ed-rename'));
    await flush();
    const t = draftOf(store);
    expect(Object.keys(t.scenes)).toEqual(['intro', 'main']);
    expect(t.cuts[0].sequence[1].scene).toBe('main');
    expect(t.cuts[0].sequence[1].scene_for).toEqual({ take: 'main' });
    expect(t.cuts[1].sequence[0].scene).toBe('main');
    expect(qs(host, '.ed-shead-id').textContent).toBe('main');
  });

  it('refuses to rename onto an existing scene', async () => {
    const { host, store, ctx } = setup();
    ctx.dialogs.prompt.mockResolvedValueOnce('body');
    click(qs(host, '.ed-rename'));
    await flush();
    expect(ctx.toast).toHaveBeenCalledWith(expect.stringContaining('body'), 'error');
    expect(Object.keys(draftOf(store).scenes)).toEqual(['intro', 'body']);
  });

  it('keeps the name when the rename is dismissed or unchanged', async () => {
    const { host, store, ctx } = setup();
    click(qs(host, '.ed-rename'));
    await flush();
    ctx.dialogs.prompt.mockResolvedValueOnce('intro');
    click(qs(host, '.ed-rename'));
    await flush();
    expect(store.setDraft).not.toHaveBeenCalled();
  });

  it('writes the advanced JSON fields as the scene settings', () => {
    const { host, store } = setup();
    type(byPath<HTMLTextAreaElement>(host, 'scenes/intro/params'), '{"speed": "fast", "n": 3}');
    expect(draftOf(store).scenes.intro.params).toEqual({ speed: 'fast', n: 3 });
    type(byPath<HTMLTextAreaElement>(host, 'scenes/intro/layouts'), '{"9:16": {"n": 1}}');
    expect((draftOf(store).scenes.intro as Record<string, any>).layouts).toEqual({ '9:16': { n: 1 } });
  });

  it('removes the settings when the JSON is an empty object or blank', () => {
    const draft = makeTemplate();
    draft.scenes.intro.params = { speed: 'fast' };
    const { host, store } = setup({ draft });
    type(byPath<HTMLTextAreaElement>(host, 'scenes/intro/params'), '{}');
    expect('params' in draftOf(store).scenes.intro).toBe(false);
  });

  it('refuses invalid JSON and arrays, shows why, and leaves the scene alone', () => {
    const { host, store } = setup();
    const area = byPath<HTMLTextAreaElement>(host, 'scenes/intro/params');
    type(area, '{"speed": ');
    expect(area.classList.contains('is-invalid')).toBe(true);
    type(area, '[1, 2]');
    expect(area.classList.contains('is-invalid')).toBe(true);
    type(area, '"text"');
    expect(area.classList.contains('is-invalid')).toBe(true);
    expect(store.setDraft).not.toHaveBeenCalled();
    type(area, '{"ok": true}');
    expect(area.classList.contains('is-invalid')).toBe(false);
    expect(draftOf(store).scenes.intro.params).toEqual({ ok: true });
  });

  it('disables scene fields on a built-in template', () => {
    const { host } = setup({ draft: makeTemplate({ origin: 'builtin' }) });
    expect(byPath(host, 'scenes/intro/act').disabled).toBe(true);
    expect(byPath<HTMLTextAreaElement>(host, 'scenes/intro/params').disabled).toBe(true);
    expect(qs<HTMLButtonElement>(host, '.ed-rename').disabled).toBe(true);
  });
});

describe('editor scene settings', () => {
  const speedFast = (host: HTMLElement): HTMLElement => qs(host, '.pc[data-type="logo-sting"] .pc-seg [data-v=fast]');
  const speedCalm = (host: HTMLElement): HTMLElement => qs(host, '.pc[data-type="logo-sting"] .pc-seg [data-v=calm]');

  it('builds the settings panel for a scene type that has settings', async () => {
    const { host } = setup();
    await flush();
    expect(qs(host, '.pc[data-type="logo-sting"]').hidden).toBe(false);
    expect(qs(host, '.ed-params-empty').hidden).toBe(true);
  });

  it('says there are no settings for a scene type without any', async () => {
    const { host } = setup();
    await flush();
    click(sceneRow(host, 'body'));
    expect(qs(host, '.ed-params-empty').hidden).toBe(false);
    expect(qs(host, '.pc[data-type="logo-sting"]').hidden).toBe(true);
  });

  it('points to the Advanced JSON when the engine sent no settings catalogue', async () => {
    const { host } = setup({ scenes: 'fail' });
    await flush();
    expect(qs(host, '.ed-params-empty').hidden).toBe(false);
    expect(qs(host, '.ed-params-empty span').textContent).toContain('Advanced');
    expect(qsa(host, '.pc')).toHaveLength(0);
  });

  it('asks for the settings catalogue again when shown after a failure', async () => {
    const { handle, ctx } = setup({ scenes: 'fail' });
    await flush();
    const calls = (): number => ctx.client.get.mock.calls.filter((c) => c[0] === '/api/scene-params').length;
    const before = calls();
    handle.shown?.();
    await flush();
    expect(calls()).toBe(before + 1);
  });

  it('treats an empty reply as a catalogue with no settings and does not ask again', async () => {
    const { host, handle, ctx } = setup({ scenes: 'none' });
    await flush();
    expect(qsa(host, '.pc')).toHaveLength(0);
    const calls = (): number => ctx.client.get.mock.calls.filter((c) => c[0] === '/api/scene-params').length;
    const before = calls();
    handle.shown?.();
    await flush();
    expect(calls()).toBe(before);
  });

  it('writes a changed setting to the scene settings', async () => {
    const { host, store } = setup();
    await flush();
    click(speedFast(host));
    expect(draftOf(store).scenes.intro.params).toEqual({ speed: 'fast' });
  });

  it('drops the setting and then the whole settings object when set back to the default', async () => {
    const { host, store } = setup();
    await flush();
    click(speedFast(host));
    click(speedCalm(host));
    expect('params' in draftOf(store).scenes.intro).toBe(false);
  });

  it('writes to the layout of the current aspect when editing one aspect only', async () => {
    const { host, store } = setup();
    await flush();
    const only = qs<HTMLInputElement>(host, '.ed-aspectonly input');
    only.checked = true;
    only.dispatchEvent(new Event('change', { bubbles: true }));
    click(speedFast(host));
    const scene = draftOf(store).scenes.intro as Record<string, any>;
    expect(scene.layouts).toEqual({ '16:9': { speed: 'fast' } });
    expect('params' in scene).toBe(false);
  });

  it('removes the aspect layout again when its last setting returns to the scene value', async () => {
    const { host, store } = setup();
    await flush();
    const only = qs<HTMLInputElement>(host, '.ed-aspectonly input');
    only.checked = true;
    only.dispatchEvent(new Event('change', { bubbles: true }));
    click(speedFast(host));
    click(speedCalm(host));
    expect('layouts' in draftOf(store).scenes.intro).toBe(false);
  });

  it('resets a group back to its defaults', async () => {
    const draft = makeTemplate();
    draft.scenes.intro.params = { speed: 'fast', other: 1 };
    const { host, store } = setup({ draft });
    await flush();
    click(qs(host, '.pc[data-type="logo-sting"] .pc-greset'));
    expect(draftOf(store).scenes.intro.params).toEqual({ other: 1 });
  });
});

describe('editor steps', () => {
  const stepPath = (leaf: string, i = 0): string => `cuts/c15/sequence/${i}/${leaf}`;

  it('adds a step that plays the first scene and selects it', () => {
    const { host, store } = setup();
    click(qs(host, '.ed-addstep'));
    expect(draftOf(store).cuts[0].sequence).toHaveLength(3);
    expect(draftOf(store).cuts[0].sequence[2]).toEqual({ scene: 'intro', timing: { fill: 1 } });
    expect(visiblePane(host)).toEqual(['step']);
    expect(byPath<HTMLSelectElement>(host, stepPath('scene', 2)).value).toBe('intro');
  });

  it('lists a lane for each step in the timeline', () => {
    const { host } = setup();
    expect(qsa(host, '.ed-lane .ed-lane-text').map((n) => n.textContent)).toEqual(['1. intro', '2. body']);
  });

  it('moves a step later and earlier', () => {
    const { host, store } = setup();
    tabTo(host, 'step');
    click(qs(host, '.ed-st-down'));
    expect(draftOf(store).cuts[0].sequence.map((s) => s.scene)).toEqual(['body', 'intro']);
    expect(byPath<HTMLSelectElement>(host, stepPath('scene', 1)).value).toBe('intro');
    click(qs(host, '.ed-st-up'));
    expect(draftOf(store).cuts[0].sequence.map((s) => s.scene)).toEqual(['intro', 'body']);
  });

  it('disables moving the first step up and the last step down', () => {
    const { host } = setup();
    expect(qs<HTMLButtonElement>(host, '.ed-st-up').disabled).toBe(true);
    click(qs(host, '.ed-addstep'));
    expect(qs<HTMLButtonElement>(host, '.ed-st-down').disabled).toBe(true);
    expect(qs<HTMLButtonElement>(host, '.ed-st-up').disabled).toBe(false);
  });

  it('duplicates a step after itself with an independent copy', () => {
    const { host, store } = setup();
    click(qs(host, '.ed-st-dup'));
    const seq = draftOf(store).cuts[0].sequence;
    expect(seq.map((s) => s.scene)).toEqual(['intro', 'intro', 'body']);
    expect(seq[1]).toEqual(seq[0]);
    expect(seq[1]).not.toBe(seq[0]);
  });

  it('deletes a step and shows the one that remains', () => {
    const { host, store } = setup();
    click(qs(host, '.ed-st-del'));
    expect(draftOf(store).cuts[0].sequence.map((s) => s.scene)).toEqual(['body']);
    expect(byPath<HTMLSelectElement>(host, stepPath('scene', 0)).value).toBe('body');
  });

  it('selects the step before the deleted last step', () => {
    const { host, store } = setup();
    click(qs(host, '.ed-addstep'));
    pick(byPath<HTMLSelectElement>(host, stepPath('scene', 2)), 'body');
    click(qs(host, '.ed-st-del'));
    expect(draftOf(store).cuts[0].sequence.map((s) => s.scene)).toEqual(['intro', 'body']);
    expect(host.querySelector(`[data-path="${stepPath('scene', 1)}"]`)).not.toBeNull();
    expect(host.querySelector(`[data-path="${stepPath('scene', 0)}"]`)).toBeNull();
  });

  it('refuses to delete the only step of a cut', () => {
    const { host, store, ctx } = setup({ selection: { cut: 'c30' } });
    click(qs(host, '.ed-st-del'));
    expect(draftOf(store).cuts[1].sequence).toHaveLength(1);
    expect(ctx.toast).toHaveBeenCalledWith(expect.any(String), 'error');
  });

  it('changes the scene of a step', () => {
    const { host, store } = setup();
    pick(byPath<HTMLSelectElement>(host, stepPath('scene')), 'body');
    expect(draftOf(store).cuts[0].sequence[0].scene).toBe('body');
  });

  it('switches between bars, fill and fit timing', () => {
    const { host, store } = setup();
    const mode = (v: string): void => click(qs(host, `.ed-timing-mode [data-v=${v}]`));
    mode('fill');
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ fill: 1 });
    mode('bars');
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ bars: 2 });
    mode('fit');
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ fit: 'item' });
    expect(qs<HTMLInputElement>(host, '.ed-timing-n').hidden).toBe(true);
  });

  it('keeps bars whole and at least one', () => {
    const { host, store } = setup();
    const n = byPath(host, stepPath('timing'));
    type(n, '3.6');
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ bars: 4 });
    type(n, '0.2');
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ bars: 1 });
    type(n, 'many');
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ bars: 1 });
  });

  it('keeps a fill weight of at least a tenth', () => {
    const { host, store } = setup();
    click(qs(host, '.ed-timing-mode [data-v=fill]'));
    const n = byPath(host, stepPath('timing'));
    type(n, '2.5');
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ fill: 2.5 });
    type(n, '0.01');
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ fill: 0.1 });
  });

  it('starts a step at a marker with an offset and clears both with the marker', () => {
    const { host, store } = setup();
    const marker = byPath<HTMLSelectElement>(host, stepPath('start_at'));
    expect(Array.from(marker.options).map((o) => o.value)).toEqual(['', 'drop']);
    pick(marker, 'drop');
    expect(draftOf(store).cuts[0].sequence[0].start_at).toEqual({ marker: 'drop' });
    type(byPath(host, stepPath('start_at/offset_bars')), '1.5');
    expect(draftOf(store).cuts[0].sequence[0].start_at).toEqual({ marker: 'drop', offset_bars: 1.5 });
    pick(marker, 'drop');
    type(byPath(host, stepPath('start_at/offset_bars')), '');
    expect(draftOf(store).cuts[0].sequence[0].start_at).toEqual({ marker: 'drop' });
    pick(marker, '');
    expect('start_at' in draftOf(store).cuts[0].sequence[0]).toBe(false);
  });

  it('ignores an offset when there is no marker', () => {
    const { host, store } = setup();
    type(byPath(host, stepPath('start_at/offset_bars')), '2');
    expect('start_at' in draftOf(store).cuts[0].sequence[0]).toBe(false);
  });

  it('offers the markers of the catalogue and of the kit beds', () => {
    const kit = makeKit();
    kit.music = [{ id: 't', asset: 'a', bpm: 100, beds: { c15: { seconds: 15, markers: { chorus: 4, drop: 8 } } } }];
    const { host } = setup({ kit });
    const marker = byPath<HTMLSelectElement>(host, stepPath('start_at'));
    expect(Array.from(marker.options).map((o) => o.value)).toEqual(['', 'chorus', 'drop']);
  });

  it('repeats a step for each feature, and clears the repeat settings when switched off', () => {
    const { host, store } = setup();
    const each = byPath<HTMLSelectElement>(host, stepPath('each'));
    pick(each, 'info.features');
    expect(draftOf(store).cuts[0].sequence[0].each).toBe('info.features');
    click(qs(host, '.ed-timing-mode [data-v=fit]'));
    type(byPath(host, stepPath('limit')), '3');
    type(byPath(host, stepPath('per_item/ideal')), '2');
    type(byPath(host, stepPath('skip')), 'old');
    pick(byPath<HTMLSelectElement>(host, stepPath('scene_for/take')), 'body');
    const step = draftOf(store).cuts[0].sequence[0];
    expect(step.limit).toBe(3);
    expect(step.per_item).toEqual({ ideal: 2 });
    expect(step.scene_for).toEqual({ take: 'body' });
    pick(each, '');
    const after = draftOf(store).cuts[0].sequence[0] as Record<string, unknown>;
    expect(['each', 'scene_for', 'per_item', 'limit', 'skip'].some((k) => k in after)).toBe(false);
    expect(after.timing).toEqual({ fill: 1 });
  });

  it('shows the repeat fields only when they apply', () => {
    const { host } = setup();
    const perItem = qs(host, '.ed-triple');
    const sceneFor = qs(host, '.ed-scenefor');
    expect(perItem.hidden).toBe(true);
    expect(sceneFor.hidden).toBe(true);
    pick(byPath<HTMLSelectElement>(host, stepPath('each')), 'info.claims');
    expect(perItem.hidden).toBe(false);
    expect(sceneFor.hidden).toBe(true);
    pick(byPath<HTMLSelectElement>(host, stepPath('each')), 'info.features');
    expect(sceneFor.hidden).toBe(false);
  });

  it('rounds per item numbers and removes them when cleared', () => {
    const { host, store } = setup();
    pick(byPath<HTMLSelectElement>(host, stepPath('each')), 'info.claims');
    type(byPath(host, stepPath('per_item/ideal')), '2.6');
    type(byPath(host, stepPath('per_item/min')), '1');
    expect(draftOf(store).cuts[0].sequence[0].per_item).toEqual({ ideal: 3, min: 1 });
    type(byPath(host, stepPath('per_item/ideal')), '');
    type(byPath(host, stepPath('per_item/min')), '');
    expect('per_item' in draftOf(store).cuts[0].sequence[0]).toBe(false);
  });

  it('keeps the limit at one or more and removes it when blank', () => {
    const { host, store } = setup();
    type(byPath(host, stepPath('limit')), '0');
    expect(draftOf(store).cuts[0].sequence[0].limit).toBe(1);
    type(byPath(host, stepPath('limit')), '');
    expect('limit' in draftOf(store).cuts[0].sequence[0]).toBe(false);
  });

  it('turns a comma list into the skipped claim ids', () => {
    const { host, store } = setup();
    type(byPath(host, stepPath('skip')), ' a, b ,, c');
    expect(draftOf(store).cuts[0].sequence[0].skip).toEqual(['a', 'b', 'c']);
    type(byPath(host, stepPath('skip')), '');
    expect('skip' in draftOf(store).cuts[0].sequence[0]).toBe(false);
  });

  it('drops the required role when a step stops being optional', () => {
    const { host, store } = setup();
    const optional = qs<HTMLInputElement>(qs(host, '.ed-switch'), 'input');
    optional.checked = true;
    optional.dispatchEvent(new Event('change', { bubbles: true }));
    type(byPath(host, stepPath('requires')), 'logo');
    expect(draftOf(store).cuts[0].sequence[0]).toMatchObject({ optional: true, requires: 'logo' });
    optional.checked = false;
    optional.dispatchEvent(new Event('change', { bubbles: true }));
    const step = draftOf(store).cuts[0].sequence[0] as Record<string, unknown>;
    expect('optional' in step).toBe(false);
    expect('requires' in step).toBe(false);
  });

  it('leaves everything alone on a built-in template', () => {
    const { host, store } = setup({ draft: makeTemplate({ origin: 'builtin' }) });
    expect(qs<HTMLButtonElement>(host, '.ed-st-dup').disabled).toBe(true);
    expect(byPath<HTMLSelectElement>(host, stepPath('scene')).disabled).toBe(true);
    click(qs(host, '.ed-st-dup'));
    click(qs(host, '.ed-addstep'));
    pick(byPath<HTMLSelectElement>(host, stepPath('scene')), 'body');
    expect(store.setDraft).not.toHaveBeenCalled();
  });
});

describe('editor slots', () => {
  it('shows a row for every slot the scene type has or the scene fills', () => {
    const { host } = setup();
    expect(qsa(host, '.ed-slot').map((n) => n.dataset.key)).toEqual(['logo', 'caption']);
    expect(slotRow(host, 'caption').classList.contains('is-empty')).toBe(true);
    expect(slotRow(host, 'logo').classList.contains('is-empty')).toBe(false);
  });

  it('includes slots a scene fills that its type does not list', () => {
    const draft = makeTemplate();
    draft.scenes.intro.slots = { logo: { role: 'logo' }, extra: { text: 'hi' } } as never;
    const { host } = setup({ draft });
    expect(qsa(host, '.ed-slot').map((n) => n.dataset.key)).toEqual(['logo', 'caption', 'extra']);
  });

  it('converts a kit text slot to wording with the current text', () => {
    const { host, store } = setup();
    click(sceneRow(host, 'body'));
    click(qs(slotRow(host, 'title'), '.ed-slot-kind [data-v=text]'));
    expect(draftOf(store).scenes.body.slots).toEqual({ title: { text: 'Acme' } });
    expect(qs<HTMLInputElement>(slotRow(host, 'title'), '.ed-slot-text').value).toBe('Acme');
  });

  it('converts wording to a kit text slot, guessing a copy line by name', () => {
    const kit = makeKit();
    kit.info.copy = { title: 'Big title' };
    const draft = makeTemplate();
    draft.scenes.body.slots = { title: { text: 'Hello' } } as never;
    const { host, store } = setup({ kit, draft });
    click(sceneRow(host, 'body'));
    click(qs(slotRow(host, 'title'), '.ed-slot-kind [data-v=from]'));
    expect(draftOf(store).scenes.body.slots).toEqual({ title: { from: 'info.copy.title', fallback: 'Hello' } });
  });

  it('falls back to the product name when no copy line matches', () => {
    const draft = makeTemplate();
    draft.scenes.body.slots = { title: { text: '' } } as never;
    const { host, store } = setup({ draft });
    click(sceneRow(host, 'body'));
    click(qs(slotRow(host, 'title'), '.ed-slot-kind [data-v=from]'));
    expect(draftOf(store).scenes.body.slots).toEqual({ title: { from: 'info.product.name' } });
  });

  it('converts a slot to the first claim that is not cut', () => {
    const { host, store } = setup();
    click(sceneRow(host, 'body'));
    click(qs(slotRow(host, 'title'), '.ed-slot-kind [data-v=claim]'));
    expect(draftOf(store).scenes.body.slots).toEqual({ title: { claim: 'fast' } });
  });

  it('uses the per item claim when the kit has no usable claim', () => {
    const kit = makeKit();
    kit.info.claims = kit.info.claims.filter((c) => c.status === 'cut');
    const { host, store } = setup({ kit });
    click(sceneRow(host, 'body'));
    click(qs(slotRow(host, 'title'), '.ed-slot-kind [data-v=claim]'));
    expect(draftOf(store).scenes.body.slots).toEqual({ title: { claim: 'item.claim' } });
  });

  it('turns a claim slot back into the claim sentence as wording', () => {
    const draft = makeTemplate();
    draft.scenes.body.slots = { title: { claim: 'free' } } as never;
    const { host, store } = setup({ draft });
    click(sceneRow(host, 'body'));
    click(qs(slotRow(host, 'title'), '.ed-slot-kind [data-v=text]'));
    expect(draftOf(store).scenes.body.slots).toEqual({ title: { text: 'It is free' } });
  });

  it('edits wording and the fallback text', () => {
    const draft = makeTemplate();
    draft.scenes.body.slots = { title: { text: 'Hello' } } as never;
    const { host, store } = setup({ draft });
    click(sceneRow(host, 'body'));
    type(qs<HTMLInputElement>(slotRow(host, 'title'), '.ed-slot-text'), 'Hello again');
    expect(draftOf(store).scenes.body.slots).toEqual({ title: { text: 'Hello again' } });
    click(qs(slotRow(host, 'title'), '.ed-slot-kind [data-v=from]'));
    type(qs<HTMLInputElement>(slotRow(host, 'title'), '.ed-slot-fb'), 'Plan B');
    expect((draftOf(store).scenes.body.slots as Record<string, any>).title.fallback).toBe('Plan B');
    type(qs<HTMLInputElement>(slotRow(host, 'title'), '.ed-slot-fb'), '');
    expect('fallback' in (draftOf(store).scenes.body.slots as Record<string, any>).title).toBe(false);
  });

  it('explains a kit text slot the kit cannot fill', () => {
    const draft = makeTemplate();
    draft.scenes.body.slots = { title: { from: 'info.product.repository', fallback: 'none yet' } } as never;
    const { host } = setup({ draft });
    click(sceneRow(host, 'body'));
    const say = qs(slotRow(host, 'title'), '.ed-slot-say');
    expect(say.classList.contains('is-missing')).toBe(true);
    expect(say.textContent).toContain('none yet');
  });

  it('shows the kit value a slot will take', () => {
    const { host } = setup();
    click(sceneRow(host, 'body'));
    const say = qs(slotRow(host, 'title'), '.ed-slot-say');
    expect(say.textContent).toBe('Acme');
    expect(say.classList.contains('is-missing')).toBe(false);
  });

  it('flags a claim slot whose claim is not in the kit', () => {
    const draft = makeTemplate();
    draft.scenes.body.slots = { title: { claim: 'ghost' } } as never;
    const { host } = setup({ draft });
    click(sceneRow(host, 'body'));
    expect(qs(slotRow(host, 'title'), '.ed-slot-say').classList.contains('is-missing')).toBe(true);
  });

  it('clears a slot and removes the slots object when none remain', () => {
    const { host, store } = setup();
    click(qs(slotRow(host, 'logo'), '.ed-slot-clear'));
    expect('slots' in draftOf(store).scenes.intro).toBe(false);
  });

  it('cannot clear an empty slot', () => {
    const { host } = setup();
    expect(qs<HTMLButtonElement>(slotRow(host, 'caption'), '.ed-slot-clear').disabled).toBe(true);
  });

  it('counts the assets an asset slot will use', () => {
    const draft = makeTemplate();
    draft.scenes.intro.slots = { logo: { role: 'features.take', many: true } } as never;
    const { host } = setup({ draft });
    expect(qs(slotRow(host, 'logo'), '.ed-pick-sub').textContent).toContain('2');
    expect(qsa(slotRow(host, 'logo'), '.ed-thumb')).toHaveLength(2);
  });

  it('uses only the first asset of a role unless asked for every one', () => {
    const kit = makeKit();
    kit.assets.push({ id: 'logo-2', kind: 'logo', path: 'l2.svg', licence: 'CC0', role: 'logo' }, { id: 'logo-3', kind: 'logo', path: 'l3.svg', licence: 'CC0', role: 'logo' });
    const { host, store } = setup({ kit });
    expect(qsa(slotRow(host, 'logo'), '.ed-thumb')).toHaveLength(1);
    const many = qs<HTMLInputElement>(qs(slotRow(host, 'logo'), '.ed-slot-many'), 'input');
    many.checked = true;
    many.dispatchEvent(new Event('change', { bubbles: true }));
    expect(draftOf(store).scenes.intro.slots).toEqual({ logo: { role: 'logo', many: true } });
    expect(qsa(slotRow(host, 'logo'), '.ed-thumb')).toHaveLength(2);
  });

  it('notes when the kit has no asset with the slot role', () => {
    const { host } = setup();
    expect(qs(slotRow(host, 'logo'), '.ed-slot-note').hidden).toBe(false);
    expect(qs(slotRow(host, 'logo'), '.ed-slot-note').textContent).toContain('logo');
  });

  it('sets and clears a fallback role', () => {
    const { host, store } = setup();
    const sel = qs<HTMLSelectElement>(slotRow(host, 'logo'), '.ed-slot-fbrole select');
    expect(Array.from(sel.options).map((o) => o.value)).not.toContain('logo');
    pick(sel, 'backdrop');
    expect(draftOf(store).scenes.intro.slots).toEqual({ logo: { role: 'logo', fallback_role: 'backdrop' } });
    pick(qs<HTMLSelectElement>(slotRow(host, 'logo'), '.ed-slot-fbrole select'), '');
    expect(draftOf(store).scenes.intro.slots).toEqual({ logo: { role: 'logo' } });
  });

  it('opens the role menu for an asset slot and keeps the other binding fields', () => {
    const { host, store, ctx } = setup();
    click(qs(slotRow(host, 'logo'), '.ed-pick'));
    const items = ctx.popup.below.mock.calls[0][1] as Array<any>;
    const labels = items.filter((i) => typeof i !== 'string').map((i) => i.label as string);
    expect(labels.length).toBeGreaterThan(3);
    const roleIndex = items.findIndex((i) => i && i.checked === true);
    expect(roleIndex).toBeGreaterThanOrEqual(0);
    const other = items.find((i) => i && typeof i !== 'string' && i.hint === 'per item');
    other.run();
    expect(draftOf(store).scenes.intro.slots).toEqual({ logo: { role: 'item.take' } });
  });

  it('marks every feature take as all of them when picked from the menu', () => {
    const { host, store, ctx } = setup();
    click(qs(slotRow(host, 'logo'), '.ed-pick'));
    const items = ctx.popup.below.mock.calls[0][1] as Array<any>;
    const features = items.find((i) => i && typeof i !== 'string' && i.hint?.includes('2'));
    features.run();
    expect(draftOf(store).scenes.intro.slots).toEqual({ logo: { role: 'features.take', many: true } });
  });

  it('lists the kit text paths for a text slot menu and picks one', () => {
    const { host, store, ctx } = setup();
    click(sceneRow(host, 'body'));
    click(qs(slotRow(host, 'title'), '.ed-pick'));
    const items = ctx.popup.below.mock.calls[0][1] as Array<any>;
    const choices = items.filter((i) => i && typeof i !== 'string' && !i.label.startsWith('Leave'));
    const url = choices.find((i) => i.hint === 'acme.test' || i.hint === 'https://acme.test/');
    expect(url).toBeTruthy();
    url.run();
    expect((draftOf(store).scenes.body.slots as Record<string, any>).title).toEqual({ from: 'info.product.url' });
    const clear = items[items.length - 1];
    clear.run();
    expect('slots' in draftOf(store).scenes.body).toBe(false);
  });

  it('disables claim choices that are cut in the claim menu', () => {
    const draft = makeTemplate();
    draft.scenes.body.slots = { title: { claim: 'fast' } } as never;
    const { host, ctx } = setup({ draft });
    click(sceneRow(host, 'body'));
    click(qs(slotRow(host, 'title'), '.ed-pick'));
    const items = ctx.popup.below.mock.calls[0][1] as Array<any>;
    const cut = items.find((i) => i && typeof i !== 'string' && i.hint === 'old, cut');
    expect(cut.enabled).toBe(false);
    const fast = items.find((i) => i && typeof i !== 'string' && i.hint === 'fast');
    expect(fast.checked).toBe(true);
  });

  it('opens the Info page from a feature take slot', () => {
    const draft = makeTemplate();
    draft.scenes.intro.slots = { logo: { role: 'features.take' } } as never;
    const { host, ctx } = setup({ draft });
    click(qs(slotRow(host, 'logo'), '.ed-slot-info'));
    expect(ctx.go).toHaveBeenCalledWith('info');
  });

  it('disables slot controls on a built-in template', () => {
    const { host, store } = setup({ draft: makeTemplate({ origin: 'builtin' }) });
    expect(qs<HTMLButtonElement>(slotRow(host, 'logo'), '.ed-pick').disabled).toBe(true);
    click(qs(slotRow(host, 'logo'), '.ed-slot-clear'));
    expect(store.setDraft).not.toHaveBeenCalled();
  });
});

describe('editor timeline and preview', () => {
  const fakeSetup = (o: Opts = {}) => {
    vi.useFakeTimers();
    const s = setup(o);
    s.ctx.client.post.mockImplementation((async (url: string) => (url === '/api/builds' ? DRY : { id: 'job-1' })) as never);
    s.store.jobs.wait.mockResolvedValue({ state: 'done', result: { key: 'k', frames: 300 } } as never);
    return s;
  };

  it('measures nothing while the panel is hidden', async () => {
    const { ctx } = fakeSetup();
    await vi.advanceTimersByTimeAsync(5000);
    expect(ctx.client.post).not.toHaveBeenCalled();
  });

  it('measures the draft with a dry build once shown', async () => {
    const { ctx, handle, store } = fakeSetup();
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    const call = ctx.client.post.mock.calls.find((c) => c[0] === '/api/builds');
    expect(call).toBeTruthy();
    expect(call?.[1]).toMatchObject({ kit: 'acme', cut: 'c15', aspect: '16:9', dry: true });
    expect((call?.[1] as { document: Template }).document).toEqual(draftOf(store));
  });

  it('sends the music track only when its bed covers the cut', async () => {
    const kit = makeKit();
    kit.music = [{ id: 'song', asset: 'a', bpm: 120, beds: { c15: { seconds: 15, markers: {} } } }];
    const { ctx, handle } = fakeSetup({ kit, selection: { track: 'song' } });
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    expect(ctx.client.post.mock.calls.find((c) => c[0] === '/api/builds')?.[1]).toMatchObject({ track: 'song' });
  });

  it('leaves the track out when the bed does not cover the cut', async () => {
    const kit = makeKit();
    kit.music = [{ id: 'song', asset: 'a', bpm: 120, beds: { c30: { seconds: 30, markers: {} } } }];
    const { ctx, handle } = fakeSetup({ kit, selection: { track: 'song' } });
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    expect((ctx.client.post.mock.calls.find((c) => c[0] === '/api/builds')?.[1] as Record<string, unknown>).track).toBeUndefined();
  });

  it('does not measure a draft with problems', async () => {
    const { ctx, handle } = fakeSetup({ validation: ['name: required'] });
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(2000);
    expect(ctx.client.post).not.toHaveBeenCalled();
  });

  it('does not measure without a kit', async () => {
    const { ctx, handle } = fakeSetup({ kit: null });
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(2000);
    expect(ctx.client.post).not.toHaveBeenCalled();
  });

  it('does not measure when the selected cut is not in the draft', async () => {
    const { ctx, handle } = fakeSetup({ selection: { cut: 'gone' } });
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(2000);
    expect(ctx.client.post.mock.calls.filter((c) => c[0] === '/api/builds')).toHaveLength(0);
  });

  it('shows the measured length and the lane bars', async () => {
    const { host, handle } = fakeSetup();
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    const status = qs(host, '.ed-tl-status').textContent ?? '';
    expect(status).toContain('10.0');
    expect(status).toContain('300');
    const spans = qsa(host, '.ed-lane').map((l) => qsa(l, '.ed-bar span').map((s) => s.textContent));
    expect(spans).toEqual([['intro'], ['body']]);
  });

  it('draws a pin for each marker the build reports', async () => {
    const { host, handle } = fakeSetup();
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    expect(qsa(host, '.ed-pin b').map((b) => b.textContent)).toEqual(['drop']);
  });

  it('measures again only when the draft changes', async () => {
    const { ctx, handle, store, host } = fakeSetup();
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    const builds = (): number => ctx.client.post.mock.calls.filter((c) => c[0] === '/api/builds').length;
    expect(builds()).toBe(1);
    store.set({}, 'selection');
    await vi.advanceTimersByTimeAsync(2000);
    expect(builds()).toBe(1);
    type(byPath(host, 'name'), 'Another');
    await vi.advanceTimersByTimeAsync(2000);
    expect(builds()).toBe(2);
  });

  it('shows the first line of a measuring error and keeps the older lanes', async () => {
    const { ctx, handle, host } = fakeSetup();
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    ctx.client.post.mockImplementation((async (url: string) => {
      if (url === '/api/builds') throw new Error('scene body failed\nstack line');
      return { id: 'j' };
    }) as never);
    type(byPath(host, 'name'), 'Changed');
    await vi.advanceTimersByTimeAsync(1000);
    const status = qs(host, '.ed-tl-status');
    expect(status.textContent).toBe('scene body failed');
    expect(status.classList.contains('is-error')).toBe(true);
    expect(qsa(host, '.ed-bar')).toHaveLength(2);
  });

  it('builds the preview after the quiet delay and loads it into the player', async () => {
    const { ctx, handle, player, store } = fakeSetup();
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    expect(ctx.client.post.mock.calls.some((c) => c[0] === '/api/preview')).toBe(false);
    await vi.advanceTimersByTimeAsync(500);
    expect(ctx.client.post.mock.calls.some((c) => c[0] === '/api/preview')).toBe(true);
    expect(store.jobs.wait).toHaveBeenCalledWith('job-1', expect.any(Function));
    expect(player.load).toHaveBeenCalledWith({ key: 'k', frames: 300 });
    expect(player.setBusy).toHaveBeenLastCalledWith(false);
  });

  it('shows the job error in the player when the preview fails', async () => {
    const { handle, player, store, host } = fakeSetup();
    store.jobs.wait.mockResolvedValue({ state: 'error', error: 'render failed', message: '', result: null } as never);
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(1000);
    expect(player.setError).toHaveBeenCalledWith('render failed');
    expect(player.load).not.toHaveBeenCalled();
    expect(qs(host, '.ed-preview-state').textContent).toBe('Not built');
  });

  it('shows a request failure in the player and retries on the next change', async () => {
    const { ctx, handle, player, host } = fakeSetup();
    ctx.client.post.mockImplementation((async (url: string) => {
      if (url === '/api/preview') throw new Error('engine away');
      return DRY;
    }) as never);
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(1000);
    expect(player.setError).toHaveBeenCalledWith('engine away');
    ctx.client.post.mockImplementation((async (url: string) => (url === '/api/builds' ? DRY : { id: 'j2' })) as never);
    handle.shown?.();
    await vi.advanceTimersByTimeAsync(1000);
    expect(player.load).toHaveBeenCalledTimes(1);
    expect(qs(host, '.ed-preview-state').textContent).not.toBe('Not built');
  });

  it('stops building after it is hidden and pauses a playing player', async () => {
    const { ctx, handle, player } = fakeSetup();
    player.playing = () => true;
    handle.shown?.();
    handle.hidden?.();
    await vi.advanceTimersByTimeAsync(3000);
    expect(ctx.client.post).not.toHaveBeenCalled();
    expect(player.pause).toHaveBeenCalled();
  });

  it('disposes the player and stops listening to the store', () => {
    const { handle, player, store, host } = fakeSetup();
    handle.dispose?.();
    expect(player.dispose).toHaveBeenCalled();
    store.set({ templateDraft: makeTemplate({ name: 'After dispose' }) }, 'draft');
    expect(qs(host, '.ed-name').textContent).toBe('Mine');
  });

  it('selects a step and seeks when a lane is pressed', () => {
    const { host, player } = fakeSetup();
    qs(qsa(host, '.ed-lane')[1], '.ed-lane-track').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 0 }));
    expect(visiblePane(host)).toEqual(['step']);
    expect(byPath<HTMLSelectElement>(host, 'cuts/c15/sequence/1/scene').value).toBe('body');
    expect(player.seek).toHaveBeenCalled();
    expect(qsa(host, '.ed-lane')[1].classList.contains('is-selected')).toBe(true);
  });

  it('seeks from the ruler across the track', () => {
    const { host, player } = fakeSetup();
    const rect = { left: 100, width: 400, top: 0, right: 500, bottom: 10, height: 10, x: 100, y: 0, toJSON: () => ({}) };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect as DOMRect);
    (HTMLElement.prototype as any).setPointerCapture = () => undefined;
    qs(host, '.ed-tl-ruler').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 300 }));
    expect(player.seek).toHaveBeenCalledWith(225);
  });

  it('clamps a ruler seek to the ends of the timeline', () => {
    const { host, player } = fakeSetup();
    const rect = { left: 100, width: 400, top: 0, right: 500, bottom: 10, height: 10, x: 100, y: 0, toJSON: () => ({}) };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect as DOMRect);
    (HTMLElement.prototype as any).setPointerCapture = () => undefined;
    qs(host, '.ed-tl-ruler').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 9000 }));
    qs(host, '.ed-tl-ruler').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: -50 }));
    expect(player.seek.mock.calls.map((c) => c[0])).toEqual([450, 0]);
  });
});

describe('editor timing handles', () => {
  const drag = async (host: HTMLElement, lane: number, dx: number): Promise<void> => {
    const rect = { left: 0, width: 600, top: 0, right: 600, bottom: 10, height: 10, x: 0, y: 0, toJSON: () => ({}) };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect as DOMRect);
    (HTMLElement.prototype as any).setPointerCapture = () => undefined;
    const handle = qs(qsa(host, '.ed-lane')[lane], '.ed-lane-handle');
    handle.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 100 }));
    handle.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 100 + dx }));
    handle.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 100 + dx }));
  };

  const measured = async (o: Opts = {}) => {
    vi.useFakeTimers();
    const s = setup(o);
    s.ctx.client.post.mockImplementation((async (url: string) => (url === '/api/builds' ? DRY : { id: 'j' })) as never);
    s.handle.shown?.();
    await vi.advanceTimersByTimeAsync(500);
    return s;
  };

  it('changes the bars of a step by dragging its end', async () => {
    const { host, store } = await measured();
    await drag(host, 0, 120);
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ bars: 3 });
  });

  it('shortens the bars but never below one', async () => {
    const { host, store } = await measured();
    await drag(host, 0, -590);
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ bars: 1 });
  });

  it('scales the fill weight of a step by the dragged length', async () => {
    const { host, store } = await measured();
    await drag(host, 1, 180);
    expect(draftOf(store).cuts[0].sequence[1].timing).toEqual({ fill: 1.5 });
  });

  it('changes nothing for a drag that does not move', async () => {
    const { host, store } = await measured();
    await drag(host, 0, 0);
    expect(store.setDraft).not.toHaveBeenCalled();
  });

  it('explains that a fit step takes its time from the items', async () => {
    const draft = makeTemplate();
    draft.cuts[0].sequence[1] = { scene: 'body', timing: { fit: 'item' } };
    const { host, ctx, store } = await measured({ draft });
    await drag(host, 1, 100);
    expect(ctx.toast).toHaveBeenCalledWith(expect.any(String), 'info');
    expect(store.setDraft).not.toHaveBeenCalled();
  });

  it('does not drag on a built-in template', async () => {
    const { host, store } = await measured({ draft: makeTemplate({ origin: 'builtin' }) });
    await drag(host, 0, 120);
    expect(store.setDraft).not.toHaveBeenCalled();
  });

  it('measures a bar from the default two seconds when there is no track', async () => {
    const { host, store } = await measured();
    await drag(host, 0, 60);
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ bars: 3 });
  });

  it('measures a bar from the tempo of the music track when dragging', async () => {
    const kit = makeKit();
    kit.music = [{ id: 'song', asset: 'a', bpm: 60, beds: { c15: { seconds: 15, markers: {} } } }];
    const { host, store } = await measured({ kit, selection: { track: 'song' } });
    await drag(host, 0, 60);
    expect(draftOf(store).cuts[0].sequence[0].timing).toEqual({ bars: 2 });
  });
});
