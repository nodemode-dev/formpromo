import type { FitAddon } from '@xterm/addon-fit';
import type { Terminal } from '@xterm/xterm';
import { wsUrl } from '../engine/client';
import { Emitter } from '../engine/events';
import type { TermInfo } from '../engine/types';
import { el, escapeHtml, setHidden } from './dom';

type Libs = { Terminal: typeof import('@xterm/xterm').Terminal; FitAddon: typeof import('@xterm/addon-fit').FitAddon };

interface Session {
  info: TermInfo;
  term: Terminal;
  fit: FitAddon;
  host: HTMLElement;
  socket: WebSocket | null;
  gone: boolean;
  tries: number;
  timer: number | undefined;
}

export interface TerminalViewEvents {
  exit: { id: string; code: number | null };
  gone: { id: string };
  active: { id: string | null };
}

const token = (name: string, fallback: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export class TerminalView {
  readonly events = new Emitter<TerminalViewEvents>();
  private readonly sessions = new Map<string, Session>();
  private libs: Promise<Libs> | null = null;
  private active: string | null = null;
  private readonly ro: ResizeObserver;
  private fitTimer: number | undefined;

  constructor(private readonly stage: HTMLElement) {
    this.ro = new ResizeObserver(() => {
      window.clearTimeout(this.fitTimer);
      this.fitTimer = window.setTimeout(() => this.fit(), 60);
    });
    this.ro.observe(stage);
    document.addEventListener('nm:ui-settings-changed', this.onTheme);
  }

  private readonly onTheme = (): void => {
    const theme = this.theme();
    for (const s of this.sessions.values()) s.term.options.theme = theme;
  };

  private load(): Promise<Libs> {
    this.libs ??= Promise.all([import('@xterm/xterm'), import('@xterm/addon-fit'), import('@xterm/xterm/css/xterm.css')]).then(([x, f]) => ({ Terminal: x.Terminal, FitAddon: f.FitAddon }));
    return this.libs;
  }

  private theme(): Record<string, string> {
    return {
      background: token('--bg-primary', '#111111'),
      foreground: token('--text-primary', '#f7f7f7'),
      cursor: token('--accent-color', '#ff4f7a'),
      cursorAccent: token('--bg-primary', '#111111'),
      selectionBackground: token('--accent-color-dim', '#ff4f7a33'),
      black: token('--bg-tertiary', '#222127'),
      red: token('--danger', '#ef4444'),
      green: token('--ok', '#22c55e'),
      yellow: token('--warn', '#fbbf24'),
      blue: token('--info', '#60a5fa'),
      magenta: token('--violet', '#9a5cff'),
      cyan: token('--info', '#60a5fa'),
      white: token('--text-secondary', '#a4a4a4'),
      brightBlack: token('--text-muted', '#717072'),
      brightWhite: token('--text-primary', '#f7f7f7'),
    };
  }

  has(id: string): boolean {
    return this.sessions.has(id);
  }

  ids(): string[] {
    return [...this.sessions.keys()];
  }

  activeId(): string | null {
    return this.active;
  }

  size(): { cols: number; rows: number } {
    const s = this.active ? this.sessions.get(this.active) : null;
    return s ? { cols: s.term.cols, rows: s.term.rows } : { cols: 100, rows: 20 };
  }

  async attach(info: TermInfo, show = true): Promise<void> {
    if (this.sessions.has(info.id)) {
      if (show) this.activate(info.id);
      return;
    }
    const { Terminal, FitAddon } = await this.load();
    if (this.sessions.has(info.id)) return;
    const term = new Terminal({
      fontFamily: token('--font-mono', 'monospace'),
      fontSize: 12.5,
      lineHeight: 1.2,
      cursorBlink: true,
      scrollback: 8000,
      allowProposedApi: false,
      theme: this.theme(),
      overviewRuler: { width: 0 },
    });
    term.attachCustomKeyEventHandler((e) => !((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === 'KeyJ'));
    const fit = new FitAddon();
    term.loadAddon(fit);
    const host = el(`<div class="term-screen" data-id="${escapeHtml(info.id)}" hidden></div>`);
    this.stage.appendChild(host);
    const s: Session = { info, term, fit, host, socket: null, gone: false, tries: 0, timer: undefined };
    this.sessions.set(info.id, s);
    term.open(host);
    term.onData((data) => {
      if (s.socket?.readyState === WebSocket.OPEN) s.socket.send(JSON.stringify({ type: 'input', data }));
    });
    term.onResize(({ cols, rows }) => {
      if (s.socket?.readyState === WebSocket.OPEN) s.socket.send(JSON.stringify({ type: 'resize', cols, rows }));
    });
    if (show || !this.active) this.activate(info.id);
    this.connect(s);
  }

  private connect(s: Session): void {
    const socket = new WebSocket(wsUrl(`/api/terminal/${encodeURIComponent(s.info.id)}/stream`));
    socket.binaryType = 'arraybuffer';
    s.socket = socket;
    let opened = false;
    socket.addEventListener('open', () => {
      opened = true;
      s.tries = 0;
      s.term.reset();
      this.sendSize(s);
    });
    socket.addEventListener('message', (ev) => {
      if (typeof ev.data === 'string') {
        s.term.write(ev.data);
        return;
      }
      try {
        const msg = JSON.parse(new TextDecoder().decode(ev.data as ArrayBuffer)) as { type?: string; code?: number };
        if (msg.type === 'exit') {
          s.gone = true;
          s.term.write(`\r\n[process exited${msg.code === undefined || msg.code === null ? '' : ` with code ${msg.code}`}]\r\n`);
          this.events.emit('exit', { id: s.info.id, code: msg.code ?? null });
        }
      } catch {
        return;
      }
    });
    socket.addEventListener('close', (ev) => {
      if (s.socket !== socket) return;
      s.socket = null;
      if (s.gone || !this.sessions.has(s.info.id)) return;
      if (ev.code === 4404 || (!opened && s.tries >= 3)) {
        s.gone = true;
        this.events.emit('gone', { id: s.info.id });
        return;
      }
      s.tries += 1;
      s.timer = window.setTimeout(() => this.connect(s), Math.min(4000, 250 * 2 ** s.tries));
    });
  }

  private sendSize(s: Session): void {
    if (s.socket?.readyState === WebSocket.OPEN) s.socket.send(JSON.stringify({ type: 'resize', cols: s.term.cols, rows: s.term.rows }));
  }

  activate(id: string | null): void {
    this.active = id;
    for (const [k, s] of this.sessions) setHidden(s.host, k !== id);
    if (id) {
      requestAnimationFrame(() => {
        this.fit();
        this.sessions.get(id)?.term.focus();
      });
    }
    this.events.emit('active', { id });
  }

  revive(id: string): void {
    const s = this.sessions.get(id);
    if (!s) return;
    s.gone = false;
    s.tries = 0;
    if (!s.socket) this.connect(s);
  }

  focus(): void {
    if (this.active) this.sessions.get(this.active)?.term.focus();
  }

  fit(): void {
    const s = this.active ? this.sessions.get(this.active) : null;
    if (!s || s.host.hidden || s.host.clientWidth < 80 || s.host.clientHeight < 60) return;
    try {
      s.fit.fit();
      this.sendSize(s);
    } catch {
      return;
    }
  }

  detach(id: string): void {
    const s = this.sessions.get(id);
    if (!s) return;
    window.clearTimeout(s.timer);
    s.gone = true;
    s.socket?.close();
    s.term.dispose();
    s.host.remove();
    this.sessions.delete(id);
    if (this.active === id) this.activate([...this.sessions.keys()][0] ?? null);
  }

  dispose(): void {
    this.ro.disconnect();
    document.removeEventListener('nm:ui-settings-changed', this.onTheme);
    for (const id of [...this.sessions.keys()]) this.detach(id);
  }
}
