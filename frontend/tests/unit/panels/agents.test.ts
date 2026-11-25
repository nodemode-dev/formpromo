import { afterEach, describe, expect, it, vi } from 'vitest';
import agents from '@src/panels/agents';
import type { Workspace } from '@src/engine/types';
import { click, emptyAgents, flush, makeCtx, makeStore, mountPanel, qs, qsa, texts } from '../_support/PF02';

const workspace = (over: Partial<Workspace> = {}): Workspace => ({
  folder: '/home/me/agents',
  mcp: { command: 'formpromo', args: ['mcp', '--stdio'] },
  http: 'http://127.0.0.1:8350/mcp',
  skills: [],
  clients: {
    claude: { installed: true, mcp: true, skill: true },
    codex: { installed: true, mcp: false, skill: true },
    cursor: { installed: false, mcp: false, skill: false },
  },
  claude: { installed: true },
  terminal: true,
  ...over,
});

function setup(initial: Record<string, unknown> = {}) {
  const store = makeStore(initial);
  const ctx = makeCtx(store);
  const view = mountPanel(agents, ctx);
  return { store, ctx, ...view };
}

const row = (host: HTMLElement, c: string): HTMLElement => qs(host, `[data-client=${c}]`);
const chip = (host: HTMLElement, c: string, b: string): HTMLElement => qs(row(host, c), `[data-b=${b}]`);

afterEach(() => {
  document.body.innerHTML = '';
});

describe('agents panel policy', () => {
  it('marks the stored policy as the active choice', () => {
    const { host } = setup({ agents: emptyAgents({ policy: 'allowed' }) });
    const active = qsa(host, '.ag-seg button.is-active').map((b) => b.dataset.v);
    expect(active).toEqual(['allowed']);
  });

  it('describes each policy differently', () => {
    const seen = new Set<string>();
    for (const policy of ['ask', 'allowed', 'blocked'] as const) {
      const { host } = setup({ agents: emptyAgents({ policy }) });
      const text = qs(host, '.ag-policy-text').textContent ?? '';
      expect(text).not.toBe('');
      seen.add(text);
      document.body.innerHTML = '';
    }
    expect(seen.size).toBe(3);
  });

  it('sends the chosen policy to the store and shows it at once', () => {
    const { host, store } = setup();
    click(qs(host, '.ag-seg [data-v=blocked]'));
    expect(store.setPolicy).toHaveBeenCalledTimes(1);
    expect(store.setPolicy).toHaveBeenCalledWith('blocked');
    expect(qs(host, '.ag-seg [data-v=blocked]').classList.contains('is-active')).toBe(true);
  });

  it('puts the old policy back and reports the refusal when the engine rejects the change', async () => {
    const { host, store, ctx } = setup({ agents: emptyAgents({ policy: 'ask' }) });
    store.setPolicy.mockRejectedValueOnce(new Error('policy is locked'));
    click(qs(host, '.ag-seg [data-v=allowed]'));
    await flush();
    expect(ctx.toast).toHaveBeenCalledWith('policy is locked', 'error');
    expect(qsa(host, '.ag-seg button.is-active').map((b) => b.dataset.v)).toEqual(['ask']);
  });

  it('reports a non error rejection as text', async () => {
    const { host, store, ctx } = setup();
    store.setPolicy.mockRejectedValueOnce('nope');
    click(qs(host, '.ag-seg [data-v=blocked]'));
    await flush();
    expect(ctx.toast).toHaveBeenCalledWith('nope', 'error');
  });

  it('locks the policy buttons and says why when the engine forces the policy', () => {
    const { host } = setup({ agents: emptyAgents({ forced: true, policy: 'blocked' }) });
    expect(qsa<HTMLButtonElement>(host, '.ag-seg button').every((b) => b.disabled)).toBe(true);
    expect(qs(host, '.ag-note').textContent).toContain('FORMPROMO_AGENTS');
  });

  it('leaves the buttons enabled and the note empty when the policy is not forced', () => {
    const { host } = setup();
    expect(qsa<HTMLButtonElement>(host, '.ag-seg button').some((b) => b.disabled)).toBe(false);
    expect(qs(host, '.ag-note').textContent).toBe('');
  });
});

describe('agents panel clients', () => {
  it('shows each client as checking until the workspace is known', () => {
    const { host } = setup();
    for (const c of ['claude', 'codex', 'cursor', 'antigravity']) {
      expect(chip(host, c, 'bin').hasAttribute('data-tone')).toBe(false);
      expect(qs(row(host, c), '[data-act=install]').textContent).toBe('Install');
    }
  });

  it('uses the agent state for the install chip before the workspace arrives', () => {
    const { host } = setup({ agents: emptyAgents({ clients: { claude: true, codex: false } }) });
    expect(chip(host, 'claude', 'bin').dataset.tone).toBe('ok');
    expect(chip(host, 'codex', 'bin').dataset.tone).toBe('warn');
    expect(chip(host, 'cursor', 'bin').hasAttribute('data-tone')).toBe(false);
  });

  it('marks what is set up and what is missing from the workspace', () => {
    const { host } = setup({ workspace: workspace() });
    expect(chip(host, 'claude', 'bin').dataset.tone).toBe('ok');
    expect(chip(host, 'claude', 'mcp').dataset.tone).toBe('ok');
    expect(chip(host, 'claude', 'skill').dataset.tone).toBe('ok');
    expect(chip(host, 'codex', 'mcp').dataset.tone).toBe('warn');
    expect(chip(host, 'codex', 'skill').dataset.tone).toBe('ok');
    expect(chip(host, 'cursor', 'bin').dataset.tone).toBe('warn');
  });

  it('offers a reinstall only when both the MCP entry and the skill are present', () => {
    const { host } = setup({ workspace: workspace() });
    expect(qs(row(host, 'claude'), '[data-act=install]').textContent).toBe('Reinstall');
    expect(qs(row(host, 'codex'), '[data-act=install]').textContent).toBe('Install');
    expect(qs(row(host, 'cursor'), '[data-act=install]').textContent).toBe('Install');
  });

  it('shows the MCP command, the URL and the agent folder', () => {
    const { host } = setup({ workspace: workspace() });
    expect(qs(host, '[data-v=mcp]').textContent).toBe('formpromo mcp --stdio');
    expect(qs(host, '[data-v=http]').textContent).toBe('http://127.0.0.1:8350/mcp');
    expect(qs(host, '[data-v=folder]').textContent).toBe('/home/me/agents');
    expect(qs(host, '[data-v=folder]').title).toBe('/home/me/agents');
  });

  it('leaves the command fields empty without a workspace', () => {
    const { host } = setup();
    expect(qs(host, '[data-v=mcp]').textContent).toBe('');
    expect(qs(host, '[data-v=http]').textContent).toBe('');
  });

  it('asks the store what would change on a dry run and shows the answer', async () => {
    const { host, store } = setup();
    store.installAgents.mockResolvedValueOnce(['would write mcp.json', 'would add skill']);
    click(qs(row(host, 'codex'), '[data-act=dry]'));
    await flush();
    expect(store.installAgents).toHaveBeenCalledWith(['codex'], true);
    expect(store.refreshWorkspace.mock.calls.length).toBe(1);
    expect(qs(row(host, 'codex'), '.ag-said').hidden).toBe(false);
    expect(qs(row(host, 'codex'), '.ag-said-text').textContent).toBe('would write mcp.json\nwould add skill');
    expect(qs(row(host, 'codex'), '[data-act=dry]').getAttribute('aria-expanded')).toBe('true');
  });

  it('closes the dry run answer on a second click without asking again', async () => {
    const { host, store } = setup();
    click(qs(row(host, 'codex'), '[data-act=dry]'));
    await flush();
    click(qs(row(host, 'codex'), '[data-act=dry]'));
    await flush();
    expect(store.installAgents).toHaveBeenCalledTimes(1);
    expect(qs(row(host, 'codex'), '.ag-said').hidden).toBe(true);
    expect(qs(row(host, 'codex'), '[data-act=dry]').getAttribute('aria-expanded')).toBe('false');
  });

  it('installs for real, refreshes the workspace and the agent state, and confirms', async () => {
    const { host, store, ctx } = setup();
    click(qs(row(host, 'cursor'), '[data-act=install]'));
    await flush();
    expect(store.installAgents).toHaveBeenCalledWith(['cursor'], false);
    expect(store.refreshWorkspace.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(store.refreshAgents).toHaveBeenCalled();
    expect(ctx.toast).toHaveBeenCalledWith('Installed', 'ok');
  });

  it('does not touch the other clients when one is installed', async () => {
    const { host, store } = setup();
    click(qs(row(host, 'claude'), '[data-act=install]'));
    await flush();
    expect(store.installAgents.mock.calls.map((c) => c[0])).toEqual([['claude']]);
    expect(qs(row(host, 'codex'), '.ag-said').hidden).toBe(true);
  });

  it('shows the error text and no success toast when an install fails', async () => {
    const { host, store, ctx } = setup();
    store.installAgents.mockRejectedValueOnce(new Error('cannot write config'));
    click(qs(row(host, 'claude'), '[data-act=install]'));
    await flush();
    expect(qs(row(host, 'claude'), '.ag-said-text').textContent).toBe('cannot write config');
    expect(ctx.toast).not.toHaveBeenCalled();
    expect(store.refreshAgents).not.toHaveBeenCalled();
  });
});

describe('agents panel approvals', () => {
  it('lists session and remembered approvals and says None when empty', () => {
    const { host } = setup({ agents: emptyAgents({ session: ['agent-a', 'agent-b'], remembered: [] }) });
    expect(texts(host, '[data-g=session] .chip')).toEqual(['agent-a', 'agent-b']);
    expect(texts(host, '[data-g=remembered] .chip')).toEqual(['None']);
  });

  it('disables Forget all when nothing is approved', () => {
    const { host } = setup();
    expect(qs<HTMLButtonElement>(host, '[data-act=forget]').disabled).toBe(true);
  });

  it('enables Forget all when anything is remembered', () => {
    const { host } = setup({ agents: emptyAgents({ remembered: ['codex'] }) });
    expect(qs<HTMLButtonElement>(host, '[data-act=forget]').disabled).toBe(false);
  });

  it('forgets every approval after the person confirms', async () => {
    const { host, store, ctx } = setup({ agents: emptyAgents({ remembered: ['codex'] }) });
    click(qs(host, '[data-act=forget]'));
    await flush();
    expect(ctx.dialogs.confirm).toHaveBeenCalledTimes(1);
    expect(store.forgetAgents).toHaveBeenCalledTimes(1);
    expect(ctx.toast).toHaveBeenCalledWith('Approvals forgotten', 'ok');
  });

  it('keeps the approvals when the person declines', async () => {
    const { host, store, ctx } = setup({ agents: emptyAgents({ remembered: ['codex'] }) });
    ctx.dialogs.confirm.mockResolvedValueOnce(false);
    click(qs(host, '[data-act=forget]'));
    await flush();
    expect(store.forgetAgents).not.toHaveBeenCalled();
    expect(ctx.toast).not.toHaveBeenCalled();
  });

  it('reports a failure to forget', async () => {
    const { host, store, ctx } = setup({ agents: emptyAgents({ remembered: ['codex'] }) });
    store.forgetAgents.mockRejectedValueOnce(new Error('engine is busy'));
    click(qs(host, '[data-act=forget]'));
    await flush();
    expect(ctx.toast).toHaveBeenCalledWith('engine is busy', 'error');
  });

  it('counts the open windows with the right plural', () => {
    const one = setup({ agents: emptyAgents({ windows: 1 }) });
    expect(qs(one.host, '.ag-windows').textContent).toBe('1 window open');
    document.body.innerHTML = '';
    const three = setup({ agents: emptyAgents({ windows: 3 }) });
    expect(qs(three.host, '.ag-windows').textContent).toBe('3 windows open');
  });
});

describe('agents panel activity', () => {
  const entry = (at: number, tool: string, outcome = 'ok') => ({ at, client: 'agent-a', tool, outcome });

  it('shows the empty message when no agent has called', () => {
    const { host } = setup();
    expect(qs(host, '.ag-feed-empty').hidden).toBe(false);
    expect(qs(host, '.ag-feed-count').textContent).toBe('');
    expect(qsa(host, '.ag-act')).toHaveLength(0);
  });

  it('lists the newest call first', () => {
    const { host } = setup({ agents: emptyAgents({ activity: [entry(100, 'list_kits'), entry(300, 'build'), entry(200, 'preview')] }) });
    expect(texts(host, '.ag-act-tool')).toEqual(['build', 'preview', 'list_kits']);
    expect(qs(host, '.ag-feed-empty').hidden).toBe(true);
  });

  it('keeps only the latest 200 calls', () => {
    const many = Array.from({ length: 230 }, (_, i) => entry(i + 1, `tool-${i + 1}`));
    const { host } = setup({ agents: emptyAgents({ activity: many }) });
    const tools = texts(host, '.ag-act-tool');
    expect(tools).toHaveLength(200);
    expect(tools[0]).toBe('tool-230');
    expect(tools[199]).toBe('tool-31');
    expect(qs(host, '.ag-feed-count').textContent).toContain('200');
  });

  it('tones the outcome chip by what happened', () => {
    const { host } = setup({ agents: emptyAgents({ activity: [entry(3, 'a', 'ok'), entry(2, 'b', 'refused'), entry(1, 'c', 'error')] }) });
    expect(qsa(host, '.ag-act-o').map((n) => n.dataset.tone)).toEqual(['ok', 'warn', 'error']);
    expect(texts(host, '.ag-act-o')).toEqual(['ok', 'refused', 'error']);
  });

  it('treats an unknown outcome as an error tone', () => {
    const { host } = setup({ agents: emptyAgents({ activity: [entry(1, 'a', 'timeout')] }) });
    expect(qs(host, '.ag-act-o').dataset.tone).toBe('error');
  });

  it('repaints when the store reports new agent state', () => {
    const { host, store } = setup();
    store.set({ agents: emptyAgents({ activity: [entry(5, 'new_call')] }) }, 'activity');
    expect(texts(host, '.ag-act-tool')).toEqual(['new_call']);
  });

  it('stops repainting after dispose', () => {
    const { host, store, handle } = setup();
    handle.dispose?.();
    store.set({ agents: emptyAgents({ activity: [entry(5, 'late')] }) }, 'agents', 'activity', 'workspace');
    expect(qsa(host, '.ag-act')).toHaveLength(0);
  });
});

describe('agents panel copy and refresh', () => {
  it('copies the MCP command through the clipboard and confirms', async () => {
    const write = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    const { host, ctx } = setup({ workspace: workspace() });
    click(qs(host, '[data-copy=mcp]'));
    await flush();
    expect(write).toHaveBeenCalledWith('formpromo mcp --stdio');
    expect(ctx.toast).toHaveBeenCalledWith('Copied');
  });

  it('copies nothing when the field is empty', async () => {
    const write = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
    const { host, ctx } = setup();
    click(qs(host, '[data-copy=http]'));
    await flush();
    expect(write).not.toHaveBeenCalled();
    expect(ctx.toast).not.toHaveBeenCalled();
  });

  it('refreshes the workspace when the panel opens and the agents when it is shown', () => {
    const { store, handle } = setup();
    expect(store.refreshWorkspace).toHaveBeenCalledTimes(1);
    expect(store.refreshAgents).not.toHaveBeenCalled();
    handle.shown?.();
    expect(store.refreshAgents).toHaveBeenCalledTimes(1);
    expect(store.refreshWorkspace).toHaveBeenCalledTimes(2);
  });
});

describe('agents panel badge', () => {
  it('has no badge when no agent is waiting', () => {
    const store = makeStore();
    expect(agents.badge?.(store as never)).toBeNull();
  });

  it('counts the agents waiting for an answer as a warning', () => {
    const store = makeStore({ asks: [{ id: 1 }, { id: 2 }] });
    expect(agents.badge?.(store as never)).toEqual({ text: '2', tone: 'warn' });
  });
});
