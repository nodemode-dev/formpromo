import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@src/ui/toast';

const root = (): HTMLElement => document.getElementById('toast-root') as HTMLElement;
const texts = (): string[] => Array.from(root().children).map((n) => n.textContent ?? '');

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '<div id="toast-root"></div>';
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('toast', () => {
  it('does nothing when there is no toast root', () => {
    document.body.innerHTML = '';
    expect(() => toast('hello')).not.toThrow();
    expect(document.body.children).toHaveLength(0);
  });

  it('adds a status message with the text', () => {
    toast('Saved');
    expect(root().children).toHaveLength(1);
    const node = root().firstElementChild as HTMLElement;
    expect(node.textContent).toBe('Saved');
    expect(node.getAttribute('role')).toBe('status');
    expect(node.className).toBe('toast');
  });

  it('shows text as text and not as markup', () => {
    toast('<b>bold</b>');
    expect(root().querySelector('b')).toBeNull();
    expect(texts()).toEqual(['<b>bold</b>']);
  });

  it('marks error and ok messages with their own class', () => {
    toast('bad', 'error');
    toast('good', 'ok');
    const classes = Array.from(root().children).map((n) => n.className);
    expect(classes).toEqual(['toast is-error', 'toast is-ok']);
  });

  it('removes an info message after 3.6 seconds and not before', () => {
    toast('later');
    vi.advanceTimersByTime(3599);
    expect(texts()).toEqual(['later']);
    vi.advanceTimersByTime(1);
    expect(texts()).toEqual([]);
  });

  it('keeps an error message for 6 seconds', () => {
    toast('bad', 'error');
    vi.advanceTimersByTime(5999);
    expect(texts()).toEqual(['bad']);
    vi.advanceTimersByTime(1);
    expect(texts()).toEqual([]);
  });

  it('shows the same message once and restarts its timer when it repeats', () => {
    toast('again');
    vi.advanceTimersByTime(3000);
    toast('again');
    expect(texts()).toEqual(['again']);
    vi.advanceTimersByTime(3000);
    expect(texts()).toEqual(['again']);
    vi.advanceTimersByTime(600);
    expect(texts()).toEqual([]);
  });

  it('treats the same text with a different kind as a different message', () => {
    toast('same');
    toast('same', 'error');
    expect(root().children).toHaveLength(2);
  });

  it('keeps at most four messages and drops the oldest', () => {
    for (const t of ['one', 'two', 'three', 'four', 'five']) toast(t);
    expect(texts()).toEqual(['two', 'three', 'four', 'five']);
  });

  it('removes each message on its own timer', () => {
    toast('first');
    vi.advanceTimersByTime(2000);
    toast('second');
    vi.advanceTimersByTime(1600);
    expect(texts()).toEqual(['second']);
    vi.advanceTimersByTime(2000);
    expect(texts()).toEqual([]);
  });
});
