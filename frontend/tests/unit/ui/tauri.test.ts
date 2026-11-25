import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { copyPath, inTauri, tauriBridge } from '@src/ui/tauri';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

const win = window as unknown as Record<string, unknown>;

const setClipboard = (value: unknown): void => {
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
};

beforeEach(() => {
  document.body.innerHTML = '<div id="toast-root"></div>';
});

afterEach(() => {
  delete win.__TAURI_INTERNALS__;
  setClipboard(undefined);
  document.body.innerHTML = '';
});

describe('inTauri', () => {
  it('is false in a plain browser window', () => {
    expect(inTauri()).toBe(false);
  });

  it('is true when the desktop shell injects its internals', () => {
    win.__TAURI_INTERNALS__ = {};
    expect(inTauri()).toBe(true);
  });
});

describe('copyPath', () => {
  it('writes the path to the clipboard and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    copyPath('/work/out.mp4');
    await vi.waitFor(() => expect(document.getElementById('toast-root')?.textContent).toBe('Path copied'));
    expect(writeText).toHaveBeenCalledWith('/work/out.mp4');
  });

  it('stays quiet when the clipboard refuses', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    setClipboard({ writeText });
    copyPath('/x');
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    await Promise.resolve();
    expect(document.getElementById('toast-root')?.textContent).toBe('');
  });

  it('does nothing when there is no clipboard', () => {
    setClipboard(undefined);
    expect(() => copyPath('/x')).not.toThrow();
    expect(document.getElementById('toast-root')?.textContent).toBe('');
  });
});

describe('tauriBridge', () => {
  it('is null outside the desktop shell', () => {
    expect(tauriBridge()).toBeNull();
  });

  it('asks the shell to reveal the path', async () => {
    win.__TAURI_INTERNALS__ = {};
    vi.mocked(invoke).mockResolvedValue(undefined);
    tauriBridge()?.reveal('/work/out.mp4');
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledWith('reveal_path', { path: '/work/out.mp4' }));
  });

  it('copies the path instead when the shell cannot reveal it', async () => {
    win.__TAURI_INTERNALS__ = {};
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });
    vi.mocked(invoke).mockRejectedValue(new Error('no such command'));
    tauriBridge()?.reveal('/work/out.mp4');
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('/work/out.mp4'));
    await vi.waitFor(() => expect(document.getElementById('toast-root')?.textContent).toBe('Path copied'));
  });
});
