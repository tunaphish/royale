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

    expect(SAVE_VERSION).toBe(18);
    expect(state).toEqual({ gold: 12, stats: { nerve: 2 }, flags: { met_witch: true }, week: null });
  });

  it("drops a v14 save's school and royale, keeping its gold, stats and flags", () => {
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
    // the week too: it was on the old route map (v16)
    expect(new SaveManager(storage).load('main')).toEqual({ gold: 7, stats: { wit: 3 }, flags: { met_witch: true }, week: null });
  });

  it('drops a v15 week on the old route map, keeping the rest', () => {
    const storage = memoryStorage();
    const week = { phase: 'week', map: { nodes: {}, camps: [] } };
    storage.set('royale:save:main', JSON.stringify({ version: 15, savedAt: 0, state: { gold: 3, stats: {}, flags: { met_witch: true }, week } }));
    expect(new SaveManager(storage).load('main')).toEqual({ gold: 3, stats: {}, flags: { met_witch: true }, week: null });
  });

  it("strips a v16 week's sessions to their activities", () => {
    const storage = memoryStorage();
    const session = { id: 'session-0', start: 0, activities: ['training', 'event'], instructor: 'kass', students: ['mage', 'witch'] };
    const week = { phase: 'week', schedule: { sessions: [session] } };
    storage.set('royale:save:main', JSON.stringify({ version: 16, savedAt: 0, state: { gold: 3, stats: {}, flags: {}, week } }));
    expect(new SaveManager(storage).load('main')?.week).toEqual({
      phase: 'week',
      schedule: { sessions: [{ id: 'session-0', start: 0, activities: ['training', 'event'] }] },
    });
  });

  it("drops Triple Strike and Flurry from a v17 week's techniques, spoils and shop", () => {
    const storage = memoryStorage();
    const pending = { kind: 'reward', items: [{ kind: 'gold', amount: 5 }, { kind: 'technique', offer: ['flurry', 'sunder', 'triple-strike'] }] };
    const week = { phase: 'week', techniques: ['charge', 'triple-strike', 'parry'], pending };
    storage.set('royale:save:main', JSON.stringify({ version: 17, savedAt: 0, state: { gold: 3, stats: {}, flags: {}, week } }));
    expect(new SaveManager(storage).load('main')?.week).toEqual({
      phase: 'week',
      techniques: ['charge', 'parry'],
      pending: { kind: 'reward', items: [{ kind: 'gold', amount: 5 }, { kind: 'technique', offer: ['sunder'] }] },
    });
    const shop = { kind: 'shop', stock: [{ kind: 'technique', id: 'flurry', price: 50 }, { kind: 'relic', id: 'medic-token', price: 100 }] };
    storage.set('royale:save:main', JSON.stringify({ version: 17, savedAt: 0, state: { gold: 3, stats: {}, flags: {}, week: { techniques: [], pending: shop } } }));
    expect(new SaveManager(storage).load('main')?.week?.pending).toEqual({ kind: 'shop', stock: [{ kind: 'relic', id: 'medic-token', price: 100 }] });
  });

  it('takes a v1 save all the way up', () => {
    const storage = memoryStorage();
    const v1 = { player, spirits: 0, seenEnemies: [] };
    storage.set('royale:save:main', JSON.stringify({ version: 1, savedAt: 0, state: v1 }));

    expect(new SaveManager(storage).load('main')).toEqual({ gold: 0, stats: {}, flags: {}, week: null });
  });
});
