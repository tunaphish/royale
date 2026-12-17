/**
 * What an enemy effect module is: everything one kind of effect does, in one
 * place. The enemy (`enemy.ts`) runs its techniques' hooks; the duel only
 * tells the enemy what happened (a blow, a hit landing, a clash). Every hook
 * is optional but `check`.
 *
 * Passive hooks (`onBlow`, `wards`, `armor`, `haste`, `narrow`, `holdDamage`,
 * `hitLanded`, `stacks`) run only while the technique is online; hooks about
 * something under way (`hold`, `afterStrike`, `pace`, `announceHaste`,
 * `shown`, `countered`) run whatever its state, since breaking ends what it
 * was doing through `offline`.
 */
import type { Enemy, EnemyEvent, EnemyTechniqueState } from '../enemy';
import type { Arc } from '../ring';
import type { EnemyAttackDef, EnemyTechniqueDef, LimbDef, LimbId } from '../types';

/** One of the enemy's techniques, as its effect's hooks see it. */
export interface EffectContext {
  enemy: Enemy;
  /** Its place in the enemy's loadout this round (and in `enemy.techniques`). */
  index: number;
  def: EnemyTechniqueDef;
  state: EnemyTechniqueState;
}

/** A player's blow about to come down on one of the enemy's limbs. */
export interface Blow {
  limb: LimbId;
  /** What it struck: the limb's zone, or its crit band. */
  arc: Arc;
  damage: number;
  /** A charge let go, and how far it built (0 to 1). */
  charged: boolean;
  built: number;
  /** A stance's counter is still on the ring. */
  counterOnRing: boolean;
  clock: number;
}

/** What an effect does to a blow: events to report; `stop`: it goes no further (parried, caught, warded); `armored`: damage it takes off. */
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
   * An active: taken in place of an attack when it's off cooldown and its
   * kind's turn comes in the enemy's `priority`. Its cooldown has already
   * started; this does the rest (an announcement, a stance going up).
   */
  take?(effect: E, ctx: EffectContext, clock: number): EnemyEvent[];
  /** An active that can't be taken now, off cooldown or not (a rush already under way). */
  blocked?(effect: E, ctx: EffectContext): boolean;
  /** A round starts: the limbs it covers and the arcs it lays on the ring, picked at random. */
  start?(effect: E, def: EnemyTechniqueDef, random: () => number, limbs: Record<LimbId, LimbDef>): { limbs?: LimbId[]; arcs?: Arc[] };
  /** Each frame: while it holds the enemy (a stance up, a rest), its events (none, often), and nothing else happens; else null. */
  hold?(effect: E, ctx: EffectContext, clock: number, ms: number): EnemyEvent[] | null;
  /** A player's blow is about to land on a limb (run in `BLOW_ORDER`). */
  onBlow?(effect: E, ctx: EffectContext, blow: Blow): BlowOutcome | null;
  /** A blow has landed on a limb (after it's reported). */
  afterStrike?(effect: E, ctx: EffectContext, clock: number): EnemyEvent[];
  /** Its limb broke: it goes offline, and what it was doing stops, silently. */
  offline?(effect: E, ctx: EffectContext): void;
  /** Its limb broke: what follows, once the break is reported. */
  afterBreak?(effect: E, ctx: EffectContext, clock: number): EnemyEvent[];
  /** The player got the better of the enemy: a clash, an answer, a break. */
  countered?(effect: E, ctx: EffectContext): void;
  /** One of the enemy's blows got through (it hurt, or was blocked). */
  hitLanded?(effect: E, ctx: EffectContext): void;
  /** How long wind-ups and rests take, as a multiple (under 1 is faster). */
  haste?(effect: E, ctx: EffectContext): number;
  /** How wide its hits are on the ring, as a multiple (under 1 is narrower). */
  narrow?(effect: E, ctx: EffectContext): number;
  /** How long announcements take as well as wind-ups, as a multiple (a rush under way). */
  announceHaste?(effect: E, ctx: EffectContext): number;
  /** One of the enemy's attacks is over: if this sets when the next comes (a rush), it does and says so, in place of the bursts. */
  pace?(effect: E, ctx: EffectContext, clock: number, haste: number, stagger: number): boolean;
  /** Damage a second to a player holding the button with the indicator at `angle` (thorns). */
  holdDamage?(effect: E, ctx: EffectContext, angle: number): number;
  /** Whether it stops all damage to `limb`. */
  wards?(effect: E, ctx: EffectContext, limb: LimbId): boolean;
  /** How much less a blow on `limb` does. */
  armor?(effect: E, ctx: EffectContext, limb: LimbId): number;
  /** Stacks shown on its badge. */
  stacks?(effect: E, ctx: EffectContext): number;
  /** Its name shown at the top while it's under way, from `at`; `between`: only between its attacks, below a draw (a rush). */
  shown?(effect: E, ctx: EffectContext): { at: number; between: boolean } | null;
  /** Boot: its numbers in range. `where` names the technique. */
  check(effect: E, where: string, c: Checks): void;
}
