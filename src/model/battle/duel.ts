/**
 * One round's rules, without Phaser. The core: one button, which does what
 * the active on it does (its tap and hold: `model/battle/types.ts`); the
 * player's actives, one in each slot, tapped onto the button; one ATB bar
 * (`atb.ts`) that pays for them, always refilling, which locks the player
 * out when it's overspent; and the passives, always on. With nothing on the
 * button, a tap evades (half a bar, dodging or missing) and a hold blocks (every blow blocked whole, the
 * bar draining fast and paying by each blow's damage). The enemy's side is `Enemy` (`enemy.ts`): blows land on its four
 * zones. The fight around the rounds is `Match` (`match.ts`). The scene
 * feeds this input and time and plays the events it returns.
 */
import { Atb } from './atb';
import { Enemy, type EnemyEvent, type EnemySees, type IncomingHit } from './enemy';
import { critArc, exponential, grownWidth, inArc, strikeAt, wardArc, wrapAngle, type Arc, type Zone } from './ring';
import { nearestZone } from './zones';
import type { CurseKind } from './effects';
import type { ActionDef, BlowDef, DuelRules, HoldDef, PassiveEffect, PlacedTechnique, TapDef } from './types';

/** How wide Sunder's mark is where it lands off every zone and every cast, in degrees: only a look. */
const SUNDER_MARK = 16;

export type { IncomingHit } from './enemy';

/** The action button while it's down. */
export interface Press {
  at: number;
  /** Where the indicator was when it went down. */
  angle: number;
  /**
   * `pending` until it's a tap (on release) or a hold (after `holdMs`);
   * `hold`: the action's hold (a guard, a charge, a sprint); `held`: a hold that does nothing.
   */
  mode: 'pending' | 'hold' | 'held';
  /** When the hold began, once it has. */
  holdAt: number;
}

/** The active on the button. */
export interface Committed {
  slot: number;
  def: PlacedTechnique;
  /** Taps (or holds) left: 1 for `once`, `count` for `taps`. */
  usesLeft: number;
  /** For `zone` uses: the zone its first blow landed on, once it has. */
  zone: Zone | null;
  /** Its ATB is paid: on its first use. Used up, it comes off the button. */
  paid: boolean;
  /** What this use has cost so far (its `atb` and a hold's drain): what a clean answer gives back a share of. */
  spent: number;
}

/**
 * A spell being cast in its slot, or cast and waiting (on the button or not):
 * paid for, and broken if the player loses HP.
 */
export interface Spell {
  slot: number;
  startedAt: number;
  readyAt: number;
  /** Cast: it can go on the button. */
  ready: boolean;
}

/** How a technique slot looks. */
export interface SlotView {
  /** It can go on the button now (a spell: be cast, or go on once it's cast). */
  ready: boolean;
  /** A spell casting in it: how far, 0 to 1 (0 when none is). */
  casting: number;
  /** A spell cast in it, waiting to be used. */
  cast: boolean;
  /** On the button. */
  committed: boolean;
  /** Taps left on it, for a technique with several. */
  taps: number;
  /** What its first use costs, in bars. */
  cost: number;
  /** The bar doesn't cover it: using it now would overspend. */
  short: boolean;
  /** Sealed by a curse (the witch's Sealed): it can't go on the button until the sigil is lifted. */
  sealed: boolean;
}

/** What the button is doing: nothing on it (`idle`), blocking or a technique's guard (`guard`), a technique on it, or its hold under way. Locked: overspent. */
export type ButtonMode = 'idle' | 'guard' | 'charge' | 'technique' | 'locked';

export type DuelResult = 'won' | 'lost' | 'fled';

export type DuelEvent =
  | EnemyEvent
  /**
   * A blow landed on a zone (`charged`: a charge's), at `arc` (the
   * zone, or its crit band). `halved`: it went through a super-armored hit's
   * arc; `armored`: what armor took off.
   */
  | { kind: 'strike'; crit: boolean; damage: number; arc: Arc; charged: boolean; halved: boolean; armored: number }
  /** A crit answer on a hit that staggers: the enemy's next action comes `ms` later. */
  | { kind: 'stagger'; hit: IncomingHit; ms: number }
  /** A turning cut jumped round the ring, from `from` to where it is now. */
  | { kind: 'turn'; hit: IncomingHit; from: number }
  | { kind: 'miss' }
  /** An answer: these attacks cancelled. `refund`: its ATB given back. `look` is how it's shown. */
  | { kind: 'answer'; hits: IncomingHit[]; crit: boolean; refund: boolean; look: 'parry' | 'evade' | 'sweep' }
  /** A blow came down inside a cast's arc: the cast is interrupted (that hit won't land). */
  | { kind: 'interrupt'; hit: IncomingHit }
  /** A blow came down on a warded cast's ward: the ward breaks (`at`: the ward's arc), the cast goes on. */
  | { kind: 'ward-break'; hit: IncomingHit; at: Arc }
  /** The player started casting the spell in `slot`. */
  | { kind: 'cast'; slot: number }
  /** The spell in `slot` is cast: it can go on the button. */
  | { kind: 'cast-ready'; slot: number }
  /** The player lost HP: the spell in `slot` (casting, cast or on the button) is broken. */
  | { kind: 'fizzle'; slot: number }
  /**
   * Sunder landed (`at`: the zone it hit, the cast it interrupted, or where it came down): what the enemy had built
   * there came down, these arcs off the ring (none: nothing was there), and `damage` to its HP.
   */
  | { kind: 'sunder'; arcs: Arc[]; damage: number; at: Arc }
  /** A replating hit landed: plate on the zone at `arc` (null: every zone was plated). */
  | { kind: 'replate'; hit: IncomingHit; arc: Arc | null }
  /** A cursing hit landed: its curse's sigil is on the ring at `arc` (moved there, if it was up). */
  | { kind: 'curse'; hit: IncomingHit; curse: CurseKind; arc: Arc }
  /** An enemy heal landed unanswered: it got `heal` HP back. */
  | { kind: 'enemy-heal'; hit: IncomingHit; heal: number }
  /** A blow landed on the player: `damage` taken, after a guard or a block (`blocked`), armor, and doubled while locked out. */
  | { kind: 'hurt'; hit: IncomingHit; damage: number; blocked: boolean }
  /** A guard raised, or a block (`counter`: it strikes back). */
  | { kind: 'guard'; counter: boolean }
  /** A guard held as long as it can be: down. */
  | { kind: 'guard-end' }
  | { kind: 'charge' }
  /** A sprint started, and ended by being locked out (not when let go). */
  | { kind: 'sprint' }
  | { kind: 'sprint-end' }
  /** The button pressed while locked out. */
  | { kind: 'locked' }
  /** The bar went below empty: locked out until it refills to empty. */
  | { kind: 'overspent' }
  /** Holding the button, the indicator came over thorns. */
  | { kind: 'thorns' }
  /** A technique took over the button. `switchedFrom` is the slot it replaced. */
  | { kind: 'commit'; slot: number; name: string; switchedFrom: number | null }
  /** The technique on the button was tapped again: taken off, nothing used. */
  | { kind: 'uncommit'; slot: number }
  /** A `zone` technique ended: the indicator left its zone, or the zone closed. */
  | { kind: 'zone-end'; slot: number }
  /** The round is over: `won` (the enemy down), `lost` (the player down) or `fled`. */
  | { kind: 'end'; result: DuelResult };

export interface DuelSetup {
  /** The player's HP going in; full if left out. */
  health?: number;
  /** `you`: the player ambushed them (the player's bar starts full). `them`: they attack at once (theirs full). */
  ambush?: 'you' | 'them';
}

/** The player's HP going into a round or a fight: what they came in with, at most their full HP; full if none was given. */
export const startingHealth = (health: number | undefined, full: number): number =>
  health !== undefined && health > 0 ? Math.min(health, full) : full;

type AnswerTap = Extract<TapDef, { kind: 'answer' }>;

/** The empty button's tap: an answer to the hit it's in, paid for as an evade (`PlayerTuning.evade`), never refunded. */
const EVADE: AnswerTap = { kind: 'answer', all: false, refund: 'never', look: 'evade' };

/**
 * The button with nothing on it: a tap evades (played by `evade`, not as a
 * technique's tap) and a hold blocks: every blow blocked whole.
 */
const NEUTRAL: ActionDef = { name: 'Block', tap: EVADE, hold: { kind: 'guard', takes: 0, counter: false } };

/** Every passive effect of a kind, in the loadout. */
const effectsOf = <K extends PassiveEffect['kind']>(rules: DuelRules, kind: K): Extract<PassiveEffect, { kind: K }>[] =>
  rules.passives.flatMap((p) => (p.effect.kind === kind ? [p.effect as Extract<PassiveEffect, { kind: K }>] : []));

export class Duel {
  clock = 0;
  /** The indicator's angle on the ring. */
  indicator = 0;
  /** The player's HP. Down at 0. */
  health: number;
  /** What pays for every technique. */
  readonly atb: Atb;
  press: Press | null = null;
  /** Holding the button over thorns, last frame: the event is sent as it comes over them. */
  private inThorns = false;
  /** What the enemy sees of the player, brought up to date each frame. */
  private readonly sees: EnemySees = { indicator: 0, holding: false, health: 1 };
  committed: Committed | null = null;
  /** The spell being cast, or cast and waiting. One at a time. */
  spell: Spell | null = null;

  readonly enemy: Enemy;
  /** Enemy hits on the ring. */
  hits: IncomingHit[] = [];

  result: DuelResult | null = null;
  /** The last blow that hurt the player. */
  lastBlow = 0;

  /** What the passives add up to. */
  private readonly armor: number;
  /** The slot last used (paid for on the button; never a spell's): what Sealed seals. */
  private lastSlot: number | null = null;
  /** The slot Sealed sealed when its sigil last went up: sealed while it's up. */
  private sealedSlot: number | null = null;

  constructor(
    readonly rules: DuelRules,
    setup: DuelSetup = {},
    random: () => number = Math.random,
  ) {
    const { player } = rules;
    this.health = startingHealth(setup.health, player.health);
    this.armor = effectsOf(rules, 'armor').reduce((sum, e) => sum + e.reduction, 0);
    const refill = effectsOf(rules, 'refill').reduce((m, e) => m * e.multiplier, 1);
    // empty at the start of a round; full if the player ambushed the enemy
    this.atb = new Atb(player.atb.bars, player.atb.refillMs, setup.ambush === 'you', refill);
    const focus = effectsOf(rules, 'focus').reduce((m, e) => m * e.multiplier, 1);
    this.enemy = new Enemy(rules.enemy, rules.zones, rules.enemyTechniques, player.attackCritWidth, random, {
      attacksAtOnce: setup.ambush === 'them',
      critScale: focus,
    }, rules.enemyTechniqueIds);
  }

  // ---- what the view asks

  /** The player's actives this round. */
  get loadout(): PlacedTechnique[] {
    return this.rules.techniques;
  }

  technique(slot: number): PlacedTechnique | undefined {
    return this.rules.techniques.find((t) => t.slot === slot);
  }

  /** What the button does now: the committed technique, or with nothing on it, evade and block. */
  get action(): ActionDef {
    return this.committed?.def ?? NEUTRAL;
  }

  /** Blocking: the button held with nothing on it. */
  get blocking(): boolean {
    return !this.committed && this.guarding;
  }

  /** The hold under way (a guard, a charge, a sprint), if the button is held as one. */
  private get hold(): HoldDef | null {
    return this.press?.mode === 'hold' ? (this.action.hold ?? null) : null;
  }

  /** The guard held up, if any. */
  get guard(): Extract<HoldDef, { kind: 'guard' }> | null {
    const hold = this.hold;
    return hold?.kind === 'guard' ? hold : null;
  }

  get guarding(): boolean {
    return this.guard !== null;
  }

  /** How far a charge has built, 0 to 1, or null when not charging. */
  get charge(): number | null {
    const hold = this.hold;
    if (hold?.kind !== 'charge' || !this.press) return null;
    return Math.min(1, (this.clock - this.press.holdAt) / hold.chargeMs);
  }

  /** Sprinting: the button held with a sprint on it. */
  get sprinting(): boolean {
    return this.hold?.kind === 'sprint';
  }

  /** How fast the indicator goes: its own speed (`ownSpeed`), slowed while it's in one of the enemy's wells. */
  get indicatorSpeed(): number {
    return this.ownSpeed * this.enemy.slowAt(this.indicator);
  }

  /** The indicator's own speed: the action's; a charge speeds it up as it builds; a zone slows it; a sprint speeds it up. */
  private get ownSpeed(): number {
    const base = this.rules.player.indicatorSpeed;
    const uses = this.committed?.def.uses;
    if (uses?.kind === 'zone' && this.committed?.zone) return uses.indicatorSpeed;
    const hold = this.hold;
    if (hold?.kind === 'sprint') return hold.indicatorSpeed;
    const charge = this.charge;
    if (hold?.kind === 'charge' && charge !== null) return base + (hold.maxIndicatorSpeed - base) * exponential(charge);
    return this.action.indicatorSpeed ?? base;
  }

  /** The slot a curse seals now (Sealed's sigil up), or null. */
  get sealed(): number | null {
    return this.sealedSlot !== null && this.enemy.seals ? this.sealedSlot : null;
  }

  /** Cursed with Leaden: the bar refills slower. */
  get leaden(): boolean {
    return this.enemy.refillRate < 1;
  }

  /** Cursed with Jinx: blocking drains faster. */
  get jinxed(): boolean {
    return this.enemy.blockDrain > 1;
  }

  /** The committed technique is mid-use: a hold under way, or a zone running. It can't be swapped then. */
  private get midUse(): boolean {
    return this.press?.mode === 'hold' || !!this.committed?.zone;
  }

  /** In the loadout, not already on the button, and nothing mid-use. Locked out or not: the button is what's locked. */
  canCommit(slot: number): boolean {
    if (this.result || this.midUse || this.committed?.slot === slot || this.sealed === slot) return false;
    const def = this.technique(slot);
    if (!def) return false;
    // a spell goes on the button only once it's cast
    return !def.cast || (this.spell?.slot === slot && this.spell.ready);
  }

  /** A spell that can start casting: no spell under way, and not locked out (casting pays). */
  canCast(slot: number): boolean {
    return !this.result && !this.spell && !this.atb.locked && this.sealed !== slot && !!this.technique(slot)?.cast;
  }

  /** How a slot looks now. */
  slotView(slot: number): SlotView {
    const committed = this.committed?.slot === slot ? this.committed : null;
    const cost = this.technique(slot)?.atb ?? 0;
    const spell = this.spell?.slot === slot ? this.spell : null;
    return {
      ready: this.canCommit(slot) || this.canCast(slot),
      casting: spell && !spell.ready ? Math.min(1, (this.clock - spell.startedAt) / (spell.readyAt - spell.startedAt)) : 0,
      cast: !!spell?.ready,
      committed: !!committed,
      taps: committed && committed.def.uses.kind === 'taps' ? committed.usesLeft : 0,
      cost,
      // what's on the button and already paid for (a spell once it's started) costs nothing more
      short: !committed?.paid && !spell && !this.atb.covers(cost),
      sealed: this.sealed === slot,
    };
  }

  /** What the button is doing now. */
  get buttonMode(): ButtonMode {
    if (this.atb.locked && !this.press) return 'locked';
    if (this.guarding) return 'guard';
    if (this.charge !== null) return 'charge';
    return this.committed ? 'technique' : 'idle';
  }

  // ---- input

  /** The action button went down, with the indicator at `angle`: with nothing on it, a block. Locked out, it does nothing. */
  pressButton(angle: number): DuelEvent[] {
    if (this.result || this.press) return [];
    if (this.atb.locked) return [{ kind: 'locked' }];
    const action = this.action;
    this.press = { at: this.clock, angle, mode: 'pending', holdAt: 0 };
    // an action with only a hold: it starts the moment the button goes down
    if (action.hold && !action.tap) return this.startHold();
    return [];
  }

  /** The action button was let go, with the indicator at `angle`. */
  releaseButton(angle: number): DuelEvent[] {
    const press = this.press;
    if (!press || this.result) return [];
    if (press.mode === 'pending') {
      this.press = null;
      return this.tap(press.angle);
    }
    const hold = this.hold;
    if (hold?.kind === 'charge') return this.releaseCharge(angle);
    this.press = null;
    // a guard or a sprint is used up when it's let go
    if (hold) this.useUp();
    return [];
  }

  /**
   * A technique slot was tapped: it goes on the button (switching drops the
   * one there, unused), or comes off if it's already there. Not while the
   * one on the button is mid-use.
   */
  tapSlot(slot: number): DuelEvent[] {
    if (this.result) return [];
    if (this.committed?.slot === slot) {
      if (this.midUse) return [];
      this.committed = null;
      return [{ kind: 'uncommit', slot }];
    }
    const def = this.technique(slot);
    if (!def) return [];
    if (this.canCast(slot) && def.cast) return this.startCast(slot, def.atb, def.cast.ms);
    if (!this.canCommit(slot)) return [];
    const switchedFrom = this.committed?.slot ?? null;
    // a spell was paid for when it started casting
    const paid = !!def.cast;
    this.committed = { slot, def, usesLeft: def.uses.kind === 'taps' ? def.uses.count : 1, zone: null, paid, spent: paid ? def.atb : 0 };
    return [{ kind: 'commit', slot, name: def.name, switchedFrom }];
  }

  /** A spell starts casting in its slot: paid for now (overspending locks the player out, the cast going on). */
  private startCast(slot: number, atb: number, ms: number): DuelEvent[] {
    const events: DuelEvent[] = [{ kind: 'cast', slot }];
    this.spell = { slot, startedAt: this.clock, readyAt: this.clock + ms, ready: false };
    this.pay(atb, events);
    return events;
  }

  flee(): DuelEvent[] {
    if (this.result) return [];
    return this.end('fled');
  }

  // ---- time

  /** Advances the round by `ms` of battle time. */
  tick(ms: number): DuelEvent[] {
    if (this.result) return [];
    const events: DuelEvent[] = [];
    const seconds = ms / 1000;
    this.clock += ms;
    this.indicator = wrapAngle(this.indicator + this.indicatorSpeed * seconds);

    // the bar refills all the time, a technique on the button or not (slower under Leaden)
    this.atb.refill(ms * this.enemy.refillRate);
    this.updateSpell(events);
    this.updateZone(events);
    this.updateTurns(events);
    this.updatePress(seconds, events);
    this.sees.indicator = this.indicator;
    this.sees.holding = this.press?.mode === 'hold';
    this.sees.health = this.health / this.rules.player.health;
    const enemyEvents = this.enemy.update(this.clock, ms, this.hits.length === 0, this.sees);
    for (const event of enemyEvents) if (event.kind === 'hits') this.hits.push(...event.hits);
    events.push(...enemyEvents);
    this.landHits(events);
    if (this.result) return events;

    if (this.health <= 0) events.push(...this.end('lost'));
    return events;
  }

  /** A spell casting is cast once its time is up. */
  private updateSpell(events: DuelEvent[]): void {
    const spell = this.spell;
    if (!spell || spell.ready || this.clock < spell.readyAt) return;
    spell.ready = true;
    events.push({ kind: 'cast-ready', slot: spell.slot });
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

  /** A zone technique ends when the indicator leaves its zone. */
  private updateZone(events: DuelEvent[]): void {
    const committed = this.committed;
    if (!committed?.zone) return;
    if (inArc(this.indicator, committed.zone)) return;
    this.useUp();
    events.push({ kind: 'zone-end', slot: committed.slot });
  }

  private updatePress(seconds: number, events: DuelEvent[]): void {
    const press = this.press;
    if (!press) return;
    // held long enough: the action's hold, if it has one
    if (press.mode === 'pending' && this.clock - press.at >= this.rules.player.holdMs) {
      if (this.action.hold) events.push(...this.startHold());
      else press.mode = 'held';
    }
    if (press.mode !== 'hold') return;
    // a hold drains the bar while it's held (a block, fast): overspent, it ends (a charge goes off where it is)
    const drain = this.committed ? (this.committed.def.atbPerSecond ?? 0) : this.rules.player.block.atbPerSecond * this.enemy.blockDrain;
    if (this.committed) this.committed.spent += drain * seconds;
    if (drain > 0 && this.pay(drain * seconds, events)) {
      events.push(...this.endHold());
      return;
    }
    // thorns hurt while the button is held with the indicator over them
    const thorns = this.enemy.thornsAt(this.indicator);
    if (thorns > 0) {
      this.hurt(thorns * seconds, events);
      if (!this.inThorns) events.push({ kind: 'thorns' });
    }
    this.inThorns = thorns > 0;
    // a guard drops once it's been up as long as it can be
    const guard = this.guard;
    if (guard?.maxMs !== undefined && this.clock - press.holdAt >= guard.maxMs) {
      press.mode = 'held';
      this.useUp();
      events.push({ kind: 'guard-end' });
    }
  }

  /** A hold cut short by being locked out: a guard drops, a sprint stops, a charge goes off where the indicator is. */
  private endHold(): DuelEvent[] {
    const press = this.press;
    const hold = this.hold;
    if (!press || !hold) return [];
    if (hold.kind === 'charge') return this.releaseCharge(this.indicator);
    press.mode = 'held';
    this.useUp();
    return [{ kind: hold.kind === 'guard' ? 'guard-end' : 'sprint-end' }];
  }

  /** The action's hold begins: a guard, a charge or a sprint. Its first use pays for it, but a charge's (paid on release). */
  private startHold(): DuelEvent[] {
    const press = this.press;
    const hold = this.action.hold;
    if (!press || !hold) return [];
    const events: DuelEvent[] = [];
    press.mode = 'hold';
    press.holdAt = this.clock;
    this.inThorns = false;
    if (hold.kind !== 'charge' && this.payFirstUse(events)) {
      // overspent on the spot: locked out before the hold begins
      press.mode = 'held';
      this.useUp();
      return events;
    }
    events.push(hold.kind === 'guard' ? { kind: 'guard', counter: hold.counter } : { kind: hold.kind });
    return events;
  }

  // ---- paying

  /** Takes `cost` off the bar; returns whether that locked the player out (and reports it). */
  private pay(cost: number, events: DuelEvent[]): boolean {
    if (!this.atb.spend(cost)) return false;
    events.push({ kind: 'overspent' });
    return true;
  }

  /**
   * The committed technique's first use: its cost, once. With nothing on the
   * button, nothing (a block pays as it's held, and for each blow it blocks).
   * Returns whether that locked the player out.
   */
  private payFirstUse(events: DuelEvent[]): boolean {
    const committed = this.committed;
    if (!committed) return false;
    if (committed.paid) return false;
    committed.paid = true;
    this.lastSlot = committed.slot;
    committed.spent += committed.def.atb;
    return this.pay(committed.def.atb, events);
  }

  // ---- the player's taps and holds

  /**
   * The committed technique is used up: `refund` (a share) of what it cost
   * given back, and it comes off the button, back to evade and block.
   */
  private useUp(refund = 0): void {
    const committed = this.committed;
    if (!committed) return;
    if (refund > 0) this.atb.refund(committed.spent * refund);
    this.committed = null;
    // a spell used is gone
    if (this.spell?.slot === committed.slot) this.spell = null;
  }

  /** One use of the committed technique done; it's used up when it has none left (`refund`: a share of its cost back). */
  private useOne(refund = 0): void {
    const committed = this.committed;
    if (!committed) return;
    committed.usesLeft -= 1;
    if (committed.usesLeft <= 0) this.useUp(refund);
  }

  /** A tap: the committed technique's tap at `angle` (its first use pays for it), or with nothing on the button, an evade. */
  private tap(angle: number): DuelEvent[] {
    const events: DuelEvent[] = [];
    const committed = this.committed;
    if (!committed) return this.evade(angle);
    const tap: TapDef | undefined = this.action.tap;
    if (!tap) return [];
    this.payFirstUse(events);
    // a zone running: taps in it are the same blow again; elsewhere they miss
    if (committed.zone) {
      if (tap.kind === 'blow' && inArc(angle, committed.zone)) this.blow(angle, tap.blow, false, events);
      else events.push({ kind: 'miss' });
      return events;
    }
    if (tap.kind === 'answer') {
      this.useOne(this.answer(angle, tap, events));
      return events;
    }
    if (tap.kind === 'sunder') {
      this.useOne();
      this.sunder(angle, tap, events);
      return events;
    }
    const landed = this.blow(angle, tap.blow, false, events);
    // a zone technique's first blow must land on a zone: then it runs, there
    if (committed.def.uses.kind === 'zone') {
      if (landed) committed.zone = landed;
      else this.useUp();
      return events;
    }
    this.useOne();
    return events;
  }

  /**
   * Sunder at `angle`: magic, it never misses and never crits. Inside a
   * cast's arc it interrupts it, as a blow does. Wherever it came down it
   * breaks what the enemy built there (plate, thorns, armor), and its damage
   * goes straight to the enemy's HP, past its defences.
   */
  private sunder(angle: number, tap: Extract<TapDef, { kind: 'sunder' }>, events: DuelEvent[]): void {
    const cast = this.interruptAt(angle, events);
    const struck = strikeAt(angle, this.enemy.zones);
    const at = struck ? { angle: struck.zone.angle, width: struck.zone.width } : { angle, width: cast?.width ?? SUNDER_MARK };
    const damage = Math.min(tap.damage, this.enemy.health);
    events.push({ kind: 'sunder', arcs: this.enemy.sunder(angle), damage, at });
    this.damageEnemy(damage, events);
  }

  /**
   * The cast whose arc `angle` is in, interrupted (it won't land, and counts
   * as countering the enemy), if there is one. On its ward, still up, the
   * ward breaks instead and the cast goes on; either way the blow lands.
   */
  private interruptAt(angle: number, events: DuelEvent[]): IncomingHit | null {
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
    cast.answered = true;
    this.enemy.countered();
    events.push({ kind: 'interrupt', hit: cast });
    return cast;
  }

  /** Damage to the enemy's HP (never below 0); down to 0, the round is won. */
  private damageEnemy(damage: number, events: DuelEvent[]): void {
    this.enemy.health = Math.max(0, this.enemy.health - damage);
    if (this.enemy.health === 0) events.push(...this.end('won'));
  }

  /**
   * A blow at `angle`: it passes through attacks' arcs (a super-armored
   * one's at the hit's share of its damage) and strikes the zone under it
   * (a crit-only blow misses off a crit band). Inside a cast's arc it
   * interrupts the cast and always lands: off every zone, as a plain blow
   * there (the nearest zone's defences meet it). `built`: how far a charge
   * built, 0 to 1. Returns the zone it landed on, if any (none for a blow
   * that landed only by interrupting).
   */
  private blow(angle: number, blow: BlowDef, charged: boolean, events: DuelEvent[], built = 0): Zone | null {
    const cast = this.interruptAt(angle, events);
    const armored = this.hitAt(angle, 'superArmored');
    const struck = strikeAt(angle, this.enemy.zones);
    if (!struck || (blow.critOnly && !struck.crit)) {
      if (!cast) {
        events.push({ kind: 'miss' });
        return null;
      }
      // interrupting, it lands anyway: shown where it came down, on the cast's arc
      const damage = armored ? Math.round(blow.damage * armored.superArmor) : blow.damage;
      const at = { angle, width: cast.width };
      const nearest = nearestZone(angle, this.enemy.zones);
      if (nearest) this.strikeZone(nearest, angle, damage, false, charged, events, { built, halved: !!armored, at });
      return null;
    }
    const full = struck.crit ? blow.critDamage : blow.damage;
    const damage = armored ? Math.round(full * armored.superArmor) : full;
    return this.strikeZone(struck.zone, angle, damage, struck.crit, charged, events, { built, halved: !!armored });
  }

  /**
   * An evade, on any tap: inside an enemy hit's arc it dodges that hit;
   * outside one (or with none on the ring), a miss. Either way it costs half
   * a bar (`PlayerTuning.evade`).
   */
  private evade(angle: number): DuelEvent[] {
    const events: DuelEvent[] = [];
    this.pay(this.rules.player.evade.atb, events);
    this.answer(angle, EVADE, events);
    return events;
  }

  /** An answer: the attack at `angle` (or every attack) cancelled; casts can't be. Returns the share of its cost that comes back. */
  private answer(angle: number, tap: AnswerTap, events: DuelEvent[]): number {
    const at = this.hitAt(angle);
    const hits = tap.all ? this.hits.filter((hit) => !hit.answered && !hit.landed && !hit.cast) : at ? [at] : [];
    if (hits.length === 0) {
      events.push({ kind: 'miss' });
      return 0;
    }
    for (const hit of hits) hit.answered = true;
    this.enemy.countered();
    const crit = !tap.all && !!at && this.inCritZone(angle, at);
    const refund = tap.refund === 'always' || (tap.refund === 'crit' && crit) ? 1 : tap.refund === 'half' ? 0.5 : 0;
    events.push({ kind: 'answer', hits, crit, refund: refund > 0, look: tap.look });
    if (crit && at) this.stagger(at, events);
    return refund;
  }

  /** A crit on a hit that staggers: the enemy's next action comes later. */
  private stagger(hit: IncomingHit, events: DuelEvent[]): void {
    if (hit.staggerMs <= 0) return;
    this.enemy.staggerFor(hit.staggerMs);
    events.push({ kind: 'stagger', hit, ms: hit.staggerMs });
  }

  private releaseCharge(angle: number): DuelEvent[] {
    const hold = this.hold;
    const built = this.charge ?? 1;
    const events: DuelEvent[] = [];
    // its cost is paid as it goes off (overspent, it still lands, then locks the player out)
    this.payFirstUse(events);
    this.press = null;
    this.useUp();
    if (hold?.kind !== 'charge') return events;
    // exponential: weak if let go early, steep at the end
    const damage = Math.round(hold.damage + (hold.maxDamage - hold.damage) * exponential(built));
    this.blow(angle, { damage, critDamage: damage + hold.critBonus }, true, events, built);
    return events;
  }

  /**
   * A blow on a zone. While the enemy's stance is up it's parried, and
   * the enemy strikes back there (one counter on the ring at a time), unless
   * it's a charge built to the stance's `breakCharge`, which breaks the
   * stance and lands. Otherwise: its damage less any armor where it came down.
   * The zone, or null if it was parried.
   */
  private strikeZone(
    zone: Zone,
    angle: number,
    damage: number,
    crit: boolean,
    charged: boolean,
    events: DuelEvent[],
    { built = 0, halved = false, at }: { built?: number; halved?: boolean; at?: Arc } = {},
  ): Zone | null {
    // `at`: where it's shown, if not on the zone (an interrupting blow off every zone)
    const arc = at ?? (crit ? critArc(zone) : zone);
    // the enemy's defences first: a stance, armor (`effects/`)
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
    const armored = met.armored;
    damage -= armored;
    events.push({ kind: 'strike', crit, damage, arc: { angle: arc.angle, width: arc.width }, charged, halved, armored });
    events.push(...this.enemy.afterStrike(this.clock));
    this.damageEnemy(damage, events);
    return zone;
  }

  /**
   * The soonest unanswered hit on the ring (not hidden: a draw's, a
   * pattern's still to appear) whose arc `angle` is in: one an answer can
   * cancel (any but a cast), only super-armored ones, or only casts.
   */
  private hitAt(angle: number, only: 'answerable' | 'superArmored' | 'cast' = 'answerable'): IncomingHit | null {
    let target: IncomingHit | null = null;
    for (const hit of this.hits) {
      if (hit.answered || hit.landed || this.clock < hit.revealAt) continue;
      // a pattern's arc is only as wide as it has grown
      if (!inArc(angle, { angle: hit.angle, width: grownWidth(hit.width, hit.revealAt, hit.growMs, this.clock) })) continue;
      // a turning cut can't be touched until it has turned
      if (!hit.turned && hit.turnAt !== Infinity) continue;
      if (only === 'answerable' && hit.cast) continue;
      if (only === 'superArmored' && hit.superArmor <= 0) continue;
      if (only === 'cast' && !hit.cast) continue;
      if (!target || hit.landsAt < target.landsAt) target = hit;
    }
    return target;
  }

  /** Whether `angle` is in a hit's crit zone, at the centre of its arc. */
  private inCritZone(angle: number, hit: IncomingHit): boolean {
    return inArc(angle, { angle: hit.angle, width: hit.critWidth });
  }

  // ---- the enemy's blows

  private landHits(events: DuelEvent[]): void {
    let landedAny = false;
    for (const hit of this.hits) {
      if (this.result) return;
      if (hit.landed || this.clock < hit.landsAt) continue;
      // a tap still waiting to be told from a hold goes off before the blow lands
      if (this.press?.mode === 'pending' && !hit.answered) {
        const press = this.press;
        this.press = null;
        events.push(...this.tap(press.angle));
        if (this.result) return;
      }
      hit.landed = true;
      landedAny = true;
      if (!hit.answered) this.takeHit(hit, events);
    }
    if (!landedAny || this.hits.some((hit) => !hit.landed)) return;
    // a stance's counter isn't one of the round's attacks: the stance paces the round itself
    const attacked = this.hits.some((hit) => !hit.counter);
    this.hits = [];
    if (attacked) this.enemy.attackOver(this.clock);
  }

  /**
   * A blow lands: its damage, less armor; guarded, only the guard's share of
   * it (a countering guard strikes back at the nearest zone). Blocked (the
   * button held with nothing on it), none of it: the block pays bars by its
   * damage (and drains as it's held).
   */
  private takeHit(hit: IncomingHit, events: DuelEvent[]): void {
    // a heal: the enemy gets it back, whatever the player's guard
    if (hit.heal > 0) {
      const heal = Math.min(hit.heal, this.rules.enemy.health - this.enemy.health);
      this.enemy.health += heal;
      events.push({ kind: 'enemy-heal', hit, heal });
      return;
    }
    // replating: plate back on one of the enemy's open zones, whatever the player's guard
    if (hit.replate) {
      events.push({ kind: 'replate', hit, arc: this.enemy.replate() });
      return;
    }
    // a cast goes through guards and blocks
    const guard = hit.cast ? null : this.guard;
    const damage = this.hurt(Math.max(0, hit.damage * (guard ? guard.takes : 1) - this.armor), events);
    if (damage > 0) this.lastBlow = damage;
    this.enemy.hitLanded();
    events.push({ kind: 'hurt', hit, damage, blocked: !!guard });
    // a cursing hit puts its curse on: blocked, only if the enemy's curses seep through
    if (hit.curse && (!guard || this.enemy.seeps)) this.curse(hit, hit.curse, events);
    // a block pays for every blow it stops, by its damage: overspent, it drops
    if (guard && this.blocking && this.pay(hit.damage * this.rules.player.block.atbPerDamage, events)) events.push(...this.endHold());
    const zone = guard?.counter ? nearestZone(hit.angle, this.enemy.zones) : null;
    if (zone) this.strikeZone(zone, zone.angle, hit.damage, false, false, events);
  }

  /**
   * A curse lands: its sigil goes on the ring where the hit came down. Sealed
   * seals the slot last used (the first that isn't a spell's, if none has
   * been), taking it off the button if it's there and not mid-use.
   */
  private curse(hit: IncomingHit, kind: CurseKind, events: DuelEvent[]): void {
    const arc = this.enemy.sigil(kind, hit.angle);
    if (!arc) return;
    events.push({ kind: 'curse', hit, curse: kind, arc });
    if (kind !== 'sealed') return;
    this.sealedSlot = this.lastSlot ?? this.loadout.find((t) => !t.cast)?.slot ?? null;
    if (this.sealedSlot !== null && this.committed?.slot === this.sealedSlot && !this.midUse) {
      this.committed = null;
      events.push({ kind: 'uncommit', slot: this.sealedSlot });
    }
  }

  /** Damage to the player: doubled while they're locked out; any at all breaks their spell. Returns what it came to. */
  private hurt(damage: number, events: DuelEvent[]): number {
    const taken = this.atb.locked ? damage * 2 : damage;
    this.health = Math.max(0, this.health - taken);
    if (taken > 0) this.fizzle(events);
    return taken;
  }

  /** The player's spell broken: casting, cast, or on the button, it's gone. */
  private fizzle(events: DuelEvent[]): void {
    const spell = this.spell;
    if (!spell) return;
    this.spell = null;
    if (this.committed?.slot === spell.slot) this.committed = null;
    events.push({ kind: 'fizzle', slot: spell.slot });
  }

  private end(result: DuelResult): DuelEvent[] {
    if (this.result) return [];
    this.result = result;
    this.press = null;
    this.committed = null;
    this.spell = null;
    this.enemy.stop();
    this.hits = [];
    return [{ kind: 'end', result }];
  }
}
