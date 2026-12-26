import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client, LOCAL_HEADERS, RpcFailure, STREAM_PATH, Socket, api, del, get, onDenied, patch, post, put, upload, wsUrl } from '@src/engine/client';
import { FakeSocket, installSocket, json, text } from '../_support/PF01';

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  onDenied(() => undefined);
  vi.unstubAllGlobals();
});

const lastCall = (): { path: string; init: RequestInit; headers: Headers } => {
  const [path, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as [string, RequestInit];
  return { path, init, headers: init.headers as Headers };
};

describe('api request building', () => {
  it('always sends the local header and the same origin credentials', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({ ok: 1 })));
    await get('/api/x');
    const c = lastCall();
    expect(c.path).toBe('/api/x');
    expect(c.headers.get('x-formpromo-local')).toBe('1');
    expect(c.init.credentials).toBe('same-origin');
  });

  it('keeps caller headers and does not let them remove the local header', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
    await api('/api/x', { headers: { 'x-extra': 'y' } });
    expect(lastCall().headers.get('x-extra')).toBe('y');
    expect(lastCall().headers.get('x-formpromo-local')).toBe(LOCAL_HEADERS['x-formpromo-local']);
  });

  it('serialises a plain object body as JSON with a json content type', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
    await post('/api/x', { a: 1, b: [2] });
    const c = lastCall();
    expect(c.init.method).toBe('POST');
    expect(c.init.body).toBe('{"a":1,"b":[2]}');
    expect(c.headers.get('content-type')).toBe('application/json');
  });

  it('serialises an array body as JSON', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
    await put('/api/x', [1, 2]);
    expect(lastCall().init.body).toBe('[1,2]');
  });

  it('leaves a string body alone but still labels it json when no type was given', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
    await api('/api/x', { method: 'POST', body: '{"raw":true}' });
    expect(lastCall().init.body).toBe('{"raw":true}');
    expect(lastCall().headers.get('content-type')).toBe('application/json');
  });

  it('does not override a caller content type on a string body', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
    await api('/api/x', { method: 'POST', body: 'a,b', headers: { 'content-type': 'text/csv' } });
    expect(lastCall().headers.get('content-type')).toBe('text/csv');
  });

  it('passes FormData, Blob and URLSearchParams through untouched with no forced content type', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
    const form = new FormData();
    form.set('f', 'v');
    await api('/api/x', { method: 'POST', body: form });
    expect(lastCall().init.body).toBe(form);
    expect(lastCall().headers.has('content-type')).toBe(false);
    const blob = new Blob(['abc']);
    await api('/api/x', { method: 'POST', body: blob });
    expect(lastCall().init.body).toBe(blob);
    const params = new URLSearchParams({ q: '1' });
    await api('/api/x', { method: 'POST', body: params });
    expect(lastCall().init.body).toBe(params);
  });

  it('sends no body and no content type for a bodiless post', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
    await post('/api/x');
    expect(lastCall().init.body).toBeUndefined();
    expect(lastCall().headers.has('content-type')).toBe(false);
  });

  it('uses the right verbs for patch, put and del', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({})));
    await patch('/a', { x: 1 });
    expect(lastCall().init.method).toBe('PATCH');
    await put('/a', { x: 1 });
    expect(lastCall().init.method).toBe('PUT');
    await del('/a');
    expect(lastCall().init.method).toBe('DELETE');
    await get('/a');
    expect(lastCall().init.method).toBeUndefined();
  });
});

describe('api responses', () => {
  it('parses a json response and returns text for other types', async () => {
    fetchMock.mockResolvedValueOnce(json({ a: 1 }));
    expect(await get('/x')).toEqual({ a: 1 });
    fetchMock.mockResolvedValueOnce(text('plain words'));
    expect(await get('/x')).toBe('plain words');
  });

  it('treats a missing content type as text', async () => {
    fetchMock.mockResolvedValueOnce(new Response('hello'));
    const out = await get<string>('/x');
    expect(typeof out).toBe('string');
    expect(out).toBe('hello');
  });

  it('throws RpcFailure carrying status and parsed body, using a string detail as the message', async () => {
    fetchMock.mockResolvedValue(json({ detail: 'kit not found', extra: 1 }, 404));
    const err = await get('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(RpcFailure);
    const f = err as RpcFailure;
    expect(f.message).toBe('kit not found');
    expect(f.status).toBe(404);
    expect(f.body).toEqual({ detail: 'kit not found', extra: 1 });
  });

  it('falls back to the error field when there is no detail', async () => {
    fetchMock.mockResolvedValue(json({ error: 'bad thing' }, 400));
    await expect(get('/x')).rejects.toThrow('bad thing');
  });

  it('joins validation error entries, using msg for objects and the text for strings', async () => {
    fetchMock.mockResolvedValue(json({ detail: [{ msg: 'field required', loc: ['a'] }, 'plain', { other: 1 }] }, 422));
    await expect(get('/x')).rejects.toThrow('field required; plain; {"other":1}');
  });

  it('uses the nested detail text of an object detail and stringifies it otherwise', async () => {
    fetchMock.mockResolvedValueOnce(json({ detail: { detail: 'nested words' } }, 409));
    await expect(get('/x')).rejects.toThrow('nested words');
    fetchMock.mockResolvedValueOnce(json({ detail: { code: 7 } }, 409));
    await expect(get('/x')).rejects.toThrow('{"code":7}');
  });

  it('uses the raw text when the error body is not json and a status message when it is empty', async () => {
    fetchMock.mockResolvedValueOnce(text('upstream exploded', 502));
    const a = await get('/x').catch((e: unknown) => e as RpcFailure);
    expect(a.message).toBe('upstream exploded');
    expect(a.body).toBeNull();
    fetchMock.mockResolvedValueOnce(text('', 503));
    const b = await get('/x').catch((e: unknown) => e as RpcFailure);
    expect(b.message).toBe('request failed (503)');
  });

  it('uses a status message for json without a detail and an empty object', async () => {
    fetchMock.mockResolvedValue(text('{}', 500, 'application/json'));
    const e = await get('/x').catch((x: unknown) => x as RpcFailure);
    expect(e.status).toBe(500);
    expect(e.message).toBe('{}');
  });

  it('calls the denied hook on 403 only', async () => {
    const hook = vi.fn();
    onDenied(hook);
    fetchMock.mockResolvedValueOnce(json({ detail: 'no' }, 404));
    await get('/x').catch(() => undefined);
    expect(hook).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(json({ detail: 'no' }, 403));
    await expect(get('/x')).rejects.toBeInstanceOf(RpcFailure);
    expect(hook).toHaveBeenCalledTimes(1);
  });

  it('lets network failures through unchanged', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(get('/x')).rejects.toBeInstanceOf(TypeError);
  });
});

describe('wsUrl', () => {
  it('uses ws for http pages and wss for https pages with the same host', () => {
    window.happyDOM.setURL('http://127.0.0.1:8350/app');
    expect(wsUrl('/s')).toBe('ws://127.0.0.1:8350/s');
    window.happyDOM.setURL('https://example.test/app');
    expect(wsUrl('/s')).toBe('wss://example.test/s');
  });
});

class FakeXhr {
  static last: FakeXhr;
  status = 0;
  responseText = '';
  headers: Record<string, string> = {};
  upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  opened: [string, string] | null = null;
  sent: unknown = null;
  aborted = false;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, path: string): void {
    this.opened = [method, path];
  }
  setRequestHeader(k: string, v: string): void {
    this.headers[k] = v;
  }
  send(body: unknown): void {
    this.sent = body;
  }
  abort(): void {
    this.aborted = true;
    this.onabort?.();
  }
  finish(status: number, body: string): void {
    this.status = status;
    this.responseText = body;
    this.onload?.();
  }
}

describe('upload', () => {
  beforeEach(() => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
  });

  it('posts the form with the local header and resolves parsed json', async () => {
    const form = new FormData();
    const h = upload<{ id: string }>('/api/up', form);
    expect(FakeXhr.last.opened).toEqual(['POST', '/api/up']);
    expect(FakeXhr.last.headers['x-formpromo-local']).toBe('1');
    expect(FakeXhr.last.sent).toBe(form);
    FakeXhr.last.finish(201, '{"id":"a1"}');
    await expect(h.promise).resolves.toEqual({ id: 'a1' });
  });

  it('resolves the raw text when a successful reply is not json', async () => {
    const h = upload('/api/up', new FormData());
    FakeXhr.last.finish(200, 'stored');
    await expect(h.promise).resolves.toBe('stored');
  });

  it('reports progress only when the length is computable', () => {
    const seen = vi.fn();
    upload('/api/up', new FormData(), seen);
    FakeXhr.last.upload.onprogress?.({ lengthComputable: false, loaded: 1, total: 0 });
    FakeXhr.last.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 });
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen).toHaveBeenCalledWith(5, 10);
  });

  it('rejects a failed status with the engine message and notifies the denied hook on 403', async () => {
    const hook = vi.fn();
    onDenied(hook);
    const h = upload('/api/up', new FormData());
    FakeXhr.last.finish(403, '{"detail":"not your window"}');
    const err = await h.promise.catch((e: unknown) => e as RpcFailure);
    expect(err).toBeInstanceOf(RpcFailure);
    expect(err.message).toBe('not your window');
    expect(err.status).toBe(403);
    expect(hook).toHaveBeenCalledTimes(1);
  });

  it('rejects with status 0 when the engine cannot be reached', async () => {
    const h = upload('/api/up', new FormData());
    FakeXhr.last.onerror?.();
    const err = await h.promise.catch((e: unknown) => e as RpcFailure);
    expect(err.status).toBe(0);
  });

  it('abort rejects with status -1', async () => {
    const h = upload('/api/up', new FormData());
    h.abort();
    const err = await h.promise.catch((e: unknown) => e as RpcFailure);
    expect(FakeXhr.last.aborted).toBe(true);
    expect(err.status).toBe(-1);
  });
});

describe('Socket', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    installSocket();
    window.happyDOM.setURL('http://127.0.0.1:8350/');
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('connects to the stream path and reports open', () => {
    const s = new Socket();
    const open = vi.fn();
    s.events.on('open', open);
    s.connect();
    expect(FakeSocket.last().url).toBe(`ws://127.0.0.1:8350${STREAM_PATH}`);
    expect(s.connected).toBe(false);
    FakeSocket.last().open();
    expect(s.connected).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('does not open a second socket while one is connecting or open', () => {
    const s = new Socket();
    s.connect();
    s.connect();
    expect(FakeSocket.all).toHaveLength(1);
    FakeSocket.last().open();
    s.connect();
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('asks every 20 seconds while open and keeps a link that answers', () => {
    const s = new Socket();
    s.connect();
    const ws = FakeSocket.last();
    ws.open();
    vi.advanceTimersByTime(19999);
    expect(ws.sent).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(ws.sent).toEqual(['{"type":"ping","n":1}']);
    ws.message('{"type":"pong","n":1}');
    vi.advanceTimersByTime(20000);
    expect(ws.sent).toHaveLength(2);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('replaces a link that stays silent for three seconds without reporting a close', () => {
    const s = new Socket();
    const closed = vi.fn();
    const open = vi.fn();
    s.events.on('close', closed);
    s.events.on('open', open);
    s.connect();
    const ws = FakeSocket.last();
    ws.open();
    window.dispatchEvent(new CustomEvent('form-resume'));
    vi.advanceTimersByTime(2999);
    expect(ws.readyState).toBe(1);
    vi.advanceTimersByTime(1);
    expect(ws.readyState).toBe(3);
    expect(FakeSocket.last()).not.toBe(ws);
    FakeSocket.last().open();
    expect(open).toHaveBeenCalledTimes(2);
    expect(closed).not.toHaveBeenCalled();
    s.close();
  });

  it('emits generic and typed events for json messages and ignores malformed ones', () => {
    const s = new Socket();
    const any = vi.fn();
    const kits = vi.fn();
    s.events.on('event', any);
    s.typed.on('kits', kits);
    s.connect();
    const ws = FakeSocket.last();
    ws.open();
    ws.message('not json');
    ws.message('null');
    ws.message('{"noType":1}');
    ws.message('{"type":5}');
    expect(any).not.toHaveBeenCalled();
    ws.message('{"type":"kits","n":2}');
    ws.message('{"type":"other"}');
    expect(any).toHaveBeenCalledTimes(2);
    expect(kits).toHaveBeenCalledTimes(1);
    expect(kits).toHaveBeenCalledWith({ type: 'kits', n: 2 });
  });

  it('reconnects after a drop with a doubling delay capped at four seconds', () => {
    const s = new Socket();
    const closed = vi.fn();
    s.events.on('close', closed);
    s.connect();
    FakeSocket.last().open();
    FakeSocket.last().drop();
    expect(s.connected).toBe(false);
    expect(closed).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(249);
    expect(FakeSocket.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(2);
    const delays: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const before = FakeSocket.all.length;
      FakeSocket.last().drop();
      let waited = 0;
      while (FakeSocket.all.length === before) {
        vi.advanceTimersByTime(50);
        waited += 50;
      }
      delays.push(waited);
    }
    expect(delays).toEqual([500, 1000, 2000, 4000, 4000, 4000]);
  });

  it('resets the retry delay after a successful open', () => {
    const s = new Socket();
    s.connect();
    FakeSocket.last().drop();
    vi.advanceTimersByTime(250);
    FakeSocket.last().drop();
    vi.advanceTimersByTime(500);
    FakeSocket.last().open();
    FakeSocket.last().drop();
    vi.advanceTimersByTime(249);
    const count = FakeSocket.all.length;
    vi.advanceTimersByTime(1);
    expect(FakeSocket.all.length).toBe(count + 1);
  });

  it('counts failures that never opened and emits the running count without emitting close', () => {
    const s = new Socket();
    const fail = vi.fn();
    const closed = vi.fn();
    s.events.on('fail', fail);
    s.events.on('close', closed);
    s.connect();
    FakeSocket.last().drop();
    vi.advanceTimersByTime(250);
    FakeSocket.last().drop();
    expect(fail.mock.calls.map((c) => c[0])).toEqual([1, 2]);
    expect(closed).not.toHaveBeenCalled();
  });

  it('stops for good and reports denied on close code 4403', () => {
    const s = new Socket();
    const denied = vi.fn();
    s.events.on('denied', denied);
    s.connect();
    FakeSocket.last().open();
    FakeSocket.last().drop(4403);
    expect(denied).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('close prevents any reconnect', () => {
    const s = new Socket();
    s.connect();
    FakeSocket.last().open();
    s.close();
    FakeSocket.last().drop();
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('close cancels a pending reconnect timer', () => {
    const s = new Socket();
    s.connect();
    FakeSocket.last().drop();
    s.close();
    vi.advanceTimersByTime(60000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it('stops pinging after the socket closes', () => {
    const s = new Socket();
    s.connect();
    const ws = FakeSocket.last();
    ws.open();
    ws.drop(4403);
    vi.advanceTimersByTime(100000);
    expect(ws.sent).toEqual([]);
  });
});
