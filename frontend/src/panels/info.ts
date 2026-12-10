import '../styles/p-info.css';
import type { Claim, ClaimStatus, Feature, FeatureCut, Info, Kit, KitCheck, SourceKind } from '../engine/types';
import { el, escapeHtml, patchList, q, qa, setAttr, setClass, setDisabled, setHidden, setHtml, setStyleVar, setText, setTitle, setValue, syncOptions } from '../ui/dom';
import type { PanelDescriptor } from '../ui/panel';
import { segmented, switchControl, type Segmented, type Switch } from '../ui/widgets';
import { signedUrl } from '../engine/signed-url';

type Sec = 'product' | 'claims' | 'copy' | 'features' | 'platforms';
type StatusFilter = 'all' | ClaimStatus;
type UseFilter = 'any' | 'used' | 'unused';

const REF = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const SECTIONS: Array<{ id: Sec; label: string; icon: string }> = [
  { id: 'product', label: 'Product', icon: 'info' },
  { id: 'claims', label: 'Claims', icon: 'claim' },
  { id: 'copy', label: 'Copy', icon: 'quote' },
  { id: 'features', label: 'Features', icon: 'take' },
  { id: 'platforms', label: 'Platforms and CTA', icon: 'link' },
];
const SOURCE_KINDS: SourceKind[] = ['doc', 'url', 'code', 'measurement', 'recording', 'owner'];
const STATUSES: ClaimStatus[] = ['verified', 'check', 'cut'];
const PRESET_PLATFORMS = ['macOS', 'Windows', 'Linux', 'iOS', 'Android', 'Web'];
const PRODUCT_FIELDS: Array<{ key: 'name' | 'by' | 'tagline' | 'url' | 'repository' | 'licence'; label: string; placeholder: string }> = [
  { key: 'name', label: 'Name', placeholder: 'The product name' },
  { key: 'by', label: 'By', placeholder: 'Who makes it' },
  { key: 'tagline', label: 'Tagline', placeholder: 'One line about it' },
  { key: 'url', label: 'Address', placeholder: 'https://' },
  { key: 'repository', label: 'Repository', placeholder: 'https://github.com/' },
  { key: 'licence', label: 'Licence', placeholder: 'MIT' },
];
const FEATURE_NUMBERS: Array<{ key: 'bars' | 'order' | 'ideal' | 'min'; label: string; min: number }> = [
  { key: 'bars', label: 'Bars', min: 1 },
  { key: 'order', label: 'Order', min: 0 },
  { key: 'ideal', label: 'Ideal', min: 1 },
  { key: 'min', label: 'Min', min: 1 },
];

const THUMB_KINDS = new Set(['image', 'video', 'logo', 'take', 'still-set']);

const put = <T extends object>(o: T, key: string, value: string): T => {
  const next = { ...o } as Record<string, unknown>;
  if (value) next[key] = value;
  else delete next[key];
  return next as T;
};

function fillSelect(select: HTMLSelectElement, options: Array<{ value: string; label: string }>, value: string): void {
  patchList(select, options, {
    key: (o) => o.value || '__empty',
    create: () => document.createElement('option'),
    update: (n, o) => {
      n.setAttribute('value', o.value);
      setText(n, o.label);
    },
  });
  if (select.value !== value && document.activeElement !== select) select.value = value;
}

const slugRef =(s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

function missingAssets(kit: Kit, check: KitCheck | null): Set<string> {
  const out = new Set<string>(kit.assets.filter((a) => a.missing).map((a) => a.id));
  for (const note of check?.notes ?? []) {
    const m = /^asset (.+?): .*is not in the kit/.exec(note);
    if (m) out.add(m[1]);
  }
  return out;
}

interface ClaimDraft {
  uid: string;
  touched: boolean;
}

const descriptor: PanelDescriptor = {
  id: 'info',
  title: 'Info and claims',
  icon: 'info',
  order: 30,
  placement: 'page',
  badge: (store) => {
    const n = store.state.kit?.info.claims.filter((c) => c.status === 'check').length ?? 0;
    return n ? { text: String(n), tone: 'warn' } : null;
  },
  mount(host, ctx) {
    const slot = host.querySelector<HTMLElement>('[data-slot=body]') ?? host;
    const ic = ctx.icons;
    const st = () => ctx.store.state;
    const root = el(`<div class="info-root">
  <div class="in-empty"></div>
  <div class="in-grid">
    <nav class="in-nav" aria-label="Sections"></nav>
    <div class="in-main">
      <div class="in-server field-error"></div>
      <section class="in-pane" data-sec="product">
        <div class="in-pane-head"><h2 class="in-h">Product</h2><span class="in-note">What the film says the product is. The card on the right reads as the film will.</span></div>
        <div class="in-prod">
          <div class="in-prod-main">
            <div class="in-card in-prod-form">
              <div class="in-fields"></div>
              <div class="in-msg field-error"></div>
            </div>
            <div class="in-card in-tc">
              <div class="in-card-head"><span class="in-card-t">Claims</span><span class="in-tc-n"></span><span class="in-sp"></span><button type="button" class="btn btn-sm" data-go="claims" data-filter="all">${ic('claim', 14)}<span>Open in Claims</span></button></div>
              <div class="in-tc-list"></div>
              <div class="in-tc-empty"><span class="in-tc-ic">${ic('claim', 16)}</span><span>No claims yet. Every sentence the film says about the product starts as a claim.</span></div>
            </div>
          </div>
          <aside class="in-sum" aria-label="Summary">
            <div class="in-film" aria-label="As it reads in a film">
              <div class="in-film-logo"><img alt=""></div>
              <div class="in-film-name"></div>
              <div class="in-film-tag"></div>
              <div class="in-film-foot"><span class="in-film-url"></span><span class="in-film-by"></span></div>
            </div>
            <div class="in-stats">
              <button type="button" class="in-stat" data-go="claims" data-filter="verified" data-tone="ok"><span class="in-stat-n"></span><span class="in-stat-l">Verified</span></button>
              <button type="button" class="in-stat" data-go="claims" data-filter="check" data-tone="warn"><span class="in-stat-n"></span><span class="in-stat-l">To check</span></button>
              <button type="button" class="in-stat" data-go="claims" data-filter="cut"><span class="in-stat-n"></span><span class="in-stat-l">Cut</span></button>
            </div>
            <div class="in-card in-links">
              <button type="button" class="in-link" data-go="features"><span class="in-link-ic">${ic('take', 16)}</span><span class="in-link-l">Features</span><span class="badge" data-n="features"></span><span class="in-link-go">${ic('chevronRight', 14)}</span></button>
              <button type="button" class="in-link" data-go="platforms"><span class="in-link-ic">${ic('link', 16)}</span><span class="in-link-l">Platforms</span><span class="badge" data-n="platforms"></span><span class="in-link-go">${ic('chevronRight', 14)}</span></button>
              <button type="button" class="in-link" data-go="copy"><span class="in-link-ic">${ic('quote', 16)}</span><span class="in-link-l">Copy lines</span><span class="badge" data-n="copy"></span><span class="in-link-go">${ic('chevronRight', 14)}</span></button>
            </div>
            <div class="in-card in-srcs">
              <div class="in-card-head"><span class="in-card-t">Where the claims come from</span></div>
              <div class="in-srcs-list"></div>
            </div>
          </aside>
        </div>
      </section>
      <section class="in-pane" data-sec="claims">
        <div class="in-pane-head"><h2 class="in-h">Claims</h2><span class="in-note">Every sentence about the product is a claim with a source.</span><button type="button" class="btn btn-sm" data-act="add-claim">${ic('plus', 14)}<span>Add claim</span></button></div>
        <div class="in-bar">
          <div class="in-f-status"></div>
          <div class="in-f-use"></div>
          <label class="in-search"><span class="in-search-ic">${ic('search', 14)}</span><input class="input" type="search" placeholder="Search id, sentence or source" aria-label="Search claims" spellcheck="false" autocomplete="off"></label>
          <span class="in-shown"></span>
        </div>
        <div class="in-table">
          <div class="in-thead"><span></span><span>Id</span><span>Claim</span><span>Source</span><span>Status</span><span>Used by</span><span></span></div>
          <div class="in-claims"></div>
          <div class="in-none" hidden>No claim matches the filter.</div>
        </div>
      </section>
      <section class="in-pane" data-sec="copy">
        <div class="in-pane-head"><h2 class="in-h">Copy</h2><span class="in-note">Named lines of on-screen text that are not claims.</span>
          <label class="in-search"><span class="in-search-ic">${ic('search', 14)}</span><input class="input" type="search" name="copy-search" placeholder="Search lines" aria-label="Search copy" spellcheck="false" autocomplete="off"></label>
          <form class="in-copy-add" autocomplete="off"><input class="input mono" name="key" placeholder="new_line_name" aria-label="Copy line name" spellcheck="false"><button type="submit" class="btn btn-sm">${ic('plus', 14)}<span>Add line</span></button></form>
        </div>
        <div class="in-msg field-error"></div>
        <div class="in-copy"></div>
      </section>
      <section class="in-pane" data-sec="features">
        <div class="in-pane-head"><h2 class="in-h">Features</h2><span class="in-note">In kit order. A cut may reorder them with Order.</span><button type="button" class="btn btn-sm" data-act="add-feature">${ic('plus', 14)}<span>Add feature</span></button></div>
        <div class="in-msg field-error"></div>
        <div class="in-features"></div>
      </section>
      <section class="in-pane" data-sec="platforms">
        <div class="in-pane-head"><h2 class="in-h">Platforms and call to action</h2><span class="in-note">Where the product runs, and what the last card asks the viewer to do.</span></div>
        <div class="in-msg field-error"></div>
        <div class="in-plat">
          <div class="in-plat-side">
            <div class="in-card">
              <div class="in-card-head"><span class="in-card-t">Platforms</span></div>
              <div class="in-chips"></div>
              <form class="in-plat-add" autocomplete="off"><input class="input" name="platform" placeholder="Add a platform" aria-label="Platform" spellcheck="false"><button type="submit" class="btn btn-sm">${ic('plus', 14)}<span>Add</span></button></form>
              <div class="in-presets-l label">Common platforms</div>
              <div class="in-presets"></div>
            </div>
            <div class="in-card in-cta">
              <div class="in-card-head"><span class="in-card-t">Call to action</span></div>
              <div class="field"><label>Text</label><input class="input" name="cta-text" placeholder="Download free" spellcheck="false" autocomplete="off"></div>
              <div class="field"><label>Address</label><input class="input" name="cta-url" placeholder="https://" spellcheck="false" autocomplete="off"></div>
            </div>
          </div>
          <div class="in-card in-end">
            <div class="in-card-head"><span class="in-card-t">End card</span><span class="in-note">As the last card reads in a film</span></div>
            <div class="in-end-stage">
              <div class="in-film in-film-end">
                <div class="in-film-name"></div>
                <div class="in-end-cta"></div>
                <div class="in-film-foot"><span class="in-film-url"></span></div>
                <div class="in-end-plat"></div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
  <datalist id="in-cuts"></datalist>
</div>`);
    slot.appendChild(root);

    const emptyHost = q(root, '.in-empty');
    const grid = q(root, '.in-grid');
    const nav = q(root, '.in-nav');
    const serverErr = q(root, '.in-server');
    const panes = new Map<Sec, HTMLElement>(qa(root, '.in-pane').map((p) => [p.dataset.sec as Sec, p]));
    const msgOf = (sec: Sec): HTMLElement => q(panes.get(sec) as HTMLElement, '.in-msg');
    const cutsDl = q(root, '#in-cuts');
    let active: Sec = 'product';
    let settled = true;

    const empty = el(`<div class="empty-state"><div class="es-icon">${ic('info', 22)}</div><div class="es-title">Pick a kit</div><div class="es-text">A kit carries the product, its claims with their sources, the copy and the features. Choose one to edit them.</div><div class="es-actions"><button type="button" class="btn btn-primary">Open Kits</button></div></div>`);
    emptyHost.appendChild(empty);
    q(empty, 'button').addEventListener('click', () => ctx.go('kits'));

    const syncs: Array<(i: Info, kit: Kit) => void> = [];
    const kit = (): Kit | null => st().kit;

    function apply(fn: (i: Info, k: Kit) => Info | string, msg: HTMLElement, field?: HTMLElement): boolean {
      const k = kit();
      if (!k) return false;
      const r = fn(k.info, k);
      if (typeof r === 'string') {
        setText(msg, r);
        field?.classList.add('is-invalid');
        return false;
      }
      setText(msg, '');
      field?.classList.remove('is-invalid');
      setText(serverErr, '');
      ctx.store.patchSection('info', r, 600);
      return true;
    }

    function bind(input: HTMLInputElement | HTMLTextAreaElement, msg: HTMLElement, get: (i: Info) => string, set: (i: Info, v: string) => Info | string, ev: 'input' | 'change' = 'input'): void {
      input.addEventListener(ev, () => void apply((i) => set(i, input.value.trim()), msg, input));
      input.addEventListener('blur', () => {
        input.classList.remove('is-invalid');
        setText(msg, '');
        const k = kit();
        if (k) setValue(input, get(k.info));
      });
      syncs.push((i) => setValue(input, get(i)));
    }

    const navButtons = new Map<Sec, HTMLButtonElement>();
    for (const s of SECTIONS) {
      const b = el<HTMLButtonElement>(`<button type="button" class="in-nav-btn" data-sec="${s.id}" title="${s.label}" aria-label="${s.label}"><span class="in-nav-ic">${ic(s.icon, 16)}</span><span class="in-nav-label">${s.label}</span><span class="badge in-nav-n"></span></button>`);
      b.addEventListener('click', () => show(s.id));
      nav.appendChild(b);
      navButtons.set(s.id, b);
    }
    function show(sec: Sec): void {
      active = sec;
      for (const [id, p] of panes) setHidden(p, id !== sec);
      for (const [id, b] of navButtons) setClass(b, 'is-active', id === sec);
    }

    const productFields = q(panes.get('product') as HTMLElement, '.in-fields');
    const productMsg = msgOf('product');
    for (const f of PRODUCT_FIELDS) {
      const wrap = el(`<div class="field" data-k="${f.key}"><label></label><input class="input" spellcheck="false" autocomplete="off"></div>`);
      setText(q(wrap, 'label'), f.label + (f.key === 'name' ? ' (required)' : ''));
      const input = q<HTMLInputElement>(wrap, 'input');
      input.placeholder = f.placeholder;
      bind(input, productMsg, (i) => i.product[f.key] ?? '', (i, v) => (f.key === 'name' && !v ? 'The product needs a name' : { ...i, product: put(i.product, f.key, v) }));
      productFields.appendChild(wrap);
    }
    const logoWrap = el(`<div class="field"><label>Logo</label><select class="select" aria-label="Logo asset"></select></div>`);
    const logoSel = q<HTMLSelectElement>(logoWrap, 'select');
    logoSel.addEventListener('change', () => void apply((i) => ({ ...i, product: put(i.product, 'logo', logoSel.value) }), productMsg));
    productFields.appendChild(logoWrap);
    syncs.push((i, k) => {
      const logos = k.assets.filter((a) => a.kind === 'logo' || a.kind === 'image').map((a) => ({ value: a.id, label: `${a.id} (${a.kind})` }));
      const cur = i.product.logo ?? '';
      if (cur && !logos.some((l) => l.value === cur)) logos.push({ value: cur, label: `${cur} (not in the kit)` });
      fillSelect(logoSel, [{ value: '', label: 'No logo' }, ...logos], cur);
    });

    const prodPane = panes.get('product') as HTMLElement;
    const film = q(prodPane, '.in-film');
    const filmImg = q<HTMLImageElement>(film, 'img');
    filmImg.addEventListener('load', () => filmImg.classList.add('is-loaded'));
    filmImg.addEventListener('error', () => filmImg.classList.remove('is-loaded'));
    const tcList = q(prodPane, '.in-tc-list');
    const tcEmpty = q(prodPane, '.in-tc-empty');
    const srcList = q(prodPane, '.in-srcs-list');
    for (const b of qa<HTMLButtonElement>(root, '[data-go]')) b.addEventListener('click', () => {
      const sec = b.dataset.go as Sec;
      if (sec === 'claims') goClaims((b.dataset.filter as StatusFilter | undefined) ?? 'all', null);
      else show(sec);
    });
    const bare = (u: string): string => u.replace(/^https?:\/\//, '').replace(/\/$/, '');

    function paintFilm(node: HTMLElement, k: Kit): void {
      const pal = k.style?.palette ?? {};
      const display = (k.style?.type?.display ?? '').replace(/["\\]/g, '');
      setStyleVar(node, '--pv-bg', pal.void ?? pal.surface ?? '');
      setStyleVar(node, '--pv-fg', pal.text ?? '');
      setStyleVar(node, '--pv-dim', pal.dim ?? '');
      setStyleVar(node, '--pv-accent', pal.accent ?? '');
      setStyleVar(node, '--pv-font', display ? `"${display}", var(--font-ui)` : '');
      setText(q(node, '.in-film-name'), k.info.product.name || 'Untitled');
      setText(q(node, '.in-film-url'), bare(k.info.product.url ?? ''));
    }

    function paintLogo(k: Kit): void {
      if (!settled) return;
      const logo = k.assets.find((a) => a.id === k.info.product.logo);
      const missing = missingAssets(k, st().kitCheck);
      const v = (logo?.sha256 ?? '').slice(0, 12);
      const want = logo && THUMB_KINDS.has(logo.kind) && !missing.has(logo.id) ? signedUrl(`/api/kits/${encodeURIComponent(k.id)}/asset/${encodeURIComponent(logo.id)}/file?v=${v}`) : '';
      if ((filmImg.dataset.want ?? '') === want) return;
      filmImg.dataset.want = want;
      filmImg.classList.remove('is-loaded');
      if (want) filmImg.src = want;
      else filmImg.removeAttribute('src');
    }

    syncs.push((i, k) => {
      paintFilm(film, k);
      paintLogo(k);
      setText(q(film, '.in-film-tag'), i.product.tagline ?? '');
      setText(q(film, '.in-film-by'), i.product.by ? `by ${i.product.by}` : '');
      for (const b of qa(prodPane, '.in-stat')) setText(q(b, '.in-stat-n'), String(i.claims.filter((c) => c.status === b.dataset.filter).length));
      setText(q(prodPane, '[data-n=features]'), String((i.features ?? []).length));
      setText(q(prodPane, '[data-n=platforms]'), String((i.platforms ?? []).length));
      setText(q(prodPane, '[data-n=copy]'), String(Object.keys(i.copy ?? {}).length));
      const checks = i.claims.filter((c) => c.status === 'check');
      const tcN = q(prodPane, '.in-tc-n');
      setText(tcN, checks.length ? `${checks.length} to check, listed first` : i.claims.length ? 'Nothing to check' : '');
      setAttr(tcN, 'data-tone', checks.length ? 'warn' : null);
      const ordered = [...checks, ...i.claims.filter((c) => c.status !== 'check')];
      setHidden(tcEmpty, ordered.length > 0);
      setHidden(tcList, ordered.length === 0);
      patchList(tcList, ordered, {
        key: (c) => c.id,
        create: () => {
          const b = el<HTMLButtonElement>(`<button type="button" class="in-tc-row"><span class="in-tc-dot"></span><span class="in-tc-id mono"></span><span class="in-tc-text"></span><span class="in-tc-src"></span><span class="in-tc-go">${ic('chevronRight', 14)}</span></button>`);
          b.addEventListener('click', () => goClaims(b.dataset.status === 'check' ? 'check' : 'all', b.dataset.key ?? null));
          return b;
        },
        update: (b, c) => {
          b.dataset.status = c.status;
          setText(q(b, '.in-tc-id'), c.id);
          setText(q(b, '.in-tc-text'), c.text);
          setText(q(b, '.in-tc-src'), `${c.source.kind} · ${c.source.ref}`);
          setTitle(b, `${c.text}\n${c.source.kind}: ${c.source.ref}`);
        },
      });
      const kinds = SOURCE_KINDS.map((kind) => ({ kind, n: i.claims.filter((c) => c.source.kind === kind).length }));
      const max = Math.max(1, ...kinds.map((x) => x.n));
      patchList(srcList, kinds, {
        key: (x) => x.kind,
        create: () => el(`<div class="in-src"><span class="in-src-k mono"></span><span class="in-src-bar"><span></span></span><span class="in-src-n"></span></div>`),
        update: (n, x) => {
          setText(q(n, '.in-src-k'), x.kind);
          setText(q(n, '.in-src-n'), String(x.n));
          setStyleVar(q(n, '.in-src-bar'), '--w', `${Math.round((x.n / max) * 100)}%`);
          setClass(n, 'is-zero', x.n === 0);
        },
      });
    });

    const claimsPane = panes.get('claims') as HTMLElement;
    const claimsHost = q(claimsPane, '.in-claims');
    const noneMsg = q(claimsPane, '.in-none');
    const shownLabel = q(claimsPane, '.in-shown');
    const searchIn = q<HTMLInputElement>(claimsPane, '.in-search input');
    let statusFilter: StatusFilter = 'all';
    let useFilter: UseFilter = 'any';
    const statusSeg = segmented<StatusFilter>([{ value: 'all', label: 'All' }, ...STATUSES.map((s) => ({ value: s as StatusFilter, label: s === 'check' ? 'To check' : s[0].toUpperCase() + s.slice(1) }))], (v) => {
      statusFilter = v;
      statusSeg.set(v);
      filterClaims();
    }, 'Show claims by status');
    for (const b of qa(statusSeg.el, 'button')) b.insertAdjacentHTML('beforeend', '<span class="in-cnt"></span>');
    statusSeg.set(statusFilter);
    q(claimsPane, '.in-f-status').appendChild(statusSeg.el);
    const useSeg = segmented<UseFilter>([{ value: 'any', label: 'Any use' }, { value: 'used', label: 'Used' }, { value: 'unused', label: 'Unused' }], (v) => {
      useFilter = v;
      useSeg.set(v);
      filterClaims();
    }, 'Show claims by use');
    useSeg.set(useFilter);
    q(claimsPane, '.in-f-use').appendChild(useSeg.el);
    searchIn.addEventListener('input', () => filterClaims());

    function filterClaims(): void {
      const needle = searchIn.value.trim().toLowerCase();
      let shown = 0;
      let total = 0;
      for (const n of Array.from(claimsHost.children) as HTMLElement[]) {
        total += 1;
        const keep = n.dataset.saved !== '1' || n.classList.contains('is-open') || n.contains(document.activeElement);
        const status = n.dataset.status || 'verified';
        const hay = `${q<HTMLInputElement>(n, '.cl-id input').value} ${q<HTMLTextAreaElement>(n, 'textarea').value} ${q<HTMLInputElement>(n, '.cl-src input').value}`.toLowerCase();
        const match = (statusFilter === 'all' || status === statusFilter) && (useFilter === 'any' || (useFilter === 'used') === (n.dataset.used === '1')) && (!needle || hay.includes(needle));
        const vis = keep || match;
        setHidden(n, !vis);
        if (vis) shown += 1;
      }
      setHidden(noneMsg, shown > 0 || total === 0);
      setText(shownLabel, shown === total ? `${total} ${total === 1 ? 'claim' : 'claims'}` : `${shown} of ${total}`);
      const claims = kit()?.info.claims ?? [];
      for (const b of qa(statusSeg.el, 'button')) {
        const v = b.dataset.v as StatusFilter;
        setText(q(b, '.in-cnt'), String(v === 'all' ? claims.length : claims.filter((c) => c.status === v).length));
      }
    }

    function goClaims(filter: StatusFilter, id: string | null): void {
      statusFilter = filter;
      statusSeg.set(filter);
      useFilter = 'any';
      useSeg.set('any');
      searchIn.value = '';
      show('claims');
      filterClaims();
      const row = id ? claimsHost.querySelector<HTMLElement>(`[data-key="${CSS.escape(claimUid(id))}"]`) : null;
      if (row) {
        openRow(row, 'pin');
        row.scrollIntoView({ block: 'nearest' });
      } else q(claimsPane, '.in-table').scrollTop = 0;
    }

    function openRow(n: HTMLElement, how: 'pin' | 'focus' | null): void {
      if (how && n.dataset.open === 'pin') return;
      if (how) n.dataset.open = how;
      else delete n.dataset.open;
      setClass(n, 'is-open', !!how);
      setAttr(q(n, '.cl-open'), 'aria-expanded', how ? 'true' : 'false');
    }

    const drafts: ClaimDraft[] = [];
    const adopted = new Map<string, string>();
    const segs = new WeakMap<HTMLElement, Segmented<ClaimStatus>>();
    let uidSeq = 0;

    const claimUid = (id: string): string => adopted.get(id) ?? `c:${id}`;

    function readClaim(n: HTMLElement): { claim: Claim; error: string | null; bad: HTMLElement | null } {
      const idIn = q<HTMLInputElement>(n, '.cl-id input');
      const text = q<HTMLTextAreaElement>(n, 'textarea');
      const kind = q<HTMLSelectElement>(n, '.cl-src select');
      const ref = q<HTMLInputElement>(n, '.cl-src input:nth-of-type(1)');
      const note = q<HTMLInputElement>(n, '.cl-src input:nth-of-type(2)');
      const id = idIn.value.trim();
      const claim: Claim = { id, text: text.value.trim(), source: { kind: kind.value as SourceKind, ref: ref.value.trim() }, status: (n.dataset.status as ClaimStatus) || 'verified' };
      if (note.value.trim()) claim.source.note = note.value.trim();
      const saved = kit()?.info.claims ?? [];
      const own = n.dataset.saved === '1';
      if (!claim.text) return { claim, error: 'The claim needs its sentence', bad: text };
      if (!claim.source.ref) return { claim, error: 'A claim needs a source: say where it comes from', bad: ref };
      if (!REF.test(id)) return { claim, error: 'The id is letters, digits, dot, underscore and hyphen', bad: idIn };
      if (!own && saved.some((c) => c.id === id)) return { claim, error: `There is already a claim ${id}`, bad: idIn };
      return { claim, error: null, bad: null };
    }

    function saveClaim(n: HTMLElement): void {
      n.dataset.touched = '1';
      const { claim, error, bad } = readClaim(n);
      const msg = q(n, '.cl-msg');
      for (const f of qa(n, '.is-invalid')) f.classList.remove('is-invalid');
      if (error) {
        n.dataset.invalid = '1';
        setText(msg, error);
        setClass(msg, 'is-hint', false);
        bad?.classList.add('is-invalid');
        return;
      }
      delete n.dataset.invalid;
      setText(msg, '');
      const own = n.dataset.saved === '1';
      const at = own ? -1 : drafts.findIndex((d) => d.uid === n.dataset.key);
      const draft = at >= 0 ? drafts.splice(at, 1)[0] : null;
      if (!own) adopted.set(claim.id, n.dataset.key as string);
      const ok = apply((i) => ({ ...i, claims: own ? i.claims.map((c) => (c.id === claim.id ? { ...c, ...claim } : c)) : [...i.claims, claim] }), msg);
      if (!ok && !own) {
        adopted.delete(claim.id);
        if (draft) drafts.splice(at, 0, draft);
      }
      if (ok && !own) {
        n.dataset.saved = '1';
        if (n.dataset.open === 'pin') n.dataset.open = 'focus';
      }
    }

    function createClaimRow(): HTMLElement {
      const n = el(`<div class="in-claim">
  <span class="cl-state"></span>
  <div class="cl-id"><input class="input mono" placeholder="claim-id" aria-label="Claim id" spellcheck="false" autocomplete="off"></div>
  <div class="cl-text"><textarea class="textarea" rows="1" placeholder="The sentence the film says" aria-label="Claim text" spellcheck="true"></textarea></div>
  <div class="cl-src"><select class="select" aria-label="Source kind"></select><input class="input" placeholder="Where it comes from (required)" aria-label="Source" spellcheck="false" autocomplete="off"><input class="input" placeholder="Note" aria-label="Source note" spellcheck="false" autocomplete="off"></div>
  <div class="cl-seg"></div>
  <div class="cl-used"></div>
  <div class="cl-acts"><button type="button" class="icon-btn cl-open" aria-label="Edit in full" title="Edit in full" aria-expanded="false">${ic('chevronDown', 16)}</button><button type="button" class="icon-btn cl-del" aria-label="Remove claim" title="Remove claim">${ic('trash', 16)}</button></div>
  <div class="cl-msg field-error"></div>
</div>`);
      q(n, '.cl-open').addEventListener('click', () => {
        const open = n.classList.contains('is-open');
        openRow(n, open ? null : 'pin');
        if (!open) requestAnimationFrame(() => n.scrollIntoView({ block: 'nearest' }));
        else filterClaims();
      });
      n.addEventListener('focusin', (e) => {
        const t = e.target as HTMLElement;
        if (t instanceof HTMLTextAreaElement || t.matches('.cl-src input:nth-of-type(2)')) {
          if (!n.classList.contains('is-open')) {
            openRow(n, 'focus');
            requestAnimationFrame(() => n.scrollIntoView({ block: 'nearest' }));
          }
        }
      });
      syncOptions(q<HTMLSelectElement>(n, '.cl-src select'), SOURCE_KINDS.map((k) => ({ value: k, label: k })), 'doc');
      const seg = segmented<ClaimStatus>(STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) })), (s) => {
        n.dataset.status = s;
        seg.set(s);
        paintState(n);
        saveClaim(n);
      }, 'Claim status');
      q(n, '.cl-seg').appendChild(seg.el);
      segs.set(n, seg);
      n.dataset.status = 'verified';
      seg.set('verified');
      const idIn = q<HTMLInputElement>(n, '.cl-id input');
      const text = q<HTMLTextAreaElement>(n, 'textarea');
      let idTouched = false;
      idIn.addEventListener('input', () => {
        idTouched = true;
        saveClaim(n);
      });
      text.addEventListener('input', () => {
        if (n.dataset.saved !== '1' && !idTouched) {
          const taken = new Set((kit()?.info.claims ?? []).map((c) => c.id));
          let base = slugRef(text.value) || 'claim';
          let id = base;
          for (let k = 2; taken.has(id); k += 1) id = `${base}-${k}`;
          base = id;
          idIn.value = base;
        }
        saveClaim(n);
      });
      for (const f of qa<HTMLElement>(n, '.cl-src select, .cl-src input')) f.addEventListener(f instanceof HTMLSelectElement ? 'change' : 'input', () => saveClaim(n));
      q(n, '.cl-del').addEventListener('click', () => {
        const id = idIn.value.trim();
        if (n.dataset.saved === '1') void apply((i) => ({ ...i, claims: i.claims.filter((c) => c.id !== id) }), q(n, '.cl-msg'));
        else {
          const at = drafts.findIndex((d) => d.uid === n.dataset.key);
          if (at >= 0) drafts.splice(at, 1);
          renderClaims();
        }
      });
      n.addEventListener('focusout', (e) => {
        if (n.contains(e.relatedTarget as Node | null)) return;
        if (n.dataset.saved === '1' && n.dataset.invalid) {
          delete n.dataset.invalid;
          for (const f of qa(n, '.is-invalid')) f.classList.remove('is-invalid');
          setText(q(n, '.cl-msg'), '');
          renderClaims();
        }
        if (n.dataset.saved === '1' && n.dataset.open === 'focus') {
          openRow(n, null);
          q<HTMLTextAreaElement>(n, 'textarea').scrollTop = 0;
        }
        requestAnimationFrame(() => filterClaims());
      });
      return n;
    }

    function paintState(n: HTMLElement): void {
      const status = (n.dataset.status as ClaimStatus) || 'verified';
      const chip = q(n, '.cl-state');
      setTitle(chip, status === 'check' ? 'To check: builds with a warning' : status === 'cut' ? 'Cut: never used' : 'Verified');
      setAttr(chip, 'data-tone', status === 'check' ? 'warn' : status === 'cut' ? null : 'ok');
      setClass(n, 'is-cut', status === 'cut');
      setClass(n, 'is-check', status === 'check');
    }

    function syncClaimRow(n: HTMLElement, c: Claim | null, features: Feature[]): void {
      const hold = n.dataset.invalid === '1' && n.contains(document.activeElement);
      const idIn = q<HTMLInputElement>(n, '.cl-id input');
      if (c && !hold) {
        n.dataset.saved = '1';
        n.dataset.status = c.status;
        segs.get(n)?.set(c.status);
        setValue(idIn, c.id);
        setValue(q(n, 'textarea'), c.text);
        setTitle(q(n, 'textarea'), c.text);
        setValue(q(n, '.cl-src select'), c.source.kind);
        setValue(q(n, '.cl-src input:nth-of-type(1)'), c.source.ref);
        setValue(q(n, '.cl-src input:nth-of-type(2)'), c.source.note ?? '');
      }
      if (n.dataset.saved === '1') idIn.readOnly = true;
      else {
        idIn.readOnly = false;
        if (!n.dataset.touched) setText(q(n, '.cl-msg'), 'Not saved yet: it needs a sentence and a source');
      }
      const id = idIn.value.trim();
      const users = features.filter((f) => f.claim === id && id).map((f) => f.id);
      const used = q(n, '.cl-used');
      setHtml(used, users.length ? users.map((u) => `<span class="chip" title="Feature ${escapeHtml(u)}">${escapeHtml(u)}</span>`).join('') : '<span class="cl-unused">Unused</span>', users.join('|'));
      setTitle(used, users.length ? `Used by feature ${users.join(', ')}` : 'Not used by a feature');
      if (users.length) n.dataset.used = '1';
      else delete n.dataset.used;
      if (n.dataset.saved !== '1' && !n.dataset.open) openRow(n, 'pin');
      paintState(n);
    }

    function renderClaims(): void {
      const k = kit();
      if (!k) return;
      const rows = [
        ...k.info.claims.map((c) => ({ uid: claimUid(c.id), claim: c as Claim | null })),
        ...drafts.map((d) => ({ uid: d.uid, claim: null as Claim | null })),
      ];
      const features = k.info.features ?? [];
      patchList(claimsHost, rows, {
        key: (r) => r.uid,
        create: createClaimRow,
        update: (n, r) => syncClaimRow(n, r.claim, features),
      });
      filterClaims();
    }

    q(root, '[data-act=add-claim]').addEventListener('click', () => {
      const uid = `n:${++uidSeq}`;
      drafts.push({ uid, touched: false });
      renderClaims();
      const row = claimsHost.querySelector<HTMLElement>(`[data-key="${uid}"]`);
      row?.scrollIntoView({ block: 'nearest' });
      row?.querySelector<HTMLTextAreaElement>('textarea')?.focus();
    });

    const copyHost = q(panes.get('copy') as HTMLElement, '.in-copy');
    const copyMsg = msgOf('copy');
    const copySegs = new WeakMap<HTMLElement, Segmented<'text' | 'list'>>();
    const copyForm = q<HTMLFormElement>(panes.get('copy') as HTMLElement, '.in-copy-add');
    copyForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = q<HTMLInputElement>(copyForm, 'input');
      const key = input.value.trim();
      if (apply((i) => (!REF.test(key) ? 'A line name is letters, digits, dot, underscore and hyphen' : i.copy && key in i.copy ? `There is already a line ${key}` : { ...i, copy: { ...(i.copy ?? {}), [key]: '' } }), copyMsg, input)) input.value = '';
    });
    q(copyForm, 'input').addEventListener('input', () => setText(copyMsg, ''));

    const setCopy = (key: string, value: string | string[]): void => void apply((i) => ({ ...i, copy: { ...(i.copy ?? {}), [key]: value } }), copyMsg);
    const listOf = (text: string): string[] => text.split('\n').map((l) => l.trim()).filter(Boolean);

    function createCopyRow(key: string): HTMLElement {
      const n = el(`<div class="in-copy-row"><span class="cp-key mono"></span><div class="cp-seg"></div><div class="cp-val"><input class="input" spellcheck="false" autocomplete="off" aria-label="Line text"><textarea class="textarea mono" rows="2" spellcheck="false" aria-label="Line items, one per line" placeholder="One item per line"></textarea></div><button type="button" class="icon-btn" aria-label="Remove line">${ic('trash', 16)}</button></div>`);
      const input = q<HTMLInputElement>(n, 'input');
      const area = q<HTMLTextAreaElement>(n, 'textarea');
      const seg = segmented<'text' | 'list'>([{ value: 'text', label: 'Text' }, { value: 'list', label: 'List' }], (m) => {
        const cur = kit()?.info.copy?.[key];
        if (m === 'list' && typeof cur === 'string') setCopy(key, cur ? [cur] : []);
        else if (m === 'text' && Array.isArray(cur)) setCopy(key, cur.join(' '));
      }, 'Line kind');
      q(n, '.cp-seg').appendChild(seg.el);
      copySegs.set(n, seg);
      input.addEventListener('input', () => setCopy(key, input.value));
      area.addEventListener('input', () => setCopy(key, listOf(area.value)));
      for (const f of [input, area]) f.addEventListener('blur', () => renderCopy());
      q(n, '.icon-btn').addEventListener('click', () => void apply((i) => {
        const copy = { ...(i.copy ?? {}) };
        delete copy[key];
        return { ...i, copy };
      }, copyMsg));
      return n;
    }

    function renderCopy(): void {
      const k = kit();
      if (!k) return;
      patchList(copyHost, Object.entries(k.info.copy ?? {}), {
        key: ([key]) => key,
        create: ([key]) => createCopyRow(key),
        update: (n, [key, v]) => {
          const list = Array.isArray(v);
          setText(q(n, '.cp-key'), key);
          setTitle(q(n, '.cp-key'), key);
          copySegs.get(n)?.set(list ? 'list' : 'text');
          setHidden(q(n, 'input'), list);
          setHidden(q(n, 'textarea'), !list);
          setValue(q(n, 'input'), list ? '' : String(v));
          setValue(q(n, 'textarea'), list ? v.join('\n') : '');
          setClass(n, 'is-list', list);
        },
      });
      filterCopy();
    }

    const copySearch = q<HTMLInputElement>(panes.get('copy') as HTMLElement, 'input[name=copy-search]');
    copySearch.addEventListener('input', () => filterCopy());
    function filterCopy(): void {
      const needle = copySearch.value.trim().toLowerCase();
      const copy = kit()?.info.copy ?? {};
      for (const n of Array.from(copyHost.children) as HTMLElement[]) {
        const key = n.dataset.key ?? '';
        const v = copy[key];
        const hay = `${key} ${Array.isArray(v) ? v.join(' ') : (v ?? '')}`.toLowerCase();
        setHidden(n, !!needle && !hay.includes(needle) && !n.contains(document.activeElement));
      }
    }

    const featHost = q(panes.get('features') as HTMLElement, '.in-features');
    const featMsg = msgOf('features');
    const featSegs = new WeakMap<HTMLElement, Segmented<'take' | 'wall'>>();
    const featSwitches = new WeakMap<HTMLElement, Switch>();

    const editFeature = (id: string, fn: (f: Feature, i: Info) => Feature | string, field?: HTMLElement): boolean =>
      apply((i) => {
        const r = (() => {
          const f = (i.features ?? []).find((x) => x.id === id);
          return f ? fn(f, i) : `The kit has no feature ${id}`;
        })();
        return typeof r === 'string' ? r : { ...i, features: (i.features ?? []).map((f) => (f.id === id ? r : f)) };
      }, featMsg, field);

    function moveFeature(id: string, by: number): void {
      void apply((i) => {
        const list = [...(i.features ?? [])];
        const at = list.findIndex((f) => f.id === id);
        const to = at + by;
        if (at < 0 || to < 0 || to >= list.length) return i;
        [list[at], list[to]] = [list[to], list[at]];
        return { ...i, features: list };
      }, featMsg);
    }

    function createFeatureCard(id: string): HTMLElement {
      const n = el(`<article class="in-feat">
  <div class="ft-head"><span class="ft-id mono"></span><div class="ft-kind" title="Kind"></div><div class="ft-wide" title="Wide"><span class="ft-wide-sw"></span><span class="ft-wide-l">Wide</span></div><span class="ft-sp"></span><button type="button" class="icon-btn" data-act="up" aria-label="Move up" title="Move up">${ic('arrowUp', 16)}</button><button type="button" class="icon-btn" data-act="down" aria-label="Move down" title="Move down">${ic('arrowDown', 16)}</button><button type="button" class="icon-btn" data-act="remove" aria-label="Remove feature" title="Remove feature">${ic('trash', 16)}</button></div>
  <div class="ft-row ft-r2"><div class="field"><label>Title</label><input class="input" name="title" spellcheck="false" autocomplete="off"></div><div class="field"><label>Sub</label><input class="input" name="sub" spellcheck="false" autocomplete="off"></div></div>
  <div class="ft-row ft-r2">
    <div class="field ft-takef"><label>Take</label><div class="ft-take"><div class="ft-thumb"><img alt=""></div><select class="select" name="take"></select></div></div>
    <div class="field"><label>Claim</label><select class="select" name="claim"></select></div>
  </div>
  <div class="ft-row ft-r2"><div class="field"><label>Retitle text</label><input class="input" name="retitle-text" spellcheck="false" autocomplete="off"></div><div class="field"><label>Retitle at event</label><input class="input" name="retitle-event" spellcheck="false" autocomplete="off"></div></div>
  <div class="ft-cuts">
    <div class="ft-cuts-head"><span>Cut</span><span>Bars</span><span>Order</span><span>Ideal</span><span>Min</span><span></span></div>
    <div class="ft-cuts-body"></div>
    <form class="ft-cut-add" autocomplete="off"><input class="input mono" name="cut" list="in-cuts" placeholder="cut id" aria-label="Cut id" spellcheck="false"><button type="submit" class="btn btn-sm">${ic('plus', 14)}<span>Add cut</span></button></form>
  </div>
</article>`);
      const img = q<HTMLImageElement>(n, '.ft-thumb img');
      img.addEventListener('load', () => img.classList.add('is-loaded'));
      img.addEventListener('error', () => img.classList.remove('is-loaded'));
      const textIn = (name: string): HTMLInputElement => q<HTMLInputElement>(n, `input[name=${name}]`);
      const title = textIn('title');
      title.addEventListener('input', () => void editFeature(id, (f) => (title.value.trim() ? { ...f, title: title.value.trim() } : 'A feature needs a title'), title));
      const sub = textIn('sub');
      sub.addEventListener('input', () => void editFeature(id, (f) => put(f, 'sub', sub.value.trim())));
      const rt = textIn('retitle-text');
      const re = textIn('retitle-event');
      const retitle = (): void => void editFeature(id, (f) => {
        const t = rt.value.trim();
        const e = re.value.trim();
        const next: Record<string, unknown> = { ...f };
        if (!t && !e) delete next.retitle;
        else if (!t || !e) return 'A retitle needs both its text and the event where it is typed again';
        else next.retitle = { text: t, at_event: e };
        return next as unknown as Feature;
      });
      rt.addEventListener('input', retitle);
      re.addEventListener('input', retitle);
      for (const f of [title, sub, rt, re]) f.addEventListener('blur', () => {
        f.classList.remove('is-invalid');
        setText(featMsg, '');
        renderFeatures();
      });
      const claimSel = q<HTMLSelectElement>(n, 'select[name=claim]');
      claimSel.addEventListener('change', () => void editFeature(id, (f) => put(f, 'claim', claimSel.value)));
      const takeSel = q<HTMLSelectElement>(n, 'select[name=take]');
      takeSel.addEventListener('change', () => void editFeature(id, (f) => (takeSel.value ? { ...f, take: takeSel.value } : 'A feature needs a take')));
      const kindSeg = segmented<'take' | 'wall'>([{ value: 'take', label: 'Take' }, { value: 'wall', label: 'Wall' }], (v) => void editFeature(id, (f) => ({ ...f, kind: v })), 'Feature kind');
      q(n, '.ft-kind').appendChild(kindSeg.el);
      featSegs.set(n, kindSeg);
      const wide = switchControl((on) => void editFeature(id, (f) => {
        const next: Record<string, unknown> = { ...f };
        if (on) next.wide = true;
        else delete next.wide;
        return next as unknown as Feature;
      }), 'Wide');
      q(n, '.ft-wide-sw').appendChild(wide.el);
      featSwitches.set(n, wide);
      q(n, '[data-act=up]').addEventListener('click', () => moveFeature(id, -1));
      q(n, '[data-act=down]').addEventListener('click', () => moveFeature(id, 1));
      q(n, '[data-act=remove]').addEventListener('click', () => void apply((i) => ({ ...i, features: (i.features ?? []).filter((f) => f.id !== id) }), featMsg));
      const cutForm = q<HTMLFormElement>(n, '.ft-cut-add');
      cutForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = q<HTMLInputElement>(cutForm, 'input');
        const cut = input.value.trim();
        if (editFeature(id, (f) => (!REF.test(cut) ? 'A cut id is letters, digits, dot, underscore and hyphen' : cut in f.cuts ? `The feature already has the cut ${cut}` : { ...f, cuts: { ...f.cuts, [cut]: { bars: 1 } } }), input)) input.value = '';
      });
      return n;
    }

    function createCutRow(featId: string, cut: string): HTMLElement {
      const n = el(`<div class="ft-cut"><span class="mono fc-id"></span>${FEATURE_NUMBERS.map((f) => `<input class="input" inputmode="numeric" data-k="${f.key}" aria-label="${f.label}" autocomplete="off">`).join('')}<button type="button" class="icon-btn" aria-label="Remove cut">${ic('minus', 16)}</button></div>`);
      for (const spec of FEATURE_NUMBERS) {
        const input = q<HTMLInputElement>(n, `input[data-k=${spec.key}]`);
        input.addEventListener('input', () => void editFeature(featId, (f) => {
          const raw = input.value.trim();
          const cur: FeatureCut = { ...(f.cuts[cut] ?? {}) };
          if (raw === '') delete cur[spec.key];
          else {
            const v = Number(raw);
            if (!Number.isInteger(v) || v < spec.min) return `${spec.label} is a whole number, ${spec.min} or more`;
            cur[spec.key] = v;
          }
          return { ...f, cuts: { ...f.cuts, [cut]: cur } };
        }, input));
        input.addEventListener('blur', () => {
          input.classList.remove('is-invalid');
          setText(featMsg, '');
          renderFeatures();
        });
      }
      q(n, '.icon-btn').addEventListener('click', () => void editFeature(featId, (f) => {
        const cuts = { ...f.cuts };
        delete cuts[cut];
        return { ...f, cuts };
      }));
      return n;
    }

    function syncFeatureCard(n: HTMLElement, f: Feature, index: number, count: number, k: Kit, missing: Set<string>): void {
      setText(q(n, '.ft-id'), f.id);
      setValue(q(n, 'input[name=title]'), f.title);
      setValue(q(n, 'input[name=sub]'), f.sub ?? '');
      setValue(q(n, 'input[name=retitle-text]'), f.retitle?.text ?? '');
      setValue(q(n, 'input[name=retitle-event]'), f.retitle?.at_event ?? '');
      fillSelect(q(n, 'select[name=claim]'), [{ value: '', label: 'No claim' }, ...k.info.claims.map((c) => ({ value: c.id, label: `${c.id}${c.status === 'verified' ? '' : ` (${c.status})`}` }))], f.claim ?? '');
      const takes = k.assets.filter((a) => a.kind === 'take' || a.kind === 'still-set').map((a) => ({ value: a.id, label: `${a.id} (${a.kind})` }));
      if (f.take && !takes.some((t) => t.value === f.take)) takes.push({ value: f.take, label: `${f.take} (not a take in the kit)` });
      syncOptions(q(n, 'select[name=take]'), takes, f.take);
      featSegs.get(n)?.set(f.kind ?? 'take');
      featSwitches.get(n)?.set(!!f.wide);
      setDisabled(q<HTMLButtonElement>(n, '[data-act=up]'), index === 0);
      setDisabled(q<HTMLButtonElement>(n, '[data-act=down]'), index === count - 1);
      const asset = k.assets.find((a) => a.id === f.take);
      const img = q<HTMLImageElement>(n, '.ft-thumb img');
      const want = asset && THUMB_KINDS.has(asset.kind) && !missing.has(asset.id) ? signedUrl(`/api/kits/${encodeURIComponent(k.id)}/thumb/${encodeURIComponent(asset.id)}?v=${(asset.sha256 ?? '').slice(0, 12)}`) : '';
      if (settled && (img.dataset.want ?? '') !== want) {
        img.dataset.want = want;
        img.classList.remove('is-loaded');
        if (want) img.src = want;
        else img.removeAttribute('src');
      }
      patchList(q(n, '.ft-cuts-body'), Object.entries(f.cuts), {
        key: ([cut]) => cut,
        create: ([cut]) => createCutRow(f.id, cut),
        update: (row, [cut, v]) => {
          setText(q(row, '.fc-id'), cut);
          for (const spec of FEATURE_NUMBERS) setValue(q(row, `input[data-k=${spec.key}]`), v[spec.key] === undefined ? '' : String(v[spec.key]));
        },
      });
    }

    function renderFeatures(): void {
      const k = kit();
      if (!k) return;
      const list = k.info.features ?? [];
      const missing = missingAssets(k, st().kitCheck);
      patchList(featHost, list, {
        key: (f) => f.id,
        create: (f) => createFeatureCard(f.id),
        update: (n, f) => syncFeatureCard(n, f, list.indexOf(f), list.length, k, missing),
      });
      const ids = new Set<string>();
      for (const t of k.targets) ids.add(t.cut);
      for (const m of k.music) for (const cut of Object.keys(m.beds ?? {})) ids.add(cut);
      for (const f of list) for (const cut of Object.keys(f.cuts)) ids.add(cut);
      patchList(cutsDl, [...ids], { key: (v) => v, create: () => document.createElement('option'), update: (o, v) => setAttr(o, 'value', v) });
      const addBtn = q<HTMLButtonElement>(root, '[data-act=add-feature]');
      const hasTake = k.assets.some((a) => a.kind === 'take' || a.kind === 'still-set');
      setDisabled(addBtn, !hasTake);
      setTitle(addBtn, hasTake ? '' : 'Add a take or a still-set to the kit first');
    }

    q(root, '[data-act=add-feature]').addEventListener('click', () => {
      const first = kit()?.assets.find((a) => a.kind === 'take' || a.kind === 'still-set');
      if (!first) return;
      let created = '';
      void apply((i) => {
        const taken = new Set((i.features ?? []).map((f) => f.id));
        let n = (i.features ?? []).length + 1;
        while (taken.has(`feature-${n}`)) n += 1;
        created = `feature-${n}`;
        return { ...i, features: [...(i.features ?? []), { id: created, title: 'New feature', take: first.id, kind: 'take' as const, cuts: {} }] };
      }, featMsg);
      requestAnimationFrame(() => {
        const card = featHost.querySelector<HTMLElement>(`[data-key="${created}"]`);
        card?.scrollIntoView({ block: 'nearest' });
        card?.querySelector<HTMLInputElement>('input[name=title]')?.select();
      });
    });

    const platPane = panes.get('platforms') as HTMLElement;
    const platMsg = msgOf('platforms');
    const chipsHost = q(platPane, '.in-chips');
    const presetsHost = q(platPane, '.in-presets');
    const platForm = q<HTMLFormElement>(platPane, '.in-plat-add');
    const addPlatform = (name: string): boolean => apply((i) => {
      if (!name) return 'Name the platform';
      if ((i.platforms ?? []).includes(name)) return `${name} is already listed`;
      return { ...i, platforms: [...(i.platforms ?? []), name] };
    }, platMsg);
    platForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = q<HTMLInputElement>(platForm, 'input');
      if (addPlatform(input.value.trim())) input.value = '';
    });
    q(platForm, 'input').addEventListener('input', () => setText(platMsg, ''));
    const ctaText = q<HTMLInputElement>(platPane, 'input[name=cta-text]');
    const ctaUrl = q<HTMLInputElement>(platPane, 'input[name=cta-url]');
    const setCta = (): void => void apply((i) => {
      const text = ctaText.value.trim();
      const url = ctaUrl.value.trim();
      const next: Info = { ...i };
      if (!text && !url) delete next.cta;
      else if (!text) return 'A call to action needs its text';
      else next.cta = url ? { text, url } : { text };
      return next;
    }, platMsg, ctaText);
    ctaText.addEventListener('input', setCta);
    ctaUrl.addEventListener('input', setCta);
    for (const f of [ctaText, ctaUrl]) f.addEventListener('blur', () => {
      ctaText.classList.remove('is-invalid');
      setText(platMsg, '');
      const k = kit();
      if (k) {
        setValue(ctaText, k.info.cta?.text ?? '');
        setValue(ctaUrl, k.info.cta?.url ?? '');
      }
    });
    const endCard = q(platPane, '.in-film-end');
    syncs.push((i, k) => {
      setValue(ctaText, i.cta?.text ?? '');
      setValue(ctaUrl, i.cta?.url ?? '');
      const list = i.platforms ?? [];
      paintFilm(endCard, k);
      const cta = q(endCard, '.in-end-cta');
      setText(cta, i.cta?.text ?? 'No call to action');
      setClass(cta, 'is-empty', !i.cta?.text);
      setText(q(endCard, '.in-film-url'), bare(i.cta?.url ?? i.product.url ?? ''));
      setText(q(endCard, '.in-end-plat'), list.join('  ·  '));
      patchList(chipsHost, list, {
        key: (p) => p,
        create: (p) => {
          const c = el(`<span class="chip in-chip"><span class="ic-t"></span><button type="button" aria-label="Remove">${ic('close', 12)}</button></span>`);
          q(c, 'button').addEventListener('click', () => void apply((cur) => ({ ...cur, platforms: (cur.platforms ?? []).filter((x) => x !== p) }), platMsg));
          return c;
        },
        update: (c, p) => setText(q(c, '.ic-t'), p),
      });
      patchList(presetsHost, PRESET_PLATFORMS, {
        key: (p) => p,
        create: (p) => {
          const b = el<HTMLButtonElement>('<button type="button" class="chip in-preset"></button>');
          b.textContent = p;
          b.addEventListener('click', () => addPlatform(p));
          return b;
        },
        update: (b, p) => setHidden(b, list.includes(p)),
      });
    });

    function renderNav(k: Kit): void {
      const counts: Record<Sec, string> = {
        product: '',
        claims: String(k.info.claims.length),
        copy: String(Object.keys(k.info.copy ?? {}).length),
        features: String((k.info.features ?? []).length),
        platforms: String((k.info.platforms ?? []).length),
      };
      for (const [id, b] of navButtons) {
        const n = q(b, '.in-nav-n');
        setText(n, counts[id]);
        setHidden(n, !counts[id] || counts[id] === '0');
        setAttr(n, 'data-tone', id === 'claims' && k.info.claims.some((c) => c.status === 'check') ? 'warn' : null);
      }
    }

    function render(): void {
      const k = kit();
      setHidden(grid, !k);
      setHidden(emptyHost, !!k);
      if (!k) return;
      for (const s of syncs) s(k.info, k);
      renderClaims();
      renderCopy();
      renderFeatures();
      renderNav(k);
    }

    show(active);
    const offs = [
      ctx.store.events.on('kit', () => {
        settled = false;
        render();
        queueMicrotask(() => {
          settled = true;
          renderFeatures();
          const k = kit();
          if (k) paintLogo(k);
        });
      }),
      ctx.store.events.on('kitCheck', () => {
        const k = kit();
        if (!k) return;
        renderFeatures();
        paintLogo(k);
      }),
      ctx.store.events.on('error', (e) => {
        if (e.scope === 'kit info') setText(serverErr, e.message);
      }),
    ];
    render();
    return { shown: render, dispose: () => offs.forEach((off) => off()) };
  },
};

export default descriptor;
