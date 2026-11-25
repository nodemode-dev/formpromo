import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Job } from '@src/engine/types';
import { JobsList, jobName } from '@src/ui/jobs-list';

function job(over: Partial<Job> & { id: string }): Job {
  return { kind: 'film', params: {}, state: 'running', progress: null, message: '', started: 1, ended: null, result: null, error: null, ...over };
}

function make() {
  const stop = vi.fn();
  const showAll = vi.fn();
  const list = new JobsList(stop, showAll);
  const root = document.getElementById('overlay-root') as HTMLElement;
  const box = root.querySelector('.cv-jobs') as HTMLElement;
  const rows = (): HTMLElement[] => Array.from(box.querySelectorAll<HTMLElement>('.cv-jobs-row'));
  return { list, stop, showAll, box, rows };
}

function anchor(rect: Partial<DOMRect>): HTMLElement {
  const a = document.createElement('button');
  a.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}), ...rect }) as DOMRect;
  document.body.appendChild(a);
  return a;
}

beforeEach(() => {
  document.body.innerHTML = '<div id="overlay-root"></div>';
});

describe('jobName', () => {
  it('names the known kinds', () => {
    expect(jobName(job({ id: '1', kind: 'film' }))).toBe('Film');
    expect(jobName(job({ id: '1', kind: 'encode' }))).toBe('FormEncoder');
    expect(jobName(job({ id: '1', kind: 'contact-sheet' }))).toBe('Contact sheet');
  });

  it('falls back to the raw kind for an unknown one', () => {
    expect(jobName(job({ id: '1', kind: 'mystery' }))).toBe('mystery');
  });

  it('gives the raw kind for names that only an object prototype carries', () => {
    for (const kind of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) expect(jobName(job({ id: '1', kind }))).toBe(kind);
  });
});

describe('JobsList rows', () => {
  it('lists only queued and running jobs, oldest start first', () => {
    const { list, rows } = make();
    list.update([
      job({ id: 'late', kind: 'preview', started: 30 }),
      job({ id: 'done', state: 'done' }),
      job({ id: 'early', kind: 'film', started: 10 }),
      job({ id: 'bad', state: 'error' }),
      job({ id: 'q', kind: 'encode', state: 'queued', started: null }),
    ]);
    expect(rows().map((r) => r.dataset.key)).toEqual(['q', 'early', 'late']);
  });

  it('shows the percent rounded and sets the bar variable', () => {
    const { list, rows } = make();
    list.update([job({ id: 'a', progress: 0.456 })]);
    const r = rows()[0];
    expect(r.querySelector('.cv-jobs-pct')?.textContent).toBe('46%');
    expect((r.querySelector('.cv-jobs-bar') as HTMLElement).style.getPropertyValue('--p')).toBe('46%');
  });

  it('clamps progress below zero and above one', () => {
    const { list, rows } = make();
    list.update([job({ id: 'lo', progress: -0.5, started: 1 }), job({ id: 'hi', progress: 7, started: 2 })]);
    const [lo, hi] = rows();
    expect(lo.querySelector('.cv-jobs-pct')?.textContent).toBe('0%');
    expect(hi.querySelector('.cv-jobs-pct')?.textContent).toBe('100%');
    expect((hi.querySelector('.cv-jobs-bar') as HTMLElement).style.getPropertyValue('--p')).toBe('100%');
  });

  it('shows Queued for a queued job without progress and nothing for a running one', () => {
    const { list, rows } = make();
    list.update([job({ id: 'q', state: 'queued', started: 1 }), job({ id: 'r', state: 'running', started: 2 })]);
    const [q, r] = rows();
    expect(q.querySelector('.cv-jobs-pct')?.textContent).toBe('Queued');
    expect(r.querySelector('.cv-jobs-pct')?.textContent).toBe('');
    expect((r.querySelector('.cv-jobs-bar') as HTMLElement).style.getPropertyValue('--p')).toBe('0%');
  });

  it('puts the message in the title of the name', () => {
    const { list, rows } = make();
    list.update([job({ id: 'a', kind: 'film', message: 'Encoding frame 4' }), job({ id: 'b', kind: 'preview', message: '', started: 2 })]);
    const [a, b] = rows();
    expect((a.querySelector('.cv-jobs-name') as HTMLElement).title).toBe('Film: Encoding frame 4');
    expect((b.querySelector('.cv-jobs-name') as HTMLElement).title).toBe('Preview');
  });

  it('keeps the row node for a job as its progress changes', () => {
    const { list, rows } = make();
    list.update([job({ id: 'a', progress: 0.1 })]);
    const node = rows()[0];
    list.update([job({ id: 'a', progress: 0.9 })]);
    expect(rows()[0]).toBe(node);
    expect(node.querySelector('.cv-jobs-pct')?.textContent).toBe('90%');
  });

  it('removes the row when a job finishes', () => {
    const { list, rows } = make();
    list.update([job({ id: 'a' }), job({ id: 'b', started: 2 })]);
    list.update([job({ id: 'a', state: 'done' }), job({ id: 'b', started: 2 })]);
    expect(rows().map((r) => r.dataset.key)).toEqual(['b']);
  });

  it('shows the count and hides the empty note only while jobs run', () => {
    const { list, box } = make();
    const count = box.querySelector('.cv-jobs-count') as HTMLElement;
    const empty = box.querySelector('.cv-jobs-empty') as HTMLElement;
    list.update([]);
    expect(count.textContent).toBe('');
    expect(empty.hidden).toBe(false);
    list.update([job({ id: 'a' }), job({ id: 'b', started: 2 })]);
    expect(count.textContent).toBe('2 running');
    expect(empty.hidden).toBe(true);
  });

  it('stops the job whose button was pressed', () => {
    const { list, rows, stop } = make();
    list.update([job({ id: 'a' }), job({ id: 'b', started: 2 })]);
    (rows()[1].querySelector('.cv-jobs-stop') as HTMLElement).click();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledWith('b');
  });

  it('rebinds the stop button when the row is reused', () => {
    const { list, rows, stop } = make();
    list.update([job({ id: 'a' })]);
    list.update([job({ id: 'a', progress: 0.5 })]);
    (rows()[0].querySelector('.cv-jobs-stop') as HTMLElement).click();
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('JobsList popover', () => {
  it('starts hidden', () => {
    const { list, box } = make();
    expect(list.isOpen).toBe(false);
    expect(box.hidden).toBe(true);
  });

  it('opens above the anchor with variables from its position', () => {
    const { list, box } = make();
    vi.stubGlobal('innerWidth', 1000);
    vi.stubGlobal('innerHeight', 800);
    list.show(anchor({ right: 940, top: 760 }));
    expect(list.isOpen).toBe(true);
    expect(box.style.getPropertyValue('--jobs-right')).toBe('60px');
    expect(box.style.getPropertyValue('--jobs-bottom')).toBe('46px');
    vi.unstubAllGlobals();
  });

  it('keeps at least 8px from the right edge', () => {
    const { list, box } = make();
    vi.stubGlobal('innerWidth', 1000);
    list.show(anchor({ right: 999, top: 10 }));
    expect(box.style.getPropertyValue('--jobs-right')).toBe('8px');
    vi.unstubAllGlobals();
  });

  it('toggles open and closed', () => {
    const { list } = make();
    const a = anchor({});
    list.toggle(a);
    expect(list.isOpen).toBe(true);
    list.toggle(a);
    expect(list.isOpen).toBe(false);
  });

  it('closes on Escape and ignores other keys', () => {
    const { list } = make();
    list.show(anchor({}));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(list.isOpen).toBe(true);
    const esc = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    document.dispatchEvent(esc);
    expect(list.isOpen).toBe(false);
    expect(esc.defaultPrevented).toBe(true);
  });

  it('closes on a press outside but not inside it or on the anchor', () => {
    const { list, box } = make();
    const a = anchor({});
    list.show(a);
    box.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(list.isOpen).toBe(true);
    a.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(list.isOpen).toBe(true);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(list.isOpen).toBe(false);
  });

  it('closes on window resize', () => {
    const { list } = make();
    list.show(anchor({}));
    window.dispatchEvent(new Event('resize'));
    expect(list.isOpen).toBe(false);
  });

  it('hides and calls showAll from the Outputs button', () => {
    const { list, box, showAll } = make();
    list.show(anchor({}));
    (box.querySelector('.cv-jobs-all') as HTMLElement).click();
    expect(showAll).toHaveBeenCalledTimes(1);
    expect(list.isOpen).toBe(false);
  });
});
