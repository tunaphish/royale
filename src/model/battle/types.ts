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
 * Stamina: the ATB gauge, in bars. A plain tap costs a bar; blows blocked and
 * clashes' spill cost stamina by their damage. Paying more than there is goes
 * below zero: exhausted.
 */
export interface StaminaTuning {
  /** Bars in the gauge. */
  max: number;
  /** What a fight starts with, in bars. */
  start: number;
  /** What a plain tap (the base action's) costs. */
  tapCost: number;
  /** Refill per second, after `pauseMs` since it was last spent. Not while guarding. */
  regenPerSecond: number;
  pauseMs: number;
  /** What a point of damage costs in stamina: blocked (times the guard's `cost`), or spilled from a clash. */
  perDamage: number;
  /** Exhausted (below zero): blows that land do this many times their damage. */
  exhaustedDamage: number;
}

/**
 * The Skill timer: it fills, and when it's full the player can enable a
 * technique; it starts over then. Unlocks don't stack.
 */
export interface SkillTuning {
  /** How long it takes to fill on its own. */
  fillMs: number;
  /**
   * How far each good play pushes it forward, in ms: every blow that lands
   * (a crit instead of a hit), every clash, every attack answered, every
   * enemy technique broken. Free follow-ups and counters count too.
   */
  bonus: { hit: number; crit: number; clash: number; answer: number; broke: number };
  /** Guarding (when the guard drains Skill) pauses it, and takes ms off per second held and per blow blocked. */
  guardDrain: { perSecond: number; perBlow: number };
}

/** Everything about the player's side that isn't a technique. */
export interface PlayerTuning {
  health: number;
  /** How fast the indicator goes round, degrees per second. */
  indicatorSpeed: number;
  /** A press held this long is a hold, not a tap. */
  holdMs: number;
  /** The base action: what the button does with no technique committed. Each tap costs `stamina.tapCost`. */
  action: ActionDef;
  stamina: StaminaTuning;
  skill: SkillTuning;
  /** The crit zone at the centre of every enemy hit's arc, in degrees (at most the whole arc). */
  attackCritWidth: number;
  /** Holding an enabled technique's slot `holdMs` shatters it: it heals `heal` HP (up to the most) and is disabled. */
  shatter: { holdMs: number; heal: number };
}

/**
 * A blow: on a limb, it deals damage (and counts toward breaking the limb's
 * technique); into an attack's arc, it clashes.
 */
export interface BlowDef {
  damage: number;
  critDamage: number;
  /**
   * Into an attack's arc, a clash: the attack is cancelled, and its damage
   * less `clashFactor` × the blow's spills over as stamina (none in the
   * attack's crit zone). 0: the blow passes through arcs, to the limbs.
   */
  clashFactor: number;
  /** Counts this many times its damage toward breaking a limb's technique (1 if left out). */
  breakMultiplier?: number;
  /** Lands only on a crit band; anywhere else it misses. */
  critOnly?: boolean;
}

/** What a tap does. */
export type TapDef =
  | { kind: 'blow'; blow: BlowDef }
  /**
   * An answer: tapped inside an attack's arc, it cancels that attack (`all`:
   * every attack on the ring), however hard it hits, dealing nothing. Its cost
   * comes back `always`, on a `crit` (in the attack's crit zone), or `never`.
   * `look` is only how it's shown.
   */
  | { kind: 'answer'; all: boolean; refund: 'always' | 'crit' | 'never'; look: 'parry' | 'evade' | 'sweep' };

/** What a hold does, for as long as it's held. */
export type HoldDef =
  /**
   * A guard: blows that land cost stamina (`cost` × `stamina.perDamage` a
   * point) instead of HP, and it pauses the ATB refill. `drainsSkill`: the
   * Skill timer pauses and drains too. `counter`: every blow blocked strikes
   * back at the limb nearest it, for its damage.
   */
  | { kind: 'guard'; cost: number; drainsSkill: boolean; counter: boolean }
  /**
   * A charge: let go, a blow where the indicator is, from `damage` to
   * `maxDamage`, building exponentially over `chargeMs`; the indicator speeds
   * up the same way, to `maxIndicatorSpeed`.
   */
  | { kind: 'charge'; chargeMs: number; damage: number; maxDamage: number; critBonus: number; clashFactor: number; maxIndicatorSpeed: number };

/**
 * What the button does: a tap, a hold, or both. With only a hold, it starts
 * the moment the button goes down; with a tap, a press held `holdMs` is a
 * hold (and does nothing if there's none).
 */
export interface ActionDef {
  name: string;
  tap?: TapDef;
  hold?: HoldDef;
  /** The indicator's speed while it's on the button, degrees a second (the player's if left out). */
  indicatorSpeed?: number;
}

/** How long a committed technique lasts on the button. */
export type UsesDef =
  /** One tap, or one hold (until let go). */
  | { kind: 'once' }
  /** This many taps. */
  | { kind: 'taps'; count: number }
  /**
   * Its first blow must land on a limb; then every tap while the indicator is
   * still in that limb's zone is the same blow again, free, at `indicatorSpeed`.
   * It ends when the indicator leaves.
   */
  | { kind: 'zone'; indicatorSpeed: number };

/**
 * A player technique: an action on a limb's quadrant. Enabled with a Skill
 * unlock; committing it pays `cost` and puts it on the button (its tap and
 * hold replace the base action's) for its `uses`. It stays enabled.
 */
export interface TechniqueDef extends ActionDef {
  limb: LimbId;
  /** Paid on commit, in bars; using it costs nothing more. */
  cost: number;
  uses: UsesDef;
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
  /**
   * Super armor: its hits can't be clashed. A blow into one of its arcs goes
   * through to the limb under it at this share of its damage (0.5: half), and
   * the hit still comes. Answers (Evade, Parry, Sweep) and guards work as usual.
   */
  superArmor?: number;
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
  | { kind: 'haste'; multiplier: number }
  /**
   * Armor: `limbs` limbs, picked at random each time it's cast, take
   * `reduction` less from every blow (never below 0), toward breaking too.
   */
  | { kind: 'armor'; reduction: number; limbs: number }
  /**
   * A counter stance, used as soon as it's off its cooldown (from its last
   * use), in place of an attack: announced, then held for `durationMs`. Every
   * blow that would land on a limb meanwhile is parried, no damage, and the
   * enemy strikes back with `counter` where it landed (its hits' offsets are
   * from there; one counter on the ring at a time). A charge let go at
   * `breakCharge` or more (0 to 1) breaks the stance and lands.
   */
  | { kind: 'stance'; durationMs: number; cooldownMs: number; breakCharge: number; counter: EnemyAttackDef }
  /**
   * Momentum: every blow of the enemy's that isn't clashed or answered (it
   * hurts or is blocked) is a stack, up to `maxStacks`; each makes wind-ups
   * and rests `perStack` shorter (0.1: 10%). A clash, an answer, or breaking
   * any of its techniques takes every stack away.
   */
  | { kind: 'momentum'; perStack: number; maxStacks: number };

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
  /**
   * Its place in the script, when the order has some chance in it: techniques
   * are cast stage by stage, lowest first, in random order within a stage.
   * Give every technique a stage or none (none: the order they're listed in).
   */
  stage?: number;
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
