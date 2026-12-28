import '../styles/p-kits.css';
import { RpcFailure } from '../engine/client';
import { LICENCE_PRESETS } from '../engine/catalog';
import type { State } from '../engine/store';
import { ASPECTS, type Asset, type AssetKind, type ChartData, type Claim, type Evidence, type Kit, type KitCheck, type MotionProfile, type SafePreset, type Target, type Track } from '../engine/types';
import { el, escapeHtml, patchList, q, qa, setAttr, setClass, setDisabled, setHidden, setHtml, setText, setTitle, setValue, swapMedia, syncOptions } from '../ui/dom';
import { attachDropzone, filePicker, type DroppedFile } from '../ui/dropzone';
import { onAndroid } from '../ui/android';
import { pickFiles } from '../ui/file-dialog';
import { copyPath } from '../ui/tauri';
import type { PanelDescriptor } from '../ui/panel';
import { meter, type Meter } from '../ui/widgets';
import { signedUrl } from '../engine/signed-url';

const THUMB_KINDS = new Set<AssetKind>(['image', 'video', 'logo', 'take', 'still-set']);
const KIND_ORDER: AssetKind[] = ['image', 'video', 'take', 'still-set', 'logo', 'audio', 'font', 'session-log', 'transcript'];
const KIND_ICON: Record<AssetKind, string> = { image: 'image', video: 'video', audio: 'audio', logo: 'logo', font: 'font', take: 'take', 'still-set': 'stillSet', 'session-log': 'sessionLog', transcript: 'sessionLog' };
const ROLE = /^[a-z][a-z0-9-]{0,31}$/;
const MUSIC_ROLE = 'music';
const REF = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const KIT_ID = /^[a-z][a-z0-9-]{0,31}$/;
const PROFILE_HINT: Record<string, string> = {
  '': 'Not set: the style feeling or character decides, crisp when neither is set',
  calm: 'Slower arrivals on a soft tail, no overshoot, short travel',
  crisp: 'The film\'s own timing; how films moved before profiles',
  lively: 'Quicker arrivals, tight stagger, a visible overshoot',
};
const ZONE_HINT: Record<string, string> = {
  '': 'Not set: only the x and y margins of the style apply',
  feed: 'Even margins for a post in a feed',
  stories: 'Top and bottom kept clear of the name bar and reply box',
  youtube: 'Bottom kept clear of the player controls',
  'app-store': 'Margins for an App Store preview',
};
const EVIDENCE = new Set<string>(['measured', 'target', 'sample']);

function pointsText(d?: ChartData): string {
  return (d?.points ?? []).map((p) => [p.label, String(p.value), p.shown ?? ''].filter((x, i) => i < 2 || x).join(' | ')).join('\n');
}

function parsePoints(text: string): ChartData['points'] | string {
  const out: ChartData['points'] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split('|').map((s) => s.trim());
    const value = Number(parts[1]);
    if (!parts[0] || parts[1] === undefined || parts[1] === '' || !Number.isFinite(value)) return `"${line.slice(0, 40)}" needs a label and a number: label | value`;
    out.push(parts[2] ? { label: parts[0], value, shown: parts[2] } : { label: parts[0], value });
  }
  if (out.length > 12) return 'A chart holds at most 12 points';
  return out;
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const keys = (o: Record<string, unknown>): string[] => Object.keys(o).filter((k) => o[k] !== undefined);
  const kx = keys(x);
  return kx.length === keys(y).length && kx.every((k) => sameValue(x[k], y[k]));
}

type Status = 'ok' | 'missing' | 'pending';

const kitPath = (kit: string, tail: string): string => `/api/kits/${encodeURIComponent(kit)}/${tail}`;
const thumbUrl = (kit: string, a: Asset): string => signedUrl(`${kitPath(kit, `thumb/${encodeURIComponent(a.id)}`)}?v=${(a.sha256 ?? '').slice(0, 12)}`);
const fileUrl = (kit: string, a: Asset): string => signedUrl(`${kitPath(kit, `asset/${encodeURIComponent(a.id)}/file`)}?v=${(a.sha256 ?? '').slice(0, 12)}`);
const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+/, '').replace(/-+$/, '').slice(0, 32);

function bytesText(n?: number): string {
  if (n === undefined) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${Math.round(n / 1024)} KB`;
  if (n < 1073741824) return `${(n / 1048576).toFixed(1)} MB`;
  return `${(n / 1073741824).toFixed(2)} GB`;
}

function metaText(a: Asset): string {
  const parts: string[] = [];
  if (a.width && a.height) parts.push(`${a.width}x${a.height}`);
  if (a.duration !== undefined) parts.push(`${a.duration.toFixed(1)} s`);
  return parts.join(' · ');
}

function statuses(kit: Kit | null, check: KitCheck | null): Map<string, Status> {
  const out = new Map<string, Status>();
  if (!kit) return out;
  for (const a of kit.assets) out.set(a.id, a.missing ? 'missing' : a.sha256 ? 'ok' : 'pending');
  for (const note of check?.notes ?? []) {
    const m = /^asset (.+?): (.*)$/.exec(note);
    if (!m) continue;
    if (m[2].includes('is not in the kit')) out.set(m[1], 'missing');
    else if (m[2].includes('not ingested') && out.get(m[1]) !== 'missing') out.set(m[1], 'pending');
  }
  return out;
}

function usedBy(kit: Kit, id: string): string[] {
  const uses: string[] = [];
  if (kit.info.product.logo === id) uses.push('info.product.logo');
  for (const f of kit.info.features ?? []) if (f.take === id) uses.push(`feature ${f.id}`);
  for (const t of kit.music) {
    if (t.asset === id) uses.push(`music ${t.id}`);
    for (const [cut, bed] of Object.entries(t.beds ?? {})) if (bed.asset === id) uses.push(`music ${t.id} bed ${cut}`);
  }
  return uses;
}

interface Incoming {
  uid: string;
  name: string;
  state: 'queued' | 'uploading' | 'hashing' | 'duplicate' | 'error';
  sent: number;
  message: string;
  kit: string;
  file: File | null;
  licence: string;
  role: string;
  credit: string;
}

interface BedRow {
  key: string;
  track: Track;
  cut: string;
  seconds: number | null;
  bars: string;
  markers: Record<string, number>;
  first: boolean;
}

const descriptor: PanelDescriptor = {
  id: 'kits',
  title: 'Kits',
  icon: 'kits',
  order: 10,
  placement: 'page',
  badge: (store) => {
    const n = store.state.kitCheck?.errors.length ?? 0;
    return n ? { text: String(n), tone: 'error' } : null;
  },
  mount(host, ctx) {
    const slot = host.querySelector<HTMLElement>('[data-slot=body]') ?? host;
    const ic = ctx.icons;
    const st = (): State => ctx.store.state;
    const root = el(`<div class="kits-root">
  <aside class="kt-side">
    <div class="kt-head"><span class="kt-title">Kits</span><button type="button" class="btn btn-sm" data-act="new">${ic('plus', 14)}<span>New kit</span></button></div>
    <form class="kt-new is-closed" autocomplete="off">
      <div class="kt-new-row"><input class="input" name="name" placeholder="Name" aria-label="Kit name" spellcheck="false"><input class="input mono" name="id" placeholder="id" aria-label="Kit id" spellcheck="false"></div>
      <div class="kt-new-row"><input class="input" name="product" placeholder="Product (same as name)" aria-label="Product" spellcheck="false"><button type="submit" class="btn btn-primary btn-sm">Create</button></div>
      <div class="kt-new-err field-error"></div>
    </form>
    <ul class="kt-list"></ul>
    <section class="kt-check">
      <div class="kt-check-head"><span class="kt-check-title">Check</span><span class="kt-check-sum"></span></div>
      <ul class="kt-check-list"></ul>
      <div class="kt-check-empty"></div>
    </section>
  </aside>
  <div class="kt-wrap">
    <div class="kt-main">
      <div class="kt-empty"></div>
      <div class="kt-body" data-tab="assets">
        <div class="kt-dz" data-dz>
          <div class="kt-dz-top">
            <div class="kt-dz-copy"><span class="kt-dz-icon">${ic('upload', 18)}</span><span class="kt-dz-title">Drop images, video, audio or fonts here</span><span class="kt-dz-hint">Every file needs a licence</span></div>
            <div class="kt-dz-btns"><button type="button" class="btn btn-sm" data-act="choose">${ic('plus', 14)}<span>Choose files</span></button><button type="button" class="btn btn-sm" data-act="disk" hidden>${ic('folderOpen', 14)}<span>Add from disk</span></button></div>
          </div>
          <div class="kt-dz-fields">
            <div class="field"><label>Licence (required)</label><input class="input" name="licence" list="kt-licences" placeholder="Owner's image" spellcheck="false" autocomplete="off"></div>
            <div class="field"><label>Role</label><input class="input" name="role" list="kt-roles" placeholder="backdrop" spellcheck="false" autocomplete="off"></div>
            <div class="field"><label>Credit</label><input class="input" name="credit" placeholder="Photographer or source" spellcheck="false" autocomplete="off"></div>
          </div>
          <ul class="kt-incoming" hidden></ul>
        </div>
        <div class="kt-tabs" role="tablist" aria-label="Kit sections">
          <button type="button" class="kt-tab" role="tab" data-tab="assets"><span>Assets</span><span class="kt-tab-n"></span></button>
          <button type="button" class="kt-tab" role="tab" data-tab="music"><span>Music</span><span class="kt-tab-n"></span></button>
          <button type="button" class="kt-tab" role="tab" data-tab="targets"><span>Targets and motion</span><span class="kt-tab-n"></span></button>
          <button type="button" class="kt-tab" role="tab" data-tab="evidence"><span>Evidence and charts</span><span class="kt-tab-n"></span></button>
          <span class="kt-tab-note"></span>
        </div>
        <section class="kt-pane kt-lib" data-pane="assets" role="tabpanel">
          <div class="kt-lib-bar">
            <button type="button" class="chip kt-problems" data-act="problems">Problems <span class="kt-problems-n">0</span></button>
            <div class="kt-kinds"></div>
            <input class="input kt-search" type="search" placeholder="Search assets" aria-label="Search assets" spellcheck="false">
            <span class="kt-lib-count mono"></span>
          </div>
          <div class="kt-lib-box">
            <div class="kt-lib-scroll">
              <table class="table kt-table">
                <colgroup><col class="c-thumb"><col class="c-id"><col class="c-kind"><col class="c-role"><col class="c-meta"><col class="c-sha"><col class="c-lic"><col class="c-credit"><col class="c-status"><col class="c-more"></colgroup>
                <thead><tr><th class="c-thumb"></th><th class="c-id">Asset</th><th class="c-kind">Kind</th><th class="c-role">Role</th><th class="c-meta">Size</th><th class="c-sha">sha256</th><th class="c-lic">Licence</th><th class="c-credit">Credit</th><th class="c-status">Status</th><th class="c-more"></th></tr></thead>
                <tbody></tbody>
              </table>
            </div>
            <div class="kt-lib-empty"></div>
          </div>
        </section>
        <section class="kt-pane kt-sec" data-pane="music" role="tabpanel">
          <div class="kt-box kt-music-box"><div class="kt-box-scroll"><table class="table kt-mini kt-music">
            <colgroup><col class="m-track"><col class="m-bpm"><col class="m-cut"><col class="m-sec"><col class="m-bars"><col><col class="m-act"></colgroup>
            <thead><tr><th>Track</th><th>BPM</th><th>Cut</th><th>Seconds</th><th>Bars</th><th>Markers</th><th></th></tr></thead><tbody></tbody></table></div><div class="kt-box-empty">No tracks in this kit. Give an audio asset the role music to use it as the bed</div></div>
        </section>
        <section class="kt-pane kt-films" data-pane="targets" role="tabpanel">
          <div class="kt-films-main">
            <div class="kt-box kt-target-box"><div class="kt-box-scroll"><table class="table kt-mini kt-targets">
              <colgroup><col class="t-id"><col class="t-cut"><col class="t-aspect"><col class="t-track"><col><col class="t-act"></colgroup>
              <thead><tr><th>Id</th><th>Cut</th><th>Aspect</th><th>Track</th><th>Size</th><th></th></tr></thead><tbody></tbody></table></div><div class="kt-box-empty">No targets yet</div></div>
            <form class="kt-tg-add" autocomplete="off">
              <input class="input mono" name="id" placeholder="id" aria-label="Target id" spellcheck="false">
              <input class="input mono" name="cut" placeholder="cut" aria-label="Cut" spellcheck="false">
              <select class="select" name="aspect" aria-label="Aspect"></select>
              <select class="select" name="track" aria-label="Track"></select>
              <button type="submit" class="btn btn-sm">${ic('plus', 14)}<span>Add target</span></button>
            </form>
            <div class="kt-tg-err field-error"></div>
          </div>
          <div class="kt-look">
            <div class="kt-look-head"><span class="kt-sec-title">Motion and safe zone</span><span class="kt-sec-note">How every film of this kit moves, and where its text stays clear of platform buttons</span></div>
            <div class="field"><label for="kt-profile">Motion profile</label><select class="select" id="kt-profile" name="profile"><option value="">Not set</option><option value="calm">Calm</option><option value="crisp">Crisp</option><option value="lively">Lively</option></select><div class="kt-hint kl-profile"></div></div>
            <div class="field"><label for="kt-zone">Safe zone</label><select class="select" id="kt-zone" name="zone"><option value="">Not set</option><option value="feed">Feed</option><option value="stories">Stories</option><option value="youtube">YouTube</option><option value="app-store">App Store</option></select><div class="kt-hint kl-zone"></div></div>
          </div>
        </section>
        <section class="kt-pane kt-ev" data-pane="evidence" role="tabpanel">
          <div class="kt-ev-box">
            <ul class="kt-ev-list"></ul>
            <div class="kt-ev-edit">
              <div class="kev-top"><span class="kev-id mono"></span><span class="kev-text"></span></div>
              <div class="kev-row">
                <div class="field"><label for="kev-evidence">Evidence</label><select class="select" id="kev-evidence" name="evidence"><option value="">Not set</option><option value="measured">Measured</option><option value="target">Target</option><option value="sample">Sample</option></select></div>
                <div class="field"><label for="kev-title">Chart title</label><input class="input" id="kev-title" name="title" spellcheck="false" autocomplete="off" placeholder="No chart"></div>
                <div class="field"><label for="kev-unit">Unit</label><input class="input" id="kev-unit" name="unit" spellcheck="false" autocomplete="off" placeholder="%"></div>
              </div>
              <div class="field kev-points"><label for="kev-points">Points, one per line: label | value | as shown (optional)</label><textarea class="textarea mono" id="kev-points" name="points" rows="4" spellcheck="false" placeholder="Before | 120&#10;After | 40 | 40 ms"></textarea></div>
              <div class="kev-msg field-error"></div>
            </div>
            <div class="kt-box-empty">No claims in this kit</div>
          </div>
        </section>
      </div>
    </div>
  </div>
  <aside class="kt-drawer" aria-label="Asset detail">
    <div class="kt-drawer-in">
      <div class="kd-head"><span class="kd-title mono"></span><button type="button" class="icon-btn" data-act="close" aria-label="Close detail">${ic('close', 16)}</button></div>
      <div class="kd-media"><img class="kd-img" alt="" hidden><video class="kd-video" controls preload="metadata" hidden></video><audio class="kd-audio" controls preload="metadata" hidden></audio><span class="kd-icon"></span></div>
      <dl class="kd-meta"></dl>
      <div class="field"><label>Source URL</label><input class="input kd-source" spellcheck="false" autocomplete="off" placeholder="Where it came from"></div>
      <div class="field"><label>Used by</label><div class="kd-used"></div></div>
      <div class="field kd-cap"><label>Captions</label><div class="kd-cap-row"><input class="input kd-offset" inputmode="decimal" spellcheck="false" autocomplete="off" placeholder="Offset in seconds" aria-label="Caption offset in seconds"><input class="input mono kd-cuts" spellcheck="false" autocomplete="off" placeholder="Every cut" aria-label="Cuts that burn the captions in"></div><div class="kd-cap-note"></div></div>
      <div class="field"><label>Hints (JSON)</label><textarea class="textarea mono kd-hints" rows="6" spellcheck="false" placeholder="{}"></textarea><div class="field-error kd-hints-err"></div></div>
    </div>
  </aside>
  <datalist id="kt-licences"></datalist><datalist id="kt-roles"></datalist>
</div>`);
    slot.appendChild(root);

    const newForm = q<HTMLFormElement>(root, '.kt-new');
    const newErr = q(root, '.kt-new-err');
    const kitList = q(root, '.kt-list');
    const checkSum = q(root, '.kt-check-sum');
    const checkList = q(root, '.kt-check-list');
    const checkEmpty = q(root, '.kt-check-empty');
    const emptyHost = q(root, '.kt-empty');
    const body = q(root, '.kt-body');
    const dz = q(root, '.kt-dz');
    const dzHint = q(root, '.kt-dz-hint');
    const licIn = q<HTMLInputElement>(dz, 'input[name=licence]');
    const roleIn = q<HTMLInputElement>(dz, 'input[name=role]');
    const creditIn = q<HTMLInputElement>(dz, 'input[name=credit]');
    const diskBtn = q<HTMLButtonElement>(dz, '[data-act=disk]');
    const kindBar = q(root, '.kt-kinds');
    const problemsBtn = q<HTMLButtonElement>(root, '.kt-problems');
    const problemsN = q(root, '.kt-problems-n');
    const search = q<HTMLInputElement>(root, '.kt-search');
    const libCount = q(root, '.kt-lib-count');
    const libEmpty = q(root, '.kt-lib-empty');
    const tbody = q(root, '.kt-table tbody');
    const libScroll = q(root, '.kt-lib-scroll');
    const musicBody = q(root, '.kt-music tbody');
    const musicBox = q(root, '.kt-music-box');
    const targetBody = q(root, '.kt-targets tbody');
    const targetBox = q(root, '.kt-target-box');
    const tgForm = q<HTMLFormElement>(root, '.kt-tg-add');
    const tgErr = q(root, '.kt-tg-err');
    const tgAspect = q<HTMLSelectElement>(tgForm, 'select[name=aspect]');
    const tgTrack = q<HTMLSelectElement>(tgForm, 'select[name=track]');
    const incomingList = q(root, '.kt-incoming');
    const licDl = q(root, '#kt-licences');
    const roleDl = q(root, '#kt-roles');
    const drawer = q(root, '.kt-drawer');
    const kdTitle = q(drawer, '.kd-title');
    const kdImg = q<HTMLImageElement>(drawer, '.kd-img');
    let kdImgGen = 0;
    const kdVideo = q<HTMLVideoElement>(drawer, '.kd-video');
    const kdAudio = q<HTMLAudioElement>(drawer, '.kd-audio');
    const kdIcon = q(drawer, '.kd-icon');
    const kdMeta = q(drawer, '.kd-meta');
    const kdSource = q<HTMLInputElement>(drawer, '.kd-source');
    const kdUsed = q(drawer, '.kd-used');
    const kdHints = q<HTMLTextAreaElement>(drawer, '.kd-hints');
    const kdHintsErr = q(drawer, '.kd-hints-err');
    const kdOffset = q<HTMLInputElement>(drawer, '.kd-offset');
    const kdCuts = q<HTMLInputElement>(drawer, '.kd-cuts');
    const kdCapNote = q(drawer, '.kd-cap-note');
    const profileSel = q<HTMLSelectElement>(root, '#kt-profile');
    const zoneSel = q<HTMLSelectElement>(root, '#kt-zone');
    const profileHint = q(root, '.kl-profile');
    const zoneHint = q(root, '.kl-zone');
    const evBox = q(root, '.kt-ev-box');
    const evList = q(evBox, '.kt-ev-list');
    const evId = q(evBox, '.kev-id');
    const evText = q(evBox, '.kev-text');
    const evSel = q<HTMLSelectElement>(evBox, '#kev-evidence');
    const evTitle = q<HTMLInputElement>(evBox, '#kev-title');
    const evUnit = q<HTMLInputElement>(evBox, '#kev-unit');
    const evPoints = q<HTMLTextAreaElement>(evBox, '#kev-points');
    const evMsg = q(evBox, '.kev-msg');
    const evEmpty = q(evBox, '.kt-box-empty');
    const tabNote = q(root, '.kt-tab-note');
    const TAB_NOTE: Record<string, string> = {
      assets: '',
      music: 'Tracks and the beds cut from them',
      targets: 'The films this kit asks for',
      evidence: 'What kind of statement each claim is, and the numbers the chart scene draws',
    };
    let tab = 'assets';
    const tabBtns = qa<HTMLButtonElement>(root, '.kt-tab');
    tabBtns.forEach((b, i) => {
      b.addEventListener('click', () => {
        tab = b.dataset.tab ?? 'assets';
        renderTabs(st().kit);
      });
      b.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = tabBtns[(i + (e.key === 'ArrowRight' ? 1 : tabBtns.length - 1)) % tabBtns.length];
        tab = next.dataset.tab ?? 'assets';
        renderTabs(st().kit);
        next.focus();
      });
    });

    function renderTabs(kit: Kit | null): void {
      setAttr(body, 'data-tab', tab);
      setText(tabNote, TAB_NOTE[tab] ?? '');
      const counts: Record<string, string> = {
        assets: kit ? String(kit.assets.length) : '',
        music: kit ? String(kit.music.length) : '',
        targets: kit ? String(kit.targets.length) : '',
        evidence: kit ? String(kit.info.claims.length) : '',
      };
      for (const b of qa<HTMLButtonElement>(root, '.kt-tab')) {
        const k = b.dataset.tab ?? '';
        setClass(b, 'is-active', k === tab);
        setAttr(b, 'aria-selected', k === tab ? 'true' : 'false');
        setAttr(b, 'tabindex', k === tab ? '0' : '-1');
        setText(q(b, '.kt-tab-n'), counts[k] ?? '');
      }
      for (const p of qa(root, '.kt-pane')) setAttr(p, 'aria-hidden', p.dataset.pane === tab ? 'false' : 'true');
    }

    syncOptions(tgAspect, ASPECTS.map((a) => ({ value: a, label: a })), '16:9');
    patchList(licDl, LICENCE_PRESETS, { key: (v) => v, create: () => document.createElement('option'), update: (n, v) => ((n as HTMLOptionElement).value = v) });

    licIn.value = ctx.prefs.value.licence;
    roleIn.value = ctx.prefs.value.role;
    licIn.addEventListener('input', () => {
      licIn.classList.remove('is-invalid');
      setHint('');
    });
    licIn.addEventListener('change', () => ctx.prefs.set({ licence: licIn.value.trim() }));
    roleIn.addEventListener('change', () => ctx.prefs.set({ role: roleIn.value.trim() }));
    ctx.prefs.events.on('change', (p) => {
      setValue(licIn, p.licence);
      setValue(roleIn, p.role);
    });
    roleIn.addEventListener('input', () => {
      roleIn.classList.remove('is-invalid');
      setHint('');
    });

    function setHint(text: string): void {
      setText(dzHint, text || 'Every file needs a licence');
      setClass(dzHint, 'is-error', !!text);
    }

    let kindFilter = 'all';
    let problemsOnly = false;
    let selected: string | null = null;
    let seq = 0;
    const rowErrors = new Map<string, { text: string; timer: number }>();
    const incoming: Incoming[] = [];
    const meters = new WeakMap<HTMLElement, Meter>();
    const cutJobs = new Map<string, string>();
    let drawerKey = '';
    let hintsDirty = false;
    let status = new Map<string, Status>();
    let settled = true;
    let evPick: string | null = null;
    let evInvalid = false;
    let capErr = '';
    let capPending = 0;

    function rowError(id: string, text: string): void {
      const prev = rowErrors.get(id);
      if (prev) window.clearTimeout(prev.timer);
      if (!text) rowErrors.delete(id);
      else {
        libScroll.scrollLeft = 0;
        rowErrors.set(id, { text, timer: window.setTimeout(() => { rowErrors.delete(id); render(); }, 9000) });
      }
      render();
    }

    const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

    async function editAsset(id: string, patch: Record<string, unknown>): Promise<void> {
      const kit = st().kitId;
      if (!kit) return;
      try {
        await ctx.client.patch(kitPath(kit, `assets/${encodeURIComponent(id)}`), patch);
        rowError(id, '');
        await ctx.store.refreshKit();
      } catch (e) {
        rowError(id, errText(e));
        await ctx.store.refreshKit();
      }
    }

    async function removeAsset(id: string, files: boolean): Promise<void> {
      const held = st().kit ? usedBy(st().kit as Kit, id) : [];
      if (held.length) {
        rowError(id, `In use by ${held.join(', ')}. Change that first.`);
        return;
      }
      try {
        await ctx.store.removeAsset(id, files);
        if (selected === id) selected = null;
        rowError(id, '');
      } catch (e) {
        if (e instanceof RpcFailure && e.status === 409) {
          const used = (e.body as { used_by?: string[] } | null)?.used_by ?? [];
          rowError(id, used.length ? `In use by ${used.join(', ')}. Change that first.` : e.message);
        } else rowError(id, errText(e));
      }
    }

    function copyText(text: string, done: string): void {
      void navigator.clipboard?.writeText(text).then(() => ctx.toast(done), () => ctx.toast('Could not copy', 'error'));
    }

    function createRow(a: Asset): HTMLElement {
      const id = a.id;
      const tr = el(`<tr class="kt-row">
  <td class="c-thumb"><div class="kt-thumb"><span class="kt-thumb-icon"></span><img alt="" decoding="async"></div></td>
  <td class="c-id"><div class="cid"><div class="cid-main mono"></div><div class="cid-sub"></div></div></td>
  <td class="c-kind"><span class="chip"></span></td>
  <td class="c-role"><input class="input" list="kt-roles" spellcheck="false" autocomplete="off" placeholder="no role" aria-label="Role"></td>
  <td class="c-meta"><div class="cm-a"></div><div class="cm-b"></div></td>
  <td class="c-sha"><button type="button" class="kt-sha mono" title="Copy the full hash"></button></td>
  <td class="c-lic"><input class="input" list="kt-licences" spellcheck="false" autocomplete="off" aria-label="Licence"></td>
  <td class="c-credit"><input class="input" spellcheck="false" autocomplete="off" placeholder="no credit" aria-label="Credit"></td>
  <td class="c-status"><span class="chip"></span></td>
  <td class="c-more"><button type="button" class="icon-btn" aria-label="Asset menu">${ic('more', 16)}</button></td>
</tr>`);
      const cur = (): Asset | undefined => st().kit?.assets.find((x) => x.id === id);
      const img = q<HTMLImageElement>(tr, 'img');
      img.addEventListener('load', () => {
        if (img.dataset.want && img.getAttribute('src') === img.dataset.want) img.classList.add('is-loaded');
      });
      img.addEventListener('error', () => img.classList.remove('is-loaded'));
      const role = q<HTMLInputElement>(tr, '.c-role input');
      const lic = q<HTMLInputElement>(tr, '.c-lic input');
      const credit = q<HTMLInputElement>(tr, '.c-credit input');
      role.addEventListener('change', () => {
        const v = role.value.trim();
        if (v && !ROLE.test(v)) {
          role.classList.add('is-invalid');
          rowError(id, 'A role is lowercase letters, digits and hyphens, starting with a letter');
          return;
        }
        role.classList.remove('is-invalid');
        if (v !== (cur()?.role ?? '')) void editAsset(id, { role: v });
      });
      lic.addEventListener('change', () => {
        const v = lic.value.trim();
        if (!v) {
          lic.classList.add('is-invalid');
          rowError(id, 'Every asset needs its licence; it cannot be emptied');
          lic.value = cur()?.licence ?? '';
          return;
        }
        lic.classList.remove('is-invalid');
        if (v !== cur()?.licence) void editAsset(id, { licence: v });
      });
      credit.addEventListener('change', () => {
        const v = credit.value.trim();
        if (v !== (cur()?.credit ?? '')) void editAsset(id, { credit: v });
      });
      for (const input of [role, lic, credit]) input.addEventListener('blur', () => { input.classList.remove('is-invalid'); render(); });
      q(tr, '.kt-sha').addEventListener('click', (e) => {
        e.stopPropagation();
        const c = cur();
        if (c?.sha256) copyText(c.sha256, 'Hash copied');
      });
      const more = q<HTMLButtonElement>(tr, '.c-more button');
      more.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = cur();
        if (!c) return;
        ctx.popup.below(more, [
          { label: 'Copy path', run: () => copyText(c.path, 'Path copied') },
          ...(onAndroid() ? [] : [ctx.tauri
            ? { label: 'Show in folder', run: () => ctx.tauri?.reveal(`${st().boot?.roots.kits ?? ''}/${st().kitId}/${c.path}`) }
            : { label: 'Copy full path', run: () => copyPath(`${st().boot?.roots.kits ?? ''}/${st().kitId}/${c.path}`) }]),
          '-' as const,
          { label: 'Remove from kit', run: () => void removeAsset(id, false) },
          { label: 'Remove and delete file', run: () => void ctx.dialogs.confirm({ title: 'Delete the file', text: `Remove ${id} and delete its file from the kit's folder?`, ok: 'Delete', danger: true }).then((ok) => (ok ? removeAsset(id, true) : undefined)) },
        ], 200);
      });
      tr.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('input, button')) return;
        selected = selected === id ? null : id;
        render();
      });
      return tr;
    }

    function updateRow(node: HTMLElement, a: Asset): void {
      const kitId = st().kitId ?? '';
      const s = status.get(a.id) ?? 'ok';
      const err = rowErrors.get(a.id);
      const visible = matches(a, s);
      setHidden(node, !visible);
      setClass(node, 'is-selected', selected === a.id);
      setClass(node, 'has-error', !!err);
      setText(q(node, '.cid-main'), a.id);
      const sub = q(node, '.cid-sub');
      setText(sub, err ? err.text : a.path);
      setClass(sub, 'is-error', !!err);
      setTitle(sub, err ? err.text : a.path);
      const kindChip = q(node, '.c-kind .chip');
      setText(kindChip, a.kind);
      setValue(q(node, '.c-role input'), a.role ?? '');
      setAttr(q(node, '.c-role input'), 'placeholder', st().kit?.music.some((t) => t.asset === a.id) ? 'music bed' : 'no role');
      setValue(q(node, '.c-lic input'), a.licence);
      setValue(q(node, '.c-credit input'), a.credit ?? '');
      setText(q(node, '.cm-a'), bytesText(a.bytes));
      setText(q(node, '.cm-b'), metaText(a));
      const sha = q(node, '.kt-sha');
      setText(sha, a.sha256 ? a.sha256.slice(0, 12) : 'not hashed');
      setTitle(sha, a.sha256 ?? 'Not ingested yet');
      setDisabled(sha as HTMLButtonElement, !a.sha256);
      const chip = q(node, '.c-status .chip');
      setText(chip, s === 'ok' ? 'ok' : s === 'missing' ? 'missing file' : 'not ingested');
      setAttr(chip, 'data-tone', s === 'ok' ? 'ok' : s === 'missing' ? 'error' : 'warn');
      setHtml(q(node, '.kt-thumb-icon'), ic(KIND_ICON[a.kind], 20), a.kind);
      if (!settled) return;
      const img = q<HTMLImageElement>(node, 'img');
      const want = THUMB_KINDS.has(a.kind) && s !== 'missing' ? thumbUrl(kitId, a) : '';
      if (!want) {
        if (img.dataset.want || img.hasAttribute('src')) {
          delete img.dataset.want;
          setClass(img, 'is-loaded', false);
          img.removeAttribute('src');
        }
      } else if (visible && img.dataset.want !== want) {
        img.dataset.want = want;
        setClass(img, 'is-loaded', false);
        img.src = want;
      }
    }

    function matches(a: Asset, s: Status): boolean {
      if (kindFilter !== 'all' && a.kind !== kindFilter) return false;
      if (problemsOnly && s === 'ok') return false;
      const needle = search.value.trim().toLowerCase();
      if (!needle) return true;
      return `${a.id} ${a.path} ${a.role ?? ''} ${a.licence} ${a.credit ?? ''} ${a.sha256 ?? ''}`.toLowerCase().includes(needle);
    }

    function renderLibrary(kit: Kit): void {
      status = statuses(kit, st().kitCheck);
      const counts = new Map<string, number>();
      for (const a of kit.assets) counts.set(a.kind, (counts.get(a.kind) ?? 0) + 1);
      const kinds = ['all', ...KIND_ORDER.filter((k) => counts.has(k))];
      if (!kinds.includes(kindFilter)) kindFilter = 'all';
      patchList(kindBar, kinds, {
        key: (k) => k,
        create: (k) => {
          const b = el<HTMLButtonElement>('<button type="button" class="chip"></button>');
          b.addEventListener('click', () => {
            kindFilter = k;
            render();
          });
          return b;
        },
        update: (n, k) => {
          setText(n, `${k === 'all' ? 'all' : k} ${k === 'all' ? kit.assets.length : counts.get(k) ?? 0}`);
          setClass(n, 'is-active', kindFilter === k);
        },
      });
      const problems = kit.assets.filter((a) => (status.get(a.id) ?? 'ok') !== 'ok').length;
      setText(problemsN, String(problems));
      setClass(problemsBtn, 'is-active', problemsOnly);
      patchList(tbody, kit.assets, { key: (a) => a.id, create: createRow, update: updateRow });
      const shown = kit.assets.filter((a) => matches(a, status.get(a.id) ?? 'ok')).length;
      setText(libCount, kit.assets.length ? `${shown} of ${kit.assets.length}` : '');
      setText(libEmpty, kit.assets.length === 0 ? 'Nothing here yet' : shown === 0 ? 'No asset matches' : '');
    }

    function bedRows(kit: Kit): BedRow[] {
      const rows: BedRow[] = [];
      for (const t of kit.music) {
        const beds = Object.entries(t.beds ?? {});
        if (!beds.length) rows.push({ key: `${t.id}:`, track: t, cut: '', seconds: null, bars: '', markers: {}, first: true });
        beds.forEach(([cut, bed], i) => {
          const bars = bed.bar_seconds ? (bed.seconds / bed.bar_seconds).toFixed(bed.seconds % bed.bar_seconds === 0 ? 0 : 1) : '';
          rows.push({ key: `${t.id}:${cut}`, track: t, cut, seconds: bed.seconds, bars, markers: bed.markers, first: i === 0 });
        });
      }
      return rows;
    }

    async function cutBed(track: Track): Promise<void> {
      const kit = st().kitId;
      if (!kit) return;
      const r = await ctx.dialogs.form({
        title: `Cut a bed from ${track.title || track.id}`,
        ok: 'Cut',
        intro: 'A bed is the track cut to a film, on whole bars, with its markers.',
        fields: [
          { name: 'cut', label: 'Cut id', required: true, pattern: REF, error: 'Letters, digits, dot, underscore and hyphen', placeholder: 'c26' },
          { name: 'seconds', label: 'Seconds', required: true, pattern: /^\d+(\.\d+)?$/, error: 'A number of seconds', placeholder: '26' },
          { name: 'replace', label: 'Replace an existing bed for this cut', type: 'switch', value: false },
        ],
      });
      if (!r) return;
      try {
        const res = await ctx.client.post<{ id: string }>(kitPath(kit, 'music/cut'), { track: track.id, cut: String(r.cut), seconds: Number(r.seconds), replace: !!r.replace });
        cutJobs.set(res.id, `${track.id} ${String(r.cut)}`);
        ctx.toast(`Cutting the ${String(r.cut)} bed`);
      } catch (e) {
        ctx.toast(errText(e), 'error');
      }
    }

    function renderMusic(kit: Kit): void {
      const rows = bedRows(kit);
      patchList(musicBody, rows, {
        key: (r) => r.key,
        create: (r) => {
          const tr = el(`<tr><td><div class="mu-track"><span class="mu-t"></span><span class="mu-id mono"></span></div></td><td class="tabular mu-bpm"></td><td class="mono mu-cut"></td><td class="tabular mu-sec"></td><td class="tabular mu-bars"></td><td><div class="mu-markers"></div></td><td class="mu-act"><button type="button" class="btn btn-sm">Cut a bed</button></td></tr>`);
          q(tr, 'button').addEventListener('click', () => {
            const t = st().kit?.music.find((x) => x.id === r.track.id);
            if (t) void cutBed(t);
          });
          return tr;
        },
        update: (n, r) => {
          setText(q(n, '.mu-t'), r.track.title || r.track.id);
          setText(q(n, '.mu-id'), r.track.id);
          setText(q(n, '.mu-bpm'), r.first ? String(r.track.bpm) : '');
          setText(q(n, '.mu-cut'), r.cut || 'no bed');
          setText(q(n, '.mu-sec'), r.seconds === null ? '' : r.seconds.toFixed(1));
          setText(q(n, '.mu-bars'), r.bars);
          const mk = Object.entries(r.markers);
          setHtml(q(n, '.mu-markers'), mk.map(([k, v]) => `<span class="chip">${escapeHtml(k)} ${v.toFixed(1)}</span>`).join(''), JSON.stringify(r.markers));
          setHidden(q(n, '.mu-act button'), !r.first);
        },
      });
      setHidden(q(musicBox, '.kt-box-empty'), rows.length > 0);
    }

    function renderTargets(kit: Kit): void {
      patchList(targetBody, kit.targets, {
        key: (t) => t.id,
        create: (t) => {
          const tr = el(`<tr><td class="mono tg-id"></td><td class="mono tg-cut"></td><td class="tg-aspect"></td><td class="mono tg-track"></td><td class="tg-size tabular"></td><td><button type="button" class="icon-btn" aria-label="Remove target">${ic('trash', 16)}</button></td></tr>`);
          q(tr, 'button').addEventListener('click', () => {
            const k = st().kit;
            if (k) ctx.store.patchSection('targets', k.targets.filter((x) => x.id !== t.id));
          });
          return tr;
        },
        update: (n, t) => {
          setText(q(n, '.tg-id'), t.id);
          setText(q(n, '.tg-cut'), t.cut);
          setText(q(n, '.tg-aspect'), t.aspect);
          setText(q(n, '.tg-track'), t.track ?? 'none');
          setText(q(n, '.tg-size'), [t.width && t.height ? `${t.width}x${t.height}` : '', t.fps ? `${t.fps} fps` : ''].filter(Boolean).join(' · '));
        },
      });
      setHidden(q(targetBox, '.kt-box-empty'), kit.targets.length > 0);
      const trackOptions = [{ value: '', label: 'No track' }, ...kit.music.map((m) => ({ value: m.id, label: m.title || m.id }))];
      patchList(tgTrack, trackOptions, {
        key: (o) => o.value || '__empty',
        create: () => document.createElement('option'),
        update: (n, o) => {
          n.setAttribute('value', o.value);
          setText(n, o.label);
        },
      });
      if (!trackOptions.some((o) => o.value === tgTrack.value)) tgTrack.value = '';
    }

    function renderLook(kit: Kit): void {
      const p = kit.style.motion?.profile ?? '';
      const z = kit.style.safe_area?.preset ?? '';
      setValue(profileSel, p);
      setValue(zoneSel, z);
      setText(profileHint, PROFILE_HINT[p] ?? '');
      setText(zoneHint, ZONE_HINT[z] ?? '');
    }

    function renderEvidence(kit: Kit): void {
      const claims = kit.info.claims;
      if (!claims.some((c) => c.id === evPick)) evPick = claims[0]?.id ?? null;
      patchList(evList, claims, {
        key: (c) => c.id,
        create: (c) => {
          const li = el(`<li><button type="button" class="ev-item"><span class="ev-id mono"></span><span class="ev-chip chip"></span></button></li>`);
          q(li, 'button').addEventListener('click', () => {
            evPick = c.id;
            evInvalid = false;
            setText(evMsg, '');
            render();
          });
          return li;
        },
        update: (n, c) => {
          setText(q(n, '.ev-id'), c.id);
          setText(q(n, '.ev-chip'), c.evidence ? `${c.evidence}${c.data ? ' · chart' : ''}` : c.data ? 'chart' : 'not set');
          setClass(q(n, 'button'), 'is-active', evPick === c.id);
        },
      });
      const c = claims.find((x) => x.id === evPick);
      setText(evId, c?.id ?? '');
      setText(evText, c?.text ?? '');
      for (const f of [evSel, evTitle, evUnit, evPoints]) setDisabled(f, !c);
      if (!evInvalid) {
        setValue(evSel, c?.evidence ?? '');
        setValue(evTitle, c?.data?.title ?? '');
        setValue(evUnit, c?.data?.unit ?? '');
        setValue(evPoints, pointsText(c?.data));
      }
      setHidden(evEmpty, claims.length > 0);
    }

    function saveEvidence(): void {
      const kit = st().kit;
      const c = kit?.info.claims.find((x) => x.id === evPick);
      if (!kit || !c) return;
      const fail = (text: string): void => {
        evInvalid = true;
        setText(evMsg, text);
      };
      const evidence = evSel.value;
      const title = evTitle.value.trim();
      const unit = evUnit.value.trim();
      const points = parsePoints(evPoints.value);
      if (typeof points === 'string') return fail(points);
      if (!points.length && (title || unit)) return fail('Add at least one point, or clear the title and the unit');
      if (points.length && !EVIDENCE.has(evidence)) return fail('Chart numbers need an evidence kind: measured, target or sample');
      const next: Claim = { ...c };
      if (EVIDENCE.has(evidence)) next.evidence = evidence as Evidence;
      else delete next.evidence;
      if (points.length) {
        const data: ChartData = { points };
        if (title) data.title = title;
        if (unit) data.unit = unit;
        next.data = data;
      } else delete next.data;
      evInvalid = false;
      setText(evMsg, '');
      if (sameValue(next, c)) return;
      ctx.store.patchSection('info', { claims: kit.info.claims.map((x) => (x.id === c.id ? next : x)) });
    }

    for (const f of [evSel, evTitle, evUnit, evPoints]) f.addEventListener('change', saveEvidence);

    profileSel.addEventListener('change', () => {
      const s = st().kit?.style;
      if (!s) return;
      const motion = { ...s.motion };
      if (profileSel.value) motion.profile = profileSel.value as MotionProfile;
      else delete motion.profile;
      setText(profileHint, PROFILE_HINT[profileSel.value] ?? '');
      ctx.store.patchSection('style', { motion });
    });

    zoneSel.addEventListener('change', () => {
      const s = st().kit?.style;
      if (!s) return;
      const area = { ...s.safe_area };
      if (zoneSel.value) area.preset = zoneSel.value as SafePreset;
      else delete area.preset;
      setText(zoneHint, ZONE_HINT[zoneSel.value] ?? '');
      ctx.store.patchSection('style', { safe_area: area });
    });

    function saveCaptions(): void {
      const a = selected ? st().kit?.assets.find((x) => x.id === selected) : undefined;
      if (!a) return;
      const hints: Record<string, unknown> = { ...(a.hints ?? {}) };
      const off = kdOffset.value.trim();
      const cuts = kdCuts.value.split(/[\s,]+/).filter(Boolean);
      const bad = off && !Number.isFinite(Number(off)) ? 'The offset is a number of seconds added to every cue; negative pulls them earlier' : cuts.some((c) => !REF.test(c)) ? 'Cuts are ids separated by commas' : '';
      capErr = bad;
      if (bad) {
        setText(kdCapNote, bad);
        setClass(kdCapNote, 'is-error', true);
        return;
      }
      if (off) hints.offset = Number(off);
      else delete hints.offset;
      if (cuts.length) hints.cuts = cuts;
      else delete hints.cuts;
      hintsDirty = false;
      capPending += 1;
      void editAsset(a.id, { hints: Object.keys(hints).length ? hints : '' }).finally(() => {
        capPending -= 1;
        if (!capPending) render();
      });
    }
    kdOffset.addEventListener('change', saveCaptions);
    kdCuts.addEventListener('change', saveCaptions);

    function renderCheck(): void {
      const { kitCheck: c, kitId } = st();
      const items: Array<{ tone: 'error' | 'warn'; text: string }> = c ? [...c.errors.map((text) => ({ tone: 'error' as const, text })), ...c.notes.map((text) => ({ tone: 'warn' as const, text }))] : [];
      patchList(checkList, items, {
        key: (i) => `${i.tone}:${i.text}`,
        create: (i) => el(`<li class="kt-check-item" data-tone="${i.tone}"><span class="kc-icon">${ic(i.tone === 'error' ? 'error' : 'warn', 14)}</span><span class="kc-text"></span></li>`),
        update: (n, i) => {
          setText(q(n, '.kc-text'), i.text);
          setTitle(n, i.text);
        },
      });
      setText(checkSum, !kitId ? '' : !c ? 'Checking' : `${c.errors.length} ${c.errors.length === 1 ? 'error' : 'errors'}, ${c.notes.length} ${c.notes.length === 1 ? 'note' : 'notes'}`);
      setText(checkEmpty, !kitId ? 'Pick a kit to check it' : !c ? '' : items.length ? '' : 'Nothing to fix');
    }

    function renderKitList(): void {
      const { kits, kit, kitId } = st();
      patchList(kitList, kits, {
        key: (k) => k.id,
        create: (k) => {
          const li = el(`<li><button type="button" class="kt-row-btn"><span class="kr-name"></span><span class="kr-sub"></span></button></li>`);
          q(li, 'button').addEventListener('click', () => void ctx.store.selectKit(k.id));
          return li;
        },
        update: (n, k) => {
          const live = kit && kit.id === k.id;
          const assets = live ? kit.assets.length : k.assets;
          const claims = live ? kit.info.claims.length : k.claims;
          setText(q(n, '.kr-name'), (live ? kit.name : k.name) || k.id);
          setText(q(n, '.kr-sub'), `${(live ? kit.info.product.name : k.product) || 'No product'} · ${assets} ${assets === 1 ? 'asset' : 'assets'} · ${claims} ${claims === 1 ? 'claim' : 'claims'}`);
          setClass(q(n, 'button'), 'is-active', kitId === k.id);
        },
      });
    }

    function renderDrawer(kit: Kit | null): void {
      const a = kit && selected ? kit.assets.find((x) => x.id === selected) : undefined;
      if (selected && !a) selected = null;
      setClass(root, 'has-drawer', !!a);
      if (!a || !kit) {
        if (drawerKey) {
          drawerKey = '';
          kdVideo.pause();
          kdVideo.removeAttribute('src');
          kdVideo.load();
          kdAudio.pause();
          kdAudio.removeAttribute('src');
          kdAudio.load();
        }
        return;
      }
      const s = status.get(a.id) ?? 'ok';
      const key = `${kit.id}:${a.id}:${a.sha256 ?? ''}:${s}`;
      setText(kdTitle, a.id);
      if (key !== drawerKey && settled) {
        drawerKey = key;
        const file = s !== 'missing' ? fileUrl(kit.id, a) : '';
        const thumb = THUMB_KINDS.has(a.kind) && s !== 'missing' ? thumbUrl(kit.id, a) : '';
        kdVideo.pause();
        kdAudio.pause();
        const isVideo = a.kind === 'video' && !!file;
        const isAudio = a.kind === 'audio' && !!file;
        const isImage = !!thumb && !isVideo && !isAudio;
        setHidden(kdVideo, !isVideo);
        setHidden(kdAudio, !isAudio);
        setHidden(kdImg, !isImage);
        setHidden(kdIcon, isVideo || isAudio || isImage);
        setHtml(kdIcon, ic(KIND_ICON[a.kind], 28), a.kind);
        if (isVideo) {
          kdVideo.poster = thumb;
          kdVideo.src = file;
        } else {
          kdVideo.removeAttribute('poster');
          if (kdVideo.hasAttribute('src')) {
            kdVideo.removeAttribute('src');
            kdVideo.load();
          }
        }
        if (isAudio) kdAudio.src = file;
        else if (kdAudio.hasAttribute('src')) {
          kdAudio.removeAttribute('src');
          kdAudio.load();
        }
        const imgSrc = isImage ? (a.kind === 'image' || a.kind === 'logo' ? file || thumb : thumb) : '';
        if (isImage && kdImg.getAttribute('src') !== imgSrc) {
          const token = ++kdImgGen;
          setClass(kdImg, 'is-loading', true);
          const shown = (): void => {
            if (token === kdImgGen) setClass(kdImg, 'is-loading', false);
          };
          void swapMedia(kdImg, imgSrc).then(shown, shown);
        }
        hintsDirty = false;
        capErr = '';
      }
      const rows: Array<[string, string]> = [
        ['Path', a.path], ['Kind', a.kind], ['sha256', a.sha256 ?? 'not ingested'], ['Size', bytesText(a.bytes)], ['Dimensions', a.width && a.height ? `${a.width}x${a.height}` : ''],
        ['Frame rate', a.fps ? `${a.fps} fps` : ''], ['Duration', a.duration !== undefined ? `${a.duration.toFixed(2)} s` : ''],
      ];
      patchList(kdMeta, rows.filter((r) => r[1]), {
        key: (r) => r[0],
        create: () => el('<div class="kd-row"><dt></dt><dd class="mono"></dd></div>'),
        update: (n, r) => {
          setText(q(n, 'dt'), r[0]);
          setText(q(n, 'dd'), r[1]);
        },
      });
      setValue(kdSource, a.source_url ?? '');
      const used = usedBy(kit, a.id);
      setHtml(kdUsed, used.length ? used.map((u) => `<span class="chip">${escapeHtml(u)}</span>`).join('') : '<span class="muted">Nothing uses it yet</span>', used.join('|'));
      if (!hintsDirty) setValue(kdHints, a.hints && Object.keys(a.hints).length ? JSON.stringify(a.hints, null, 2) : '');
      const spoken = a.kind === 'transcript';
      setDisabled(kdOffset, !spoken);
      setDisabled(kdCuts, !spoken);
      if (!capErr && !capPending) {
        setValue(kdOffset, typeof a.hints?.offset === 'number' ? String(a.hints.offset) : '');
        setValue(kdCuts, Array.isArray(a.hints?.cuts) ? (a.hints.cuts as unknown[]).join(', ') : '');
      }
      setText(kdCapNote, capErr || (!spoken ? 'For a transcript asset, a .srt or .vtt file' : a.role !== 'transcript' ? 'Set the role to transcript so the film reads it' : 'The offset shifts every cue; no cuts means every cut'));
      setClass(kdCapNote, 'is-error', !!capErr);
    }

    kdSource.addEventListener('change', () => {
      if (selected) void editAsset(selected, { source_url: kdSource.value.trim() });
    });
    kdHints.addEventListener('input', () => {
      hintsDirty = true;
      setText(kdHintsErr, '');
    });
    kdHints.addEventListener('blur', () => {
      if (!selected || !hintsDirty) return;
      const text = kdHints.value.trim();
      let value: unknown = '';
      if (text) {
        try {
          value = JSON.parse(text);
          if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('Hints are a JSON object');
        } catch (e) {
          setText(kdHintsErr, e instanceof SyntaxError ? `Not valid JSON: ${e.message}` : errText(e));
          return;
        }
      }
      hintsDirty = false;
      void editAsset(selected, { hints: value });
    });
    q(drawer, '[data-act=close]').addEventListener('click', () => {
      selected = null;
      render();
    });

    function renderIncoming(): void {
      setHidden(incomingList, incoming.length === 0);
      patchList(incomingList, incoming, {
        key: (i) => i.uid,
        create: (i) => {
          const li = el(`<li class="kt-inc"><span class="ki-name"></span><span class="ki-state"></span><div class="ki-bar"></div><button type="button" class="icon-btn" aria-label="Dismiss">${ic('close', 16)}</button></li>`);
          const m = meter();
          q(li, '.ki-bar').appendChild(m.el);
          meters.set(li, m);
          q(li, 'button').addEventListener('click', () => {
            const at = incoming.findIndex((x) => x.uid === i.uid);
            if (at >= 0 && incoming[at].state !== 'uploading' && incoming[at].state !== 'hashing') incoming.splice(at, 1);
            renderIncoming();
          });
          return li;
        },
        update: (n, i) => {
          setText(q(n, '.ki-name'), i.name);
          setTitle(q(n, '.ki-name'), i.name);
          const label = i.state === 'queued' ? 'Waiting' : i.state === 'uploading' ? `Uploading ${Math.round(i.sent * 100)}%` : i.state === 'hashing' ? 'Hashing' : i.message;
          setText(q(n, '.ki-state'), label);
          setTitle(q(n, '.ki-state'), label);
          setAttr(n, 'data-state', i.state);
          meters.get(n)?.set(i.state === 'uploading' ? i.sent : i.state === 'hashing' || i.state === 'duplicate' ? 1 : 0);
          setHidden(q(n, 'button'), i.state === 'uploading' || i.state === 'hashing');
        },
      });
    }

    let incomingFrame = 0;
    const scheduleIncoming = (): void => {
      if (incomingFrame) return;
      incomingFrame = requestAnimationFrame(() => {
        incomingFrame = 0;
        renderIncoming();
      });
    };

    let pumping = false;
    async function pump(): Promise<void> {
      if (pumping) return;
      pumping = true;
      for (;;) {
        const next = incoming.find((i) => i.state === 'queued');
        if (!next || !next.file) break;
        next.state = 'uploading';
        scheduleIncoming();
        const form = new FormData();
        form.append('files', next.file, next.file.name);
        form.append('licence', next.licence);
        if (next.role) form.append('role', next.role);
        if (next.credit) form.append('credit', next.credit);
        try {
          const handle = ctx.client.upload<{ added: Array<{ id: string; duplicate?: boolean }> }>(kitPath(next.kit, 'assets'), form, (done, total) => {
            next.sent = total ? done / total : 0;
            if (total && done >= total) next.state = 'hashing';
            scheduleIncoming();
          });
          const res = await handle.promise;
          const added = res.added?.[0];
          if (added?.duplicate) {
            next.state = 'duplicate';
            next.message = `Already in the kit as ${added.id}; not added`;
          } else {
            if (next.kit === st().kitId) await ctx.store.refreshKit();
            const at = incoming.indexOf(next);
            if (at >= 0) incoming.splice(at, 1);
          }
        } catch (e) {
          next.state = 'error';
          next.message = errText(e).replace(/^\S*\/([^/:]+): /, '$1: ');
        }
        next.file = null;
        scheduleIncoming();
      }
      pumping = false;
    }

    function enqueue(files: DroppedFile[]): void {
      const kit = st().kitId;
      if (!kit) return;
      const licence = licIn.value.trim();
      const role = roleIn.value.trim();
      if (!licence) {
        licIn.classList.add('is-invalid');
        setHint('Every file needs a licence: fill Licence first');
        licIn.focus();
        return;
      }
      if (role && !ROLE.test(role)) {
        roleIn.classList.add('is-invalid');
        setHint('A role is lowercase letters, digits and hyphens');
        roleIn.focus();
        return;
      }
      ctx.prefs.set({ licence, role });
      for (const f of files) {
        const nested = f.relpath.includes('/');
        incoming.push({
          uid: `u${++seq}`,
          name: f.relpath,
          state: nested ? 'error' : 'queued',
          sent: 0,
          message: nested ? 'A folder comes in through Add from disk' : '',
          kit,
          file: nested ? null : f.file,
          licence,
          role,
          credit: creditIn.value.trim(),
        });
      }
      renderIncoming();
      void pump();
    }

    const picker = filePicker((files) => enqueue(files.map((file) => ({ file, relpath: file.name }))));
    dz.appendChild(picker.input);
    q(dz, '[data-act=choose]').addEventListener('click', () => picker.open());
    setHidden(diskBtn, onAndroid());
    diskBtn.addEventListener('click', async () => {
      const kit = st().kitId;
      const licence = licIn.value.trim();
      if (!kit) return;
      if (!licence) {
        licIn.classList.add('is-invalid');
        setHint('Every file needs a licence: fill Licence first');
        licIn.focus();
        return;
      }
      const paths = await pickFiles({ title: 'Add files from disk', mode: 'open', multiple: true });
      if (!paths?.length) return;
      const row: Incoming = { uid: `u${++seq}`, name: `${paths.length} ${paths.length === 1 ? 'path' : 'paths'} from disk`, state: 'hashing', sent: 1, message: '', kit, file: null, licence, role: roleIn.value.trim(), credit: creditIn.value.trim() };
      incoming.push(row);
      renderIncoming();
      try {
        await ctx.store.addPaths(paths, { licence, role: row.role || undefined, credit: row.credit || undefined });
        incoming.splice(incoming.indexOf(row), 1);
      } catch (e) {
        row.state = 'error';
        row.message = errText(e);
      }
      renderIncoming();
    });
    const offDrop = attachDropzone(dz, { onDrop: enqueue });
    const onWindowDrop = (e: Event): void => enqueue((e as CustomEvent<DroppedFile[]>).detail);
    document.addEventListener('formpromo:drop-files', onWindowDrop);

    q(root, '[data-act=new]').addEventListener('click', () => openNew(true));
    const onNewKit = (): void => openNew(true);
    document.addEventListener('formpromo:new-kit', onNewKit);
    const nameIn = q<HTMLInputElement>(newForm, 'input[name=name]');
    const idIn = q<HTMLInputElement>(newForm, 'input[name=id]');
    const productIn = q<HTMLInputElement>(newForm, 'input[name=product]');
    let idTouched = false;

    function openNew(open: boolean): void {
      setClass(newForm, 'is-closed', !open);
      if (open) nameIn.focus();
    }
    nameIn.addEventListener('input', () => {
      if (!idTouched) idIn.value = slug(nameIn.value);
    });
    idIn.addEventListener('input', () => {
      idTouched = idIn.value !== '';
    });
    newForm.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') openNew(false);
    });
    newForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = nameIn.value.trim();
      const id = idIn.value.trim();
      if (!name) return setText(newErr, 'A kit needs a name');
      if (!KIT_ID.test(id)) return setText(newErr, 'The id is lowercase letters, digits and hyphens, starting with a letter');
      if (st().kits.some((k) => k.id === id)) return setText(newErr, `There is already a kit ${id}`);
      setText(newErr, '');
      try {
        await ctx.store.createKit({ id, name, product: productIn.value.trim() || undefined });
        newForm.reset();
        idTouched = false;
        openNew(false);
      } catch (err) {
        setText(newErr, errText(err));
      }
    });
    for (const input of [nameIn, idIn]) input.addEventListener('input', () => setText(newErr, ''));

    const empty = el(`<div class="empty-state"><div class="es-icon">${ic('kits', 22)}</div><div class="es-title"></div><div class="es-text"></div><div class="es-actions"><button type="button" class="btn btn-primary"></button></div></div>`);
    emptyHost.appendChild(empty);
    q(empty, 'button').addEventListener('click', () => openNew(true));

    search.addEventListener('input', () => render());
    problemsBtn.addEventListener('click', () => {
      problemsOnly = !problemsOnly;
      render();
    });

    tgForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const kit = st().kit;
      if (!kit) return;
      const id = q<HTMLInputElement>(tgForm, 'input[name=id]');
      const cut = q<HTMLInputElement>(tgForm, 'input[name=cut]');
      if (!REF.test(id.value.trim())) return setText(tgErr, 'A target id is letters, digits, dot, underscore and hyphen');
      if (!REF.test(cut.value.trim())) return setText(tgErr, 'A cut id is letters, digits, dot, underscore and hyphen');
      if (kit.targets.some((t) => t.id === id.value.trim())) return setText(tgErr, `There is already a target ${id.value.trim()}`);
      const target: Target = { id: id.value.trim(), cut: cut.value.trim(), aspect: tgAspect.value as Target['aspect'] };
      if (tgTrack.value) target.track = tgTrack.value;
      setText(tgErr, '');
      ctx.store.patchSection('targets', [...kit.targets, target]);
      id.value = '';
      cut.value = '';
    });
    for (const input of qa<HTMLInputElement>(tgForm, 'input')) input.addEventListener('input', () => setText(tgErr, ''));

    function render(): void {
      const { kit, kits } = st();
      renderKitList();
      renderCheck();
      setHidden(body, !kit);
      setHidden(emptyHost, !!kit);
      setText(q(empty, '.es-title'), kits.length ? 'Pick a kit' : 'No kit yet');
      setText(q(empty, '.es-text'), kits.length ? 'Choose a kit from the list, or make a new one.' : 'A kit holds the images, video and music for one promo, with a licence for every file.');
      setText(q(empty, 'button'), 'Create a kit');
      if (!kit) {
        renderDrawer(null);
        return;
      }
      renderLibrary(kit);
      renderMusic(kit);
      renderTargets(kit);
      renderLook(kit);
      renderEvidence(kit);
      renderTabs(kit);
      renderDrawer(kit);
    }

    const roleOptions = (): void => patchList(roleDl, [...new Set([...ctx.catalog.roles(), MUSIC_ROLE])], { key: (v) => v, create: () => document.createElement('option'), update: (n, v) => ((n as HTMLOptionElement).value = v) });
    roleOptions();
    void ctx.catalog.load();

    const offs = [
      ctx.store.events.on('kit', () => {
        settled = false;
        render();
        queueMicrotask(() => {
          settled = true;
          render();
        });
      }),
      ctx.store.events.on('kits', render),
      ctx.store.events.on('kitCheck', render),
      ctx.catalog.events.on('change', roleOptions),
      ctx.store.events.on('jobs', () => {
        for (const [id, label] of [...cutJobs]) {
          const j = st().jobs[id];
          if (!j || (j.state !== 'done' && j.state !== 'error' && j.state !== 'cancelled')) continue;
          cutJobs.delete(id);
          if (j.state === 'done') {
            ctx.toast(`Bed cut: ${label}`, 'ok');
            void ctx.store.refreshKit();
          } else ctx.toast(j.error || j.message || `The bed for ${label} was not cut`, 'error');
        }
      }),
    ];
    render();

    return {
      shown: render,
      dispose: () => {
        offs.forEach((off) => off());
        offDrop();
        document.removeEventListener('formpromo:drop-files', onWindowDrop);
        document.removeEventListener('formpromo:new-kit', onNewKit);
        cancelAnimationFrame(incomingFrame);
        for (const e of rowErrors.values()) window.clearTimeout(e.timer);
      },
    };
  },
};

export default descriptor;
