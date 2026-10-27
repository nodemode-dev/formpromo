// Extension: starter-groups
// Contributes: on first run, seeds a couple of example groups so the Groups
// panel isn't empty. Demonstrates the registry pattern — this feature is added
// purely by registering a module; the core engine is untouched.
import { register } from './registry.ts';
import { loadStr, saveStr } from '../engine/storage.ts';

const SEED_FLAG = 'icolab.seeded';

register({
  id: 'starter-groups',
  setup({ engine }) {
    if (loadStr(SEED_FLAG) === '1') return;
    if (engine.groups.length > 0) { saveStr(SEED_FLAG, '1'); return; }

    // Seed two illustrative groups drawn from the Customized set so there's
    // something to see immediately. Users can rename/delete freely.
    const toolbar = engine.createGroup('Toolbar', '#f97316');
    for (const name of ['run', 'stop', 'save', 'load', 'settings', 'download', 'upload', 'delete']) {
      engine.toggleInGroup(toolbar.id, `customized:${name}`);
    }
    const nav = engine.createGroup('Navigation', '#22d3ee');
    for (const name of ['chevronDown', 'chevronUp', 'chevronLeft', 'chevronRight', 'zoomIn', 'zoomOut', 'fitView']) {
      engine.toggleInGroup(nav.id, `customized:${name}`);
    }
    saveStr(SEED_FLAG, '1');
  },
});
