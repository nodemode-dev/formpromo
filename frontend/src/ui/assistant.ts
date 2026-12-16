import '../styles/assistant.css';
import { activeProvider, askAssistant, failure, watchProviders, type ProvidersView } from '../engine/providers';
import { el, escapeHtml, q, setHidden, setText } from './dom';
import { t } from './i18n';

export interface WindowCommand { id: string; title: string; run: () => void }

const KEEP = 80;

export function mountAssistant(host: HTMLElement, commands: () => WindowCommand[], openSettings: () => void): () => void {
  const root = el(`<div class="fp-assist" data-automation-id="assistant">
    <p class="fp-assist-using" aria-live="polite">&nbsp;</p>
    <div class="fp-assist-off" hidden><p class="fp-assist-note">${escapeHtml(t("The Assistant is off. Turn it on in Preferences, Providers, then ask it here in words: it runs FormPromo's own commands, and you see each one happen in the window."))}</p><button class="btn btn-sm" type="button" data-act="prefs">${escapeHtml(t('Open Preferences, Providers'))}</button></div>
    <ol class="fp-assist-log" aria-live="polite"></ol>
    <form class="fp-assist-ask"><textarea class="input" rows="2" spellcheck="true" aria-label="${escapeHtml(t('Ask the Assistant to do something in FormPromo'))}" placeholder="${escapeHtml(t('Ask the Assistant to do something in FormPromo'))}" data-automation-id="assistant.input"></textarea><button class="btn btn-sm btn-primary" type="submit">${escapeHtml(t('Send'))}</button></form>
  </div>`);
  host.appendChild(root);
  const using = q(root, '.fp-assist-using');
  const off = q(root, '.fp-assist-off');
  const log = q(root, '.fp-assist-log');
  const form = q<HTMLFormElement>(root, '.fp-assist-ask');
  const input = q<HTMLTextAreaElement>(form, 'textarea');
  const send = q<HTMLButtonElement>(form, 'button');
  let ready = false;
  let busy = false;

  const line = (who: 'you' | 'it' | 'step' | 'error', text: string): HTMLElement => {
    const li = document.createElement('li');
    li.className = `fp-assist-line is-${who}`;
    li.textContent = text;
    log.append(li);
    while (log.children.length > KEEP) log.firstElementChild?.remove();
    log.scrollTop = log.scrollHeight;
    return li;
  };

  const paintReady = (): void => {
    if (input.disabled === ready) input.disabled = !ready;
    const closed = !ready || busy;
    if (send.disabled !== closed) send.disabled = closed;
    form.setAttribute('aria-busy', String(busy));
  };

  const paint = (v: ProvidersView): void => {
    const p = activeProvider(v);
    setHidden(off, v.assistant.enabled);
    setText(using, !p ? ' ' : p.model ? `${p.name} · ${p.model}` : t('{name} has no model chosen yet. Choose one in Preferences, Providers.').replace('{name}', p.name));
    ready = v.assistant.enabled && !!p?.model;
    paintReady();
  };

  const ask = async (question: string): Promise<void> => {
    busy = true;
    paintReady();
    line('you', question);
    const wait = line('it', t('Working...'));
    try {
      const listed = commands();
      let step = await askAssistant({ question, window: listed.map(({ id, title }) => ({ id, title })) });
      while (step.calls.length) {
        if (step.text) line('it', step.text);
        const results = step.calls.map((c) => {
          const cmd = listed.find((x) => x.id === c.command);
          const text = cmd ? (cmd.run(), t('Ran {command}.').replace('{command}', cmd.title)) : t('There is no window command {id}.').replace('{id}', c.command);
          line('step', text);
          return { id: c.id, text };
        });
        await new Promise((done) => requestAnimationFrame(done));
        step = await askAssistant({ session: step.session, results });
      }
      setText(wait, step.text || (step.stopped ? t('Stopped after the most steps one question may take; ask again to go on.') : t('Done.')));
      wait.title = `${step.provider} · ${step.model}`;
      log.append(wait);
    } catch (err) {
      setText(wait, failure(err));
      wait.className = 'fp-assist-line is-error';
    } finally {
      busy = false;
      paintReady();
    }
  };

  q(off, '[data-act="prefs"]').addEventListener('click', openSettings);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question || busy || !ready) return;
    input.value = '';
    void ask(question);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  paintReady();
  return watchProviders(paint);
}
