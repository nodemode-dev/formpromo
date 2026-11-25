import { afterEach, describe, expect, it } from 'vitest';
import { cssToken, el, q, setClass, setDisabled, setHidden, setText } from '@src/dock/dom';

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('style');
});

describe('el', () => {
  it('builds an element from html, ignoring surrounding whitespace', () => {
    const node = el('  \n <p class="x">hi <b>there</b></p>\n ');
    expect(node.tagName).toBe('P');
    expect(node.className).toBe('x');
    expect(node.querySelector('b')?.textContent).toBe('there');
    expect(node.ownerDocument).toBe(document);
  });

  it('keeps only the first top level element', () => {
    expect(el('<i>a</i><u>b</u>').tagName).toBe('I');
  });
});

describe('q', () => {
  it('returns the first match and throws naming the selector when missing', () => {
    const root = el('<div><a class="k"></a><a class="k" id="second"></a></div>');
    expect(q(root, '.k')).toBe(root.firstElementChild);
    expect(() => q(root, '.nope')).toThrow('missing element: .nope');
  });
});

describe('setters', () => {
  it('setText changes text only when different and tolerates null', () => {
    const p = el('<p>one</p>');
    const first = p.firstChild;
    setText(p, 'one');
    expect(p.firstChild).toBe(first);
    setText(p, 'two');
    expect(p.textContent).toBe('two');
    expect(() => setText(null, 'x')).not.toThrow();
  });

  it('setText writes text, not markup', () => {
    const p = el('<p></p>');
    setText(p, '<b>x</b>');
    expect(p.querySelector('b')).toBeNull();
    expect(p.textContent).toBe('<b>x</b>');
  });

  it('setClass turns a class on and off and tolerates null', () => {
    const p = el('<p class="a"></p>');
    setClass(p, 'b', true);
    expect(p.className).toBe('a b');
    setClass(p, 'b', true);
    expect(p.className).toBe('a b');
    setClass(p, 'b', false);
    expect(p.className).toBe('a');
    expect(() => setClass(null, 'b', true)).not.toThrow();
  });

  it('setHidden and setDisabled set and clear their flags', () => {
    const b = el<HTMLButtonElement>('<button></button>');
    setHidden(b, true);
    expect(b.hidden).toBe(true);
    setHidden(b, false);
    expect(b.hidden).toBe(false);
    setDisabled(b, true);
    expect(b.disabled).toBe(true);
    setDisabled(b, false);
    expect(b.disabled).toBe(false);
  });
});

describe('cssToken', () => {
  it('returns the trimmed custom property or the fallback when unset', () => {
    document.documentElement.style.setProperty('--probe-token', '  12px ');
    expect(cssToken('--probe-token', 'fb')).toBe('12px');
    expect(cssToken('--probe-missing', 'fb')).toBe('fb');
  });
});
