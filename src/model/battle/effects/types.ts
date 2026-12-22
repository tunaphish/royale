/**
 * What an enemy effect module is: everything one kind of effect does, in one
 * place. The enemy (`enemy.ts`) runs its techniques' hooks; the duel only
 * tells the enemy what happened (a blow, a hit landing, an answer). Every hook
 * is optional but `check`.
 */
import type { Enemy, EnemyEvent, EnemyTechniqueState } from '../enemy';
import type { Arc, Zone } from '../ring';
import type { EnemyAttackDef, EnemyTechniqueDef } from '../types';
import type { CurseKind } from './curse';

/** One of the enemy's techniques, as its effect's hooks see it. */
export interface EffectContext {
  enemy: Enemy;
  /** Its place in the enemy's loadout this round (and in `enemy.techniques`). */
  index: number;
  def: EnemyTechniqueDef;
  state: EnemyTechniqueState;
}

/** A player's blow about to come down on one of the enemy's zones. */
export interface Blow {
  /** What it struck: the zone, or its crit band. */
  arc: Arc;
  /** Where on the ring it came down. */
  angle: number;
  damage: number;
  /** A charge let go, and how far it built (0 to 1). */
  charged: boolean;
  built: number;
  /** A stance's counter is still on the ring. */
  counterOnRing: boolean;
  clock: number;
}

/** What an effect does to a blow: events to report; `stop`: it goes no further (parried); `armored`: damage it takes off. */
export interface BlowOutcome {
  events?: EnemyEvent[];
  stop?: boolean;
  armored?: number;
}

/** Boot's checks, for an effect's numbers: each reports a problem at `where`. */
export interface Checks {
  fail(where: string, problem: string): void;
  positive(where: string, value: number): void;
  notNegative(where: string, value: number): void;
  range(where: string, value: [number, number]): void;
  /** A whole number from `min` to `max`. */
  whole(where: string, value: number, min: number, max: number): void;
  attack(where: string, def: EnemyAttackDef): void;
}

export interface EnemyEffectModule<E extends { kind: string }> {
  kind: E['kind'];
  /**
   * An active: taken in its rotation, in place of a plain attack (an
   * announcement, a stance going up).
   */
  take?(effect: E, ctx: EffectContext, clock: number): EnemyEvent[];
  /** A round starts: the arcs it lays on the ring (armor's bands, thorns, plate on its `zones`), placed at random. */
  start?(effect: E, def: EnemyTechniqueDef, random: () => number, zones: readonly Zone[]): { arcs?: Arc[] };
  /** Each frame: while it holds the enemy (a stance up, a rest), its events (none, often), and nothing else happens; else null. */
  hold?(effect: E, ctx: EffectContext, clock: number, ms: number): EnemyEvent[] | null;
  /** A player's blow is about to land on an open zone (run in `BLOW_ORDER`). */
  onBlow?(effect: E, ctx: EffectContext, blow: Blow): BlowOutcome | null;
  /** A blow has landed on a zone (after it's reported). */
  afterStrike?(effect: E, ctx: EffectContext, clock: number): EnemyEvent[];
  /** The player got the better of the enemy: an attack cancelled by an answer. */
  countered?(effect: E, ctx: EffectContext): void;
  /** One of the enemy's blows got through (it hurt, or was blocked). */
  hitLanded?(effect: E, ctx: EffectContext): void;
  /** How long wind-ups and gaps take, and how slowly its bar refills, as a multiple (under 1 is faster). */
  haste?(effect: E, ctx: EffectContext): number;
  /** One of the enemy's attacks as it comes out (its plain attacks honed): the same attack if it leaves it be. */
  hone?(effect: E, ctx: EffectContext, attack: EnemyAttackDef): EnemyAttackDef;
  /** How wide its hits are on the ring, as a multiple (under 1 is narrower). */
  narrow?(effect: E, ctx: EffectContext): number;
  /** Damage a second to a player holding the button with the indicator at `angle` (thorns). */
  holdDamage?(effect: E, ctx: EffectContext, angle: number): number;
  /** How fast the indicator runs at `angle`, as a multiple (under 1 is slower: a well). */
  slow?(effect: E, ctx: EffectContext, angle: number): number;
  /** How much less a blow at `angle` does (armor). */
  armor?(effect: E, ctx: EffectContext, angle: number): number;
  /** Broken by Magic at `angle` (the player's spell, wherever it came down): what it had built there comes down. The arcs it took off the ring, or null if it had none there. */
  sunder?(effect: E, ctx: EffectContext, angle: number): Arc[] | null;
  /** How much more it could put back now (plate's zones, thorns' stretches). */
  room?(effect: E, ctx: EffectContext): number;
  /** A replating hit landed: one plate, or one stretch of thorns, put back. The arc it covers, or null if none was down. */
  replate?(effect: E, ctx: EffectContext): Arc | null;
  /** A cursing hit landed at `angle`: its sigil goes there, if this is that curse. The sigil's arc, or null. */
  sigil?(effect: E, ctx: EffectContext, kind: CurseKind, angle: number): Arc | null;
  /** How fast the player's ATB bar refills, as a multiple (a curse: under 1 is slower). */
  refill?(effect: E, ctx: EffectContext): number;
  /** How fast the player's block drains the bar, as a multiple (a curse: over 1 is faster). */
  blockDrain?(effect: E, ctx: EffectContext): number;
  /** Whether a slot of the player's is sealed now (a curse). */
  seals?(effect: E, ctx: EffectContext): boolean;
  /** Whether its curses get through blocks. */
  seeps?(effect: E, ctx: EffectContext): boolean;
  /** How much it has built on the ring now (plate, thorns, armor, a well): Magic breaks it, and with none left the enemy staggers. Its `start` lays it again when the Stagger is over. */
  built?(effect: E, ctx: EffectContext): number;
  /** How many of the enemy's zones it plates now. */
  plated?(effect: E, ctx: EffectContext): number;
  /** Its name shown at the top while it's under way, from `at`. */
  shown?(effect: E, ctx: EffectContext): { at: number } | null;
  /** Boot: its numbers in range. `where` names the technique. */
  check(effect: E, where: string, c: Checks): void;
}
