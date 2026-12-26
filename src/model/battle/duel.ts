/**
 * One HP bar's rules, without Phaser (`docs/living/battle.md`). The player
 * has three stances of four slots, each stance with its own ATB bar
 * (`atb.ts`); one is active, and its slots are what the player's hands touch.
 * A slot does its action when it's pressed: a tap goes off, a hold runs while
 * it's held, a Deathblow readies and then strikes, a cast channels in its
 * slot (the stance's other slots free) and then fires (Magic) or goes up (a Technique). Overspending a
 * stance's bar exhausts it until it refills, and blows that hurt do double
 * while any stance is exhausted.
 *
 * Casts on both sides break on damage: the player's on every hit that reaches
 * them (less what Block takes off), the enemy's on the player's blows on their arcs.
 * Magic breaks what the enemy built on the ring; breaking the last of it
 * staggers the enemy. The enemy's Magic disables the player's oldest
 * Technique. The enemy's side is `Enemy` (`enemy.ts`); the fight around the
 * HP bars is `Match` (`match.ts`). The scene feeds this input and time and
 * plays the events it returns.
 */
import { Atb } from './atb';
import { Enemy, type EnemyEvent, type EnemySees, type IncomingHit } from './enemy';
import { angleFrom, critArc, exponential, grownWidth, inArc, strikeAt, wardArc, wrapAngle, type Arc, type Zone } from './ring';
import { nearestZone } from './zones';
import { STAGGER } from '../../data/battle';
import type { CurseKind } from './effects';
import { STANCE_COUNT, type ActionDef, type ActionUse, type BlowDef, type DuelRules, type HoldDef, type InjuryDef, type PlacedAction, type PlayerTechniqueEffect, type StanceDef, type TapDef } from './types';

/** How wide Magic's mark is where it lands off every zone and every cast, in degrees: only a look. */
const MAGIC_MARK = 16;
/** Longest a blow waits on a press that's still being told from a swipe (`Duel.awaitingPress`), in ms. */
const PRESS_GRACE_MS = 100;

export type { IncomingHit } from './enemy';

/** A cast channelling in its slot, or cast and waiting to be fired (Magic). Its stance stays free to use. */
export interface Cast {
  stance: number;
  slot: number;
  def: PlacedAction;
  startedAt: number;
  readyAt: number;
  /** Cast: Magic waits to be fired. */
  ready: boolean;
  /** How many times it can still be fired. */
  shots: number;
  /** Damage that has reached the player while it's been up. At its threshold it breaks. */
  taken: number;
  threshold: number;
}

/** A stance: its bar. */
export interface Stance {
  atb: Atb;
  /** Attacks from it landed since the last miss or hurt (`StanceDef.streak`). */
  streak: number;
  /** It blocked a hit, and its next attack to land does more (`StanceDef.counter`). */
  primed: boolean;
}

/** A Technique of the player's, up until enemy Magic disables it. Oldest first. */
export interface PlayerTechnique {
  name: string;
  stance: number;
  slot: number;
  effect: PlayerTechniqueEffect;
}

/** How far past where a cut should have been let go it's over by itself, in degrees: a finger lifting late in a frame still counts. */
const LATE_RELEASE = 5;

/** A slot held down as a hold (Block, Grit, a charge, a sprint, a timed stroke). */
export interface Hold {
  stance: number;
  slot: number;
  /** What it does; `sever`: Magic cast and waiting, held from the first thing it breaks to the second. */
  def: HoldDef | { kind: 'sever' };
  /** When it began. */
  at: number;
  /** Where the indicator was as it went down. */
  from: number;
  /** A block: how many blows it has met. */
  blocked: number;
  /** Cut Through: the hit it's cutting. */
  target?: IncomingHit;
}

/** What an action is for, which colors its slot: hurting, defending, Magic, or a Technique. */
export type ActionKind = 'attack' | 'defense' | 'magic' | 'technique';

export function kindOf({ use }: ActionDef): ActionKind {
  if (use.kind === 'magic' || use.kind === 'technique') return use.kind;
  if (use.kind === 'tap' && use.tap.kind === 'evade') return 'defense';
  if (use.kind === 'hold' && (use.hold.kind === 'block' || use.hold.kind === 'grit' || use.hold.kind === 'cut' || use.hold.kind === 'sprint')) return 'defense';
  return 'attack';
}

/** How a slot looks. */
export interface SlotView {
  /** Its action's kind, or null with nothing in it. */
  kind: ActionKind | null;
  /** It can be used now. */
  ready: boolean;
  /** A cast channelling in it: how far, 0 to 1 (0 when none is). */
  channelling: number;
  /** Magic cast in it, waiting to be fired. */
  cast: boolean;
  /** A Deathblow readied in it. */
  readied: boolean;
  /** Held down now. */
  holding: boolean;
  /** Its Technique is up (cast from this slot or another holding it): nothing to press until enemy Magic takes it. */
  up: boolean;
  /** What it costs, in bars. */
  cost: number;
  /** Its stance's bar doesn't cover it: using it now would overspend. */
  short: boolean;
  /** A curse on what it does: Jinx on Block, Muddle on a cast. */
  curse: CurseKind | null;
  /** An attack that does more: its stance blocked a hit (`StanceDef.counter`), Shatter broke something, Overload is up, Punish is while the enemy attacks, Kindle is channelling, Foresight opened a zone, or (Retort) a blow was blocked. */
  primed: boolean;
  /** Marks on it, and how many are lit: Cadence's blows to go all the way, and landed in a row; Twin Fangs' shots, and those left; Soft Spot's times round to its most, and so far. 0 for any other. */
  chainOf: number;
  chain: number;
}

/** How a stance looks. */
export interface StanceView {
  /** Bars in it (below 0 while exhausted). */
  value: number;
  bars: number;
  exhausted: boolean;
  /** Attacks landed in a row, in a stance that counts them (`StanceDef.streak`): 0 in any other. */
  streak: number;
  /** Channelling a cast in one of its slots. */
  channelling: boolean;
  /** Cursed with Leaden: it refills slower. */
  leaden: boolean;
}

export type DuelResult = 'won' | 'lost' | 'fled';

export type DuelEvent =
  | EnemyEvent
  /**
   * A blow landed on a zone (`charged`: a charge's), at `arc` (the zone, or
   * its crit band). `halved`: it went through a super-armored hit's arc;
   * `armored`: what armor took off. `staggered`: the enemy staggered, it took more.
   */
  | { kind: 'strike'; crit: boolean; damage: number; arc: Arc; charged: boolean; halved: boolean; armored: number; staggered: boolean }
  /** The enemy's next action comes `ms` later: a crit evade on a hit that dazes, or a big attack (`StanceDef.offBalance`). `at`: where. */
  | { kind: 'daze'; at: Arc; ms: number }
  /** A turning cut jumped round the ring, from `from` to where it is now. */
  | { kind: 'turn'; hit: IncomingHit; from: number }
  | { kind: 'miss' }
  /** An evade inside a hit's arc: it won't land. `crit`: in its crit zone. */
  | { kind: 'evade'; hit: IncomingHit; crit: boolean }
  /** Blows on a cast's arc came to its threshold: it's interrupted (it won't land). */
  | { kind: 'interrupt'; hit: IncomingHit }
  /** A blow on a cast's arc, short of its threshold: `taken` of `threshold` so far. */
  | { kind: 'cast-hit'; hit: IncomingHit; taken: number; threshold: number }
  /** A blow came down on a warded cast's ward: the ward breaks (`at`: the ward's arc), the cast goes on. */
  | { kind: 'ward-break'; hit: IncomingHit; at: Arc }
  /** The player started channelling the cast in a slot. */
  | { kind: 'cast'; stance: number; slot: number }
  /** Magic is cast in a slot: it waits to be fired. */
  | { kind: 'cast-ready'; stance: number; slot: number }
  /** A Technique is up. */
  | { kind: 'technique'; stance: number; slot: number; name: string }
  /** Damage came to a cast's threshold: it's broken, its bars gone. */
  | { kind: 'fizzle'; stance: number; slot: number }
  /** Enemy Magic disabled one of the player's Techniques: their Decoy, else the oldest. */
  | { kind: 'disable'; name: string; stance: number; slot: number }
  /**
   * Magic landed (`at`: the zone it hit, the cast it struck, or where it
   * came down): what the enemy had built there came down, these arcs off the
   * ring (none: nothing was there), and `damage` to its HP.
   */
  | { kind: 'magic'; arcs: Arc[]; damage: number; at: Arc }
  /** The enemy has nothing built left: it's staggered for `ms`, and takes more. */
  | { kind: 'stagger'; ms: number }
  /** A replating hit landed: plate on the zone at `arc` (null: every zone was plated). */
  | { kind: 'replate'; hit: IncomingHit; arc: Arc | null; curse: CurseKind | null }
  /** An enemy heal landed unevaded: it got `heal` HP back. */
  | { kind: 'enemy-heal'; hit: IncomingHit; heal: number }
  /** A blow landed on the player: `damage` taken, after a block (`blocked`), and doubled while exhausted. */
  | { kind: 'hurt'; hit: IncomingHit; damage: number; blocked: boolean }
  /** A blow landed on the player holding Grit: `damage` is held back. */
  | { kind: 'held'; hit: IncomingHit; damage: number }
  /** What Grit held back is settled: the player took `damage` of it (0: their attack cancelled it all). */
  | { kind: 'settled'; damage: number }
  /** The player's Ward went up: the next hit to get through does nothing. */
  | { kind: 'ward' }
  /** Casts channelling are `ms` further along: all of them (Conduit landed), or Stonework (a blow was blocked). */
  | { kind: 'quicken'; ms: number }
  /** Crack landed on a crit: these arcs of what the enemy built off the ring. */
  | { kind: 'crack'; arcs: Arc[] }
  /** Burnout used up the player's Techniques, `count` of them. */
  | { kind: 'burnout'; count: number }
  /** The player's Bleed did `damage` more for an attack that landed. */
  | { kind: 'bleed'; damage: number }
  /** The player's Poison took `damage` off the enemy. */
  | { kind: 'poison'; damage: number }
  /** The player's Thorns did `damage` back for a hit that landed, Untouchable for one they dodged, or Weave with each cut. */
  | { kind: 'thorns-back'; hit: IncomingHit; damage: number }
  /** A hit met the player's Ward: it did nothing, and the Ward is gone. */
  | { kind: 'warded'; hit: IncomingHit }
  /** A hold began: Block, Grit, a charge, a sprint. */
  | { kind: 'block' }
  | { kind: 'grit' }
  /** A timed stroke began: Cleave, Cut Through, Sever. */
  | { kind: 'swing' }
  /** Cut Through, timed at both ends: the hit won't land, and `damage` was done back. */
  | { kind: 'cut'; hit: IncomingHit; damage: number }
  | { kind: 'charge' }
  | { kind: 'sprint' }
  /** A hold ended (let go, its stance exhausted, or switched away from). */
  | { kind: 'hold-end' }
  /** A Deathblow readied: the indicator slows until it strikes. */
  | { kind: 'ready'; stance: number; slot: number }
  /** A slot pressed in an exhausted stance. */
  | { kind: 'locked'; stance: number }
  /** A stance's bar went below empty: exhausted until it refills to empty. */
  | { kind: 'exhausted'; stance: number }
  /** Holding over thorns, the indicator came over them. */
  | { kind: 'thorns' }
  /** The active stance changed. */
  | { kind: 'switch'; stance: number }
  /** The HP bar is over: `won` (the enemy's emptied), `lost` (the player down) or `fled`. */
  | { kind: 'end'; result: DuelResult };

export interface DuelSetup {
  /** The player's HP going in; full if left out. */
  health?: number;
  /** `them`: they attack at once. (`you` does nothing for now.) */
  ambush?: 'you' | 'them';
  /** The player's Techniques still up from the HP bar before. */
  techniques?: PlayerTechnique[];
}

/** The player's HP going into an HP bar or a fight: what they came in with, at most their full HP; full if none was given. */
export const startingHealth = (health: number | undefined, full: number): number =>
  health !== undefined && health > 0 ? Math.min(health, full) : full;


export class Duel {
  clock = 0;
  /** The indicator's angle on the ring. */
  indicator = 0;
  /** The player's HP. Down at 0. */
  health: number;
  readonly stances: Stance[];
  /** The stance whose slots are in the player's hands. */
  active = 0;
  /** The hold under way, if any: one at a time. */
  hold: Hold | null = null;
  /** A Deathblow readied, if any. */
  readied: { stance: number; slot: number } | null = null;
  /** Casts under way (channelling, or Magic waiting to be fired), one a slot at most. */
  casts: Cast[] = [];
  /** The player's Techniques up, oldest first. */
  techniques: PlayerTechnique[];
  /** The player's Ward up, and the slot it was cast from: the next hit to get through does nothing. Lost on a switch of stance. */
  ward: { stance: number; slot: number } | null = null;
  /** Damage Grit holds back, not yet taken off the player's HP: their next attack, or the next hit to hurt them, settles it. */
  held = 0;
  /** How many times its damage the player's next attack does, since Shatter broke something: 1 for no more. */
  private nextAttack = 1;
  /** The damage of the last blow the player blocked, for Retort: 0 once it's used. */
  private lastBlocked = 0;
  /** Soft Spot: the zone last struck, by its angle, and the times round it's been struck; `left`: the indicator has been out of it since. */
  private spot: { angle: number; times: number; left: boolean } | null = null;
  /** Cutting fast: the zone Flicker struck, or the arc Weave dodged in. The indicator is slowed until it's out, and more taps in it are free. */
  private flurry: { by: 'flicker' | 'weave'; arc: Arc; indicatorSpeed: number; hit?: IncomingHit } | null = null;
  /** The zone Foresight opened, by its angle, until the indicator is past it: an attack there does `times` its damage. */
  private opened: { angle: number; times: number } | null = null;
  /** The hit a mistimed Cut Through was for: Poise still softens it. */
  private fumbled: IncomingHit | null = null;
  /** How long the player's Poison has run since it last hurt, in ms. */
  private poisoned = 0;
  /** Cadence under way: how many zones in a row it has struck, and the zone (by index) that comes next. */
  chain: { landed: number; next: number } | null = null;
  /** A finger is down, and not yet known to be a press or a swipe: blows due now wait a moment, so an evade in time still counts. */
  awaitingPress = false;
  /** Holding over thorns, last frame: the event is sent as it comes over them. */
  private inThorns = false;
  /** What the enemy sees of the player, brought up to date each frame. */
  private readonly sees: EnemySees = { indicator: 0, holding: false, health: 1, techniques: false };

  readonly enemy: Enemy;
  /** Enemy hits on the ring. */
  hits: IncomingHit[] = [];

  result: DuelResult | null = null;
  /** The last blow that hurt the player. */
  lastBlow = 0;

  constructor(
    readonly rules: DuelRules,
    setup: DuelSetup = {},
    random: () => number = Math.random,
  ) {
    const { player } = rules;
    this.health = startingHealth(setup.health, player.health);
    // at the start of every HP bar: every stance with its opening bars
    this.stances = Array.from({ length: STANCE_COUNT }, () => {
      const atb = new Atb(player.atb.bars, player.atb.refillMs);
      atb.value = Math.min(player.atb.opening, player.atb.bars);
      return { atb, primed: false, streak: 0 };
    });
    this.techniques = [...(setup.techniques ?? [])];
    this.enemy = new Enemy(rules.enemy, rules.zones, rules.enemyTechniques, player.attackCritWidth, random, {
      attacksAtOnce: setup.ambush === 'them',
      castThreshold: player.castThreshold,
      critScale: this.crits,
    }, rules.enemyTechniqueIds);
  }

  // ---- what the view asks

  /** The action in a slot, if any. */
  action(stance: number, slot: number): PlacedAction | undefined {
    return this.rules.actions.find((a) => a.stance === stance && a.slot === slot);
  }

  /** Any stance exhausted (overspent): blows that hurt do more. */
  get exhausted(): boolean {
    return this.stances.some((s) => s.atb.locked);
  }

  /** Guarding: Block or Grit held. */
  get blocking(): boolean {
    return this.hold?.def.kind === 'block' || this.gritting;
  }

  /** Grit held: damage is held back. */
  private get gritting(): boolean {
    return this.hold?.def.kind === 'grit';
  }

  /** How many times its damage an attack does now, whatever its stance: Shatter's, Overload's, Punish's, Kindle's, and Blood Debt's for each other stance exhausted, multiplied together. */
  private get boost(): number {
    const kindled = this.casts.reduce((m, { ready, def: { use } }) => (!ready && use.kind === 'magic' ? m * (use.kindles ?? 1) : m), 1);
    const debt = this.stances.reduce((m, { atb }, i) => (i !== this.active && atb.locked ? m * (this.named(i)?.debt ?? 1) : m), 1);
    return kindled * debt * this.techniques.reduce(
      (m, { effect }) => (effect.kind === 'overload' || (effect.kind === 'punish' && this.enemyAttacking) ? m * effect.multiplier : m),
      this.nextAttack,
    );
  }

  /** The enemy has an attack announced, or a hit on the ring still to land. */
  private get enemyAttacking(): boolean {
    return this.enemy.announced !== null || this.hits.some((hit) => !hit.answered && !hit.landed);
  }

  /** How far a charge has built, 0 to 1, or null when not charging. */
  get charge(): number | null {
    const hold = this.hold;
    if (hold?.def.kind !== 'charge') return null;
    return Math.min(1, (this.clock - hold.at) / hold.def.chargeMs);
  }

  /** How much more the player's damage is: every Technique up and the active stance, multiplied together. */
  get power(): number {
    return this.techniques.reduce((m, t) => (t.effect.kind === 'damage' ? m * t.effect.multiplier : m), (this.named(this.active)?.deals ?? 1) * this.injured(this.active, 'deals'));
  }

  /** How much faster every stance's bar refills: every Haste up, multiplied together. */
  get haste(): number {
    return this.techniques.reduce((m, t) => (t.effect.kind === 'haste' ? m * t.effect.multiplier : m), 1);
  }

  /** How many times as wide every crit band is: every Keen Edge up, multiplied together. */
  private get crits(): number {
    return this.techniques.reduce((m, t) => (t.effect.kind === 'crits' ? m * t.effect.multiplier : m), 1);
  }

  /** How fast the indicator goes: its own speed (`ownSpeed`), slowed while it's in one of the enemy's wells. */
  get indicatorSpeed(): number {
    return this.ownSpeed * this.injured(this.active, 'indicator') * this.enemy.slowAt(this.indicator);
  }

  /** The indicator's own speed: a sprint speeds it up; a charge as it builds; Anchor stops it; a readied Deathblow slows it, and so does cutting fast (Flicker, Weave). */
  private get ownSpeed(): number {
    const base = this.rules.player.indicatorSpeed;
    const hold = this.hold?.def;
    if (hold?.kind === 'sprint') return hold.indicatorSpeed;
    if (hold?.kind === 'block' && hold.anchors) return 0;
    const charge = this.charge;
    if (hold?.kind === 'charge' && charge !== null) return base + (hold.maxIndicatorSpeed - base) * exponential(charge);
    if (!hold && this.flurry) return this.flurry.indicatorSpeed;
    const readied = this.readied ? this.action(this.readied.stance, this.readied.slot)?.use : undefined;
    if (readied?.kind === 'ready') return readied.indicatorSpeed;
    return base;
  }

  /** Cursed with Leaden: the bars refill slower. */
  get leaden(): boolean {
    return this.enemy.refillRate < 1;
  }

  /** The curse on an action, if one is: Jinx weakens Block, Muddle slows a cast. */
  private curseOn(def: PlacedAction): CurseKind | null {
    const { use } = def;
    if (use.kind === 'hold' && use.hold.kind === 'block' && this.enemy.blockTakes < 1) return 'jinx';
    if ((use.kind === 'magic' || use.kind === 'technique') && this.enemy.channel > 1) return 'muddle';
    return null;
  }

  /** How a slot looks now. */
  slotView(stance: number, slot: number): SlotView {
    const def = this.action(stance, slot);
    const { atb } = this.stances[stance];
    const mine = this.castIn(stance, slot);
    const cost = def ? this.costOf(def) : 0;
    const readied = this.readied?.stance === stance && this.readied.slot === slot;
    return {
      kind: def ? kindOf(def) : null,
      ready: !!def && !this.result && (mine ? mine.ready : !this.taken(def) && !this.unfuelled(def) && !atb.locked),
      channelling: mine && !mine.ready ? Math.min(1, (this.clock - mine.startedAt) / (mine.readyAt - mine.startedAt)) : 0,
      cast: !!mine?.ready,
      readied,
      holding: this.hold?.stance === stance && this.hold.slot === slot,
      up: !!def && this.isUp(def),
      cost,
      // a cast under way is paid for; anything else, including a readied blow, pays when it's used
      short: !mine && !atb.covers(cost),
      curse: def ? this.curseOn(def) : null,
      primed: !!def && kindOf(def) === 'attack' && (this.stances[stance].primed || this.boost > 1 || this.opened !== null || (def.use.kind === 'tap' && def.use.tap.kind === 'retort' && this.lastBlocked > 0)),
      ...this.marks(def, mine),
    };
  }

  /** The marks on a slot, and how many are lit. */
  private marks(def: PlacedAction | undefined, cast: Cast | undefined): Pick<SlotView, 'chainOf' | 'chain'> {
    const use = def?.use;
    if (use?.kind === 'tap' && use.tap.kind === 'cadence') return { chainOf: use.tap.damage.length, chain: this.chain?.landed ?? 0 };
    if (use?.kind === 'magic' && use.shots) return { chainOf: use.shots, chain: cast?.ready ? cast.shots : 0 };
    if (use?.kind === 'technique' && use.effect.kind === 'soft-spot') {
      const chainOf = Math.ceil(use.effect.most / use.effect.each);
      return { chainOf, chain: this.softSpot ? Math.min(chainOf, this.spot?.times ?? 0) : 0 };
    }
    return { chainOf: 0, chain: 0 };
  }

  /** Soft Spot, if it's up. */
  private get softSpot(): Extract<PlayerTechniqueEffect, { kind: 'soft-spot' }> | null {
    for (const { effect } of this.techniques) if (effect.kind === 'soft-spot') return effect;
    return null;
  }

  /** How a stance looks now. */
  stanceView(stance: number): StanceView {
    const { atb } = this.stances[stance];
    return { value: atb.value, bars: atb.bars, exhausted: atb.locked, streak: this.named(stance)?.streak ? this.stances[stance].streak : 0, channelling: this.casts.some((c) => c.stance === stance), leaden: this.leaden };
  }

  /** An action's Technique is up (upgraded or not: Buff and Buff+ don't stack), or its Ward. */
  private isUp({ use }: PlacedAction): boolean {
    if (use.kind === 'magic') return !!use.wards && this.ward !== null;
    return use.kind === 'technique' && this.techniques.some((t) => t.effect.kind === use.effect.kind);
  }

  /** The named stance a stance is, if it's one. */
  private named(stance: number): StanceDef | null {
    return this.rules.stances?.[stance] ?? null;
  }

  /** How much a stance's injuries change one thing about it: a multiple, 1 with none. */
  private injured(stance: number, what: Exclude<keyof InjuryDef, 'name' | 'description'>): number {
    return (this.rules.injuries?.[stance] ?? []).reduce((m, injury) => m * (injury[what] ?? 1), 1);
  }

  /** What an action costs in its stance, in bars: an evade less where the stance says so. */
  private costOf({ stance, atb, use }: PlacedAction): number {
    return use.kind === 'tap' && use.tap.kind === 'evade' ? atb * (this.named(stance)?.evadeCost ?? 1) : atb;
  }

  /** A Technique (or Ward) that's up, or on its way from another slot: each goes up once, so there's nothing to cast. */
  private taken(def: PlacedAction): boolean {
    const { use } = def;
    if (use.kind === 'magic' && use.wards && this.casts.some((c) => c.def.use.kind === 'magic' && c.def.use.wards)) return true;
    return this.isUp(def) || (use.kind === 'technique' && this.casts.some((c) => c.def.use.kind === 'technique' && c.def.use.effect.kind === use.effect.kind));
  }

  /** Burnout with no Technique up to use: there's nothing to press. */
  private unfuelled({ use }: PlacedAction): boolean {
    return use.kind === 'tap' && use.tap.kind === 'burnout' && this.techniques.length === 0;
  }

  /** The cast under way in a slot, if any. */
  castIn(stance: number, slot: number): Cast | undefined {
    return this.casts.find((c) => c.stance === stance && c.slot === slot);
  }

  // ---- input

  /**
   * A slot of the active stance went down, with the indicator at `angle`. A
   * slot with a cast under way only fires it, once it's Magic and ready; the
   * stance's other slots work as ever. An exhausted stance does nothing.
   */
  pressSlot(slot: number, angle: number): DuelEvent[] {
    if (this.result) return [];
    const stance = this.active;
    const def = this.action(stance, slot);
    if (!def) return [];
    const { atb } = this.stances[stance];
    const cast = this.castIn(stance, slot);
    if (cast) {
      if (!cast.ready || def.use.kind !== 'magic') return [];
      if (def.use.breaks !== 'pair') return this.fire(cast, angle);
      // Sever: it fires as it's let go
      if (this.hold) return [];
      this.hold = { stance, slot, def: { kind: 'sever' }, at: this.clock, from: angle, blocked: 0 };
      this.inThorns = false;
      return [{ kind: 'swing' }];
    }
    if (this.taken(def) || this.unfuelled(def)) return [];
    if (atb.locked) return [{ kind: 'locked', stance }];
    const events: DuelEvent[] = [];
    const { use } = def;
    switch (use.kind) {
      case 'tap':
        if (this.flurried(use.tap, angle, events)) return events;
        this.pay(stance, this.costOf(def), events);
        if (use.tap.kind === 'evade') this.evade(angle, use.tap, events);
        else if (use.tap.kind === 'cadence') this.cadence(angle, use.tap, events);
        else if (use.tap.kind === 'burnout') this.burnout(angle, use.tap, events);
        else if (use.tap.kind === 'retort') this.retort(angle, use.tap, events);
        else if (use.tap.kind === 'flicker') this.flicker(angle, use.tap, events);
        else this.blow(angle, use.tap.blow, false, events);
        return events;
      case 'hold':
        if (this.hold) return [];
        return use.hold.kind === 'cut' ? this.startCut(stance, slot, def, use.hold, angle) : this.startHold(stance, slot, def, use.hold, angle);
      case 'ready':
        if (this.readied?.stance === stance && this.readied.slot === slot) {
          this.readied = null;
          this.pay(stance, def.atb, events);
          this.blow(angle, use.blow, false, events);
          return events;
        }
        this.readied = { stance, slot };
        return [{ kind: 'ready', stance, slot }];
      case 'magic':
      case 'technique':
        return this.startCast(stance, slot, def, (use.channelMs * this.injured(stance, 'channel')) / (use.kind === 'magic' ? this.named(stance)?.magicSpeed ?? 1 : 1), use.threshold);
    }
  }

  /** A slot was let go, with the indicator at `angle`: a hold under way on it ends (a charge goes off, a sprint dodges what it's in). */
  releaseSlot(slot: number, angle: number): DuelEvent[] {
    const hold = this.hold;
    if (!hold || hold.slot !== slot || hold.stance !== this.active || this.result) return [];
    const events = this.endHold(angle);
    // only a sprint that dodges something pays: let go anywhere else, it just stops
    if (hold.def.kind === 'sprint' && hold.def.evadeAtb !== undefined && this.hitAt(angle)) {
      this.pay(hold.stance, hold.def.evadeAtb * (this.named(hold.stance)?.evadeCost ?? 1), events);
      this.evade(angle, {}, events);
    }
    return events;
  }

  /**
   * Switched to another stance: every cast under way is lost, its bars gone
   * (Magic waiting to be fired too, and a Ward that's up); a hold under way ends (a charge goes off
   * where the indicator is), a readied blow is let go.
   */
  switchStance(stance: number): DuelEvent[] {
    if (this.result || stance === this.active || stance < 0 || stance >= STANCE_COUNT) return [];
    const events = this.hold ? this.endHold(this.indicator) : [];
    // a charge going off may have ended the HP bar
    if (this.result) return events;
    for (const cast of this.casts) events.push({ kind: 'fizzle', stance: cast.stance, slot: cast.slot });
    if (this.ward) events.push({ kind: 'fizzle', ...this.ward });
    this.casts = [];
    this.ward = null;
    this.chain = null;
    this.flurry = null;
    this.readied = null;
    this.active = stance;
    events.push({ kind: 'switch', stance });
    return events;
  }

  flee(): DuelEvent[] {
    if (this.result) return [];
    // what Grit holds back isn't run from, but it doesn't take them down
    if (this.held > 0) this.health = Math.max(Math.min(1, this.health), this.health - this.held);
    return this.end('fled');
  }

  // ---- time

  /** Advances the HP bar by `ms` of battle time. */
  tick(ms: number): DuelEvent[] {
    if (this.result) return [];
    const events: DuelEvent[] = [];
    const seconds = ms / 1000;
    this.clock += ms;
    this.indicator = wrapAngle(this.indicator + this.indicatorSpeed * seconds);

    this.refill(ms);
    this.updateChain();
    this.updateOpened();
    this.updateFlurry();
    this.updateSpot();
    this.updateCasts(ms, events);
    this.updatePoison(ms, events);
    if (this.result) return events;
    this.updateTurns(events);
    this.updateHold(seconds, events);
    this.sees.indicator = this.indicator;
    this.sees.holding = this.hold !== null;
    this.sees.health = this.health / this.rules.player.health;
    this.sees.techniques = this.techniques.length > 0;
    const enemyEvents = this.enemy.update(this.clock, ms, this.hits.length === 0, this.sees);
    for (const event of enemyEvents) if (event.kind === 'hits') this.hits.push(...event.hits);
    events.push(...enemyEvents);
    this.landHits(events);
    if (this.result) return events;

    if (this.health <= 0) events.push(...this.end('lost'));
    return events;
  }

  /** The bars refill: the active stance's at its rate, the others faster (all faster under Haste, slower under Leaden). */
  private refill(ms: number): void {
    const { atb } = this.rules.player;
    this.stances.forEach((stance, i) => {
      stance.atb.refill(ms * (i === this.active ? 1 : atb.inactiveRate) * this.haste * this.injured(i, 'refill') * this.enemy.refillRate);
    });
  }

  /** Cadence starts over once the zone it was to strike next has gone by (unless a press there is still being told from a swipe). */
  private updateChain(): void {
    if (!this.chain || this.awaitingPress) return;
    const next = this.enemy.zones[this.chain.next];
    if (angleFrom(this.indicator, next.angle) > next.width / 2) this.chain = null;
  }

  /** Cutting fast is over once the indicator is out of the zone or arc (unless a press there is still being told from a swipe). */
  private updateFlurry(): void {
    if (!this.flurry || this.awaitingPress) return;
    const { arc } = this.flurry;
    if (angleFrom(this.indicator, arc.angle) > arc.width / 2) this.flurry = null;
  }

  /** Soft Spot: the indicator is out of the zone last struck, so the next attack there is another time round. Forgotten with the Technique. */
  private updateSpot(): void {
    if (!this.spot) return;
    if (!this.softSpot) {
      this.spot = null;
      return;
    }
    const { angle } = this.spot;
    const zone = this.enemy.zones.find((z) => z.angle === angle);
    if (!zone || !inArc(this.indicator, zone)) this.spot.left = true;
  }

  /** An attack landed on a zone: Soft Spot's from now on, or struck there again (once a time round, however many land). */
  private strikeSpot(angle: number): void {
    if (!this.softSpot) return;
    if (this.spot?.angle !== angle) this.spot = { angle, times: 1, left: false };
    else if (this.spot.left) this.spot = { angle, times: this.spot.times + 1, left: false };
  }

  /** What Foresight opened closes once the indicator is past it (unless a press there is still being told from a swipe). */
  private updateOpened(): void {
    if (!this.opened || this.awaitingPress) return;
    const { angle } = this.opened;
    const zone = this.enemy.zones.find((z) => z.angle === angle);
    if (!zone || angleFrom(this.indicator, angle) > zone.width / 2) this.opened = null;
  }

  /** Casts channel (slower under Muddle). Those done: Magic waits to be fired; a Technique, or a Ward, goes up. */
  private updateCasts(ms: number, events: DuelEvent[]): void {
    // slowed, a cast only gets a share of the time that passes: the rest puts it back
    const lost = ms * (1 - 1 / this.enemy.channel);
    for (const cast of [...this.casts]) {
      if (lost > 0 && !cast.ready) {
        cast.startedAt += lost;
        cast.readyAt += lost;
      }
      if (cast.ready || this.clock < cast.readyAt) continue;
      const { use } = cast.def;
      if (use.kind === 'magic' && use.wards) {
        this.casts = this.casts.filter((c) => c !== cast);
        this.ward = { stance: cast.stance, slot: cast.slot };
        events.push({ kind: 'ward' });
        continue;
      }
      if (use.kind === 'technique') {
        this.casts = this.casts.filter((c) => c !== cast);
        this.techniques.push({ name: cast.def.name, stance: cast.stance, slot: cast.slot, effect: use.effect });
        this.enemy.widenCrits(this.crits, this.hits);
        events.push({ kind: 'technique', stance: cast.stance, slot: cast.slot, name: cast.def.name });
        continue;
      }
      cast.ready = true;
      events.push({ kind: 'cast-ready', stance: cast.stance, slot: cast.slot });
    }
  }

  /** The player's Poison: a little off the enemy, over and over, for as long as it's up. */
  private updatePoison(ms: number, events: DuelEvent[]): void {
    const effect = this.techniques.find((t) => t.effect.kind === 'poison')?.effect;
    if (effect?.kind !== 'poison') {
      this.poisoned = 0;
      return;
    }
    this.poisoned += ms;
    if (this.poisoned < effect.everyMs) return;
    this.poisoned -= effect.everyMs;
    events.push({ kind: 'poison', damage: effect.damage });
    this.damageEnemy(effect.damage, events);
  }

  /** Turning cuts jump round the ring when their time comes. */
  private updateTurns(events: DuelEvent[]): void {
    for (const hit of this.hits) {
      if (hit.turned || hit.answered || hit.landed || this.clock < hit.turnAt) continue;
      const from = hit.angle;
      hit.angle = wrapAngle(hit.angle + hit.turnBy);
      hit.turned = true;
      events.push({ kind: 'turn', hit, from });
    }
  }

  /** A hold drains its stance's bar while it's held; overspent, it ends. Thorns hurt while it's held over them. */
  private updateHold(seconds: number, events: DuelEvent[]): void {
    const hold = this.hold;
    if (!hold) return;
    const def = this.action(hold.stance, hold.slot);
    const drain = (def?.atbPerSecond ?? 0) * (hold.def.kind === 'block' ? this.named(hold.stance)?.blockDrain ?? 1 : 1);
    if (drain > 0 && this.pay(hold.stance, drain * seconds, events)) {
      events.push(...this.endHold(this.indicator));
      return;
    }
    const thorns = this.enemy.thornsAt(this.indicator);
    if (thorns > 0) {
      if (this.gritting) this.held += this.scaled(thorns * seconds);
      else {
        this.hurt(thorns * seconds);
        this.chipCasts(thorns * seconds, events);
        this.settle(0, events);
      }
      if (!this.inThorns) events.push({ kind: 'thorns' });
    }
    this.inThorns = thorns > 0;
    if (!this.result && this.cutOver(hold)) events.push(...this.endHold(this.indicator));
  }

  /** A cut the indicator has gone past the end of, or whose hit is gone. */
  private cutOver({ def, target }: Hold): boolean {
    if (def.kind !== 'cut' || !target) return false;
    return !this.hits.includes(target) || angleFrom(this.indicator, target.angle) > target.width / 2 + def.slack + LATE_RELEASE;
  }

  /** The next zone round the ring from `angle`, not one it's in. */
  private zoneAfter(angle: number): Zone | null {
    const ahead = this.enemy.zones.filter((zone) => !inArc(angle, zone));
    return ahead.reduce<Zone | null>((next, zone) => (!next || wrapAngle(zone.angle - angle) < wrapAngle(next.angle - angle) ? zone : next), null);
  }

  // ---- paying

  /** Takes `cost` off a stance's bar; returns whether that exhausted it (and reports it). */
  private pay(stance: number, cost: number, events: DuelEvent[]): boolean {
    if (!this.stances[stance].atb.spend(cost)) return false;
    events.push({ kind: 'exhausted', stance });
    return true;
  }

  // ---- the player's actions

  private startHold(stance: number, slot: number, def: PlacedAction, hold: HoldDef, from: number): DuelEvent[] {
    const events: DuelEvent[] = [];
    // an attack pays when it's let go; the rest as they begin
    if (hold.kind !== 'charge' && hold.kind !== 'cleave' && this.pay(stance, def.atb, events)) return events;
    this.hold = { stance, slot, def: hold, at: this.clock, from, blocked: 0 };
    // where the finger went down, not where it was told from a swipe
    if (hold.kind === 'block' && hold.anchors) this.indicator = wrapAngle(from);
    this.inThorns = false;
    events.push({ kind: hold.kind === 'cleave' || hold.kind === 'cut' ? 'swing' : hold.kind });
    return events;
  }

  /** Cut Through begins at `angle`: coming into a hit's arc, it's cutting that hit; anywhere else, a miss. */
  private startCut(stance: number, slot: number, def: PlacedAction, cut: Extract<HoldDef, { kind: 'cut' }>, angle: number): DuelEvent[] {
    const near = this.hits
      .filter((hit) => !hit.cast && !hit.answered && !hit.landed && this.clock >= hit.revealAt && (hit.turned || hit.turnAt === Infinity))
      .filter((hit) => inArc(angle, { angle: hit.angle, width: hit.width + cut.slack * 2 }))
      .sort((a, b) => a.landsAt - b.landsAt);
    const target = near.find((hit) => angleFrom(angle, hit.angle) <= Math.min(0, cut.slack - hit.width / 2));
    if (target) {
      const events = this.startHold(stance, slot, def, cut, angle);
      if (this.hold) this.hold.target = target;
      return events;
    }
    this.fumbled = near[0] ?? null;
    const events: DuelEvent[] = [{ kind: 'miss' }];
    this.pay(stance, def.atb, events);
    return events;
  }

  /** The hold under way ends: an attack goes off at `angle`, a cut or Sever is done there, the rest just stop. */
  private endHold(angle: number): DuelEvent[] {
    const hold = this.hold;
    if (!hold) return [];
    if (hold.def.kind === 'charge') return this.releaseCharge(hold, hold.def, angle);
    this.hold = null;
    if (hold.def.kind === 'cleave') return this.cleave(hold, hold.def, angle);
    if (hold.def.kind === 'cut') return this.cut(hold, hold.def, angle);
    if (hold.def.kind === 'sever') {
      // broken while it was held, there's nothing to fire
      const cast = this.castIn(hold.stance, hold.slot);
      if (cast) return this.fire(cast, angle, hold.from);
    }
    const events: DuelEvent[] = [{ kind: 'hold-end' }];
    if (hold.def.kind === 'block') this.bash(hold.blocked, angle, events);
    return events;
  }

  /** Shield Bash: a block that met `blocked` blows, let go at `angle`, strikes what's there (nothing there: no miss, it's only a block let go). */
  private bash(blocked: number, angle: number, events: DuelEvent[]): void {
    const each = this.techniques.reduce((sum, t) => (t.effect.kind === 'bash' ? sum + t.effect.damage : sum), 0);
    if (each === 0 || blocked === 0) return;
    if (!strikeAt(angle, this.enemy.zones) && !this.hitAt(angle, 'cast')) return;
    this.blow(angle, { damage: each * blocked, critDamage: each * blocked }, false, events);
  }

  /** The player blocked a blow, whatever got through: for Retort, Shield Bash, and Stonework's channel. */
  private blockedBlow(hit: IncomingHit, events: DuelEvent[]): void {
    if (this.hold) this.hold.blocked += 1;
    this.lastBlocked = hit.damage;
    let ms = 0;
    for (const cast of this.casts) {
      const { use } = cast.def;
      if (cast.ready || use.kind !== 'magic' || !use.blockMs) continue;
      cast.startedAt -= use.blockMs;
      cast.readyAt -= use.blockMs;
      ms = Math.max(ms, use.blockMs);
    }
    if (ms > 0) events.push({ kind: 'quicken', ms });
  }

  /** Cleave let go at `angle`: hard from one zone to the next, weak with either end off. */
  private cleave({ stance, slot, from }: Hold, { damage, critDamage, weak }: Extract<HoldDef, { kind: 'cleave' }>, angle: number): DuelEvent[] {
    const events: DuelEvent[] = [];
    this.pay(stance, this.action(stance, slot)?.atb ?? 0, events);
    const { zones } = this.enemy;
    const goal = this.zoneAfter(from);
    const began = strikeAt(from, zones) !== null;
    if (began && goal && inArc(angle, goal)) {
      this.blow(angle, { damage, critDamage }, false, events);
      return events;
    }
    // it comes down where it was let go, or back where it began if that's all there is to hit
    const at = began && !strikeAt(angle, zones) && !this.hitAt(angle, 'cast') ? from : angle;
    this.blow(at, { damage: weak, critDamage: weak }, false, events);
    return events;
  }

  /** Cut Through let go at `angle`: leaving its hit's arc, the hit is dodged and the enemy hurt; anywhere else, a miss. */
  private cut({ target }: Hold, { damage: base, slack }: Extract<HoldDef, { kind: 'cut' }>, angle: number): DuelEvent[] {
    if (!target || !this.hits.includes(target)) return [{ kind: 'hold-end' }];
    const at = angleFrom(angle, target.angle);
    if (at < Math.max(0, target.width / 2 - slack) || at > target.width / 2 + slack) {
      this.fumbled = target;
      return [{ kind: 'miss' }];
    }
    target.answered = true;
    this.enemy.countered();
    const damage = Math.round(base * this.power);
    const events: DuelEvent[] = [{ kind: 'cut', hit: target, damage }];
    this.damageEnemy(damage, events);
    this.dodged(target, events);
    return events;
  }

  private releaseCharge(hold: Hold, charge: Extract<HoldDef, { kind: 'charge' }>, angle: number): DuelEvent[] {
    const built = this.charge ?? 1;
    const events: DuelEvent[] = [];
    this.hold = null;
    // paid as it goes off (overspent, it still lands, then exhausts the stance)
    this.pay(hold.stance, this.action(hold.stance, hold.slot)?.atb ?? 0, events);
    // exponential: weak if let go early, steep at the end
    const damage = Math.round(charge.damage + (charge.maxDamage - charge.damage) * exponential(built));
    this.blow(angle, { damage, critDamage: damage + charge.critBonus }, true, events, built);
    return events;
  }

  /** A cast starts channelling in its slot: paid for now (overspending exhausts its stance, the cast going on). */
  private startCast(stance: number, slot: number, def: PlacedAction, ms: number, threshold?: number): DuelEvent[] {
    const events: DuelEvent[] = [{ kind: 'cast', stance, slot }];
    this.casts.push({
      stance,
      slot,
      def,
      startedAt: this.clock,
      readyAt: this.clock + ms,
      ready: false,
      shots: (def.use.kind === 'magic' && def.use.shots) || 1,
      taken: 0,
      threshold: threshold ?? this.rules.player.castThreshold,
    });
    this.pay(stance, def.atb, events);
    return events;
  }

  /** Magic, cast and waiting, fired at `angle` (`from`: where Sever began): its last shot frees its slot. */
  private fire(cast: Cast, angle: number, from = angle): DuelEvent[] {
    const events: DuelEvent[] = [];
    cast.shots -= 1;
    if (cast.shots <= 0) this.casts = this.casts.filter((c) => c !== cast);
    if (cast.def.use.kind === 'magic') this.magic(angle, cast.def.use, events, from);
    return events;
  }

  /**
   * Magic at `angle`: it never misses and never crits. Its damage goes
   * straight to the enemy's HP, past its defences; on a cast's arc it counts
   * toward the cast's threshold, as a blow does; and it breaks what the enemy
   * built there (plate, thorns, armor, a well, a sigil). Breaking the last of
   * what the enemy built staggers it, `staggerMs` more than usual. Some
   * breaks everything the enemy built, wherever it lands, nothing, or what's at `from` as well (`breaks`);
   * some, breaking anything, makes the player's next attack stronger (`nextAttack`).
   */
  private magic(angle: number, { damage: base, staggerMs = 0, breaks, nextAttack }: Extract<ActionUse, { kind: 'magic' }>, events: DuelEvent[], from = angle): void {
    const power = Math.round(base * this.power);
    const cast = this.castHitAt(angle, power, events);
    const struck = strikeAt(angle, this.enemy.zones);
    const at = struck ? { angle: struck.zone.angle, width: struck.zone.width } : { angle, width: cast?.width ?? MAGIC_MARK };
    const arcs = breaks === 'nothing' ? [] : breaks === 'all' ? this.enemy.sunderAll() : [...(breaks === 'pair' ? this.enemy.sunder(from) : []), ...this.enemy.sunder(angle)];
    const damage = Math.min(power * this.staggerTakes, this.enemy.health);
    if (nextAttack && arcs.length > 0) this.nextAttack = nextAttack;
    events.push({ kind: 'magic', arcs, damage, at });
    this.damageEnemy(damage, events);
    if (!this.result && arcs.length > 0 && this.enemy.built === 0 && !this.enemy.staggered) this.stagger(staggerMs, events);
  }

  /** The enemy staggers, `longer` ms more than its own time: it stops, everything it had coming is called off, and it takes more until it's over. */
  private stagger(longer: number, events: DuelEvent[]): void {
    const ms = (this.rules.enemy.staggerMs ?? STAGGER.ms) + longer;
    this.enemy.stagger(this.clock, ms);
    this.hits = [];
    events.push({ kind: 'stagger', ms });
  }

  /** What the enemy's HP takes of a blow now: more while it's staggered, by the active stance. */
  private get staggerTakes(): number {
    return this.enemy.staggered ? this.named(this.active)?.staggerTakes ?? STAGGER.takes : 1;
  }

  /**
   * A blow (or Magic) of `damage` at `angle`, on a cast's arc: it counts
   * toward the cast's threshold, which interrupts it (it won't land, and
   * counts as countering the enemy). On its ward, still up, the ward breaks
   * instead. The cast, if there was one there.
   */
  private castHitAt(angle: number, damage: number, events: DuelEvent[]): IncomingHit | null {
    const cast = this.hitAt(angle, 'cast');
    if (!cast) return null;
    if (cast.ward > 0 && !cast.wardBroken) {
      const ward = wardArc(cast, cast.ward);
      if (inArc(angle, ward)) {
        cast.wardBroken = true;
        events.push({ kind: 'ward-break', hit: cast, at: ward });
        return cast;
      }
    }
    cast.taken += damage;
    if (cast.taken < cast.threshold) {
      events.push({ kind: 'cast-hit', hit: cast, taken: cast.taken, threshold: cast.threshold });
      return cast;
    }
    cast.answered = true;
    this.enemy.countered();
    events.push({ kind: 'interrupt', hit: cast });
    return cast;
  }

  /** Damage to the enemy's HP (never below 0); down to 0, the HP bar is won. */
  private damageEnemy(damage: number, events: DuelEvent[]): void {
    this.enemy.health = Math.max(0, this.enemy.health - damage);
    if (this.enemy.health === 0) events.push(...this.end('won'));
  }

  /**
   * An attack at `angle`: a blow, stronger for what was waiting on the next
   * one (Shatter, Overload), all of it used up whether it lands or not. Then
   * what Grit held back is settled, less what the blow dealt.
   */
  private blow(angle: number, blow: BlowDef, charged: boolean, events: DuelEvent[], built = 0): void {
    const stance = this.stances[this.active];
    const streak = this.named(this.active)?.streak;
    // on the zone Foresight opened: spent there, kept anywhere else
    const at = strikeAt(angle, this.enemy.zones)?.zone;
    const opened = at && this.opened?.angle === at.angle ? this.opened.times : 1;
    if (opened > 1) this.opened = null;
    const { softSpot, spot } = this;
    // the times round before this one; more taps in the same one (Flicker) do what its first did
    const again = softSpot && at && spot?.angle === at.angle ? spot.times - (spot.left ? 0 : 1) : 0;
    const soft = softSpot ? 1 + Math.min(softSpot.most, again * softSpot.each) : 1;
    const boost = this.boost * opened * soft * (1 + (streak ? Math.min(streak.most, stance.streak * streak.each) : 0));
    this.nextAttack = 1;
    this.techniques = this.techniques.filter((t) => t.effect.kind !== 'overload');
    const dealt = this.strike(angle, blow, boost, charged, events, built);
    stance.streak = dealt === null ? 0 : stance.streak + 1;
    if (dealt !== null && at) this.strikeSpot(at.angle);
    this.settle((dealt ?? 0) + (dealt === null ? 0 : this.bleed(events)), events);
    if (this.health <= 0) events.push(...this.end('lost'));
  }

  /**
   * A blow at `angle`, made stronger by the player's Techniques and `boost`: it passes
   * through attacks' arcs (a super-armored one's at the hit's share of its
   * damage) and strikes the zone under it (a crit-only blow misses off a crit
   * band). On a cast's arc it counts toward the cast's threshold and always
   * lands: off every zone, as a plain blow there (the nearest zone's defences
   * meet it). `built`: how far a charge built, 0 to 1. Returns the damage it dealt; null if it didn't land.
   */
  private strike(angle: number, blow: BlowDef, boost: number, charged: boolean, events: DuelEvent[], built: number): number | null {
    const struck = strikeAt(angle, this.enemy.zones);
    const misses = !struck || (blow.critOnly && !struck.crit);
    const stance = this.stances[this.active];
    const counter = stance.primed ? this.named(this.active)?.counter ?? 1 : 1;
    const times = this.power * counter * boost;
    const plain = struck?.crit ? blow.critDamage : blow.damage;
    const bonus = blow.castBonus && this.hitAt(angle, 'cast') ? blow.castBonus : 0;
    const base = Math.round((plain + bonus) * times);
    const cast = blow.critOnly && misses ? null : this.castHitAt(angle, blow.castDamage ?? Math.round(plain * times), events);
    // a miss keeps it for the next
    if (!misses || cast) stance.primed = false;
    const armored = this.hitAt(angle, 'superArmored');
    const damage = armored ? Math.round(base * armored.superArmor) : base;
    if (misses) {
      if (!cast) {
        events.push({ kind: 'miss' });
        return null;
      }
      // on a cast's arc, it lands anyway: shown where it came down, on the cast's arc
      const nearest = nearestZone(angle, this.enemy.zones);
      const dealt = nearest ? this.strikeZone(nearest, angle, damage, false, charged, events, { built, halved: !!armored, at: { angle, width: cast.width } }) : null;
      if (dealt !== null) this.landed(blow, angle, false, events);
      return dealt;
    }
    const dealt = this.strikeZone(struck.zone, angle, damage, struck.crit, charged, events, { built, halved: !!armored });
    if (dealt !== null) this.landed(blow, angle, struck.crit, events);
    return dealt;
  }

  /** Bleed: what an attack that landed does more. Returns it. */
  private bleed(events: DuelEvent[]): number {
    const damage = this.techniques.reduce((sum, t) => (t.effect.kind === 'bleed' ? sum + t.effect.damage : sum), 0);
    if (damage === 0 || this.result) return 0;
    events.push({ kind: 'bleed', damage });
    this.damageEnemy(damage, events);
    return damage;
  }

  /** One more tap of Flicker on the zone it struck, or of Weave in the arc it dodged in: free. Whether it was one. */
  private flurried(tap: TapDef, angle: number, events: DuelEvent[]): boolean {
    const { flurry } = this;
    // not while holding something: Anchor would keep it there for good
    if (!flurry || this.hold || !inArc(angle, flurry.arc)) return false;
    if (tap.kind === 'flicker' && flurry.by === 'flicker') {
      this.blow(angle, tap.blow, false, events);
      return true;
    }
    // another hit there is dodged first
    if (tap.kind !== 'evade' || !tap.weaves || flurry.by !== 'weave' || !flurry.hit || this.hitAt(angle)) return false;
    const damage = Math.round(tap.weaves.damage * this.power);
    events.push({ kind: 'thorns-back', hit: flurry.hit, damage });
    this.damageEnemy(damage, events);
    this.bleed(events);
    return true;
  }

  /** Retort at `angle`: as hard as the last blow blocked, which is used up, landing or not; weak with none. */
  private retort(angle: number, { times, weak, critBonus }: Extract<TapDef, { kind: 'retort' }>, events: DuelEvent[]): void {
    const damage = this.lastBlocked > 0 ? Math.round(this.lastBlocked * times) : weak;
    this.lastBlocked = 0;
    this.blow(angle, { damage, critDamage: damage + critBonus }, false, events);
  }

  /** Flicker at `angle`: a blow; on a zone, more taps there are free, the indicator slowed, until it's past. */
  private flicker(angle: number, { blow, indicatorSpeed }: Extract<TapDef, { kind: 'flicker' }>, events: DuelEvent[]): void {
    const zone = strikeAt(angle, this.enemy.zones)?.zone;
    this.blow(angle, blow, false, events);
    this.flurry = zone && !this.result ? { by: 'flicker', arc: { angle: zone.angle, width: zone.width }, indicatorSpeed } : null;
  }

  /** Cadence at `angle`: on the zone next round from its last, its next blow, harder; anywhere else, its first. */
  private cadence(angle: number, { damage, critBonus }: Extract<TapDef, { kind: 'cadence' }>, events: DuelEvent[]): void {
    const { zones } = this.enemy;
    const at = zones.findIndex((zone) => inArc(angle, zone));
    const landed = this.chain && this.chain.next === at ? Math.min(this.chain.landed, damage.length - 1) : 0;
    this.chain = at >= 0 && landed + 1 < damage.length ? { landed: landed + 1, next: (at + 1) % zones.length } : null;
    this.blow(angle, { damage: damage[landed], critDamage: damage[landed] + critBonus }, false, events);
  }

  /** Burnout at `angle`: every Technique up makes the blow harder (a Buff's own share too), and all of them are gone, landing or not. */
  private burnout(angle: number, { damage, critDamage }: Extract<TapDef, { kind: 'burnout' }>, events: DuelEvent[]): void {
    const count = this.techniques.length;
    this.blow(angle, { damage: damage * count, critDamage: critDamage * count }, false, events);
    this.techniques = [];
    this.enemy.widenCrits(this.crits, this.hits);
    events.push({ kind: 'burnout', count });
  }

  /** A blow landed: what it does besides hurting (Conduit, Crack). */
  private landed(blow: BlowDef, angle: number, crit: boolean, events: DuelEvent[]): void {
    if (this.result) return;
    const channelling = this.casts.filter((cast) => !cast.ready);
    if (blow.quickens && channelling.length > 0) {
      for (const cast of channelling) {
        cast.startedAt -= blow.quickens;
        cast.readyAt -= blow.quickens;
      }
      events.push({ kind: 'quicken', ms: blow.quickens });
    }
    if (!blow.cracks || !crit) return;
    const arcs = this.enemy.sunderNearest(angle);
    if (arcs.length === 0) return;
    events.push({ kind: 'crack', arcs });
    if (this.enemy.built === 0 && !this.enemy.staggered) this.stagger(0, events);
  }

  /** An evade: inside an enemy hit's arc (not a cast's) it dodges that hit; outside one, a miss. */
  private evade(angle: number, { refund = 0, opens, weaves }: Omit<Extract<TapDef, { kind: 'evade' }>, 'kind'>, events: DuelEvent[]): void {
    const hit = this.hitAt(angle);
    if (!hit) {
      events.push({ kind: 'miss' });
      return;
    }
    hit.answered = true;
    this.enemy.countered();
    const crit = inArc(angle, { angle: hit.angle, width: hit.critWidth });
    events.push({ kind: 'evade', hit, crit });
    this.stances[this.active].atb.refund(refund + (crit ? this.named(this.active)?.critEvadeAtb ?? 0 : 0));
    if (crit && hit.dazeMs > 0) {
      this.enemy.dazeFor(hit.dazeMs);
      events.push({ kind: 'daze', at: { angle: hit.angle, width: hit.width }, ms: hit.dazeMs });
    }
    if (opens) {
      // the zone it's coming into, or the next once it's halfway through one
      const zone = this.enemy.zones.find((z) => inArc(angle, z) && angleFrom(angle, z.angle) <= 0) ?? this.zoneAfter(angle);
      if (zone) this.opened = { angle: zone.angle, times: opens };
    }
    if (weaves) this.flurry = { by: 'weave', arc: { angle: hit.angle, width: hit.width }, indicatorSpeed: weaves.indicatorSpeed, hit };
    this.dodged(hit, events);
  }

  /** A hit dodged: Untouchable cuts the enemy for it. */
  private dodged(hit: IncomingHit, events: DuelEvent[]): void {
    const damage = this.techniques.reduce((sum, t) => (t.effect.kind === 'untouchable' ? sum + t.effect.damage : sum), 0);
    if (damage === 0 || this.result) return;
    events.push({ kind: 'thorns-back', hit, damage });
    this.damageEnemy(damage, events);
  }

  /**
   * A blow on a zone. While the enemy's stance is up it's parried, and the
   * enemy strikes back there (one counter on the ring at a time), unless it's
   * a charge built to the stance's `breakCharge`. Otherwise: its damage less
   * any armor where it came down, more while the enemy is staggered.
   * Returns the damage it dealt; null if it was parried.
   */
  private strikeZone(
    zone: Zone,
    angle: number,
    damage: number,
    crit: boolean,
    charged: boolean,
    events: DuelEvent[],
    { built = 0, halved = false, at }: { built?: number; halved?: boolean; at?: Arc } = {},
  ): number | null {
    // `at`: where it's shown, if not on the zone (a blow on a cast's arc off every zone)
    const arc = at ?? (crit ? critArc(zone) : zone);
    const met = this.enemy.meetBlow({
      arc,
      angle,
      damage,
      charged,
      built,
      counterOnRing: this.hits.some((hit) => hit.counter && !hit.landed && !hit.answered),
      clock: this.clock,
    });
    for (const event of met.events) {
      events.push(event);
      if (event.kind === 'hits') this.hits.push(...event.hits);
    }
    if (met.stopped) return null;
    const staggered = this.enemy.staggered;
    const dealt = (damage - met.armored) * this.staggerTakes;
    events.push({ kind: 'strike', crit, damage: dealt, arc: { angle: arc.angle, width: arc.width }, charged, halved, armored: met.armored, staggered });
    events.push(...this.enemy.afterStrike(this.clock));
    this.damageEnemy(dealt, events);
    const heavy = this.named(this.active)?.offBalance;
    if (!this.result && heavy && damage - met.armored >= heavy.from) {
      this.enemy.putOff(heavy.ms, this.hits.length === 0);
      events.push({ kind: 'daze', at: { angle: arc.angle, width: arc.width }, ms: heavy.ms });
    }
    return dealt;
  }

  /**
   * The soonest unanswered hit on the ring (not hidden: a draw's, a
   * pattern's still to appear) whose arc `angle` is in: one an evade can
   * take (any but a cast), only super-armored ones, or only casts.
   */
  private hitAt(angle: number, only: 'evadable' | 'superArmored' | 'cast' = 'evadable'): IncomingHit | null {
    let target: IncomingHit | null = null;
    for (const hit of this.hits) {
      if (hit.answered || hit.landed || this.clock < hit.revealAt) continue;
      // a pattern's arc is only as wide as it has grown
      if (!inArc(angle, { angle: hit.angle, width: grownWidth(hit.width, hit.revealAt, hit.growMs, this.clock) })) continue;
      // a turning cut can't be touched until it has turned
      if (!hit.turned && hit.turnAt !== Infinity) continue;
      if (only === 'evadable' && hit.cast) continue;
      if (only === 'superArmored' && hit.superArmor <= 0) continue;
      if (only === 'cast' && !hit.cast) continue;
      if (!target || hit.landsAt < target.landsAt) target = hit;
    }
    return target;
  }

  // ---- the enemy's blows

  private landHits(events: DuelEvent[]): void {
    let landedAny = false;
    for (const hit of this.hits) {
      if (this.result) return;
      if (hit.landed || this.clock < hit.landsAt + (this.awaitingPress ? PRESS_GRACE_MS : 0)) continue;
      // being cut through: it waits for the end of the stroke, a moment away
      if (this.hold?.target === hit) continue;
      hit.landed = true;
      landedAny = true;
      if (!hit.answered) this.takeHit(hit, events);
    }
    if (!landedAny || this.hits.some((hit) => !hit.landed)) return;
    // a stance's counter isn't one of the enemy's attacks: the stance paces itself
    const attacked = this.hits.some((hit) => !hit.counter);
    this.hits = [];
    if (attacked) this.enemy.attackOver(this.clock);
  }

  /**
   * A blow lands: its damage (less Block's reduction, if it's blocked),
   * doubled while a stance is exhausted. What gets through (before doubling)
   * counts toward breaking the player's casts. The enemy's Magic (a
   * cast that hurts) disables the player's oldest Technique. Holding Grit,
   * the damage is held back instead, and their casts don't feel it yet.
   */
  private takeHit(hit: IncomingHit, events: DuelEvent[]): void {
    // a heal: the enemy gets it back, whatever the player does
    if (hit.heal > 0) {
      const heal = Math.min(hit.heal, this.rules.enemy.health - this.enemy.health);
      this.enemy.health += heal;
      events.push({ kind: 'enemy-heal', hit, heal });
      return;
    }
    // replating: plate back on one of the enemy's open zones
    if (hit.replate) {
      this.replate(hit, events);
      return;
    }
    const block = this.hold?.def.kind === 'block' ? this.hold.def : null;
    const blocked = block !== null;
    const reduction = Math.round((block?.reduction ?? this.rules.player.block.reduction) * this.injured(this.active, 'block'));
    const through = blocked ? Math.max(0, hit.damage - reduction * this.enemy.blockTakes) : hit.damage;
    // Absorb: every hit it takes gives some of its bar back
    if (block?.gives) this.stances[this.active].atb.refund(block.gives);
    // the player's Ward: what would have got through doesn't (a blow Block stops whole leaves it up)
    if (this.ward && through > 0) {
      this.ward = null;
      if (blocked && this.named(this.active)?.counter) this.stances[this.active].primed = true;
      events.push({ kind: 'warded', hit });
      if (blocked) this.blockedBlow(hit, events);
      this.thornsBack(hit, events);
      return;
    }
    this.enemy.hitLanded();
    if (this.gritting) {
      const damage = this.scaled(through, hit);
      this.held += damage;
      events.push({ kind: 'held', hit, damage });
    } else {
      const damage = this.hurt(through, hit);
      if (damage > 0) this.lastBlow = damage;
      if (blocked && this.named(this.active)?.counter) this.stances[this.active].primed = true;
      events.push({ kind: 'hurt', hit, damage, blocked });
      this.chipCasts(through, events);
      if (blocked) this.blockedBlow(hit, events);
      // hurt again: what Grit held back comes with it
      if (damage > 0) this.settle(0, events);
    }
    this.thornsBack(hit, events);
    if (this.result) return;
    if (hit.cast && through > 0) {
      this.disable(events);
      // Hexed Touch: it puts back something of the enemy's too
      if (this.enemy.hexes && this.enemy.plateRoom > 0) this.replate(hit, events);
    }
  }

  /** The player's Thorns: a hit that landed (blocked, warded or not) hurts the enemy back, unless it took the player down. */
  private thornsBack(hit: IncomingHit, events: DuelEvent[]): void {
    const back = this.techniques.reduce((sum, t) => (t.effect.kind === 'thorns' ? sum + t.effect.damage : sum), 0);
    if (back === 0 || this.health <= 0) return;
    events.push({ kind: 'thorns-back', hit, damage: back });
    this.damageEnemy(back, events);
  }

  /** Damage reached the player: it counts toward every cast's threshold, and those it comes to break. */
  private chipCasts(damage: number, events: DuelEvent[]): void {
    if (damage <= 0) return;
    for (const cast of [...this.casts]) {
      cast.taken += damage;
      if (cast.taken < cast.threshold) continue;
      this.casts = this.casts.filter((c) => c !== cast);
      events.push({ kind: 'fizzle', stance: cast.stance, slot: cast.slot });
    }
  }

  /** Enemy Magic landed: one of the player's Techniques is disabled, their Decoy if it's up, else the oldest. */
  private disable(events: DuelEvent[]): void {
    const lost = this.techniques.find((t) => t.effect.kind === 'decoy') ?? this.techniques[0];
    if (!lost) return;
    this.techniques = this.techniques.filter((t) => t !== lost);
    this.enemy.widenCrits(this.crits, this.hits);
    events.push({ kind: 'disable', name: lost.name, stance: lost.stance, slot: lost.slot });
  }

  /** One thing Magic broke goes back on the ring (none: nothing was down). */
  private replate(hit: IncomingHit, events: DuelEvent[]): void {
    const back = this.enemy.replate();
    events.push({ kind: 'replate', hit, arc: back?.arc ?? null, curse: back?.curse ?? null });
  }

  /**
   * What Grit held back is over with: `cancelled` of it is gone, and the
   * player takes the rest (scaled when it was held back), their casts too.
   */
  private settle(cancelled: number, events: DuelEvent[]): void {
    if (this.held <= 0 || this.result) return;
    const damage = Math.max(0, this.held - cancelled);
    this.held = 0;
    this.health = Math.max(0, this.health - damage);
    if (damage > 0) {
      this.lastBlow = damage;
      this.breakStreaks();
    }
    events.push({ kind: 'settled', damage });
    this.chipCasts(damage, events);
  }

  /** What damage to the player comes to (`hit`: whose): more while a stance is exhausted, and in a stance that takes more; less mid-swing in Poise. */
  private scaled(damage: number, hit?: IncomingHit): number {
    const kind = this.hold?.def.kind;
    const swinging = kind === 'charge' || kind === 'cleave' || kind === 'cut' || (hit !== undefined && hit === this.fumbled);
    return damage * (swinging ? this.named(this.active)?.holdingTakes ?? 1 : 1) * (this.exhausted ? this.rules.player.exhaustedTakes : 1) * (this.named(this.active)?.takes ?? 1) * this.injured(this.active, 'takes');
  }

  /** The player was hurt: attacks landed in a row start over, in every stance. */
  private breakStreaks(): void {
    for (const stance of this.stances) stance.streak = 0;
  }

  /** Damage to the player (`scaled`). Returns what it came to. */
  private hurt(damage: number, hit?: IncomingHit): number {
    const taken = this.scaled(damage, hit);
    if (taken > 0) this.breakStreaks();
    this.health = Math.max(0, this.health - taken);
    return taken;
  }

  private end(result: DuelResult): DuelEvent[] {
    if (this.result) return [];
    this.result = result;
    this.hold = null;
    this.readied = null;
    this.casts = [];
    this.ward = null;
    this.chain = null;
    this.held = 0;
    this.nextAttack = 1;
    this.opened = null;
    this.flurry = null;
    this.enemy.stop();
    this.hits = [];
    return [{ kind: 'end', result }];
  }
}
