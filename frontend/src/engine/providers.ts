import { api } from './client';

export interface Provider { id: string; kind: 'preset' | 'custom'; name: string; base_url: string; model: string; key_ref: string }
export interface ProviderKey { id: string; present: boolean; last4: string | null; error?: string }
export interface Preset { id: string; name: string; base_url: string; local: boolean }
export interface ProvidersView { providers: { active: string; list: Provider[] }; assistant: { enabled: boolean }; keys: ProviderKey[]; presets: Preset[]; kept: string }
export interface WindowTool { id: string; title: string }
export interface AssistantStep { session: string; text: string; calls: Array<{ id: string; command: string }>; stopped?: boolean; provider: string; model: string }

type Listener = (view: ProvidersView) => void;

const listeners = new Set<Listener>();
let held: ProvidersView | null = null;
let asking: Promise<ProvidersView> | null = null;

function take(view: ProvidersView): ProvidersView {
  held = view;
  for (const fn of listeners) fn(view);
  return view;
}

const send = (path: string, body: unknown): Promise<ProvidersView> => api<ProvidersView>(path, { method: 'POST', body: JSON.stringify(body) });

export function loadProviders(): Promise<ProvidersView> {
  asking ??= api<ProvidersView>('/api/providers').then(take).finally(() => {
    asking = null;
  });
  return asking;
}

export function watchProviders(fn: Listener): () => void {
  listeners.add(fn);
  if (held) fn(held);
  else void loadProviders().catch(() => undefined);
  return () => {
    listeners.delete(fn);
  };
}

export const heldProviders = (): ProvidersView | null => held;

export async function saveProviders(patch: { providers?: ProvidersView['providers']; assistant?: { enabled: boolean } }): Promise<ProvidersView> {
  return take(await send('/api/providers', patch));
}

export async function saveKey(id: string, key: string): Promise<ProvidersView> {
  return take(await send('/api/providers/key', { id, key }));
}

export async function listModels(id: string): Promise<Array<{ id: string; messages: boolean }>> {
  return (await api<{ models: Array<{ id: string; messages: boolean }> }>('/api/providers/models', { method: 'POST', body: JSON.stringify({ id }) })).models;
}

export const providerAnswers = (id: string): Promise<{ id: string; address: string; answers: boolean }> =>
  api('/api/providers/answers', { method: 'POST', body: JSON.stringify({ id }) });

export function activeProvider(view: ProvidersView): Provider | undefined {
  return view.providers.list.find((p) => p.id === view.providers.active);
}

export const askAssistant = (body: { question?: string; window?: WindowTool[]; session?: string; results?: Array<{ id: string; text: string }> }): Promise<AssistantStep> =>
  api<AssistantStep>('/api/assistant', { method: 'POST', body: JSON.stringify(body) });

export const failure = (err: unknown): string => (err instanceof Error ? err.message : String(err));
