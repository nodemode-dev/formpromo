import { describe, expect, it, vi } from 'vitest';
import { Emitter } from '@src/engine/events';
import type { State, StoreEvents } from '@src/engine/store';
import type { PanelCtx } from '@src/ui/panel';
import { makeStub, type StubSpec, type StubView } from '@src/ui/stub';

const makeCtx = (state: Partial<State> = {}) => {
  const events = new Emitter<StoreEvents>();
  const store = { state: { kitId: null, ...state } as State, events };
  const icons = vi.fn((name: string, size?: number) => `<svg data-icon="${name}" data-size="${size}"></svg>`);
  return { ctx: { store, icons } as unknown as PanelCtx, store, events, icons };
};

const spec = (view: (st: State) => StubView, watch: StubSpec['watch'] = ['kit']): StubSpec => ({ id: 'outputs', title: 'Outputs', icon: 'out', order: 7, placement: 'page', watch, view });

describe('makeStub', () => {
  it('copies the identity of the spec into the descriptor', () => {
    const d = makeStub(spec(() => ({ title: 't', text: 'x' })));
    expect([d.id, d.title, d.icon, d.order, d.placement]).toEqual(['outputs', 'Outputs', 'out', 7, 'page']);
  });

  it('renders the view into the host with the icon from the context', () => {
    const { ctx, icons } = makeCtx();
    const host = document.createElement('div');
    makeStub(spec(() => ({ title: 'Nothing here', text: 'Pick a kit' }))).mount(host, ctx);
    expect(host.querySelector('.es-title')?.textContent).toBe('Nothing here');
    expect(host.querySelector('.es-text')?.textContent).toBe('Pick a kit');
    expect(host.querySelector('[data-stub="outputs"]')).not.toBeNull();
    expect(icons).toHaveBeenCalledWith('out', 22);
    expect(host.querySelector('.es-icon svg')?.getAttribute('data-icon')).toBe('out');
  });

  it('mounts into the body slot when the host has one', () => {
    const { ctx } = makeCtx();
    const host = document.createElement('div');
    host.innerHTML = '<div data-slot="body"></div><div class="other"></div>';
    makeStub(spec(() => ({ title: 't', text: 'x' }))).mount(host, ctx);
    expect(host.querySelector('[data-slot=body] .empty-state')).not.toBeNull();
    expect(host.querySelector('.other .empty-state')).toBeNull();
  });

  it('hides the button when the view has no action and shows its label when it has one', () => {
    const { ctx, store, events } = makeCtx();
    const host = document.createElement('div');
    let withAction = false;
    makeStub(spec(() => (withAction ? { title: 't', text: 'x', action: { label: 'Open kits', run: () => undefined } } : { title: 't', text: 'x' }))).mount(host, ctx);
    const btn = host.querySelector('button') as HTMLButtonElement;
    expect(btn.hidden).toBe(true);
    withAction = true;
    events.emit('kit', store.state);
    expect(btn.hidden).toBe(false);
    expect(btn.textContent).toBe('Open kits');
  });

  it('runs the action of the current view with the context when the button is clicked', () => {
    const { ctx, store, events } = makeCtx();
    const host = document.createElement('div');
    const first = vi.fn();
    const second = vi.fn();
    let n = 0;
    makeStub(spec(() => ({ title: 't', text: 'x', action: { label: 'Go', run: n === 0 ? first : second } }))).mount(host, ctx);
    (host.querySelector('button') as HTMLButtonElement).click();
    expect(first).toHaveBeenCalledWith(ctx);
    n = 1;
    events.emit('kit', store.state);
    (host.querySelector('button') as HTMLButtonElement).click();
    expect(second).toHaveBeenCalledWith(ctx);
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('does nothing on click when the view has no action', () => {
    const { ctx } = makeCtx();
    const host = document.createElement('div');
    makeStub(spec(() => ({ title: 't', text: 'x' }))).mount(host, ctx);
    expect(() => (host.querySelector('button') as HTMLButtonElement).click()).not.toThrow();
  });

  it('re-renders from the current state when a watched event fires', () => {
    const { ctx, store, events } = makeCtx({ kitId: null });
    const host = document.createElement('div');
    makeStub(spec((st) => ({ title: st.kitId ? `Kit ${st.kitId}` : 'No kit', text: 'x' }), ['kit', 'conn'])).mount(host, ctx);
    expect(host.querySelector('.es-title')?.textContent).toBe('No kit');
    store.state = { ...store.state, kitId: 'demo' };
    events.emit('conn', store.state);
    expect(host.querySelector('.es-title')?.textContent).toBe('Kit demo');
  });

  it('ignores events it was not told to watch', () => {
    const { ctx, store, events } = makeCtx({ kitId: null });
    const host = document.createElement('div');
    const view = vi.fn((st: State) => ({ title: st.kitId ?? 'none', text: 'x' }));
    makeStub(spec(view, ['kit'])).mount(host, ctx);
    const calls = view.mock.calls.length;
    store.state = { ...store.state, kitId: 'demo' };
    events.emit('templates', store.state);
    expect(view.mock.calls.length).toBe(calls);
    expect(host.querySelector('.es-title')?.textContent).toBe('none');
  });

  it('stops listening once disposed', () => {
    const { ctx, store, events } = makeCtx({ kitId: null });
    const host = document.createElement('div');
    const handle = makeStub(spec((st) => ({ title: st.kitId ?? 'none', text: 'x' }), ['kit', 'agents'])).mount(host, ctx);
    handle.dispose?.();
    store.state = { ...store.state, kitId: 'demo' };
    events.emit('kit', store.state);
    events.emit('agents', store.state);
    expect(host.querySelector('.es-title')?.textContent).toBe('none');
  });

  it('shows view text as text and not as markup', () => {
    const { ctx } = makeCtx();
    const host = document.createElement('div');
    makeStub(spec(() => ({ title: '<i>t</i>', text: '<u>x</u>' }))).mount(host, ctx);
    expect(host.querySelector('.es-title i')).toBeNull();
    expect(host.querySelector('.es-text')?.textContent).toBe('<u>x</u>');
  });
});
