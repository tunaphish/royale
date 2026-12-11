/**
 * The shapes of battle data (`data/battle.ts`) and of a fight in progress.
 * Angles are degrees clockwise from the top of the ring; times are ms.
 */

/** The four limbs, on the enemy's ring and as the player's technique quadrants. */
export type LimbId = 'left-arm' | 'right-arm' | 'left-leg' | 'right-leg';

/** The quadrants in reading order: top left, top right, bottom left, bottom right. */
export const LIMB_ORDER: readonly LimbId[] = ['left-arm', 'right-arm', 'left-leg', 'right-leg'];

/** A blow's or an attack's weight. A blow only clashes attacks of its weight or lighter. */
export type Weight = 'light' | 'heavy';

/**
 * A limb's zone on the ring: hit anywhere in `width`, centered on `angle`;
 * crit in the `critWidth` degrees at its centre.
 */
export interface LimbDef {
  name: string;
  angle: number;
  width: number;
  critWidth: number;
}

/**
 * Stamina: the ATB gauge, in bars. A tap costs a bar; blocking pays for blows
 * with it. Paying more than there is goes below zero: exhausted.
 */
export interface StaminaTuning {
  /** Bars in the gauge. */
  max: number;
  /** What a fight starts with, in bars. */
  start: number;
  /** What a tap costs. Below zero (exhausted), a tap does nothing. */
  tapCost: number;
  /** Refill per second, after `pauseMs` since it was last spent. Not while held. */
  regenPerSecond: number;
  pauseMs: number;
  /** Drain per second while blocking or charging. */
  holdPerSecond: number;
  /** A blow that lands while blocking costs this much stamina per point of its damage, instead of HP, into debt if need be. */
  blockPerDamage: number;
  /** Blows that land while exhausted (stamina below zero) do this many times their damage. */
  exhaustedDamage: number;
}

/** Mana: earned by blows that connect, spent on infusing technique slots. */
export interface ManaTuning {
  /** The pool's size. */
  max: number;
  /** Given by a blow that hits, crits, or clashes (parries and sweeps count as clashes). */
  hit: number;
  crit: number;
  clash: number;
  /** What a slot takes to fill. */
  slotCost: number;
  /** Poured from the pool per second while a slot is held. */
  infusePerSecond: number;
  /** Holding a full slot this long shatters it. */
  shatterMs: number;
  /** A shattered slot can't be infused again for this long. */
  lockoutMs: number;
}

/** Everything about the player's side that isn't a technique. */
export interface PlayerTuning {
  health: number;
  stamina: StaminaTuning;
  mana: ManaTuning;
  /** HP a shatter heals, up to the most. */
  shatterHeal: number;
  /** A tap's damage on a limb, and on its crit band. */
  damage: number;
  critDamage: number;
  /** Running out of stamina while blocking leaves the player unable to act this long. */
  guardBreakMs: number;
  /** A press held this long is a hold (block, charge), not a tap. */
  holdMs: number;
  /** How fast the indicator goes round, degrees per second. */
  indicatorSpeed: number;
  /** Ambushing the enemy starts the pool with this much. */
  ambushMana: number;
}

/**
 * What a technique does once committed: it takes over the action button's
 * next tap (or hold, for `charge`), costs what that would, then goes on cooldown.
 */
export type ActiveEffect =
  /**
   * Hold to charge (up to `chargeMs`), let go to strike where the indicator
   * is: a heavy blow from `damage` to `maxDamage`, building exponentially. The
   * indicator speeds up the same way, to `maxIndicatorSpeed`.
   */
  | { kind: 'charge'; chargeMs: number; damage: number; maxDamage: number; critBonus: number; maxIndicatorSpeed: number }
  /** Tap inside an attack's arc: cancels it whatever its weight, dealing nothing. One that lands gives its stamina back. */
  | { kind: 'parry' }
  /** Tap inside an attack's arc: that blow misses the player, whatever its weight. Deals nothing, gives nothing. */
  | { kind: 'evade' }
  /**
   * Tap a limb: a light blow, and the indicator slows to `indicatorSpeed`.
   * Every tap while it's still in that limb's zone hits it again, free (no
   * stamina, no mana). It ends, and cools down, when the indicator leaves.
   */
  | { kind: 'flurry'; damage: number; critDamage: number; indicatorSpeed: number }
  /** Tap: every attack on the ring is cancelled, each counting as a clash. */
  | { kind: 'sweep' };

/**
 * A player technique: one slot on a limb's quadrant. Once it's infused, a tap
 * on it commits it to the action button; used, it goes on cooldown, still infused.
 */
export interface TechniqueDef {
  name: string;
  limb: LimbId;
  effect: ActiveEffect;
  cooldownMs: number;
  /** Spins the indicator at this speed (degrees a second) while it's committed. */
  indicatorSpeed?: number;
  /** What its tap costs, in bars; a plain tap's if left out. A parry that lands gives it back. */
  cost?: number;
}

/** One blow of an enemy attack: an arc on the ring, with a countdown, landing `windupMs` after it appears. */
export interface HitDef {
  /** Shown in its countdown box; the attack's name if left out. */
  name?: string;
  /** Degrees from where the attack is aimed (a random limb). */
  offset: number;
  width: number;
  windupMs: number;
  damage: number;
  /** Light if left out. A light tap can't clash a heavy hit. */
  weight?: Weight;
}

/** A named enemy attack, announced at the top of the stage. Its hits can be on the ring at once. */
export interface EnemyAttackDef {
  name: string;
  hits: HitDef[];
}

/** What an enemy technique does while it's online. */
export type EnemyEffect =
  /** These limbs take no damage, so their techniques can't be broken. */
  | { kind: 'ward'; limbs: LimbId[] }
  /** The player takes this much damage a second while holding the action button. */
  | { kind: 'thorns'; damagePerSecond: number }
  /** A signature attack: used as soon as it's off its cooldown (from its last use), woven into the rotation. */
  | { kind: 'attack'; attack: EnemyAttackDef; cooldownMs: number }
  /** Wind-ups and rests take this many times as long (under 1 is faster). */
  | { kind: 'haste'; multiplier: number };

/**
 * An enemy technique, on a limb. It starts filling at `startsAt`; `fillMs`
 * later it's full, and the enemy casts it as soon as the ring is clear
 * (announced, in its `pose`), coming online when the cast ends. Once online,
 * `breakDamage` dealt to its limb breaks it: it goes offline and fills again
 * from empty after `refillDelayMs`.
 */
export interface EnemyTechniqueDef {
  name: string;
  limb: LimbId;
  /** A still (`images/stills/`) the enemy strikes while casting it; the plain art if left out. */
  pose?: string;
  startsAt: number;
  fillMs: number;
  breakDamage: number;
  refillDelayMs: number;
  effect: EnemyEffect;
}

export interface EnemyDef {
  name: string;
  /** Character art key, as `#enter` takes it. */
  character: string;
  /** Background key, as `#bg` takes it. */
  background: string;
  health: number;
  /** Its rotation from the start, used in turn; techniques weave signature attacks in. */
  attacks: EnemyAttackDef[];
  /** Its escalation, in the order it's scripted. At most one per limb. */
  techniques: EnemyTechniqueDef[];
  /** How long casting a technique takes: its announcement and pose. */
  castMs: number;
  /**
   * Pacing, never shown to the player: attacks come in rounds of `actions`
   * (one at a time, `gapMs` apart), then the enemy rests for `restMs`. Each range is picked from at random.
   */
  rounds: { actions: [number, number]; gapMs: [number, number]; restMs: [number, number] };
  /** How long into the fight before the first attack. */
  openingMs: [number, number];
  /** How long an attack is announced before its hits appear on the ring. */
  announceMs: number;
  /** Song key, looped during the fight. */
  music: string;
}

/** Everything a duel's rules read. */
export interface DuelRules {
  player: PlayerTuning;
  limbs: Record<LimbId, LimbDef>;
  /** The player's loadout, at most one per limb; quadrants without one are empty. */
  techniques: TechniqueDef[];
  enemy: EnemyDef;
}
