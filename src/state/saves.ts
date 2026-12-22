import type { GameStateData } from './gameState';
import { newSeed } from '../data/new-game';

// What old migrations filled in, from before School and the royale were removed (v15).
const OLD_STARTING_ELO = 1000;
const OLD_HOME_LOCATION = 'room';
const clampOldDisposition = (value: number): number => Math.min(10, Math.max(-10, value));

/**
 * Where saves are kept. Browser localStorage for now; a phone build can swap
 * in native storage by implementing this interface.
 */
export interface SaveStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const localStorageStorage: SaveStorage = {
  get: (key) => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
  remove: (key) => localStorage.removeItem(key),
};

/** Bump this whenever GameStateData changes shape, and add a migration below. */
export const SAVE_VERSION = 23;

/**
 * Upgrades a save from version N to N + 1. To change the save format:
 * bump SAVE_VERSION and add `[oldVersion]: (state) => newState`.
 */
// Old saves have no type of their own (that's why they need migrating), so steps take and return any.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MIGRATIONS: Record<number, (state: any) => any> = {
  // v2 added the values ink reads and writes
  1: (state) => ({ ...state, stats: {}, flags: {}, relationships: {} }),
  // v3 added the school sim: spirits became gold, relationships became students' dispositions
  2: ({ spirits, relationships, ...state }) => ({
    ...state,
    gold: spirits ?? 0,
    elo: OLD_STARTING_ELO,
    students: Object.fromEntries(
      Object.entries((relationships ?? {}) as Record<string, number>).map(([student, value]) => [
        student,
        { disposition: clampOldDisposition(value), moods: [] },
      ]),
    ),
    calendar: { time: 0, lostSlots: [], lostWhy: {}, seed: newSeed() },
    stars: [],
    history: [],
    intel: [],
    inventory: {},
  }),
  // v4 saves where the player is; old saves start at home
  3: (state) => ({ ...state, calendar: { ...state.calendar, place: OLD_HOME_LOCATION } }),
  // v5 dropped the old card battle: the player's deck, health and techniques, and seen enemies
  4: ({ player, seenEnemies, ...state }) => state,
  // v6 added bond, each student's points toward their next star
  5: (state) => ({
    ...state,
    students: Object.fromEntries(
      Object.entries((state.students ?? {}) as Record<string, object>).map(([student, value]) => [student, { ...value, bond: 0 }]),
    ),
  }),
  // v7 dropped students' moods, for now
  6: (state) => ({
    ...state,
    students: Object.fromEntries(
      Object.entries((state.students ?? {}) as Record<string, { moods?: unknown }>).map(([student, { moods, ...value }]) => [student, value]),
    ),
  }),
  // v8 added Friday's royale in progress
  7: (state) => ({ ...state, royale: null }),
  // v9 made the school one slot a day instead of two: slot times become day times
  8: (state) => {
    const day = (time: number) => Math.floor(time / 2);
    const next = { ...state };
    if (state.calendar) {
      next.calendar = {
        ...state.calendar,
        time: day(state.calendar.time ?? 0),
        lostSlots: [...new Set(((state.calendar.lostSlots ?? []) as number[]).map(day))],
      };
    }
    if (state.history) next.history = (state.history as { time: number }[]).map((entry) => ({ ...entry, time: day(entry.time) }));
    return next;
  },
  // v10 moved the royale to the Old Campus: arena knowledge, kept across weeks; a run in progress on the old map restarts
  9: (state) => ({ ...state, knowledge: [], royale: null }),
  // v11 kept why each lost slot was lost, so it plays its own story; older ones play the plain one
  10: (state) => (state.calendar ? { ...state, calendar: { ...state.calendar, lostWhy: {} } } : state),
  // v12 gave the royale an intro; a run already under way has had it
  11: (state) => (state.royale ? { ...state, royale: { ...(state.royale as object), introduced: true } } : state),
  // v13 added the duel week in progress
  12: (state) => ({ ...state, week: null }),
  // v14 made a won fight's rewards a list to take from: a technique offer waiting becomes its one item
  13: (state) => {
    const week = state.week as { pending?: { kind: string; offer?: string[] } } | null | undefined;
    if (week?.pending?.kind !== 'reward' || !week.pending.offer) return state;
    return { ...state, week: { ...week, pending: { kind: 'reward', items: [{ kind: 'technique', offer: week.pending.offer }] } } };
  },
  // v15 removed School and the royale, and everything they kept; the duel week, gold, stats and flags stay
  14: ({ gold, stats, flags, week }) => ({ gold: gold ?? 0, stats: stats ?? {}, flags: flags ?? {}, week: week ?? null }),
  // v16 replaced the week's route map with the duel master's schedule: a run on the old map is dropped (a new one starts)
  15: (state) => ({ ...state, week: null }),
  // v17 made sessions plain runs of activities: their instructors and students are dropped
  16: (state) => {
    type OldSession = { instructor?: unknown; students?: unknown };
    const week = state.week as { schedule?: { sessions?: OldSession[] } } | null | undefined;
    if (!week?.schedule?.sessions) return state;
    const sessions = week.schedule.sessions.map(({ instructor: _instructor, students: _students, ...session }) => session);
    return { ...state, week: { ...week, schedule: { ...week.schedule, sessions } } };
  },
  // v18 took Triple Strike and Flurry out of runs (battle 0.9.0); they're back in 0.9.1, so nothing changes now
  17: (state) => state,
  // v19 gave runs a loadout of three stances (battle 0.23.0), starting on the starting kit; Triple Strike and Flurry are gone
  18: (state) => {
    const week = state.week as { techniques?: string[] } | null | undefined;
    if (!week) return state;
    const stances = [['attack', 'evade', null, null], ['magic', 'block', 'buff', null], [null, null, null, null]];
    const techniques = (week.techniques ?? []).filter((id) => id !== 'triple-strike' && id !== 'flurry');
    return { ...state, week: { ...week, techniques, stances } };
  },
  // v20 removed the player's passive cards (battle 0.31.1): out of what a run owns, and any offer or stock waiting
  19: (state) => {
    type OldPending = { kind: string; items?: { kind: string; offer?: string[] }[]; stock?: { id: string }[] };
    const week = state.week as { techniques?: string[]; pending?: OldPending | null } | null | undefined;
    if (!week) return state;
    const kept = (id: string) => !['iron-skin', 'quick-hands', 'focus', 'second-wind'].includes(id);
    const next = { ...week, techniques: (week.techniques ?? []).filter(kept) };
    if (week.pending?.items) {
      const items = week.pending.items
        .map((item) => (item.offer ? { ...item, offer: item.offer.filter(kept) } : item))
        .filter((item) => !item.offer || item.offer.length > 0);
      next.pending = { ...week.pending, items };
    }
    if (week.pending?.stock) next.pending = { ...week.pending, stock: week.pending.stock.filter(({ id }) => kept(id)) };
    return { ...state, week: next };
  },
  // v21 took dead slots out of the schedule: a run on an old one could end up with no session to join, so it's dropped (a new one starts)
  20: (state) => ({ ...state, week: null }),
  // v22 made actions copies the player owns, added named stances and a new starting kit: a run on the old ones is dropped
  21: (state) => ({ ...state, week: null }),
  // v23 committed actions to their slots, made stances things the player owns, and added injuries: a run before them is dropped
  22: (state) => ({ ...state, week: null }),
};

export type SaveFile = { version: number; savedAt: number; state: GameStateData };

/** What a slot picker needs to show, without loading the whole save. */
export type SlotSummary = { id: string; name: string; savedAt: number };

export type Settings = {
  /** Master volume, 0 to 1. */
  volume: number;
  /** How fast lines type out: 1 is normal, 2 twice as fast. */
  textSpeed: number;
  /** `'low'` halves particles and turns off bloom, for older phones. */
  fxQuality: 'high' | 'low';
  /** Skips screen shake and flashes. */
  reducedMotion: boolean;
  /** Shows story screens through an old CRT TV filter (`fx/crt.ts`). */
  crt: boolean;
};
const DEFAULT_SETTINGS: Settings = { volume: 1, textSpeed: 1, fxQuality: 'high', reducedMotion: false, crt: false };

const KEYS = {
  settings: 'royale:settings',
  slots: 'royale:slots',
  save: (slotId: string) => `royale:save:${slotId}`,
};

export class SaveManager {
  constructor(private readonly storage: SaveStorage) {}

  listSlots(): SlotSummary[] {
    return this.readJson<SlotSummary[]>(KEYS.slots) ?? [];
  }

  save(slotId: string, state: GameStateData, name = slotId): void {
    const savedAt = Date.now();
    const file: SaveFile = { version: SAVE_VERSION, savedAt, state };
    this.storage.set(KEYS.save(slotId), JSON.stringify(file));

    const slots = this.listSlots().filter((slot) => slot.id !== slotId);
    slots.push({ id: slotId, name, savedAt });
    this.storage.set(KEYS.slots, JSON.stringify(slots));
  }

  /**
   * The slot's game state, upgraded to the current format, or null if the
   * slot is empty or can't be read. Unreadable saves are backed up first so
   * a new game can't overwrite them.
   */
  load(slotId: string): GameStateData | null {
    const key = KEYS.save(slotId);
    const raw = this.storage.get(key);
    if (raw === null) return null;

    try {
      const file = JSON.parse(raw) as SaveFile;
      if (file.version > SAVE_VERSION) {
        throw new Error(`save is version ${file.version}, this build reads up to ${SAVE_VERSION}`);
      }
      return migrate(file).state;
    } catch (error) {
      const backupKey = `${key}:unreadable-${Date.now()}`;
      this.storage.set(backupKey, raw);
      console.error(`[saves] couldn't load ${key}, backed it up to ${backupKey}`, error);
      return null;
    }
  }

  deleteSlot(slotId: string): void {
    this.storage.remove(KEYS.save(slotId));
    const slots = this.listSlots().filter((slot) => slot.id !== slotId);
    this.storage.set(KEYS.slots, JSON.stringify(slots));
  }

  /** Settings are shared by every slot, so starting a new game doesn't reset them. */
  loadSettings(): Settings {
    return { ...DEFAULT_SETTINGS, ...this.readJson<Partial<Settings>>(KEYS.settings) };
  }

  saveSettings(settings: Settings): void {
    this.storage.set(KEYS.settings, JSON.stringify(settings));
  }

  private readJson<T>(key: string): T | null {
    const raw = this.storage.get(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      console.error(`[saves] ${key} isn't valid JSON`);
      return null;
    }
  }
}

const migrate = (file: SaveFile): SaveFile => {
  let { version, state } = file;
  while (version < SAVE_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new Error(`no migration from save version ${version}`);
    state = step(state);
    version++;
  }
  return { ...file, version, state };
};
