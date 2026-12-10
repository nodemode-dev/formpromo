import type { Store } from '../engine/store';
import { Dialog } from './dialogs';
import { el, q, setHidden, setText } from './dom';
import { icon } from './icons';

const SWAP_HOLD_MS = 1000;

export function mountConsent(store: Store): void {
  const d = new Dialog('An agent wants to use FormPromo', 640, { dismissable: false, role: 'alertdialog' });
  d.title.id = 'consent-title';
  d.box.setAttribute('aria-labelledby', 'consent-title');
  const count = el('<span class="badge consent-count" hidden></span>');
  d.head.appendChild(count);
  const who = el(`<div class="consent-who"><span class="consent-icon">${icon('policyAsk', 20)}</span><div><div class="consent-client"></div><div class="consent-tool muted"></div></div></div>`);
  const client = q(who, '.consent-client');
  const tool = q(who, '.consent-tool');
  const detail = el('<p class="consent-detail"></p>');
  const args = el('<pre class="consent-args"></pre>');
  const note = el('<p class="consent-note"></p>');
  d.body.append(who, detail, args, note);
  d.foot.classList.add('consent-foot');
  let currentId: number | null = null;
  const answer = (act: 'decline' | 'always' | 'once'): void => {
    if (currentId === null) return;
    void store.answerConsent(currentId, act !== 'decline', act === 'always' ? 'always' : false);
  };
  const declineBtn = d.button('Decline', '', () => answer('decline'));
  const alwaysBtn = d.button('Always allow this tool until FormPromo restarts', '', () => answer('always'));
  const onceBtn = d.button('Allow once', 'primary', () => answer('once'));
  declineBtn.dataset.act = 'decline';
  alwaysBtn.dataset.act = 'always';
  onceBtn.dataset.act = 'once';
  const buttons = [declineBtn, alwaysBtn, onceBtn];
  let hold = 0;
  const holdButtons = (): void => {
    window.clearTimeout(hold);
    for (const b of buttons) b.disabled = true;
    hold = window.setTimeout(() => {
      for (const b of buttons) b.disabled = false;
    }, SWAP_HOLD_MS);
  };

  const render = (): void => {
    const asks = store.state.asks;
    const ask = asks[0];
    if (!ask) {
      currentId = null;
      d.close();
      return;
    }
    const changed = currentId !== ask.id;
    currentId = ask.id;
    setText(client, `Outside agent: ${ask.client || 'unnamed'}`);
    setText(tool, `wants to run ${ask.tool} (the agent names itself)`);
    setText(detail, ask.detail && ask.detail !== ask.tool ? `It wants to ${ask.detail}.` : 'Nothing allows this tool for outside agents yet.');
    setText(args, typeof ask.args === 'string' ? ask.args : '');
    setHidden(args, typeof ask.args !== 'string' || !ask.args);
    setText(note, ask.always_asks ? 'FormPromo asks every time for this call.' : 'Declining holds off this tool for two minutes.');
    setHidden(count, asks.length < 2);
    setText(count, `${asks.length} waiting`);
    setHidden(alwaysBtn, !!ask.always_asks);
    const wasOpen = d.isOpen;
    d.open(declineBtn);
    if (wasOpen && changed) {
      holdButtons();
      declineBtn.focus({ preventScroll: true });
    }
  };

  store.events.on('asks', render);
  render();
}
