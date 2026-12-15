import '../styles/assistant.css';
import { activeProvider, failure, heldProviders, listModels, saveKey, saveProviders, watchProviders, type Provider, type ProvidersView } from '../engine/providers';
import { el, escapeHtml, q, setClass, setHidden, setText, setValue } from './dom';
import { t } from './i18n';
import type { toast as Toast } from './toast';
import { switchControl } from './widgets';

const row = (label: string, control: string, key: string): string =>
  `<label class="fp-prefs-row" data-automation-id="preferences.${key}"><span class="fp-prefs-label">${escapeHtml(t(label))}</span><span class="fp-prefs-ctl">${control}</span></label>`;

const input = (key: string, label: string, kind = 'text', more = ''): string =>
  `<input class="input" type="${kind}" spellcheck="false" autocomplete="off" data-pv="${key}" aria-label="${escapeHtml(t(label))}"${more}>`;

export interface ProvidersParts { assistant: HTMLElement[]; provider: HTMLElement }

export function providersParts(toast: typeof Toast): ProvidersParts {
  const sw = switchControl((on) => void run(() => saveProviders({ assistant: { enabled: on } })), t('Turn the Assistant on'));
  const onRow = el(row('Turn the Assistant on', '', 'assistant'));
  q(onRow, '.fp-prefs-ctl').appendChild(sw.el);
  const onNote = el('<p class="fp-prefs-note"></p>');
  setText(onNote, t('The Assistant is a tab in the terminal dock (View, Assistant). You ask it in words and it runs FormPromo\'s own commands, the ones its menus run, where you see each one happen. It is off until you turn it on here, and it uses the provider below.'));
  const host = el(`<div class="fp-pv">
${row('Provider', `<select class="select" data-pv="active" aria-label="${escapeHtml(t('Provider'))}"></select>`, 'provider')}
<div data-row="name">${row('Name', input('name', 'Provider name'), 'providerName')}</div>
${row('Address', input('base', 'Provider address'), 'providerAddress')}
${row('Model', input('model', 'Model', 'text', ' list="fp-pv-models"'), 'providerModel')}
<datalist id="fp-pv-models"></datalist>
<div class="fp-pv-run"><span class="fp-prefs-note" data-note="models">&nbsp;</span><button class="btn fp-prefs-btn" type="button" data-act="models">${escapeHtml(t('List Models'))}</button></div>
${row('Key', input('key', 'Key', 'password', ` placeholder="${escapeHtml(t('Paste a key'))}"`), 'providerKey')}
<div class="fp-pv-run"><span class="fp-prefs-note" data-note="key">&nbsp;</span><span class="fp-prefs-btns"><button class="btn fp-prefs-btn" type="button" data-act="key">${escapeHtml(t('Save Key'))}</button><button class="btn fp-prefs-btn" type="button" data-act="clear">${escapeHtml(t('Clear'))}</button></span></div>
<div class="fp-prefs-btns"><button class="btn fp-prefs-btn" type="button" data-act="add">${escapeHtml(t('Add Your Own Provider'))}</button><button class="btn fp-prefs-btn" type="button" data-act="remove">${escapeHtml(t('Remove This Provider'))}</button></div>
<p class="fp-prefs-note" data-note="kept">&nbsp;</p>
<p class="fp-prefs-note">${escapeHtml(t('OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama and LM Studio are ready to use; your own is any OpenAI-compatible address, with a key and a model typed or picked from its list. Ollama and LM Studio run on this computer or your network and usually need no key.'))}</p>
</div>`);
  const pick = <T extends HTMLElement>(sel: string): T => q<T>(host, sel);
  const active = pick<HTMLSelectElement>('[data-pv="active"]');
  const name = pick<HTMLInputElement>('[data-pv="name"]');
  const nameRow = pick('[data-row="name"]');
  const base = pick<HTMLInputElement>('[data-pv="base"]');
  const model = pick<HTMLInputElement>('[data-pv="model"]');
  const models = pick<HTMLDataListElement>('datalist');
  const key = pick<HTMLInputElement>('[data-pv="key"]');
  const keyNote = pick('[data-note="key"]');
  const modelsNote = pick('[data-note="models"]');
  const kept = pick('[data-note="kept"]');
  const remove = pick<HTMLButtonElement>('[data-act="remove"]');
  let view: ProvidersView | null = null;

  const current = (): Provider | undefined => (view ? activeProvider(view) : undefined);

  const paint = (v: ProvidersView): void => {
    view = v;
    const ids = v.providers.list.map((p) => `${p.id}=${p.name}`).join('|');
    if (active.dataset.ids !== ids) {
      active.dataset.ids = ids;
      active.innerHTML = v.providers.list.map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('');
    }
    setValue(active, v.providers.active);
    sw.set(v.assistant.enabled);
    setText(kept, v.kept);
    const p = activeProvider(v);
    if (!p) return;
    const local = p.kind === 'custom' || !!v.presets.find((x) => x.id === p.id)?.local;
    setValue(base, p.base_url);
    if (base.readOnly === local) base.readOnly = !local;
    setClass(base, 'is-readonly', !local);
    setValue(model, p.model);
    setValue(name, p.name);
    setHidden(nameRow, p.kind !== 'custom');
    setHidden(remove, p.kind !== 'custom');
    const k = v.keys.find((x) => x.id === p.id);
    setText(keyNote, k?.error ? k.error
      : k?.present ? t('A key is kept{end}. It is sent only to {address}.').replace('{end}', k.last4 ? t(', ending {last4}').replace('{last4}', k.last4) : '').replace('{address}', p.base_url || t('this provider'))
        : local ? t('No key: a server on your computer or network usually needs none.') : t('No key yet. Paste it here and press Save Key.'));
  };

  const run = async (step: () => Promise<ProvidersView>): Promise<void> => {
    try {
      paint(await step());
    } catch (err) {
      toast(failure(err), 'error');
      const was = heldProviders();
      if (was) paint(was);
    }
  };

  const change = (patch: Partial<ProvidersView['providers']>): Promise<void> => {
    const v = view;
    return v ? run(() => saveProviders({ providers: { ...v.providers, ...patch } })) : Promise.resolve();
  };

  const edit = (patch: Partial<Provider>): Promise<void> => {
    const v = view;
    const p = current();
    return v && p ? change({ list: v.providers.list.map((x) => (x.id === p.id ? { ...x, ...patch } : x)) }) : Promise.resolve();
  };

  active.addEventListener('change', () => {
    setText(modelsNote, ' ');
    models.replaceChildren();
    void change({ active: active.value });
  });
  name.addEventListener('change', () => void edit({ name: name.value.trim() }));
  base.addEventListener('change', () => void edit({ base_url: base.value.trim() }));
  model.addEventListener('change', () => void edit({ model: model.value.trim() }));
  host.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
    const p = current();
    const v = view;
    if (!b || !p || !v) return;
    const act = b.dataset.act;
    if (act === 'key' || act === 'clear') {
      const given = act === 'key' ? key.value : '';
      if (act === 'key' && !given.trim()) return;
      void run(() => saveKey(p.id, given)).then(() => {
        key.value = '';
      });
    } else if (act === 'add') {
      let n = 1;
      while (v.providers.list.some((x) => x.id === `custom-${n}`)) n += 1;
      const id = `custom-${n}`;
      void change({ active: id, list: [...v.providers.list, { id, kind: 'custom', name: t('My provider {n}').replace('{n}', String(n)), base_url: '', model: '', key_ref: `provider:${id}` }] });
    } else if (act === 'remove' && p.kind === 'custom') {
      void saveKey(p.id, '').catch(() => undefined).then(() => change({ active: 'opencode-zen', list: v.providers.list.filter((x) => x.id !== p.id) }));
    } else if (act === 'models') {
      b.disabled = true;
      setText(modelsNote, t('Asking...'));
      listModels(p.id)
        .then((rows) => {
          models.innerHTML = rows.map((m) => `<option value="${escapeHtml(m.id)}"></option>`).join('');
          setText(modelsNote, rows.length ? t('{name} offers {count} models: pick one in Model.').replace('{name}', p.name).replace('{count}', String(rows.length)) : t('{name} listed no models; type one in Model.').replace('{name}', p.name));
          if (rows.length) model.focus();
        })
        .catch((err: unknown) => {
          setText(modelsNote, failure(err));
          toast(failure(err), 'error');
        })
        .finally(() => {
          b.disabled = false;
        });
    }
  });
  watchProviders(paint);
  return { assistant: [onRow, onNote], provider: host };
}
