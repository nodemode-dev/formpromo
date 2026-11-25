import { beforeEach, describe, expect, it, vi } from 'vitest';

async function load() {
  vi.resetModules();
  return import('@src/ui/dialogs');
}

const overlay = (): HTMLElement => document.getElementById('overlay-root') as HTMLElement;
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  document.body.innerHTML = '<div id="overlay-root"></div>';
});

describe('overlay layers', () => {
  it('counts open layers and releases them', async () => {
    const { anyDialogOpen, overlayLayer } = await load();
    expect(anyDialogOpen()).toBe(false);
    const a = overlayLayer();
    const b = overlayLayer();
    expect(anyDialogOpen()).toBe(true);
    a.release();
    expect(anyDialogOpen()).toBe(true);
    b.release();
    expect(anyDialogOpen()).toBe(false);
  });

  it('knows which layer is on top', async () => {
    const { overlayLayer } = await load();
    const a = overlayLayer();
    const b = overlayLayer();
    expect(a.isTop()).toBe(false);
    expect(b.isTop()).toBe(true);
    b.release();
    expect(a.isTop()).toBe(true);
  });

  it('ignores a second release of the same layer', async () => {
    const { anyDialogOpen, overlayLayer } = await load();
    const a = overlayLayer();
    const b = overlayLayer();
    a.release();
    a.release();
    expect(anyDialogOpen()).toBe(true);
    expect(b.isTop()).toBe(true);
  });

  it('holdOverlay returns a release for one layer', async () => {
    const { anyDialogOpen, holdOverlay } = await load();
    const release = holdOverlay();
    expect(anyDialogOpen()).toBe(true);
    release();
    expect(anyDialogOpen()).toBe(false);
  });
});

describe('Dialog', () => {
  it('starts hidden in the overlay root with its title', async () => {
    const { Dialog } = await load();
    const d = new Dialog('Hello', 500);
    expect(overlay().contains(d.scrim)).toBe(true);
    expect(d.isOpen).toBe(false);
    expect(d.title.textContent).toBe('Hello');
    expect(d.box.style.getPropertyValue('--dialog-w')).toBe('500px');
  });

  it('opens, takes an overlay layer and closes again', async () => {
    const { Dialog, anyDialogOpen } = await load();
    const d = new Dialog('T');
    d.open();
    expect(d.isOpen).toBe(true);
    expect(d.isTop).toBe(true);
    expect(anyDialogOpen()).toBe(true);
    d.close();
    expect(d.isOpen).toBe(false);
    expect(anyDialogOpen()).toBe(false);
  });

  it('calls onClose once and ignores close when already closed', async () => {
    const { Dialog } = await load();
    const d = new Dialog('T');
    const onClose = vi.fn();
    d.onClose = onClose;
    d.close();
    expect(onClose).not.toHaveBeenCalled();
    d.open();
    d.close();
    d.close();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not take a second layer when opened twice', async () => {
    const { Dialog, anyDialogOpen } = await load();
    const d = new Dialog('T');
    d.open();
    d.open();
    d.close();
    expect(anyDialogOpen()).toBe(false);
  });

  it('focuses the requested element and restores focus on close', async () => {
    const { Dialog } = await load();
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    outside.focus();
    const d = new Dialog('T');
    const b = d.button('Go', 'primary', () => undefined);
    d.open(b);
    expect(document.activeElement).toBe(b);
    d.close();
    expect(document.activeElement).toBe(outside);
  });

  it('closes on Escape when dismissable and swallows the key', async () => {
    const { Dialog } = await load();
    const d = new Dialog('T');
    d.open();
    const outer = vi.fn();
    document.addEventListener('keydown', outer);
    d.box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.removeEventListener('keydown', outer);
    expect(d.isOpen).toBe(false);
    expect(outer).not.toHaveBeenCalled();
  });

  it('stays open on Escape, backdrop press and has no close button when not dismissable', async () => {
    const { Dialog } = await load();
    const d = new Dialog('T', 400, { dismissable: false });
    d.open();
    d.box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    d.scrim.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(d.isOpen).toBe(true);
    expect(d.scrim.querySelector('[data-close]')).toBeNull();
  });

  it('closes from the close button and from a press on the backdrop only', async () => {
    const { Dialog } = await load();
    const d = new Dialog('T');
    d.open();
    d.box.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(d.isOpen).toBe(true);
    d.scrim.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(d.isOpen).toBe(false);
    d.open();
    (d.scrim.querySelector('[data-close]') as HTMLElement).click();
    expect(d.isOpen).toBe(false);
  });

  it('uses the given role', async () => {
    const { Dialog } = await load();
    const d = new Dialog('T', 400, { role: 'alertdialog' });
    expect(d.box.getAttribute('role')).toBe('alertdialog');
  });

  it('adds footer buttons with a kind class that run their handler', async () => {
    const { Dialog } = await load();
    const d = new Dialog('T');
    const run = vi.fn();
    const b = d.button('Delete', 'danger', run);
    const plain = d.button('Cancel', '', () => undefined);
    b.click();
    expect(run).toHaveBeenCalledTimes(1);
    expect(b.classList.contains('btn-danger')).toBe(true);
    expect(plain.className).toBe('btn');
    expect(d.foot.children).toHaveLength(2);
  });

  it('puts a later dialog above an earlier open one', async () => {
    const { Dialog } = await load();
    const first = new Dialog('One');
    const second = new Dialog('Two');
    second.open();
    first.open();
    expect(overlay().lastElementChild).toBe(first.scrim);
    expect(first.isTop).toBe(true);
    expect(second.isTop).toBe(false);
  });

  it('announces itself to the page when opened', async () => {
    const { Dialog } = await load();
    const seen = vi.fn();
    document.addEventListener('formpromo:dialog-open', seen);
    new Dialog('T').open();
    document.removeEventListener('formpromo:dialog-open', seen);
    expect(seen).toHaveBeenCalledTimes(1);
  });
});

describe('trapTab', () => {
  it('wraps focus from the last control to the first and back', async () => {
    const { Dialog, trapTab } = await load();
    const d = new Dialog('T', 400, { dismissable: false });
    const a = d.button('A', '', () => undefined);
    const b = d.button('B', '', () => undefined);
    d.open();
    b.focus();
    const fwd = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    trapTab(d.box, fwd);
    expect(fwd.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(a);
    const back = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true });
    trapTab(d.box, back);
    expect(back.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(b);
  });

  it('lets Tab move normally between inner controls', async () => {
    const { Dialog, trapTab } = await load();
    const d = new Dialog('T', 400, { dismissable: false });
    const a = d.button('A', '', () => undefined);
    const b = d.button('B', '', () => undefined);
    d.open();
    a.focus();
    const ev = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    trapTab(d.box, ev);
    expect(ev.defaultPrevented).toBe(false);
  });

  it('pulls focus in from outside the box', async () => {
    const { Dialog, trapTab } = await load();
    const d = new Dialog('T', 400, { dismissable: false });
    const a = d.button('A', '', () => undefined);
    d.open();
    const out = document.createElement('button');
    document.body.appendChild(out);
    out.focus();
    const ev = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    trapTab(d.box, ev);
    expect(document.activeElement).toBe(a);
  });

  it('does nothing when there is nothing to focus', async () => {
    const { Dialog, trapTab } = await load();
    const d = new Dialog('T', 400, { dismissable: false });
    d.open();
    const ev = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    trapTab(d.box, ev);
    expect(ev.defaultPrevented).toBe(false);
  });
});

describe('Dialogs.show, confirm and notice', () => {
  it('resolves with the value of the clicked button and hides', async () => {
    const { Dialogs, anyDialogOpen } = await load();
    const d = new Dialogs();
    const p = d.show({ title: 'Pick', body: 'text', buttons: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] });
    expect(d.isOpen).toBe(true);
    expect(anyDialogOpen()).toBe(true);
    (overlay().querySelector('[data-value="b"]') as HTMLElement).click();
    await expect(p).resolves.toBe('b');
    expect(d.isOpen).toBe(false);
    expect(anyDialogOpen()).toBe(false);
  });

  it('resolves null on Escape, close button, backdrop press and close()', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const spec = { title: 'T', body: 'x', buttons: [{ label: 'A', value: 'a' }] };
    const scrim = overlay().firstElementChild as HTMLElement;

    const esc = d.show(spec);
    scrim.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await expect(esc).resolves.toBeNull();

    const x = d.show(spec);
    (scrim.querySelector('[data-close]') as HTMLElement).click();
    await expect(x).resolves.toBeNull();

    const back = d.show(spec);
    scrim.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await expect(back).resolves.toBeNull();

    const prog = d.show(spec);
    d.close();
    await expect(prog).resolves.toBeNull();
  });

  it('settles an earlier pending dialog with null when a new one is shown', async () => {
    const { Dialogs, anyDialogOpen } = await load();
    const d = new Dialogs();
    const first = d.show({ title: 'One', body: 'x', buttons: [{ label: 'A', value: 'a' }] });
    const second = d.show({ title: 'Two', body: 'y', buttons: [{ label: 'B', value: 'b' }] });
    await expect(first).resolves.toBeNull();
    expect(d.isOpen).toBe(true);
    (overlay().querySelector('[data-value="b"]') as HTMLElement).click();
    await expect(second).resolves.toBe('b');
    expect(anyDialogOpen()).toBe(false);
  });

  it('escapes a string body so markup stays text', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    void d.show({ title: 'T', body: '<img src=x onerror=alert(1)>', buttons: [{ label: 'A', value: 'a' }] });
    expect(overlay().querySelector('img')).toBeNull();
    expect(overlay().querySelector('.dialog-body')?.textContent).toBe('<img src=x onerror=alert(1)>');
    d.close();
  });

  it('keeps a validated button from finishing while validation fails', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    let ok = false;
    const p = d.show({ title: 'T', body: 'x', validate: () => ok, buttons: [{ label: 'Go', value: 'go', validate: true }] });
    const btn = overlay().querySelector('[data-value="go"]') as HTMLElement;
    btn.click();
    expect(d.isOpen).toBe(true);
    ok = true;
    btn.click();
    await expect(p).resolves.toBe('go');
  });

  it('presses the primary button on Enter except from a textarea or button', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const body = document.createElement('div');
    const input = document.createElement('input');
    const area = document.createElement('textarea');
    body.append(input, area);
    const p = d.show({ title: 'T', body, buttons: [{ label: 'Cancel', value: 'cancel' }, { label: 'OK', value: 'ok', kind: 'primary' }] });
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(d.isOpen).toBe(true);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await expect(p).resolves.toBe('ok');
  });

  it('confirm is true only for ok and false for cancel and dismissal', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const yes = d.confirm({ title: 'Sure', text: 'Go?' });
    (overlay().querySelector('[data-value="ok"]') as HTMLElement).click();
    await expect(yes).resolves.toBe(true);
    const no = d.confirm({ title: 'Sure', text: 'Go?' });
    (overlay().querySelector('[data-value="cancel"]') as HTMLElement).click();
    await expect(no).resolves.toBe(false);
    const gone = d.confirm({ title: 'Sure', text: 'Go?' });
    d.close();
    await expect(gone).resolves.toBe(false);
  });

  it('confirm uses a danger button and custom labels when asked', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    void d.confirm({ title: 'Delete', text: 'Really?', ok: 'Delete', cancel: 'Keep', danger: true });
    const ok = overlay().querySelector('[data-value="ok"]') as HTMLElement;
    expect(ok.classList.contains('btn-danger')).toBe(true);
    expect(ok.textContent).toBe('Delete');
    expect((overlay().querySelector('[data-value="cancel"]') as HTMLElement).textContent).toBe('Keep');
    d.close();
  });

  it('notice resolves when closed', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const p = d.notice('Heads up', 'Something happened');
    expect(overlay().querySelector('.dialog-title')?.textContent).toBe('Heads up');
    (overlay().querySelector('[data-value="ok"]') as HTMLElement).click();
    await expect(p).resolves.toBeUndefined();
  });
});

describe('Dialogs.form and prompt', () => {
  const inputs = (): HTMLInputElement[] => Array.from(overlay().querySelectorAll<HTMLInputElement>('.dialog-form .input'));
  const okBtn = (): HTMLElement => overlay().querySelector('[data-value="ok"]') as HTMLElement;

  it('returns trimmed text values, select values and switch booleans', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const p = d.form({
      title: 'Form',
      fields: [
        { name: 'a', label: 'A', value: 'start' },
        { name: 'b', label: 'B', type: 'select', value: 'y', options: [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }] },
        { name: 'c', label: 'C', type: 'switch', value: true },
        { name: 'd', label: 'D', type: 'textarea' },
      ],
    });
    inputs()[0].value = '  edited  ';
    okBtn().click();
    await expect(p).resolves.toEqual({ a: 'edited', b: 'y', c: true, d: '' });
  });

  it('returns null when cancelled', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const p = d.form({ title: 'F', fields: [{ name: 'a', label: 'A', value: 'x' }] });
    (overlay().querySelector('[data-value="cancel"]') as HTMLElement).click();
    await expect(p).resolves.toBeNull();
  });

  it('blocks a required empty field, shows its error and focuses it', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const p = d.form({ title: 'F', fields: [{ name: 'a', label: 'Name', required: true }] });
    okBtn().click();
    expect(d.isOpen).toBe(true);
    expect(overlay().querySelector('.field-error')?.textContent).toBe('Name is needed');
    expect(inputs()[0].classList.contains('is-invalid')).toBe(true);
    expect(document.activeElement).toBe(inputs()[0]);
    inputs()[0].value = 'ok';
    okBtn().click();
    await expect(p).resolves.toEqual({ a: 'ok' });
  });

  it('treats a whitespace only value as empty for a required field', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    void d.form({ title: 'F', fields: [{ name: 'a', label: 'Name', required: true }] });
    inputs()[0].value = '   ';
    okBtn().click();
    expect(d.isOpen).toBe(true);
    d.close();
  });

  it('checks a pattern, uses the custom error and clears it once valid', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const p = d.form({ title: 'F', fields: [{ name: 'id', label: 'Id', pattern: /^[a-z]+$/, error: 'Letters only', hint: 'a to z' }] });
    expect(overlay().querySelector('.field-error')?.textContent).toBe('a to z');
    inputs()[0].value = 'Bad 1';
    okBtn().click();
    expect(overlay().querySelector('.field-error')?.textContent).toBe('Letters only');
    expect(overlay().querySelector('.field-error')?.classList.contains('is-hint')).toBe(false);
    inputs()[0].value = 'good';
    okBtn().click();
    await expect(p).resolves.toEqual({ id: 'good' });
  });

  it('does not run the pattern on an empty optional field', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const p = d.form({ title: 'F', fields: [{ name: 'id', label: 'Id', pattern: /^[a-z]+$/ }] });
    okBtn().click();
    await expect(p).resolves.toEqual({ id: '' });
  });

  it('shows the intro as text', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    void d.form({ title: 'F', intro: '<b>x</b>', fields: [] });
    expect(overlay().querySelector('.dialog-form p')?.textContent).toBe('<b>x</b>');
    expect(overlay().querySelector('.dialog-form b')).toBeNull();
    d.close();
  });

  it('prompt resolves the typed value and null on cancel', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const p = d.prompt({ title: 'Name', label: 'Name', value: 'draft' });
    expect(inputs()[0].value).toBe('draft');
    inputs()[0].value = ' final ';
    okBtn().click();
    await expect(p).resolves.toBe('final');
    const c = d.prompt({ title: 'Name', label: 'Name' });
    d.close();
    await expect(c).resolves.toBeNull();
  });

  it('prompt refuses an empty answer and a value that breaks the pattern', async () => {
    const { Dialogs } = await load();
    const d = new Dialogs();
    const p = d.prompt({ title: 'Id', label: 'Id', pattern: /^\d+$/, error: 'Digits only' });
    okBtn().click();
    expect(d.isOpen).toBe(true);
    inputs()[0].value = 'abc';
    okBtn().click();
    expect(overlay().querySelector('.field-error')?.textContent).toBe('Digits only');
    inputs()[0].value = '42';
    okBtn().click();
    await tick();
    await expect(p).resolves.toBe('42');
  });
});
