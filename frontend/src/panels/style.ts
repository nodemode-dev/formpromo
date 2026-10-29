import '../styles/p-style.css';
import type { Asset, Kit, Style } from '../engine/types';
import { el, patchList, q, setAttr, setClass, setHidden, setStyleVar, setText, setTitle, setValue } from '../ui/dom';
import type { PanelDescriptor } from '../ui/panel';
import { HEX, colorField, segmented, slider, type ColorField } from '../ui/widgets';

const REQUIRED = ['void', 'text', 'accent'];
const KEY = /^[a-z][a-z0-9-]{0,31}$/;
const STOCK_FONTS = ['Inter', 'JetBrains Mono', 'system-ui'];
const FONT_FILE = /\.(woff2?|ttf|otf)$/i;
const FONT_WAIT_MS = 3000;
const CHARACTERS = ['calm', 'steady', 'punchy'] as const;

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
    const root = el(`<div class="style-root">
  <div class="st-empty"></div>
  <div class="st-grid">
    <div class="st-form">
      <div class="st-server field-error"></div>
      <section class="st-sec">
        <h3 class="st-h">Palette</h3>
        <div class="st-palette"></div>
        <div class="st-add">
          <input class="input mono" name="key" placeholder="new-colour" aria-label="Colour name" spellcheck="false" autocomplete="off">
          <div class="st-add-colour"></div>
          <button type="button" class="btn btn-sm" data-act="add">${ic('plus', 14)}<span>Add colour</span></button>
        </div>
        <div class="st-err field-error"></div>
      </section>
      <section class="st-sec">
        <h3 class="st-h">Type</h3>
        <div class="st-type">
          <div class="field"><label>Display</label><input class="input" name="display" list="st-fonts" spellcheck="false" autocomplete="off"></div>
          <div class="field"><label>Body</label><input class="input" name="body" list="st-fonts" spellcheck="false" autocomplete="off" placeholder="Same as display"></div>
          <div class="field"><label>Mono</label><input class="input" name="mono" list="st-fonts" spellcheck="false" autocomplete="off" placeholder="Not set"></div>
        </div>
        <div class="st-type-err field-error"></div>
      </section>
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
          <div class="field"><label>Horizontal margin <span class="st-unset" data-for="x"></span></label><div class="st-sx"></div></div>
          <div class="field"><label>Vertical margin <span class="st-unset" data-for="y"></span></label><div class="st-sy"></div></div>
        </div>
      </section>
    </div>
    <aside class="st-side">
      <div class="st-card">
        <div class="stc-title"></div>
        <div class="stc-body"></div>
        <div class="stc-mono"></div>
        <div class="stc-rule"></div>
        <div class="stc-strip"></div>
      </div>
      <div class="st-caption"></div>
    </aside>
  </div>
  <datalist id="st-fonts"></datalist>
</div>`);
    slot.appendChild(root);

    const emptyHost = q(root, '.st-empty');
    const grid = q(root, '.st-grid');
    const serverErr = q(root, '.st-server');
    const paletteHost = q(root, '.st-palette');
    const addKey = q<HTMLInputElement>(root, '.st-add input');
    const err = q(root, '.st-err');
    const typeErr = q(root, '.st-type-err');
    const fontsDl = q(root, '#st-fonts');
    const displayIn = q<HTMLInputElement>(root, 'input[name=display]');
    const bodyIn = q<HTMLInputElement>(root, 'input[name=body]');
    const monoIn = q<HTMLInputElement>(root, 'input[name=mono]');
    const card = q(root, '.st-card');
    const strip = q(root, '.stc-strip');
    const caption = q(root, '.st-caption');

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
      const row = el(`<div class="st-prow"><div class="st-pfield"></div><span class="st-pkey mono"></span><span class="st-preq"></span><button type="button" class="icon-btn" aria-label="Remove colour">${ic('trash', 16)}</button></div>`);
      const cf = colorField((hex) => setColour(key, hex));
      q(row, '.st-pfield').appendChild(cf.el);
      fields.set(row, cf);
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
          setText(q(n, '.st-preq'), required ? (hex ? 'required' : 'needed') : '');
          setHidden(q(n, 'button'), required);
        },
      });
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

    const registered = new Set<string>();
    const pendingFaces = new Map<string, number>();
    let fontKit = '';
    const paintPending = (): void => setClass(card, 'is-fonts-pending', (pendingFaces.get(fontKit) ?? 0) > 0);
    function registerFonts(kit: Kit): void {
      fontKit = kit.id;
      for (const a of kit.assets as Asset[]) {
        if (a.kind !== 'font' || !FONT_FILE.test(a.path) || a.missing) continue;
        const tag = `${kit.id}:${a.id}:${a.sha256 ?? ''}`;
        if (registered.has(tag)) continue;
        registered.add(tag);
        const url = `/api/kits/${encodeURIComponent(kit.id)}/asset/${encodeURIComponent(a.id)}/file?v=${(a.sha256 ?? '').slice(0, 12)}`;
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

    function renderCard(kit: Kit, s: Style): void {
      const p = s.palette;
      const text = p.text ?? '#f4f4f6';
      setStyleVar(card, '--c-void', p.void ?? '#050506');
      setStyleVar(card, '--c-text', text);
      setStyleVar(card, '--c-accent', p.accent ?? '#ff4f7a');
      setStyleVar(card, '--c-dim', p.dim ?? text);
      setStyleVar(card, '--f-display', `${quoteFamily(s.type.display || 'Inter')}, var(--font-ui)`);
      setStyleVar(card, '--f-body', `${quoteFamily(s.type.body || s.type.display || 'Inter')}, var(--font-ui)`);
      setStyleVar(card, '--f-mono', `${quoteFamily(s.type.mono || 'JetBrains Mono')}, var(--font-mono)`);
      setText(q(card, '.stc-title'), kit.info.product.name || kit.name);
      setText(q(card, '.stc-body'), kit.info.product.tagline || 'A line of body copy in the body face.');
      setText(q(card, '.stc-mono'), kit.info.product.url || kit.info.product.repository || 'v1.0.0  0123456789');
      patchList(strip, Object.entries(p), {
        key: ([k]) => k,
        create: () => el('<i class="stc-sw"></i>'),
        update: (n, [k, v]) => {
          setStyleVar(n, '--sw', v);
          setTitle(n, `${k} ${v}`);
        },
      });
      setText(caption, `${s.type.display || 'Inter'} for titles, ${s.type.body || s.type.display || 'Inter'} for text, ${s.type.mono || 'JetBrains Mono'} for code`);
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
      renderCard(kit, s);
    }

    const offs = [
      ctx.store.events.on('kit', render),
      ctx.store.events.on('error', (e) => {
        if (e.scope === 'kit style') setText(serverErr, e.message);
      }),
    ];
    render();
    return { shown: render, dispose: () => offs.forEach((off) => off()) };
  },
};

export default descriptor;
