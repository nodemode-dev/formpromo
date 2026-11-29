import { get } from '../engine/client';
import { el, q, setText } from './dom';

export const NOTICES_FAILED = 'The notices could not be loaded. THIRD-PARTY-NOTICES.txt beside the app holds the same text.';

export function noticesSection(load: () => Promise<string> = () => get<string>('/api/notices')): HTMLElement {
  const section = el<HTMLDetailsElement>('<details class="fp-prefs-notices" data-automation-id="preferences.notices"><summary>Third-party notices</summary><pre class="fp-prefs-notices-text" tabindex="0"></pre></details>');
  const text = q(section, '.fp-prefs-notices-text');
  let asked = false;
  section.addEventListener('toggle', () => {
    if (!section.open || asked) return;
    asked = true;
    setText(text, 'Loading the notices...');
    load()
      .then((body) => setText(text, typeof body === 'string' && body ? body : NOTICES_FAILED))
      .catch(() => {
        asked = false;
        setText(text, NOTICES_FAILED);
      });
  });
  return section;
}
