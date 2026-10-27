import type { Client } from '../engine/client';
import type { Prefs } from '../engine/prefs';
import type { Store } from '../engine/store';
import type { Catalog } from '../engine/catalog';
import type { Dialogs } from './dialogs';
import type { icon } from './icons';
import type { Popup } from './popup';
import type { toast } from './toast';

export interface TauriBridge {
  pick(): Promise<string[] | null>;
  reveal(path: string): void;
}

export interface PanelCtx {
  store: Store;
  client: Client;
  prefs: Prefs;
  catalog: Catalog;
  toast: typeof toast;
  dialogs: Dialogs;
  popup: Popup;
  icons: typeof icon;
  tauri: TauriBridge | null;
  go(page: PanelId): void;
}

export type PanelId = 'kits' | 'style' | 'info' | 'templates' | 'editor' | 'preview' | 'outputs' | 'terminal' | 'agents';

export interface PanelHandle {
  shown?(): void;
  hidden?(): void;
  dispose?(): void;
}

export interface PanelBadge {
  text: string;
  tone: 'ok' | 'warn' | 'error';
}

export interface PanelDescriptor {
  id: PanelId;
  title: string;
  icon: string;
  order: number;
  placement: 'page' | 'dock';
  badge?: (store: Store) => PanelBadge | null;
  mount(host: HTMLElement, ctx: PanelCtx): PanelHandle;
}
