/**
 * The shapes of battle data (`data/battle.ts`) and of a fight in progress.
 * Angles are degrees clockwise from the top of the ring; times are ms.
 */

/** The four limbs, on the enemy's ring and as the player's technique quadrants. */
export type LimbId = 'left-arm' | 'right-arm' | 'left-leg' | 'right-leg';

/** The quadrants in reading order: top left, top right, bottom left, bottom right. */
export const LIMB_ORDER: readonly LimbId[] = ['left-arm', 'right-arm', 'left-leg', 'right-leg'];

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
  /** Refill per second, after `pauseMs` since it was last spent. Not while blocking. */
  regenPerSecond: number;
  pauseMs: number;
  /**
   * A blow blocked costs this much stamina per point of its damage, instead
   * of HP, into debt if need be. A clash's spill costs the same.
   */
  blockPerDamage: number;
  /** Blows that land while exhausted (stamina below zero) do this many times their damage. */
  exhaustedDamage: number;
}

/**
 * Enabling techniques: a timer fills, and when it's full the player can
 * enable one technique; it starts over then. Unlocks don't stack. Good plays
 * push the timer forward, so playing well gets techniques sooner.
 */
export interface UnlockTuning {
  /** How long the timer takes to fill on its own. */
  unlockMs: number;
  /** How far good plays push it forward, in ms. A parry or evade that lands counts as `answer`. */
  bonus: { hit: number; crit: number; clash: number; answer: number; broke: number };
  /** Blocking costs progress: ms taken off per second held, and per blow blocked. */
  blockDrain: { perSecond: number; perBlow: number };
  /** Holding an enabled technique this long shatters it. */
  shatterMs: number;
}

/** Everything about the player's side that isn't a technique. */
export interface PlayerTuning {
  health: number;
  stamina: StaminaTuning;
  unlock: UnlockTuning;
  /** HP a shatter heals, up to the most. */
  shatterHeal: number;
  /** A tap's damage on a limb, and on its crit band. */
  damage: number;
  critDamage: number;
  /**
   * A clash: a blow into an attack's arc cancels it, and what's left of it,
   * its damage less `clashFactor` × the blow's damage, spills over as
   * stamina (as a blocked blow costs). A plain tap's factor; a technique can have its own.
   */
  clashFactor: number;
  /**
   * The crit zone at the centre of every enemy hit's arc, in degrees (at most
   * the whole arc). A defensive tap there is a crit: a clash spills nothing,
   * an evade gives its stamina back.
   */
  attackCritWidth: number;
  /** A press held this long is a hold (block, charge), not a tap. */
  holdMs: number;
  /** How fast the indicator goes round, degrees per second. */
  indicatorSpeed: number;
}

/**
 * What a technique does once committed: it takes over the action button's
 * next tap (or hold, for `charge`). It's paid for when it's committed.
 */
export type ActiveEffect =
  /**
   * Hold to charge (up to `chargeMs`), let go to strike where the indicator
   * is: a big blow from `damage` to `maxDamage`, building exponentially. The
   * indicator speeds up the same way, to `maxIndicatorSpeed`.
   */
  | { kind: 'charge'; chargeMs: number; damage: number; maxDamage: number; critBonus: number; maxIndicatorSpeed: number }
  /** Tap inside an attack's arc: cancels it outright, however hard it hits, dealing nothing. One that lands gives its stamina back. */
  | { kind: 'parry' }
  /** Tap inside an attack's arc: that blow misses the player, however hard it hits. Deals nothing, gives nothing. */
  | { kind: 'evade' }
  /**
   * Tap a limb: a light blow, and the indicator slows to `indicatorSpeed`.
   * Every tap while it's still in that limb's zone hits it again, free (no
   * stamina). It ends, and cools down, when the indicator leaves.
   */
  | { kind: 'flurry'; damage: number; critDamage: number; indicatorSpeed: number }
  /** Tap on a crit band: `damage`. Anywhere else, even on a limb, is a miss. */
  | { kind: 'deathblow'; damage: number }
  /**
   * Gives `taps` free taps (paid for once, on commit). Each lands where the
   * indicator is: a light blow on a limb, or a clash at `clashFactor` in an
   * attack's arc. Unselected when they're used up.
   */
  | { kind: 'triple'; taps: number; damage: number; critDamage: number; clashFactor: number }
  /**
   * Tap a limb: a light blow (`damage`, `critDamage` on a crit) that counts
   * `breakMultiplier` times toward breaking the limb's technique.
   */
  | { kind: 'sunder'; damage: number; critDamage: number; breakMultiplier: number }
  /**
   * Hold: shield. Like a block, but a blow blocked costs `perDamage` stamina
   * per point of its damage (cheaper than a block), and the Skill timer isn't
   * drained. Ends when let go.
   */
  | { kind: 'shield'; perDamage: number }
  /**
   * Hold: block as usual, and every blow blocked strikes back at the enemy
   * limb nearest it, for that blow's damage. Ends when let go.
   */
  | { kind: 'riposte' }
  /** Tap: every attack on the ring is cancelled, each counting as a clash. */
  | { kind: 'sweep' };

/**
 * A player technique: one slot on a limb's quadrant. Once it's enabled, a tap
 * on it commits it to the action button, paying its `cost`; it stays enabled.
 */
export interface TechniqueDef {
  name: string;
  limb: LimbId;
  effect: ActiveEffect;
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
 * An enemy technique, on a limb. Each time the enemy's timer
 * (`EnemyDef.techniqueMs`) fills, it casts the next technique in its script
 * once the ring is clear (announced, in its `pose`), coming online when the
 * cast ends. Once online, `breakDamage` dealt to its limb breaks it: it goes
 * offline, to the back of the queue.
 */
export interface EnemyTechniqueDef {
  name: string;
  limb: LimbId;
  /** Shown beside its limb on the ring while it's online, in place of its name. */
  icon: string;
  /** A still (`images/stills/`) the enemy strikes while casting it; the plain art if left out. */
  pose?: string;
  breakDamage: number;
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
  /** How often it gets to cast its next technique: a simple timer, about the player's at an average pace. */
  techniqueMs: number;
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
