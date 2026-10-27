import { setClass } from './dom';

export interface DroppedFile {
  file: File;
  relpath: string;
}

type Entry = FileSystemEntry & { file?: (ok: (f: File) => void, err: (e: unknown) => void) => void; createReader?: () => { readEntries(ok: (e: Entry[]) => void, err: (e: unknown) => void): void } };

async function walk(entry: Entry, base: string, out: DroppedFile[]): Promise<void> {
  if (entry.isFile && entry.file) {
    const file = await new Promise<File>((ok, err) => entry.file?.(ok, err));
    out.push({ file, relpath: `${base}${file.name}` });
  } else if (entry.isDirectory && entry.createReader) {
    const reader = entry.createReader();
    for (;;) {
      const batch = await new Promise<Entry[]>((ok, err) => reader.readEntries(ok, err));
      if (!batch.length) break;
      for (const child of batch) await walk(child, `${base}${entry.name}/`, out);
    }
  }
}

export async function collectDropped(dt: DataTransfer): Promise<DroppedFile[]> {
  const out: DroppedFile[] = [];
  const items = Array.from(dt.items ?? []);
  const entries = items.map((i) => (typeof i.webkitGetAsEntry === 'function' ? (i.webkitGetAsEntry() as Entry | null) : null));
  if (entries.some(Boolean)) {
    for (const e of entries) if (e) await walk(e, '', out);
    return out;
  }
  return Array.from(dt.files).map((file) => ({ file, relpath: file.name }));
}

export interface DropzoneOptions {
  onDrop(files: DroppedFile[]): void;
  accepts?: (dt: DataTransfer) => boolean;
}

const hasFiles = (dt: DataTransfer | null): boolean => !!dt && Array.from(dt.types ?? []).includes('Files');

export function attachDropzone(target: HTMLElement, opts: DropzoneOptions): () => void {
  let depth = 0;
  const over = (on: boolean): void => setClass(target, 'dz-over', on);
  const enter = (e: DragEvent): void => {
    if (!hasFiles(e.dataTransfer) || (opts.accepts && e.dataTransfer && !opts.accepts(e.dataTransfer))) return;
    e.preventDefault();
    depth += 1;
    over(true);
  };
  const overEv = (e: DragEvent): void => {
    if (!hasFiles(e.dataTransfer)) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  };
  const leave = (): void => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) over(false);
  };
  const drop = (e: DragEvent): void => {
    if (!hasFiles(e.dataTransfer) || !e.dataTransfer) return;
    e.preventDefault();
    depth = 0;
    over(false);
    void collectDropped(e.dataTransfer).then((files) => {
      if (files.length) opts.onDrop(files);
    });
  };
  target.addEventListener('dragenter', enter);
  target.addEventListener('dragover', overEv);
  target.addEventListener('dragleave', leave);
  target.addEventListener('drop', drop);
  return () => {
    target.removeEventListener('dragenter', enter);
    target.removeEventListener('dragover', overEv);
    target.removeEventListener('dragleave', leave);
    target.removeEventListener('drop', drop);
  };
}

export function guardWindowDrops(): void {
  const stop = (e: DragEvent): void => {
    if (hasFiles(e.dataTransfer)) e.preventDefault();
  };
  window.addEventListener('dragover', stop);
  window.addEventListener('drop', stop);
}

export function filePicker(onFiles: (files: File[]) => void, opts: { multiple?: boolean; accept?: string } = {}): { input: HTMLInputElement; open(): void } {
  const input = document.createElement('input');
  input.type = 'file';
  input.hidden = true;
  input.multiple = opts.multiple ?? true;
  if (opts.accept) input.accept = opts.accept;
  input.addEventListener('change', () => {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length) onFiles(files);
  });
  return { input, open: () => input.click() };
}
