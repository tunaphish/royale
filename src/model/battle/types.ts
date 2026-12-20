/**
 * The shapes of battle data (`data/battle.ts`) and of a fight in progress.
 * Angles are degrees clockwise from the top of the ring; times are ms.
 */
import type { ActiveKind, CurseKind, EnemyEffect } from './effects';

/** How many slots the player's loadout has: the basics fill them by default. */
export const SLOT_COUNT = 4;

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
  /**
   * The ATB bar every technique is paid from in a round: `bars` of it, each
   * refilling in `refillMs`. Empty at a round's start (full in an ambush).
   * It refills all the time.
   */
  atb: { bars: number; refillMs: number };
  /**
   * Evade: the button tapped with nothing on it. Inside an enemy hit's arc it
   * dodges that hit; outside one (or with none on the ring), it misses.
   * Either way it costs `atb` bars.
   */
  evade: { atb: number };
  /**
   * Block: the button held with nothing on it. Every blow that lands is
   * blocked whole (no damage), for `atbPerDamage` bars a point of its
   * damage; raising it is free, and it drains `atbPerSecond` while it's
   * held. Overspent, it drops and the player is locked out.
   */
  block: { atbPerDamage: number; atbPerSecond: number };
}

/** A blow: on a hit zone, it deals damage. It passes through attacks' arcs, to the zones under them. */
export interface BlowDef {
  damage: number;
  critDamage: number;
  /** Lands only on a crit band; anywhere else it misses. */
  critOnly?: boolean;
}

/** What a tap does. */
export type TapDef =
  | { kind: 'blow'; blow: BlowDef }
  /**
   * An answer: tapped inside an attack's arc, it cancels that attack (`all`:
   * every attack on the ring), however hard it hits, dealing nothing. What
   * this use cost (its `atb`, and a hold's drain) comes back when it lands:
   * all of it `always`, all of it on a `crit` (in the attack's crit zone),
   * `half` of it, or `never`. `look` is only how it's shown.
   */
  | { kind: 'answer'; all: boolean; refund: 'always' | 'crit' | 'half' | 'never'; look: 'parry' | 'evade' | 'sweep' }
  /**
   * Sunder: magic, it never misses and never crits. Wherever it's tapped it
   * deals `damage` straight to the enemy's HP, past its defences, and breaks
   * what the enemy built there (plate on a zone, a stretch of thorns or
   * armor). Inside a cast's arc it interrupts it, as a blow does. A spell's
   * tap (`TechniqueDef.cast`).
   */
  | { kind: 'sunder'; damage: number };

/** What a hold does, for as long as it's held. */
export type HoldDef =
  /**
   * A guard: blows that land do `takes` of their damage (0: none, 0.5: half).
   * It's up for at most `maxMs` (without it, for as long as it's held and the
   * bar pays for it), then it drops as if let go. `counter`: every blow
   * blocked strikes back at the open zone nearest it, for its damage.
   */
  | { kind: 'guard'; takes: number; maxMs?: number; counter: boolean }
  /**
   * A charge: let go, a blow where the indicator is, from `damage` to
   * `maxDamage`, building exponentially over `chargeMs`; the indicator speeds
   * up the same way, to `maxIndicatorSpeed`.
   */
  | { kind: 'charge'; chargeMs: number; damage: number; maxDamage: number; critBonus: number; maxIndicatorSpeed: number }
  /** A sprint: the indicator goes at `indicatorSpeed` while it's held. */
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
   * Its first blow must land on an open zone; then every tap while the
   * indicator is still in that zone is the same blow again, at
   * `indicatorSpeed`. It ends when the indicator leaves (or the zone closes).
   */
  | { kind: 'zone'; indicatorSpeed: number };

/**
 * A player active. Tapping its slot puts it on the button (its tap and hold
 * are what the button does) for its `uses`. It's paid for from the ATB bar
 * when it's first used: `atb` bars, and a hold `atbPerSecond` more while it's held.
 */
export interface TechniqueDef extends ActionDef {
  /** What it does, for the player picking it: a line, in plain words. */
  description: string;
  /** Mana to field it for a round (0 for the basics). */
  cost: number;
  /** Bars of ATB its first use takes (its first tap, or the start of its hold). */
  atb: number;
  /** A hold's drain: bars of ATB a second while it's held. */
  atbPerSecond?: number;
  uses: UsesDef;
  /**
   * A spell: tapping its slot starts casting it, paying its `atb` then, and
   * its slot fills for `ms` while the button stays Evade and Block. Cast, a
   * tap of its slot puts it on the button like any technique. Losing HP while
   * it's casting, ready or on the button breaks it, paid for and gone. One
   * spell at a time.
   */
  cast?: { ms: number };
}

/** An active in the slot the player put it in, as a round plays it. */
export interface PlacedTechnique extends TechniqueDef {
  /** Its slot: 0 to `SLOT_COUNT` - 1. */
  slot: number;
}

/** What a player passive does, for as long as it's in the loadout. */
export type PassiveEffect =
  /** Enemy blows that hurt (a guard's share too) do `reduction` less, never below 0. */
  | { kind: 'armor'; reduction: number }
  /** The ATB bar refills this many times as fast. */
  | { kind: 'refill'; multiplier: number }
  /** Crit bands (the enemy's zones' and its hits' crit zones) are this many times as wide, at most their arc. */
  | { kind: 'focus'; multiplier: number }
  /** Heals `heal` HP at the start of every round after the first. */
  | { kind: 'second-wind'; heal: number };

/** A player passive: always on while it's in the loadout, shown as its icon beside the action button. */
export interface PassiveDef {
  name: string;
  /** What it does, for the player picking it: a line, in plain words. */
  description: string;
  icon: string;
  /** Mana to field it for a round. */
  cost: number;
  effect: PassiveEffect;
}

/**
 * The player's techniques, by ID: the active in each slot (`SLOT_COUNT` of
 * them, null for an empty one), and any number of passives.
 */
export interface Loadout {
  actives: (string | null)[];
  passives: string[];
}

/**
 * A hit zone on the enemy: where the player's blows land, `offset` degrees
 * from the top of the ring (the four at the diagonals, `ZONES`); a blow in
 * its middle `critWidth` degrees is a crit.
 */
export interface ZoneDef {
  offset: number;
  width: number;
  critWidth: number;
}

/** One blow of an enemy attack: an arc on the ring, with a countdown, landing `windupMs` after it appears. */
export interface HitDef {
  /** Its own name (announced while it's a hidden draw's); the attack's if left out. */
  name?: string;
  /** Degrees from where the attack is aimed. */
  offset: number;
  width: number;
  windupMs: number;
  damage: number;
  /** Its crit zone's width, in degrees (at most the arc): the player's `attackCritWidth` if left out. */
  critWidth?: number;
  /** A cast, this hit alone (a pattern mixing cuts and casts): the attack's `cast` if left out. */
  cast?: boolean;
  /** Its shadow's (an echo, `effects/echo.ts`): drawn dark. Only a look. */
  shadow?: boolean;
  /** A cast's ward (`effects/ward.ts`): this share of its arc, the part the indicator gets to first, takes a blow to break before the cast can be interrupted there. */
  ward?: number;
  /** A curse it carries (`effects/curse.ts`, put there by the curse's technique): landing, it puts the curse's sigil on the ring. */
  curse?: CurseKind;
}

/**
 * A named enemy attack, announced at the top of the stage. One hit: its arc
 * appears and counts down on itself. Several: a pattern. The announcement
 * stays up until they're all done; the arcs come out quickly in the order
 * they'll land, then all count down together, landing on their beats
 * (`patternTimes` in `enemy.ts`).
 */
export interface EnemyAttackDef {
  name: string;
  hits: HitDef[];
  /**
   * Super armor: a blow into one of its arcs goes through to the zone under
   * it at this share of its damage (0.5: half). Answers (Evade) and guards
   * work as usual.
   */
  superArmor?: number;
  /** Where it aims: the enemy's `aim` if left out. */
  aim?: Aim;
  /**
   * A heal: its hits do no damage; each that lands without being answered
   * heals the enemy this much (a guard doesn't stop it).
   */
  heal?: number;
  /** A draw: its hits stay hidden until this long before they land (no arc, no countdown). */
  hiddenMs?: number;
  /** A crit answer on it staggers the enemy: its next action comes this much later. */
  staggerMs?: number;
  /**
   * A turning cut: `afterMs` after its hits are on the ring they jump `by`
   * degrees round it. Until then they can't be answered; after, as usual.
   */
  turn?: { afterMs: number; by: number };
  /**
   * A cast (magic, channelled): it can't be evaded, parried, swept or
   * blocked. A player's blow that comes down inside one of its arcs before it
   * lands interrupts it (cancels that hit) and goes on to the zone under it.
   */
  cast?: boolean;
  /**
   * Replating: its hits do no damage; each that lands without being
   * interrupted plates one of the enemy's open zones (its plate's, `effects/plate.ts`).
   */
  replate?: boolean;
}

/** What an enemy technique does: one of the effect modules' shapes (`model/battle/effects/`). */
export type { ActiveKind, EnemyEffect };

/**
 * An enemy technique: an active (its effect acts when the enemy takes it
 * in its rotation: a signature attack, a stance, a rest) or a passive (always on).
 */
export interface EnemyTechniqueDef {
  name: string;
  /** What it does, for the player reading the enemy's techniques while preparing: a line, in plain words. */
  description: string;
  /** Shown while preparing, with its name. */
  icon: string;
  effect: EnemyEffect;
  /** The player's techniques and passives it answers (IDs): an enemy picking by `counter` favours it against them. */
  counters?: string[];
}

/** When an enemy may take an entry of its rotation, and how much it favours it. */
export interface MoveRule {
  /** Allowed only while this holds; always if left out. */
  when?: MoveCondition;
  /** How much it favours it: 1 if left out. */
  weight?: number;
}

/**
 * One entry of an enemy's rotation: a plain attack, or a rule for one of its
 * actives (by technique ID, or an active kind for every one of it). Actives
 * it owns that no entry names are in its rotation at weight 1.
 */
export type RotationEntry = MoveRule & ({ attack: EnemyAttackDef } | { use: string });

/** An enemy's cadence: bursts of `actions` actions, `gapMs` apart, and a rest of `restMs` after each burst. */
export interface PacingDef {
  actions: [number, number];
  gapMs: [number, number];
  restMs: [number, number];
}

/**
 * How an enemy fights, never shown to the player: its cadence, its
 * rotation, where it aims, and what it picks between rounds.
 */
export interface EnemyBehavior {
  /** How long into a round before its first action. */
  openingMs: [number, number];
  /** Its bursts and rests. Haste shortens them. */
  pacing: PacingDef;
  /**
   * What it does: when it's due to act, it takes one of the entries whose
   * `when` holds, at random by weight. No cooldowns.
   */
  rotation: RotationEntry[];
  /** Where its attacks aim, unless an attack says otherwise: `random` if left out. */
  aim?: Aim;
  /** How it picks a technique between rounds. */
  picks: PickRule;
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
  /** Fewer than this many of its zones are plated. */
  platedBelow?: number;
}

/**
 * Where an attack aims (its hits' offsets are from there), worked out as its
 * arcs appear (after the announcement): a `random` angle, the `indicator`
 * where it is then, `away` from it (the far side of the ring), or the zone
 * the player `last` struck (random until they have). Offsets are clockwise,
 * the way the indicator runs: an arc at -60 is behind it, almost a lap away.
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
  /**
   * Set picks for some rounds, by the round they're for (`2`: before round
   * 2), in place of a random one: what it adds (shown), and what it drops
   * (not shown: it just stops using it). Either or both.
   */
  rounds?: Record<number, { add?: string; drop?: string }>;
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
  /** What it opens the fight with: IDs in `ENEMY_TECHNIQUES`. It fields everything it owns, every round: enemies have no mana. */
  techniques: string[];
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
  /** The enemy's hit zones (`ZONES`). */
  zones: ZoneDef[];
  /** The player's actives this round, each in its slot; slots without one are empty. */
  techniques: PlacedTechnique[];
  /** The player's passives this round. */
  passives: PassiveDef[];
  enemy: EnemyDef;
  /** The enemy's techniques this round. */
  enemyTechniques: EnemyTechniqueDef[];
  /** Their IDs, in order, for the enemy's rotation rules (which match by kind alone without them). */
  enemyTechniqueIds?: string[];
}
