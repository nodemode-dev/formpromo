import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DockChatEvent, DockChatHandlers, DockChatStatus } from '@src/dock/adapter';
import { ChatPane, OwnChat } from '@src/dock/chat';
import { flush } from '../_support/PF01store';

const info = (over: Partial<DockChatStatus> = {}): DockChatStatus => ({ installed: true, version: '2.1', signedIn: true, install: 'npm i -g claude', running: false, state: 'idle', session: null, ...over });

function setup(initial: DockChatStatus | null = info(), extra: Record<string, unknown> = {}) {
  let handlers!: DockChatHandlers;
  const off = vi.fn();
  const chat = {
    status: vi.fn(async () => initial),
    send: vi.fn(async () => undefined),
    subscribe: vi.fn((h: DockChatHandlers) => {
      handlers = h;
      return off;
    }),
    start: vi.fn(async () => undefined),
    stop: vi.fn(async () => undefined),
    answer: vi.fn(async () => undefined),
    modes: ['ask', 'plan'],
    ...extra,
  };
  const host = {
    words: { app: 'AppName', noun: 'thing', example: 'e', lead: 'Lead for {noun}', start: './go' },
    t: (_k: string, e: string) => e,
    classes: { iconButton: 'i', button: 'b', primaryButton: 'p', input: 'in', select: 's', note: 'nt' },
    errors: { message: (e: unknown) => (e instanceof Error && e.message.startsWith('engine:') ? e.message : null) },
    chat,
  };
  const pane = new ChatPane(host as never);
  document.body.append(pane.root);
  const one = (sel: string): HTMLElement => pane.root.querySelector(sel) as HTMLElement;
  const all = (sel: string): HTMLElement[] => Array.from(pane.root.querySelectorAll(sel)) as HTMLElement[];
  const fire = (ev: DockChatEvent): void => handlers.event(ev);
  return { pane, chat, host, one, all, fire, handlers: () => handlers, off };
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('ChatPane status line', () => {
  it('shows the offline text with the start command when the engine cannot be reached', async () => {
    const s = setup(null);
    await s.pane.load();
    expect(s.one('.ft-chat-status').textContent).toContain('./go');
    expect(s.one('.ft-chat-empty-text').textContent).toBe(s.one('.ft-chat-status').textContent);
    expect((s.one('.ft-chat-mode') as HTMLSelectElement).disabled).toBe(true);
  });

  it('shows the install command when the program is missing', async () => {
    const s = setup(info({ installed: false, version: null, install: 'curl get-it | sh' }));
    await s.pane.load();
    expect(s.one('.ft-chat-install').hidden).toBe(false);
    expect(s.one('.ft-chat-install-cmd').textContent).toBe('curl get-it | sh');
  });

  it('hides the install box for an installed program and shows version and sign in state', async () => {
    const a = setup(info({ signedIn: true }));
    await a.pane.load();
    expect(a.one('.ft-chat-install').hidden).toBe(true);
    expect(a.one('.ft-chat-status').textContent).toContain('2.1');
    const b = setup(info({ signedIn: false }));
    await b.pane.load();
    expect(b.one('.ft-chat-status').textContent).not.toBe(a.one('.ft-chat-status').textContent);
    const c = setup(info({ signedIn: null }));
    await c.pane.load();
    expect(c.one('.ft-chat-status').textContent).not.toBe(a.one('.ft-chat-status').textContent);
    expect(c.one('.ft-chat-status').textContent).not.toBe(b.one('.ft-chat-status').textContent);
  });

  it('shows the engine refusal text, or a default when it is empty', async () => {
    const a = setup(info({ refused: 'Not for you' }));
    await a.pane.load();
    expect(a.one('.ft-chat-status').textContent).toBe('Not for you');
    const b = setup(info({ refused: '' }));
    await b.pane.load();
    expect(b.one('.ft-chat-status').textContent).toBeTruthy();
    expect(b.one('.ft-chat-status').textContent).not.toBe('');
  });

  it('uses the engine lead for the empty hint, else the app lead with its noun filled', async () => {
    const a = setup(info({ lead: 'Custom lead' }));
    await a.pane.load();
    expect(a.one('.ft-chat-empty-text').textContent).toBe('Custom lead');
    const b = setup(info());
    await b.pane.load();
    expect(b.one('.ft-chat-empty-text').textContent).toBe('Lead for thing');
  });

  it('changes the status when a conversation is running and busy', async () => {
    const s = setup(info());
    await s.pane.load();
    const idle = s.one('.ft-chat-status').textContent;
    s.fire({ type: 'state', running: true, state: 'ready', session: 's1' });
    const ready = s.one('.ft-chat-status').textContent;
    s.fire({ type: 'state', running: true, state: 'busy', session: 's1' });
    const busy = s.one('.ft-chat-status').textContent;
    expect(new Set([idle, ready, busy]).size).toBe(3);
    expect(s.pane.isBusy()).toBe(true);
    expect(s.pane.root.classList.contains('is-busy')).toBe(true);
    expect((s.one('.ft-chat-stop') as HTMLButtonElement).disabled).toBe(false);
  });

  it('loads state from the engine, marks itself loaded and offers only the engine modes', async () => {
    const s = setup(info({ running: true, state: 'busy', mode: 'plan' }));
    await s.pane.load();
    expect(s.pane.isBusy()).toBe(true);
    expect(s.pane.root.classList.contains('is-loaded')).toBe(true);
    const select = s.one('.ft-chat-mode') as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.value)).toEqual(['ask', 'plan']);
    expect(select.value).toBe('plan');
  });

  it('hides the mode and stop controls when the engine offers none', () => {
    const s = setup(info(), { modes: undefined, stop: undefined });
    expect(s.one('.ft-chat-mode').hidden).toBe(true);
    expect(s.one('.ft-chat-stop').hidden).toBe(true);
  });
});

describe('ChatPane sending', () => {
  it('refuses empty text and text while busy', async () => {
    const s = setup(info({ running: true, state: 'busy' }));
    await s.pane.load();
    await expect(s.pane.send('')).resolves.toBe(false);
    await expect(s.pane.send('hi')).resolves.toBe(false);
    expect(s.chat.send).not.toHaveBeenCalled();
  });

  it('starts a conversation with the chosen mode before the first message', async () => {
    const s = setup(info());
    await s.pane.load();
    await expect(s.pane.send('make it shorter')).resolves.toBe(true);
    expect(s.chat.start).toHaveBeenCalledWith('ask', false);
    expect(s.chat.send).toHaveBeenCalledWith('make it shorter');
  });

  it('does not restart a conversation that is already running', async () => {
    const s = setup(info({ running: true, state: 'ready' }));
    await s.pane.load();
    await s.pane.send('more');
    expect(s.chat.start).not.toHaveBeenCalled();
    expect(s.chat.send).toHaveBeenCalledWith('more');
  });

  it('starts without a mode when the engine has no modes', async () => {
    const s = setup(info(), { modes: [] });
    await s.pane.load();
    await s.pane.send('hi');
    expect(s.chat.start).toHaveBeenCalledWith(null, false);
  });

  it('returns false and shows the engine message when starting fails', async () => {
    const s = setup(info());
    s.chat.start.mockRejectedValueOnce(new Error('engine: no seat'));
    await s.pane.load();
    await expect(s.pane.send('hi')).resolves.toBe(false);
    expect(s.chat.send).not.toHaveBeenCalled();
    expect(s.one('.ft-chat-log').textContent).toContain('engine: no seat');
  });

  it('shows a default note for an error the app does not recognise', async () => {
    const s = setup(info({ running: true, state: 'ready' }));
    s.chat.send.mockRejectedValueOnce(new Error('weird internals'));
    await s.pane.load();
    await expect(s.pane.send('hi')).resolves.toBe(false);
    const log = s.one('.ft-chat-log').textContent ?? '';
    expect(log).not.toContain('weird internals');
    expect(log.length).toBeGreaterThan(0);
  });
});

describe('ChatPane stream events', () => {
  it('shows a user message with its note and hides the empty hint', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'user', text: 'hello there', note: 'sent from CLI' });
    const m = s.one('.is-user');
    expect(m.textContent).toContain('hello there');
    expect(m.querySelector('.ft-chat-msg-note')?.textContent).toBe('sent from CLI');
    expect(s.one('.ft-chat-empty').hidden).toBe(true);
  });

  it('assembles an assistant block from deltas and ignores deltas for unknown blocks', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'block', id: 'b1', kind: 'text' });
    s.fire({ type: 'block', id: 'b1', kind: 'text' });
    s.fire({ type: 'delta', id: 'b1', text: 'Hel' });
    s.fire({ type: 'delta', id: 'b1', text: 'lo' });
    s.fire({ type: 'delta', id: 'zzz', text: 'lost' });
    expect(s.all('.is-assistant')).toHaveLength(1);
    expect(s.one('.is-assistant').textContent).toBe('Hello');
    expect(s.one('.ft-chat-log').textContent).not.toContain('lost');
  });

  it('marks thinking blocks apart from answers', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'block', id: 't', kind: 'thinking' });
    expect(s.all('.is-thinking')).toHaveLength(1);
    expect(s.all('.is-assistant')).toHaveLength(0);
  });

  it('renders assistant text with the engine renderer on the full text so far but not thinking', async () => {
    const render = vi.fn((node: HTMLElement, text: string) => { node.textContent = `R:${text}`; });
    const s = setup(info(), { renderText: render });
    await s.pane.load();
    s.fire({ type: 'block', id: 'a', kind: 'text' });
    s.fire({ type: 'delta', id: 'a', text: 'one ' });
    s.fire({ type: 'delta', id: 'a', text: 'two' });
    expect(render).toHaveBeenLastCalledWith(expect.any(HTMLElement), 'one two');
    expect(s.one('.is-assistant').textContent).toBe('R:one two');
    s.fire({ type: 'block', id: 'th', kind: 'thinking' });
    s.fire({ type: 'delta', id: 'th', text: 'hmm' });
    expect(s.one('.is-thinking').textContent).toBe('hmm');
    expect(render).toHaveBeenCalledTimes(2);
  });

  it('shows a tool card once per id, with a readable name, and fills in its result', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'tool', id: 'x', name: 'mcp__formpromo__list_kits', summary: 'listing' });
    s.fire({ type: 'tool', id: 'x', name: 'mcp__formpromo__list_kits', summary: 'listing' });
    expect(s.all('.ft-chat-tool-card')).toHaveLength(1);
    expect(s.one('.ft-chat-tool-name').textContent).toBe('formpromo list_kits');
    expect(s.one('.ft-chat-tool').classList.contains('is-running')).toBe(true);
    s.fire({ type: 'tool_result', id: 'x', text: 'boom', error: true });
    const chip = s.one('.ft-chat-tool');
    expect(chip.classList.contains('is-running')).toBe(false);
    expect(chip.classList.contains('is-error')).toBe(true);
    expect(chip.classList.contains('is-done')).toBe(false);
    expect(s.one('.ft-chat-tool-out').hidden).toBe(false);
    expect(s.one('.ft-chat-tool-out').textContent).toBe('boom');
  });

  it('keeps a successful tool result hidden until the chip is clicked', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'tool', id: 'x', name: 'Read', summary: 's' });
    s.fire({ type: 'tool_result', id: 'x', text: 'fine', error: false });
    expect(s.one('.ft-chat-tool').classList.contains('is-done')).toBe(true);
    expect(s.one('.ft-chat-tool-out').hidden).toBe(true);
    s.one('.ft-chat-tool').click();
    expect(s.one('.ft-chat-tool-out').hidden).toBe(false);
    s.one('.ft-chat-tool').click();
    expect(s.one('.ft-chat-tool-out').hidden).toBe(true);
  });

  it('does not toggle an empty tool output and ignores results for unknown tools', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'tool', id: 'x', name: 'Read', summary: 's' });
    s.one('.ft-chat-tool').click();
    expect(s.one('.ft-chat-tool-out').hidden).toBe(true);
    expect(() => s.fire({ type: 'tool_result', id: 'nope', text: 't', error: false })).not.toThrow();
  });

  it('tells the host when the Bash tool starts', async () => {
    const s = setup();
    const bash = vi.fn();
    s.pane.onBash = bash;
    await s.pane.load();
    s.fire({ type: 'tool', id: 'a', name: 'Read', summary: '' });
    expect(bash).not.toHaveBeenCalled();
    s.fire({ type: 'tool', id: 'b', name: 'Bash', summary: 'ls' });
    expect(bash).toHaveBeenCalledTimes(1);
  });

  it('asks permission once per id and sends allow or deny to the engine', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'permission', id: 'p1', tool: 'mcp__a__b', summary: 'rm -rf' });
    s.fire({ type: 'permission', id: 'p1', tool: 'mcp__a__b', summary: 'rm -rf' });
    expect(s.all('.ft-chat-ask')).toHaveLength(1);
    expect(s.one('.ft-chat-ask-text').textContent).toContain('a b');
    expect(s.one('.ft-chat-ask-sum').textContent).toBe('rm -rf');
    s.one('.ft-chat-allow').click();
    expect(s.chat.answer).toHaveBeenLastCalledWith('p1', true);
    s.one('.ft-chat-deny').click();
    expect(s.chat.answer).toHaveBeenLastCalledWith('p1', false);
  });

  it('marks a permission card done with the outcome and ignores unknown ids', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'permission', id: 'p1', tool: 'T', summary: 's' });
    s.fire({ type: 'permission_done', id: 'p1', allowed: true });
    const allowed = s.one('.ft-chat-ask-state').textContent;
    expect(s.one('.ft-chat-ask').classList.contains('is-done')).toBe(true);
    s.fire({ type: 'permission_done', id: 'p1', allowed: false });
    expect(s.one('.ft-chat-ask-state').textContent).not.toBe(allowed);
    expect(() => s.fire({ type: 'permission_done', id: 'none', allowed: true })).not.toThrow();
  });

  it('shows a failed result as an error and a meta line when given', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'result', ok: false, text: 'it broke', meta: '3 turns' });
    expect(s.one('.is-error').textContent).toBe('it broke');
    expect(s.one('.is-meta').textContent).toBe('3 turns');
    s.fire({ type: 'result', ok: false, text: '' });
    expect(s.all('.is-error')[1]?.textContent).toBeTruthy();
    s.fire({ type: 'result', ok: true, text: 'fine' });
    expect(s.all('.is-error')).toHaveLength(2);
  });

  it('shows notices, sets the usage meter and flags a high meter', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'notice', text: 'heads up' });
    expect(s.one('.is-note').textContent).toBe('heads up');
    s.fire({ type: 'meter', text: '40%' });
    expect(s.one('.ft-chat-meter').textContent).toBe('40%');
    expect(s.one('.ft-chat-meter').classList.contains('is-high')).toBe(false);
    s.fire({ type: 'meter', text: '95%', high: true });
    expect(s.one('.ft-chat-meter').classList.contains('is-high')).toBe(true);
    s.fire({ type: 'meter', text: '10%' });
    expect(s.one('.ft-chat-meter').classList.contains('is-high')).toBe(false);
  });

  it('a reset or a reopened stream clears the log and shows the empty hint again', async () => {
    const s = setup();
    await s.pane.load();
    s.fire({ type: 'user', text: 'a' });
    s.fire({ type: 'tool', id: 'x', name: 'Read', summary: '' });
    s.fire({ type: 'reset' });
    expect(s.all('.is-user')).toHaveLength(0);
    expect(s.all('.ft-chat-tool-card')).toHaveLength(0);
    expect(s.one('.ft-chat-empty').hidden).toBe(false);
    s.fire({ type: 'tool', id: 'x', name: 'Read', summary: '' });
    expect(s.all('.ft-chat-tool-card')).toHaveLength(1);
    s.handlers().open();
    expect(s.all('.ft-chat-tool-card')).toHaveLength(0);
  });

  it('the new chat button starts a fresh conversation and clears the log', async () => {
    const s = setup(info({ running: true, state: 'ready' }));
    await s.pane.load();
    s.fire({ type: 'user', text: 'old' });
    s.one('.ft-chat-new').click();
    await flush();
    expect(s.chat.start).toHaveBeenCalledWith('ask', true);
    expect(s.all('.is-user')).toHaveLength(0);
  });

  it('the stop button asks the engine to stop', async () => {
    const s = setup(info({ running: true, state: 'busy' }));
    await s.pane.load();
    s.one('.ft-chat-stop').click();
    expect(s.chat.stop).toHaveBeenCalledTimes(1);
  });
});

describe('ChatPane handoff and release', () => {
  it('reports that a conversation must be started first when there is no session', async () => {
    const s = setup(info());
    const fail = vi.fn();
    const handoff = vi.fn();
    s.pane.onFail = fail;
    s.pane.onHandoff = handoff;
    await s.pane.load();
    s.one('.ft-chat-handoff').click();
    await flush();
    expect(fail).toHaveBeenCalledTimes(1);
    expect(handoff).not.toHaveBeenCalled();
  });

  it('refuses a handoff while the assistant is working', async () => {
    const s = setup(info({ running: true, state: 'busy', session: 's9' }));
    const fail = vi.fn();
    const handoff = vi.fn();
    s.pane.onFail = fail;
    s.pane.onHandoff = handoff;
    await s.pane.load();
    s.one('.ft-chat-handoff').click();
    await flush();
    expect(fail).toHaveBeenCalledTimes(1);
    expect(handoff).not.toHaveBeenCalled();
  });

  it('hands the current session over when idle', async () => {
    const s = setup(info({ running: true, state: 'ready', session: 's9' }));
    const handoff = vi.fn();
    s.pane.onHandoff = handoff;
    await s.pane.load();
    s.one('.ft-chat-handoff').click();
    await flush();
    expect(handoff).toHaveBeenCalledWith('s9');
  });

  it('remembers a session reported by a stream event for the handoff', async () => {
    const s = setup(info());
    const handoff = vi.fn();
    s.pane.onHandoff = handoff;
    s.chat.status.mockResolvedValue(info({ session: null, state: 'ready' }));
    await s.pane.load();
    s.fire({ type: 'state', running: true, state: 'ready', session: 'from-event' });
    s.one('.ft-chat-handoff').click();
    await flush();
    expect(handoff).toHaveBeenCalledWith('from-event');
  });

  it('stops listening on release and ignores later events', async () => {
    const s = setup();
    await s.pane.load();
    s.pane.release();
    expect(s.off).toHaveBeenCalledTimes(1);
    s.fire({ type: 'user', text: 'late' });
    expect(s.all('.is-user')).toHaveLength(0);
  });

  it('reconnects two seconds after the stream closes while wanted', async () => {
    vi.useFakeTimers();
    const s = setup();
    await s.pane.load();
    expect(s.chat.subscribe).toHaveBeenCalledTimes(1);
    s.handlers().close();
    await vi.advanceTimersByTimeAsync(1999);
    expect(s.chat.subscribe).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(s.chat.subscribe).toHaveBeenCalledTimes(2);
  });

  it('does not reconnect after release', async () => {
    vi.useFakeTimers();
    const s = setup();
    await s.pane.load();
    s.handlers().close();
    s.pane.release();
    await vi.advanceTimersByTimeAsync(10000);
    expect(s.chat.subscribe).toHaveBeenCalledTimes(1);
  });
});

describe('OwnChat', () => {
  const own = (pane: Record<string, unknown>) => new OwnChat({ pane: () => pane } as never);

  it('hands its root to the pane factory and starts hidden', () => {
    const factory = vi.fn(() => undefined);
    const c = new OwnChat({ pane: factory } as never);
    expect(factory).toHaveBeenCalledWith(c.root);
    expect(c.root.hidden).toBe(true);
    expect(c.isBusy()).toBe(false);
  });

  it('reports busy from the pane and refuses to send while busy or without a sender', async () => {
    const send = vi.fn(async () => undefined);
    const c = own({ send, busy: () => true });
    expect(c.isBusy()).toBe(true);
    await expect(c.send('x')).resolves.toBe(false);
    expect(send).not.toHaveBeenCalled();
    await expect(own({}).send('x')).resolves.toBe(false);
  });

  it('treats a send that returns false as not sent and anything else as sent', async () => {
    await expect(own({ send: () => false }).send('x')).resolves.toBe(false);
    await expect(own({ send: async () => false }).send('x')).resolves.toBe(false);
    await expect(own({ send: () => undefined }).send('x')).resolves.toBe(true);
    await expect(own({ send: async () => true }).send('x')).resolves.toBe(true);
  });

  it('calls shown and hidden only on a change of visibility and passes the reason', () => {
    const shown = vi.fn();
    const hidden = vi.fn();
    const c = own({ shown, hidden });
    c.visible(false, 'tab');
    expect(hidden).not.toHaveBeenCalled();
    c.visible(true, 'tab');
    c.visible(true, 'tab');
    expect(shown).toHaveBeenCalledTimes(1);
    c.visible(false, 'dock');
    expect(hidden).toHaveBeenCalledWith('dock');
  });

  it('exposes the ask target and closes through the pane', () => {
    const target = document.createElement('input');
    const closed = vi.fn();
    const c = own({ askTarget: target, closed });
    expect(c.askTarget()).toBe(target);
    c.release();
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
