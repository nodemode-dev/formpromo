import { afterEach, describe, expect, it } from 'vitest';
import info from '@src/panels/info';
import type { Info, Kit } from '@src/engine/types';
import { click, clone, flush, makeCtx, makeKit, makeStore, mountPanel, pick, qs, qsa, submit, texts, type } from '../_support/PF02';

function setup(kit: Kit | null = makeKit(), extra: Record<string, unknown> = {}) {
  const store = makeStore({ kit, kitId: kit?.id ?? null, ...extra });
  const ctx = makeCtx(store);
  const view = mountPanel(info, ctx);
  return { store, ctx, ...view };
}

const lastInfo = (store: ReturnType<typeof makeStore>): Info => store.saved[store.saved.length - 1].value as Info;
const pane = (host: HTMLElement, sec: string): HTMLElement => qs(host, `.in-pane[data-sec=${sec}]`);
const claimRow = (host: HTMLElement, id: string): HTMLElement => {
  const hit = qsa(host, '.in-claim').find((n) => qs<HTMLInputElement>(n, '.cl-id input').value === id);
  if (!hit) throw new Error(`no claim row ${id}`);
  return hit;
};
const visibleIds = (host: HTMLElement): string[] => qsa(host, '.in-claim').filter((n) => !n.hidden).map((n) => qs<HTMLInputElement>(n, '.cl-id input').value);
const copyRow = (host: HTMLElement, key: string): HTMLElement => {
  const hit = qsa(host, '.in-copy-row').find((n) => n.dataset.key === key);
  if (!hit) throw new Error(`no copy row ${key}`);
  return hit;
};
const featCard = (host: HTMLElement, id: string): HTMLElement => qs(host, `.in-feat[data-key="${id}"]`);
const nav = (host: HTMLElement, sec: string): HTMLElement => qs(host, `.in-nav-btn[data-sec=${sec}]`);

afterEach(() => {
  document.body.innerHTML = '';
});

describe('info panel without a kit', () => {
  it('shows the empty state and hides the editor', () => {
    const { host } = setup(null);
    expect(qs(host, '.in-grid').hidden).toBe(true);
    expect(qs(host, '.in-empty').hidden).toBe(false);
  });

  it('sends the person to the Kits page from the empty state', () => {
    const { host, ctx } = setup(null);
    click(qs(host, '.in-empty button'));
    expect(ctx.go).toHaveBeenCalledWith('kits');
  });

  it('shows the editor once a kit arrives', () => {
    const { host, store } = setup(null);
    store.set({ kit: makeKit(), kitId: 'acme' }, 'kit');
    expect(qs(host, '.in-grid').hidden).toBe(false);
    expect(qs(host, '.in-empty').hidden).toBe(true);
    expect(qsa(host, '.in-claim')).toHaveLength(3);
  });

  it('ignores edits when no kit is open', () => {
    const { host, store } = setup(null);
    type(qs<HTMLInputElement>(host, '[data-k=name] input'), 'Whatever');
    expect(store.patchSection).not.toHaveBeenCalled();
  });
});

describe('info panel badge and navigation', () => {
  it('counts the claims still to check', () => {
    const store = makeStore({ kit: makeKit() });
    expect(info.badge?.(store as never)).toEqual({ text: '1', tone: 'warn' });
  });

  it('has no badge when nothing needs checking or no kit is open', () => {
    const kit = makeKit();
    kit.info.claims = kit.info.claims.map((c) => ({ ...c, status: 'verified' as const }));
    expect(info.badge?.(makeStore({ kit }) as never)).toBeNull();
    expect(info.badge?.(makeStore() as never)).toBeNull();
  });

  it('shows the product section first and switches with the nav buttons', () => {
    const { host } = setup();
    const hidden = (sec: string): boolean => pane(host, sec).hidden;
    expect(['product', 'claims', 'copy', 'features', 'platforms'].map(hidden)).toEqual([false, true, true, true, true]);
    click(nav(host, 'copy'));
    expect(['product', 'claims', 'copy', 'features', 'platforms'].map(hidden)).toEqual([true, true, false, true, true]);
    expect(nav(host, 'copy').classList.contains('is-active')).toBe(true);
    expect(nav(host, 'product').classList.contains('is-active')).toBe(false);
  });

  it('shows how many items each section holds', () => {
    const { host } = setup();
    const n = (sec: string): string => qs(nav(host, sec), '.in-nav-n').textContent ?? '';
    expect([n('claims'), n('copy'), n('features'), n('platforms')]).toEqual(['3', '2', '2', '1']);
  });

  it('hides the count of an empty section and warns on claims to check', () => {
    const kit = makeKit();
    kit.info.platforms = [];
    const { host } = setup(kit);
    expect(qs(nav(host, 'platforms'), '.in-nav-n').hidden).toBe(true);
    expect(qs(nav(host, 'claims'), '.in-nav-n').dataset.tone).toBe('warn');
    expect(qs(nav(host, 'product'), '.in-nav-n').hidden).toBe(true);
  });

  it('updates the counts when the kit changes', () => {
    const { host, store } = setup();
    const kit = clone(store.state.kit as Kit);
    kit.info.platforms.push('Desktop');
    store.set({ kit }, 'kit');
    expect(qs(nav(host, 'platforms'), '.in-nav-n').textContent).toBe('2');
  });
});

describe('info panel product', () => {
  it('fills the fields from the kit', () => {
    const { host } = setup();
    const v = (k: string): string => qs<HTMLInputElement>(host, `[data-k=${k}] input`).value;
    expect([v('name'), v('by'), v('tagline'), v('url'), v('licence')]).toEqual(['Acme', 'Acme Inc', 'Do more', 'https://acme.test/', 'MIT']);
    expect(v('repository')).toBe('');
  });

  it('saves an edited field into the product with a delay', () => {
    const { host, store } = setup();
    type(qs<HTMLInputElement>(host, '[data-k=tagline] input'), '  Do much more  ');
    expect(store.saved).toHaveLength(1);
    expect(store.saved[0].section).toBe('info');
    expect(store.saved[0].delay).toBe(600);
    expect(lastInfo(store).product.tagline).toBe('Do much more');
    expect(lastInfo(store).product.name).toBe('Acme');
    expect(lastInfo(store).claims).toHaveLength(3);
  });

  it('removes an optional field when it is cleared', () => {
    const { host, store } = setup();
    type(qs<HTMLInputElement>(host, '[data-k=by] input'), '   ');
    expect('by' in lastInfo(store).product).toBe(false);
    expect(lastInfo(store).product.name).toBe('Acme');
  });

  it('refuses an empty name, says so and saves nothing', () => {
    const { host, store } = setup();
    const input = qs<HTMLInputElement>(host, '[data-k=name] input');
    type(input, '');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(input.classList.contains('is-invalid')).toBe(true);
    expect(qs(host, '.in-prod-form .in-msg').textContent).not.toBe('');
  });

  it('restores the saved name and clears the error when the field loses focus', () => {
    const { host } = setup();
    const input = qs<HTMLInputElement>(host, '[data-k=name] input');
    type(input, '');
    input.dispatchEvent(new Event('blur'));
    expect(input.value).toBe('Acme');
    expect(input.classList.contains('is-invalid')).toBe(false);
    expect(qs(host, '.in-prod-form .in-msg').textContent).toBe('');
  });

  it('clears an earlier error after a valid edit', () => {
    const { host } = setup();
    const input = qs<HTMLInputElement>(host, '[data-k=name] input');
    type(input, '');
    type(input, 'Acme 2');
    expect(qs(host, '.in-prod-form .in-msg').textContent).toBe('');
    expect(input.classList.contains('is-invalid')).toBe(false);
  });

  it('paints the film card from the kit', () => {
    const { host } = setup();
    const film = qs(host, '.in-sum .in-film');
    expect(qs(film, '.in-film-name').textContent).toBe('Acme');
    expect(qs(film, '.in-film-tag').textContent).toBe('Do more');
    expect(qs(film, '.in-film-url').textContent).toBe('acme.test');
    expect(qs(film, '.in-film-by').textContent).toBe('by Acme Inc');
    expect(film.style.getPropertyValue('--pv-accent')).toBe('#ff8800');
  });

  it('shows Untitled and no byline for an unnamed product', () => {
    const kit = makeKit();
    kit.info.product = { name: '' };
    const { host } = setup(kit);
    const film = qs(host, '.in-sum .in-film');
    expect(qs(film, '.in-film-name').textContent).toBe('Untitled');
    expect(qs(film, '.in-film-by').textContent).toBe('');
    expect(qs(film, '.in-film-url').textContent).toBe('');
  });

  it('counts claims by status in the summary', () => {
    const { host } = setup();
    const n = qsa(host, '.in-stat').map((b) => [b.dataset.filter, qs(b, '.in-stat-n').textContent]);
    expect(n).toEqual([['verified', '1'], ['check', '1'], ['cut', '1']]);
  });

  it('lists the claims to check first', () => {
    const { host } = setup();
    expect(texts(host, '.in-tc-row .in-tc-id')).toEqual(['free', 'fast', 'old']);
    expect(qs(host, '.in-tc-n').textContent).toContain('1');
  });

  it('says nothing needs checking when no claim is marked check', () => {
    const kit = makeKit();
    kit.info.claims = kit.info.claims.map((c) => ({ ...c, status: 'verified' as const }));
    const { host } = setup(kit);
    expect(qs(host, '.in-tc-n').dataset.tone).toBeUndefined();
    expect(qs(host, '.in-tc-n').textContent).not.toBe('');
  });

  it('shows the empty claims hint when the kit has no claims', () => {
    const kit = makeKit();
    kit.info.claims = [];
    const { host } = setup(kit);
    expect(qs(host, '.in-tc-empty').hidden).toBe(false);
    expect(qs(host, '.in-tc-list').hidden).toBe(true);
    expect(qs(host, '.in-tc-n').textContent).toBe('');
  });

  it('counts claims per source kind', () => {
    const { host } = setup();
    const rows = qsa(host, '.in-src').map((n) => [qs(n, '.in-src-k').textContent, qs(n, '.in-src-n').textContent]);
    expect(rows).toEqual([['doc', '1'], ['url', '0'], ['code', '0'], ['measurement', '1'], ['recording', '0'], ['owner', '1']]);
    const zero = qsa(host, '.in-src').filter((n) => n.classList.contains('is-zero')).length;
    expect(zero).toBe(3);
  });

  it('opens the claims section filtered by a summary tile', () => {
    const { host } = setup();
    click(qs(host, '.in-stat[data-filter=check]'));
    expect(pane(host, 'claims').hidden).toBe(false);
    expect(visibleIds(host)).toEqual(['free']);
  });

  it('opens the claims section on the claim of a clicked row', () => {
    const { host } = setup();
    click(qs(host, '.in-tc-row'));
    expect(pane(host, 'claims').hidden).toBe(false);
    expect(claimRow(host, 'free').classList.contains('is-open')).toBe(true);
    expect(visibleIds(host)).toEqual(['free']);
  });

  it('jumps to other sections from the summary links', () => {
    const { host } = setup();
    click(qs(host, '.in-link[data-go=features]'));
    expect(pane(host, 'features').hidden).toBe(false);
    expect(qs(host, '.in-link [data-n=features]').textContent).toBe('2');
  });
});

describe('info panel logo', () => {
  const withLogo = (): Kit => {
    const kit = makeKit();
    kit.info.product.logo = 'logo-1';
    return kit;
  };

  it('offers the logo and image assets and no logo', () => {
    const { host } = setup();
    const sel = qs<HTMLSelectElement>(host, 'select[aria-label="Logo asset"]');
    expect(Array.from(sel.options).map((o) => o.value)).toEqual(['', 'logo-1']);
  });

  it('saves the chosen logo and removes it again', () => {
    const { host, store } = setup();
    const sel = qs<HTMLSelectElement>(host, 'select[aria-label="Logo asset"]');
    pick(sel, 'logo-1');
    expect(lastInfo(store).product.logo).toBe('logo-1');
    pick(sel, '');
    expect('logo' in lastInfo(store).product).toBe(false);
  });

  it('flags a logo that is not in the kit', () => {
    const kit = makeKit();
    kit.info.product.logo = 'gone';
    const { host } = setup(kit);
    const sel = qs<HTMLSelectElement>(host, 'select[aria-label="Logo asset"]');
    expect(Array.from(sel.options).map((o) => o.value)).toEqual(['', 'logo-1', 'gone']);
    expect(sel.options[2].textContent).toContain('not in the kit');
  });

  it('loads the film logo from the kit with a cache key from the hash', () => {
    const { host } = setup(withLogo());
    expect(qs(host, '.in-film-logo img').getAttribute('src')).toBe('/api/kits/acme/asset/logo-1/file?v=abcdef012345');
  });

  it('does not request a logo the check says is missing', () => {
    const { host } = setup(withLogo(), { kitCheck: { valid: false, errors: [], notes: ['asset logo-1: file is not in the kit'] } });
    expect(qs(host, '.in-film-logo img').hasAttribute('src')).toBe(false);
  });

  it('does not request a logo marked missing on the asset', () => {
    const kit = withLogo();
    kit.assets[0].missing = true;
    const { host } = setup(kit);
    expect(qs(host, '.in-film-logo img').hasAttribute('src')).toBe(false);
  });

  it('drops the logo request when the check later reports it missing', () => {
    const { host, store } = setup(withLogo());
    expect(qs(host, '.in-film-logo img').hasAttribute('src')).toBe(true);
    store.set({ kitCheck: { valid: false, errors: [], notes: ['asset logo-1: file is not in the kit'] } }, 'kitCheck');
    expect(qs(host, '.in-film-logo img').hasAttribute('src')).toBe(false);
  });
});

describe('info panel claims list', () => {
  it('shows every claim with its sentence and source', () => {
    const { host } = setup();
    const row = claimRow(host, 'fast');
    expect(qs<HTMLTextAreaElement>(row, 'textarea').value).toBe('It starts fast');
    expect(qs<HTMLSelectElement>(row, '.cl-src select').value).toBe('measurement');
    expect(qs<HTMLInputElement>(row, '.cl-src input:nth-of-type(1)').value).toBe('bench.md');
    expect(qs<HTMLInputElement>(row, '.cl-id input').readOnly).toBe(true);
  });

  it('marks check and cut claims on their rows', () => {
    const { host } = setup();
    expect(claimRow(host, 'free').classList.contains('is-check')).toBe(true);
    expect(claimRow(host, 'old').classList.contains('is-cut')).toBe(true);
    expect(claimRow(host, 'fast').classList.contains('is-check')).toBe(false);
  });

  it('shows which features use a claim', () => {
    const { host } = setup();
    expect(qs(claimRow(host, 'fast'), '.cl-used').textContent).toContain('feature-1');
    expect(qs(claimRow(host, 'free'), '.cl-used').textContent).toBe('Unused');
  });

  it('counts the claims shown', () => {
    const { host } = setup();
    expect(qs(host, '.in-shown').textContent).toContain('3');
    expect(qs(host, '.in-none').hidden).toBe(true);
  });

  it('filters by status and reports how many are shown', () => {
    const { host } = setup();
    click(qs(host, '.in-f-status [data-v=cut]'));
    expect(visibleIds(host)).toEqual(['old']);
    expect(qs(host, '.in-shown').textContent).toContain('1 of 3');
    click(qs(host, '.in-f-status [data-v=all]'));
    expect(visibleIds(host)).toEqual(['fast', 'free', 'old']);
  });

  it('shows the claim count on each status button', () => {
    const { host } = setup();
    const counts = qsa(host, '.in-f-status button').map((b) => [b.dataset.v, qs(b, '.in-cnt').textContent]);
    expect(counts).toEqual([['all', '3'], ['verified', '1'], ['check', '1'], ['cut', '1']]);
  });

  it('filters by whether a feature uses the claim', () => {
    const { host } = setup();
    click(qs(host, '.in-f-use [data-v=used]'));
    expect(visibleIds(host)).toEqual(['fast']);
    click(qs(host, '.in-f-use [data-v=unused]'));
    expect(visibleIds(host)).toEqual(['free', 'old']);
  });

  it('searches the id, the sentence and the source without regard to case', () => {
    const { host } = setup();
    const search = qs<HTMLInputElement>(pane(host, 'claims'), '.in-search input');
    type(search, 'BENCH');
    expect(visibleIds(host)).toEqual(['fast']);
    type(search, 'is free');
    expect(visibleIds(host)).toEqual(['free']);
    type(search, 'old');
    expect(visibleIds(host)).toEqual(['old']);
  });

  it('says no claim matches when the filter excludes everything', () => {
    const { host } = setup();
    type(qs<HTMLInputElement>(pane(host, 'claims'), '.in-search input'), 'zzzz');
    expect(visibleIds(host)).toEqual([]);
    expect(qs(host, '.in-none').hidden).toBe(false);
  });

  it('combines the status filter with the search', () => {
    const { host } = setup();
    click(qs(host, '.in-f-status [data-v=verified]'));
    type(qs<HTMLInputElement>(pane(host, 'claims'), '.in-search input'), 'free');
    expect(visibleIds(host)).toEqual([]);
  });
});

describe('info panel claim edits', () => {
  it('saves a new sentence for one claim and leaves the others alone', () => {
    const { host, store } = setup();
    type(qs<HTMLTextAreaElement>(claimRow(host, 'free'), 'textarea'), 'It costs nothing');
    const claims = lastInfo(store).claims;
    expect(claims.find((c) => c.id === 'free')?.text).toBe('It costs nothing');
    expect(claims.find((c) => c.id === 'fast')?.text).toBe('It starts fast');
    expect(claims).toHaveLength(3);
  });

  it('refuses an empty sentence', () => {
    const { host, store } = setup();
    const area = qs<HTMLTextAreaElement>(claimRow(host, 'free'), 'textarea');
    type(area, '   ');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(area.classList.contains('is-invalid')).toBe(true);
    expect(qs(claimRow(host, 'free'), '.cl-msg').textContent).not.toBe('');
  });

  it('refuses a claim with no source', () => {
    const { host, store } = setup();
    const ref = qs<HTMLInputElement>(claimRow(host, 'free'), '.cl-src input:nth-of-type(1)');
    type(ref, '');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(ref.classList.contains('is-invalid')).toBe(true);
  });

  it('saves a changed source kind and a note', () => {
    const { host, store } = setup();
    const row = claimRow(host, 'free');
    pick(qs<HTMLSelectElement>(row, '.cl-src select'), 'url');
    expect(lastInfo(store).claims.find((c) => c.id === 'free')?.source.kind).toBe('url');
    type(qs<HTMLInputElement>(row, '.cl-src input:nth-of-type(2)'), 'checked in May');
    expect(lastInfo(store).claims.find((c) => c.id === 'free')?.source).toMatchObject({ kind: 'url', ref: 'LICENSE', note: 'checked in May' });
  });

  it('changes the status of a claim', () => {
    const { host, store } = setup();
    click(qs(claimRow(host, 'free'), '.cl-seg [data-v=verified]'));
    expect(lastInfo(store).claims.find((c) => c.id === 'free')?.status).toBe('verified');
    expect(lastInfo(store).claims.find((c) => c.id === 'fast')?.status).toBe('verified');
  });

  it('removes a claim', () => {
    const { host, store } = setup();
    click(qs(claimRow(host, 'old'), '.cl-del'));
    expect(lastInfo(store).claims.map((c) => c.id)).toEqual(['fast', 'free']);
    expect(qsa(host, '.in-claim')).toHaveLength(2);
  });
});

describe('info panel new claims', () => {
  const addDraft = (host: HTMLElement): HTMLElement => {
    click(qs(host, '[data-act=add-claim]'));
    const rows = qsa(host, '.in-claim');
    return rows[rows.length - 1];
  };

  it('adds an unsaved row and explains what it still needs', () => {
    const { host, store } = setup();
    const row = addDraft(host);
    expect(qsa(host, '.in-claim')).toHaveLength(4);
    expect(qs(row, '.cl-msg').textContent).not.toBe('');
    expect(qs<HTMLInputElement>(row, '.cl-id input').readOnly).toBe(false);
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('derives an id from the sentence', () => {
    const { host } = setup();
    const row = addDraft(host);
    type(qs<HTMLTextAreaElement>(row, 'textarea'), 'Runs on a tiny board!');
    expect(qs<HTMLInputElement>(row, '.cl-id input').value).toBe('runs-on-a-tiny-board');
  });

  it('avoids an id that is already taken', () => {
    const { host } = setup();
    const row = addDraft(host);
    type(qs<HTMLTextAreaElement>(row, 'textarea'), 'fast');
    expect(qs<HTMLInputElement>(row, '.cl-id input').value).toBe('fast-2');
  });

  it('does not save until a source is given', () => {
    const { host, store } = setup();
    const row = addDraft(host);
    type(qs<HTMLTextAreaElement>(row, 'textarea'), 'Works offline');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(qs(row, '.cl-msg').textContent).not.toBe('');
  });

  it('saves the claim once it has a sentence and a source and keeps one row for it', () => {
    const { host, store } = setup();
    const row = addDraft(host);
    type(qs<HTMLTextAreaElement>(row, 'textarea'), 'Works offline');
    type(qs<HTMLInputElement>(row, '.cl-src input:nth-of-type(1)'), 'manual.md');
    expect(lastInfo(store).claims).toHaveLength(4);
    expect(lastInfo(store).claims[3]).toEqual({ id: 'works-offline', text: 'Works offline', source: { kind: 'doc', ref: 'manual.md' }, status: 'verified' });
    expect(qs<HTMLInputElement>(claimRow(host, 'works-offline'), '.cl-id input').readOnly).toBe(true);
  });

  it('shows a newly saved claim in one row right after it is saved', () => {
    const { host } = setup();
    const row = addDraft(host);
    type(qs<HTMLTextAreaElement>(row, 'textarea'), 'Works offline');
    type(qs<HTMLInputElement>(row, '.cl-src input:nth-of-type(1)'), 'manual.md');
    expect(qsa(host, '.in-claim')).toHaveLength(4);
    expect(qsa(host, '.in-claim').filter((n) => qs<HTMLInputElement>(n, '.cl-id input').value === 'works-offline')).toHaveLength(1);
    expect(qsa(host, '.in-claim')[3]).toBe(row);
  });

  it('keeps one row per claim and a locked id after the saved claim is edited again', () => {
    const { host, store } = setup();
    const row = addDraft(host);
    type(qs<HTMLTextAreaElement>(row, 'textarea'), 'Works offline');
    type(qs<HTMLInputElement>(row, '.cl-src input:nth-of-type(1)'), 'manual.md');
    type(qs<HTMLTextAreaElement>(row, 'textarea'), 'Works fully offline');
    expect(lastInfo(store).claims).toHaveLength(4);
    expect(lastInfo(store).claims[3].id).toBe('works-offline');
    expect(lastInfo(store).claims[3].text).toBe('Works fully offline');
    expect(qsa(host, '.in-claim')).toHaveLength(4);
  });

  it('refuses an id that is not letters, digits, dot, underscore or hyphen', () => {
    const { host, store } = setup();
    const row = addDraft(host);
    type(qs<HTMLTextAreaElement>(row, 'textarea'), 'Works offline');
    type(qs<HTMLInputElement>(row, '.cl-src input:nth-of-type(1)'), 'manual.md');
    store.patchSection.mockClear();
    const id = qs<HTMLInputElement>(row, '.cl-id input');
    type(id, 'has space');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(id.classList.contains('is-invalid')).toBe(true);
  });

  it('refuses an id already used by another claim', () => {
    const { host, store } = setup();
    const row = addDraft(host);
    const id = qs<HTMLInputElement>(row, '.cl-id input');
    type(id, 'free');
    type(qs<HTMLTextAreaElement>(row, 'textarea'), 'Another sentence');
    type(qs<HTMLInputElement>(row, '.cl-src input:nth-of-type(1)'), 'manual.md');
    expect(qs(row, '.cl-msg').textContent).toContain('free');
    expect(id.classList.contains('is-invalid')).toBe(true);
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('throws an unsaved row away without saving anything', () => {
    const { host, store } = setup();
    const row = addDraft(host);
    click(qs(row, '.cl-del'));
    expect(qsa(host, '.in-claim')).toHaveLength(3);
    expect(store.patchSection).not.toHaveBeenCalled();
  });
});

describe('info panel copy lines', () => {
  it('shows text lines and list lines in their own controls', () => {
    const { host } = setup();
    const hook = copyRow(host, 'hook');
    const steps = copyRow(host, 'steps');
    expect(qs<HTMLInputElement>(hook, 'input').value).toBe('Make it');
    expect(qs(hook, 'textarea').hidden).toBe(true);
    expect(qs<HTMLTextAreaElement>(steps, 'textarea').value).toBe('one\ntwo');
    expect(qs(steps, 'input').hidden).toBe(true);
  });

  it('adds a new empty line and clears the name field', () => {
    const { host, store } = setup();
    const form = qs<HTMLFormElement>(host, '.in-copy-add');
    const input = qs<HTMLInputElement>(form, 'input');
    type(input, 'closer');
    submit(form);
    expect(lastInfo(store).copy).toEqual({ hook: 'Make it', steps: ['one', 'two'], closer: '' });
    expect(input.value).toBe('');
  });

  it('refuses a bad line name and keeps what was typed', () => {
    const { host, store } = setup();
    const form = qs<HTMLFormElement>(host, '.in-copy-add');
    const input = qs<HTMLInputElement>(form, 'input');
    type(input, 'two words');
    submit(form);
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(qs(pane(host, 'copy'), '.in-msg').textContent).not.toBe('');
    expect(input.value).toBe('two words');
  });

  it('refuses a line name that exists and then forgets the message when typing again', () => {
    const { host, store } = setup();
    const form = qs<HTMLFormElement>(host, '.in-copy-add');
    const input = qs<HTMLInputElement>(form, 'input');
    type(input, 'hook');
    submit(form);
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(qs(pane(host, 'copy'), '.in-msg').textContent).toContain('hook');
    type(input, 'hook2');
    expect(qs(pane(host, 'copy'), '.in-msg').textContent).toBe('');
  });

  it('refuses an empty line name', () => {
    const { host, store } = setup();
    submit(qs<HTMLFormElement>(host, '.in-copy-add'));
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('saves an edited text line', () => {
    const { host, store } = setup();
    type(qs<HTMLInputElement>(copyRow(host, 'hook'), 'input'), 'Make it now');
    expect(lastInfo(store).copy?.hook).toBe('Make it now');
    expect(lastInfo(store).copy?.steps).toEqual(['one', 'two']);
  });

  it('saves a list line with blank lines and spaces removed', () => {
    const { host, store } = setup();
    type(qs<HTMLTextAreaElement>(copyRow(host, 'steps'), 'textarea'), ' first \n\n  second\nthird  \n');
    expect(lastInfo(store).copy?.steps).toEqual(['first', 'second', 'third']);
  });

  it('turns a text line into a one item list and a list into joined text', () => {
    const { host, store } = setup();
    click(qs(copyRow(host, 'hook'), '.cp-seg [data-v=list]'));
    expect(lastInfo(store).copy?.hook).toEqual(['Make it']);
    click(qs(copyRow(host, 'steps'), '.cp-seg [data-v=text]'));
    expect(lastInfo(store).copy?.steps).toBe('one two');
  });

  it('turns an empty text line into an empty list', () => {
    const kit = makeKit();
    kit.info.copy = { blank: '' };
    const { host, store } = setup(kit);
    click(qs(copyRow(host, 'blank'), '.cp-seg [data-v=list]'));
    expect(lastInfo(store).copy?.blank).toEqual([]);
  });

  it('removes a line', () => {
    const { host, store } = setup();
    click(qs(copyRow(host, 'hook'), '.icon-btn'));
    expect(Object.keys(lastInfo(store).copy ?? {})).toEqual(['steps']);
    expect(qsa(host, '.in-copy-row')).toHaveLength(1);
  });

  it('filters the lines by name or text', () => {
    const { host } = setup();
    type(qs<HTMLInputElement>(host, 'input[name=copy-search]'), 'TWO');
    expect(qsa(host, '.in-copy-row').filter((n) => !n.hidden).map((n) => n.dataset.key)).toEqual(['steps']);
    type(qs<HTMLInputElement>(host, 'input[name=copy-search]'), 'hook');
    expect(qsa(host, '.in-copy-row').filter((n) => !n.hidden).map((n) => n.dataset.key)).toEqual(['hook']);
    type(qs<HTMLInputElement>(host, 'input[name=copy-search]'), '');
    expect(qsa(host, '.in-copy-row').every((n) => !n.hidden)).toBe(true);
  });
});

describe('info panel features', () => {
  it('shows each feature with its title, claim and take', () => {
    const { host } = setup();
    const card = featCard(host, 'feature-1');
    expect(qs<HTMLInputElement>(card, 'input[name=title]').value).toBe('Timeline');
    expect(qs<HTMLSelectElement>(card, 'select[name=claim]').value).toBe('fast');
    expect(qs<HTMLSelectElement>(card, 'select[name=take]').value).toBe('take-a');
  });

  it('offers the claims with their status and a no claim choice', () => {
    const { host } = setup();
    const labels = Array.from(qs<HTMLSelectElement>(featCard(host, 'feature-1'), 'select[name=claim]').options).map((o) => o.textContent);
    expect(labels).toEqual(['No claim', 'fast', 'free (check)', 'old (cut)']);
  });

  it('flags a take that is not in the kit', () => {
    const kit = makeKit();
    kit.info.features![0].take = 'ghost';
    const { host } = setup(kit);
    const opts = Array.from(qs<HTMLSelectElement>(featCard(host, 'feature-1'), 'select[name=take]').options);
    expect(opts[opts.length - 1].textContent).toContain('not a take in the kit');
  });

  it('disables moving the first feature up and the last one down', () => {
    const { host } = setup();
    expect(qs<HTMLButtonElement>(featCard(host, 'feature-1'), '[data-act=up]').disabled).toBe(true);
    expect(qs<HTMLButtonElement>(featCard(host, 'feature-1'), '[data-act=down]').disabled).toBe(false);
    expect(qs<HTMLButtonElement>(featCard(host, 'feature-2'), '[data-act=down]').disabled).toBe(true);
  });

  it('moves a feature down and up', () => {
    const { host, store } = setup();
    click(qs(featCard(host, 'feature-1'), '[data-act=down]'));
    expect(lastInfo(store).features?.map((f) => f.id)).toEqual(['feature-2', 'feature-1']);
    click(qs(featCard(host, 'feature-1'), '[data-act=up]'));
    expect(lastInfo(store).features?.map((f) => f.id)).toEqual(['feature-1', 'feature-2']);
  });

  it('removes a feature', () => {
    const { host, store } = setup();
    click(qs(featCard(host, 'feature-2'), '[data-act=remove]'));
    expect(lastInfo(store).features?.map((f) => f.id)).toEqual(['feature-1']);
  });

  it('saves a new title and refuses an empty one', () => {
    const { host, store } = setup();
    const title = qs<HTMLInputElement>(featCard(host, 'feature-1'), 'input[name=title]');
    type(title, 'Timeline 2');
    expect(lastInfo(store).features?.[0].title).toBe('Timeline 2');
    store.patchSection.mockClear();
    type(title, '  ');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(title.classList.contains('is-invalid')).toBe(true);
    expect(qs(pane(host, 'features'), '.in-msg').textContent).not.toBe('');
  });

  it('removes the subtitle when it is cleared', () => {
    const kit = makeKit();
    kit.info.features![0].sub = 'with keys';
    const { host, store } = setup(kit);
    type(qs<HTMLInputElement>(featCard(host, 'feature-1'), 'input[name=sub]'), '');
    expect('sub' in (lastInfo(store).features?.[0] ?? {})).toBe(false);
  });

  it('needs both retitle fields or neither', () => {
    const { host, store } = setup();
    const card = featCard(host, 'feature-1');
    type(qs<HTMLInputElement>(card, 'input[name=retitle-text]'), 'Edit freely');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(qs(pane(host, 'features'), '.in-msg').textContent).not.toBe('');
    type(qs<HTMLInputElement>(card, 'input[name=retitle-event]'), 'typed');
    expect(lastInfo(store).features?.[0].retitle).toEqual({ text: 'Edit freely', at_event: 'typed' });
    type(qs<HTMLInputElement>(card, 'input[name=retitle-text]'), '');
    expect(store.patchSection.mock.calls.length).toBe(1);
    type(qs<HTMLInputElement>(card, 'input[name=retitle-event]'), '');
    expect('retitle' in (lastInfo(store).features?.[0] ?? {})).toBe(false);
  });

  it('changes the claim, the take, the kind and the wide switch', () => {
    const { host, store } = setup();
    const card = featCard(host, 'feature-1');
    pick(qs<HTMLSelectElement>(card, 'select[name=claim]'), 'free');
    expect(lastInfo(store).features?.[0].claim).toBe('free');
    pick(qs<HTMLSelectElement>(card, 'select[name=claim]'), '');
    expect('claim' in (lastInfo(store).features?.[0] ?? {})).toBe(false);
    pick(qs<HTMLSelectElement>(card, 'select[name=take]'), 'take-b');
    expect(lastInfo(store).features?.[0].take).toBe('take-b');
    click(qs(card, '.ft-kind [data-v=wall]'));
    expect(lastInfo(store).features?.[0].kind).toBe('wall');
    const wide = qs<HTMLInputElement>(card, '.ft-wide input');
    wide.checked = true;
    wide.dispatchEvent(new Event('change', { bubbles: true }));
    expect(lastInfo(store).features?.[0].wide).toBe(true);
  });

  it('shows the numbers of each cut', () => {
    const { host } = setup();
    const cut = qs(featCard(host, 'feature-1'), '.ft-cut');
    expect(qs(cut, '.fc-id').textContent).toBe('c15');
    expect(qs<HTMLInputElement>(cut, 'input[data-k=bars]').value).toBe('2');
    expect(qs<HTMLInputElement>(cut, 'input[data-k=order]').value).toBe('');
  });

  it('saves a whole number for a cut value and removes it when cleared', () => {
    const { host, store } = setup();
    const bars = qs<HTMLInputElement>(featCard(host, 'feature-1'), 'input[data-k=bars]');
    type(bars, '4');
    expect(lastInfo(store).features?.[0].cuts.c15).toEqual({ bars: 4 });
    type(qs<HTMLInputElement>(featCard(host, 'feature-1'), 'input[data-k=order]'), '0');
    expect(lastInfo(store).features?.[0].cuts.c15).toEqual({ bars: 4, order: 0 });
    type(qs<HTMLInputElement>(featCard(host, 'feature-1'), 'input[data-k=bars]'), '');
    expect(lastInfo(store).features?.[0].cuts.c15).toEqual({ order: 0 });
  });

  it('refuses fractions, text and values under the minimum for a cut value', () => {
    const { host, store } = setup();
    const card = featCard(host, 'feature-1');
    for (const [key, bad] of [['bars', '1.5'], ['bars', 'many'], ['bars', '0'], ['ideal', '0'], ['min', '-3'], ['order', '-1']]) {
      const input = qs<HTMLInputElement>(card, `input[data-k=${key}]`);
      type(input, bad);
      expect(input.classList.contains('is-invalid'), `${key}=${bad}`).toBe(true);
    }
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('removes a cut from a feature', () => {
    const { host, store } = setup();
    click(qs(featCard(host, 'feature-1'), '.ft-cut .icon-btn'));
    expect(lastInfo(store).features?.[0].cuts).toEqual({});
  });

  it('adds a cut with one bar and clears the field', () => {
    const { host, store } = setup();
    const form = qs<HTMLFormElement>(featCard(host, 'feature-1'), '.ft-cut-add');
    const input = qs<HTMLInputElement>(form, 'input');
    type(input, 'c30');
    submit(form);
    expect(lastInfo(store).features?.[0].cuts).toEqual({ c15: { bars: 2 }, c30: { bars: 1 } });
    expect(input.value).toBe('');
  });

  it('refuses a cut the feature already has and a bad cut id', () => {
    const { host, store } = setup();
    const form = qs<HTMLFormElement>(featCard(host, 'feature-1'), '.ft-cut-add');
    const input = qs<HTMLInputElement>(form, 'input');
    type(input, 'c15');
    submit(form);
    type(input, 'bad id');
    submit(form);
    type(input, '');
    submit(form);
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(input.classList.contains('is-invalid')).toBe(true);
  });

  it('suggests the cut ids of targets, beds and features', () => {
    const kit = makeKit();
    kit.music = [{ id: 't', asset: 'a', bpm: 100, beds: { c60: { seconds: 60, markers: {} } } }];
    const { host } = setup(kit);
    const ids = qsa<HTMLOptionElement>(host, '#in-cuts option').map((o) => o.getAttribute('value'));
    expect(ids.sort()).toEqual(['c15', 'c60']);
  });

  it('adds a feature on the first take with the next free number', () => {
    const kit = makeKit();
    kit.info.features![1].id = 'feature-3';
    const { host, store } = setup(kit);
    click(qs(host, '[data-act=add-feature]'));
    const added = lastInfo(store).features?.[2];
    expect(added).toEqual({ id: 'feature-4', title: 'New feature', take: 'take-a', kind: 'take', cuts: {} });
  });

  it('disables adding a feature when the kit has no take', () => {
    const kit = makeKit();
    kit.assets = kit.assets.filter((a) => a.kind === 'logo');
    const { host, store } = setup(kit);
    const btn = qs<HTMLButtonElement>(host, '[data-act=add-feature]');
    expect(btn.disabled).toBe(true);
    expect(btn.title).not.toBe('');
    click(btn);
    expect(store.patchSection).not.toHaveBeenCalled();
  });

  it('accepts a still set as the take of a new feature', () => {
    const kit = makeKit();
    kit.assets = [{ id: 'stills', kind: 'still-set', path: 's', licence: 'CC0' }];
    kit.info.features = [];
    const { host, store } = setup(kit);
    click(qs(host, '[data-act=add-feature]'));
    expect(lastInfo(store).features?.[0].take).toBe('stills');
    expect(lastInfo(store).features?.[0].id).toBe('feature-1');
  });
});

describe('info panel platforms and call to action', () => {
  it('shows the platforms and hides the presets already listed', () => {
    const { host } = setup();
    expect(texts(host, '.in-chip .ic-t')).toEqual(['Web']);
    const shown = qsa(host, '.in-preset').filter((b) => !b.hidden).map((b) => b.textContent);
    expect(shown).not.toContain('Web');
    expect(shown).toHaveLength(qsa(host, '.in-preset').length - 1);
  });

  it('adds a preset platform', () => {
    const { host, store } = setup();
    const android = qsa(host, '.in-preset').find((b) => b.textContent === 'Android') as HTMLElement;
    click(android);
    expect(lastInfo(store).platforms).toEqual(['Web', 'Android']);
    expect(android.hidden).toBe(true);
  });

  it('adds a typed platform and clears the field', () => {
    const { host, store } = setup();
    const form = qs<HTMLFormElement>(host, '.in-plat-add');
    const input = qs<HTMLInputElement>(form, 'input');
    type(input, '  Handheld ');
    submit(form);
    expect(lastInfo(store).platforms).toEqual(['Web', 'Handheld']);
    expect(input.value).toBe('');
  });

  it('refuses an empty name and a platform already listed', () => {
    const { host, store } = setup();
    const form = qs<HTMLFormElement>(host, '.in-plat-add');
    const input = qs<HTMLInputElement>(form, 'input');
    submit(form);
    expect(store.patchSection).not.toHaveBeenCalled();
    const msg = qs(pane(host, 'platforms'), '.in-msg');
    expect(msg.textContent).not.toBe('');
    type(input, 'Web');
    submit(form);
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(msg.textContent).toContain('Web');
    expect(input.value).toBe('Web');
  });

  it('removes a platform', () => {
    const { host, store } = setup();
    click(qs(host, '.in-chip button'));
    expect(lastInfo(store).platforms).toEqual([]);
  });

  it('saves a call to action with a text and an address', () => {
    const { host, store } = setup();
    type(qs<HTMLInputElement>(host, 'input[name=cta-text]'), 'Get it');
    expect(lastInfo(store).cta).toEqual({ text: 'Get it', url: 'https://acme.test/get' });
  });

  it('saves a call to action without an address', () => {
    const { host, store } = setup();
    type(qs<HTMLInputElement>(host, 'input[name=cta-url]'), '');
    expect(lastInfo(store).cta).toEqual({ text: 'Download' });
  });

  it('removes the call to action when both fields are empty', () => {
    const { host, store } = setup();
    type(qs<HTMLInputElement>(host, 'input[name=cta-url]'), '');
    type(qs<HTMLInputElement>(host, 'input[name=cta-text]'), '');
    expect('cta' in lastInfo(store)).toBe(false);
  });

  it('refuses an address with no text', () => {
    const { host, store } = setup();
    type(qs<HTMLInputElement>(host, 'input[name=cta-text]'), '');
    expect(store.patchSection).not.toHaveBeenCalled();
    expect(qs<HTMLInputElement>(host, 'input[name=cta-text]').classList.contains('is-invalid')).toBe(true);
    expect(qs(pane(host, 'platforms'), '.in-msg').textContent).not.toBe('');
  });

  it('shows the end card with the call to action, the address and the platforms', () => {
    const kit = makeKit();
    kit.info.platforms = ['Web', 'Desktop'];
    const { host } = setup(kit);
    const end = qs(host, '.in-film-end');
    expect(qs(end, '.in-end-cta').textContent).toBe('Download');
    expect(qs(end, '.in-film-url').textContent).toBe('acme.test/get');
    expect(qs(end, '.in-end-plat').textContent).toContain('Web');
    expect(qs(end, '.in-end-plat').textContent).toContain('Desktop');
  });

  it('marks the end card as empty and falls back to the product address without a call to action', () => {
    const kit = makeKit();
    delete kit.info.cta;
    const { host } = setup(kit);
    const end = qs(host, '.in-film-end');
    expect(qs(end, '.in-end-cta').classList.contains('is-empty')).toBe(true);
    expect(qs(end, '.in-film-url').textContent).toBe('acme.test');
  });
});

describe('info panel server errors', () => {
  it('shows an engine error for the kit info and clears it on the next save', () => {
    const { host, store } = setup();
    store.events.emit('error', { scope: 'kit info', message: 'disk is full' });
    expect(qs(host, '.in-server').textContent).toBe('disk is full');
    type(qs<HTMLInputElement>(host, '[data-k=by] input'), 'Someone');
    expect(qs(host, '.in-server').textContent).toBe('');
  });

  it('ignores errors that belong to other scopes', () => {
    const { host, store } = setup();
    store.events.emit('error', { scope: 'templates', message: 'nope' });
    expect(qs(host, '.in-server').textContent).toBe('');
  });

  it('stops listening after dispose', () => {
    const { host, store, handle } = setup();
    handle.dispose?.();
    store.events.emit('error', { scope: 'kit info', message: 'late' });
    expect(qs(host, '.in-server').textContent).toBe('');
  });
});

describe('info panel after the kit changes elsewhere', () => {
  it('shows a claim added by another source', async () => {
    const { host, store } = setup();
    const kit = clone(store.state.kit as Kit);
    kit.info.claims.push({ id: 'extra', text: 'Extra', source: { kind: 'doc', ref: 'x' }, status: 'verified' });
    store.set({ kit }, 'kit');
    await flush();
    expect(visibleIds(host)).toContain('extra');
  });

  it('drops a claim removed by another source', async () => {
    const { host, store } = setup();
    const kit = clone(store.state.kit as Kit);
    kit.info.claims = kit.info.claims.filter((c) => c.id !== 'old');
    store.set({ kit }, 'kit');
    await flush();
    expect(visibleIds(host)).toEqual(['fast', 'free']);
  });
});
