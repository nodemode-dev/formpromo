import type { Store } from '../engine/store';
import { holdOverlay, trapTab } from './dialogs';
import { el, q, setHidden, setText } from './dom';
import { icon } from './icons';

export function mountConsent(store: Store): void {
  const scrim = el(`<div class="scrim" hidden><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="consent-title" tabindex="-1">
<div class="dialog-head"><span class="dialog-title" id="consent-title">An agent wants to use FormPromo</span><span class="badge consent-count" hidden></span></div>
<div class="dialog-body"><div class="consent-who"><span class="consent-icon">${icon('policyAsk', 20)}</span><div><div class="consent-client"></div><div class="consent-tool muted"></div></div></div><p class="consent-detail"></p><p class="consent-note"></p></div>
<div class="dialog-foot consent-foot"><button type="button" class="btn" data-act="decline">Decline</button><button type="button" class="btn" data-act="always">Always allow this agent</button><button type="button" class="btn" data-act="session">Allow this agent for the session</button><button type="button" class="btn btn-primary" data-act="once">Allow once</button></div>
</div></div>`);
  document.getElementById('overlay-root')?.appendChild(scrim);
  const count = q(scrim, '.consent-count');
  const client = q(scrim, '.consent-client');
  const tool = q(scrim, '.consent-tool');
  const detail = q(scrim, '.consent-detail');
  const note = q(scrim, '.consent-note');
  const sessionBtn = q<HTMLButtonElement>(scrim, '[data-act=session]');
  const alwaysBtn = q<HTMLButtonElement>(scrim, '[data-act=always]');
  let currentId: number | null = null;
  let returnFocus: HTMLElement | null = null;
  let release: (() => void) | null = null;

  const render = (): void => {
    const asks = store.state.asks;
    const ask = asks[0];
    if (!ask) {
      currentId = null;
      if (!scrim.hidden) {
        setHidden(scrim, true);
        release?.();
        release = null;
        returnFocus?.focus?.({ preventScroll: true });
        returnFocus = null;
      }
      return;
    }
    currentId = ask.id;
    setText(client, ask.client || 'An agent');
    setText(tool, `wants to run ${ask.tool}`);
    setText(detail, ask.detail && ask.detail !== ask.tool ? `It wants to ${ask.detail}.` : 'This agent has not been approved in this session yet.');
    setText(note, ask.always_asks ? 'FormPromo asks every time for this action.' : 'Declining holds off this agent for ten minutes.');
    setHidden(count, asks.length < 2);
    setText(count, `${asks.length} waiting`);
    setHidden(sessionBtn, !!ask.always_asks);
    setHidden(alwaysBtn, !!ask.always_asks);
    if (scrim.hidden) {
      returnFocus = document.activeElement as HTMLElement | null;
      release = holdOverlay();
      setHidden(scrim, false);
      q<HTMLButtonElement>(scrim, '[data-act=decline]').focus({ preventScroll: true });
    }
  };

  scrim.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (!act || currentId === null) return;
    void store.answerConsent(currentId, act !== 'decline', act === 'always' ? 'always' : act === 'session');
  });
  scrim.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Tab') trapTab(q(scrim, '.dialog'), e);
  });
  store.events.on('asks', render);
  render();
}
