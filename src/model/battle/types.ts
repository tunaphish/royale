/**
 * The shapes of battle data (`data/battle.ts`) and of a fight in progress.
 * Angles are degrees clockwise from the top of the ring; times are ms.
 */
import type { ActiveKind, EnemyEffect } from './effects';

/** How many slots each stance has. */
export const SLOT_COUNT = 4;

/** How many stances the player has: each with its own slots and its own ATB bar. */
export const STANCE_COUNT = 3;

/** A named stance (`STANCES`): what it's better at, whatever is in its slots. What it leaves out is as usual. */
export interface StanceDef {
  name: string;
  /** What it does, for the player picking it: a line, in plain words. */
  description: string;
  /** Evades from it cost this many times their bars. */
  evadeCost?: number;
  /** Magic channels this many times as fast in it. */
  magicSpeed?: number;
  /** A staggered enemy takes this many times the damage from it, in place of `STAGGER.takes`. */
  staggerTakes?: number;
  /** After blocking a hit in it, the next attack from it that lands does this many times its damage. */
  counter?: number;
  /** A crit evade in it gives back this many bars. */
  critEvadeAtb?: number;
  /** An attack from it that does at least `from` (before what a Stagger adds) puts off the enemy's next action by `ms`. */
  offBalance?: { from: number; ms: number };
  /** Blocking in it (Block, Absorb, Anchor) drains this many times the ATB. */
  blockDrain?: number;
  /** While it's exhausted, attacks from the player's other stances do this many times their damage. */
  debt?: number;
  /** Each attack from it that lands makes the next do `each` more of its damage, up to `most` more. A miss, or getting hurt, starts it over. */
  streak?: { each: number; most: number };
  /** The player takes this many times the damage while holding an attack in it (a charge, Cleave), or cutting through one (Cut Through). */
  holdingTakes?: number;
  /** The player deals this many times the damage from it. */
  deals?: number;
  /** Blows that hurt do this many times the damage while it's the active stance. */
  takes?: number;
}

/**
 * An injury (`INJURIES`): it sits in a slot of a stance, which can't be used,
 * and weakens that stance alone. Each number multiplies, several injuries
 * together; what it leaves out is as usual.
 */
export interface InjuryDef {
  name: string;
  /** What it does, for the player who has it: a line, in plain words. */
  description: string;
  /** Damage taken while it's the active stance. */
  takes?: number;
  /** Damage dealt from it. */
  deals?: number;
  /** How fast its bar refills. */
  refill?: number;
  /** How much Block takes off in it. */
  block?: number;
  /** How long its channels take. */
  channel?: number;
  /** How fast the indicator goes while it's the active stance. */
  indicator?: number;
}

/** Everything about the player's side that isn't an action. */
export interface PlayerTuning {
  /** HP, carried across every HP bar of a fight. */
  health: number;
  /** How fast the indicator goes round, degrees per second. */
  indicatorSpeed: number;
  /** The crit zone at the centre of every enemy hit's arc, in degrees (at most the whole arc). */
  attackCritWidth: number;
  /**
   * Each stance's ATB bar: `bars` of it, each refilling in `refillMs`, and
   * `inactiveRate` times as fast while it isn't the active stance. At an HP
   * bar's start every stance has `opening` bars.
   */
  atb: { bars: number; refillMs: number; inactiveRate: number; opening: number };
  /** Blows that hurt do this many times their damage while any stance is exhausted (overspent). */
  exhaustedTakes: number;
  /**
   * Block, as Block's hold does it: every blow that lands while it's held does
   * `reduction` less (never under 0). It costs its action's `atbPerSecond`
   * while it's held, nothing more. Only what gets through counts
   * toward breaking the player's casts.
   */
  block: { reduction: number };
  /** A cast's threshold if it doesn't set its own: the damage that breaks it. The enemy's too. */
  castThreshold: number;
}

/** A blow: on a hit zone, it deals damage. It passes through attacks' arcs, to the zones under them. */
export interface BlowDef {
  damage: number;
  critDamage: number;
  /** Lands only on a crit band; anywhere else it misses. */
  critOnly?: boolean;
  /** What it counts as toward a cast's threshold, whatever makes the player's blows stronger (Disrupt); its damage if left out. */
  castDamage?: number;
  /** On an enemy cast's arc, it does this much more (Spellcutter). It counts toward the cast's threshold without it. */
  castBonus?: number;
  /** Landing, it takes this many ms off every cast the player is channelling (Conduit). */
  quickens?: number;
  /** Landing as a crit, it breaks one thing the enemy built: what's there, else the nearest (Crack). */
  cracks?: boolean;
}

/** What a tap does. */
export type TapDef =
  | { kind: 'blow'; blow: BlowDef }
  /**
   * Evade: inside an enemy hit's arc it dodges that hit (not a cast), giving back `refund` bars; outside one, a miss.
   * `opens`: dodging, an attack on the zone the indicator comes to next does this many times its damage, until it has gone by (Foresight).
   * `weaves`: dodging, the indicator goes at `indicatorSpeed` until it's out of that hit's arc, and every more tap in it is free and does `damage` (Weave).
   */
  | { kind: 'evade'; refund?: number; opens?: number; weaves?: { damage: number; indicatorSpeed: number } }
  /**
   * Retort: a blow of `times` the damage of the last blow the player blocked (`critBonus` more on a crit), whatever
   * got through; used up, landing or not. With none, a blow of `weak`.
   */
  | { kind: 'retort'; times: number; weak: number; critBonus: number }
  /** Flicker: a blow. Landing on a zone, the indicator goes at `indicatorSpeed` until it's past it, and every more tap on it is free. */
  | { kind: 'flicker'; blow: BlowDef; indicatorSpeed: number }
  /**
   * Cadence: a blow that does more for each zone struck in a row, going round
   * the ring: `damage`, blow by blow (`critBonus` more on a crit). After the
   * last, a miss, a zone let go by or a switch of stance, it starts over.
   */
  | { kind: 'cadence'; damage: number[]; critBonus: number }
  /** Burnout: a blow of `damage` (`critDamage` on a crit) for each of the player's Techniques up, all of them gone, landing or not. Nothing without one. */
  | { kind: 'burnout'; damage: number; critDamage: number };

/** What a hold does, for as long as it's held. */
export type HoldDef =
  /** Block: every blow that lands does `reduction` less (`PlayerTuning.block`'s if left out), and gives back `gives` bars (Absorb; none if left out). `anchors`: the indicator stops where it was as the slot went down, until it's let go (Anchor). */
  | { kind: 'block'; reduction?: number; gives?: number; anchors?: boolean }
  /**
   * Grit: damage that reaches the player while it's held is held back, added
   * together. Their next attack cancels as much of it as it deals, and they
   * take the rest; hurt before then (not holding it), they take it all.
   */
  | { kind: 'grit' }
  /**
   * Cleave: a stroke from one zone to the next round the ring. Pressed on
   * one and let go on the next, a blow of `damage` (`critDamage` on a crit)
   * there; with only one end on a zone, or any other two, a blow of `weak`.
   * It can be held round the ring for a better moment, its drain running.
   */
  | { kind: 'cleave'; damage: number; critDamage: number; weak: number }
  /**
   * Cut Through: pressed as the indicator comes into an enemy hit's arc (not
   * a cast's) and let go as it leaves, both within `slack` degrees of the
   * edge, it dodges that hit and does `damage` back. The hit waits for the
   * stroke to finish. Mistimed, it's a miss.
   */
  | { kind: 'cut'; damage: number; slack: number }
  /**
   * A charge: let go, a blow where the indicator is, from `damage` to
   * `maxDamage`, building exponentially over `chargeMs`; the indicator speeds
   * up the same way, to `maxIndicatorSpeed`.
   */
  | { kind: 'charge'; chargeMs: number; damage: number; maxDamage: number; critBonus: number; maxIndicatorSpeed: number }
  /** A sprint: the indicator goes at `indicatorSpeed` while it's held. Let go inside an enemy hit's arc, it dodges that hit for `evadeAtb` bars (it doesn't if left out). */
  | { kind: 'sprint'; indicatorSpeed: number; evadeAtb?: number };

/** What a player Technique does while it's up. */
export type PlayerTechniqueEffect =
  /** The player's damage (blows and Magic) is this many times as much: each one up multiplies. */
  | { kind: 'damage'; multiplier: number }
  /** The player's next attack does this many times its damage, and uses it up, landing or not (Overload). */
  | { kind: 'overload'; multiplier: number }
  /** The player's attacks do this many times their damage while an enemy attack is announced or on the ring (Punish). */
  | { kind: 'punish'; multiplier: number }
  /** Every stance's bar refills this many times as fast: each one up multiplies. */
  | { kind: 'haste'; multiplier: number }
  /** Every crit band is this many times as wide, at most its arc: the enemy's zones', and its hits' (for evades). */
  | { kind: 'crits'; multiplier: number }
  /** Enemy Magic takes it before any other, however new it is. */
  | { kind: 'decoy' }
  /** An attack on the zone the last one landed on does `each` more of its damage for each time round it's been struck, up to `most` more (Soft Spot). */
  | { kind: 'soft-spot'; each: number; most: number }
  /** Letting go of a block that met at least one blow strikes where the indicator is, `damage` for each, if there's something there to hit (Shield Bash). */
  | { kind: 'bash'; damage: number }
  /** Every attack that lands (and every cut of Weave's) does this much more, the same whatever makes it stronger or weaker. */
  | { kind: 'bleed'; damage: number }
  /** Every hit the player dodges does this much to the enemy (Untouchable). */
  | { kind: 'untouchable'; damage: number }
  /** Every hit that lands on the player, blocked or not, does this much back to the enemy. */
  | { kind: 'thorns'; damage: number }
  /** The enemy loses `damage` HP every `everyMs`. */
  | { kind: 'poison'; damage: number; everyMs: number };

/**
 * How an action is used, from its slot:
 * - `tap`: it goes off as the slot goes down (Attack, Evade).
 * - `hold`: it runs while the slot is held (Block, Grit, Charge, Sprint, Cleave, Cut Through).
 * - `ready`: the first tap readies it (the indicator at `indicatorSpeed`), the next strikes (Deathblow).
 * - `magic`: tapped, it channels for `channelMs`; cast, a tap of its slot fires it where the indicator is. If it breaks the last
 *   thing the enemy built, the Stagger lasts `staggerMs` longer (Pin). `breaks`: what it breaks of the enemy's
 *   (what's built where it lands, if left out): `all` of it (Quake), or `nothing` (Comet), or a `pair`: cast, its slot is
 *   held, and it breaks what's where the indicator was as it went down and as it's let go, those two alone (Sever).
 *   `nextAttack`: if it breaks anything, the player's next attack does this many times its damage, landing or not (Shatter). `shots`: cast,
 *   it's fired this many times, a tap each (Twin Fangs; once if left out). `blockMs`: each blow
 *   the player blocks while it channels takes this much off it (Stonework). `kindles`: while it channels (not once it's cast), the player's
 *   attacks do this many times their damage (Kindle). `wards`: it isn't fired but goes up as it's
 *   cast, and the next hit to get through to the player does nothing (Ward), until the stance is switched.
 * - `technique`: tapped, it channels for `channelMs`; cast, it's up until enemy Magic disables it.
 *
 * A cast (`magic`, `technique`) breaks once the damage that reaches the
 * player while it channels (or waits to be fired) comes to its `threshold`
 * (`PlayerTuning.castThreshold` if left out), only what gets through Block counting.
 */
export type ActionUse =
  | { kind: 'tap'; tap: TapDef }
  | { kind: 'hold'; hold: HoldDef }
  | { kind: 'ready'; blow: BlowDef; indicatorSpeed: number }
  | { kind: 'magic'; channelMs: number; damage: number; threshold?: number; staggerMs?: number; breaks?: 'all' | 'nothing' | 'pair'; nextAttack?: number; kindles?: number; shots?: number; blockMs?: number; wards?: boolean }
  | { kind: 'technique'; channelMs: number; effect: PlayerTechniqueEffect; threshold?: number };

/**
 * An action: anything the player can put in a slot. It's paid for from its
 * stance's ATB bar when it's used: `atb` bars (a charge when it's let go, a
 * cast when it starts channelling), and a hold `atbPerSecond` more while it's held.
 */
export interface ActionDef {
  name: string;
  /** What it does, for the player putting it in a slot: a line, in plain words. */
  description: string;
  /** Bars of ATB it takes. */
  atb: number;
  /** A hold's drain: bars of ATB a second while it's held. */
  atbPerSecond?: number;
  use: ActionUse;
}

/** An action in the slot the player put it in. */
export interface PlacedAction extends ActionDef {
  stance: number;
  /** Its slot in the stance: 0 to `SLOT_COUNT` - 1. */
  slot: number;
}

/** The player's actions, by ID: `STANCE_COUNT` stances of `SLOT_COUNT` slots each, null for an empty slot. */
export interface Loadout {
  stances: (string | null)[][];
  /** The named stance (`STANCES`) each of the three is, by ID; null, or left out, for a plain one. */
  named?: (string | null)[];
  /** The injury (`INJURIES`) in each slot, by ID: the slot can't be used. None if left out. */
  injuries?: (string | null)[][];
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
  /** Hidden until this long before it lands (a pattern's later hit, after a long one). Shown with the rest if left out. */
  showsMs?: number;
  damage: number;
  /** Its crit zone's width, in degrees (at most the arc): the player's `attackCritWidth` if left out. */
  critWidth?: number;
  /** A cast, this hit alone (a pattern mixing cuts and casts): the attack's `cast` if left out. */
  cast?: boolean;
  /** Its shadow's (an echo, `effects/echo.ts`): drawn dark. Only a look. */
  shadow?: boolean;
  /** A cast's ward (`effects/ward.ts`): this share of its arc, the part the indicator gets to first, takes a blow to break before the cast can be interrupted there. */
  ward?: number;
  /** A cast's threshold: the damage on its arc that interrupts it (`PlayerTuning.castThreshold` if left out). */
  threshold?: number;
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
  /** A crit answer on it dazes the enemy: its next action comes this much later. */
  dazeMs?: number;
  /**
   * A turning cut: `afterMs` after its hits are on the ring they jump `by`
   * degrees round it. Until then they can't be answered; after, as usual.
   */
  turn?: { afterMs: number; by: number };
  /**
   * A cast (channelled): it can't be evaded, only blocked. The player's blows
   * that come down inside one of its arcs before it lands count toward its
   * threshold (`HitDef.threshold`) and go on to the zone under it; at the
   * threshold it's interrupted. One that does damage is the enemy's Magic:
   * landing, it disables the player's oldest Technique.
   */
  cast?: boolean;
  /**
   * Replating: its hits do no damage; each that lands without being
   * interrupted puts back one thing Magic broke: a zone's plate
   * (`effects/plate.ts`) or a stretch of thorns (`effects/thorns.ts`).
   */
  replate?: boolean;
}

/** What an enemy technique does: one of the effect modules' shapes (`model/battle/effects/`). */
export type { ActiveKind, EnemyEffect };

/**
 * An enemy technique: an active (its effect acts when the enemy takes it
 * in its strings: a signature attack, a stance, a rest) or a passive (always on).
 */
export interface EnemyTechniqueDef {
  name: string;
  /** What it does, for the player reading the enemy's techniques while preparing: a line, in plain words. */
  description: string;
  /** Shown while preparing, with its name. */
  icon: string;
  effect: EnemyEffect;
}

/** One move of a string: a plain attack, or one of the enemy's actives (by technique ID, or an active kind for the first of it). */
export type EnemyMove = EnemyAttackDef | { use: string };

/**
 * A string: moves an enemy does one after another, always in this order,
 * before it rests. A string is the only thing it picks, so everything
 * here is checked as it picks one, never partway through.
 */
export interface StringDef {
  /** What it does, in order. A string using an active it doesn't own (not added yet, or dropped) is left out. */
  moves: EnemyMove[];
  /** Allowed only while this holds; always if left out. */
  when?: MoveCondition;
  /** How many full strings it does, once `when` holds, before this one is allowed. None if left out. */
  waits?: number;
  /** How many other strings come between this one and its next. None if left out. */
  apart?: number;
  /** How likely it is to be picked, against the others allowed then: 2 is twice as likely as 1. 1 if left out. */
  weight?: number;
}

/** An enemy's cadence: the moves of a string `gapMs` apart, and a rest of `restMs` after each string. */
export interface PacingDef {
  gapMs: [number, number];
  restMs: [number, number];
}

/**
 * How an enemy fights, never shown to the player: its cadence, its
 * strings, where it aims, and what it picks between rounds.
 */
export interface EnemyBehavior {
  /** How long into a round before its first action. */
  openingMs: [number, number];
  /** Its gaps and rests. Haste shortens them. */
  pacing: PacingDef;
  /**
   * What it does: once rested, it picks a string at random by weight among
   * those allowed. An active it owns that no string uses is one of its own.
   */
  strings: StringDef[];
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
  /** Something it can put back is down: fewer zones plated than its plate covers, or fewer stretches of thorns than it lays. */
  plateOpen?: boolean;
  /** The player has (or hasn't) a Technique up: Magic is for a player with one. */
  playerTechniques?: boolean;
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
  /**
   * Set picks for some rounds, by the round they're for (`2`: before round
   * 2), in place of a random one: what it adds (shown), what it drops
   * (not shown: it just stops using it), and what else it adds without
   * showing it (`also`). Any of them.
   */
  rounds?: Record<number, { add?: string; drop?: string; also?: string[] }>;
}

/** An enemy: one file each in `data/enemies/`, its techniques referenced from `ENEMY_TECHNIQUES`. */
export interface EnemyDef {
  name: string;
  /** Character art key, as `#enter` takes it. */
  character: string;
  /** Background key, as `#bg` takes it. */
  background: string;
  /** HP in each HP bar: every bar starts it full. */
  health: number;
  /** HP bars to beat it in ("rounds" in code): the fight is won when the last is emptied. */
  rounds: number;
  /** How long a Stagger lasts (`STAGGER.ms` if left out). */
  staggerMs?: number;
  /** What it opens the fight with: IDs in `ENEMY_TECHNIQUES`. It fields everything it owns, every HP bar. */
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

/** Everything one HP bar's duel reads. */
export interface DuelRules {
  player: PlayerTuning;
  /** The enemy's hit zones (`ZONES`). */
  zones: ZoneDef[];
  /** The player's actions, each in its stance and slot; slots without one are empty. */
  actions: PlacedAction[];
  /** What each stance is, if it's a named one. */
  stances?: (StanceDef | null)[];
  /** Each stance's injuries. */
  injuries?: InjuryDef[][];
  enemy: EnemyDef;
  /** The enemy's techniques this HP bar. */
  enemyTechniques: EnemyTechniqueDef[];
  /** Their IDs, in order, for the enemy's strings (which match by kind alone without them). */
  enemyTechniqueIds?: string[];
}
