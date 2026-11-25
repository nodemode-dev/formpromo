import { describe, expect, it } from 'vitest';
import { SENTENCES, STRINGS, fill, lead, strings, type StringKey } from '@src/dock/strings';

const words = { app: 'AppName', noun: 'thing', example: 'do it', lead: 'Talk to {app} about the {noun}', start: './run' };

describe('fill', () => {
  it('replaces every placeholder, including repeats', () => {
    expect(fill('{a} and {a} and {b}', { a: 'x', b: 2 })).toBe('x and x and 2');
  });

  it('leaves unknown placeholders and text without braces untouched', () => {
    expect(fill('keep {unknown} here', { a: 'x' })).toBe('keep {unknown} here');
    expect(fill('no braces', { a: 'x' })).toBe('no braces');
  });

  it('does not treat an empty string value as missing and keeps zero', () => {
    expect(fill('[{a}]', { a: '' })).toBe('[]');
    expect(fill('{n}', { n: 0 })).toBe('0');
  });

  it('does not expand placeholders found inside inserted values', () => {
    expect(fill('{a}', { a: '{b}', b: 'no' })).toBe('{b}');
  });
});

describe('strings', () => {
  const say = (extra: Record<string, unknown> = {}) => strings({ words, t: (_k: string, e: string) => e, ...extra } as never);

  it('fills the app, noun and example words into the default text', () => {
    const s = say();
    expect(s('askPlaceholder')).toContain('thing');
    expect(s('askPlaceholder')).not.toContain('{');
    expect(s('tourChatBody')).toContain('do it');
    expect(s('tourChatBody')).toContain('AppName');
  });

  it('fills the start command and falls back to empty when none is configured', () => {
    expect(say()('offlineStart')).toContain('./run');
    const bare = strings({ words: { ...words, start: undefined }, t: (_k: string, e: string) => e } as never);
    expect(bare('offlineStart')).not.toContain('{start}');
  });

  it('lets an adapter override a string and uses the override over the default', () => {
    const s = strings({ words, strings: { empty: 'Nothing for {app}' }, t: (_k: string, e: string) => e } as never);
    expect(s('empty')).toBe('Nothing for AppName');
    expect(s('copy')).toBe(STRINGS.copy);
  });

  it('passes the key and the english text through the translator before filling', () => {
    const seen: Array<[string, string]> = [];
    const s = strings({ words, t: (k: string, e: string) => { seen.push([k, e]); return `[${e}]`; } } as never);
    expect(s('copy')).toBe('[Copy]');
    expect(seen).toEqual([['copy', 'Copy']]);
  });

  it('lets explicit variables override words and fills runtime placeholders', () => {
    const s = say();
    expect(s('tourCount', { n: 2, total: 5 })).toContain('2');
    expect(s('tourCount', { n: 2, total: 5 })).toContain('5');
    expect(s('programReady', { program: 'Tool9' })).toContain('Tool9');
    expect(s('consentTitle', { agent: 'zed', app: 'Other' })).toContain('Other');
  });

  it('leaves no unfilled app or noun placeholder in any default sentence', () => {
    const s = say();
    for (const key of Object.keys(STRINGS) as StringKey[]) {
      const out = s(key, { n: 1, total: 1, agent: 'a', what: 'w', tool: 't', program: 'p', chord: 'c' });
      expect(out, key).not.toMatch(/\{(app|noun|example|start|n|total|agent|what|tool|program|chord)\}/);
    }
  });
});

describe('lead', () => {
  it('fills the lead sentence from the words and runs it through the translator', () => {
    expect(lead({ words, t: (_k: string, e: string) => e } as never)).toBe('Talk to AppName about the thing');
    expect(lead({ words, t: (k: string, e: string) => (k === 'lead' ? `${e}!` : e) } as never)).toBe('Talk to AppName about the thing!');
  });
});

describe('SENTENCES', () => {
  it('lists every default string once in table order', () => {
    expect(SENTENCES).toEqual(Object.values(STRINGS));
    expect(SENTENCES.length).toBe(Object.keys(STRINGS).length);
  });
});
