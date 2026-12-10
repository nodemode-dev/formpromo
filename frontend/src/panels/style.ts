import '../styles/p-style.css';
import type { Asset, Kit, Style } from '../engine/types';
import { el, patchList, q, setAttr, setClass, setDisabled, setHidden, setStyleVar, setText, setTitle, setValue } from '../ui/dom';
import type { PanelDescriptor } from '../ui/panel';
import type { PopupEntry } from '../ui/popup';
import { HEX, colorField, segmented, slider, switchControl, type ColorField } from '../ui/widgets';
import { signedUrl } from '../engine/signed-url';

const REQUIRED = ['void', 'text', 'accent'];
const KEY = /^[a-z][a-z0-9-]{0,31}$/;
const STOCK_FONTS = ['Inter', 'JetBrains Mono', 'system-ui'];
const FONT_FILE = /\.(woff2?|ttf|otf)$/i;
const FONT_WAIT_MS = 3000;
const CHARACTERS = ['calm', 'steady', 'punchy'] as const;
type Character = (typeof CHARACTERS)[number];
type Face = 'display' | 'body' | 'mono';
type ProductText = 'name' | 'tagline' | 'url';
const ASPECTS = ['16:9', '9:16', '1:1'] as const;
const DEMO_FPS = 30;
const RISE: Record<Character, { ms: number; dist: number; ease: string }> = {
  calm: { ms: 900, dist: 16, ease: 'cubic-bezier(0.25, 0.1, 0.25, 1)' },
  steady: { ms: 600, dist: 26, ease: 'cubic-bezier(0.2, 0.7, 0.2, 1)' },
  punchy: { ms: 360, dist: 38, ease: 'cubic-bezier(0.2, 1.5, 0.4, 1)' },
};
const PLACEHOLDER: Record<ProductText, string> = { name: 'Product name', tagline: 'Add a tagline', url: 'Add an address' };

const ratio = (a: string): number => {
  const [w, h] = a.split(':').map(Number);
  return w > 0 && h > 0 ? w / h : 16 / 9;
};
const reduceMotion = (): boolean => document.documentElement.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tidy = (s: string): string => s.replace(/\s+/g, ' ').trim();

const long = (hex: string): string => (/^#[0-9a-fA-F]{3}$/.test(hex) ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex).toLowerCase();
const baseName = (path: string): string => (path.split('/').filter(Boolean).pop() ?? path).replace(/\.[^.]+$/, '');
const quoteFamily = (name: string): string => `"${name.replace(/["\\]/g, '')}"`;

const descriptor: PanelDescriptor = {
  id: 'style',
  title: 'Style',
  icon: 'style',
  order: 20,
  placement: 'page',
  mount(host, ctx) {
    const slot = host.querySelector<HTMLElement>('[data-slot=body]') ?? host;
    const ic = ctx.icons;
    const st = () => ctx.store.state;
    const spec = (face: Face, label: string, sample: string): string => `<div class="st-spec" data-face="${face}"><div class="st-spec-head"><span class="st-spec-label">${label}</span><button type="button" class="select st-font-btn" aria-haspopup="menu" aria-label="${label} font"></button></div><div class="st-spec-sample st-spec-${face}">${sample}</div></div>`;
    const editable = (field: ProductText, cls: string): string => `<div class="${cls} stc-edit" data-field="${field}" data-ph="${PLACEHOLDER[field]}" tabindex="0" role="textbox" aria-label="${PLACEHOLDER[field]}" spellcheck="false"></div>`;
    const root = el(`<div class="style-root">
  <div class="st-empty"></div>
  <div class="st-grid">
    <div class="st-form">
      <div class="st-col st-col-pal">
        <section class="st-sec st-sec-pal">
          <div class="st-head"><h3 class="st-h">Palette</h3><span class="st-count"></span></div>
          <div class="st-palette"></div>
          <div class="st-add">
            <input class="input mono" name="key" placeholder="new-colour" aria-label="Colour name" spellcheck="false" autocomplete="off">
            <button type="button" class="btn btn-sm" data-act="add">${ic('plus', 14)}<span>Add colour</span></button>
            <div class="st-add-colour"></div>
          </div>
          <div class="st-err field-error"></div>
        </section>
        <section class="st-sec">
          <h3 class="st-h">Type</h3>
          <div class="st-type">
            <label class="st-trow"><span>Display</span><input class="input" name="display" list="st-fonts" spellcheck="false" autocomplete="off"></label>
            <label class="st-trow"><span>Body</span><input class="input" name="body" list="st-fonts" spellcheck="false" autocomplete="off" placeholder="Same as display"></label>
            <label class="st-trow"><span>Mono</span><input class="input" name="mono" list="st-fonts" spellcheck="false" autocomplete="off" placeholder="Not set"></label>
          </div>
          <div class="st-type-err field-error"></div>
        </section>
      </div>
      <div class="st-col st-col-mid">
        <section class="st-sec">
          <h3 class="st-h">Motion</h3>
          <div class="st-motion">
            <div class="field"><label>Character <span class="st-unset" data-for="character"></span></label><div class="st-seg"></div></div>
            <div class="field"><label>Fastest a take may play <span class="st-unset" data-for="max_speed"></span></label><div class="st-speed"></div></div>
            <div class="field"><label>Dissolve, frames <span class="st-unset" data-for="dissolve_frames"></span></label><div class="st-dissolve"></div></div>
          </div>
        </section>
        <section class="st-sec">
          <h3 class="st-h">Safe area</h3>
          <div class="st-safe">
            <div class="field"><label>Horizontal <span class="st-unset" data-for="x"></span></label><div class="st-sx"></div></div>
            <div class="field"><label>Vertical <span class="st-unset" data-for="y"></span></label><div class="st-sy"></div></div>
          </div>
        </section>
        <section class="st-sec st-sec-never">
          <div class="st-head"><h3 class="st-h">Never</h3><span class="st-count st-never-n"></span></div>
          <p class="st-note">What the look and motion must never do, in your words. Agents and checks read these.</p>
          <div class="st-never"></div>
          <div class="st-never-add">
            <input class="input" name="never" placeholder="Nothing bounces" aria-label="New rule" spellcheck="false" autocomplete="off">
            <button type="button" class="btn btn-sm" data-act="add-never">${ic('plus', 14)}<span>Add</span></button>
          </div>
        </section>
      </div>
    </div>
    <section class="st-view" aria-label="Live preview">
      <div class="st-vbar">
        <h3 class="st-h">Preview</h3>
        <span class="st-server field-error"></span>
        <label class="st-safe-toggle"><span class="st-safe-sw"></span><span>Safe area</span></label>
        <div class="st-aspect"></div>
      </div>
      <div class="st-stage">
        <div class="st-card">
          <div class="stc-content">
            ${editable('name', 'stc-title')}
            ${editable('tagline', 'stc-body')}
            <div class="stc-fill"></div>
            <div class="stc-rule"></div>
            ${editable('url', 'stc-mono')}
          </div>
          <div class="stc-safe"></div>
          <div class="stc-strip" role="group" aria-label="Palette colours"></div>
        </div>
      </div>
      <div class="st-specs">
        ${spec('display', 'Display', 'Aa Gg Rr')}
        ${spec('body', 'Body', 'The quick brown fox jumps over the lazy dog.')}
        ${spec('mono', 'Mono', 'v1.0.0 {0123456789}')}
        <div class="st-spec st-demo">
          <div class="st-spec-head"><span class="st-spec-label">Motion</span><span class="st-demo-cap"></span></div>
          <div class="st-spec-sample st-demo-stage"><div class="st-demo-card st-demo-a"><b></b><i></i></div><div class="st-demo-card st-demo-b"><b></b></div></div>
        </div>
      </div>
    </section>
  </div>
  <datalist id="st-fonts"></datalist>
</div>`);
    slot.appendChild(root);

    const emptyHost = q(root, '.st-empty');
    const grid = q(root, '.st-grid');
    const serverErr = q(root, '.st-server');
    const paletteHost = q(root, '.st-palette');
    const countEl = q(root, '.st-count');
    const addKey = q<HTMLInputElement>(root, '.st-add input');
    const err = q(root, '.st-err');
    const typeErr = q(root, '.st-type-err');
    const fontsDl = q(root, '#st-fonts');
    const displayIn = q<HTMLInputElement>(root, 'input[name=display]');
    const bodyIn = q<HTMLInputElement>(root, 'input[name=body]');
    const monoIn = q<HTMLInputElement>(root, 'input[name=mono]');
    const view = q(root, '.st-view');
    const card = q(root, '.st-card');
    const strip = q(root, '.stc-strip');
    const demo = q(root, '.st-demo');
    const demoCap = q(root, '.st-demo-cap');
    const demoA = q(root, '.st-demo-a');
    const demoB = q(root, '.st-demo-b');
    const safeToggle = q(root, '.st-safe-toggle');
    const edits = new Map<ProductText, HTMLElement>(Array.from(root.querySelectorAll<HTMLElement>('.stc-edit')).map((n) => [n.dataset.field as ProductText, n]));
    const fontBtns = new Map<Face, HTMLButtonElement>(Array.from(root.querySelectorAll<HTMLElement>('.st-spec[data-face]')).map((n) => [n.dataset.face as Face, q<HTMLButtonElement>(n, '.st-font-btn')]));
    let visible = document.documentElement.dataset.page === 'style';

    const empty = el(`<div class="empty-state"><div class="es-icon">${ic('style', 22)}</div><div class="es-title">Pick a kit</div><div class="es-text">A kit carries its own palette, type and motion. Choose one to edit its style.</div><div class="es-actions"><button type="button" class="btn btn-primary">Open Kits</button></div></div>`);
    emptyHost.appendChild(empty);
    q(empty, 'button').addEventListener('click', () => ctx.go('kits'));

    const style = (): Style | null => st().kit?.style ?? null;
    const commit = (next: Style): void => {
      setText(serverErr, '');
      ctx.store.patchSection('style', next);
    };

    const fields = new WeakMap<HTMLElement, ColorField>();
    const colourErr = new Map<string, string>();
    const showErr = (): void => setText(err, [...colourErr.values()][0] ?? '');

    function paletteKeys(s: Style): string[] {
      return [...REQUIRED, ...Object.keys(s.palette).filter((k) => !REQUIRED.includes(k))];
    }

    function setColour(key: string, hex: string): void {
      const s = style();
      if (!s) return;
      colourErr.delete(key);
      showErr();
      commit({ ...s, palette: { ...s.palette, [key]: long(hex) } });
    }

    function createPaletteRow(key: string): HTMLElement {
      const row = el(`<div class="st-prow"><div class="st-pfield"></div><span class="st-pkey mono"></span><span class="st-preq"></span><span class="st-pend"><span class="st-plock" title="Required: every film needs this colour">${ic('lock', 14)}</span><button type="button" class="icon-btn" aria-label="Remove colour">${ic('trash', 16)}</button></span></div>`);
      const cf = colorField((hex) => setColour(key, hex));
      q(row, '.st-pfield').appendChild(cf.el);
      fields.set(row, cf);
      row.addEventListener('focusin', () => selectColour(key, false));
      const text = q<HTMLInputElement>(cf.el, 'input.input');
      text.addEventListener('input', () => {
        if (HEX.test(text.value)) return;
        colourErr.set(key, `${key}: ${text.value || 'empty'} is not a colour; use #rrggbb`);
        showErr();
      });
      text.addEventListener('blur', () => {
        colourErr.delete(key);
        showErr();
        text.classList.remove('is-invalid');
        render();
      });
      q(row, 'button').addEventListener('click', () => {
        const s = style();
        if (!s) return;
        const palette = { ...s.palette };
        delete palette[key];
        commit({ ...s, palette });
      });
      return row;
    }

    function renderPalette(s: Style): void {
      patchList(paletteHost, paletteKeys(s), {
        key: (k) => k,
        create: createPaletteRow,
        update: (n, k) => {
          const hex = s.palette[k] ?? '';
          fields.get(n)?.set(hex);
          setText(q(n, '.st-pkey'), k);
          const required = REQUIRED.includes(k);
          setText(q(n, '.st-preq'), required && !hex ? 'needed' : '');
          setHidden(q(n, '.st-plock'), !required);
          setHidden(q(n, 'button'), required);
          setClass(n, 'is-selected', k === selectedKey);
        },
      });
      const n = Object.keys(s.palette).length;
      setText(countEl, `${n} ${n === 1 ? 'colour' : 'colours'}`);
    }

    let selectedKey = '';
    function selectColour(key: string, openPicker: boolean): void {
      selectedKey = key;
      for (const n of Array.from(paletteHost.children) as HTMLElement[]) setClass(n, 'is-selected', n.dataset.key === key);
      for (const n of Array.from(strip.children) as HTMLElement[]) setClass(n, 'is-selected', n.dataset.key === key);
      if (!openPicker) return;
      const row = (Array.from(paletteHost.children) as HTMLElement[]).find((n) => n.dataset.key === key);
      if (!row) return;
      if (row.offsetTop < paletteHost.scrollTop) paletteHost.scrollTop = row.offsetTop;
      else if (row.offsetTop + row.offsetHeight > paletteHost.scrollTop + paletteHost.clientHeight) paletteHost.scrollTop = row.offsetTop + row.offsetHeight - paletteHost.clientHeight;
      const picker = q<HTMLInputElement>(row, 'input[type=color]');
      try {
        if (typeof picker.showPicker === 'function') picker.showPicker();
        else picker.click();
      } catch {
        picker.click();
      }
    }

    const addColour = colorField(() => undefined);
    addColour.set('#888888');
    q(root, '.st-add-colour').appendChild(addColour.el);
    q(root, '[data-act=add]').addEventListener('click', () => {
      const s = style();
      if (!s) return;
      const key = addKey.value.trim();
      const hex = q<HTMLInputElement>(addColour.el, 'input.input').value;
      if (!KEY.test(key)) return setText(err, 'A colour name is lowercase letters, digits and hyphens, starting with a letter');
      if (key in s.palette) return setText(err, `There is already a colour ${key}`);
      if (!HEX.test(hex)) return setText(err, `${hex || 'empty'} is not a colour; use #rrggbb`);
      setText(err, '');
      addKey.value = '';
      commit({ ...s, palette: { ...s.palette, [key]: long(hex) } });
    });
    addKey.addEventListener('input', () => setText(err, ''));

    const typeInputs: Array<['display' | 'body' | 'mono', HTMLInputElement]> = [['display', displayIn], ['body', bodyIn], ['mono', monoIn]];
    for (const [name, input] of typeInputs) {
      input.addEventListener('input', () => {
        const s = style();
        if (!s) return;
        const v = input.value.trim();
        if (name === 'display' && !v) {
          input.classList.add('is-invalid');
          setText(typeErr, 'The display face is needed');
          return;
        }
        input.classList.remove('is-invalid');
        setText(typeErr, '');
        const type = { ...s.type };
        if (v) type[name] = v;
        else delete (type as Record<string, string | undefined>)[name];
        commit({ ...s, type });
      });
      input.addEventListener('blur', () => {
        input.classList.remove('is-invalid');
        setText(typeErr, '');
        render();
      });
    }

    const seg = segmented<(typeof CHARACTERS)[number]>(CHARACTERS.map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) })), (c) => {
      const s = style();
      if (s) commit({ ...s, motion: { ...s.motion, character: c } });
    }, 'Motion character');
    q(root, '.st-seg').appendChild(seg.el);
    const speed = slider({ min: 1, max: 4, step: 0.1, decimals: 1 }, (v) => {
      const s = style();
      if (s) commit({ ...s, motion: { ...s.motion, max_speed: Math.round(v * 10) / 10 } });
    });
    q(root, '.st-speed').appendChild(speed.el);
    const dissolve = slider({ min: 0, max: 30, step: 1, decimals: 0 }, (v) => {
      const s = style();
      if (s) commit({ ...s, motion: { ...s.motion, dissolve_frames: Math.round(v) } });
    });
    q(root, '.st-dissolve').appendChild(dissolve.el);
    const safeX = slider({ min: 0, max: 0.25, step: 0.01, decimals: 2 }, (v) => {
      const s = style();
      if (s) commit({ ...s, safe_area: { ...s.safe_area, x: Math.round(v * 100) / 100 } });
    });
    q(root, '.st-sx').appendChild(safeX.el);
    const safeY = slider({ min: 0, max: 0.25, step: 0.01, decimals: 2 }, (v) => {
      const s = style();
      if (s) commit({ ...s, safe_area: { ...s.safe_area, y: Math.round(v * 100) / 100 } });
    });
    q(root, '.st-sy').appendChild(safeY.el);

    type Rules = Style & { never?: string[] };
    const neverHost = q(root, '.st-never');
    const neverN = q(root, '.st-never-n');
    const neverIn = q<HTMLInputElement>(root, 'input[name=never]');
    const rules = (): string[] => (style() as Rules | null)?.never ?? [];
    const setRules = (next: string[]): void => {
      const s = style() as Rules | null;
      if (!s) return;
      const copy: Rules = { ...s };
      if (next.length) copy.never = next;
      else delete copy.never;
      commit(copy);
    };
    function addRule(): void {
      const v = tidy(neverIn.value);
      if (!v) return;
      neverIn.value = '';
      setRules([...rules(), v]);
    }
    neverIn.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      addRule();
    });
    q(root, '[data-act=add-never]').addEventListener('click', addRule);
    function renderNever(list: string[]): void {
      patchList(neverHost, list.map((_, i) => i), {
        key: (i) => `r${i}`,
        create: (i) => {
          const row = el(`<div class="st-nrow"><input class="input" spellcheck="false" autocomplete="off" aria-label="Rule"><button type="button" class="icon-btn" aria-label="Remove rule">${ic('trash', 16)}</button></div>`);
          const input = q<HTMLInputElement>(row, 'input');
          input.addEventListener('input', () => {
            const v = tidy(input.value);
            if (!v) return;
            const next = [...rules()];
            next[i] = v;
            setRules(next);
          });
          input.addEventListener('blur', () => {
            if (!tidy(input.value)) setRules(rules().filter((_, j) => j !== i));
            else setValue(input, rules()[i] ?? '');
          });
          q(row, 'button').addEventListener('click', () => setRules(rules().filter((_, j) => j !== i)));
          return row;
        },
        update: (n, i) => {
          const input = q<HTMLInputElement>(n, 'input');
          if (document.activeElement !== input) setValue(input, list[i] ?? '');
        },
      });
      setText(neverN, list.length ? String(list.length) : 'none yet');
    }

    const registered = new Set<string>();
    const pendingFaces = new Map<string, number>();
    let fontKit = '';
    const paintPending = (): void => setClass(view, 'is-fonts-pending', (pendingFaces.get(fontKit) ?? 0) > 0);
    function registerFonts(kit: Kit): void {
      fontKit = kit.id;
      for (const a of kit.assets as Asset[]) {
        if (a.kind !== 'font' || !FONT_FILE.test(a.path) || a.missing) continue;
        const tag = `${kit.id}:${a.id}:${a.sha256 ?? ''}`;
        if (registered.has(tag)) continue;
        registered.add(tag);
        const url = signedUrl(`/api/kits/${encodeURIComponent(kit.id)}/asset/${encodeURIComponent(a.id)}/file?v=${(a.sha256 ?? '').slice(0, 12)}`);
        for (const family of new Set([a.id, baseName(a.path)])) {
          const face = new FontFace(family, `url(${url})`);
          pendingFaces.set(kit.id, (pendingFaces.get(kit.id) ?? 0) + 1);
          let settled = false;
          const settle = (): void => {
            if (settled) return;
            settled = true;
            pendingFaces.set(kit.id, (pendingFaces.get(kit.id) ?? 1) - 1);
            paintPending();
          };
          window.setTimeout(settle, FONT_WAIT_MS);
          void face.load().then((f) => { document.fonts.add(f); }, () => undefined).finally(settle);
        }
      }
      paintPending();
    }

    function renderFonts(kit: Kit): void {
      const names = [...new Set([...kit.assets.filter((a) => a.kind === 'font').flatMap((a) => [baseName(a.path), a.id]), ...STOCK_FONTS])];
      patchList(fontsDl, names, { key: (v) => v, create: () => document.createElement('option'), update: (n, v) => setAttr(n, 'value', v) });
    }

    function setFace(face: Face, value: string): void {
      const s = style();
      if (!s) return;
      const type = { ...s.type };
      if (value) type[face] = value;
      else delete (type as Record<string, string | undefined>)[face];
      commit({ ...s, type });
    }

    function openFontMenu(face: Face, anchor: HTMLElement): void {
      const kit = st().kit;
      const s = style();
      if (!kit || !s) return;
      const cur = s.type[face] ?? '';
      const kitFonts = [...new Set(kit.assets.filter((a) => a.kind === 'font' && !a.missing).flatMap((a) => [baseName(a.path), a.id]))];
      const stock = STOCK_FONTS.filter((f) => !kitFonts.includes(f));
      const entries: PopupEntry[] = [];
      if (face !== 'display') entries.push({ label: face === 'body' ? 'Same as display' : 'Not set', checked: !cur, run: () => setFace(face, '') }, '-');
      if (cur && !kitFonts.includes(cur) && !stock.includes(cur)) entries.push({ label: cur, hint: 'Typed', checked: true, run: () => undefined }, '-');
      if (kitFonts.length) entries.push(...kitFonts.map((f) => ({ label: f, hint: 'In the kit', checked: cur === f, run: () => setFace(face, f) })), '-');
      entries.push(...stock.map((f) => ({ label: f, hint: 'Built in', checked: cur === f, run: () => setFace(face, f) })));
      ctx.popup.below(anchor, entries, Math.max(220, anchor.offsetWidth));
    }
    for (const [face, b] of fontBtns) b.addEventListener('click', () => openFontMenu(face, b));

    let editing: HTMLElement | null = null;
    let cancelled = false;
    let original = '';
    const productText = (kit: Kit, field: ProductText): string => kit.info.product[field] ?? '';

    function beginEdit(node: HTMLElement, at?: { x: number; y: number }): void {
      if (editing === node) return;
      if (editing) editing.blur();
      const kit = st().kit;
      if (!kit) return;
      editing = node;
      cancelled = false;
      original = productText(kit, node.dataset.field as ProductText);
      try {
        node.contentEditable = 'plaintext-only';
      } catch {
        node.contentEditable = 'true';
      }
      setClass(node, 'is-editing', true);
      setText(serverErr, '');
      node.focus({ preventScroll: true });
      const sel = window.getSelection();
      if (!sel) return;
      const range = at && typeof document.caretRangeFromPoint === 'function' ? document.caretRangeFromPoint(at.x, at.y) : null;
      if (range && node.contains(range.startContainer)) {
        sel.removeAllRanges();
        sel.addRange(range);
      } else {
        const all = document.createRange();
        all.selectNodeContents(node);
        sel.removeAllRanges();
        sel.addRange(all);
      }
    }

    function endEdit(node: HTMLElement): void {
      if (editing !== node) return;
      editing = null;
      node.contentEditable = 'false';
      setClass(node, 'is-editing', false);
      window.getSelection()?.removeAllRanges();
      const field = node.dataset.field as ProductText;
      const value = tidy(node.textContent ?? '');
      const kit = st().kit;
      if (!cancelled && kit && value !== original) {
        if (field === 'name' && !value) setText(serverErr, 'The product needs a name');
        else {
          const product = { ...kit.info.product } as Record<string, string | undefined>;
          if (value) product[field] = value;
          else delete product[field];
          ctx.store.patchSection('info', { ...kit.info, product }, 600);
        }
      }
      node.textContent = '';
      render();
    }

    for (const node of edits.values()) {
      node.addEventListener('click', (e) => beginEdit(node, { x: e.clientX, y: e.clientY }));
      node.addEventListener('keydown', (e) => {
        if (editing !== node) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            beginEdit(node);
          }
          return;
        }
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cancelled = e.key === 'Escape';
          node.blur();
        }
      });
      node.addEventListener('blur', () => endEdit(node));
      node.addEventListener('paste', (e) => {
        if (editing !== node) return;
        e.preventDefault();
        document.execCommand('insertText', false, tidy(e.clipboardData?.getData('text/plain') ?? ''));
      });
    }

    let aspectOverride: string | null = null;
    let selAspect = st().selection.aspect;
    const aspectSeg = segmented<string>(ASPECTS.map((a) => ({ value: a, label: a, title: `Preview at ${a}` })), (a) => {
      aspectOverride = a;
      renderAspect();
    }, 'Preview aspect');
    q(root, '.st-aspect').appendChild(aspectSeg.el);
    function renderAspect(): void {
      const a = aspectOverride ?? st().selection.aspect ?? '16:9';
      setStyleVar(card, '--ar', ratio(a).toFixed(4));
      setAttr(card, 'data-aspect', a);
      aspectSeg.set(a);
    }

    let safeOn = false;
    const safeSw = switchControl((on) => {
      safeOn = on;
      const s = style();
      if (s) renderSafe(s);
    }, 'Show the safe area');
    q(root, '.st-safe-sw').appendChild(safeSw.el);
    const safeInput = q<HTMLInputElement>(safeSw.el, 'input');
    function renderSafe(s: Style): void {
      const x = s.safe_area?.x ?? 0;
      const y = s.safe_area?.y ?? 0;
      const has = x > 0 || y > 0;
      setStyleVar(card, '--sx', String(x));
      setStyleVar(card, '--sy', String(y));
      setDisabled(safeInput, !has);
      setClass(safeToggle, 'is-off', !has);
      setTitle(safeToggle, has ? `Safe area, ${Math.round(x * 100)}% by ${Math.round(y * 100)}%` : 'This style has no safe area; set one under Safe area');
      safeSw.set(safeOn && has);
      setClass(card, 'is-safe', safeOn && has);
    }

    let demoKey = '';
    let demoAnims: Animation[] = [];
    function stopDemo(): void {
      for (const a of demoAnims) a.cancel();
      demoAnims = [];
      demoKey = '';
    }
    function runDemo(s: Style): void {
      const m = s.motion ?? {};
      const character: Character = m.character ?? 'steady';
      const frames = Math.max(0, Math.round(m.dissolve_frames ?? 7));
      const still = !visible || reduceMotion() || typeof demoA.animate !== 'function';
      const name = character[0].toUpperCase() + character.slice(1);
      setText(demoCap, frames ? `${name}, ${frames}-frame dissolve` : `${name}, hard cut`);
      setTitle(demo, still && visible ? 'Paused while Reduce motion is on' : `${name} rise, then a ${frames}-frame dissolve at ${DEMO_FPS} fps`);
      const key = `${character}|${frames}|${still}`;
      if (key === demoKey) return;
      stopDemo();
      demoKey = key;
      setClass(demo, 'is-still', still);
      if (still) return;
      const r = RISE[character];
      const d = Math.round((frames / DEMO_FPS) * 1000);
      const holdA = 1100;
      const holdB = 900;
      const out = 240;
      const gap = 420;
      const total = r.ms + holdA + d + holdB + out + gap;
      const o = (t: number): number => Math.min(1, t / total);
      const opts: KeyframeAnimationOptions = { duration: total, iterations: Infinity };
      demoAnims = [
        demoA.animate([
          { offset: 0, opacity: 0, transform: `translateY(${r.dist}%)`, easing: r.ease },
          { offset: o(r.ms), opacity: 1, transform: 'translateY(0)' },
          { offset: o(r.ms + holdA), opacity: 1, transform: 'translateY(0)' },
          { offset: o(r.ms + holdA + d), opacity: 0, transform: 'translateY(0)' },
          { offset: 1, opacity: 0, transform: 'translateY(0)' },
        ], opts),
        demoB.animate([
          { offset: 0, opacity: 0 },
          { offset: o(r.ms + holdA), opacity: 0 },
          { offset: o(r.ms + holdA + d), opacity: 1 },
          { offset: o(r.ms + holdA + d + holdB), opacity: 1 },
          { offset: o(r.ms + holdA + d + holdB + out), opacity: 0 },
          { offset: 1, opacity: 0 },
        ], opts),
      ];
    }

    function renderCard(kit: Kit, s: Style): void {
      const p = s.palette;
      const text = p.text ?? '#f4f4f6';
      const display = s.type.display || 'Inter';
      setStyleVar(view, '--c-void', p.void ?? '#050506');
      setStyleVar(view, '--c-text', text);
      setStyleVar(view, '--c-accent', p.accent ?? '#ff4f7a');
      setStyleVar(view, '--c-dim', p.dim ?? text);
      setStyleVar(view, '--c-surface', p.surface ?? p.void ?? '#19151d');
      setStyleVar(view, '--f-display', `${quoteFamily(display)}, var(--font-ui)`);
      setStyleVar(view, '--f-body', `${quoteFamily(s.type.body || display)}, var(--font-ui)`);
      setStyleVar(view, '--f-mono', `${quoteFamily(s.type.mono || 'JetBrains Mono')}, var(--font-mono)`);
      for (const [field, node] of edits) if (node !== editing) setText(node, productText(kit, field));
      setText(q(demoA, 'b'), kit.info.product.name || kit.name);
      setText(q(demoB, 'b'), kit.info.product.tagline || kit.info.product.name || kit.name);
      setText(fontBtns.get('display') ?? null, display);
      setText(fontBtns.get('body') ?? null, s.type.body || 'Same as display');
      setText(fontBtns.get('mono') ?? null, s.type.mono || 'Not set');
      patchList(strip, Object.entries(p), {
        key: ([k]) => k,
        create: ([k]) => {
          const b = el<HTMLButtonElement>('<button type="button" class="stc-sw"></button>');
          b.addEventListener('click', () => selectColour(k, true));
          return b;
        },
        update: (n, [k, v]) => {
          setStyleVar(n, '--sw', v);
          setTitle(n, `${k} ${v}, click to change`);
          setAttr(n, 'aria-label', `Change ${k}, ${v}`);
          setClass(n, 'is-selected', k === selectedKey);
        },
      });
      renderAspect();
      renderSafe(s);
      runDemo(s);
    }

    function render(): void {
      const kit = st().kit;
      setHidden(grid, !kit);
      setHidden(emptyHost, !!kit);
      if (!kit) return;
      const s = kit.style;
      renderPalette(s);
      renderFonts(kit);
      registerFonts(kit);
      setValue(displayIn, s.type.display ?? '');
      setValue(bodyIn, s.type.body ?? '');
      setValue(monoIn, s.type.mono ?? '');
      const m = s.motion ?? {};
      seg.set(m.character ?? null);
      speed.set(m.max_speed ?? 1.4);
      dissolve.set(m.dissolve_frames ?? 7);
      safeX.set(s.safe_area?.x ?? 0);
      safeY.set(s.safe_area?.y ?? 0);
      const unset: Record<string, boolean> = { character: m.character === undefined, max_speed: m.max_speed === undefined, dissolve_frames: m.dissolve_frames === undefined, x: s.safe_area?.x === undefined, y: s.safe_area?.y === undefined };
      for (const n of root.querySelectorAll<HTMLElement>('.st-unset')) setText(n, unset[n.dataset.for ?? ''] ? 'not set' : '');
      renderNever((s as Rules).never ?? []);
      renderCard(kit, s);
    }

    const offs = [
      ctx.store.events.on('kit', render),
      ctx.store.events.on('selection', (s) => {
        if (s.selection.aspect === selAspect) return;
        selAspect = s.selection.aspect;
        aspectOverride = null;
        renderAspect();
      }),
      ctx.store.events.on('error', (e) => {
        if (e.scope === 'kit style' || e.scope === 'kit info') setText(serverErr, e.message);
      }),
      ctx.prefs.events.on('change', () => {
        const s = style();
        if (s) runDemo(s);
      }),
    ];
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionQuery = (): void => {
      const s = style();
      if (s) runDemo(s);
    };
    motionQuery.addEventListener('change', onMotionQuery);
    render();
    return {
      shown: () => {
        visible = true;
        render();
      },
      hidden: () => {
        visible = false;
        stopDemo();
        setClass(demo, 'is-still', true);
        editing?.blur();
      },
      dispose: () => {
        offs.forEach((off) => off());
        motionQuery.removeEventListener('change', onMotionQuery);
        stopDemo();
      },
    };
  },
};

export default descriptor;
