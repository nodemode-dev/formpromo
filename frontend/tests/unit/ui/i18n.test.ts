import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@src/ui/i18n/langs', () => ({
  LANG_CODES: ['en', 'de', 'de-ch'],
  LANG_NAMES: [['en', 'English'], ['de', 'Deutsch'], ['de-ch', 'Schwiizerduetsch']],
  LANG_PARENT: { 'de-ch': 'de' },
  isLang: (v: unknown) => typeof v === 'string' && ['en', 'de', 'de-ch'].includes(v),
}));

async function load() {
  vi.resetModules();
  return import('@src/ui/i18n');
}

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
  document.documentElement.lang = '';
});

describe('English passthrough', () => {
  it('returns the text unchanged', async () => {
    const { t } = await load();
    expect(t('Open kit')).toBe('Open kit');
    expect(t('')).toBe('');
    expect(t('Command Palette...')).toBe('Command Palette...');
    expect(t('Name:')).toBe('Name:');
  });

  it('starts as English when nothing is saved', async () => {
    const { language } = await load();
    expect(language()).toBe('en');
  });

  it('lists the languages with their own names', async () => {
    const { languages } = await load();
    expect(languages().map(([code]) => code)).toEqual(['en', 'de', 'de-ch']);
    expect(languages()[1][1]).toBe('Deutsch');
  });

  it('recognises only known language codes', async () => {
    const { isLang } = await load();
    expect(isLang('de')).toBe(true);
    expect(isLang('xx')).toBe(false);
    expect(isLang(undefined)).toBe(false);
    expect(isLang(3)).toBe(false);
  });
});

describe('setLanguage', () => {
  it('saves the choice, sets the page language and tells listeners', async () => {
    const { setLanguage, language, onLanguage } = await load();
    const seen = vi.fn();
    onLanguage(seen);
    await setLanguage('de');
    expect(language()).toBe('de');
    expect(localStorage.getItem('formpromo.lang')).toBe('de');
    expect(document.documentElement.lang).toBe('de');
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('does not tell listeners again for the language already shown', async () => {
    const { setLanguage, onLanguage } = await load();
    await setLanguage('de');
    const seen = vi.fn();
    onLanguage(seen);
    await setLanguage('de');
    expect(seen).not.toHaveBeenCalled();
  });

  it('stops telling a listener after it unsubscribes', async () => {
    const { setLanguage, onLanguage } = await load();
    const seen = vi.fn();
    const off = onLanguage(seen);
    off();
    await setLanguage('de');
    expect(seen).not.toHaveBeenCalled();
  });

  it('calls a listener added twice only once', async () => {
    const { setLanguage, onLanguage } = await load();
    const seen = vi.fn();
    onLanguage(seen);
    onLanguage(seen);
    await setLanguage('de');
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('lets the last request win when two overlap', async () => {
    const { setLanguage, language } = await load();
    const first = setLanguage('de');
    const second = setLanguage('de-ch');
    await Promise.all([first, second]);
    expect(language()).toBe('de-ch');
    expect(localStorage.getItem('formpromo.lang')).toBe('de-ch');
  });

  it('can go back to English', async () => {
    const { setLanguage, language, t } = await load();
    await setLanguage('de');
    await setLanguage('en');
    expect(language()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(t('Open kit')).toBe('Open kit');
  });

  it('still switches when storage refuses the write', async () => {
    const { setLanguage, language } = await load();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    await setLanguage('de');
    expect(language()).toBe('de');
  });

  it('returns the English text for a phrase a language has no entry for', async () => {
    const { setLanguage, t } = await load();
    await setLanguage('de-ch');
    expect(t('Unlisted phrase')).toBe('Unlisted phrase');
    expect(t('Unlisted phrase...')).toBe('Unlisted phrase...');
    expect(t('Unlisted phrase:')).toBe('Unlisted phrase:');
  });
});

describe('startLanguage', () => {
  it('does nothing when English is saved', async () => {
    const { startLanguage, language } = await load();
    await startLanguage();
    expect(language()).toBe('en');
    expect(document.documentElement.lang).toBe('');
  });

  it('applies the saved language before the first paint', async () => {
    localStorage.setItem('formpromo.lang', 'de');
    const { startLanguage, language } = await load();
    expect(language()).toBe('en');
    await startLanguage();
    expect(language()).toBe('de');
    expect(document.documentElement.lang).toBe('de');
  });

  it('ignores a saved code that is not a language', async () => {
    localStorage.setItem('formpromo.lang', 'klingon');
    const { startLanguage, language } = await load();
    await startLanguage();
    expect(language()).toBe('en');
  });

  it('survives storage that throws on read', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const { startLanguage, language } = await load();
    await startLanguage();
    expect(language()).toBe('en');
  });
});

describe('page translator', () => {
  it('leaves the page text and attributes alone in English', async () => {
    document.body.innerHTML = '<button title="Save it">Save</button>';
    const { startPageTranslator } = await load();
    startPageTranslator();
    expect(document.body.innerHTML).toBe('<button title="Save it">Save</button>');
  });

  it('starts only once', async () => {
    const { startPageTranslator } = await load();
    const spy = vi.spyOn(globalThis, 'MutationObserver');
    startPageTranslator();
    startPageTranslator();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
