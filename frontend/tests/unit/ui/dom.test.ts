import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  delayedIndicator,
  el,
  escapeHtml,
  mountOnce,
  patchList,
  pendingClass,
  q,
  qa,
  reserve,
  setAttr,
  setChecked,
  setClass,
  setDisabled,
  setHidden,
  setHtml,
  setStyleVar,
  setText,
  setTitle,
  setValue,
  swapMedia,
  syncOptions,
} from '@src/ui/dom';

beforeEach(() => {
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('escapeHtml', () => {
  it('escapes the five markup characters', () => {
    expect(escapeHtml(`<a href="x" title='y'>&</a>`)).toBe('&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  });

  it('leaves plain text and the empty string alone', () => {
    expect(escapeHtml('plain text 123')).toBe('plain text 123');
    expect(escapeHtml('')).toBe('');
  });

  it('makes a script tag inert when parsed back', () => {
    const host = document.createElement('div');
    host.innerHTML = `<p>${escapeHtml('<script>window.pwned = 1</script><img src=x onerror=alert(1)>')}</p>`;
    expect(host.querySelector('script')).toBeNull();
    expect(host.querySelector('img')).toBeNull();
    expect(host.textContent).toContain('<script>');
  });

  it('does not double escape ampersands in one pass', () => {
    expect(escapeHtml('&amp;')).toBe('&amp;amp;');
  });
});

describe('el, q and qa', () => {
  it('builds the first element and trims surrounding whitespace', () => {
    const n = el('  <button class="b" type="button">Go</button>  ');
    expect(n.tagName).toBe('BUTTON');
    expect(n.textContent).toBe('Go');
  });

  it('q finds a descendant and throws naming a missing selector', () => {
    const n = el('<div><span class="a"></span></div>');
    expect(q(n, '.a').tagName).toBe('SPAN');
    expect(() => q(n, '.missing')).toThrow('missing element: .missing');
  });

  it('qa returns all matches in document order and an empty array for none', () => {
    const n = el('<ul><li>1</li><li>2</li><li>3</li></ul>');
    expect(qa(n, 'li').map((x) => x.textContent)).toEqual(['1', '2', '3']);
    expect(qa(n, 'p')).toEqual([]);
  });
});

describe('setters write only on change', () => {
  it('setText skips an identical value and tolerates null', () => {
    const n = document.createElement('div');
    n.textContent = 'a';
    const first = n.firstChild;
    setText(n, 'a');
    expect(n.firstChild).toBe(first);
    setText(n, 'b');
    expect(n.textContent).toBe('b');
    expect(() => setText(null, 'x')).not.toThrow();
  });

  it('setClass adds, removes and tolerates null', () => {
    const n = document.createElement('div');
    setClass(n, 'on', true);
    expect(n.classList.contains('on')).toBe(true);
    setClass(n, 'on', true);
    expect(n.className).toBe('on');
    setClass(n, 'on', false);
    expect(n.classList.contains('on')).toBe(false);
    expect(() => setClass(null, 'on', true)).not.toThrow();
  });

  it('setAttr sets, replaces and removes with null', () => {
    const n = document.createElement('div');
    setAttr(n, 'data-x', '1');
    expect(n.getAttribute('data-x')).toBe('1');
    setAttr(n, 'data-x', '2');
    expect(n.getAttribute('data-x')).toBe('2');
    setAttr(n, 'data-x', null);
    expect(n.hasAttribute('data-x')).toBe(false);
    setAttr(n, 'data-x', null);
    expect(() => setAttr(null, 'a', 'b')).not.toThrow();
  });

  it('setHidden, setDisabled, setTitle and setChecked follow the given state', () => {
    const b = document.createElement('button');
    setHidden(b, true);
    expect(b.hidden).toBe(true);
    setHidden(b, false);
    expect(b.hidden).toBe(false);
    setDisabled(b, true);
    expect(b.disabled).toBe(true);
    setTitle(b, 'tip');
    expect(b.title).toBe('tip');
    const c = document.createElement('input');
    c.type = 'checkbox';
    setChecked(c, true);
    expect(c.checked).toBe(true);
    setChecked(c, false);
    expect(c.checked).toBe(false);
  });

  it('setStyleVar sets a custom property and keeps it when unchanged', () => {
    const n = document.createElement('div');
    setStyleVar(n, '--p', '40%');
    expect(n.style.getPropertyValue('--p')).toBe('40%');
    setStyleVar(n, '--p', '60%');
    expect(n.style.getPropertyValue('--p')).toBe('60%');
  });

  it('setValue does not overwrite the field being typed in', () => {
    const a = document.createElement('input');
    const b = document.createElement('input');
    document.body.append(a, b);
    a.focus();
    a.value = 'typed';
    setValue(a, 'from state');
    expect(a.value).toBe('typed');
    setValue(b, 'from state');
    expect(b.value).toBe('from state');
  });

  it('setHtml rebuilds only when the key changes', () => {
    const n = document.createElement('div');
    setHtml(n, '<b>one</b>', 'k1');
    const first = n.firstElementChild;
    setHtml(n, '<i>two</i>', 'k1');
    expect(n.firstElementChild).toBe(first);
    expect(n.innerHTML).toBe('<b>one</b>');
    setHtml(n, '<i>two</i>', 'k2');
    expect(n.innerHTML).toBe('<i>two</i>');
  });
});

describe('reserve', () => {
  it('sets only the given dimensions in pixels', () => {
    const n = document.createElement('div');
    reserve(n, { width: 120, minHeight: 40 });
    expect(n.style.width).toBe('120px');
    expect(n.style.minHeight).toBe('40px');
    expect(n.style.height).toBe('');
  });

  it('keeps a zero size and applies an aspect ratio', () => {
    const n = document.createElement('div');
    reserve(n, { width: 0, aspect: '16 / 9' });
    expect(n.style.width).toBe('0px');
    expect(n.style.aspectRatio).toBe('16 / 9');
  });
});

describe('mountOnce', () => {
  it('fills an empty host', () => {
    const host = document.createElement('div');
    mountOnce(host, '<p>hi</p>');
    expect(host.innerHTML).toBe('<p>hi</p>');
  });

  it('refuses a host that already has children', () => {
    const host = document.createElement('div');
    host.innerHTML = '<p>old</p>';
    expect(() => mountOnce(host, '<p>new</p>')).toThrow('already rendered');
    expect(host.innerHTML).toBe('<p>old</p>');
  });
});

describe('patchList', () => {
  interface Item {
    id: string;
    text: string;
  }
  const opts = (created: string[] = []) => ({
    key: (i: Item) => i.id,
    create: (i: Item) => {
      created.push(i.id);
      return el('<div></div>');
    },
    update: (n: HTMLElement, i: Item) => setText(n, i.text),
  });
  const keys = (c: HTMLElement): string[] => Array.from(c.children).map((n) => (n as HTMLElement).dataset.key ?? '');

  it('creates nodes in item order with their keys', () => {
    const c = document.createElement('div');
    patchList(c, [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], opts());
    expect(keys(c)).toEqual(['a', 'b']);
    expect(c.textContent).toBe('AB');
  });

  it('reuses the same node for the same key and updates it', () => {
    const c = document.createElement('div');
    const created: string[] = [];
    patchList(c, [{ id: 'a', text: 'A' }], opts(created));
    const node = c.firstElementChild;
    patchList(c, [{ id: 'a', text: 'A2' }], opts(created));
    expect(c.firstElementChild).toBe(node);
    expect(node?.textContent).toBe('A2');
    expect(created).toEqual(['a']);
  });

  it('removes nodes whose key left the list', () => {
    const c = document.createElement('div');
    patchList(c, [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }], opts());
    patchList(c, [{ id: 'b', text: 'B' }], opts());
    expect(keys(c)).toEqual(['b']);
  });

  it('reorders existing nodes without recreating them', () => {
    const c = document.createElement('div');
    const created: string[] = [];
    patchList(c, [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }], opts(created));
    const b = c.children[1];
    patchList(c, [{ id: 'c', text: 'C' }, { id: 'b', text: 'B' }, { id: 'a', text: 'A' }], opts(created));
    expect(keys(c)).toEqual(['c', 'b', 'a']);
    expect(c.children[1]).toBe(b);
    expect(created).toEqual(['a', 'b', 'c']);
  });

  it('inserts a new item in the middle', () => {
    const c = document.createElement('div');
    patchList(c, [{ id: 'a', text: 'A' }, { id: 'c', text: 'C' }], opts());
    patchList(c, [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }], opts());
    expect(keys(c)).toEqual(['a', 'b', 'c']);
  });

  it('empties the container for an empty list', () => {
    const c = document.createElement('div');
    patchList(c, [{ id: 'a', text: 'A' }], opts());
    patchList(c, [], opts());
    expect(c.children).toHaveLength(0);
  });

  it('leaves children without a key in front of the list in place', () => {
    const c = document.createElement('div');
    const extra = el('<button>extra</button>');
    c.appendChild(extra);
    patchList(c, [{ id: 'a', text: 'A' }], opts());
    expect(c.contains(extra)).toBe(true);
    expect(keys(c).filter(Boolean)).toEqual(['a']);
  });
});

describe('syncOptions', () => {
  it('builds options and selects the value', () => {
    const s = document.createElement('select');
    syncOptions(s, [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }], 'b');
    expect(Array.from(s.options).map((o) => [o.value, o.textContent])).toEqual([['a', 'Alpha'], ['b', 'Beta']]);
    expect(s.value).toBe('b');
  });

  it('handles an option with an empty value next to others', () => {
    const s = document.createElement('select');
    syncOptions(s, [{ value: '', label: 'Any' }, { value: 'x', label: 'X' }], '');
    expect(s.options).toHaveLength(2);
    expect(s.value).toBe('');
  });

  it('updates labels in place and drops removed options', () => {
    const s = document.createElement('select');
    syncOptions(s, [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }], 'a');
    const a = s.options[0];
    syncOptions(s, [{ value: 'a', label: 'Alpha 2' }], 'a');
    expect(s.options).toHaveLength(1);
    expect(s.options[0]).toBe(a);
    expect(a.textContent).toBe('Alpha 2');
  });
});

describe('delayedIndicator', () => {
  it('never shows when finished before the delay', () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const hide = vi.fn();
    const done = delayedIndicator(show, hide, 300, 250);
    vi.advanceTimersByTime(299);
    done();
    vi.advanceTimersByTime(1000);
    expect(show).not.toHaveBeenCalled();
    expect(hide).not.toHaveBeenCalled();
  });

  it('shows after the delay and keeps showing for the minimum time', () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const hide = vi.fn();
    const done = delayedIndicator(show, hide, 300, 250);
    vi.advanceTimersByTime(300);
    expect(show).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(100);
    done();
    vi.advanceTimersByTime(149);
    expect(hide).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('hides at once when already shown longer than the minimum', () => {
    vi.useFakeTimers();
    const hide = vi.fn();
    const done = delayedIndicator(() => undefined, hide, 300, 250);
    vi.advanceTimersByTime(800);
    done();
    vi.advanceTimersByTime(0);
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it('pendingClass adds is-shown after the delay and removes it after the minimum', () => {
    vi.useFakeTimers();
    const n = document.createElement('div');
    const done = pendingClass(n, 100, 50);
    expect(n.classList.contains('is-shown')).toBe(false);
    vi.advanceTimersByTime(100);
    expect(n.classList.contains('is-shown')).toBe(true);
    done();
    vi.advanceTimersByTime(50);
    expect(n.classList.contains('is-shown')).toBe(false);
  });
});

describe('swapMedia', () => {
  type Probe = { onload: (() => void) | null; onerror: (() => void) | null; decoding: string; decode?: () => Promise<void>; src: string };
  let probes: Probe[] = [];

  beforeEach(() => {
    probes = [];
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        decoding = '';
        decode = (): Promise<void> => Promise.resolve();
        private _src = '';
        constructor() {
          probes.push(this as unknown as Probe);
        }
        get src(): string {
          return this._src;
        }
        set src(v: string) {
          this._src = v;
        }
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves at once without a probe when the source is already set', async () => {
    const img = document.createElement('img');
    img.setAttribute('src', '/a.png');
    await swapMedia(img, '/a.png');
    expect(probes).toHaveLength(0);
  });

  it('swaps the source only after the probe has loaded', async () => {
    const img = document.createElement('img');
    img.setAttribute('src', '/a.png');
    const p = swapMedia(img, '/b.png');
    expect(probes[0].src).toBe('/b.png');
    expect(img.getAttribute('src')).toBe('/a.png');
    probes[0].onload?.();
    await p;
    expect(img.getAttribute('src')).toBe('/b.png');
  });

  it('rejects and keeps the old source when the probe fails', async () => {
    const img = document.createElement('img');
    img.setAttribute('src', '/a.png');
    const p = swapMedia(img, '/missing.png');
    probes[0].onerror?.();
    await expect(p).rejects.toThrow('media load failed: /missing.png');
    expect(img.getAttribute('src')).toBe('/a.png');
  });

  it('still swaps when decoding rejects', async () => {
    const img = document.createElement('img');
    const p = swapMedia(img, '/c.png');
    probes[0].decode = () => Promise.reject(new Error('bad decode'));
    probes[0].onload?.();
    await p;
    expect(img.getAttribute('src')).toBe('/c.png');
  });
});
