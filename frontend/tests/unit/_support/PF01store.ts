import { vi } from 'vitest';
import { Emitter } from '@src/engine/events';
import type { Client } from '@src/engine/client';
import { Prefs } from '@src/engine/prefs';
import { Store } from '@src/engine/store';
import type { Kit, Template } from '@src/engine/types';

export type Handler = (method: string, path: string, body: unknown) => unknown;

export interface Call {
  method: string;
  path: string;
  body: unknown;
}

export function makeStore(handler: Handler): { store: Store; prefs: Prefs; calls: Call[]; socket: { events: Emitter<never>; connect: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> }; client: Client } {
  const calls: Call[] = [];
  const run = (method: string) =>
    vi.fn(async (path: string, body?: unknown) => {
      calls.push({ method, path, body });
      return handler(method, path, body);
    });
  const socket = { events: new Emitter<never>(), connect: vi.fn(), close: vi.fn() };
  const client = { socket, get: run('GET'), post: run('POST'), patch: run('PATCH'), put: run('PUT'), del: run('DELETE') } as unknown as Client;
  const prefs = new Prefs();
  return { store: new Store(client, prefs), prefs, calls, socket, client };
}

export const kitOf = (id = 'k1', extra: Partial<Kit> = {}): Kit =>
  ({ id, name: id, info: { a: 1 }, style: { s: 1 }, assets: [], music: [], targets: [], ...extra }) as unknown as Kit;

export const templateOf = (id = 't1', extra: Partial<Template> = {}): Template =>
  ({ id, name: id, origin: 'user', version: '1', hosts: [], aspects: ['16:9', '9:16'], scenes: {}, cuts: [{ id: 'main', sequence: [] }, { id: 'short', sequence: [] }], ...extra }) as unknown as Template;

export function deferred<T>(): { promise: Promise<T>; resolve(v: T): void; reject(e: unknown): void } {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}

export const flush = async (): Promise<void> => {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
};
