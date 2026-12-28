import '../styles/p-templates.css';
import type { State } from '../engine/store';
import type { Aspect, Kit, TemplateRow } from '../engine/types';
import { ASPECTS } from '../engine/types';
import { el, escapeHtml, patchList, q, setAttr, setClass, setDisabled, setHidden, setStyleVar, setText, setTitle } from '../ui/dom';
import type { PanelCtx, PanelDescriptor, PanelHandle } from '../ui/panel';
import { saveFromLink } from '../ui/android';
import { openTemplateView } from '../ui/tview';
import { segmented, switchControl } from '../ui/widgets';
import { signedUrl } from '../engine/signed-url';

interface Filters {
  q: string;
  wave: string;
  aspect: string;
  host: string;
  fit: boolean;
  tag: string;
}

interface Needs {
  markers?: string[];
  roles?: string[];
  lists?: string[];
  claims?: string[];
  copy?: string[];
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const HOSTS = ['preview', 'formcut', 'formvfx'];
const ASPECT_TEXT: Record<string, string> = { '886:1920': 'iPhone', '3:4': 'iPad' };

function ratio(a: string): number {
  const [w, h] = a.split(':').map(Number);
  return w > 0 && h > 0 ? w / h : 16 / 9;
}

function hue(type: string): number {
  let h = 0;
  for (const c of type) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 6;
}

export function missingFor(row: TemplateRow, kit: Kit | null): string[] {
  if (!kit) return [];
  const needs = (row.needs ?? {}) as Needs;
  const roles = new Set<string>();
  for (const a of kit.assets) {
    if (a.role) roles.add(a.role);
    if (a.kind === 'logo') roles.add('logo');
  }
  if (kit.info.product.logo) roles.add('logo');
  const markers = new Set<string>();
  for (const t of kit.music) for (const bed of Object.values(t.beds ?? {})) for (const m of Object.keys(bed.markers ?? {})) markers.add(m);
  const out: string[] = [];
  for (const r of needs.roles ?? []) if (!roles.has(r)) out.push(r);
  for (const m of needs.markers ?? []) if (!markers.has(m)) out.push(m);
  for (const l of needs.lists ?? []) {
    const list = l === 'features' ? kit.info.features : l === 'claims' ? kit.info.claims : kit.info.platforms;
    if (!list || list.length === 0) out.push(l);
  }
  const claimIds = new Set(kit.info.claims.filter((c) => c.status !== 'cut').map((c) => c.id));
  for (const c of needs.claims ?? []) if (!claimIds.has(c)) out.push(`claim ${c}`);
  for (const k of needs.copy ?? []) if (!kit.info.copy?.[k]) out.push(`copy ${k}`);
  return out;
}

function waveLabel(r: TemplateRow): string {
  return r.origin === 'user' ? 'User' : r.wave ? `Wave ${r.wave}` : 'Built-in';
}

function matches(r: TemplateRow, f: Filters, miss: string[]): boolean {
  if (f.q) {
    const hay = `${r.name} ${r.id} ${r.description ?? ''} ${(r.tags ?? []).join(' ')}`.toLowerCase();
    if (!hay.includes(f.q.toLowerCase())) return false;
  }
  if (f.wave === 'user' && r.origin !== 'user') return false;
  if (f.wave !== 'all' && f.wave !== 'user' && !(r.origin === 'builtin' && String(r.wave) === f.wave)) return false;
  if (f.aspect && !r.aspects.includes(f.aspect as Aspect)) return false;
  if (f.host && !r.hosts.includes(f.host)) return false;
  if (f.tag && !(r.tags ?? []).includes(f.tag)) return false;
  if (f.fit && miss.length > 0) return false;
  return true;
}

export async function importFlow(ctx: PanelCtx, file: File): Promise<string | null> {
  const body = (): FormData => {
    const f = new FormData();
    f.append('file', file);
    return f;
  };
  try {
    const dry = await ctx.client.api<{ valid: boolean; template: { id: string; name: string; version: string; hosts: string[]; aspects: string[]; cuts: string[]; scenes: number } | null; errors: string[]; exists: boolean; files: string[] }>('/api/templates/import?dry=1', { method: 'POST', body: body() });
    if (!dry.valid || !dry.template) {
      await ctx.dialogs.notice('This file cannot be imported', (dry.errors ?? []).join('\n') || 'The file is not a valid template.');
      return null;
    }
    const t = dry.template;
    const wrap = el(`<div class="tg-import-body"><dl>
<dt>Name</dt><dd></dd><dt>Id</dt><dd class="mono"></dd><dt>Version</dt><dd class="mono"></dd><dt>Cuts</dt><dd class="mono"></dd><dt>Aspects</dt><dd class="mono"></dd><dt>Hosts</dt><dd class="mono"></dd><dt>Scenes</dt><dd class="mono"></dd><dt>Files</dt><dd class="mono"></dd>
</dl><p class="tg-import-note"></p><label class="tg-import-replace"><span class="tg-import-sw"></span><span>Replace the template with this id</span></label></div>`);
    const dds = Array.from(wrap.querySelectorAll('dd'));
    [t.name, t.id, t.version, t.cuts.join(', '), t.aspects.join(', '), t.hosts.join(', '), String(t.scenes), dry.files.length ? dry.files.join(', ') : 'none'].forEach((v, i) => setText(dds[i], v));
    let replace = false;
    const sw = switchControl((on) => {
      replace = on;
    }, 'Replace');
    q(wrap, '.tg-import-sw').appendChild(sw.el);
    setHidden(q(wrap, '.tg-import-replace'), !dry.exists);
    setText(q(wrap, '.tg-import-note'), dry.exists ? `You already have a template ${t.id}. Switch Replace on to overwrite it with this one.` : `It will be added to your templates as ${t.id}.`);
    const pick = await ctx.dialogs.show({ title: 'Import template', width: 480, body: wrap, buttons: [{ label: 'Cancel', value: 'cancel' }, { label: 'Import', value: 'ok', kind: 'primary' }] });
    if (pick !== 'ok') return null;
    const f = body();
    f.append('replace', replace ? 'true' : 'false');
    await ctx.client.api('/api/templates/import', { method: 'POST', body: f });
    await ctx.store.refreshTemplates();
    ctx.toast(`Imported ${t.name}`, 'ok');
    return t.id;
  } catch (e) {
    ctx.toast(e instanceof Error ? e.message : String(e), 'error');
    return null;
  }
}

function mountGallery(host: HTMLElement, ctx: PanelCtx): PanelHandle {
  const { store, icons: icon } = ctx;
  const slot = host.querySelector<HTMLElement>('[data-slot=body]') ?? host;
  const root = el(`<div class="tg">
<div class="tg-bar">
<div class="tg-search"><span class="tg-search-icon">${icon('search', 14)}</span><input class="input" type="text" placeholder="Search templates" spellcheck="false" aria-label="Search templates"></div>
<div class="tg-wave"></div>
<select class="select tg-aspect" aria-label="Aspect"><option value="">Any aspect</option>${ASPECTS.map((a) => `<option value="${a}">${a}${ASPECT_TEXT[a] ? ` ${ASPECT_TEXT[a]}` : ''}</option>`).join('')}</select>
<select class="select tg-host" aria-label="Host"><option value="">Any host</option>${HOSTS.map((h) => `<option value="${h}">${h}</option>`).join('')}</select>
<label class="tg-fit"><span class="tg-fit-sw"></span><span class="tg-fit-text">Fits the kit</span></label>
<span class="tg-spacer"></span>
<div class="tg-end">
<button type="button" class="btn tg-import" title="Import a template file">${icon('import', 14)}<span class="tg-btn-text">Import</span></button>
<button type="button" class="btn btn-primary tg-new" title="New blank template">${icon('plus', 14)}<span class="tg-btn-text">New blank</span></button>
</div>
<input class="tg-file" type="file" accept=".fptemplate,.zip" hidden>
</div>
<div class="tg-sub">
<div class="tg-tagbox"><div class="tg-tags" role="group" aria-label="Tags"></div></div>
<button type="button" class="btn btn-sm tg-more is-invisible" aria-expanded="false"><span class="tg-more-text">More</span>${icon('chevronDown', 12)}</button>
<span class="tg-count"></span>
<button type="button" class="btn btn-sm tg-posters is-invisible">${icon('image', 14)}<span class="tg-posters-text">Make posters</span></button>
</div>
<div class="tg-scroll"><div class="tg-grid"></div><div class="tg-empty" hidden><div class="tg-empty-title"></div><div class="tg-empty-text"></div></div></div>
</div>`);
  slot.appendChild(root);

  const filters: Filters = { q: '', wave: 'all', aspect: '', host: '', fit: false, tag: '' };
  const search = q<HTMLInputElement>(root, '.tg-search input');
  const aspectSel = q<HTMLSelectElement>(root, '.tg-aspect');
  const hostSel = q<HTMLSelectElement>(root, '.tg-host');
  const grid = q(root, '.tg-grid');
  const tagsEl = q(root, '.tg-tags');
  const countEl = q(root, '.tg-count');
  const emptyEl = q(root, '.tg-empty');
  const postersBtn = q<HTMLButtonElement>(root, '.tg-posters');
  const postersText = q(root, '.tg-posters-text');
  const fileInput = q<HTMLInputElement>(root, '.tg-file');
  const fitLabel = q(root, '.tg-fit');
  const fitText = q(root, '.tg-fit-text');
  const moreBtn = q<HTMLButtonElement>(root, '.tg-more');
  const moreText = q(root, '.tg-more-text');
  const scroller = q(root, '.tg-scroll');
  let posterJob: string | null = null;
  let tagsOpen = false;

  const edges = (): void => {
    if (!tagsOpen) {
      const max = tagsEl.scrollWidth - tagsEl.clientWidth;
      setClass(tagsEl, 'fade-l', tagsEl.scrollLeft > 1);
      setClass(tagsEl, 'fade-r', tagsEl.scrollLeft < max - 1);
    }
    const rest = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
    setClass(scroller, 'fade-t', scroller.scrollTop > 1);
    setClass(scroller, 'fade-b', rest > 1);
  };

  const measureTags = (): void => {
    let hidden = 0;
    if (!tagsOpen) {
      const right = tagsEl.clientWidth;
      for (const c of Array.from(tagsEl.children) as HTMLElement[]) if (c.offsetLeft + c.offsetWidth > right) hidden += 1;
    }
    setClass(moreBtn, 'is-invisible', !tagsOpen && hidden === 0);
    setText(moreText, tagsOpen ? 'Fewer' : `${hidden} more`);
    setAttr(moreBtn, 'aria-expanded', tagsOpen ? 'true' : 'false');
    setClass(moreBtn, 'is-open', tagsOpen);
    edges();
  };

  const setTagsOpen = (open: boolean): void => {
    if (tagsOpen === open) return;
    tagsOpen = open;
    setClass(tagsEl, 'is-open', open);
    if (open) {
      setClass(tagsEl, 'fade-l', false);
      setClass(tagsEl, 'fade-r', false);
    } else tagsEl.scrollLeft = 0;
    measureTags();
  };

  moreBtn.addEventListener('click', () => setTagsOpen(!tagsOpen));
  tagsEl.addEventListener('scroll', edges, { passive: true });
  scroller.addEventListener('scroll', edges, { passive: true });
  tagsEl.addEventListener(
    'wheel',
    (e) => {
      if (tagsOpen || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      tagsEl.scrollLeft += e.deltaY;
    },
    { passive: false },
  );
  const onDocDown = (e: PointerEvent): void => {
    if (tagsOpen && !(e.target as Element).closest('.tg-tags, .tg-more')) setTagsOpen(false);
  };
  const onDocKey = (e: KeyboardEvent): void => {
    if (tagsOpen && e.key === 'Escape') setTagsOpen(false);
  };
  document.addEventListener('pointerdown', onDocDown, true);
  document.addEventListener('keydown', onDocKey);
  const ro = new ResizeObserver(() => measureTags());
  ro.observe(tagsEl);
  ro.observe(scroller);

  const wave = segmented<string>(
    [{ value: 'all', label: 'All' }, { value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }, { value: '5', label: '5' }, { value: 'user', label: 'User' }],
    (v) => {
      filters.wave = v;
      render();
    },
    'Wave',
  );
  q(root, '.tg-wave').appendChild(wave.el);
  wave.set('all');
  const fit = switchControl((on) => {
    filters.fit = on;
    render();
  }, 'Only templates the kit can build');
  q(root, '.tg-fit-sw').appendChild(fit.el);

  search.addEventListener('input', () => {
    filters.q = search.value.trim();
    render();
  });
  aspectSel.addEventListener('change', () => {
    filters.aspect = aspectSel.value;
    render();
  });
  const onAspect = (e: Event): void => {
    const a = String((e as CustomEvent<string>).detail ?? '');
    aspectSel.value = a;
    filters.aspect = aspectSel.value;
    render();
  };
  document.addEventListener('formpromo:template-aspect', onAspect);
  hostSel.addEventListener('change', () => {
    filters.host = hostSel.value;
    render();
  });

  const create = (): HTMLElement => {
    const card = el(`<article class="tg-card">
<div class="tg-poster"><div class="tg-frame"><div class="tg-sb"></div><img class="tg-img" alt="" decoding="async"></div><span class="tg-current">Active</span></div>
<div class="tg-body">
<div class="tg-head"><h3 class="tg-name"></h3><span class="chip tg-wavechip"></span></div>
<div class="tg-cuts mono"></div>
<div class="tg-tech"><span class="tg-asps"></span><span class="tg-hosts"></span></div>
<div class="tg-missing"></div>
</div>
<div class="tg-actions">
<button type="button" class="btn btn-primary btn-sm tg-use">Use</button>
<button type="button" class="icon-btn tg-dup" aria-label="Duplicate" title="Duplicate">${icon('duplicate', 16)}</button>
<a class="icon-btn tg-export" aria-label="Export" title="Export" download>${icon('export', 16)}</a>
<button type="button" class="icon-btn tg-del" aria-label="Delete" title="Delete">${icon('trash', 16)}</button>
</div>
</article>`);
    const img = q<HTMLImageElement>(card, '.tg-img');
    img.addEventListener('load', () => card.classList.add('has-poster'));
    img.addEventListener('error', () => {
      card.classList.remove('has-poster');
      img.dataset.bad = img.getAttribute('src') ?? '';
      img.removeAttribute('src');
    });
    const id = (): string => card.dataset.key ?? '';
    const use = (): void => {
      void store.selectTemplate(id()).then(() => ctx.go('preview'));
    };
    q(card, '.tg-use').addEventListener('click', use);
    const open = (): void => {
      const row = store.state.templates.find((t) => t.id === id());
      if (!row) return;
      void openTemplateView(ctx, { row, miss: missingFor(row, store.state.kit), use, duplicate: () => void duplicate(id()) });
    };
    card.tabIndex = 0;
    card.addEventListener('click', (e) => {
      if (!(e.target as Element).closest('button, a, input')) open();
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target === card) open();
    });
    saveFromLink(q<HTMLAnchorElement>(card, '.tg-export'), () => ({ template: id() }));
    q(card, '.tg-dup').addEventListener('click', () => void duplicate(id()));
    q(card, '.tg-del').addEventListener('click', () => void remove(id()));
    return card;
  };

  const update = (card: HTMLElement, row: TemplateRow, st: State): void => {
    const miss = missingFor(row, st.kit);
    setText(q(card, '.tg-name'), row.name);
    setTitle(q(card, '.tg-name'), row.description ? `${row.name}\n${row.description}` : row.name);
    const chipEl = q(card, '.tg-wavechip');
    setText(chipEl, waveLabel(row));
    setAttr(chipEl, 'data-tone', row.origin === 'user' ? 'info' : null);
    setText(q(card, '.tg-cuts'), `${row.cuts.join(', ')}`);
    const first = row.aspects[0] ?? '16:9';
    setStyleVar(q(card, '.tg-frame'), '--ar', String(ratio(first)));
    patchList(q(card, '.tg-sb'), (row.scene_types ?? []).slice(0, 6), {
      key: (t) => t,
      create: (t) => el(`<i class="tg-block" data-c="${hue(t)}"><b></b></i>`),
      update: (n, t) => setText(n.querySelector('b'), t),
    });
    const img = q<HTMLImageElement>(card, '.tg-img');
    const want = row.poster ? signedUrl(`/api/templates/${encodeURIComponent(row.id)}/poster?v=${encodeURIComponent(row.version)}`) : '';
    if (want && want !== img.dataset.bad && img.getAttribute('src') !== want) img.src = want;
    if (!want && img.hasAttribute('src')) {
      img.removeAttribute('src');
      card.classList.remove('has-poster');
    }
    patchList(q(card, '.tg-asps'), row.aspects, {
      key: (a) => a,
      create: () => el('<span class="tg-asp"></span>'),
      update: (n, a) => setText(n, a),
    });
    patchList(q(card, '.tg-hosts'), row.hosts, {
      key: (h) => h,
      create: (h) => el(`<span class="tg-host-icon" title="${escapeHtml(h)}">${icon(h === 'preview' ? 'preview' : h === 'formcut' ? 'formcut' : 'formvfx', 14)}</span>`),
      update: () => undefined,
    });
    const missEl = q(card, '.tg-missing');
    setText(missEl, miss.length ? `Missing: ${miss.join(', ')}` : st.kit ? `Fits ${st.kit.name}` : 'Pick a kit to check the fit');
    setClass(missEl, 'is-warn', miss.length > 0);
    setClass(missEl, 'is-ok', miss.length === 0 && !!st.kit);
    setClass(card, 'is-unfit', miss.length > 0);
    setClass(card, 'is-current', st.templateId === row.id);
    const exp = q<HTMLAnchorElement>(card, '.tg-export');
    const href = signedUrl(`/api/templates/${encodeURIComponent(row.id)}/export`);
    if (exp.getAttribute('href') !== href) exp.setAttribute('href', href);
    const del = q<HTMLButtonElement>(card, '.tg-del');
    setHidden(del, row.origin !== 'user');
  };

  const sortRows = (rows: TemplateRow[]): TemplateRow[] =>
    [...rows].sort((a, b) => (a.origin === b.origin ? (a.wave ?? 9) - (b.wave ?? 9) || a.name.localeCompare(b.name) : a.origin === 'user' ? -1 : 1));

  const render = (): void => {
    const st = store.state;
    const rows = sortRows(st.templates);
    patchList(grid, rows, { key: (r) => r.id, create, update: (n, r) => update(n, r, st) });
    let shown = 0;
    for (const r of rows) {
      const node = grid.querySelector<HTMLElement>(`:scope > [data-key="${CSS.escape(r.id)}"]`);
      if (!node) continue;
      const ok = matches(r, filters, missingFor(r, st.kit));
      setHidden(node, !ok);
      if (ok) shown += 1;
    }
    setText(countEl, `${shown} of ${rows.length} templates`);
    const counts = new Map<string, number>();
    for (const r of rows) for (const t of r.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
    const tags = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 40).map(([t]) => t);
    patchList(tagsEl, tags, {
      key: (t) => t,
      create: (t) => {
        const b = el<HTMLButtonElement>('<button type="button" class="chip tg-tag"></button>');
        b.addEventListener('click', () => {
          filters.tag = filters.tag === t ? '' : t;
          setTagsOpen(false);
          render();
          if (filters.tag) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        });
        return b;
      },
      update: (n, t) => {
        setText(n, t);
        setClass(n, 'is-active', filters.tag === t);
      },
    });
    const noUser = filters.wave === 'user' && !rows.some((r) => r.origin === 'user');
    setHidden(emptyEl, shown > 0 || rows.length === 0);
    setText(q(emptyEl, '.tg-empty-title'), noUser ? 'No templates of your own yet' : 'No template matches');
    setText(q(emptyEl, '.tg-empty-text'), noUser ? 'Duplicate a built-in template or start blank.' : 'Loosen a filter or clear the search.');
    setText(fitText, st.kit ? `Fits ${st.kit.name}` : 'Fits the kit');
    setTitle(fitLabel, st.kit ? `Only templates ${st.kit.name} can build` : 'Pick a kit to check the fit');
    fitLabel.classList.toggle('is-off', !st.kit);
    const lacking = rows.filter((r) => !r.poster).length;
    setClass(postersBtn, 'is-invisible', lacking === 0 && !posterJob);
    setDisabled(postersBtn, !!posterJob);
    if (!posterJob) setText(postersText, `Make posters (${lacking})`);
    measureTags();
  };

  const duplicate = async (src: string): Promise<void> => {
    const row = store.state.templates.find((t) => t.id === src);
    const base = `${src}-copy`.slice(0, 60);
    const r = await ctx.dialogs.form({
      title: 'Duplicate template',
      ok: 'Duplicate',
      intro: 'The copy is yours to edit. The original stays as it is.',
      fields: [
        { name: 'id', label: 'Id', value: base, pattern: SLUG, required: true, hint: 'Lowercase letters, digits and dashes', error: 'Use lowercase letters, digits and dashes' },
        { name: 'name', label: 'Name', value: row ? `${row.name} copy` : '', required: true },
      ],
    });
    if (!r) return;
    try {
      await store.duplicateTemplate(src, String(r.id), String(r.name));
      ctx.toast('Template duplicated', 'ok');
      ctx.go('editor');
    } catch (e) {
      ctx.toast(e instanceof Error ? e.message : String(e), 'error');
    }
  };

  const remove = async (id: string): Promise<void> => {
    const ok = await ctx.dialogs.confirm({ title: 'Delete template', text: `Delete the template ${id}? Its folder is removed from your templates.`, ok: 'Delete', danger: true });
    if (!ok) return;
    try {
      await store.deleteTemplate(id);
    } catch (e) {
      ctx.toast(e instanceof Error ? e.message : String(e), 'error');
    }
  };

  q(root, '.tg-new').addEventListener('click', async () => {
    const r = await ctx.dialogs.form({
      title: 'New blank template',
      ok: 'Create',
      fields: [
        { name: 'name', label: 'Name', required: true, placeholder: 'My launch film' },
        { name: 'id', label: 'Id', required: true, pattern: SLUG, hint: 'Lowercase letters, digits and dashes', error: 'Use lowercase letters, digits and dashes' },
      ],
    });
    if (!r) return;
    try {
      await store.createTemplate(String(r.id), String(r.name));
      ctx.go('editor');
    } catch (e) {
      ctx.toast(e instanceof Error ? e.message : String(e), 'error');
    }
  });

  q(root, '.tg-import').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (file) void importFlow(ctx, file);
  });

  postersBtn.addEventListener('click', async () => {
    try {
      const kit = store.state.kitId;
      const r = await ctx.client.post<{ id: string }>('/api/templates/posters', { all: true, kit: kit ?? undefined });
      posterJob = r.id;
      setDisabled(postersBtn, true);
      setText(postersText, 'Making posters');
      const off = store.jobs.watch(r.id, (job) => {
        if (job.state === 'running' || job.state === 'queued') {
          setText(postersText, job.message ? job.message.slice(0, 28) : 'Making posters');
          return;
        }
        off();
        posterJob = null;
        if (job.state === 'error') ctx.toast(job.error || 'The posters did not render', 'error');
        root.querySelectorAll<HTMLImageElement>('img[data-bad]').forEach((img) => img.removeAttribute('data-bad'));
        void store.refreshTemplates().then(render);
      });
    } catch (e) {
      ctx.toast(e instanceof Error ? e.message : String(e), 'error');
    }
  });

  const offs = (['templates', 'template', 'kit', 'boot'] as const).map((ev) => store.events.on(ev, render));
  render();
  return {
    shown: render,
    dispose: () => {
      offs.forEach((off) => off());
      ro.disconnect();
      document.removeEventListener('pointerdown', onDocDown, true);
      document.removeEventListener('keydown', onDocKey);
      document.removeEventListener('formpromo:template-aspect', onAspect);
    },
  };
}

const descriptor: PanelDescriptor = {
  id: 'templates',
  title: 'Templates',
  icon: 'templates',
  order: 40,
  placement: 'page',
  mount: mountGallery,
};

export default descriptor;
