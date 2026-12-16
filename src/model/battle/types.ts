/**
 * The shapes of battle data (`data/battle.ts`) and of a fight in progress.
 * Angles are degrees clockwise from the top of the ring; times are ms.
 */
import type { ActiveKind, EnemyEffect } from './effects';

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

/** Everything about the player's side that isn't a technique. */
export interface PlayerTuning {
  /** HP, carried across every round of a fight. */
  health: number;
  /** How fast the indicator goes round, degrees per second. */
  indicatorSpeed: number;
  /** A press held this long is a hold, not a tap. */
  holdMs: number;
  /** The crit zone at the centre of every enemy hit's arc, in degrees (at most the whole arc). */
  attackCritWidth: number;
  /**
   * Mana income: what's added to the player's mana before each round, by
   * round (the first for round 1; the last repeats). Mana fields techniques
   * for a round (each active's and passive's `cost`), is spent when the round
   * starts, and what isn't spent carries over.
   */
  income: number[];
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
   * less `clashFactor` × the blow's spills over onto the player's HP (none in the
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
   * every attack on the ring), however hard it hits, dealing nothing. Its
   * cooldown is skipped (it's ready again at once) `always` when it lands, on
   * a `crit` (in the attack's crit zone), or `never`. `look` is only how it's shown.
   */
  | { kind: 'answer'; all: boolean; refund: 'always' | 'crit' | 'never'; look: 'parry' | 'evade' | 'sweep' };

/** What a hold does, for as long as it's held. */
export type HoldDef =
  /**
   * A guard: blows that land do `takes` of their damage (0: none, 0.5: half).
   * It's up for at most `maxMs`, then it drops as if let go. `counter`: every
   * blow blocked strikes back at the limb nearest it, for its damage.
   */
  | { kind: 'guard'; takes: number; maxMs: number; counter: boolean }
  /**
   * A charge: let go, a blow where the indicator is, from `damage` to
   * `maxDamage`, building exponentially over `chargeMs`; the indicator speeds
   * up the same way, to `maxIndicatorSpeed`.
   */
  | { kind: 'charge'; chargeMs: number; damage: number; maxDamage: number; critBonus: number; clashFactor: number; maxIndicatorSpeed: number }
  /** A sprint: the indicator goes at `indicatorSpeed` while it's held, for as long as its gauge lasts (`uses` `gauge`). */
  | { kind: 'sprint'; indicatorSpeed: number };

/**
 * What the button does with a technique on it: a tap, a hold, or both. With
 * only a hold, it starts the moment the button goes down; with a tap, a press
 * held `holdMs` is a hold (and does nothing if there's none).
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
  | { kind: 'zone'; indicatorSpeed: number }
  /**
   * A gauge in place of a cooldown: it stays on the button until it's taken
   * off. Its hold drains the gauge (`ms` of it, `startMs` at the start of a
   * round, full if left out), and the gauge refills when it isn't held, empty
   * to full in `refillMs`. Ready while there's any left.
   */
  | { kind: 'gauge'; ms: number; refillMs: number; startMs?: number };

/**
 * A player active. It has no limb of its own: the player puts it on a
 * quadrant, one per quadrant. Tapping its slot puts it on the button (its tap
 * and hold are what the button does) for its `uses`; once they're used, it
 * cools down for `cooldownMs`.
 */
export interface TechniqueDef extends ActionDef {
  /** What it does, for the player picking it: a line, in plain words. */
  description: string;
  /** Mana to field it for a round (0 for the basics). */
  cost: number;
  cooldownMs: number;
  uses: UsesDef;
}

/** An active on the quadrant the player put it on, as a round plays it. */
export interface PlacedTechnique extends TechniqueDef {
  limb: LimbId;
}

/** What a player passive does, for as long as it's in the loadout. */
export type PassiveEffect =
  /** Enemy blows that hurt (a guard's share, a clash's spill too) do `reduction` less, never below 0. */
  | { kind: 'armor'; reduction: number }
  /** Actives' cooldowns take this many times as long (under 1 is quicker). */
  | { kind: 'cooldown'; multiplier: number }
  /** Crit bands (the enemy's limbs' and its hits' crit zones) are this many times as wide, at most their arc. */
  | { kind: 'focus'; multiplier: number }
  /** Heals `heal` HP at the start of every round after the first. */
  | { kind: 'second-wind'; heal: number };

/** A player passive, on a limb's quadrant: several can share one. */
export interface PassiveDef {
  name: string;
  /** What it does, for the player picking it: a line, in plain words. */
  description: string;
  limb: LimbId;
  icon: string;
  /** Mana to field it for a round. */
  cost: number;
  effect: PassiveEffect;
}

/**
 * The player's techniques, by ID: the active the player put on each quadrant
 * (one at most), and any number of passives (none are picked for now).
 */
export interface Loadout {
  actives: Partial<Record<LimbId, string>>;
  passives: string[];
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
  /** Its crit zone's width, in degrees (at most the arc): the player's `attackCritWidth` if left out. */
  critWidth?: number;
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
  /** Where it aims: the enemy's `aim` if left out. */
  aim?: Aim;
  /**
   * A heal: its hits do no damage; each that lands without being clashed or
   * answered heals the enemy this much (a guard doesn't stop it).
   */
  heal?: number;
  /** A draw: its hits stay hidden until this long before they land (no arc, no countdown). */
  hiddenMs?: number;
  /** A crit clash or a crit answer on it staggers the enemy: its next attack comes this much later. */
  staggerMs?: number;
  /**
   * A turning cut: `afterMs` after its hits are on the ring they jump `by`
   * degrees round it. Until then they can't be clashed or answered (blows
   * pass through to the limbs); after, as usual.
   */
  turn?: { afterMs: number; by: number };
}

/** What an enemy technique does: one of the effect modules' shapes (`model/battle/effects/`). */
export type { ActiveKind, EnemyEffect };

/**
 * An enemy technique, on a limb: an active (its effect acts: a signature
 * attack, a stance, a rest, a rush; one per limb) or a passive (always on).
 * Every technique on a limb breaks together once the limb has taken
 * `breakDamage` (the most of theirs) in a round: offline until the round ends.
 */
export interface EnemyTechniqueDef {
  name: string;
  /** What it does, for the player reading the enemy's techniques while preparing: a line, in plain words. */
  description: string;
  limb: LimbId;
  /** Shown beside its limb on the ring while it's online, in place of its name. */
  icon: string;
  /** Mana for the enemy to field it for a round. */
  cost: number;
  breakDamage: number;
  effect: EnemyEffect;
  /** The player's techniques and passives it answers (IDs): an enemy picking by `counter` favours it against them. */
  counters?: string[];
}

/**
 * How an enemy fights, never shown to the player: when it acts, what it
 * falls back on, and which of its ready actives it takes first.
 */
export interface EnemyBehavior {
  /** How long into a round before its first action. */
  openingMs: [number, number];
  /**
   * Its actions come in bursts of `actions` (one at a time, `gapMs` apart),
   * then it rests for `restMs`. Each range is picked from at random.
   */
  pacing: { actions: [number, number]; gapMs: [number, number]; restMs: [number, number] };
  /** How long an action (an attack, a stance, a rest, a rush) is announced before it starts. */
  announceMs: number;
  /** Its plain attacks, no cooldowns: used in turn whenever none of its actives is ready (or allowed). */
  rotation: EnemyAttackDef[];
  /**
   * When it may take each of its actives, and how much it favours it. When
   * an action is due it takes one of its actives that are off cooldown and
   * allowed now, picked at random by weight; else the next of its rotation.
   * An active's rules are those naming it by technique ID (else by its
   * effect's kind): the first whose `when` holds gives its weight, and if
   * none holds it isn't taken now. One no rule names is always allowed, at weight 1.
   */
  moves: MoveRule[];
  /** Where its attacks aim, unless an attack says otherwise: `random` if left out. */
  aim?: Aim;
  /** How it picks a technique between rounds. */
  picks: PickRule;
  /**
   * How it spends its mana: before its last round it holds back this share
   * of the round's income (0, a spender, if left out); in the last it fields
   * all it can.
   */
  save?: number;
}

/** A rule for some of an enemy's actives: when it may take them, and how much it favours them. */
export interface MoveRule {
  /** A technique ID (`ENEMY_TECHNIQUES`), or an active kind (`stance`, `rest`…) for every technique of it. */
  use: string;
  /** Allowed only while this holds; always if left out. */
  when?: MoveCondition;
  /** How much it favours them among its ready actives: 1 if left out. */
  weight?: number;
}

/** What must hold for a move: every part given. HP shares are 0 to 1. */
export interface MoveCondition {
  /** Its own HP is under this share of its round's. */
  hpBelow?: number;
  /** Its own HP is at least this share. */
  hpAbove?: number;
  /** The player is (or isn't) holding the button: guarding, charging, sprinting. */
  playerHolding?: boolean;
  /** The player's HP is under this share of their full HP. */
  playerHpBelow?: number;
}

/**
 * Where an attack aims (its hits' offsets are from there): a `random` limb,
 * the `indicator` where it is, `away` from it (the far side of the ring), or
 * the limb the player `last` struck (random until they have).
 */
export type Aim = 'random' | 'indicator' | 'away' | 'last';

/** How an enemy picks its technique between rounds. */
export interface PickRule {
  /** What it picks from: technique IDs (`ENEMY_TECHNIQUES`); every technique if left out. Never one it has. */
  pool?: string[];
  /** How much it favours some, by ID: 1 for the rest. */
  weights?: Record<string, number>;
  /** `counter`: it favours techniques that answer the player's loadout (`EnemyTechniqueDef.counters`), three times as much for each. `random` if left out. */
  style?: 'random' | 'counter';
  /** Set picks for some rounds, by the round they're for (`2`: before round 2), in place of the rest: for story fights. */
  rounds?: Record<number, string>;
}

/** An enemy: one file each in `data/enemies/`, its techniques referenced from `ENEMY_TECHNIQUES`. */
export interface EnemyDef {
  name: string;
  /** Character art key, as `#enter` takes it. */
  character: string;
  /** Background key, as `#bg` takes it. */
  background: string;
  /** HP in each round: every round starts it full. */
  health: number;
  /** Rounds to beat it in: the fight is won when the last is. */
  rounds: number;
  /** What it opens the fight with: IDs in `ENEMY_TECHNIQUES`, two actives (on different limbs) and two passives. */
  techniques: string[];
  /**
   * Its mana income, by round (the last repeats), like the player's: it
   * fields what it owns with it, newest pick first, then the costliest, and
   * carries what it doesn't spend (see `behavior.save`).
   */
  income: number[];
  /**
   * What it says between rounds: a story (`battle-<enemy>.ink`) with a knot
   * `round_<n>` for each round after the first, played before that round's
   * preparing. The technique it picked is shown when the knot ends.
   */
  story: string;
  /** A still (`images/stills/`) it strikes when it picks a technique between rounds; its plain art if left out. */
  pose?: string;
  /** How it fights. */
  behavior: EnemyBehavior;
  /** How its attacks' announcements look: the plain red box, or `ink` (white, a red seal). */
  announceStyle?: 'plain' | 'ink';
  /** Song key, looped during the fight. */
  music: string;
}

/** Everything one round's duel reads. */
export interface DuelRules {
  player: PlayerTuning;
  limbs: Record<LimbId, LimbDef>;
  /** The player's actives this round, each on its quadrant (one at most); quadrants without one are empty. */
  techniques: PlacedTechnique[];
  /** The player's passives this round. */
  passives: PassiveDef[];
  enemy: EnemyDef;
  /** The enemy's techniques this round. */
  enemyTechniques: EnemyTechniqueDef[];
  /** Their IDs, in order, for the enemy's move rules (which match by kind alone without them). */
  enemyTechniqueIds?: string[];
}
