import '../styles/android.css';
import '../styles/handheld.css';
import { post } from '../engine/client';
import type { Store } from '../engine/store';
import { setHidden, setText } from './dom';
import { t } from './i18n';
import { toast } from './toast';

export interface AndroidBridge {
  termuxProbe(token: string): void;
  termuxAllow(token: string): void;
  termuxStart(token: string, id: string): void;
  renderFilm(token: string, spec: string): void;
  renderCancel(token: string): void;
  save(token: string, path: string, name: string, mime: string): void;
  saveFolder(token: string, path: string): void;
  reopen?(token: string): void;
}

interface Shared { path: string; name: string }
type Holder = {
  FormpromoAndroid?: AndroidBridge;
  __formpromoAndroidDone?: (token: string, said: string) => void;
  __formpromoRenderProgress?: (done: number, total: number) => void;
  __FORM_PLATFORM__?: { os?: string; form?: string };
  formpromoOpenFiles?: (items: Shared[]) => void;
};

const holder = window as unknown as Holder;
const waiting = new Map<string, (said: string) => void>();
let serial = 0;

export const onAndroid = (): boolean => document.documentElement.dataset.platform === 'android';

export function bridge(): AndroidBridge | null {
  return onAndroid() ? holder.FormpromoAndroid ?? null : null;
}

holder.__formpromoAndroidDone = (token: string, said: string): void => {
  const fn = waiting.get(token);
  waiting.delete(token);
  fn?.(said);
};

export function ask(start: (token: string) => void): Promise<string> {
  serial += 1;
  const token = `fp-${serial}-${Date.now()}`;
  return new Promise((done) => {
    waiting.set(token, done);
    start(token);
  });
}

export function offerReopen(card: HTMLElement): void {
  const b = bridge();
  const again = card.querySelector<HTMLButtonElement>('.ns-again');
  if (!b?.reopen || !again) return;
  again.addEventListener('click', () => {
    again.disabled = true;
    b.reopen?.('');
  });
  setHidden(again, false);
}

export function sayNoSession(card: HTMLElement): void {
  if (!bridge()?.reopen) return;
  setText(card.querySelector('.ns-title'), t('FormPromo did not finish opening'));
  setText(card.querySelector('.ns-text'), t('The window has no session with the engine. Try again opens it with a new key; your kits and templates are kept.'));
  offerReopen(card);
}

export interface Made { template?: string; job?: string; film?: string }

const saving = new Set<string>();

async function saveMade(from: Made): Promise<string> {
  const b = bridge();
  const id = JSON.stringify(from);
  if (!b || saving.has(id)) return '';
  saving.add(id);
  try {
    const made = await post<{ path: string; name: string }>('/api/android/outbox/made', from);
    const name = await ask((token) => b.save(token, made.path, made.name, /\.mp4$/i.test(made.name) ? 'video/mp4' : 'application/octet-stream'));
    if (name) toast(t('Saved {name}').replace('{name}', () => name), 'ok');
    return name;
  } catch (e) {
    toast(e instanceof Error ? e.message : String(e), 'error');
    return '';
  } finally {
    saving.delete(id);
  }
}

export function saveFromLink(link: HTMLAnchorElement, from: () => Made | null, saved?: (made: Made, name: string) => void): void {
  link.addEventListener('click', (e) => {
    if (!bridge()) return;
    e.preventDefault();
    const made = from();
    if (made) void saveMade(made).then((name) => (name ? saved?.(made, name) : undefined));
  });
}

export function onRenderProgress(fn: ((done: number, total: number) => void) | null): void {
  holder.__formpromoRenderProgress = fn ?? undefined;
}

function paintForm(): void {
  const form = holder.__FORM_PLATFORM__?.form;
  const next = form === 'desktop' || form === 'tablet' ? form : 'phone';
  if (document.documentElement.dataset.form !== next) document.documentElement.dataset.form = next;
}

type Defaults = () => { licence: string; role: string };

async function openShared(store: Store, defaults: Defaults, items: Shared[]): Promise<void> {
  const templates = items.filter((i) => /\.fptemplate$/i.test(i.name));
  const media = items.filter((i) => !templates.includes(i)).map((i) => i.path);
  for (const tpl of templates) window.dispatchEvent(new CustomEvent('formpromo:open-file', { detail: tpl.path }));
  if (!media.length) return;
  if (!store.state.kitId) {
    toast(t('Make or pick a kit first, then share the files again'), 'info');
    return;
  }
  const { licence, role } = defaults();
  if (!licence.trim()) {
    toast(t('Every file needs a licence: set Licence for new files in Preferences, General, then share the files again'), 'info');
    return;
  }
  await store.addPaths(media, { licence: licence.trim(), role: role.trim() || undefined });
  toast(t('Added {count} shared files to the kit').replace('{count}', String(media.length)), 'ok');
}

export function startAndroid(store: Store, defaults: Defaults): void {
  if (!onAndroid()) return;
  window.addEventListener('form-platform', paintForm);
  holder.formpromoOpenFiles = (items: Shared[]): void => {
    void openShared(store, defaults, Array.isArray(items) ? items : []).catch((e: unknown) => toast(e instanceof Error ? e.message : String(e), 'error'));
  };
}
