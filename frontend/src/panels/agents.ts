import '../styles/p-agents.css';
import type { ActivityEntry, AgentPolicy } from '../engine/types';
import { el, escapeHtml, patchList, q, setAttr, setClass, setDisabled, setHidden, setText, setTitle } from '../ui/dom';
import { onAndroid } from '../ui/android';
import { icon } from '../ui/icons';
import type { PanelDescriptor } from '../ui/panel';
import { segmented } from '../ui/widgets';

const POLICY_TEXT: Record<AgentPolicy, string> = {
  ask: 'FormPromo asks you before an agent outside this window uses it. You can allow it once, for the session, or always.',
  allowed: 'Any agent on this computer may use FormPromo without asking. Actions that change your templates still ask every time.',
  blocked: 'No agent outside this window may use FormPromo. Agents started from the Terminal panel are not affected.',
};

type Client = 'claude' | 'codex' | 'cursor' | 'antigravity' | 'grok';
const CLIENTS: Array<{ id: Client; name: string }> = [
  { id: 'claude', name: 'Claude Code' },
  { id: 'codex', name: 'Codex' },
  { id: 'cursor', name: 'Cursor' },
  { id: 'antigravity', name: 'Antigravity' },
  { id: 'grok', name: 'Grok Build' },
];

function copyText(toast: (t: string, k?: 'info' | 'error' | 'ok') => void, text: string): void {
  const done = (): void => toast('Copied');
  const fallback = (): void => {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    try {
      document.execCommand('copy');
      done();
    } catch {
      toast('Copy is blocked here', 'error');
    }
    t.remove();
  };
  if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text).then(done, fallback);
  else fallback();
}

const mount: PanelDescriptor['mount'] = (host, ctx) => {
  const store = ctx.store;
  const slot = host.querySelector<HTMLElement>('[data-slot=body]') ?? host;

  const clientRows = CLIENTS.map((c) => `<div class="ag-client" data-client="${c.id}">
<div class="ag-client-main">
<span class="ag-client-icon">${icon(c.id, 18)}</span>
<span class="ag-client-name">${escapeHtml(c.name)}</span>
<span class="ag-client-chips"><span class="chip" data-b="bin">Checking</span><span class="chip" data-b="mcp">MCP</span><span class="chip" data-b="skill">Skill</span></span>
<span class="ag-client-acts"><button type="button" class="btn btn-sm" data-act="dry" aria-expanded="false">What will change</button><button type="button" class="btn btn-sm btn-primary" data-act="install">Install</button></span>
</div>
<div class="ag-said" hidden><pre class="ag-said-text mono"></pre></div>
</div>`).join('');

  const root = el(`<div class="ag-wrap">
<section class="card ag-sec ag-sec-policy">
<header class="ag-head"><span class="ag-head-icon">${icon('policyAsk', 16)}</span><h2>Policy</h2></header>
<div class="ag-policy"><div class="ag-seg"></div><p class="ag-policy-text"></p></div>
<p class="ag-note"></p>
</section>
<section class="card ag-sec ag-sec-clients">
<header class="ag-head"><span class="ag-head-icon">${icon('agents', 16)}</span><h2>Clients</h2></header>
<div class="ag-body">
<div class="ag-clients">${clientRows}</div>
<div class="ag-kvs">
<div class="ag-kv"><span class="ag-k">MCP command</span><code class="ag-v mono" data-v="mcp"></code><button type="button" class="icon-btn" data-copy="mcp" title="Copy the command" aria-label="Copy the command">${icon('copy', 14)}</button></div>
<div class="ag-kv"><span class="ag-k">MCP over HTTP</span><code class="ag-v mono" data-v="http"></code><button type="button" class="icon-btn" data-copy="http" title="Copy the URL" aria-label="Copy the URL">${icon('copy', 14)}</button></div>
<div class="ag-kv"><span class="ag-k">Agent folder</span><code class="ag-v mono" data-v="folder"></code><button type="button" class="icon-btn" data-copy="folder" title="Copy the path" aria-label="Copy the path">${icon('copy', 14)}</button></div>
</div>
</div>
</section>
<section class="card ag-sec ag-sec-approved">
<header class="ag-head"><span class="ag-head-icon">${icon('lock', 16)}</span><h2>Allowed always</h2></header>
<div class="ag-body">
<div class="ag-approved"><span class="ag-group-label">Tools, until FormPromo restarts</span><div class="ag-chips" data-g="session"></div></div>
<div class="ag-approved"><span class="ag-group-label">Remembered</span><div class="ag-chips" data-g="remembered"></div></div>
</div>
<footer class="ag-foot"><span class="muted ag-windows"></span><button type="button" class="btn btn-sm" data-act="forget">Forget all</button></footer>
</section>
<section class="card ag-sec ag-sec-feed">
<header class="ag-head"><span class="ag-head-icon">${icon('sessionLog', 16)}</span><h2>Activity</h2><span class="ag-spacer"></span><span class="muted ag-feed-count"></span></header>
<div class="ag-feed-wrap"><div class="ag-feed" data-automation="activity"></div><p class="ag-feed-empty muted">No agent has called FormPromo yet.</p></div>
</section>
</div>`);
  slot.appendChild(root);
  if (onAndroid()) for (const v of ['mcp', 'folder']) setHidden(q(root, `[data-v=${v}]`).parentElement as HTMLElement, true);

  const seg = segmented<AgentPolicy>([
    { value: 'ask', label: 'Ask', title: 'Ask before an agent uses FormPromo' },
    { value: 'allowed', label: 'Allowed', title: 'Any agent on this computer may use FormPromo' },
    { value: 'blocked', label: 'Blocked', title: 'No outside agent may use FormPromo' },
  ], (v) => {
    seg.set(v);
    void store.setPolicy(v).catch((e: unknown) => {
      ctx.toast(e instanceof Error ? e.message : String(e), 'error');
      render();
    });
  }, 'Agent policy');
  q(root, '.ag-seg').appendChild(seg.el);

  const policyText = q(root, '.ag-policy-text');
  const note = q(root, '.ag-note');
  const feed = q(root, '.ag-feed');
  const feedEmpty = q(root, '.ag-feed-empty');

  const out = new Map<Client, { open: boolean; text: string }>();
  for (const c of CLIENTS) out.set(c.id, { open: false, text: '' });

  async function run(c: Client, dry: boolean): Promise<void> {
    const row = q(root, `[data-client=${c}]`);
    const st = out.get(c)!;
    st.open = true;
    st.text = dry ? 'Checking what would change' : 'Installing';
    render();
    try {
      const said = await store.installAgents([c], dry);
      st.text = said.join('\n');
      if (!dry) {
        await store.refreshWorkspace();
        await store.refreshAgents();
        ctx.toast('Installed', 'ok');
      }
    } catch (e) {
      st.text = e instanceof Error ? e.message : String(e);
    }
    render();
    setClass(row, 'is-done', true);
  }

  for (const c of CLIENTS) {
    const row = q(root, `[data-client=${c.id}]`);
    q(row, '[data-act=dry]').addEventListener('click', () => {
      const st = out.get(c.id)!;
      if (st.open && st.text && !st.text.startsWith('Installing')) {
        st.open = false;
        render();
        return;
      }
      void run(c.id, true);
    });
    q(row, '[data-act=install]').addEventListener('click', () => void run(c.id, false));
  }

  for (const b of Array.from(root.querySelectorAll<HTMLButtonElement>('[data-copy]'))) {
    b.addEventListener('click', () => {
      const t = q(root, `[data-v=${b.dataset.copy}]`).textContent ?? '';
      if (t) copyText(ctx.toast, t);
    });
  }

  q(root, '[data-act=forget]').addEventListener('click', async () => {
    const ok = await ctx.dialogs.confirm({ title: 'Forget all approvals', text: 'Every agent will be asked again, including the ones you chose to remember.', ok: 'Forget all', danger: true });
    if (!ok) return;
    try {
      await store.forgetAgents();
      ctx.toast('Approvals forgotten', 'ok');
    } catch (e) {
      ctx.toast(e instanceof Error ? e.message : String(e), 'error');
    }
  });

  function chips(group: 'session' | 'remembered', keys: string[]): void {
    const box = q(root, `[data-g=${group}]`);
    const list = keys.length ? keys : ['__none'];
    patchList(box, list, {
      key: (k) => k,
      create: () => el('<span class="chip"></span>'),
      update: (n, k) => {
        setText(n, k === '__none' ? 'None' : k);
        setClass(n, 'ag-chip-none', k === '__none');
      },
    });
  }

  function render(): void {
    const a = store.state.agents;
    seg.set(a.policy);
    const lock = a.forced;
    for (const b of Array.from(seg.el.querySelectorAll('button'))) setDisabled(b, lock);
    setText(policyText, POLICY_TEXT[a.policy] ?? '');
    setText(note, lock ? 'The policy is set by FORMPROMO_AGENTS when the engine starts, so it cannot be changed here.' : '');

    const w = store.state.workspace;
    for (const c of CLIENTS) {
      const row = q(root, `[data-client=${c.id}]`);
      const info = w?.clients[c.id];
      const bin = info ? info.installed : a.clients[c.id];
      const binChip = q(row, '[data-b=bin]');
      setText(binChip, bin === undefined ? 'Checking' : bin ? 'Installed' : 'Not installed');
      setAttr(binChip, 'data-tone', bin === undefined ? null : bin ? 'ok' : 'warn');
      const mcp = q(row, '[data-b=mcp]');
      setText(mcp, info ? (info.mcp ? 'MCP set up' : 'MCP not set up') : 'MCP');
      setAttr(mcp, 'data-tone', info ? (info.mcp ? 'ok' : 'warn') : null);
      const sk = q(row, '[data-b=skill]');
      setText(sk, info ? (info.skill ? 'Skill installed' : 'Skill missing') : 'Skill');
      setAttr(sk, 'data-tone', info ? (info.skill ? 'ok' : 'warn') : null);
      const again = !!info && info.mcp && info.skill;
      setText(q(row, '[data-act=install]'), again ? 'Reinstall' : 'Install');
      const st = out.get(c.id)!;
      const said = q(row, '.ag-said');
      setHidden(said, !st.open);
      setText(q(row, '.ag-said-text'), st.text);
      setAttr(q(row, '[data-act=dry]'), 'aria-expanded', st.open ? 'true' : 'false');
    }

    setText(q(root, '[data-v=mcp]'), w ? [w.mcp.command, ...w.mcp.args].join(' ') : '');
    setText(q(root, '[data-v=http]'), w?.http ?? '');
    setText(q(root, '[data-v=folder]'), w?.folder ?? '');
    for (const v of ['mcp', 'http', 'folder']) setTitle(q(root, `[data-v=${v}]`), q(root, `[data-v=${v}]`).textContent ?? '');

    chips('session', a.session);
    chips('remembered', a.remembered);
    setText(q(root, '.ag-windows'), `${a.windows} ${a.windows === 1 ? 'window' : 'windows'} open`);
    setDisabled(q<HTMLButtonElement>(root, '[data-act=forget]'), !a.session.length && !a.remembered.length);

    const rows = [...a.activity].sort((x, y) => y.at - x.at).slice(0, 200);
    setHidden(feedEmpty, rows.length > 0);
    setText(q(root, '.ag-feed-count'), rows.length ? `latest ${rows.length}` : '');
    patchList<ActivityEntry>(feed, rows, {
      key: (r) => `${r.at}:${r.client}:${r.tool}`,
      create: () => el('<div class="ag-act"><span class="ag-act-t tabular"></span><span class="ag-act-c"></span><span class="ag-act-tool mono"></span><span class="chip ag-act-o"></span></div>'),
      update: (n, r) => {
        setText(q(n, '.ag-act-t'), new Date(r.at * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        setText(q(n, '.ag-act-c'), r.client);
        setTitle(q(n, '.ag-act-c'), r.client);
        setText(q(n, '.ag-act-tool'), r.tool);
        const o = q(n, '.ag-act-o');
        setText(o, r.outcome);
        setAttr(o, 'data-tone', r.outcome === 'ok' ? 'ok' : r.outcome === 'refused' ? 'warn' : 'error');
      },
    });
  }

  const offs = [store.events.on('agents', render), store.events.on('activity', render), store.events.on('workspace', render)];
  render();
  void store.refreshWorkspace();

  return {
    shown() {
      void store.refreshAgents();
      void store.refreshWorkspace();
    },
    dispose() {
      offs.forEach((off) => off());
    },
  };
};

const descriptor: PanelDescriptor = {
  id: 'agents',
  title: 'Agents',
  icon: 'agents',
  order: 80,
  placement: 'page',
  badge: (store) => (store.state.asks.length ? { text: String(store.state.asks.length), tone: 'warn' } : null),
  mount,
};

export default descriptor;
