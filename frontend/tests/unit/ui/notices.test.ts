import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOTICES_FAILED, noticesSection } from '@src/ui/notices';

const open = async (d: HTMLDetailsElement): Promise<void> => {
  d.open = true;
  d.dispatchEvent(new Event('toggle'));
  await new Promise((r) => setTimeout(r, 0));
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('third-party notices section', () => {
  it('loads the notices once, the first time it is opened', async () => {
    const load = vi.fn().mockResolvedValue('FormPromo third-party notices\n\npython: fastapi 1.0.0');
    const d = noticesSection(load) as HTMLDetailsElement;
    document.body.appendChild(d);
    expect(load).not.toHaveBeenCalled();
    await open(d);
    await open(d);
    expect(load).toHaveBeenCalledTimes(1);
    expect(d.querySelector('pre')?.textContent).toContain('python: fastapi 1.0.0');
    expect(d.querySelector('summary')?.textContent).toBe('Third-party notices');
  });

  it('says where the same text is when the engine cannot serve it, and tries again next time', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('404')).mockResolvedValueOnce('text');
    const d = noticesSection(load) as HTMLDetailsElement;
    document.body.appendChild(d);
    await open(d);
    expect(d.querySelector('pre')?.textContent).toBe(NOTICES_FAILED);
    d.open = false;
    await open(d);
    expect(d.querySelector('pre')?.textContent).toBe('text');
  });

  it('shows the text as plain text, never as markup', async () => {
    const d = noticesSection(() => Promise.resolve('<img src=x onerror=alert(1)>')) as HTMLDetailsElement;
    await open(d);
    expect(d.querySelector('img')).toBeNull();
    expect(d.querySelector('pre')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});
