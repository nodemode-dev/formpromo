import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Kit, TemplateRow } from '@src/engine/types';
import { importFlow, missingFor } from '@src/panels/templates';

function row(needs: unknown): TemplateRow {
  return { id: 't', name: 'T', origin: 'builtin', version: '1', cuts: [], aspects: ['16:9'], hosts: ['preview'], needs };
}

interface KitOver {
  assets?: Array<{ role?: string; kind?: string }>;
  logo?: string;
  music?: Array<{ beds?: Record<string, { markers?: Record<string, number> }> }>;
  features?: unknown[];
  claims?: Array<{ id: string; status: string }>;
  platforms?: unknown[];
  copy?: Record<string, string>;
}

function kit(o: KitOver = {}): Kit {
  return {
    id: 'k',
    name: 'Kit',
    assets: o.assets ?? [],
    music: o.music ?? [],
    info: { product: { logo: o.logo ?? '' }, features: o.features ?? [], claims: o.claims ?? [], platforms: o.platforms ?? [], copy: o.copy },
  } as unknown as Kit;
}

describe('missingFor', () => {
  it('reports nothing when no kit is open', () => {
    expect(missingFor(row({ roles: ['logo'] }), null)).toEqual([]);
  });

  it('reports nothing for a template with no needs', () => {
    expect(missingFor(row(undefined), kit())).toEqual([]);
    expect(missingFor(row({}), kit())).toEqual([]);
  });

  it('lists asset roles the kit lacks and not the ones it has', () => {
    const k = kit({ assets: [{ role: 'hero' }, { role: 'icon' }] });
    expect(missingFor(row({ roles: ['hero', 'screenshot', 'icon'] }), k)).toEqual(['screenshot']);
  });

  it('counts a logo asset as the logo role even without a role', () => {
    expect(missingFor(row({ roles: ['logo'] }), kit({ assets: [{ kind: 'logo' }] }))).toEqual([]);
  });

  it('counts the product logo path as the logo role', () => {
    expect(missingFor(row({ roles: ['logo'] }), kit({ logo: 'brand/logo.svg' }))).toEqual([]);
    expect(missingFor(row({ roles: ['logo'] }), kit({ logo: '' }))).toEqual(['logo']);
  });

  it('finds music markers across tracks and beds', () => {
    const k = kit({ music: [{ beds: { a: { markers: { drop: 1 } } } }, { beds: { b: { markers: { build: 2 } } } }, {}] });
    expect(missingFor(row({ markers: ['drop', 'build', 'outro'] }), k)).toEqual(['outro']);
  });

  it('copes with a bed that has no markers', () => {
    const k = kit({ music: [{ beds: { a: {} } }] });
    expect(missingFor(row({ markers: ['drop'] }), k)).toEqual(['drop']);
  });

  it('flags an empty list the template needs and accepts a filled one', () => {
    expect(missingFor(row({ lists: ['features', 'claims', 'platforms'] }), kit())).toEqual(['features', 'claims', 'platforms']);
    const full = kit({ features: [1], claims: [{ id: 'c', status: 'verified' }], platforms: ['ios'] });
    expect(missingFor(row({ lists: ['features', 'claims', 'platforms'] }), full)).toEqual([]);
  });

  it('treats an unknown list name as the platforms list', () => {
    expect(missingFor(row({ lists: ['other'] }), kit({ platforms: ['web'] }))).toEqual([]);
    expect(missingFor(row({ lists: ['other'] }), kit())).toEqual(['other']);
  });

  it('needs named claims to exist and not be cut', () => {
    const k = kit({ claims: [{ id: 'fast', status: 'verified' }, { id: 'old', status: 'cut' }, { id: 'maybe', status: 'check' }] });
    expect(missingFor(row({ claims: ['fast', 'old', 'maybe', 'ghost'] }), k)).toEqual(['claim old', 'claim ghost']);
  });

  it('needs copy keys to be present and not empty', () => {
    const k = kit({ copy: { headline: 'Hi', tagline: '' } });
    expect(missingFor(row({ copy: ['headline', 'tagline', 'cta'] }), k)).toEqual(['copy tagline', 'copy cta']);
  });

  it('reports copy as missing when the kit has no copy block at all', () => {
    expect(missingFor(row({ copy: ['headline'] }), kit())).toEqual(['copy headline']);
  });

  it('keeps a stable order: roles, markers, lists, claims, copy', () => {
    const out = missingFor(row({ copy: ['c1'], claims: ['x'], lists: ['features'], markers: ['m1'], roles: ['r1'] }), kit());
    expect(out).toEqual(['r1', 'm1', 'features', 'claim x', 'copy c1']);
  });
});

describe('importFlow', () => {
  interface Dry {
    valid: boolean;
    template: { id: string; name: string; version: string; hosts: string[]; aspects: string[]; cuts: string[]; scenes: number } | null;
    errors: string[];
    exists: boolean;
    files: string[];
  }

  const good = (over: Partial<Dry> = {}): Dry => ({
    valid: true,
    template: { id: 'launch', name: 'Launch', version: '2', hosts: ['preview', 'formcut'], aspects: ['16:9', '9:16'], cuts: ['30s', '15s'], scenes: 7 },
    errors: [],
    exists: false,
    files: [],
    ...over,
  });

  function setup(dry: Dry | Error, pick: string | null = 'ok') {
    const calls: Array<{ path: string; init: RequestInit }> = [];
    const api = vi.fn(async (path: string, init: RequestInit) => {
      calls.push({ path, init });
      if (path.includes('dry=1')) {
        if (dry instanceof Error) throw dry;
        return dry;
      }
      return { ok: true };
    });
    let body: HTMLElement | null = null;
    const ctx = {
      client: { api },
      dialogs: {
        notice: vi.fn(async () => undefined),
        show: vi.fn(async (spec: { body: HTMLElement }) => {
          body = spec.body;
          return pick;
        }),
      },
      store: { refreshTemplates: vi.fn(async () => undefined) },
      toast: vi.fn(),
    };
    return { ctx, calls, body: () => body as HTMLElement };
  }

  const file = (): File => new File(['zip'], 'launch.fptemplate');

  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('checks the file with a dry run first, sending it as form data', async () => {
    const s = setup(good());
    await importFlow(s.ctx as never, file());
    expect(s.calls[0].path).toBe('/api/templates/import?dry=1');
    expect(s.calls[0].init.method).toBe('POST');
    const f = s.calls[0].init.body as FormData;
    expect((f.get('file') as File).name).toBe('launch.fptemplate');
  });

  it('shows the engine errors and imports nothing for an invalid file', async () => {
    const s = setup(good({ valid: false, template: null, errors: ['no manifest', 'bad scene'] }));
    const out = await importFlow(s.ctx as never, file());
    expect(out).toBeNull();
    expect(s.ctx.dialogs.notice).toHaveBeenCalledTimes(1);
    expect(s.ctx.dialogs.notice.mock.calls[0][1]).toBe('no manifest\nbad scene');
    expect(s.ctx.dialogs.show).not.toHaveBeenCalled();
    expect(s.calls).toHaveLength(1);
  });

  it('gives a plain message for an invalid file with no errors listed', async () => {
    const s = setup(good({ valid: false, template: null, errors: [] }));
    await importFlow(s.ctx as never, file());
    expect(String(s.ctx.dialogs.notice.mock.calls[0][1]).length).toBeGreaterThan(0);
  });

  it('treats a valid answer with no template as invalid', async () => {
    const s = setup(good({ template: null }));
    expect(await importFlow(s.ctx as never, file())).toBeNull();
    expect(s.ctx.dialogs.notice).toHaveBeenCalledTimes(1);
    expect(s.calls).toHaveLength(1);
  });

  it('shows what the template holds before importing', async () => {
    const s = setup(good({ files: ['a.png', 'b.png'] }), 'cancel');
    await importFlow(s.ctx as never, file());
    const dds = Array.from(s.body().querySelectorAll('dd')).map((d) => d.textContent);
    expect(dds).toEqual(['Launch', 'launch', '2', '30s, 15s', '16:9, 9:16', 'preview, formcut', '7', 'a.png, b.png']);
  });

  it('says none when the template carries no files', async () => {
    const s = setup(good(), 'cancel');
    await importFlow(s.ctx as never, file());
    const dds = Array.from(s.body().querySelectorAll('dd'));
    expect(dds[dds.length - 1].textContent).toBe('none');
  });

  it('returns null and uploads nothing when the user cancels', async () => {
    const s = setup(good(), 'cancel');
    expect(await importFlow(s.ctx as never, file())).toBeNull();
    expect(s.calls).toHaveLength(1);
    expect(s.ctx.store.refreshTemplates).not.toHaveBeenCalled();
    expect(s.ctx.toast).not.toHaveBeenCalled();
  });

  it('returns null when the dialog is dismissed', async () => {
    const s = setup(good(), null);
    expect(await importFlow(s.ctx as never, file())).toBeNull();
    expect(s.calls).toHaveLength(1);
  });

  it('uploads the file with replace off, refreshes the list and returns the id', async () => {
    const s = setup(good());
    const out = await importFlow(s.ctx as never, file());
    expect(out).toBe('launch');
    expect(s.calls).toHaveLength(2);
    expect(s.calls[1].path).toBe('/api/templates/import');
    const f = s.calls[1].init.body as FormData;
    expect((f.get('file') as File).name).toBe('launch.fptemplate');
    expect(f.get('replace')).toBe('false');
    expect(s.ctx.store.refreshTemplates).toHaveBeenCalledTimes(1);
    expect(s.ctx.toast).toHaveBeenCalledTimes(1);
    expect(s.ctx.toast.mock.calls[0][1]).toBe('ok');
  });

  it('hides the replace switch for a new id and shows it when the id exists', async () => {
    const fresh = setup(good({ exists: false }), 'cancel');
    await importFlow(fresh.ctx as never, file());
    expect((fresh.body().querySelector('.tg-import-replace') as HTMLElement).hidden).toBe(true);
    const clash = setup(good({ exists: true }), 'cancel');
    await importFlow(clash.ctx as never, file());
    expect((clash.body().querySelector('.tg-import-replace') as HTMLElement).hidden).toBe(false);
    expect(clash.body().querySelector('.tg-import-note')?.textContent).toContain('launch');
    expect(fresh.body().querySelector('.tg-import-note')?.textContent).toContain('launch');
    expect(clash.body().querySelector('.tg-import-note')?.textContent).not.toBe(fresh.body().querySelector('.tg-import-note')?.textContent);
  });

  it('sends replace true once the switch is turned on', async () => {
    const s = setup(good({ exists: true }));
    s.ctx.dialogs.show.mockImplementationOnce(async (spec: { body: HTMLElement }) => {
      const box = spec.body.querySelector('input[type="checkbox"]') as HTMLInputElement;
      box.checked = true;
      box.dispatchEvent(new Event('change'));
      return 'ok';
    });
    await importFlow(s.ctx as never, file());
    expect((s.calls[1].init.body as FormData).get('replace')).toBe('true');
  });

  it('toasts the error message and returns null when the dry run fails', async () => {
    const s = setup(new Error('engine is busy'));
    expect(await importFlow(s.ctx as never, file())).toBeNull();
    expect(s.ctx.toast).toHaveBeenCalledWith('engine is busy', 'error');
  });

  it('toasts a thrown value that is not an Error as text', async () => {
    const api = vi.fn(async () => {
      throw 'plain failure';
    });
    const ctx = { client: { api }, dialogs: { notice: vi.fn(), show: vi.fn() }, store: { refreshTemplates: vi.fn() }, toast: vi.fn() };
    expect(await importFlow(ctx as never, file())).toBeNull();
    expect(ctx.toast).toHaveBeenCalledWith('plain failure', 'error');
  });

  it('toasts the failure and skips the success toast when the real upload fails', async () => {
    const s = setup(good());
    s.ctx.client.api.mockImplementation(async (path: string, init: RequestInit) => {
      s.calls.push({ path, init });
      if (path.includes('dry=1')) return good();
      throw new Error('disk full');
    });
    expect(await importFlow(s.ctx as never, file())).toBeNull();
    expect(s.ctx.toast).toHaveBeenCalledTimes(1);
    expect(s.ctx.toast).toHaveBeenCalledWith('disk full', 'error');
    expect(s.ctx.store.refreshTemplates).not.toHaveBeenCalled();
  });
});
