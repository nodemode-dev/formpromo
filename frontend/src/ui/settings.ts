import '../styles/settings.css';
import { el, q } from './dom';
import type { PanelCtx } from './panel';
import { switchControl } from './widgets';

export async function openSettings(ctx: PanelCtx): Promise<void> {
  const body = el(`<div class="st">
<label class="st-row"><span class="st-text"><b>Open on the Templates page</b><span>When this is off, the window opens on the page you were last on.</span></span><span class="st-sw"></span></label>
</div>`);
  const sw = switchControl((on) => ctx.prefs.set({ startOnTemplates: on }), 'Open on the Templates page');
  sw.set(ctx.prefs.value.startOnTemplates);
  q(body, '.st-sw').appendChild(sw.el);
  await ctx.dialogs.show({ title: 'Settings', width: 460, body, buttons: [{ label: 'Close', value: 'ok', kind: 'primary' }] });
}
