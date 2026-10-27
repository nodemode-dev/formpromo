import { get } from './client';
import { Emitter } from './events';
import { ASPECTS, type SceneCatalogue } from './types';

export const LICENCE_PRESETS = ["Owner's image", "Owner's capture", 'CC0', 'CC BY 4.0', 'Pexels License', 'Unsplash License'];

const FALLBACK_ROLES = ['intro-image', 'backdrop', 'agent-session', 'logo', 'poster', 'outro-image'];

const EMPTY: SceneCatalogue = { types: {}, roles: FALLBACK_ROLES, markers: [], hosts: ['preview', 'formcut', 'formvfx'], aspects: ASPECTS };

export class Catalog {
  readonly events = new Emitter<{ change: SceneCatalogue }>();
  value: SceneCatalogue = EMPTY;
  loaded = false;
  private pending: Promise<void> | null = null;

  load(force = false): Promise<void> {
    if (this.loaded && !force) return Promise.resolve();
    this.pending ??= get<SceneCatalogue>('/api/contracts/scene-types')
      .then((c) => {
        this.value = { ...EMPTY, ...c, roles: c.roles?.length ? c.roles : FALLBACK_ROLES };
        this.loaded = true;
        this.events.emit('change', this.value);
      })
      .catch(() => undefined)
      .finally(() => {
        this.pending = null;
      });
    return this.pending;
  }

  roles(): string[] {
    return this.value.roles;
  }

  sceneTypes(): string[] {
    return Object.keys(this.value.types).sort();
  }
}
