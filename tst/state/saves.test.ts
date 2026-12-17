import { describe, expect, it } from 'vitest';
import { SAVE_VERSION, SaveManager, type SaveStorage } from '../../src/state/saves';

const memoryStorage = (): SaveStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
};

const player = { health: 50, maxHealth: 70, maxEnergy: 3, deck: [], techniques: [] };

describe('save migrations', () => {
  it('turns a v2 save into the current format', () => {
    const storage = memoryStorage();
    const v2 = {
      player,
      spirits: 12,
      seenEnemies: [],
      stats: { nerve: 2 },
      flags: { met_witch: true },
      relationships: { witch: 3, thief: -14 },
    };
    storage.set('royale:save:main', JSON.stringify({ version: 2, savedAt: 0, state: v2 }));

    const state = new SaveManager(storage).load('main');

    expect(SAVE_VERSION).toBe(15);
    expect(state).toEqual({ gold: 12, stats: { nerve: 2 }, flags: { met_witch: true }, week: null });
  });

  it("drops a v14 save's school and royale, keeping its gold, stats, flags and week", () => {
    const storage = memoryStorage();
    const week = { phase: 'week' };
    const v14 = {
      gold: 7,
      elo: 1040,
      stats: { wit: 3 },
      flags: { met_witch: true },
      students: { rena: { disposition: 2, bond: 1 } },
      calendar: { time: 3, lostSlots: [], lostWhy: {}, seed: 1, place: 'room' },
      stars: ['rena-first-words'],
      history: [],
      intel: [],
      inventory: { pie: 1 },
      knowledge: ['drain'],
      royale: { tick: 4 },
      week,
    };
    storage.set('royale:save:main', JSON.stringify({ version: 14, savedAt: 0, state: v14 }));
    expect(new SaveManager(storage).load('main')).toEqual({ gold: 7, stats: { wit: 3 }, flags: { met_witch: true }, week });
  });

  it('turns a v13 week waiting on a technique pick into spoils with that one offer', () => {
    const storage = memoryStorage();
    const week = { phase: 'week', pending: { kind: 'reward', offer: ['parry', 'shield'] } };
    storage.set('royale:save:main', JSON.stringify({ version: 13, savedAt: 0, state: { gold: 3, week } }));
    expect(new SaveManager(storage).load('main')).toEqual({
      gold: 3,
      stats: {},
      flags: {},
      week: { phase: 'week', pending: { kind: 'reward', items: [{ kind: 'technique', offer: ['parry', 'shield'] }] } },
    });
  });

  it('takes a v1 save all the way up', () => {
    const storage = memoryStorage();
    const v1 = { player, spirits: 0, seenEnemies: [] };
    storage.set('royale:save:main', JSON.stringify({ version: 1, savedAt: 0, state: v1 }));

    expect(new SaveManager(storage).load('main')).toEqual({ gold: 0, stats: {}, flags: {}, week: null });
  });
});
