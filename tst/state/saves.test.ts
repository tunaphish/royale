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

    expect(SAVE_VERSION).toBe(14);
    expect(state).toEqual({
      gold: 12,
      elo: 1000,
      stats: { nerve: 2 },
      flags: { met_witch: true },
      students: {
        witch: { disposition: 3, bond: 0 },
        thief: { disposition: -10, bond: 0 },
      },
      calendar: { time: 0, lostSlots: [], lostWhy: {}, seed: expect.any(Number), place: 'room' },
      stars: [],
      history: [],
      intel: [],
      inventory: {},
      knowledge: [],
      royale: null,
      week: null,
    });
  });

  it('gives every student in a v5 save no bond yet', () => {
    const storage = memoryStorage();
    const v5 = { gold: 0, students: { rena: { disposition: 2, moods: [{ mood: 'grateful', until: 4 }] } } };
    storage.set('royale:save:main', JSON.stringify({ version: 5, savedAt: 0, state: v5 }));

    expect(new SaveManager(storage).load('main')).toEqual({
      gold: 0,
      students: { rena: { disposition: 2, bond: 0 } },
      knowledge: [],
      royale: null,
      week: null,
    });
  });

  it("drops students' moods from a v6 save", () => {
    const storage = memoryStorage();
    const v6 = { gold: 0, students: { rena: { disposition: 2, moods: [{ mood: 'grateful', until: 4 }], bond: 1 } } };
    storage.set('royale:save:main', JSON.stringify({ version: 6, savedAt: 0, state: v6 }));

    expect(new SaveManager(storage).load('main')).toEqual({ gold: 0, students: { rena: { disposition: 2, bond: 1 } }, knowledge: [], royale: null, week: null });
  });

  it('gives a v7 save no royale in progress', () => {
    const storage = memoryStorage();
    storage.set('royale:save:main', JSON.stringify({ version: 7, savedAt: 0, state: { gold: 3 } }));
    expect(new SaveManager(storage).load('main')).toEqual({ gold: 3, knowledge: [], royale: null, week: null });
  });

  it('turns a v8 save\'s slot times into days', () => {
    const storage = memoryStorage();
    const v8 = {
      gold: 3,
      calendar: { time: 7, lostSlots: [8, 9, 10], seed: 1, place: 'room' },
      history: [{ time: 5, student: 'thief', event: 'beaten' }],
      royale: null,
    };
    storage.set('royale:save:main', JSON.stringify({ version: 8, savedAt: 0, state: v8 }));
    expect(new SaveManager(storage).load('main')).toEqual({
      gold: 3,
      calendar: { time: 3, lostSlots: [4, 5], lostWhy: {}, seed: 1, place: 'room' },
      history: [{ time: 2, student: 'thief', event: 'beaten' }],
      knowledge: [],
      royale: null,
      week: null,
    });
  });

  it('gives a v9 save arena knowledge, and drops a royale on the old map', () => {
    const storage = memoryStorage();
    storage.set('royale:save:main', JSON.stringify({ version: 9, savedAt: 0, state: { gold: 3, royale: { tick: 4 } } }));
    expect(new SaveManager(storage).load('main')).toEqual({ gold: 3, knowledge: [], royale: null, week: null });
  });

  it('turns a v13 week waiting on a technique pick into spoils with that one offer', () => {
    const storage = memoryStorage();
    const week = { phase: 'week', pending: { kind: 'reward', offer: ['parry', 'shield'] } };
    storage.set('royale:save:main', JSON.stringify({ version: 13, savedAt: 0, state: { gold: 3, week } }));
    expect(new SaveManager(storage).load('main')).toEqual({
      gold: 3,
      week: { phase: 'week', pending: { kind: 'reward', items: [{ kind: 'technique', offer: ['parry', 'shield'] }] } },
    });
  });

  it('takes a v1 save all the way up', () => {
    const storage = memoryStorage();
    const v1 = { player, spirits: 0, seenEnemies: [] };
    storage.set('royale:save:main', JSON.stringify({ version: 1, savedAt: 0, state: v1 }));

    const state = new SaveManager(storage).load('main');

    expect(state).toMatchObject({ gold: 0, students: {}, stats: {}, flags: {} });
    expect(state).not.toHaveProperty('spirits');
    expect(state).not.toHaveProperty('relationships');
    expect(state).not.toHaveProperty('player');
    expect(state).not.toHaveProperty('seenEnemies');
  });
});
