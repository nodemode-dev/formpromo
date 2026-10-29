import '../styles/file-dialog.css';
import { api } from '../engine/client';
import { Dialog } from './dialogs';
import { el, escapeHtml, patchList, q, setClass, setHidden, setHtml, setText, setTitle } from './dom';
import { icon } from './icons';
import { inTauri } from './tauri';
import { toast } from './toast';

export interface PickOptions {
  title: string;
  mode: 'open' | 'save' | 'folder';
  multiple?: boolean;
  extensions?: string[];
  defaultName?: string;
}

interface Entry {
  name: string;
  path: string;
  dir: boolean;
  size: number;
  mtime: number;
}

interface Listing {
  path: string;
  parent: string | null;
  entries: Entry[];
  truncated: boolean;
}

interface Roots {
  places: Array<{ name: string; path: string }>;
  home: string;
  sep: string;
}

const KINDS: Array<[string, string[]]> = [
  ['image', ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'tif', 'tiff', 'bmp', 'avif', 'heic', 'exr']],
  ['video', ['mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi', 'mxf']],
  ['audio', ['wav', 'mp3', 'aac', 'm4a', 'flac', 'ogg', 'aif', 'aiff', 'opus']],
  ['font', ['ttf', 'otf', 'woff', 'woff2']],
];

let lastFolder = '';

async function nativePick(o: PickOptions): Promise<string[] | null> {
  const dlg = await import('@tauri-apps/plugin-dialog');
  const filters = o.extensions?.length ? [{ name: o.extensions.join(', '), extensions: o.extensions }] : undefined;
  if (o.mode === 'save') {
    const p = await dlg.save({ title: o.title, defaultPath: o.defaultName, filters });
    return p ? [p] : null;
  }
  const p = await dlg.open({ title: o.title, multiple: !!o.multiple, directory: o.mode === 'folder', filters });
  if (!p) return null;
  return Array.isArray(p) ? p : [p];
}

export async function pickFiles(o: PickOptions): Promise<string[] | null> {
  if (inTauri()) {
    try {
      return await nativePick(o);
    } catch (e) {
      console.warn('[formpromo] native dialog failed, using the built-in one', e);
    }
  }
  try {
    return await browse(o);
  } catch (e) {
    toast(`Cannot browse files: ${(e as Error).message}`, 'error');
    return null;
  }
}

function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function kindOf(e: Entry): string {
  if (e.dir) return 'folder';
  const dot = e.name.lastIndexOf('.');
  const ext = dot > 0 ? e.name.slice(dot + 1).toLowerCase() : '';
  for (const [k, list] of KINDS) if (list.includes(ext)) return k;
  return 'dot';
}

function joinPath(dir: string, name: string, sep: string): string {
  return dir.endsWith('/') || dir.endsWith('\\') ? dir + name : dir + sep + name;
}

async function browse(o: PickOptions): Promise<string[] | null> {
  const roots = await api<Roots>('/api/fs/roots');
  const dialog = new Dialog(o.title, 760);
  dialog.box.classList.add('fp-files-dlg');
  dialog.scrim.dataset.automationId = 'fileDialog';
  const body = el(`<div class="fp-files">
    <nav class="fp-files-places" aria-label="Places"></nav>
    <div class="fp-files-main">
      <div class="fp-files-bar"><button class="icon-btn" type="button" data-up title="Up one folder" aria-label="Up one folder">${icon('arrowUp', 16)}</button><input class="input fp-files-path" spellcheck="false" aria-label="Folder"><label class="fp-files-hidden"><input type="checkbox"><span>Hidden files</span></label></div>
      <div class="fp-files-list" role="listbox" tabindex="0"></div>
      <div class="fp-files-status" aria-live="polite"></div>
      <div class="fp-files-foot"><input class="input fp-files-name" placeholder="File name" spellcheck="false" aria-label="File name"></div>
    </div>
  </div>`);
  dialog.body.appendChild(body);
  const places = q(body, '.fp-files-places');
  const list = q(body, '.fp-files-list');
  const status = q(body, '.fp-files-status');
  const upBtn = q<HTMLButtonElement>(body, '[data-up]');
  const pathInput = q<HTMLInputElement>(body, '.fp-files-path');
  const nameInput = q<HTMLInputElement>(body, '.fp-files-name');
  const hiddenBox = q<HTMLInputElement>(body, '.fp-files-hidden input');
  setHidden(q(body, '.fp-files-foot'), o.mode !== 'save');
  if (o.multiple && o.mode === 'open') list.setAttribute('aria-multiselectable', 'true');
  nameInput.value = o.defaultName || '';
  for (const p of roots.places) {
    const b = el<HTMLButtonElement>(`<button class="fp-files-place" type="button">${icon('folder', 14)}<span>${escapeHtml(p.name)}</span></button>`);
    setTitle(b, p.path);
    b.dataset.path = p.path;
    b.addEventListener('click', () => void go(p.path));
    places.appendChild(b);
  }

  let current = '';
  let parent: string | null = null;
  let seq = 0;
  const byPath = new Map<string, Entry>();
  const selected = new Set<string>();
  const exts = (o.extensions || []).map((e) => e.toLowerCase().replace(/^\./, ''));
  const accepts = (e: Entry): boolean => e.dir || (o.mode !== 'folder' && (!exts.length || exts.some((x) => e.name.toLowerCase().endsWith('.' + x))));

  function paintSelection(): void {
    for (const r of Array.from(list.children) as HTMLElement[]) {
      const on = selected.has(r.dataset.key || '');
      setClass(r, 'is-selected', on);
      r.setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }

  async function go(path: string): Promise<void> {
    const mine = ++seq;
    setClass(list, 'is-loading', true);
    try {
      const r = await api<Listing>(`/api/fs/list?path=${encodeURIComponent(path)}&hidden=${hiddenBox.checked ? 'true' : 'false'}`);
      if (mine !== seq) return;
      current = r.path;
      lastFolder = current;
      parent = r.parent;
      pathInput.value = current;
      upBtn.disabled = !parent;
      selected.clear();
      byPath.clear();
      const entries = r.entries.filter(accepts);
      for (const e of entries) byPath.set(e.path, e);
      patchList(list, entries, {
        key: (e) => e.path,
        create: () => {
          const row = el(`<div class="fp-files-row" role="option" aria-selected="false"><span class="fp-files-ic"></span><span class="fp-files-n"></span><span class="fp-files-s"></span></div>`);
          row.addEventListener('click', (ev) => {
            const e = byPath.get(row.dataset.key || '');
            if (e) choose(e, ev.shiftKey || ev.metaKey || ev.ctrlKey);
          });
          row.addEventListener('dblclick', () => {
            const e = byPath.get(row.dataset.key || '');
            if (e) activate(e);
          });
          return row;
        },
        update: (row, e) => {
          const kind = kindOf(e);
          setHtml(q(row, '.fp-files-ic'), icon(kind, 14), kind);
          setText(q(row, '.fp-files-n'), e.name);
          setText(q(row, '.fp-files-s'), e.dir ? '' : fmtSize(e.size));
          setTitle(row, e.path);
          setClass(row, 'is-dir', e.dir);
        },
      });
      paintSelection();
      list.scrollTop = 0;
      for (const b of Array.from(places.children) as HTMLElement[]) setClass(b, 'is-active', b.dataset.path === current);
      setText(status, r.truncated ? `Showing the first ${r.entries.length} items` : entries.length ? '' : 'Nothing here');
      setClass(status, 'is-error', false);
    } catch (e) {
      if (mine !== seq) return;
      setText(status, `Cannot open ${path}: ${(e as Error).message}`);
      setClass(status, 'is-error', true);
    } finally {
      if (mine === seq) setClass(list, 'is-loading', false);
    }
  }

  function choose(e: Entry, add: boolean): void {
    const multi = !!o.multiple && o.mode === 'open' && add && !e.dir;
    if (!multi) selected.clear();
    if (multi && selected.has(e.path)) selected.delete(e.path);
    else selected.add(e.path);
    if (o.mode === 'save' && !e.dir) nameInput.value = e.name;
    paintSelection();
  }

  function activate(e: Entry): void {
    if (e.dir) void go(e.path);
    else if (o.mode === 'save') {
      nameInput.value = e.name;
      confirm();
    } else finishWith([e.path]);
  }

  function confirm(): void {
    if (o.mode === 'save') {
      let name = nameInput.value.trim();
      if (!name || /[\\/]/.test(name)) {
        nameInput.classList.add('is-invalid');
        nameInput.focus();
        return;
      }
      if (exts.length && !exts.some((x) => name.toLowerCase().endsWith('.' + x))) name += '.' + exts[0];
      finishWith([joinPath(current, name, roots.sep)]);
      return;
    }
    const picked = [...selected].map((p) => byPath.get(p)).filter((e): e is Entry => !!e);
    if (o.mode === 'folder') {
      finishWith([picked[0]?.path ?? current]);
      return;
    }
    const files = picked.filter((e) => !e.dir);
    if (files.length) finishWith(files.map((e) => e.path));
    else if (picked[0]?.dir) void go(picked[0].path);
  }

  let resolveFn: ((v: string[] | null) => void) | null = null;
  function finishWith(v: string[] | null): void {
    const r = resolveFn;
    resolveFn = null;
    dialog.close();
    dialog.scrim.remove();
    r?.(v);
  }

  upBtn.addEventListener('click', () => {
    if (parent) void go(parent);
  });
  pathInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void go(pathInput.value.trim());
    }
  });
  nameInput.addEventListener('input', () => nameInput.classList.remove('is-invalid'));
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirm();
    }
  });
  hiddenBox.addEventListener('change', () => {
    if (current) void go(current);
  });
  list.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirm();
    } else if (e.key === 'Backspace' && parent) {
      e.preventDefault();
      void go(parent);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      const rows = Array.from(list.children) as HTMLElement[];
      if (!rows.length) return;
      e.preventDefault();
      const at = rows.findIndex((r) => r.classList.contains('is-selected'));
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : at < 0 ? (e.key === 'ArrowDown' ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)));
      const entry = byPath.get(rows[next].dataset.key || '');
      if (!entry) return;
      choose(entry, false);
      rows[next].scrollIntoView({ block: 'nearest' });
    }
  });
  dialog.onClose = () => finishWith(null);
  dialog.button('Cancel', '', () => finishWith(null));
  dialog.button(o.mode === 'save' ? 'Save' : o.mode === 'folder' ? 'Choose' : 'Open', 'primary', confirm);
  await go(lastFolder || roots.home);
  if (!current && lastFolder) await go(roots.home);
  return new Promise((resolve) => {
    resolveFn = resolve;
    dialog.open(o.mode === 'save' ? nameInput : list);
  });
}
