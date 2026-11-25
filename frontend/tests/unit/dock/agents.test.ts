import { describe, expect, it } from 'vitest';
import { DOCK_AGENTS, DOCK_PLAIN, agentKind, agentKinds } from '@src/dock/agents';
import { STRINGS } from '@src/dock/strings';

describe('agentKind', () => {
  it('returns the known entry for a known id', () => {
    expect(agentKind('codex').id).toBe('codex');
    expect(agentKind('codex').label.toLowerCase()).toBe('codex');
  });

  it('builds a plain entry for an unknown id with the id as label and icon', () => {
    const k = agentKind('mystery');
    expect(k).toMatchObject({ id: 'mystery', label: 'mystery', icon: 'mystery' });
    expect(k.name).toBeUndefined();
  });

  it('points every agent at strings that exist', () => {
    for (const a of [...DOCK_AGENTS, agentKind('zzz')]) {
      expect(Object.keys(STRINGS)).toContain(a.ready);
      expect(Object.keys(STRINGS)).toContain(a.missing);
      if (a.name) expect(Object.keys(STRINGS)).toContain(a.name);
    }
  });
});

describe('agentKinds', () => {
  it('lists known agents in table order, not in the order asked', () => {
    expect(agentKinds(['cursor', 'claude']).map((k) => k.id)).toEqual(['claude', 'cursor']);
  });

  it('leaves out plain tab kinds', () => {
    expect(agentKinds(DOCK_PLAIN).map((k) => k.id)).toEqual([]);
    expect(agentKinds(['shell', 'chat', 'agent', 'codex']).map((k) => k.id)).toEqual(['codex']);
  });

  it('appends unknown ids after the known ones in their given order', () => {
    expect(agentKinds(['zed', 'codex', 'aider']).map((k) => k.id)).toEqual(['codex', 'zed', 'aider']);
  });

  it('returns nothing for an empty list', () => {
    expect(agentKinds([])).toEqual([]);
  });
});
