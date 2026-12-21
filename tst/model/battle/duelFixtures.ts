/**
 * What the duel's and the enemy's tests share: a small enemy, every kind of
 * action in a loadout over two stances, and helpers to run an HP bar. Each
 * test file mocks `ANNOUNCE_MS` to 500ms, which these timings assume.
 */
import { Duel, type DuelEvent, type DuelSetup } from '../../../src/model/battle/duel';
import { PLAYER, ZONES } from '../../../src/data/battle';
import type { ActionDef, DuelRules, EnemyAttackDef, EnemyDef, EnemyEffect, EnemyTechniqueDef, PlacedAction } from '../../../src/model/battle/types';

/**
 * The player the duel tests play: the game's, with the ATB pinned to 3 bars a
 * 2.8s each (so tuning the game's doesn't move every number here) and no
 * opening Techniques.
 */
export const TEST_PLAYER = { ...PLAYER, atb: { bars: 3, refillMs: 2800, inactiveRate: 2, opening: 3 }, techniques: [] };

const place = (def: ActionDef, stance: number, slot: number): PlacedAction => ({ ...def, stance, slot });

/** Every kind of action, so the rules are tested beyond the data's. Stance 1 (index 0): Charge, Evade, Block, Attack. */
export const CHARGE = place({ name: 'Charge', description: '', atb: 1, atbPerSecond: 0.5, use: { kind: 'hold', hold: { kind: 'charge', chargeMs: 1200, damage: 12, maxDamage: 30, critBonus: 12, maxIndicatorSpeed: 360 } } }, 0, 0);
export const EVADE = place({ name: 'Evade', description: '', atb: 1, use: { kind: 'tap', tap: { kind: 'evade' } } }, 0, 1);
export const BLOCK = place({ name: 'Block', description: '', atb: 0, atbPerSecond: 1, use: { kind: 'hold', hold: { kind: 'block' } } }, 0, 2);
/** A light blow, 4 (8 on a crit), so numbers stay small. */
export const ATTACK = place({ name: 'Attack', description: '', atb: 1, use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 4, critDamage: 8 } } } }, 0, 3);
/** Stance 2 (index 1): Magic (a 1s channel), Deathblow, Sprint, Buff (a 1s channel). */
export const MAGIC = place({ name: 'Magic', description: '', atb: 1, use: { kind: 'magic', channelMs: 1000, damage: 8 } }, 1, 0);
export const DEATHBLOW = place({ name: 'Deathblow', description: '', atb: 1, use: { kind: 'ready', indicatorSpeed: 80, blow: { damage: 0, critDamage: 28, critOnly: true } } }, 1, 1);
export const SPRINT = place({ name: 'Sprint', description: '', atb: 0, atbPerSecond: 1, use: { kind: 'hold', hold: { kind: 'sprint', indicatorSpeed: 300 } } }, 1, 2);
export const BUFF = place({ name: 'Buff', description: '', atb: 2, use: { kind: 'technique', channelMs: 1000, effect: { kind: 'damage', multiplier: 1.5 } } }, 1, 3);

/** The loadout most tests use: every action above. */
export const LOADOUT = [CHARGE, EVADE, BLOCK, ATTACK, MAGIC, DEATHBLOW, SPRINT, BUFF];

/** An attack: one 30° hit, landing 1s after it's on the ring. */
export const attack = (name: string, damage = 10, change: (attack: EnemyAttackDef) => void = () => {}): EnemyAttackDef => {
  const def: EnemyAttackDef = { name, hits: [{ offset: 0, width: 30, windupMs: 1000, damage }] };
  change(def);
  return def;
};

/**
 * A small enemy, on the real player tuning and the four zones at the
 * diagonals. It acts once, then rests 5s (2s between actions in a burst of
 * more). With `random` at 0 it aims at 0°: Poke is announced at 1s, on the
 * ring at 1.5s, and lands at 2.5s; the next is announced at 7.5s.
 */
export const enemy = (change: (def: EnemyDef) => void = () => {}): EnemyDef => {
  const def: EnemyDef = {
    name: 'Dummy',
    character: 'thief',
    story: 'battle-thief',
    background: 'forest',
    health: 100,
    rounds: 1,
    music: 'knight',
    techniques: [],
    behavior: {
      openingMs: [1000, 1000],
      pacing: { actions: [1, 1], gapMs: [2000, 2000], restMs: [5000, 5000] },
      rotation: [{ attack: attack('Poke') }],
      picks: {},
    },
  };
  change(def);
  return def;
};

/** An enemy technique. */
export const technique = (effect: EnemyEffect, name = 'Test'): EnemyTechniqueDef => ({ name, description: '', icon: '?', effect });

/** A signature attack, Big Swing (30 damage): with `random` at 0 it comes first, its actives before its plain attacks. */
export const bigSwing = (change: (attack: EnemyAttackDef) => void = () => {}): EnemyTechniqueDef => technique({ kind: 'attack', attack: attack('Big Swing', 30, change) }, 'Big Swing');

export interface Fixture {
  foe?: EnemyDef;
  techniques?: EnemyTechniqueDef[];
  /** Their IDs, for rotation rules by ID. */
  ids?: string[];
  actions?: PlacedAction[];
  setup?: DuelSetup;
}

export const rules = ({ foe = enemy(), techniques = [], actions = LOADOUT, ids }: Fixture = {}): DuelRules => ({
  player: TEST_PLAYER,
  zones: ZONES,
  actions,
  enemy: foe,
  enemyTechniques: techniques,
  enemyTechniqueIds: ids,
});

/** Fills every stance's bar. */
export const fill = (duel: Duel): void => {
  for (const stance of duel.stances) stance.atb.value = stance.atb.bars;
};

/** A duel with `random` at 0. Its bars start the HP bar full, as in the game, unless `empty`. */
export const duelWith = (fixture: Fixture & { empty?: boolean } = {}): Duel => {
  const duel = new Duel(rules(fixture), fixture.setup ?? {}, () => 0);
  if (fixture.empty) for (const stance of duel.stances) stance.atb.value = 0;
  else fill(duel);
  return duel;
};

/** Runs the duel for `ms` in 50ms frames, returning everything it reported. */
export const run = (duel: Duel, ms: number): DuelEvent[] => {
  const events: DuelEvent[] = [];
  for (let t = 0; t < ms; t += 50) events.push(...duel.tick(Math.min(50, ms - t)));
  return events;
};

/** The slot `tap`, `press` and `release` use, by duel: Evade unless `pick` picked another. */
const using = new WeakMap<Duel, PlacedAction>();

/** Picks the action `tap`, `press` and `release` use, switching to its stance. */
export const pick = (duel: Duel, action: PlacedAction): void => {
  duel.switchStance(action.stance);
  using.set(duel, action);
};

const slotOf = (duel: Duel): number => {
  const action = using.get(duel) ?? EVADE;
  if (duel.active !== action.stance) duel.switchStance(action.stance);
  return action.slot;
};

/** Presses the action in use (Evade unless picked) with the indicator at `angle`. */
export const press = (duel: Duel, angle: number): DuelEvent[] => duel.pressSlot(slotOf(duel), angle);
export const release = (duel: Duel, angle: number): DuelEvent[] => duel.releaseSlot(slotOf(duel), angle);
/** Presses and lets go of the action in use at `angle`. */
export const tap = (duel: Duel, angle: number): DuelEvent[] => [...press(duel, angle), ...release(duel, angle)];

/** Channels Magic to ready (its 1s) and fires it at `angle`. The events of the firing. */
export const magicAt = (duel: Duel, angle: number): DuelEvent[] => {
  pick(duel, MAGIC);
  duel.stances[MAGIC.stance].atb.value = Math.max(1, duel.stances[MAGIC.stance].atb.value);
  press(duel, angle);
  const cast = duel.castIn(MAGIC.stance, MAGIC.slot);
  if (cast) cast.readyAt = duel.clock;
  duel.tick(0);
  return press(duel, angle);
};

export const kinds = (events: DuelEvent[]): string[] => events.map((e) => e.kind);

export const announced = (events: DuelEvent[]): string[] => events.flatMap((e) => (e.kind === 'announce' ? [e.attack.name] : e.kind === 'stance' || e.kind === 'rest' ? [e.name] : []));

/** When each attack is announced, in battle time. */
export const announcedAt = (duel: Duel, ms: number): number[] => {
  const at: number[] = [];
  for (let t = 0; t < ms; t += 50) for (const e of duel.tick(50)) if (e.kind === 'announce') at.push(duel.clock);
  return at;
};

/** The zone at 135°, clear of its crit band (at its centre). */
export const RESTING = 135 - 8;
/** The zone at 45°, beside Poke's arc, clear of its crit band. */
export const OPENING = 45 + 8;
/** In Poke's arc (30° wide, at 0°), clear of its crit zone; and its crit zone. */
export const POKE_EDGE = 10;
export const POKE_CRIT = 0;
