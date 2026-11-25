import { vi } from 'vitest';

export class FakeSocket {
  static all: FakeSocket[] = [];
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readyState = 0;
  binaryType = 'blob';
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  private readonly listeners = new Map<string, Array<(ev: never) => void>>();

  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }

  static reset(): void {
    FakeSocket.all = [];
  }

  static last(): FakeSocket {
    const s = FakeSocket.all[FakeSocket.all.length - 1];
    if (!s) throw new Error('no socket was opened');
    return s;
  }

  addEventListener(type: string, fn: (ev: never) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.readyState = 3;
  }

  open(): void {
    this.readyState = 1;
    this.onopen?.();
    for (const fn of this.listeners.get('open') ?? []) fn(undefined as never);
  }

  message(data: unknown): void {
    this.onmessage?.({ data });
    for (const fn of this.listeners.get('message') ?? []) fn({ data } as never);
  }

  drop(code = 1006): void {
    this.readyState = 3;
    this.onclose?.({ code });
    for (const fn of this.listeners.get('close') ?? []) fn({ code } as never);
  }
}

export function installSocket(): void {
  FakeSocket.reset();
  vi.stubGlobal('WebSocket', FakeSocket);
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

export function text(body: string, status = 200, type = 'text/plain'): Response {
  return new Response(body, { status, headers: { 'content-type': type } });
}
