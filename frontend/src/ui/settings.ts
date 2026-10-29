import '../styles/settings.css';
import { el, escapeHtml, q, qa, setClass } from './dom';
import { isTauriMac, menusInWindow, setMenusInWindow } from './native-menu';
import type { PanelCtx } from './panel';
import { ACCENTS, THEMES, readChoice, setAccent, setIntensity, setTheme } from './themes';
import { slider, switchControl } from './widgets';

function themeOptions(light: boolean): string {
  return Object.entries(THEMES).filter(([, t]) => !!t.light === light).map(([id, t]) => `<option value="${escapeHtml(id)}">${escapeHtml(t.label)}</option>`).join('');
}

export async function openSettings(ctx: PanelCtx): Promise<void> {
  const choice = readChoice();
  const body = el(`<div class="st">
<label class="st-row"><span class="st-text"><b>Show Home at launch</b><span>When no kit is open, the window starts on Home.</span></span><span class="st-sw st-home"></span></label>
<label class="st-row"><span class="st-text"><b>Open on the Templates page</b><span>When this is off, the window opens on the page you were last on.</span></span><span class="st-sw st-tpl"></span></label>
<label class="st-row"><span class="st-text"><b>Theme</b><span>The window's surfaces and text, shared with the Form family.</span></span><select class="select st-theme" aria-label="Theme"><optgroup label="Dark">${themeOptions(false)}</optgroup><optgroup label="Light">${themeOptions(true)}</optgroup></select></label>
<div class="st-row"><span class="st-text"><b>Accent</b><span>Buttons, selection and focus.</span></span><span class="st-accents" role="group" aria-label="Accent">${ACCENTS.map((c) => `<button type="button" class="st-accent" data-c="${c}" title="${c}" aria-label="Accent ${c}" style="--swatch:${c}"></button>`).join('')}</span></div>
<div class="st-row"><span class="st-text"><b>Accent strength</b><span>How strongly the accent tints what it marks.</span></span><span class="st-int"></span></div>
${isTauriMac() ? '<label class="st-row"><span class="st-text"><b>Menus in the window</b><span>Keep the menus in the title bar instead of the macOS menu bar, from the next start.</span></span><span class="st-sw st-menus"></span></label>' : ''}
</div>`);
  const menusSlot = body.querySelector<HTMLElement>('.st-menus');
  if (menusSlot) {
    const menus = switchControl((on) => {
      setMenusInWindow(on);
      ctx.toast(on ? 'The menus stay in the window from the next start.' : 'The menus go to the menu bar from the next start.', 'info');
    }, 'Menus in the window');
    menus.set(menusInWindow());
    menusSlot.appendChild(menus.el);
  }
  const sw = switchControl((on) => ctx.prefs.set({ startOnTemplates: on }), 'Open on the Templates page');
  sw.set(ctx.prefs.value.startOnTemplates);
  q(body, '.st-tpl').appendChild(sw.el);
  const home = switchControl((on) => ctx.prefs.set({ autoShowHome: on }), 'Show Home at launch');
  home.set(ctx.prefs.value.autoShowHome);
  q(body, '.st-home').appendChild(home.el);
  const themeSel = q<HTMLSelectElement>(body, '.st-theme');
  themeSel.value = choice.theme;
  themeSel.addEventListener('change', () => setTheme(themeSel.value));
  const swatches = qa<HTMLButtonElement>(body, '.st-accent');
  const markAccent = (c: string): void => swatches.forEach((b) => setClass(b, 'is-active', b.dataset.c === c.toLowerCase()));
  markAccent(choice.accentColor);
  swatches.forEach((b) => b.addEventListener('click', () => {
    const c = b.dataset.c ?? ACCENTS[0];
    setAccent(c);
    markAccent(c);
  }));
  const strength = slider({ min: 0, max: 1.5, step: 0.05, decimals: 2 }, (v) => setIntensity(v));
  strength.set(choice.intensity ?? 1);
  q(body, '.st-int').appendChild(strength.el);
  await ctx.dialogs.show({ title: 'Settings', width: 460, body, buttons: [{ label: 'Close', value: 'ok', kind: 'primary' }] });
}
