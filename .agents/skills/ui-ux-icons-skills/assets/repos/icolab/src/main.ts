// Entry point: create the engine, register extensions, initialize (load
// manifest), then mount the UI. Extensions run after the manifest is ready so
// they can seed groups against known data.
import './styles/main.css';
import { Engine } from './engine/index.ts';
import { activateAll } from './extensions/registry.ts';
import './extensions/starter-groups.ts'; // registers itself on import
import { App } from './ui/app.ts';

const root = document.getElementById('app');
if (!root) throw new Error('#app mount point missing');

const engine = new Engine();

engine.on('error', ({ message }) => {
  root.innerHTML = `<div class="state" style="height:100vh"><h3>Could not start</h3><p>${message}</p><p>Make sure the icon data files are present under <code>public/data/</code>.</p></div>`;
});

async function boot(): Promise<void> {
  await engine.init();
  if (!engine.manifest) return; // error UI already shown

  // activate registered extensions now that data metadata is available
  activateAll({ engine, root: root! });

  const app = new App(engine, root!);
  app.mount();
}

void boot();
