/**
 * What the duel's and the enemy's tests share: a small enemy, every kind of
 * technique, and helpers to run a round. Each test file mocks `ANNOUNCE_MS`
 * to 500ms, which these timings assume.
 */
import { Duel, type DuelEvent, type DuelSetup } from '../../../src/model/battle/duel';
import { PLAYER, ZONES } from '../../../src/data/battle';
import type { DuelRules, EnemyAttackDef, EnemyDef, EnemyEffect, EnemyTechniqueDef, PassiveDef, PlacedTechnique } from '../../../src/model/battle/types';

/** Every kind of technique, so the rules are tested beyond the data's. Slots 0–3 for the usual loadout. */
export const CHARGE: PlacedTechnique = { name: 'Charge', description: '', cost: 0, slot: 0, atb: 1, atbPerSecond: 0.5, uses: { kind: 'once' }, hold: { kind: 'charge', chargeMs: 1200, damage: 12, maxDamage: 30, critBonus: 12, maxIndicatorSpeed: 360 } };
export const PARRY: PlacedTechnique = { name: 'Parry', description: '', cost: 0, slot: 1, atb: 2, uses: { kind: 'once' }, indicatorSpeed: 280, tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' } };
export const EVADE: PlacedTechnique = { name: 'Evade', description: '', cost: 0, slot: 2, atb: 1, uses: { kind: 'once' }, indicatorSpeed: 200, tap: { kind: 'answer', all: false, refund: 'crit', look: 'evade' } };
export const TRIPLE: PlacedTechnique = { name: 'Triple Strike', description: '', cost: 0, slot: 3, atb: 1.5, uses: { kind: 'taps', count: 3 }, tap: { kind: 'blow', blow: { damage: 4, critDamage: 8 } } };
export const FLURRY: PlacedTechnique = { name: 'Flurry', description: '', cost: 0, slot: 3, atb: 2, uses: { kind: 'zone', indicatorSpeed: 30 }, tap: { kind: 'blow', blow: { damage: 3, critDamage: 6 } } };
export const DEATHBLOW: PlacedTechnique = { name: 'Deathblow', description: '', cost: 0, slot: 3, atb: 1.5, uses: { kind: 'once' }, indicatorSpeed: 80, tap: { kind: 'blow', blow: { damage: 0, critDamage: 28, critOnly: true } } };
export const SHIELD: PlacedTechnique = { name: 'Shield', description: '', cost: 0, slot: 1, atb: 1, uses: { kind: 'once' }, hold: { kind: 'guard', takes: 0, maxMs: 2000, counter: false } };
export const RIPOSTE: PlacedTechnique = { name: 'Riposte', description: '', cost: 0, slot: 3, atb: 1, uses: { kind: 'once' }, hold: { kind: 'guard', takes: 0.5, maxMs: 2000, counter: true } };
export const SWEEP: PlacedTechnique = { name: 'Sweep', description: '', cost: 0, slot: 2, atb: 3, uses: { kind: 'once' }, tap: { kind: 'answer', all: true, refund: 'never', look: 'sweep' } };
export const SPRINT: PlacedTechnique = { name: 'Sprint', description: '', cost: 0, slot: 4, atb: 0, atbPerSecond: 1, uses: { kind: 'once' }, hold: { kind: 'sprint', indicatorSpeed: 300 } };

/** The loadout most tests use: one of each, a slot each. */
export const LOADOUT = [CHARGE, PARRY, EVADE, TRIPLE];

export const passive = (effect: PassiveDef['effect']): PassiveDef => ({ name: 'Test', description: '', cost: 0, icon: '?', effect });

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
  loadout?: PlacedTechnique[];
  passives?: PassiveDef[];
  setup?: DuelSetup;
}

export const rules = ({ foe = enemy(), techniques = [], loadout = LOADOUT, passives = [], ids }: Fixture = {}): DuelRules => ({
  player: PLAYER,
  zones: ZONES,
  techniques: loadout,
  passives,
  enemy: foe,
  enemyTechniques: techniques,
  enemyTechniqueIds: ids,
});

/** A duel with `random` at 0. Its ATB starts the round empty, as in the game; most tests want it full, so it is, unless `empty`. */
export const duelWith = (fixture: Fixture & { empty?: boolean } = {}): Duel => {
  const duel = new Duel(rules(fixture), fixture.setup ?? {}, () => 0);
  if (!fixture.empty) duel.atb.value = duel.atb.bars;
  return duel;
};

/** Runs the duel for `ms` in 50ms frames, returning everything it reported. */
export const run = (duel: Duel, ms: number): DuelEvent[] => {
  const events: DuelEvent[] = [];
  for (let t = 0; t < ms; t += 50) events.push(...duel.tick(Math.min(50, ms - t)));
  return events;
};

export const tap = (duel: Duel, angle: number): DuelEvent[] => [...duel.pressButton(angle), ...duel.releaseButton(angle)];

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
