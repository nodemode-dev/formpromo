import '../styles/p-terminal.css';
import type { TermInfo } from '../engine/types';
import { el, patchList, q, setAttr, setClass, setDisabled, setHidden, setText, setTitle } from '../ui/dom';
import { icon } from '../ui/icons';
import type { PanelDescriptor } from '../ui/panel';
import { TerminalView } from '../ui/terminal-view';

type Kind = 'claude' | 'codex' | 'cursor';
type Info = TermInfo & { owner?: string; code?: number | null };

const NAMES: Record<Kind, string> = { claude: 'Claude Code', codex: 'Codex', cursor: 'Cursor' };
const KINDS: Kind[] = ['claude', 'codex', 'cursor'];

const mount: PanelDescriptor['mount'] = (host, ctx) => {
  const store = ctx.store;
  const root = el(`<div class="tm">
<div class="tm-head">
<div class="tm-tabs" role="tablist" aria-label="Terminals"></div>
<span class="tm-spacer"></span>
<button type="button" class="icon-btn" data-act="shell" title="New shell" aria-label="New shell">${icon('plus', 16)}</button>
<button type="button" class="tm-agent" data-agent="claude" title="Claude Code">${icon('claude', 14)}<span>Claude Code</span></button>
<button type="button" class="tm-agent" data-agent="codex" title="Codex">${icon('codex', 14)}<span>Codex</span></button>
<button type="button" class="tm-agent" data-agent="cursor" title="Cursor">${icon('cursor', 14)}<span>Cursor</span></button>
<button type="button" class="icon-btn" data-act="restart" title="Restart this terminal" aria-label="Restart this terminal">${icon('refresh', 16)}</button>
<button type="button" class="icon-btn" data-act="hide" title="Hide the terminal; programs keep running" aria-label="Hide the terminal">${icon('chevronDown', 16)}</button>
</div>
<div class="tm-stage">
<div class="tm-empty">
<p class="tm-empty-title">No terminal is open</p>
<p class="tm-empty-text">Start a shell, or Claude Code, Codex or Cursor, in the agent folder where FormPromo is already loaded.</p>
</div>
</div>
<div class="tm-status"><span class="tm-status-text"></span></div>
</div>`);
  host.appendChild(root);

  const tabs = q(root, '.tm-tabs');
  const stage = q(root, '.tm-stage');
  const empty = q(root, '.tm-empty');
  const emptyText = q(root, '.tm-empty-text');
  const statusText = q(root, '.tm-status-text');
  const agentBtns = new Map<Kind, HTMLButtonElement>();
  for (const k of KINDS) agentBtns.set(k, q<HTMLButtonElement>(root, `[data-agent=${k}]`));
  const restartBtn = q<HTMLButtonElement>(root, '[data-act=restart]');
  const shellBtn = q<HTMLButtonElement>(root, '[data-act=shell]');

  const view = new TerminalView(stage);
  let busy = false;
  let claudeOk: boolean | null = null;

  const failText = (e: unknown): string => (e instanceof Error ? e.message : String(e));
  const enabled = (): boolean => store.state.terminal.status?.enabled !== false;

  function installed(kind: Kind): boolean | null {
    if (kind === 'claude') {
      const w = store.state.workspace;
      if (w) return w.claude.installed;
      return claudeOk;
    }
    const c = store.state.workspace?.clients[kind];
    return c ? c.installed : null;
  }

  function offReason(kind: Kind): string {
    if (!enabled()) return 'The terminal is turned off on this engine (FORMPROMO_TERMINAL=0)';
    return installed(kind) === false ? `${NAMES[kind]} is not installed on this computer. Install it, sign in once in a terminal, then try again.` : '';
  }

  function infos(): Info[] {
    return store.state.terminal.sessions as Info[];
  }

  function render(): void {
    const list = infos();
    const on = enabled();
    patchList<Info>(tabs, list, {
      key: (s) => s.id,
      create: (s) => {
        const tab = el(`<div class="tm-tab" role="tab" tabindex="0"><span class="tm-tab-icon"></span><span class="tm-tab-title"></span><button type="button" class="tm-tab-x" aria-label="Close this terminal">${icon('close', 16)}</button></div>`);
        tab.addEventListener('click', (e) => {
          if ((e.target as HTMLElement).closest('.tm-tab-x')) void closeTab(s.id);
          else view.activate(s.id);
        });
        tab.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            view.activate(s.id);
          }
        });
        return tab;
      },
      update: (tab, s) => {
        const kind = (s.kind ?? 'shell') as string;
        const ic = q(tab, '.tm-tab-icon');
        if (ic.dataset.k !== kind) {
          ic.dataset.k = kind;
          ic.innerHTML = icon(kind === 'shell' ? 'terminal' : kind, 13);
        }
        const agent = typeof s.owner === 'string' && s.owner.startsWith('agent:');
        setText(q(tab, '.tm-tab-title'), s.title ?? kind);
        setClass(tab, 'is-on', view.activeId() === s.id);
        setClass(tab, 'is-dead', s.alive === false);
        setAttr(tab, 'aria-selected', view.activeId() === s.id ? 'true' : 'false');
        setTitle(tab, agent ? `Opened by ${s.owner?.slice(6)}` : s.alive === false ? 'This program has ended; Restart runs it again' : (s.title ?? kind));
      },
    });
    setHidden(empty, list.length > 0);
    setText(emptyText, on ? 'Start a shell, or Claude Code, Codex or Cursor, in the agent folder where FormPromo is already loaded.' : 'The terminal is turned off on this engine (FORMPROMO_TERMINAL=0).');
    setHidden(q(root, '.tm-empty-title'), false);
    setDisabled(shellBtn, !on || busy);
    setDisabled(restartBtn, !view.activeId() || !on);
    for (const k of KINDS) {
      const b = agentBtns.get(k)!;
      const why = offReason(k);
      setClass(b, 'is-off', !!why);
      setAttr(b, 'aria-disabled', why ? 'true' : null);
      setTitle(b, why || (k === 'claude' ? 'Open Claude Code in the agent folder' : `Open ${NAMES[k]} in the agent folder`));
    }
    const folder = store.state.workspace?.folder || String(store.state.terminal.status?.folder ?? '');
    setText(statusText, folder ? `Opened in ${folder}; the formpromo MCP server and the formpromo-harness skill are already loaded` : 'Opened in the agent folder; the formpromo MCP server and the formpromo-harness skill are already loaded');
    setTitle(statusText, statusText.textContent ?? '');
  }

  async function sync(): Promise<void> {
    await store.refreshTerminal();
    const list = infos();
    for (const s of list) await view.attach(s, false);
    for (const id of view.ids()) if (!list.some((s) => s.id === id)) view.detach(id);
    if (!view.activeId() && list[0]) view.activate(list[0].id);
    render();
  }

  async function open(kind: 'shell' | Kind): Promise<void> {
    if (busy) return;
    if (kind !== 'shell') {
      const why = offReason(kind);
      if (why) {
        ctx.toast(why, 'error');
        return;
      }
    }
    busy = true;
    render();
    try {
      const size = view.size();
      let info: Info;
      if (kind === 'claude') {
        const st = store.state;
        const page = document.documentElement.dataset.page;
        const hint = st.kitId && st.templateId && (page === 'preview' || page === 'editor') ? { prompt: `I am looking at kit ${st.kitId}, template ${st.templateId}.` } : {};
        info = await ctx.client.post<Info>('/api/agent/claude/open', { cols: size.cols, rows: size.rows, ...hint });
      } else {
        info = await ctx.client.post<Info>('/api/terminal', { kind, cols: size.cols, rows: size.rows });
      }
      await store.refreshTerminal();
      await view.attach(info, true);
    } catch (e) {
      ctx.toast(failText(e), 'error');
      void store.refreshWorkspace();
    } finally {
      busy = false;
      render();
    }
  }

  async function closeTab(id: string): Promise<void> {
    view.detach(id);
    try {
      await ctx.client.del(`/api/terminal/${encodeURIComponent(id)}`);
    } catch {
      return;
    } finally {
      await store.refreshTerminal();
      render();
    }
  }

  q(root, '[data-act=shell]').addEventListener('click', () => void open('shell'));
  for (const k of KINDS) agentBtns.get(k)!.addEventListener('click', () => void open(k));
  restartBtn.addEventListener('click', async () => {
    const id = view.activeId();
    if (!id) return;
    try {
      await ctx.client.post(`/api/terminal/${encodeURIComponent(id)}/restart`);
      view.revive(id);
      await store.refreshTerminal();
      view.focus();
    } catch (e) {
      ctx.toast(failText(e), 'error');
    }
  });
  q(root, '[data-act=hide]').addEventListener('click', () => ctx.go('terminal'));

  view.events.on('active', render);
  view.events.on('exit', () => void store.refreshTerminal());
  view.events.on('gone', ({ id }) => {
    view.detach(id);
    void store.refreshTerminal();
  });

  const offs = [
    store.events.on('terminal', render),
    store.events.on('workspace', render),
    store.events.on('activity', () => {
      const last = store.state.agents.activity[store.state.agents.activity.length - 1];
      if (last && last.tool === 'terminal_open' && document.documentElement.dataset.dock === 'open') void sync();
    }),
  ];
  render();
  void store.refreshWorkspace();
  void ctx.client.get<{ installed: boolean }>('/api/agent/claude/status').then((r) => {
    claudeOk = r.installed;
    render();
  }, () => undefined);
  void store.refreshTerminal().then(render);

  return {
    shown() {
      void store.refreshWorkspace();
      void sync().then(() => view.fit());
    },
    hidden() {
      return;
    },
    dispose() {
      offs.forEach((off) => off());
      view.dispose();
    },
  };
};

const descriptor: PanelDescriptor = {
  id: 'terminal',
  title: 'Terminal',
  icon: 'terminal',
  order: 90,
  placement: 'dock',
  mount,
};

export default descriptor;
