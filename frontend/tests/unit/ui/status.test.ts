import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StatusBar } from '@src/ui/status';
import type { State } from '@src/engine/store';
import type { Job } from '@src/engine/types';
import { VERSION } from '@src/version';

const GB = 1024 ** 3;

const html = `<div class="cv-status">
<span class="cv-st-engine"><span class="cv-st-engine-text"></span></span>
<span class="cv-st-mem"></span>
<span class="cv-st-hint"></span>
<button type="button" class="cv-st-busy"><span class="cv-st-bar"><i></i></span><span class="cv-st-steps"></span></button>
<span class="cv-st-ver"></span>
</div>`;

const job = (id: string, patch: Partial<Job> = {}): Job => ({ id, kind: 'film', params: {}, state: 'running', progress: null, message: '', started: 1, ended: null, result: null, error: null, ...patch });

const stateOf = (patch: Partial<State> = {}): State => ({ conn: 'up', boot: { version: '9.9.9' }, jobs: {}, ...patch }) as unknown as State;

const byId = (...jobs: Job[]): Record<string, Job> => Object.fromEntries(jobs.map((j) => [j.id, j]));

let get: ReturnType<typeof vi.fn>;
let cancelJob: ReturnType<typeof vi.fn>;
let showOutputs: ReturnType<typeof vi.fn>;
let bar: StatusBar;
let root: HTMLElement;

const one = (sel: string): HTMLElement => root.querySelector(sel) as HTMLElement;

const setVisibility = (v: 'visible' | 'hidden'): void => {
  Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
};

beforeEach(() => {
  vi.useFakeTimers();
  setVisibility('visible');
  document.body.innerHTML = `<div id="overlay-root"></div>${html}`;
  root = document.querySelector('.cv-status') as HTMLElement;
  get = vi.fn().mockResolvedValue({ memory: { used: 4 * GB, total: 16 * GB } });
  cancelJob = vi.fn().mockResolvedValue(undefined);
  showOutputs = vi.fn();
  bar = new StatusBar(root, { cancelJob } as never, { get } as never, showOutputs as never);
});

afterEach(() => {
  bar.render(stateOf({ conn: 'down' }));
  vi.useRealTimers();
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  document.body.innerHTML = '';
});

describe('engine indicator', () => {
  it('shows the app version in the footer', () => {
    expect(one('.cv-st-ver').textContent).toBe(`v${VERSION}`);
  });

  it('shows the engine version when connected', () => {
    bar.render(stateOf());
    expect(one('.cv-st-engine').getAttribute('data-state')).toBe('up');
    expect(one('.cv-st-engine-text').textContent).toBe('Engine 9.9.9');
    expect(one('.cv-st-engine').title).toContain(VERSION);
  });

  it('shows just Engine when connected without a version', () => {
    bar.render(stateOf({ boot: null }));
    expect(one('.cv-st-engine-text').textContent).toBe('Engine');
  });

  it('adds the desktop marker inside the desktop shell', () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    bar.render(stateOf());
    expect(one('.cv-st-engine-text').textContent).toContain('desktop');
  });

  it('says the engine is offline when down and the session is lost when denied', () => {
    bar.render(stateOf({ conn: 'down' }));
    expect(one('.cv-st-engine-text').textContent).toBe('Engine offline');
    expect(one('.cv-st-hint').textContent).toBe('Reconnecting');
    expect(one('.cv-st-hint').getAttribute('data-tone')).toBe('warn');
    bar.render(stateOf({ conn: 'denied' }));
    expect(one('.cv-st-engine-text').textContent).toBe('No session');
    expect(one('.cv-st-hint').getAttribute('data-tone')).toBe('error');
    expect(one('.cv-st-engine').getAttribute('data-state')).toBe('denied');
  });
});

describe('jobs summary', () => {
  it('shows the first active message with the job kind name', () => {
    bar.render(stateOf({ jobs: byId(job('a', { message: 'rendering' }), job('b', { message: 'later' })) }));
    expect(one('.cv-st-hint').textContent).toBe('Film: rendering');
  });

  it('skips active jobs without a message and ignores finished ones', () => {
    bar.render(stateOf({ jobs: byId(job('a', { state: 'done', message: 'old' }), job('b'), job('c', { kind: 'encode', message: 'encoding' })) }));
    expect(one('.cv-st-hint').textContent).toBe('FormEncoder: encoding');
  });

  it('clears the hint and the tone when nothing is running', () => {
    bar.render(stateOf({ conn: 'down' }));
    bar.render(stateOf());
    expect(one('.cv-st-hint').textContent).toBe('');
    expect(one('.cv-st-hint').hasAttribute('data-tone')).toBe(false);
  });

  it('averages the known progress of the active jobs into a percentage', () => {
    bar.render(stateOf({ jobs: byId(job('a', { progress: 0.2 }), job('b', { progress: 0.6 }), job('c', { progress: null })) }));
    expect(one('.cv-st-bar').getAttribute('aria-valuenow')).toBe('40');
    expect(one('.cv-st-bar').style.getPropertyValue('--p')).toBe('40%');
    expect(one('.cv-st-steps').textContent).toBe('3 jobs · 40%');
  });

  it('clamps progress values outside zero to one', () => {
    bar.render(stateOf({ jobs: byId(job('a', { progress: 3 }), job('b', { progress: -2 })) }));
    expect(one('.cv-st-bar').getAttribute('aria-valuenow')).toBe('50');
  });

  it('shows only the percentage for a single job', () => {
    bar.render(stateOf({ jobs: byId(job('a', { progress: 0.5 })) }));
    expect(one('.cv-st-steps').textContent).toBe('50%');
  });

  it('has no percentage and an empty bar when no active job reports progress', () => {
    bar.render(stateOf({ jobs: byId(job('a'), job('b')) }));
    expect(one('.cv-st-bar').hasAttribute('aria-valuenow')).toBe(false);
    expect(one('.cv-st-bar').style.getPropertyValue('--p')).toBe('0%');
    expect(one('.cv-st-steps').textContent).toBe('2 jobs');
  });

  it('shows the busy indicator after a delay while a job runs and hides it after the job ends', () => {
    const busy = one('.cv-st-busy');
    bar.render(stateOf({ jobs: byId(job('a')) }));
    expect(busy.classList.contains('is-shown')).toBe(false);
    vi.advanceTimersByTime(300);
    expect(busy.classList.contains('is-shown')).toBe(true);
    bar.render(stateOf());
    vi.advanceTimersByTime(300);
    expect(busy.classList.contains('is-shown')).toBe(false);
  });

  it('never shows the busy indicator for a job that finishes within the delay', () => {
    const busy = one('.cv-st-busy');
    bar.render(stateOf({ jobs: byId(job('a')) }));
    vi.advanceTimersByTime(100);
    bar.render(stateOf());
    vi.advanceTimersByTime(1000);
    expect(busy.classList.contains('is-shown')).toBe(false);
  });
});

describe('jobs popover', () => {
  const overlay = (): HTMLElement => document.querySelector('.cv-jobs') as HTMLElement;

  it('toggles the jobs list from the busy button', () => {
    one('.cv-st-busy').click();
    expect(overlay().hidden).toBe(false);
    one('.cv-st-busy').click();
    expect(overlay().hidden).toBe(true);
  });

  it('lists active jobs and stops one through the store', () => {
    bar.render(stateOf({ jobs: byId(job('a', { progress: 0.5 }), job('b', { state: 'done' })) }));
    expect(overlay().querySelectorAll('.cv-jobs-row')).toHaveLength(1);
    (overlay().querySelector('.cv-jobs-stop') as HTMLButtonElement).click();
    expect(cancelJob).toHaveBeenCalledWith('a');
  });

  it('swallows a failed cancel', async () => {
    cancelJob.mockRejectedValue(new Error('gone'));
    bar.render(stateOf({ jobs: byId(job('a')) }));
    (overlay().querySelector('.cv-jobs-stop') as HTMLButtonElement).click();
    await Promise.resolve();
    expect(cancelJob).toHaveBeenCalled();
  });

  it('opens the outputs page from the list', () => {
    one('.cv-st-busy').click();
    (overlay().querySelector('.cv-jobs-all') as HTMLButtonElement).click();
    expect(showOutputs).toHaveBeenCalledTimes(1);
    expect(overlay().hidden).toBe(true);
  });
});

describe('memory polling', () => {
  it('polls the health endpoint as soon as the engine is up and shows memory use', async () => {
    bar.render(stateOf());
    await vi.advanceTimersByTimeAsync(0);
    expect(get).toHaveBeenCalledWith('/api/health');
    expect(one('.cv-st-mem').textContent).toBe('Memory 4.0 of 16 GB');
    expect(one('.cv-st-mem').title).toContain('25 percent');
    expect(one('.cv-st-mem').classList.contains('is-high')).toBe(false);
  });

  it('polls again every five seconds and not before', async () => {
    bar.render(stateOf());
    await vi.advanceTimersByTimeAsync(0);
    expect(get).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4999);
    expect(get).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(get).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(5000);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('does not start a second timer when rendered again while up', async () => {
    bar.render(stateOf());
    bar.render(stateOf());
    bar.render(stateOf());
    await vi.advanceTimersByTimeAsync(0);
    expect(get).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('stops polling when the engine goes down', async () => {
    bar.render(stateOf());
    await vi.advanceTimersByTimeAsync(0);
    bar.render(stateOf({ conn: 'down' }));
    await vi.advanceTimersByTimeAsync(20000);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('flags memory above 85 percent', async () => {
    get.mockResolvedValue({ memory: { used: 15 * GB, total: 16 * GB } });
    bar.render(stateOf());
    await vi.advanceTimersByTimeAsync(0);
    expect(one('.cv-st-mem').classList.contains('is-high')).toBe(true);
  });

  it('does not flag memory at exactly 85 percent', async () => {
    get.mockResolvedValue({ memory: { used: 85, total: 100 } });
    bar.render(stateOf());
    await vi.advanceTimersByTimeAsync(0);
    expect(one('.cv-st-mem').classList.contains('is-high')).toBe(false);
  });

  it('clears the memory text when the engine reports none or a zero total', async () => {
    bar.render(stateOf());
    await vi.advanceTimersByTimeAsync(0);
    expect(one('.cv-st-mem').textContent).not.toBe('');
    get.mockResolvedValue({ memory: null });
    await vi.advanceTimersByTimeAsync(5000);
    expect(one('.cv-st-mem').textContent).toBe('');
    get.mockResolvedValue({ memory: { used: 1, total: 0 } });
    await vi.advanceTimersByTimeAsync(5000);
    expect(one('.cv-st-mem').textContent).toBe('');
  });

  it('keeps the last reading when a poll fails', async () => {
    bar.render(stateOf());
    await vi.advanceTimersByTimeAsync(0);
    get.mockRejectedValue(new Error('offline'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(one('.cv-st-mem').textContent).toBe('Memory 4.0 of 16 GB');
  });

  it('skips polling while the window is hidden and polls when it becomes visible', async () => {
    setVisibility('hidden');
    bar.render(stateOf());
    await vi.advanceTimersByTimeAsync(5000);
    expect(get).not.toHaveBeenCalled();
    setVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('does not poll on becoming visible while the engine is down', async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(get).not.toHaveBeenCalled();
  });
});
