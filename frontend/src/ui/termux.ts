import { failure, providerAnswers } from '../engine/providers';
import { ask, bridge } from './android';
import { el, escapeHtml, q, setHidden, setText } from './dom';
import { t } from './i18n';

export const TERMUX_TAB = 'termux';

interface State { installed: boolean; permitted: boolean; answered: boolean; agents: Array<{ id: string; program: string; label: string }>; steps: string[]; note: string }

export function mountTermux(host: HTMLElement, openProviders: () => void): void {
  const root = el(`<div class="fp-termux">
<p class="fp-termux-note">${escapeHtml(t('Claude Code, Codex, OpenCode and Grok Build run on this device inside Termux. Each one Termux has gets a Start button here and opens in a Termux session; the Assistant works without Termux.'))}</p>
<p class="fp-termux-said" role="status">&nbsp;</p>
<ol class="fp-termux-steps" hidden></ol>
<div class="fp-termux-acts"><button class="btn btn-sm" type="button" data-act="allow" hidden>${escapeHtml(t('Allow Running Commands in Termux'))}</button><button class="btn btn-sm" type="button" data-act="again">${escapeHtml(t('Check Again'))}</button></div>
<ul class="fp-termux-agents"></ul>
<p class="fp-termux-note fp-termux-ollama">&nbsp;</p>
<div class="fp-termux-acts"><button class="btn btn-sm" type="button" data-act="providers">${escapeHtml(t('Providers and Ollama'))}</button></div>
</div>`);
  host.appendChild(root);
  const ollama = q(root, '.fp-termux-ollama');
  const said = q(root, '.fp-termux-said');
  const steps = q<HTMLOListElement>(root, '.fp-termux-steps');
  const allow = q<HTMLButtonElement>(root, '[data-act="allow"]');
  const list = q<HTMLUListElement>(root, '.fp-termux-agents');
  const b = bridge();
  const rows = new Map<string, HTMLLIElement>();
  q(root, '[data-act="providers"]').addEventListener('click', openProviders);

  const askOllama = (): void => {
    void providerAnswers('ollama').then(
      (r) => setText(ollama, r.answers
        ? t('Ollama answers at {address}. Choose Ollama in Preferences, Providers, and the Assistant uses its models.').replace('{address}', r.address)
        : t('No Ollama server answers at {address}. Run one in Termux on this device, or on a computer on your network, and set its address for Ollama in Preferences, Providers.').replace('{address}', r.address || t('its address'))),
      (err: unknown) => setText(ollama, failure(err)),
    );
  };

  const row = (a: State['agents'][number]): HTMLLIElement => {
    const li = document.createElement('li');
    const go = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-sm', textContent: t('Start {agent}').replace('{agent}', a.label) });
    go.addEventListener('click', () => {
      if (b) void ask((tok) => b.termuxStart(tok, a.id)).then((ok) => setText(said, ok ? t('{agent} opened in Termux.').replace('{agent}', a.label) : t('Termux did not start {agent}.').replace('{agent}', a.label)));
    });
    li.append(go);
    return li;
  };

  const paint = (st: State | null): void => {
    if (!st) {
      setText(said, b ? t('Asking Termux which agents it has.') : t('This window is not inside FormPromo for Android.'));
      return;
    }
    setText(said, !st.installed ? t('Termux is not installed. Install it from F-Droid or its GitHub releases, then Check Again.')
      : st.note || (st.answered && !st.agents.length ? t('Termux answered, and none of Claude Code, Codex, OpenCode or Grok Build is installed in it. Install one inside Termux, then Check Again.') : ' '));
    setHidden(steps, !st.installed || !st.steps.length);
    const lines = st.steps.join('\n');
    if (steps.dataset.lines !== lines) {
      steps.dataset.lines = lines;
      steps.replaceChildren(...st.steps.map((line) => Object.assign(document.createElement('li'), { textContent: line })));
    }
    setHidden(allow, !st.installed || st.permitted);
    const want = new Set(st.agents.map((a) => a.id));
    for (const [id, li] of rows) {
      if (want.has(id)) continue;
      li.remove();
      rows.delete(id);
    }
    for (const a of st.agents) {
      if (rows.has(a.id)) continue;
      const li = row(a);
      rows.set(a.id, li);
      list.append(li);
    }
  };

  const probe = (): void => {
    paint(null);
    if (!b) return;
    void ask((tok) => b.termuxProbe(tok)).then((text) => {
      try {
        paint(JSON.parse(text) as State);
      } catch {
        paint({ installed: true, permitted: true, answered: false, agents: [], steps: [], note: t('Termux did not answer the check.') });
      }
    });
  };
  allow.addEventListener('click', () => {
    if (b) void ask((tok) => b.termuxAllow(tok)).then(probe);
  });
  q(root, '[data-act="again"]').addEventListener('click', () => {
    probe();
    askOllama();
  });
  askOllama();
  probe();
}
