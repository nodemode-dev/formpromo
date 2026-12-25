import '../styles/preferences.css';
import { LICENCE_PRESETS } from '../engine/catalog';
import type { UiPrefs } from '../engine/prefs';
import type { AgentPolicy, OutputStatus } from '../engine/types';
import { dockTourAgain } from '../dock-tour';
import { VERSION } from '../version';
import { onAndroid } from './android';
import { entryKnown, setEntry } from './desktop-entry';
import { Dialog } from './dialogs';
import { el, escapeHtml, patchList, q, setAttr, setClass, setHidden, setText, setTitle, setValue } from './dom';
import { icon } from './icons';
import { t } from './i18n';
import { noticesSection } from './notices';
import type { PanelCtx } from './panel';
import { providersParts } from './providers-prefs';
import { ACCENTS, OFFERED, OWN_LOOKS, STORAGE_KEY as THEME_KEY, THEMES, readChoice, setAccent, setIntensity, setTheme } from './themes';
import { titlebarState, useDesktopTitlebar } from './titlebar';
import { UI_SCALE_EVENT, UI_SCALE_MAX, UI_SCALE_MIN, UI_SCALE_PRESETS, readScale, setScale } from './ui-scale';
import { segmented, slider, switchControl } from './widgets';
import { movable, type Mover } from './window-move';

const RAIL_KEY = 'formpromo.prefsRailCollapsed';
const SPOT_KEY = 'formpromo.dialogSpots';
const KEY_PREFIX = 'formpromo.';

export type Section = 'General' | 'Interface' | 'Workspace' | 'Outputs' | 'Plugins' | 'Providers';

const SECTIONS: Array<[Section, string]> = [['General', 'pfGeneral'], ['Interface', 'pfInterface'], ['Workspace', 'pfWorkspace'], ['Outputs', 'pfOutputs'], ['Plugins', 'pfPlugins'], ['Providers', 'key']];

const POLICY_TEXT: Record<AgentPolicy, string> = {
  ask: 'FormPromo asks before an agent outside this window uses it.',
  allowed: 'Any agent on this computer may use FormPromo without asking; changes to your templates still ask.',
  blocked: 'No agent outside this window may use FormPromo. Agents started from the Terminal panel are not affected.',
};

const slug = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export class Preferences {
  private dialog: Dialog | null = null;
  private readonly nav = el('<nav class="fp-prefs-nav" role="tablist" aria-label="Sections"></nav>');
  private readonly sections = new Map<Section, HTMLElement>();
  private readonly bodies = new Map<Section, HTMLElement>();
  private readonly tabs = new Map<Section, HTMLElement>();
  private readonly syncs: Array<() => void> = [];
  private pages!: HTMLElement;
  private shell: { frame: HTMLElement; rail: HTMLElement; port: HTMLElement; shade: SVGPathElement; line: SVGPathElement } | null = null;
  private current: Section | '' = '';
  private spyRaf = 0;
  private wireRaf = 0;
  private spyMuted = 0;
  private wireD = '';
  private portY = -1;
  private mover: Mover | null = null;
  showDockTour: (() => boolean) | null = null;

  constructor(private readonly ctx: PanelCtx) {}

  get isOpen(): boolean {
    return !!this.dialog?.isOpen;
  }

  open(section: Section = 'General'): void {
    if (!this.dialog) this.build();
    const d = this.dialog as Dialog;
    for (const s of this.syncs) s();
    d.open(this.tabs.get((this.current || section) as Section) ?? null);
    this.expanded(true);
    this.mover?.place();
    this.markSection(section);
    this.queueWire();
    if (section !== 'General') this.scrollToSection(section, 'auto');
    else this.pages.scrollTop = 0;
  }

  close(): void {
    this.dialog?.close();
  }

  private build(): void {
    const d = new Dialog('Preferences', 840);
    d.scrim.dataset.automationId = 'preferences';
    const box = el('<div class="fp-prefs"><div class="fp-prefs-pages"></div></div>');
    d.body.appendChild(box);
    this.pages = q(box, '.fp-prefs-pages');
    for (const [name, ic] of SECTIONS) this.addSection(name, ic);
    this.fillGeneral();
    this.fillInterface();
    this.fillWorkspace();
    this.fillOutputs();
    this.fillPlugins();
    this.fillProviders();
    const done = d.button('Done', 'primary', () => d.close());
    done.dataset.automationId = 'preferences.done';
    this.dialog = d;
    this.buildShell(d);
  }

  private addSection(name: Section, ic: string): void {
    const tab = el<HTMLButtonElement>(`<button class="fp-prefs-railtab" type="button" role="tab" aria-selected="false"><span class="fp-prefs-tabicon">${icon(ic, 18)}</span><span class="fp-prefs-tablabel"></span></button>`);
    tab.dataset.section = name;
    tab.dataset.automationId = `preferences.${slug(name)}`;
    setText(q(tab, '.fp-prefs-tablabel'), name);
    tab.title = name;
    tab.addEventListener('click', () => this.showSection(name));
    this.nav.appendChild(tab);
    this.tabs.set(name, tab);
    const sec = el(`<section class="fp-prefs-sec" role="tabpanel"><button class="fp-prefs-sechead" type="button" aria-expanded="true"><span class="fp-prefs-secicon">${icon(ic, 16)}</span><span class="fp-prefs-seclabel"></span><span class="fp-prefs-chev">${icon('chevronDown', 16)}</span></button><div class="fp-prefs-secbody"></div></section>`);
    sec.dataset.section = name;
    setText(q(sec, '.fp-prefs-seclabel'), name);
    q(sec, '.fp-prefs-sechead').addEventListener('click', () => this.foldSection(name));
    this.pages.appendChild(sec);
    this.sections.set(name, sec);
    this.bodies.set(name, q(sec, '.fp-prefs-secbody'));
  }

  private group(section: Section, title: string, ...rows: HTMLElement[]): HTMLElement {
    const g = el('<section class="fp-prefs-group"><h3 class="fp-prefs-gtitle"></h3><div class="fp-prefs-rows"></div></section>');
    setText(q(g, '.fp-prefs-gtitle'), title);
    q(g, '.fp-prefs-rows').append(...rows);
    (this.bodies.get(section) as HTMLElement).appendChild(g);
    return g;
  }

  private row(label: string, control: HTMLElement, key: string): HTMLElement {
    const r = el(`<label class="fp-prefs-row" data-automation-id="preferences.${key}"><span class="fp-prefs-label"></span><span class="fp-prefs-ctl"></span></label>`);
    setText(q(r, '.fp-prefs-label'), label);
    q(r, '.fp-prefs-ctl').appendChild(control);
    return r;
  }

  private note(text: string): HTMLElement {
    const n = el('<p class="fp-prefs-note"></p>');
    setText(n, text);
    return n;
  }

  private button(label: string, key: string, run: () => void, kind = ''): HTMLButtonElement {
    const b = el<HTMLButtonElement>(`<button class="btn fp-prefs-btn${kind ? ` btn-${kind}` : ''}" type="button" data-automation-id="preferences.${key}"></button>`);
    b.textContent = label;
    b.addEventListener('click', run);
    return b;
  }

  private toggle(label: string, key: keyof UiPrefs, note?: string): HTMLElement[] {
    const sw = switchControl((on) => this.ctx.prefs.set({ [key]: on } as Partial<UiPrefs>), label);
    this.syncs.push(() => sw.set(!!this.ctx.prefs.value[key]));
    const out = [this.row(label, sw.el, String(key))];
    if (note) out.push(this.note(note));
    return out;
  }

  private textRow(label: string, key: 'licence' | 'role', list?: string): HTMLElement {
    const i = el<HTMLInputElement>(`<input class="input" type="text" spellcheck="false" autocomplete="off"${list ? ` list="${list}"` : ''}>`);
    i.addEventListener('change', () => this.ctx.prefs.set({ [key]: i.value.trim() } as Partial<UiPrefs>));
    this.syncs.push(() => setValue(i, this.ctx.prefs.value[key]));
    return this.row(label, i, key);
  }

  private fillGeneral(): void {
    this.group('General', 'Startup',
      ...this.toggle('Show Home at launch', 'autoShowHome'),
      ...this.toggle('Open on the Templates page', 'startOnTemplates', 'When this is off, the window opens on the page you were last on.'),
      ...this.toggle('Reopen the last kit and template', 'reopenLast'));
    const dl = el(`<datalist id="fp-prefs-licences">${LICENCE_PRESETS.map((l) => `<option value="${escapeHtml(l)}"></option>`).join('')}</datalist>`);
    const lic = this.group('General', 'Licence and Role', this.textRow('Licence for new files', 'licence', 'fp-prefs-licences'), this.textRow('Role for new files', 'role'), this.note('They fill in Licence and Role on the Kits page, where every added file takes them.'));
    lic.appendChild(dl);
    const roots: Array<[string, string]> = [['Workspace', 'workspace'], ['Kits', 'kits'], ['Your templates', 'templates_user'], ['Engine data', 'data'], ['Agent folder', 'agent']];
    const paths = roots.map(([label, k]) => {
      const v = el('<span class="fp-prefs-path"></span>');
      this.syncs.push(() => {
        const p = (this.ctx.store.state.boot?.roots as Record<string, string | undefined> | undefined)?.[k] ?? '';
        setText(v, p || 'Not reported by the engine');
        setTitle(v, p);
      });
      const r = el(`<div class="fp-prefs-row fp-prefs-pathrow"><span class="fp-prefs-label"></span></div>`);
      setText(q(r, '.fp-prefs-label'), label);
      r.appendChild(v);
      return r;
    });
    const ver = this.note('');
    this.syncs.push(() => {
      const b = this.ctx.store.state.boot;
      setText(ver, onAndroid() ? `formpromo v${VERSION}, engine ${b?.version || 'offline'}. ${t("Kits, templates and preferences live in the app's private storage on this device. Export a template or render a film to keep a copy elsewhere.")}` : `formpromo v${VERSION}, engine ${b?.version || 'offline'}. These preferences stay in this window's web view; kits, templates and agent approvals live in the folders above.${b?.roots.data_source === 'env' ? ' The engine data folder is set by FORMPROMO_DATA_DIR.' : ''}`);
    });
    this.group('General', 'Settings Storage', ...(onAndroid() ? [] : paths), ver);
    const entry = switchControl((on) => void setEntry(on).then((st) => entry.set(!!st?.enabled)), 'Add to the applications menu (AppImage)');
    const menuGroup = this.group('General', 'Applications Menu', this.row('Add to the applications menu (AppImage)', entry.el, 'desktopEntry'), this.note('The AppImage adds FormPromo to your applications menu, with its icon, when it starts. Turning this off removes the entry and keeps it off.'));
    this.syncs.push(() => {
      const st = entryKnown();
      setHidden(menuGroup, !st?.appimage);
      entry.set(!!st?.enabled);
    });
    this.group('General', 'About', this.note('FormPromo is GPL-3.0-only. LICENSES.md and NOTICE.md beside the app list what it includes and why; the full licence texts of everything it ships are below and in THIRD-PARTY-NOTICES.txt.'), noticesSection());
    const reset = this.button('Reset All Preferences...', 'resetAll', () => void this.resetAll(), 'danger');
    reset.classList.add('fp-prefs-reset');
    this.group('General', 'Reset', reset, this.note('Clears the theme, accent, Home and startup choices, remembered selection and every other setting this window keeps. Kits, templates and the engine\'s agent approvals are not touched.'));
  }

  private async resetAll(): Promise<void> {
    this.close();
    const ok = await this.ctx.dialogs.confirm({ title: 'Reset all preferences?', text: 'The theme, accent and every setting kept in this window go back to how formpromo comes. Your kits and templates are kept. formpromo reloads.', ok: 'Reset', danger: true });
    if (!ok) return;
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith(KEY_PREFIX) || k === THEME_KEY) localStorage.removeItem(k);
    } catch {
      return;
    }
    await setScale(1).catch(() => 1);
    location.reload();
  }

  private fillInterface(): void {
    const grid = el('<div class="fp-prefs-themes"></div>');
    const looks = el('<div class="fp-prefs-themes"></div>');
    const chips = new Map<string, HTMLElement>();
    for (const id of [...OFFERED, ...OWN_LOOKS]) {
      const th = THEMES[id];
      const b = el<HTMLButtonElement>(`<button class="fp-theme-chip" type="button" data-automation-id="preferences.theme.${id}"><span class="fp-theme-sw" style="background:${th.vars['--bg-secondary']}"></span><span class="fp-theme-name"></span></button>`);
      setText(q(b, '.fp-theme-name'), th.label);
      b.addEventListener('click', () => {
        setTheme(id);
        for (const [cid, x] of chips) setClass(x, 'is-active', cid === id);
      });
      chips.set(id, b);
      (OWN_LOOKS.includes(id) ? looks : grid).appendChild(b);
    }
    const swatches = el(`<span class="fp-prefs-accents" role="group" aria-label="Accent">${ACCENTS.map((c) => `<button type="button" class="fp-accent" data-c="${c}" title="${c}" aria-label="Accent ${c}" style="--swatch:${c}"></button>`).join('')}<input type="color" class="fp-color" aria-label="Custom accent"></span>`);
    const custom = q<HTMLInputElement>(swatches, '.fp-color');
    const mark = (c: string): void => {
      for (const b of Array.from(swatches.querySelectorAll<HTMLElement>('.fp-accent'))) setClass(b, 'is-active', b.dataset.c === c.toLowerCase());
      setValue(custom, c);
    };
    swatches.addEventListener('click', (e) => {
      const c = (e.target as HTMLElement).closest<HTMLElement>('.fp-accent')?.dataset.c;
      if (!c) return;
      setAccent(c);
      mark(c);
    });
    custom.addEventListener('input', () => {
      setAccent(custom.value);
      mark(custom.value);
    });
    const strength = slider({ min: 0, max: 1.5, step: 0.05, decimals: 2 }, (v) => setIntensity(v));
    this.syncs.push(() => {
      const c = readChoice();
      for (const [cid, x] of chips) setClass(x, 'is-active', cid === c.theme);
      mark(c.accentColor);
      strength.set(c.intensity ?? 1);
    });
    this.group('Interface', 'Theme', grid, el('<h4 class="fp-prefs-looks">More looks</h4>'), looks, this.row('Accent', swatches, 'accent'), this.row('Accent strength', strength.el, 'intensity'), this.note('Themes and accents are the Form family\'s; formpromo keeps its own choice.'));
    const sizes = segmented<string>(UI_SCALE_PRESETS.map((v) => ({ value: String(v), label: `${Math.round(v * 100)}%` })), (v) => void setScale(Number(v)), 'Interface size');
    const customScale = el<HTMLInputElement>(`<input class="input fp-prefs-scale" type="number" min="${UI_SCALE_MIN * 100}" max="${UI_SCALE_MAX * 100}" step="5" aria-label="Custom interface size in percent">`);
    customScale.addEventListener('change', () => {
      const n = Number(customScale.value);
      if (customScale.value !== '' && Number.isFinite(n)) void setScale(n / 100);
    });
    const showScale = (scale: number): void => {
      sizes.set(String(scale));
      setValue(customScale, String(Math.round(scale * 100)));
    };
    this.syncs.push(() => showScale(readScale()));
    document.addEventListener(UI_SCALE_EVENT, (e) => showScale((e as CustomEvent<{ scale: number }>).detail.scale));
    this.group('Interface', 'Interface Size', this.row('Interface size', sizes.el, 'uiScale'), this.row('Custom (%)', customScale, 'uiScaleCustom'), this.note('Makes the whole window larger or smaller, from 50 to 200%. Ctrl or Cmd with + and - change it, and 0 goes back to 100%.'));
    this.group('Interface', 'Motion', ...this.toggle('Reduce motion', 'reduceMotion', 'Turns off the window\'s transitions. The films you render are not changed.'));
    const bar = switchControl((on) => {
      void useDesktopTitlebar(on).then((st) => bar.set(!!st?.desktop), (e: unknown) => {
        bar.set(!on);
        this.ctx.toast(e instanceof Error ? e.message : String(e), 'error');
      });
    }, t("Use the desktop's titlebar"));
    const barGroup = this.group('Interface', t('Window'), this.row(t("Use the desktop's titlebar"), bar.el, 'desktopTitlebar'), this.note(t("On, the desktop draws FormPromo's titlebar with its own buttons, and File, Edit, View, Window and Help sit in a row of their own under it. Off, FormPromo draws one titlebar with the menus, the title and its own minimise, maximise and close.")));
    setHidden(barGroup, true);
    this.syncs.push(() => void titlebarState().then((st) => {
      setHidden(barGroup, !st?.setting);
      bar.set(!!st?.desktop);
    }));
  }

  private fillWorkspace(): void {
    const open = switchControl((on) => {
      if (on !== this.ctx.prefs.value.dock.open) this.ctx.go('terminal');
    }, 'Terminal open');
    this.syncs.push(() => open.set(this.ctx.prefs.value.dock.open));
    this.ctx.prefs.events.on('change', (p) => open.set(p.dock.open));
    this.group('Workspace', 'Terminal', this.row('Terminal open', open.el, 'dockOpen'), this.note('The terminal stays as you leave it, open or closed, at the next start. Ctrl or Cmd J opens and closes it; drag its top edge to resize.'));
    const tourNote = this.note('The short tour shows once, the first time the agent dock opens.');
    const tour = this.button('Show agent dock tour again', 'dockTour', () => void dockTourAgain().then(() => {
      if (this.showDockTour?.()) this.close();
      else setText(tourNote, 'The tour starts the next time you open the agent dock.');
    }));
    this.group('Workspace', 'Agent dock tour', tour, tourNote);
    const forget = this.button('Forget the remembered kit and template', 'forgetSelection', () => {
      this.ctx.prefs.set({ kitId: null, templateId: null, recentKits: [], selection: { cut: null, aspect: null, track: null } });
      this.ctx.toast('The remembered kit, template and recent kits are cleared', 'info');
    });
    this.group('Workspace', 'Remembered selection', forget, this.note('formpromo remembers the last kit, template, cut, aspect and track, and the kits you opened lately for Home. This clears them; the kits stay.'));
  }

  private fillOutputs(): void {
    const go = this.button('Open the Outputs page', 'openOutputs', () => {
      this.close();
      this.ctx.go('outputs');
    });
    this.group('Outputs', 'Output options', this.note('Each output keeps its own options beside its button on the Outputs page: motion blur and sound design for the film, the output folder for every host, and FormEncoder\'s presets, aspects and time limit. They are remembered for the next start.'), go);
  }

  private fillPlugins(): void {
    const seg = segmented<AgentPolicy>([
      { value: 'ask', label: 'Ask' },
      { value: 'allowed', label: 'Allowed' },
      { value: 'blocked', label: 'Blocked' },
    ], (v) => {
      seg.set(v);
      void this.ctx.store.setPolicy(v).catch((e: unknown) => this.ctx.toast(e instanceof Error ? e.message : String(e), 'error'));
    }, 'Agent policy');
    const policyNote = this.note('');
    const forget = this.button('Forget the tools allowed always', 'forgetAgents', () => void this.ctx.store.forgetAgents().then(() => this.ctx.toast('Tools allowed always are forgotten', 'info'), (e: unknown) => this.ctx.toast(e instanceof Error ? e.message : String(e), 'error')));
    const page = this.button('Open the Agents page', 'openAgents', () => {
      this.close();
      this.ctx.go('agents');
    });
    const btns = el('<div class="fp-prefs-btns"></div>');
    btns.append(forget, page);
    const syncPolicy = (): void => {
      const a = this.ctx.store.state.agents;
      seg.set(a.policy);
      seg.enable(a.forced ? [] : null);
      setText(policyNote, a.forced ? 'The policy is set by FORMPROMO_AGENTS when the engine starts, so it cannot be changed here.' : POLICY_TEXT[a.policy] ?? '');
      setAttr(forget, 'disabled', a.remembered.length || a.session?.length ? null : '');
    };
    this.syncs.push(syncPolicy);
    this.ctx.store.events.on('agents', syncPolicy);
    this.group('Plugins', 'Outside Agents', this.row('Agent access', seg.el, 'policy'), policyNote, btns);
    const list = el('<div class="fp-prefs-apps"></div>');
    const syncApps = (): void => {
      const rows = this.ctx.store.state.outputs.filter((o) => o.name === 'formcut' || o.name === 'formvfx' || o.name === 'formencoder');
      patchList(list, rows, {
        key: (o) => o.name,
        create: () => el('<div class="fp-prefs-row fp-prefs-app"><span class="fp-prefs-label"></span><span class="fp-prefs-appstate"><i class="fp-prefs-dot"></i><span></span></span></div>'),
        update: (n, o: OutputStatus) => {
          setText(q(n, '.fp-prefs-label'), o.label);
          const state = o.running ? 'up' : o.available ? 'found' : 'missing';
          setAttr(q(n, '.fp-prefs-appstate'), 'data-state', state);
          setText(q(n, '.fp-prefs-appstate span'), o.running ? `Running${o.version ? `, ${o.version}` : ''}` : o.available ? `Installed${o.found ? ` at ${o.found}` : ''}` : o.reason || 'Not found');
        },
      });
      setHidden(list, rows.length === 0);
    };
    this.syncs.push(syncApps);
    this.ctx.store.events.on('outputs', syncApps);
    this.group('Plugins', 'Connected Apps', list, this.note('FormCut, FormVFX and FormEncoder are found on this computer, or where FORMCUT_URL, FORMVFX_URL and FORMENCODER_URL point when the engine starts. The Outputs page starts them and shows what each one needs.'));
  }

  private fillProviders(): void {
    const parts = providersParts(this.ctx.toast);
    this.group('Providers', t('Assistant'), ...parts.assistant);
    this.group('Providers', t('Language Model Provider'), parts.provider);
  }

  private buildShell(d: Dialog): void {
    const frame = d.box;
    frame.classList.add('fp-prefs-dlg');
    d.head.prepend(el(`<span class="fp-prefs-headicon">${icon('settings', 16)}</span>`));
    let collapsed = false;
    try {
      collapsed = localStorage.getItem(RAIL_KEY) === '1';
    } catch {
      collapsed = false;
    }
    const fold = el<HTMLButtonElement>(`<button class="fp-prefs-fold" type="button">${icon('pfFold', 16)}</button>`);
    const paintRail = (): void => {
      setClass(frame, 'is-rail-collapsed', collapsed);
      const label = collapsed ? 'Expand tabs' : 'Collapse tabs';
      setTitle(fold, label);
      setAttr(fold, 'aria-label', label);
      setAttr(fold, 'aria-expanded', String(!collapsed));
    };
    fold.addEventListener('click', () => {
      collapsed = !collapsed;
      try {
        localStorage.setItem(RAIL_KEY, collapsed ? '1' : '0');
      } catch {
        return paintRail();
      }
      paintRail();
      this.queueWire();
    });
    paintRail();
    const rail = el('<div class="fp-prefs-rail"></div>');
    rail.append(this.nav, fold);
    const wire = el<HTMLElement>('<svg class="fp-prefs-wire" aria-hidden="true"><path class="fp-prefs-wire-shade"></path><path class="fp-prefs-wire-line"></path></svg>');
    const port = el('<span class="fp-prefs-port" aria-hidden="true"></span>');
    frame.append(rail, wire, port);
    this.shell = { frame, rail, port, shade: q<SVGPathElement>(wire, '.fp-prefs-wire-shade'), line: q<SVGPathElement>(wire, '.fp-prefs-wire-line') };
    this.mover = movable(frame, d.head, SPOT_KEY);
    this.nav.addEventListener('keydown', (e) => this.railKey(e));
    d.scrim.addEventListener('keydown', (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.key !== ',') return;
      e.preventDefault();
      d.close();
    });
    d.onClose = () => this.expanded(false);
    this.pages.addEventListener('scroll', () => this.queueSpy(), { passive: true });
    new ResizeObserver(() => this.queueWire()).observe(frame);
    window.addEventListener('resize', () => this.queueWire());
  }

  private expanded(on: boolean): void {
    for (const b of document.querySelectorAll('[data-prefs-open]')) b.setAttribute('aria-expanded', String(on));
  }

  private railKey(e: KeyboardEvent): void {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const names = SECTIONS.map(([name]) => name);
    const at = names.indexOf(this.current as Section);
    const next = names[e.key === 'Home' ? 0 : e.key === 'End' ? names.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : names.length - 1)) % names.length];
    this.showSection(next);
    this.tabs.get(next)?.focus();
  }

  private showSection(name: Section): void {
    if (!this.sections.has(name)) return;
    this.markSection(name);
    this.scrollToSection(name, 'smooth');
  }

  private markSection(name: Section): void {
    if (this.current === name) return;
    this.current = name;
    for (const [n, sec] of this.sections) setClass(sec, 'is-current', n === name);
    for (const [n, tab] of this.tabs) {
      setClass(tab, 'is-active', n === name);
      setAttr(tab, 'aria-selected', String(n === name));
      setAttr(tab, 'tabindex', n === name ? '0' : '-1');
    }
    this.queueWire();
  }

  private scrollToSection(name: Section, behavior: ScrollBehavior): void {
    const sec = this.sections.get(name);
    if (!sec) return;
    if (sec.classList.contains('is-folded')) this.foldSection(name);
    const top = sec.getBoundingClientRect().top - this.pages.getBoundingClientRect().top + this.pages.scrollTop - 12;
    this.spyMuted = performance.now() + 700;
    this.pages.scrollTo({ top, behavior: document.documentElement.classList.contains('reduce-motion') ? 'auto' : behavior });
  }

  private foldSection(name: Section): void {
    const sec = this.sections.get(name);
    if (!sec) return;
    const folded = !sec.classList.contains('is-folded');
    setClass(sec, 'is-folded', folded);
    setHidden(this.bodies.get(name) as HTMLElement, folded);
    setAttr(q(sec, '.fp-prefs-sechead'), 'aria-expanded', String(!folded));
    this.queueWire();
    this.queueSpy();
  }

  private queueSpy(): void {
    if (this.spyRaf) return;
    this.spyRaf = requestAnimationFrame(() => {
      this.spyRaf = 0;
      const pages = this.pages;
      if (!pages.clientHeight || performance.now() < this.spyMuted) return;
      const edge = pages.getBoundingClientRect().top + 24;
      const shown = Array.from(this.sections);
      let best: Section | '' = '';
      let bestD = Infinity;
      if (pages.scrollHeight > pages.clientHeight + 4 && pages.scrollTop + pages.clientHeight >= pages.scrollHeight - 2) best = shown[shown.length - 1]?.[0] ?? '';
      else {
        for (const [n, sec] of shown) {
          const top = sec.getBoundingClientRect().top;
          const dd = top <= edge ? edge - top : top - edge + 100000;
          if (dd < bestD) {
            bestD = dd;
            best = n;
          }
        }
      }
      if (best) this.markSection(best);
    });
  }

  private queueWire(): void {
    if (this.wireRaf) return;
    this.wireRaf = requestAnimationFrame(() => {
      this.wireRaf = 0;
      this.drawWire();
    });
  }

  private drawWire(): void {
    const s = this.shell;
    if (!s || !this.dialog?.isOpen) return;
    const F = s.frame.getBoundingClientRect();
    const tab = this.nav.querySelector<HTMLElement>('.fp-prefs-railtab.is-active');
    const head = this.dialog.head;
    if (!F.width || !tab) return;
    const N = this.nav.getBoundingClientRect();
    let T = tab.getBoundingClientRect();
    if (T.top < N.top || T.bottom > N.bottom) {
      this.nav.scrollTop += T.top < N.top ? T.top - N.top - 6 : T.bottom - N.bottom + 6;
      T = tab.getBoundingClientRect();
    }
    const R = s.rail.getBoundingClientRect();
    const H = head.getBoundingClientRect();
    const portY = Math.round(H.bottom - F.top);
    const sx = Math.round(T.right - F.left);
    const ty = Math.round(T.top - F.top + T.height / 2);
    const rr = R.right - F.left;
    const trunk = Math.round(rr - rr * 0.45);
    const dy = portY - ty;
    const r = 10;
    const dir = dy > 0 ? 1 : -1;
    const d = Math.abs(dy) < 2 * r ? `M ${sx} ${ty} H ${trunk} V ${portY} H -7` : `M ${sx} ${ty} H ${trunk - r} a ${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${r} ${dir * r} V ${portY - dir * r} a ${r} ${r} 0 0 ${dir > 0 ? 0 : 1} ${r} ${dir * r} H -7`;
    if (d !== this.wireD) {
      this.wireD = d;
      s.shade.setAttribute('d', d);
      s.line.setAttribute('d', d);
    }
    if (portY !== this.portY) {
      this.portY = portY;
      s.port.style.transform = `translateY(${portY}px)`;
    }
  }
}
