import type { State } from '../engine/store';
import { el, q, setHidden, setText } from './dom';
import type { PanelCtx, PanelDescriptor, PanelId } from './panel';

export interface StubView {
  title: string;
  text: string;
  action?: { label: string; run(ctx: PanelCtx): void };
}

export interface StubSpec {
  id: PanelId;
  title: string;
  icon: string;
  order: number;
  placement: 'page' | 'dock';
  watch: Array<'kit' | 'template' | 'kits' | 'templates' | 'agents' | 'conn'>;
  view(st: State): StubView;
}

export function makeStub(spec: StubSpec): PanelDescriptor {
  return {
    id: spec.id,
    title: spec.title,
    icon: spec.icon,
    order: spec.order,
    placement: spec.placement,
    mount(host, ctx) {
      const slot = host.querySelector<HTMLElement>('[data-slot=body]') ?? host;
      const root = el(`<div class="empty-state" data-stub="${spec.id}"><div class="es-icon">${ctx.icons(spec.icon, 22)}</div><div class="es-title"></div><div class="es-text"></div><div class="es-actions"><button type="button" class="btn btn-primary" hidden></button></div></div>`);
      slot.appendChild(root);
      const title = q(root, '.es-title');
      const text = q(root, '.es-text');
      const btn = q<HTMLButtonElement>(root, '.es-actions button');
      let current: StubView = spec.view(ctx.store.state);
      btn.addEventListener('click', () => current.action?.run(ctx));
      const render = (): void => {
        current = spec.view(ctx.store.state);
        setText(title, current.title);
        setText(text, current.text);
        setHidden(btn, !current.action);
        if (current.action) setText(btn, current.action.label);
      };
      render();
      const offs = spec.watch.map((w) => ctx.store.events.on(w, render));
      return { dispose: () => offs.forEach((off) => off()) };
    },
  };
}
