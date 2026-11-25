import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import outputs from '@src/panels/outputs';
import { RpcFailure } from '@src/engine/client';
import { click, flush, makeCtx, makeJob, makeKit, makeTemplate, mountPanel, type, type AnyObj } from '../_support/PF03';

const $ = (root: ParentNode, sel: string): HTMLElement => root.querySelector(sel) as HTMLElement;
const $$ = (root: ParentNode, sel: string): HTMLElement[] => Array.from(root.querySelectorAll(sel)) as HTMLElement[];
const row = (root: ParentNode, name: string): HTMLElement => $(root, `.out-row[data-out=${name}]`);
const msg = (root: ParentNode, name: string): string => $(row(root, name), '.out-msg').textContent ?? '';
const exportBtn = (root: ParentNode, name: string): HTMLElement => $(row(root, name), '[data-act=export]');

const status = (name: string, over: AnyObj = {}): AnyObj => ({ name, label: name, makes: '', available: true, running: false, canStart: false, last: null, ...over });
const allStatuses = (over: Record<string, AnyObj> = {}): AnyObj[] => [
  status('film', { label: 'Film', ...(over.film ?? {}) }),
  status('formcut', { label: 'FormCut', running: true, ...(over.formcut ?? {}) }),
  status('formvfx', { label: 'FormVFX', canStart: true, ...(over.formvfx ?? {}) }),
  status('formencoder', { label: 'FormEncoder', running: true, url: 'http://enc.test', ...(over.formencoder ?? {}) }),
];

function setup(initial: AnyObj = {}, extra: AnyObj = {}) {
  const ctx = makeCtx({
    kitId: 'acme',
    kit: makeKit(),
    templateId: 'launch',
    template: makeTemplate(),
    selection: { cut: 'c15', aspect: '16:9', track: null },
    outputs: allStatuses(),
    ...initial,
  }, extra);
  const m = mountPanel(outputs, ctx);
  return { ctx, store: ctx.store, ...m };
}

beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('outputs summary', () => {
  it('asks for a kit first, then a template, and hides the chosen items', () => {
    const none = setup({ kitId: null, kit: null, templateId: null, template: null });
    expect($$(none.root, '.out-sum-item').every((n) => n.hidden)).toBe(true);
    const leadNoKit = $(none.root, '.out-sum-lead').textContent;
    const noTpl = setup({ templateId: null, template: null });
    const leadNoTpl = $(noTpl.root, '.out-sum-lead').textContent;
    const ready = setup();
    const leadReady = $(ready.root, '.out-sum-lead').textContent;
    expect(new Set([leadNoKit, leadNoTpl, leadReady]).size).toBe(3);
  });

  it('lists the kit, template, cut, aspect and track once everything is picked', () => {
    const kit = makeKit({ music: [{ id: 'm1', asset: 'a', title: 'Dawn', bpm: 90 }] });
    const { root } = setup({ kit, selection: { cut: 'c15', aspect: '9:16', track: 'm1' } });
    const value = (k: string): string => $(root, `.out-sum-item[data-s=${k}] .out-sum-v`).textContent ?? '';
    expect(value('kit')).toBe('Acme');
    expect(value('template')).toBe('Launch');
    expect(value('cut')).toBe('c15');
    expect(value('aspect')).toBe('9:16');
    expect(value('track')).toBe('Dawn');
    expect($$(root, '.out-sum-item').every((n) => !n.hidden)).toBe(true);
  });

  it('hides the items that have no value, such as the track', () => {
    const { root } = setup();
    expect($(root, '.out-sum-item[data-s=track]').hidden).toBe(true);
    expect($(root, '.out-sum-item[data-s=cut]').hidden).toBe(false);
  });

  it('shows the tall phone aspect under its short name', () => {
    const { root } = setup({ selection: { cut: 'c15', aspect: '886:1920', track: null } });
    expect($(root, '.out-sum-item[data-s=aspect] .out-sum-v').textContent).toBe('9:19');
  });

  it('falls back to the track id when the kit has no such track title', () => {
    const { root } = setup({ selection: { cut: 'c15', aspect: '16:9', track: 'ghost' } });
    expect($(root, '.out-sum-item[data-s=track] .out-sum-v').textContent).toBe('ghost');
  });
});

describe('outputs row status', () => {
  const chip = (root: ParentNode, name: string): HTMLElement => $(row(root, name), '.out-chip');

  it('shows Checking on every row before the outputs are known', () => {
    const { root } = setup({ outputs: [] });
    for (const n of ['film', 'formcut', 'formvfx', 'formencoder']) {
      expect(chip(root, n).getAttribute('data-tone')).toBeNull();
    }
    expect(new Set(['film', 'formcut', 'formvfx', 'formencoder'].map((n) => chip(root, n).textContent)).size).toBe(1);
  });

  it('tones the chips by availability: ready, starts on demand, not found, needs setup', () => {
    const { root } = setup({ outputs: allStatuses({ film: { available: false, reason: 'No encoder' }, formencoder: { running: false, canStart: false } }) });
    expect(chip(root, 'film').getAttribute('data-tone')).toBe('warn');
    expect(chip(root, 'formcut').getAttribute('data-tone')).toBe('ok');
    expect(chip(root, 'formvfx').getAttribute('data-tone')).toBe('info');
    expect(chip(root, 'formencoder').getAttribute('data-tone')).toBe('warn');
    const texts = new Set(['film', 'formcut', 'formvfx', 'formencoder'].map((n) => chip(root, n).textContent));
    expect(texts.size).toBe(4);
  });

  it('shows the renderer reason when the film output is not available', () => {
    const { root } = setup({ outputs: allStatuses({ film: { available: false, reason: 'the encoder is missing' } }) });
    expect($(row(root, 'film'), '.out-meta').textContent).toBe('the encoder is missing');
  });

  it('shows the fix hint for a missing engine and names the environment variables', () => {
    const { root } = setup({ outputs: allStatuses({ formvfx: { running: false, canStart: false } }) });
    const fix = $(row(root, 'formvfx'), '.out-fix');
    expect(fix.classList.contains('is-fix')).toBe(true);
    expect(fix.textContent).toContain('FORMVFX_URL');
    expect(fix.textContent).toContain('FORMVFX_ENGINE');
  });

  it('describes a running engine with how it was found and its version', () => {
    const { root } = setup({ outputs: allStatuses({ formcut: { running: true, found: 'its env url', version: '2.1.0' } }) });
    const meta = $(row(root, 'formcut'), '.out-meta').textContent!;
    expect(meta).toContain('its env url');
    expect(meta).toContain('2.1.0');
  });

  it('renames the row to the label the engine reports', () => {
    const { root } = setup({ outputs: allStatuses({ formcut: { label: 'FormCut Pro' } }) });
    expect($(row(root, 'formcut'), '.out-name').textContent).toBe('FormCut Pro');
  });

  it('shows Busy while a job of that output runs', () => {
    const { root } = setup({ jobs: { j1: makeJob({ kind: 'formcut', state: 'running' }) } });
    expect(chip(root, 'formcut').getAttribute('data-tone')).toBe('info');
    expect(chip(root, 'formcut').textContent).not.toBe(chip(root, 'formvfx').textContent);
  });

  it('offers the contact sheet only on the project outputs', () => {
    const { root } = setup();
    expect(row(root, 'formcut').querySelector('[data-act=sheet]')).not.toBeNull();
    expect(row(root, 'formvfx').querySelector('[data-act=sheet]')).not.toBeNull();
    expect(row(root, 'film').querySelector('[data-act=sheet]')).toBeNull();
    expect(row(root, 'formencoder').querySelector('[data-act=sheet]')).toBeNull();
  });
});

describe('outputs export gating', () => {
  const reason = (root: ParentNode, name: string): string => exportBtn(root, name).title;

  it('explains each missing choice in turn and keeps the button off', () => {
    const noKit = setup({ kitId: null, kit: null, templateId: null, template: null, selection: { cut: null, aspect: null, track: null } });
    const a = reason(noKit.root, 'film');
    const noTpl = setup({ templateId: null, template: null, selection: { cut: null, aspect: null, track: null } });
    const b = reason(noTpl.root, 'film');
    const noCut = setup({ selection: { cut: null, aspect: null, track: null } });
    const c = reason(noCut.root, 'film');
    const noAspect = setup({ selection: { cut: 'c15', aspect: null, track: null } });
    const d = reason(noAspect.root, 'film');
    const ok = setup();
    const e = reason(ok.root, 'film');
    expect([a, b, c, d].every((t) => t !== '')).toBe(true);
    expect(new Set([a, b, c, d]).size).toBe(4);
    expect(e).toBe('');
    expect(exportBtn(noKit.root, 'film').getAttribute('aria-disabled')).toBe('true');
    expect(exportBtn(ok.root, 'film').getAttribute('aria-disabled')).toBeNull();
  });

  it('does not require an aspect for the encoder', () => {
    const { root } = setup({ selection: { cut: 'c15', aspect: null, track: null }, kit: makeKit({ targets: [{ id: 't', cut: 'c15', aspect: '9:16' }] }) });
    expect(reason(root, 'formencoder')).toBe('');
  });

  it('asks the encoder for at least one aspect when none is offered', () => {
    const { root } = setup({ selection: { cut: 'c15', aspect: '1:1', track: null } });
    expect(reason(root, 'formencoder')).not.toBe('');
  });

  it('says the film renderer reason when it is not available', () => {
    const { root } = setup({ outputs: allStatuses({ film: { available: false, reason: 'The browser part is missing' } }) });
    expect(reason(root, 'film')).toBe('The browser part is missing');
  });

  it('refuses an engine that is neither running nor startable', () => {
    const { root } = setup({ outputs: allStatuses({ formcut: { running: false, canStart: false } }) });
    expect(reason(root, 'formcut')).not.toBe('');
    expect(reason(root, 'formvfx')).toBe('');
  });

  it('refuses while the status of an output is still unknown', () => {
    const { root } = setup({ outputs: [] });
    expect(reason(root, 'film')).not.toBe('');
  });

  it('refuses a second job for the same output while one runs', () => {
    const { root } = setup({ jobs: { j1: makeJob({ kind: 'film', state: 'queued' }) } });
    expect(reason(root, 'film')).not.toBe('');
    expect(reason(root, 'formcut')).toBe('');
  });

  it('shows the reason in the output message when a disabled button is pressed', async () => {
    const { root, store } = setup({ kitId: null, kit: null });
    click(exportBtn(root, 'film'));
    await flush();
    expect(store.runJob).not.toHaveBeenCalled();
    expect(msg(root, 'film')).toBe(exportBtn(root, 'film').title);
    expect($(row(root, 'film'), '.out-msg').getAttribute('data-tone')).toBe('error');
  });
});

describe('outputs starting jobs', () => {
  it('starts a film job with the kit, template, cut and aspect and default settings', async () => {
    const { root, store } = setup();
    click(exportBtn(root, 'film'));
    await flush();
    expect(store.runJob).toHaveBeenCalledTimes(1);
    const [kind, body] = store.runJob.mock.calls[0];
    expect(kind).toBe('film');
    expect(body).toEqual({ kit: 'acme', template: 'launch', cut: 'c15', track: undefined, aspect: '16:9', blur: 4 });
  });

  it('includes the selected track, the motion blur, silent sound and the output path', async () => {
    const kit = makeKit({ music: [{ id: 'm1', asset: 'a', bpm: 90 }] });
    const { root, store } = setup({ kit, selection: { cut: 'c15', aspect: '16:9', track: 'm1' } });
    const f = row(root, 'film');
    type($(f, '[data-opt=out]') as HTMLInputElement, '  /tmp/out.mp4  ');
    const sfx = $(f, '.out-switch input') as HTMLInputElement;
    sfx.checked = false;
    sfx.dispatchEvent(new Event('change', { bubbles: true }));
    const blur = $(f, '[data-slot=blur] input.input') as HTMLInputElement;
    type(blur, '7', 'change');
    click(exportBtn(root, 'film'));
    await flush();
    const body = store.runJob.mock.calls[0][1];
    expect(body.track).toBe('m1');
    expect(body.out).toBe('/tmp/out.mp4');
    expect(body.sfx).toBe(false);
    expect(body.blur).toBe(7);
  });

  it('clamps a typed motion blur to the 1 to 8 range', async () => {
    const { root, store } = setup();
    const blur = $(row(root, 'film'), '[data-slot=blur] input.input') as HTMLInputElement;
    type(blur, '20', 'change');
    click(exportBtn(root, 'film'));
    await flush();
    expect(store.runJob.mock.calls[0][1].blur).toBe(8);
  });

  it('parses a list of still frames separated by commas and spaces', async () => {
    const { root, store } = setup();
    type($(row(root, 'film'), '[data-opt=frames]') as HTMLInputElement, '0, 120  600,');
    click(exportBtn(root, 'film'));
    await flush();
    expect(store.runJob.mock.calls[0][1].frames).toEqual([0, 120, 600]);
  });

  it('refuses frames that are not whole numbers and starts nothing', async () => {
    for (const bad of ['0, abc', '1.5', '-3', '12s']) {
      const { root, store } = setup();
      type($(row(root, 'film'), '[data-opt=frames]') as HTMLInputElement, bad);
      click(exportBtn(root, 'film'));
      await flush();
      expect(store.runJob).not.toHaveBeenCalled();
      expect(msg(root, 'film')).not.toBe('');
    }
  });

  it('starts a FormCut export with an output path', async () => {
    const { root, store } = setup();
    type($(row(root, 'formcut'), '[data-opt=out]') as HTMLInputElement, '/tmp/x.fc');
    click(exportBtn(root, 'formcut'));
    await flush();
    const [kind, body] = store.runJob.mock.calls[0];
    expect(kind).toBe('formcut');
    expect(body.out).toBe('/tmp/x.fc');
    expect(body.aspect).toBe('16:9');
  });

  it('starts a FormVFX export even when the engine only starts on demand', async () => {
    const { root, store } = setup();
    click(exportBtn(root, 'formvfx'));
    await flush();
    expect(store.runJob.mock.calls[0][0]).toBe('formvfx');
  });

  it('refreshes the job list after a job is accepted', async () => {
    const { root, store } = setup();
    click(exportBtn(root, 'film'));
    await flush();
    expect(store.refreshJobs).toHaveBeenCalledTimes(1);
  });

  it('shows Starting while the request is in flight and starts only one job for a double press', async () => {
    const { root, store } = setup();
    let release: (id: string) => void = () => undefined;
    store.runJob.mockImplementation(() => new Promise<string>((r) => { release = r; }));
    click(exportBtn(root, 'film'));
    expect(exportBtn(root, 'film').title).not.toBe('');
    click(exportBtn(root, 'film'));
    expect(store.runJob).toHaveBeenCalledTimes(1);
    release('j9');
    await flush(6);
    expect(exportBtn(root, 'film').title).toBe('');
  });

  it('shows the message of a failed start and clears it when the job is running', async () => {
    const { root, store } = setup();
    store.runJob.mockRejectedValueOnce(new RpcFailure('The renderer refused', 500, null));
    click(exportBtn(root, 'film'));
    await flush(6);
    expect(msg(root, 'film')).toBe('The renderer refused');
    expect($(row(root, 'film'), '.out-msg').getAttribute('data-tone')).toBe('error');
    store.set({ jobs: { j2: makeJob({ id: 'j2', kind: 'film', state: 'running', message: 'Rendering' }) } }, 'jobs');
    store.events.emit('jobs', store.state);
    expect(msg(root, 'film')).toBe('Rendering');
  });

  it('clears a stale start error on the first jobs event that brings a running job', async () => {
    const { root, store } = setup();
    store.runJob.mockRejectedValueOnce(new RpcFailure('The renderer refused', 500, null));
    click(exportBtn(root, 'film'));
    await flush(6);
    expect(msg(root, 'film')).toBe('The renderer refused');
    store.set({ jobs: { j2: makeJob({ id: 'j2', kind: 'film', state: 'running', message: 'Rendering' }) } }, 'jobs');
    expect(msg(root, 'film')).toBe('Rendering');
  });

  it('shows the message of a plain error from the start request', async () => {
    const { root, store } = setup();
    store.runJob.mockRejectedValueOnce(new Error('offline'));
    click(exportBtn(root, 'film'));
    await flush(6);
    expect(msg(root, 'film')).toBe('offline');
  });

  it('starts a contact sheet for the project output with a fixed width and the output name', async () => {
    const { root, store } = setup();
    click($(row(root, 'formvfx'), '[data-act=sheet]'));
    await flush();
    const [kind, body] = store.runJob.mock.calls[0];
    expect(kind).toBe('contact-sheet');
    expect(body).toEqual({ kit: 'acme', template: 'launch', cut: 'c15', track: undefined, aspect: '16:9', output: 'formvfx', width: 480 });
  });

  it('refuses a second contact sheet while one is being drawn', async () => {
    const { root, store } = setup({ jobs: { s1: makeJob({ id: 's1', kind: 'contact-sheet', params: { output: 'formcut' }, state: 'running' }) } });
    const btn = $(row(root, 'formvfx'), '[data-act=sheet]');
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    click(btn);
    await flush();
    expect(store.runJob).not.toHaveBeenCalled();
  });
});

describe('outputs encoder', () => {
  const boxes = (root: ParentNode): HTMLInputElement[] => $$(row(root, 'formencoder'), '.out-aspect input[type=checkbox]') as HTMLInputElement[];
  const ticked = (root: ParentNode): string[] => boxes(root).filter((b) => b.checked).map((b) => b.value);
  const kitWithTargets = (): AnyObj => makeKit({ targets: [{ id: 't1', cut: 'c15', aspect: '9:16' }, { id: 't2', cut: 'c30', aspect: '16:9' }, { id: 't3', cut: 'c15', aspect: '1:1' }] });

  it('ticks the aspects of the kit targets for the chosen cut that the template offers', () => {
    const { root } = setup({ kit: kitWithTargets() });
    expect(ticked(root)).toEqual(['9:16']);
  });

  it('falls back to the selected aspect when the kit has no target for the cut', () => {
    const { root } = setup();
    expect(ticked(root)).toEqual(['16:9']);
  });

  it('disables aspects the template does not offer', () => {
    const { root } = setup();
    const off = Object.fromEntries(boxes(root).map((b) => [b.value, b.disabled]));
    expect(off['16:9']).toBe(false);
    expect(off['9:16']).toBe(false);
    expect(off['1:1']).toBe(true);
    expect(off['886:1920']).toBe(true);
  });

  it('lets the person tick another aspect and keeps the aspect order', () => {
    const { root } = setup({ kit: kitWithTargets() });
    const sixteen = boxes(root).find((b) => b.value === '16:9')!;
    sixteen.checked = true;
    sixteen.dispatchEvent(new Event('change', { bubbles: true }));
    expect(ticked(root)).toEqual(['16:9', '9:16']);
  });

  it('starts an encode job with the ticked aspects, presets and output folder and no single aspect', async () => {
    const { root, store } = setup({ kit: kitWithTargets() });
    const enc = row(root, 'formencoder');
    type($(enc, '[data-preset="9:16"]') as HTMLInputElement, ' system/reels-preset ');
    type($(enc, '[data-opt=out]') as HTMLInputElement, '/tmp/deliver');
    click(exportBtn(root, 'formencoder'));
    await flush();
    const [kind, body] = store.runJob.mock.calls[0];
    expect(kind).toBe('encode');
    expect(body.aspects).toEqual(['9:16']);
    expect(body.presets).toEqual({ '9:16': 'system/reels-preset' });
    expect(body.out).toBe('/tmp/deliver');
    expect('aspect' in body).toBe(false);
  });

  it('does not carry a typed preset into a later mount once the saved options are gone', () => {
    const a = setup({ kit: kitWithTargets() });
    type($(row(a.root, 'formencoder'), '[data-preset="9:16"]') as HTMLInputElement, 'system/reels-preset');
    localStorage.clear();
    const b = setup({ kit: kitWithTargets() });
    expect(($(row(b.root, 'formencoder'), '[data-preset="9:16"]') as HTMLInputElement).value).toBe('');
  });

  it('sends the wait limit only when it is 30 seconds or more', async () => {
    const a = setup({ kit: kitWithTargets() });
    type($(row(a.root, 'formencoder'), '[data-opt=timeout]') as HTMLInputElement, '29');
    click(exportBtn(a.root, 'formencoder'));
    await flush();
    expect('timeout' in a.store.runJob.mock.calls[0][1]).toBe(false);
    const b = setup({ kit: kitWithTargets() });
    type($(row(b.root, 'formencoder'), '[data-opt=timeout]') as HTMLInputElement, '45 seconds');
    click(exportBtn(b.root, 'formencoder'));
    await flush();
    expect(b.store.runJob.mock.calls[0][1].timeout).toBe(45);
  });

  it('summarises a finished encode with its file count and verification', () => {
    const job = makeJob({ id: 'e1', kind: 'encode', state: 'done', started: 10, ended: 20, result: { verified: true, targets: [{ files: [{ path: 'a.mp4' }, { path: 'b.mp4' }] }, { files: [{ path: 'c.mp4' }] }] } });
    const { root } = setup({ jobs: { e1: job } });
    const text = msg(root, 'formencoder');
    expect(text).toContain('3 files');
    expect(text).toContain('10 s');
    const unverified = setup({ jobs: { e1: { ...job, result: { verified: false, targets: [{ files: [{ path: 'a.mp4' }] }] } } } });
    expect(msg(unverified.root, 'formencoder')).toContain('1 file,');
    expect(msg(unverified.root, 'formencoder')).not.toBe(text);
  });

  it('loads the presets of a running encoder once and offers them as suggestions', async () => {
    const ctx = makeCtx({ kitId: 'acme', kit: makeKit(), templateId: 'launch', template: makeTemplate(), selection: { cut: 'c15', aspect: '16:9', track: null }, outputs: allStatuses() });
    ctx.store.client.get.mockResolvedValue({ running: true, url: 'http://enc.test', presets: [{ id: 'p/one', name: 'One', frameSize: '1920x1080' }], defaults: {} });
    const { root } = mountPanel(outputs, ctx);
    await flush(8);
    expect(ctx.store.client.get).toHaveBeenCalledTimes(1);
    expect(ctx.store.client.get).toHaveBeenCalledWith('/api/outputs/formencoder/presets');
    const opts = $$(root, '#out-presets option');
    expect(opts.map((o) => o.getAttribute('value'))).toEqual(['p/one']);
    expect(opts[0].getAttribute('label')).toContain('One');
    ctx.store.set({ selection: { cut: 'c30', aspect: '16:9', track: null } }, 'selection');
    await flush(8);
    expect(ctx.store.client.get).toHaveBeenCalledTimes(1);
  });

  it('does not ask for presets when the encoder is not running', async () => {
    const ctx = makeCtx({ kitId: 'acme', kit: makeKit(), templateId: 'launch', template: makeTemplate(), selection: { cut: 'c15', aspect: '16:9', track: null }, outputs: allStatuses({ formencoder: { running: false, canStart: true, url: undefined } }) });
    mountPanel(outputs, ctx);
    await flush(8);
    expect(ctx.store.client.get).not.toHaveBeenCalled();
  });
});

describe('outputs job display', () => {
  it('picks the active job of an output over a newer finished one', () => {
    const { root } = setup({
      jobs: {
        a: makeJob({ id: 'a', kind: 'film', state: 'running', message: 'older but live', started: 10 }),
        b: makeJob({ id: 'b', kind: 'film', state: 'done', started: 50, ended: 60, result: { file: '/o/new.mp4' } }),
      },
    });
    expect(msg(root, 'film')).toBe('older but live');
  });

  it('picks the newest of several finished jobs', () => {
    const { root } = setup({
      jobs: {
        a: makeJob({ id: 'a', kind: 'film', state: 'done', started: 10, ended: 20, result: { file: '/o/old.mp4' } }),
        b: makeJob({ id: 'b', kind: 'film', state: 'done', started: 50, ended: 60, result: { file: '/o/new.mp4' } }),
      },
    });
    expect($(row(root, 'film'), '.out-last-text').textContent).toBe('/o/new.mp4');
  });

  it('routes a contact sheet job to the row of its output and defaults to FormCut', () => {
    const vfx = setup({ jobs: { s: makeJob({ id: 's', kind: 'contact-sheet', params: { output: 'formvfx' }, state: 'running', message: 'drawing' }) } });
    expect(msg(vfx.root, 'formvfx')).toBe('drawing');
    expect(msg(vfx.root, 'formcut')).toBe('');
    const cut = setup({ jobs: { s: makeJob({ id: 's', kind: 'contact-sheet', params: {}, state: 'running', message: 'drawing' }) } });
    expect(msg(cut.root, 'formcut')).toBe('drawing');
  });

  it('ignores jobs of other kinds', () => {
    const { root } = setup({ jobs: { x: makeJob({ id: 'x', kind: 'ingest', state: 'running', message: 'hashing' }) } });
    for (const n of ['film', 'formcut', 'formvfx', 'formencoder']) expect(msg(root, n)).toBe('');
  });

  it('shows a waiting message for a queued job and the job message for a running one', () => {
    const queued = setup({ jobs: { a: makeJob({ id: 'a', kind: 'film', state: 'queued', message: '' }) } });
    const q1 = msg(queued.root, 'film');
    const running = setup({ jobs: { a: makeJob({ id: 'a', kind: 'film', state: 'running', message: '' }) } });
    const q2 = msg(running.root, 'film');
    expect(q1).not.toBe('');
    expect(q2).not.toBe('');
    expect(q1).not.toBe(q2);
  });

  it('shows the error of a failed job, falling back to its message and then a generic line', () => {
    const withError = setup({ jobs: { a: makeJob({ kind: 'film', state: 'error', error: 'disk full', message: 'x' }) } });
    expect(msg(withError.root, 'film')).toBe('disk full');
    expect($(row(withError.root, 'film'), '.out-msg').getAttribute('data-tone')).toBe('error');
    const withMessage = setup({ jobs: { a: makeJob({ kind: 'film', state: 'error', error: null, message: 'x broke' }) } });
    expect(msg(withMessage.root, 'film')).toBe('x broke');
    const bare = setup({ jobs: { a: makeJob({ kind: 'film', state: 'error', error: null, message: '' }) } });
    expect(msg(bare.root, 'film')).not.toBe('');
  });

  it('shows a cancelled job without an error tone', () => {
    const { root } = setup({ jobs: { a: makeJob({ kind: 'film', state: 'cancelled' }) } });
    expect(msg(root, 'film')).not.toBe('');
    expect($(row(root, 'film'), '.out-msg').getAttribute('data-tone')).toBeNull();
  });

  it('reports the run time in seconds under 90 seconds and in minutes from 90', () => {
    const at = (secs: number): string => msg(setup({ jobs: { a: makeJob({ kind: 'film', state: 'done', started: 100, ended: 100 + secs, result: { file: '/o/a.mp4' } }) } }).root, 'film');
    expect(at(89)).toContain('89 s');
    expect(at(90)).toContain('2 min');
    expect(at(300)).toContain('5 min');
    expect(at(0)).not.toContain(' s.');
  });

  it('appends the notes of a finished job', () => {
    const { root } = setup({ jobs: { a: makeJob({ kind: 'film', state: 'done', started: 1, ended: 3, result: { file: '/o/a.mp4', notes: ['one note', 'two note'] } }) } });
    const text = msg(root, 'film');
    expect(text).toContain('one note');
    expect(text).toContain('two note');
  });

  it('shows the cancel button only for an active film job and cancels it by id', async () => {
    const live = setup({ jobs: { f1: makeJob({ id: 'f1', kind: 'film', state: 'running' }) } });
    const cancel = $(row(live.root, 'film'), '[data-act=cancel]');
    expect(cancel.hidden).toBe(false);
    click(cancel);
    expect(live.store.cancelJob).toHaveBeenCalledWith('f1');
    const idle = setup();
    expect($(row(idle.root, 'film'), '[data-act=cancel]').hidden).toBe(true);
    const other = setup({ jobs: { c1: makeJob({ id: 'c1', kind: 'formcut', state: 'running' }) } });
    expect($(row(other.root, 'formcut'), '[data-act=cancel]').hidden).toBe(true);
  });

  it('toasts the reason when a cancel fails', async () => {
    const { root, store, ctx } = setup({ jobs: { f1: makeJob({ id: 'f1', kind: 'film', state: 'running' }) } });
    store.cancelJob.mockRejectedValueOnce(new Error('too late'));
    click($(row(root, 'film'), '[data-act=cancel]'));
    await flush(6);
    expect(ctx.toast).toHaveBeenCalledWith('too late', 'error');
  });

  it('fills the progress bar from the job, and marks an unknown progress as indeterminate', () => {
    const bar = (root: ParentNode): HTMLElement => $(row(root, 'film'), '.meter');
    const half = setup({ jobs: { a: makeJob({ kind: 'film', state: 'running', progress: 0.5 }) } });
    expect(bar(half.root).style.getPropertyValue('--v')).toBe('0.5');
    expect(bar(half.root).classList.contains('is-indeterminate')).toBe(false);
    const unknown = setup({ jobs: { a: makeJob({ kind: 'film', state: 'running', progress: null }) } });
    expect(bar(unknown.root).classList.contains('is-indeterminate')).toBe(true);
    const done = setup({ jobs: { a: makeJob({ kind: 'film', state: 'done', progress: 0.2, result: { file: '/a.mp4' } }) } });
    expect(bar(done.root).style.getPropertyValue('--v')).toBe('1');
    expect(bar(done.root).classList.contains('is-done')).toBe(true);
    const failed = setup({ jobs: { a: makeJob({ kind: 'film', state: 'error', progress: 0.9, error: 'x' }) } });
    expect(bar(failed.root).style.getPropertyValue('--v')).toBe('0');
  });
});

describe('outputs last file', () => {
  const doneFilm = (result: AnyObj): AnyObj => ({ a: makeJob({ id: 'a b', kind: 'film', state: 'done', started: 1, ended: 5, result }) });

  it('shows the written file with a download link keyed by the job id and the file name', () => {
    const { root } = setup({ jobs: doneFilm({ file: 'C:\\out\\promo.mp4' }) });
    const f = row(root, 'film');
    expect($(f, '.out-last').hidden).toBe(false);
    expect($(f, '.out-last-text').textContent).toBe('C:\\out\\promo.mp4');
    const dl = $(f, '[data-act=download]');
    expect(dl.hidden).toBe(false);
    expect(dl.getAttribute('href')).toBe('/api/jobs/a%20b/file');
    expect(dl.getAttribute('download')).toBe('promo.mp4');
    expect($(f, '[data-act=view]').hidden).toBe(true);
  });

  it('names a stills folder when only stills were written and offers no download', () => {
    const { root } = setup({ jobs: doneFilm({ stills: '/o/stills' }) });
    const f = row(root, 'film');
    expect($(f, '.out-last-text').textContent).toContain('/o/stills');
    expect($(f, '[data-act=download]').hidden).toBe(true);
  });

  it('hides the last file for a job that is not done or wrote nothing', () => {
    const running = setup({ jobs: { a: makeJob({ kind: 'film', state: 'running', result: { file: '/x.mp4' } }) } });
    expect($(row(running.root, 'film'), '.out-last').hidden).toBe(true);
    const empty = setup({ jobs: doneFilm({}) });
    expect($(row(empty.root, 'film'), '.out-last').hidden).toBe(true);
  });

  it('shows View instead of Download for a finished contact sheet', () => {
    const { root } = setup({ jobs: { s: makeJob({ id: 's', kind: 'contact-sheet', params: { output: 'formcut' }, state: 'done', started: 1, ended: 2, result: { file: '/o/sheet.png' } }) } });
    const f = row(root, 'formcut');
    expect($(f, '[data-act=view]').hidden).toBe(false);
    expect($(f, '[data-act=download]').hidden).toBe(true);
  });

  it('shows the reveal button only inside the desktop shell and reveals the file', () => {
    const plain = setup({ jobs: doneFilm({ file: '/o/promo.mp4' }) });
    expect($(row(plain.root, 'film'), '[data-act=reveal]').hidden).toBe(true);
    const reveal = vi.fn();
    const shell = setup({ jobs: doneFilm({ file: '/o/promo.mp4' }) }, { tauri: { reveal } });
    const btn = $(row(shell.root, 'film'), '[data-act=reveal]');
    expect(btn.hidden).toBe(false);
    click(btn);
    expect(reveal).toHaveBeenCalledWith('/o/promo.mp4');
  });

  it('copies the file path and confirms with a toast', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const { root, ctx } = setup({ jobs: doneFilm({ file: '/o/promo.mp4' }) });
    click($(row(root, 'film'), '[data-act=copy]'));
    await flush(6);
    expect(writeText).toHaveBeenCalledWith('/o/promo.mp4');
    expect(ctx.toast).toHaveBeenCalledWith('Copied');
  });

  it('copies the stills folder when there is no single file', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const { root } = setup({ jobs: doneFilm({ stills: '/o/stills' }) });
    click($(row(root, 'film'), '[data-act=copy]'));
    await flush(6);
    expect(writeText).toHaveBeenCalledWith('/o/stills');
  });

  it('copies nothing when the row has no job', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const { root } = setup();
    click($(row(root, 'film'), '[data-act=copy]'));
    await flush(6);
    expect(writeText).not.toHaveBeenCalled();
  });
});

describe('outputs contact sheet viewer', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLImageElement.prototype, 'decode', { value: () => Promise.resolve(), configurable: true, writable: true });
  });

  afterEach(() => {
    delete (HTMLImageElement.prototype as AnyObj).decode;
  });

  const sheetJob = (output: string, state: string, result: AnyObj | null = { file: '/o/sheet.png', times: [0, 1.5] }): AnyObj => makeJob({ id: 's1', kind: 'contact-sheet', params: { output }, state, started: 1, ended: 2, result });

  it('opens the sheet in a dialog when a sheet job started here finishes', async () => {
    const { root, store, ctx } = setup();
    click($(row(root, 'formvfx'), '[data-act=sheet]'));
    await flush(6);
    store.set({ jobs: { 'job-new': { ...sheetJob('formvfx', 'running'), id: 'job-new' } } }, 'jobs');
    expect(ctx.dialogs.show).not.toHaveBeenCalled();
    store.set({ jobs: { 'job-new': { ...sheetJob('formvfx', 'done'), id: 'job-new' } } }, 'jobs');
    await flush(8);
    expect(ctx.dialogs.show).toHaveBeenCalledTimes(1);
    const opts = ctx.dialogs.show.mock.calls[0][0];
    expect(opts.title).toContain('FormVFX');
    const img = opts.body.querySelector('img');
    expect(img.getAttribute('src')).toBe('/api/jobs/job-new/file');
    expect(opts.body.textContent).toContain('0s');
    expect(opts.body.textContent).toContain('1.5s');
  });

  it('does not open the sheet again for a later update of the same job', async () => {
    const { root, store, ctx } = setup();
    click($(row(root, 'formcut'), '[data-act=sheet]'));
    await flush(6);
    const done = { ...sheetJob('formcut', 'done'), id: 'job-new' };
    store.set({ jobs: { 'job-new': done } }, 'jobs');
    await flush(8);
    store.events.emit('jobs', store.state);
    await flush(8);
    expect(ctx.dialogs.show).toHaveBeenCalledTimes(1);
    expect(ctx.dialogs.show.mock.calls[0][0].title).toContain('FormCut');
  });

  it('does not open a dialog when the sheet job failed', async () => {
    const { root, store, ctx } = setup();
    click($(row(root, 'formcut'), '[data-act=sheet]'));
    await flush(6);
    store.set({ jobs: { 'job-new': { ...sheetJob('formcut', 'error', null), id: 'job-new', error: 'nope' } } }, 'jobs');
    await flush(8);
    expect(ctx.dialogs.show).not.toHaveBeenCalled();
  });

  it('opens the sheet from the View button', async () => {
    const { root, ctx } = setup({ jobs: { s1: sheetJob('formcut', 'done') } });
    click($(row(root, 'formcut'), '[data-act=view]'));
    await flush(8);
    expect(ctx.dialogs.show).toHaveBeenCalledTimes(1);
  });

  it('toasts an error when the sheet picture cannot be decoded', async () => {
    Object.defineProperty(HTMLImageElement.prototype, 'decode', { value: () => Promise.reject(new Error('bad')), configurable: true, writable: true });
    const { root, ctx } = setup({ jobs: { s1: sheetJob('formcut', 'done') } });
    click($(row(root, 'formcut'), '[data-act=view]'));
    await flush(8);
    expect(ctx.dialogs.show).not.toHaveBeenCalled();
    expect(ctx.toast.mock.calls[0][1]).toBe('error');
  });
});

describe('outputs builds and files', () => {
  const builds = (over: AnyObj = {}): AnyObj => ({
    builds: [],
    documents: [
      { key: 'd1', cut: 'c15', template: 'launch', aspect: '886:1920', track: 'm1', path: '/k/d1.json', mtime: 100 },
      { key: 'd2', cut: 'c30', template: 'launch', path: '/k/d2.json', mtime: 200 },
    ],
    projects: ['/o/a.fc', '/o/b.fvxproj'],
    sheets: ['/o/s.png'],
    deliver: ['/o/deliver/x.mp4'],
    ...over,
  });

  it('lists a row per build document with its details', () => {
    const { root } = setup({ builds: builds() });
    const docs = $$(root, '.out-docs .out-doc');
    expect(docs).toHaveLength(2);
    expect($(docs[0], '.out-c-key').textContent).toBe('d1');
    expect($(docs[0], '.out-c-key').title).toBe('/k/d1.json');
    expect($(docs[0], '.out-c-cut').textContent).toBe('c15');
    expect($(docs[0], '.out-c-asp').textContent).toBe('9:19');
    expect($(docs[0], '.out-c-trk').textContent).toBe('m1');
    expect($(docs[1], '.out-c-asp').textContent).toBe('');
    expect($(docs[1], '.out-c-trk').textContent).toBe('');
  });

  it('counts documents with the singular and plural wording and hides the empty note', () => {
    const two = setup({ builds: builds() });
    expect($(two.root, '.out-builds-count').textContent).toContain('2');
    expect($(two.root, '.out-docs .out-empty').hidden).toBe(true);
    const one = setup({ builds: builds({ documents: [builds().documents[0]] }) });
    expect($(one.root, '.out-builds-count').textContent).not.toBe($(two.root, '.out-builds-count').textContent.replace('2', '1'));
    const none = setup({ builds: builds({ documents: [] }) });
    expect($(none.root, '.out-docs .out-empty').hidden).toBe(false);
  });

  it('shows no counts without a kit', () => {
    const { root } = setup({ kitId: null, kit: null, builds: builds() });
    expect($(root, '.out-builds-count').textContent).toBe('');
    expect($(root, '.out-files-count').textContent).toBe('');
  });

  it('lists written files by kind: FormCut, FormVFX, sheet and delivered', () => {
    const { root } = setup({ builds: builds() });
    const files = $$(root, '.out-files .out-file');
    expect(files.map((f) => $(f, '.out-file-name').textContent)).toEqual(['a.fc', 'b.fvxproj', 's.png', 'x.mp4']);
    expect(files.map((f) => $(f, '.chip').textContent)).toEqual(['FormCut', 'FormVFX', 'Sheet', 'Delivered']);
    expect($(files[3], '.out-file-path').textContent).toBe('/o/deliver/x.mp4');
    expect($(root, '.out-files .out-empty').hidden).toBe(true);
    expect($(root, '.out-files-count').textContent).toContain('4');
  });

  it('shows the empty files note when nothing was written', () => {
    const { root } = setup({ builds: builds({ projects: [], sheets: [], deliver: [] }) });
    expect($(root, '.out-files .out-empty').hidden).toBe(false);
    expect($$(root, '.out-files .out-file')).toHaveLength(0);
  });

  it('copies the path of a written file', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const { root } = setup({ builds: builds() });
    click($$(root, '.out-files .out-file')[1].querySelector('button'));
    await flush(6);
    expect(writeText).toHaveBeenCalledWith('/o/b.fvxproj');
  });

  it('refreshes the lists when the builds change', () => {
    const { root, store } = setup({ builds: builds() });
    store.set({ builds: builds({ documents: [], projects: [] }) }, 'builds');
    expect($$(root, '.out-docs .out-doc')).toHaveLength(0);
    expect($$(root, '.out-files .out-file')).toHaveLength(2);
  });
});

describe('outputs save as template', () => {
  const withDoc = (): AnyObj => ({
    builds: { builds: [], projects: [], sheets: [], deliver: [], documents: [{ key: 'd1', cut: 'c15', template: 'launch', aspect: '16:9', path: '/k/d1.json', mtime: 1 }] },
    templates: [{ id: 'launch', name: 'Launch film' }],
  });
  const saveBtn = (root: ParentNode): HTMLElement => $(root, '.out-doc button');

  it('offers a form with the name and id taken from the template and cut', async () => {
    const { root, ctx } = setup(withDoc());
    click(saveBtn(root));
    await flush();
    const form = ctx.dialogs.form.mock.calls[0][0];
    const byName = Object.fromEntries(form.fields.map((f: AnyObj) => [f.name, f]));
    expect(byName.name.value).toBe('Launch film (c15)');
    expect(byName.id.value).toBe('launch-c15');
    expect(byName.id.pattern.test('Upper')).toBe(false);
    expect(byName.id.pattern.test('ok-id-2')).toBe(true);
  });

  it('saves with the entered name and id and confirms with a toast', async () => {
    const { root, ctx, store } = setup(withDoc());
    ctx.dialogs.form.mockResolvedValueOnce({ name: 'My film', id: 'my-film' });
    click(saveBtn(root));
    await flush(8);
    expect(store.saveAsTemplate).toHaveBeenCalledWith({ key: 'd1', id: 'my-film', name: 'My film' });
    expect(ctx.toast.mock.calls[0][0]).toContain('saved-id');
    expect(ctx.toast.mock.calls[0][1]).toBe('ok');
  });

  it('does nothing when the form is cancelled', async () => {
    const { root, store } = setup(withDoc());
    click(saveBtn(root));
    await flush(8);
    expect(store.saveAsTemplate).not.toHaveBeenCalled();
  });

  it('shows the server problem and asks again with the entered values', async () => {
    const { root, ctx, store } = setup(withDoc());
    ctx.dialogs.form.mockResolvedValueOnce({ name: 'Mine', id: 'taken' }).mockResolvedValueOnce(null);
    store.saveAsTemplate.mockRejectedValueOnce(new Error('That id is taken'));
    click(saveBtn(root));
    await flush(12);
    expect(ctx.dialogs.form).toHaveBeenCalledTimes(2);
    const second = ctx.dialogs.form.mock.calls[1][0];
    expect(second.intro).toBe('That id is taken');
    expect(second.fields.find((f: AnyObj) => f.name === 'name').value).toBe('Mine');
    expect(second.fields.find((f: AnyObj) => f.name === 'id').value).toBe('taken');
    expect(ctx.toast).not.toHaveBeenCalled();
  });

  it('does nothing for a document that is gone', async () => {
    const { root, ctx, store } = setup(withDoc());
    const button = saveBtn(root);
    store.set({ builds: { builds: [], projects: [], sheets: [], deliver: [], documents: [] } }, 'builds');
    click(button);
    await flush(8);
    expect(ctx.dialogs.form).not.toHaveBeenCalled();
  });
});

describe('outputs saved settings', () => {
  it('restores the settings saved by an earlier session', () => {
    localStorage.setItem('formpromo.outputs', JSON.stringify({ film: { blur: 6, sfx: false, out: '/saved/out.mp4', frames: '0, 5' }, formencoder: { timeout: 90 } }));
    const { root } = setup();
    const f = row(root, 'film');
    expect(($(f, '[data-opt=out]') as HTMLInputElement).value).toBe('/saved/out.mp4');
    expect(($(f, '[data-opt=frames]') as HTMLInputElement).value).toBe('0, 5');
    expect(($(f, '[data-slot=blur] input.input') as HTMLInputElement).value).toBe('6');
    expect(($(f, '.out-switch input') as HTMLInputElement).checked).toBe(false);
    expect(($(row(root, 'formencoder'), '[data-opt=timeout]') as HTMLInputElement).value).toBe('90');
  });

  it('uses the defaults when the saved settings are not valid JSON', () => {
    localStorage.setItem('formpromo.outputs', '{not json');
    const { root } = setup();
    expect(($(row(root, 'film'), '[data-slot=blur] input.input') as HTMLInputElement).value).toBe('4');
    expect(($(row(root, 'film'), '.out-switch input') as HTMLInputElement).checked).toBe(true);
    expect(($(row(root, 'formencoder'), '[data-opt=timeout]') as HTMLInputElement).value).toBe('3600');
  });

  it('saves a changed setting for the next session', () => {
    const { root } = setup();
    type($(row(root, 'formcut'), '[data-opt=out]') as HTMLInputElement, '/keep/me.fc');
    const saved = JSON.parse(localStorage.getItem('formpromo.outputs') ?? '{}');
    expect(saved.formcut.out).toBe('/keep/me.fc');
    expect(saved.film.blur).toBe(4);
  });

  it('keeps the other default settings when only some were saved', () => {
    localStorage.setItem('formpromo.outputs', JSON.stringify({ film: { blur: 2 } }));
    const { root } = setup();
    expect(($(row(root, 'film'), '.out-switch input') as HTMLInputElement).checked).toBe(true);
    expect(($(row(root, 'film'), '[data-slot=blur] input.input') as HTMLInputElement).value).toBe('2');
  });
});

describe('outputs polling and lifecycle', () => {
  it('refreshes the outputs and builds when shown and polls every five seconds', () => {
    vi.useFakeTimers();
    const { handle, store } = setup();
    handle.shown();
    expect(store.refreshOutputs).toHaveBeenCalledTimes(1);
    expect(store.refreshBuilds).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(4999);
    expect(store.refreshOutputs).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(store.refreshOutputs).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(10000);
    expect(store.refreshOutputs).toHaveBeenCalledTimes(4);
  });

  it('stops polling when hidden and ignores window focus while hidden', () => {
    vi.useFakeTimers();
    const { handle, store } = setup();
    handle.shown();
    handle.hidden();
    store.refreshOutputs.mockClear();
    vi.advanceTimersByTime(20000);
    window.dispatchEvent(new Event('focus'));
    expect(store.refreshOutputs).not.toHaveBeenCalled();
  });

  it('refreshes the outputs when the window regains focus while shown', () => {
    vi.useFakeTimers();
    const { handle, store } = setup();
    handle.shown();
    store.refreshOutputs.mockClear();
    window.dispatchEvent(new Event('focus'));
    expect(store.refreshOutputs).toHaveBeenCalledTimes(1);
  });

  it('stops everything after dispose', () => {
    vi.useFakeTimers();
    const { handle, store, root } = setup();
    handle.shown();
    handle.dispose();
    store.refreshOutputs.mockClear();
    vi.advanceTimersByTime(20000);
    window.dispatchEvent(new Event('focus'));
    expect(store.refreshOutputs).not.toHaveBeenCalled();
    store.set({ outputs: [] }, 'outputs');
    expect($(row(root, 'film'), '.out-chip').textContent).not.toBe('');
    expect($(row(root, 'film'), '.out-chip').getAttribute('data-tone')).toBe('ok');
  });
});

describe('outputs descriptor', () => {
  it('is a page panel with the outputs id', () => {
    expect(outputs.id).toBe('outputs');
    expect(outputs.placement).toBe('page');
  });

  it('badges the number of active output jobs and nothing when none run', () => {
    const ctx = makeCtx({ jobs: { a: makeJob({ id: 'a', kind: 'film', state: 'running' }), b: makeJob({ id: 'b', kind: 'encode', state: 'queued' }), c: makeJob({ id: 'c', kind: 'ingest', state: 'running' }), d: makeJob({ id: 'd', kind: 'film', state: 'done' }), e: makeJob({ id: 'e', kind: 'contact-sheet', state: 'running' }) } });
    expect(outputs.badge?.(ctx.store)).toEqual({ text: '3', tone: 'ok' });
    const idle = makeCtx({ jobs: { c: makeJob({ id: 'c', kind: 'ingest', state: 'running' }) } });
    expect(outputs.badge?.(idle.store)).toBeNull();
  });
});
