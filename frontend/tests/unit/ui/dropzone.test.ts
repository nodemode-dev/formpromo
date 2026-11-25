import { beforeEach, describe, expect, it, vi } from 'vitest';
import { attachDropzone, collectDropped, filePicker, guardWindowDrops } from '@src/ui/dropzone';

type FakeEntry = {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (ok: (f: File) => void, err: (e: unknown) => void) => void;
  createReader?: () => { readEntries(ok: (e: FakeEntry[]) => void, err: (e: unknown) => void): void };
};

const fileEntry = (name: string): FakeEntry => ({ isFile: true, isDirectory: false, name, file: (ok) => ok(new File(['x'], name)) });

function dirEntry(name: string, children: FakeEntry[], batch = 2): FakeEntry {
  return {
    isFile: false,
    isDirectory: true,
    name,
    createReader: () => {
      let at = 0;
      return {
        readEntries: (ok) => {
          const out = children.slice(at, at + batch);
          at += batch;
          ok(out);
        },
      };
    },
  };
}

function transfer(opts: { entries?: Array<FakeEntry | null>; files?: File[]; types?: string[] }): DataTransfer {
  const items = (opts.entries ?? []).map((e) => ({ webkitGetAsEntry: () => e }));
  return { items, files: opts.files ?? [], types: opts.types ?? ['Files'], dropEffect: 'none' } as unknown as DataTransfer;
}

function drag(type: string, dt: DataTransfer | null): DragEvent {
  const e = new Event(type, { bubbles: true, cancelable: true }) as unknown as DragEvent;
  Object.defineProperty(e, 'dataTransfer', { value: dt });
  return e;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('collectDropped', () => {
  it('falls back to the plain file list when no entries are offered', async () => {
    const a = new File(['1'], 'a.png');
    const b = new File(['2'], 'b.mp4');
    const out = await collectDropped(transfer({ files: [a, b] }));
    expect(out.map((d) => d.relpath)).toEqual(['a.png', 'b.mp4']);
    expect(out[0].file).toBe(a);
  });

  it('returns nothing for an empty drop', async () => {
    expect(await collectDropped(transfer({}))).toEqual([]);
  });

  it('gives loose files their bare name as the path', async () => {
    const out = await collectDropped(transfer({ entries: [fileEntry('logo.png')] }));
    expect(out.map((d) => d.relpath)).toEqual(['logo.png']);
  });

  it('walks a folder and prefixes the folder name', async () => {
    const out = await collectDropped(transfer({ entries: [dirEntry('kit', [fileEntry('a.png'), fileEntry('b.png')])] }));
    expect(out.map((d) => d.relpath)).toEqual(['kit/a.png', 'kit/b.png']);
  });

  it('reads folders in several batches until the reader runs dry', async () => {
    const kids = ['1', '2', '3', '4', '5'].map((n) => fileEntry(`${n}.png`));
    const out = await collectDropped(transfer({ entries: [dirEntry('big', kids, 2)] }));
    expect(out.map((d) => d.relpath)).toEqual(['big/1.png', 'big/2.png', 'big/3.png', 'big/4.png', 'big/5.png']);
  });

  it('nests folder names for sub folders', async () => {
    const tree = dirEntry('a', [dirEntry('b', [fileEntry('c.txt')]), fileEntry('top.txt')]);
    const out = await collectDropped(transfer({ entries: [tree] }));
    expect(out.map((d) => d.relpath).sort()).toEqual(['a/b/c.txt', 'a/top.txt']);
  });

  it('skips null entries and keeps the others', async () => {
    const out = await collectDropped(transfer({ entries: [null, fileEntry('x.png')] }));
    expect(out.map((d) => d.relpath)).toEqual(['x.png']);
  });

  it('uses the file list when every entry is null', async () => {
    const f = new File(['1'], 'plain.png');
    const out = await collectDropped(transfer({ entries: [null], files: [f] }));
    expect(out.map((d) => d.relpath)).toEqual(['plain.png']);
  });

  it('rejects when a file cannot be read', async () => {
    const bad: FakeEntry = { isFile: true, isDirectory: false, name: 'bad', file: (_ok, err) => err(new Error('unreadable')) };
    await expect(collectDropped(transfer({ entries: [bad] }))).rejects.toThrow('unreadable');
  });
});

describe('attachDropzone', () => {
  const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

  it('marks the target while files are dragged over and clears it on leave', () => {
    const t = document.createElement('div');
    attachDropzone(t, { onDrop: () => undefined });
    const dt = transfer({});
    t.dispatchEvent(drag('dragenter', dt));
    expect(t.classList.contains('dz-over')).toBe(true);
    t.dispatchEvent(drag('dragleave', dt));
    expect(t.classList.contains('dz-over')).toBe(false);
  });

  it('stays marked until every nested enter has left', () => {
    const t = document.createElement('div');
    attachDropzone(t, { onDrop: () => undefined });
    const dt = transfer({});
    t.dispatchEvent(drag('dragenter', dt));
    t.dispatchEvent(drag('dragenter', dt));
    t.dispatchEvent(drag('dragleave', dt));
    expect(t.classList.contains('dz-over')).toBe(true);
    t.dispatchEvent(drag('dragleave', dt));
    expect(t.classList.contains('dz-over')).toBe(false);
  });

  it('does not go negative on extra leaves', () => {
    const t = document.createElement('div');
    attachDropzone(t, { onDrop: () => undefined });
    const dt = transfer({});
    t.dispatchEvent(drag('dragleave', dt));
    t.dispatchEvent(drag('dragleave', dt));
    t.dispatchEvent(drag('dragenter', dt));
    expect(t.classList.contains('dz-over')).toBe(true);
  });

  it('ignores drags that carry no files', () => {
    const t = document.createElement('div');
    attachDropzone(t, { onDrop: () => undefined });
    const ev = drag('dragenter', transfer({ types: ['text/plain'] }));
    t.dispatchEvent(ev);
    expect(t.classList.contains('dz-over')).toBe(false);
    expect(ev.defaultPrevented).toBe(false);
  });

  it('ignores a drag that the accepts check refuses', () => {
    const t = document.createElement('div');
    attachDropzone(t, { onDrop: () => undefined, accepts: () => false });
    t.dispatchEvent(drag('dragenter', transfer({})));
    expect(t.classList.contains('dz-over')).toBe(false);
  });

  it('allows the drop with a copy effect on dragover', () => {
    const t = document.createElement('div');
    attachDropzone(t, { onDrop: () => undefined });
    const dt = transfer({});
    const ev = drag('dragover', dt);
    t.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(dt.dropEffect).toBe('copy');
    const other = drag('dragover', transfer({ types: ['text/plain'] }));
    t.dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
  });

  it('delivers the dropped files and clears the mark', async () => {
    const t = document.createElement('div');
    const onDrop = vi.fn();
    attachDropzone(t, { onDrop });
    t.dispatchEvent(drag('dragenter', transfer({})));
    const ev = drag('drop', transfer({ files: [new File(['1'], 'a.png')] }));
    t.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(t.classList.contains('dz-over')).toBe(false);
    await settle();
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect((onDrop.mock.calls[0][0] as Array<{ relpath: string }>).map((d) => d.relpath)).toEqual(['a.png']);
  });

  it('does not call onDrop for an empty drop or a drop without files', async () => {
    const t = document.createElement('div');
    const onDrop = vi.fn();
    attachDropzone(t, { onDrop });
    t.dispatchEvent(drag('drop', transfer({})));
    t.dispatchEvent(drag('drop', transfer({ types: ['text/plain'], files: [new File(['1'], 'a.png')] })));
    t.dispatchEvent(drag('drop', null));
    await settle();
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('stops listening after the returned disposer runs', async () => {
    const t = document.createElement('div');
    const onDrop = vi.fn();
    const off = attachDropzone(t, { onDrop });
    off();
    t.dispatchEvent(drag('dragenter', transfer({})));
    t.dispatchEvent(drag('drop', transfer({ files: [new File(['1'], 'a.png')] })));
    await settle();
    expect(t.classList.contains('dz-over')).toBe(false);
    expect(onDrop).not.toHaveBeenCalled();
  });
});

describe('guardWindowDrops', () => {
  it('cancels file drags and drops on the window so the browser does not navigate', () => {
    guardWindowDrops();
    const over = drag('dragover', transfer({}));
    document.body.dispatchEvent(over);
    const drop = drag('drop', transfer({}));
    document.body.dispatchEvent(drop);
    expect(over.defaultPrevented).toBe(true);
    expect(drop.defaultPrevented).toBe(true);
  });

  it('leaves other drags alone', () => {
    guardWindowDrops();
    const ev = drag('dragover', transfer({ types: ['text/plain'] }));
    document.body.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(false);
  });
});

describe('filePicker', () => {
  it('makes a hidden multiple file input by default', () => {
    const { input } = filePicker(() => undefined);
    expect(input.type).toBe('file');
    expect(input.hidden).toBe(true);
    expect(input.multiple).toBe(true);
    expect(input.accept).toBe('');
  });

  it('honours single and accept options', () => {
    const { input } = filePicker(() => undefined, { multiple: false, accept: '.png,.jpg' });
    expect(input.multiple).toBe(false);
    expect(input.accept).toBe('.png,.jpg');
  });

  it('opens by clicking the input', () => {
    const { input, open } = filePicker(() => undefined);
    const click = vi.spyOn(input, 'click').mockImplementation(() => undefined);
    open();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('hands over the chosen files and resets the input so the same file can be picked again', () => {
    const onFiles = vi.fn();
    const { input } = filePicker(onFiles);
    const f = new File(['1'], 'a.png');
    Object.defineProperty(input, 'files', { value: [f], configurable: true });
    input.dispatchEvent(new Event('change'));
    expect(onFiles).toHaveBeenCalledWith([f]);
    expect(input.value).toBe('');
  });

  it('does not call back when no file was chosen', () => {
    const onFiles = vi.fn();
    const { input } = filePicker(onFiles);
    Object.defineProperty(input, 'files', { value: [], configurable: true });
    input.dispatchEvent(new Event('change'));
    expect(onFiles).not.toHaveBeenCalled();
  });
});
