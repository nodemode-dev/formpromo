import { Emitter } from './events';
import { signedUrl } from './signed-url';

export const LOCAL_HEADERS: Record<string, string> = { 'x-formpromo-local': '1' };

export interface ServerEvent {
  type: string;
  [key: string]: unknown;
}

export class RpcFailure extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown = null) {
    super(message);
  }
}

export function wsUrl(path: string): string {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}${path}`;
}

function detailOf(raw: string, status: number): { text: string; body: unknown } {
  try {
    const j = JSON.parse(raw) as { detail?: unknown; error?: unknown };
    const d = j.detail ?? j.error;
    if (typeof d === 'string') return { text: d, body: j };
    if (Array.isArray(d)) return { text: d.map((x) => (typeof x === 'string' ? x : (x as { msg?: string }).msg ?? JSON.stringify(x))).join('; '), body: j };
    if (d && typeof d === 'object') return { text: String((d as { detail?: string }).detail ?? JSON.stringify(d)), body: j };
    return { text: raw || `request failed (${status})`, body: j };
  } catch {
    return { text: raw || `request failed (${status})`, body: null };
  }
}

let deniedHook: (() => void) | null = null;
export function onDenied(fn: () => void): void {
  deniedHook = fn;
}

let changedHook: (() => void) | null = null;
export function onChanged(fn: (() => void) | null): void {
  changedHook = fn;
}

export async function api<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  for (const [k, v] of Object.entries(LOCAL_HEADERS)) headers.set(k, v);
  let body = init.body;
  if (body && typeof body === 'object' && !(body instanceof FormData) && !(body instanceof Blob) && !(body instanceof URLSearchParams) && !(body instanceof ArrayBuffer)) {
    body = JSON.stringify(body);
  }
  if (typeof body === 'string' && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const res = await fetch(path, { ...init, body: body as BodyInit | null | undefined, headers, credentials: 'same-origin' });
  if (!res.ok) {
    const { text, body: parsed } = detailOf(await res.text(), res.status);
    if (res.status === 403) deniedHook?.();
    throw new RpcFailure(text, res.status, parsed);
  }
  if (init.method && init.method !== 'GET') changedHook?.();
  const type = res.headers.get('content-type') || '';
  return (type.includes('json') ? await res.json() : await res.text()) as T;
}

export const get = <T = unknown>(path: string): Promise<T> => api<T>(path);
export const post = <T = unknown>(path: string, body?: unknown): Promise<T> => api<T>(path, { method: 'POST', body: body === undefined ? undefined : (body as BodyInit) });
export const patch = <T = unknown>(path: string, body: unknown): Promise<T> => api<T>(path, { method: 'PATCH', body: body as BodyInit });
export const put = <T = unknown>(path: string, body: unknown): Promise<T> => api<T>(path, { method: 'PUT', body: body as BodyInit });
export const del = <T = unknown>(path: string): Promise<T> => api<T>(path, { method: 'DELETE' });

export interface UploadHandle<T> {
  promise: Promise<T>;
  abort(): void;
}

export function upload<T = unknown>(path: string, form: FormData, onProgress?: (done: number, total: number) => void): UploadHandle<T> {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<T>((resolve, reject) => {
    xhr.open('POST', path);
    for (const [k, v] of Object.entries(LOCAL_HEADERS)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded, e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as T);
        } catch {
          resolve(xhr.responseText as unknown as T);
        }
        changedHook?.();
        return;
      }
      const { text, body } = detailOf(xhr.responseText, xhr.status);
      if (xhr.status === 403) deniedHook?.();
      reject(new RpcFailure(text, xhr.status, body));
    };
    xhr.onerror = () => reject(new RpcFailure('the engine could not be reached', 0));
    xhr.onabort = () => reject(new RpcFailure('upload cancelled', -1));
    xhr.send(form);
  });
  return { promise, abort: () => xhr.abort() };
}

export interface SocketEvents {
  open: undefined;
  close: undefined;
  denied: undefined;
  fail: number;
  event: ServerEvent;
}

export const STREAM_PATH = '/api/agent/agents/stream';
const BEAT_MS = 20000;
const PONG_MS = 3000;
const LATE_MS = 1000;
const OPEN_MS = 6000;

export function onReturn(fn: () => void): () => void {
  const seen = (): void => {
    if (document.visibilityState === 'visible') fn();
  };
  const names = ['pageshow', 'focus', 'online', 'form-resume'];
  const shown = ['visibilitychange', 'resume'];
  for (const n of shown) document.addEventListener(n, seen);
  for (const n of names) window.addEventListener(n, seen);
  return () => {
    for (const n of shown) document.removeEventListener(n, seen);
    for (const n of names) window.removeEventListener(n, seen);
  };
}

export class Socket {
  readonly events = new Emitter<SocketEvents>();
  readonly typed = new Emitter<Record<string, ServerEvent>>();
  private ws: WebSocket | null = null;
  private retry = 250;
  private timer: number | undefined;
  private beat: number | undefined;
  private probe: number | undefined;
  private opening: number | undefined;
  private asked = 0;
  private unbind: (() => void) | null = null;
  private stopped = false;
  private fails = 0;
  connected = false;

  connect(): void {
    this.stopped = false;
    window.clearTimeout(this.timer);
    this.unbind ??= onReturn(() => this.check());
    this.beat ??= window.setInterval(() => {
      if (document.visibilityState === 'visible') this.check();
    }, BEAT_MS);
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    this.forget();
    const ws = new WebSocket(wsUrl(signedUrl(STREAM_PATH)));
    this.ws = ws;
    let opened = false;
    const lost = (code: number): void => {
      if (this.ws !== ws) return;
      this.forget();
      const was = this.connected;
      this.connected = false;
      if (code === 4403) {
        this.stop();
        this.events.emit('denied', undefined);
        return;
      }
      if (was) this.events.emit('close', undefined);
      if (!opened) {
        this.fails += 1;
        this.events.emit('fail', this.fails);
      }
      if (this.stopped) return;
      this.timer = window.setTimeout(() => this.connect(), this.retry);
      this.retry = Math.min(4000, this.retry * 2);
    };
    this.opening = window.setTimeout(() => lost(0), OPEN_MS);
    ws.onopen = () => {
      if (this.ws !== ws) return;
      window.clearTimeout(this.opening);
      opened = true;
      this.fails = 0;
      this.retry = 250;
      this.connected = true;
      this.events.emit('open', undefined);
    };
    ws.onmessage = (ev) => {
      if (this.ws === ws) this.receive(String(ev.data));
    };
    ws.onclose = (ev) => lost(ev.code);
    ws.onerror = () => undefined;
  }

  close(): void {
    this.stop();
    this.forget();
    this.connected = false;
  }

  check(): void {
    if (this.stopped || !this.beat) return;
    const ws = this.ws;
    if (!ws || ws.readyState >= WebSocket.CLOSING) this.renew();
    else if (ws.readyState === WebSocket.OPEN && this.probe === undefined) this.ping(ws);
  }

  private ping(ws: WebSocket): void {
    this.asked += 1;
    const sent = performance.now();
    this.probe = window.setTimeout(() => {
      this.probe = undefined;
      if (this.ws !== ws) return;
      if (performance.now() - sent > PONG_MS + LATE_MS) this.ping(ws);
      else this.renew();
    }, PONG_MS);
    ws.send(JSON.stringify({ type: 'ping', n: this.asked }));
  }

  private renew(): void {
    this.forget();
    this.retry = 250;
    this.connect();
  }

  private forget(): void {
    window.clearTimeout(this.probe);
    window.clearTimeout(this.opening);
    this.probe = undefined;
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  private stop(): void {
    this.stopped = true;
    window.clearTimeout(this.timer);
    window.clearInterval(this.beat);
    this.beat = undefined;
    this.unbind?.();
    this.unbind = null;
  }

  private receive(text: string): void {
    let msg: ServerEvent;
    try {
      msg = JSON.parse(text) as ServerEvent;
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'pong') {
      if (msg.n !== this.asked) return;
      window.clearTimeout(this.probe);
      this.probe = undefined;
      return;
    }
    this.events.emit('event', msg);
    this.typed.emit(msg.type, msg);
  }
}

export class Client {
  readonly socket = new Socket();
  readonly api = api;
  readonly get = get;
  readonly post = post;
  readonly patch = patch;
  readonly put = put;
  readonly del = del;
  readonly upload = upload;
}
