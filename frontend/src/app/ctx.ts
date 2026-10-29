import type { Catalog } from '../engine/catalog';
import type { Client } from '../engine/client';
import type { Prefs } from '../engine/prefs';
import type { Store } from '../engine/store';
import { Dialogs } from '../ui/dialogs';
import { icon } from '../ui/icons';
import type { PanelCtx, PanelId } from '../ui/panel';
import { Popup } from '../ui/popup';
import { tauriBridge } from '../ui/tauri';
import { toast } from '../ui/toast';

export interface CoreParts {
  client: Client;
  prefs: Prefs;
  store: Store;
  catalog: Catalog;
}

export function createCtx(core: CoreParts, go: (page: PanelId) => void): PanelCtx {
  const popup = new Popup();
  const dialogs = new Dialogs();
  return {
    store: core.store,
    client: core.client,
    prefs: core.prefs,
    catalog: core.catalog,
    toast,
    dialogs,
    popup,
    icons: icon,
    tauri: tauriBridge(),
    go,
  };
}
