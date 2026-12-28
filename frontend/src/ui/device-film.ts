import type { Client } from '../engine/client';
import { signedStage } from '../engine/signed-url';
import { ask, bridge, onRenderProgress } from './android';
import { t } from './i18n';

interface Staged { base: string; entry?: string; frames: number; fps: number; width: number; height: number; bed_url?: string | null }
interface StageJob { state: string; result?: Staged | null; error?: string; message?: string }
export interface DeviceFilm { ok: boolean; name?: string; saved?: string; said?: string }

const POLL_MS = 400;

async function staged(client: Client, body: Record<string, unknown>): Promise<Staged> {
  const r = await client.post<{ id?: string; job?: string }>('/api/preview', body);
  const id = r.id ?? r.job;
  if (!id) throw new Error(t('the engine did not return a job'));
  for (;;) {
    const job = await client.get<StageJob>(`/api/jobs/${encodeURIComponent(id)}`);
    if (job.state === 'done' && job.result) return job.result;
    if (job.state === 'error' || job.state === 'cancelled') throw new Error(job.error || job.message || t('The film did not stage'));
    await new Promise((done) => window.setTimeout(done, POLL_MS));
  }
}

const fileName = (body: Record<string, unknown>): string =>
  `${[body.template, body.cut, String(body.aspect ?? '').replace(':', 'x')].filter(Boolean).join('-')}.mp4`.replace(/[^A-Za-z0-9 ._()-]/g, '_');

export async function renderOnDevice(client: Client, body: Record<string, unknown>, progress: (done: number, total: number) => void): Promise<DeviceFilm> {
  const b = bridge();
  if (!b) return { ok: false, said: t('This window is not inside FormPromo for Android.') };
  const stage = await staged(client, { kit: body.kit, template: body.template, cut: body.cut, aspect: body.aspect, track: body.track });
  const base = `${location.origin}${signedStage(stage.base)}`;
  const spec = {
    url: `${base}${stage.entry || 'film.html'}`,
    bed: stage.bed_url ? `${base}${stage.bed_url}` : '',
    width: stage.width, height: stage.height, fps: stage.fps, frames: stage.frames, name: fileName(body),
  };
  onRenderProgress(progress);
  try {
    const said = await ask((token) => b.renderFilm(token, JSON.stringify(spec)));
    return said ? JSON.parse(said) as DeviceFilm : { ok: false };
  } finally {
    onRenderProgress(null);
  }
}

export function cancelOnDevice(): void {
  const b = bridge();
  if (b) void ask((token) => b.renderCancel(token));
}
