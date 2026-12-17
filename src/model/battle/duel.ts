/**
 * One round's rules, without Phaser. The core: one button, which does what
 * the active on it does (its tap and hold: `model/battle/types.ts`); the
 * player's actives, one on each quadrant, each tapped onto the button and
 * spending from its own gauge once used; and the passives, always on. With nothing on the
 * button, it does nothing. The enemy's side is
 * `Enemy` (`enemy.ts`); the fight around the rounds is `Match` (`match.ts`).
 * The scene feeds this input and time and plays the events it returns.
 */
import { HOLD_MIN_SPEND } from '../../data/battle';
import { Enemy, type EnemyEvent, type EnemySees, type IncomingHit } from './enemy';
import { angleBetween, critArc, exponential, inArc, strikeAt, wrapAngle, type Arc } from './ring';
import {
  LIMB_ORDER,
  type ActionDef,
  type BlowDef,
  type DuelRules,
  type HoldDef,
  type LimbDef,
  type LimbId,
  type PassiveEffect,
  type TapDef,
  type PlacedTechnique,
  type TechniqueDef,
} from './types';

export type { IncomingHit } from './enemy';

/** The action button while it's down. */
export interface Press {
  at: number;
  /** Where the indicator was when it went down. */
  angle: number;
  /**
   * `pending` until it's a tap (on release) or a hold (after `holdMs`);
   * `hold`: the action's hold (a guard or a charge); `held`: a hold that does nothing.
   */
  mode: 'pending' | 'hold' | 'held';
  /** When the hold began, once it has. */
  holdAt: number;
}

/** The active on the button. */
export interface Committed {
  limb: LimbId;
  def: PlacedTechnique;
  /** Taps (or holds) left: 1 for `once`, `count` for `taps`. */
  usesLeft: number;
  /** For `zone` uses: the limb its first blow landed on, once it has. */
  zone: LimbId | null;
}

/** How a technique slot looks. */
export interface SlotView {
  /** A whole use in its gauge, and it can go on the button now. */
  ready: boolean;
  /** On the button. */
  committed: boolean;
  /** Taps left on it, for a technique with several. */
  taps: number;
  /** How far it is from its next use, 1 (none in it) to 0 (a use ready, or full). */
  cooldown: number;
  /** Whole uses in its gauge, and how many it holds (shown as pips when it holds more than one). */
  charges: number;
  maxCharges: number;
}

/** What the button is doing: nothing on it (`idle`), a technique on it, or its hold under way. */
export type ButtonMode = 'idle' | 'guard' | 'charge' | 'technique';

export type DuelResult = 'won' | 'lost' | 'fled';

export type DuelEvent =
  | EnemyEvent
  /**
   * A blow landed on a limb (`charged`: a charge's). `broke`: the enemy
   * techniques it broke, if any. `halved`: it went through a super-armored
   * hit's arc instead of clashing; `armored`: what armor took off.
   */
  | { kind: 'strike'; limb: LimbId; crit: boolean; damage: number; arc: Arc; charged: boolean; broke: string[] | null; halved: boolean; armored: number }
  /** A crit clash or answer on a hit that staggers: the enemy's next attack comes `ms` later. */
  | { kind: 'stagger'; hit: IncomingHit; ms: number }
  /** A turning cut jumped round the ring, from `from` to where it is now. */
  | { kind: 'turn'; hit: IncomingHit; from: number }
  | { kind: 'miss' }
  /**
   * A blow met an attack: it's cancelled, and what the blow didn't cover
   * spilled over as `spill` damage to the player. A `crit` (in its crit zone) spills nothing.
   */
  | { kind: 'clash'; hit: IncomingHit; spill: number; crit: boolean }
  /** An answer: these attacks cancelled. `refund`: its cooldown skipped. `look` is how it's shown. */
  | { kind: 'answer'; hits: IncomingHit[]; crit: boolean; refund: boolean; look: 'parry' | 'evade' | 'sweep' }
  /** An enemy heal landed unanswered: it got `heal` HP back. */
  | { kind: 'enemy-heal'; hit: IncomingHit; heal: number }
  /** A blow landed on the player: `damage` taken, after a guard (`blocked`) and armor. */
  | { kind: 'hurt'; hit: IncomingHit; damage: number; blocked: boolean }
  /** A guard raised (`counter`: it strikes back). */
  | { kind: 'guard'; counter: boolean }
  /** A guard held as long as it can be: down, and cooling. */
  | { kind: 'guard-end' }
  | { kind: 'charge' }
  /** A sprint started, and ended with its gauge run dry (not when let go). */
  | { kind: 'sprint' }
  | { kind: 'sprint-end' }
  /** The button pressed with nothing on it. */
  | { kind: 'empty' }
  /** Holding the button, the indicator came over thorns. */
  | { kind: 'thorns' }
  /** A technique took over the button. `switchedFrom` is the one it replaced. */
  | { kind: 'commit'; limb: LimbId; name: string; switchedFrom: LimbId | null }
  /** The technique on the button was tapped again: taken off, nothing used. */
  | { kind: 'uncommit'; limb: LimbId }
  /** A `zone` technique ended: the indicator left its limb's zone. */
  | { kind: 'zone-end'; limb: LimbId }
  /** The round is over: `won` (the enemy down), `lost` (the player down) or `fled`. */
  | { kind: 'end'; result: DuelResult };

export interface DuelSetup {
  /** The player's HP going in; full if left out. */
  health?: number;
  /** `you`: the player ambushed them (their actives start cooling, the player's ready). `them`: they attack at once. */
  ambush?: 'you' | 'them';
}

/** How many uses an active's gauge holds. */
export const chargesOf = (technique: TechniqueDef): number => technique.charges ?? 1;

/** Slack for adding up refills frame by frame. */
const EPSILON = 1e-6;

/** Every passive effect of a kind, in the loadout. */
const effectsOf = <K extends PassiveEffect['kind']>(rules: DuelRules, kind: K): Extract<PassiveEffect, { kind: K }>[] =>
  rules.passives.flatMap((p) => (p.effect.kind === kind ? [p.effect as Extract<PassiveEffect, { kind: K }>] : []));

export class Duel {
  clock = 0;
  /** The indicator's angle on the ring. */
  indicator = 0;
  /** The player's HP. Down at 0. */
  health: number;
  /** What's in each active's gauge, by its limb, in uses (`TechniqueDef.charges`); not a sprint's. */
  readonly stock: Partial<Record<LimbId, number>> = {};
  /** What's left in each gauge (actives with `gauge` uses, like Sprint), by its limb, in ms of holding. */
  readonly gauge: Partial<Record<LimbId, number>> = {};
  press: Press | null = null;
  /** Holding the button over thorns, last frame: the event is sent as it comes over them. */
  private inThorns = false;
  /** What the enemy sees of the player, brought up to date each frame. */
  private readonly sees: EnemySees = { indicator: 0, holding: false, health: 1 };
  committed: Committed | null = null;

  readonly enemy: Enemy;
  /** Enemy hits on the ring. */
  hits: IncomingHit[] = [];

  result: DuelResult | null = null;
  /** The last blow that hurt the player. */
  lastBlow = 0;

  /** The enemy's limbs as this round plays them: crit bands widened by focus. */
  readonly limbs: Record<LimbId, LimbDef>;
  private readonly limbList: (LimbDef & { id: LimbId })[];
  /** What the passives add up to. */
  private readonly armor: number;
  /** Refill times, multiplied (Quick Hands). */
  private readonly refillScale: number;

  constructor(
    readonly rules: DuelRules,
    setup: DuelSetup = {},
    random: () => number = Math.random,
  ) {
    const { player } = rules;
    this.health = setup.health !== undefined && setup.health > 0 ? Math.min(setup.health, player.health) : player.health;
    this.armor = effectsOf(rules, 'armor').reduce((sum, e) => sum + e.reduction, 0);
    this.refillScale = effectsOf(rules, 'cooldown').reduce((m, e) => m * e.multiplier, 1);
    // every active starts the round with its gauge empty, unless the player ambushed the enemy: then it's full
    // (a sprint's gauge starts at its `startMs` instead, full if it has none, and full in an ambush)
    for (const technique of rules.techniques) {
      this.stock[technique.limb] = setup.ambush === 'you' ? chargesOf(technique) : 0;
      if (technique.uses.kind === 'gauge') this.gauge[technique.limb] = setup.ambush === 'you' ? technique.uses.ms : (technique.uses.startMs ?? technique.uses.ms);
    }
    const focus = effectsOf(rules, 'focus').reduce((m, e) => m * e.multiplier, 1);
    this.limbs = Object.fromEntries(
      LIMB_ORDER.map((id) => {
        const limb = rules.limbs[id];
        return [id, { ...limb, critWidth: Math.min(limb.width, limb.critWidth * focus) }];
      }),
    ) as Record<LimbId, LimbDef>;
    this.limbList = LIMB_ORDER.map((id) => ({ id, ...this.limbs[id] }));
    this.enemy = new Enemy(rules.enemy, rules.enemyTechniques, rules.limbs, player.attackCritWidth, random, {
      ambushed: setup.ambush === 'you',
      attacksAtOnce: setup.ambush === 'them',
      critScale: focus,
    }, rules.enemyTechniqueIds);
  }

  // ---- what the view asks

  /** The player's actives this round. */
  get loadout(): PlacedTechnique[] {
    return this.rules.techniques;
  }

  technique(limb: LimbId): PlacedTechnique | undefined {
    return this.rules.techniques.find((t) => t.limb === limb);
  }

  /** What the button does now: the committed technique, or nothing. */
  get action(): ActionDef | null {
    return this.committed?.def ?? null;
  }

  /** The hold under way (a guard or a charge), if the button is held as one. */
  private get hold(): HoldDef | null {
    return this.press?.mode === 'hold' ? (this.action?.hold ?? null) : null;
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

  /** How fast the indicator goes: the action's speed; a charge speeds it up as it builds; a zone slows it; a sprint speeds it up. */
  get indicatorSpeed(): number {
    const base = this.rules.player.indicatorSpeed;
    const uses = this.committed?.def.uses;
    if (uses?.kind === 'zone' && this.committed?.zone) return uses.indicatorSpeed;
    const hold = this.hold;
    if (hold?.kind === 'sprint') return hold.indicatorSpeed;
    const charge = this.charge;
    if (hold?.kind === 'charge' && charge !== null) return base + (hold.maxIndicatorSpeed - base) * exponential(charge);
    return this.action?.indicatorSpeed ?? base;
  }

  /** A whole use in its gauge (a sprint: some left in it). */
  isReady(limb: LimbId): boolean {
    const def = this.technique(limb);
    if (!def) return false;
    if (def.uses.kind === 'gauge') return (this.gauge[limb] ?? 0) > 0;
    return (this.stock[limb] ?? 0) >= 1 - EPSILON;
  }

  /** How far a slot is from its next use, 0 to 1 (a sprint: how much of its gauge is spent). */
  cooldown(limb: LimbId): number {
    const def = this.technique(limb);
    if (!def) return 0;
    if (def.uses.kind === 'gauge') return 1 - (this.gauge[limb] ?? 0) / def.uses.ms;
    const stock = this.stock[limb] ?? 0;
    return stock >= 1 - EPSILON ? 0 : 1 - stock;
  }

  /** Whole uses in a slot's gauge. */
  charges(limb: LimbId): number {
    return Math.floor((this.stock[limb] ?? 0) + EPSILON);
  }

  /** The committed technique is mid-use: a hold under way, or a zone running. It can't be swapped then. */
  private get midUse(): boolean {
    return this.press?.mode === 'hold' || !!this.committed?.zone;
  }

  /** In the loadout, off cooldown, not already on the button, and nothing mid-use. */
  canCommit(limb: LimbId): boolean {
    if (this.result || this.midUse || this.committed?.limb === limb) return false;
    return !!this.technique(limb) && this.isReady(limb);
  }

  /** How a slot looks now. */
  slotView(limb: LimbId): SlotView {
    const committed = this.committed?.limb === limb ? this.committed : null;
    return {
      ready: this.canCommit(limb),
      committed: !!committed,
      taps: committed && committed.def.uses.kind === 'taps' ? committed.usesLeft : 0,
      cooldown: this.cooldown(limb),
      charges: this.charges(limb),
      maxCharges: (() => {
        const def = this.technique(limb);
        return def && def.uses.kind !== 'gauge' ? chargesOf(def) : 0;
      })(),
    };
  }

  /** What the button is doing now. */
  get buttonMode(): ButtonMode {
    if (this.guarding) return 'guard';
    if (this.charge !== null) return 'charge';
    return this.committed ? 'technique' : 'idle';
  }

  isWarded(limb: LimbId): boolean {
    return this.enemy.isWarded(limb);
  }

  // ---- input

  /** The action button went down, with the indicator at `angle`. */
  pressButton(angle: number): DuelEvent[] {
    if (this.result || this.press) return [];
    const action = this.action;
    if (!action) return [{ kind: 'empty' }];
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
    // a guard is used up when it's let go, spending what it was held for
    const spend = this.holdSpend();
    this.press = null;
    if (hold?.kind === 'guard') this.useUp(false, spend);
    return [];
  }

  /**
   * A technique slot was tapped: it goes on the button if it's ready
   * (switching drops the one there, unused), or comes off if it's already
   * there. Not while the one on the button is mid-use.
   */
  tapSlot(limb: LimbId): DuelEvent[] {
    if (this.result) return [];
    if (this.committed?.limb === limb) {
      if (this.midUse) return [];
      this.committed = null;
      return [{ kind: 'uncommit', limb }];
    }
    const def = this.technique(limb);
    if (!def || !this.canCommit(limb)) return [];
    const switchedFrom = this.committed?.limb ?? null;
    this.committed = { limb, def, usesLeft: def.uses.kind === 'taps' ? def.uses.count : 1, zone: null };
    return [{ kind: 'commit', limb, name: def.name, switchedFrom }];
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

    this.updateZone(events);
    this.updateTurns(events);
    this.updateGauges(ms, events);
    this.refill(ms);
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

  /**
   * Gauges: a sprint drains its own; every other refills. One run dry while
   * sprinting ends the sprint (the button stays held, doing nothing).
   */
  private updateGauges(ms: number, events: DuelEvent[]): void {
    for (const technique of this.rules.techniques) {
      const { uses, limb } = technique;
      if (uses.kind !== 'gauge') continue;
      const left = this.gauge[limb] ?? 0;
      if (this.sprinting && this.committed?.limb === limb) {
        this.gauge[limb] = Math.max(0, left - ms);
        if (this.gauge[limb] === 0 && this.press) {
          this.press.mode = 'held';
          events.push({ kind: 'sprint-end' });
        }
      } else {
        this.gauge[limb] = Math.min(uses.ms, left + (ms * uses.ms) / uses.refillMs);
      }
    }
  }

  /** Every active's gauge refills (a sprint's has its own, above), up to what it holds. */
  private refill(ms: number): void {
    for (const technique of this.rules.techniques) {
      if (technique.uses.kind === 'gauge') continue;
      const { limb } = technique;
      const max = chargesOf(technique);
      const time = technique.refillMs * this.refillScale;
      this.stock[limb] = time <= 0 ? max : Math.min(max, (this.stock[limb] ?? 0) + ms / time);
    }
  }

  /**
   * What the hold under way spends: its share of a whole use, held for its
   * guard's `maxMs` or its charge's `chargeMs`, at least `HOLD_MIN_SPEND`.
   */
  private holdSpend(): number {
    const hold = this.hold;
    const press = this.press;
    if (!hold || !press || hold.kind === 'sprint') return 1;
    const full = hold.kind === 'guard' ? hold.maxMs : hold.chargeMs;
    const share = full > 0 ? (this.clock - press.holdAt) / full : 1;
    return Math.min(1, Math.max(HOLD_MIN_SPEND, share));
  }

  /** A zone technique ends when the indicator leaves its limb's zone. */
  private updateZone(events: DuelEvent[]): void {
    const committed = this.committed;
    if (!committed?.zone || inArc(this.indicator, this.limbs[committed.zone])) return;
    this.useUp();
    events.push({ kind: 'zone-end', limb: committed.limb });
  }

  private updatePress(seconds: number, events: DuelEvent[]): void {
    const press = this.press;
    if (!press) return;
    // held long enough: the action's hold, if it has one
    if (press.mode === 'pending' && this.clock - press.at >= this.rules.player.holdMs) {
      if (this.action?.hold) events.push(...this.startHold());
      else press.mode = 'held';
    }
    if (press.mode === 'pending') return;
    // thorns hurt while the button is held (a guard or a charge) with the indicator over them
    const thorns = press.mode === 'hold' ? this.enemy.thornsAt(this.indicator) : 0;
    if (thorns > 0) {
      this.hurt(thorns * seconds);
      if (!this.inThorns) events.push({ kind: 'thorns' });
    }
    this.inThorns = thorns > 0;
    // a guard drops once it's been up as long as it can be
    const guard = this.guard;
    if (guard && this.clock - press.holdAt >= guard.maxMs) {
      press.mode = 'held';
      this.useUp(false, 1);
      events.push({ kind: 'guard-end' });
    }
  }

  /** The action's hold begins: a guard or a charge. */
  private startHold(): DuelEvent[] {
    const press = this.press;
    const hold = this.action?.hold;
    if (!press || !hold) return [];
    // a sprint with nothing left in its gauge does nothing
    if (hold.kind === 'sprint' && this.committed && (this.gauge[this.committed.limb] ?? 0) <= 0) {
      press.mode = 'held';
      return [];
    }
    press.mode = 'hold';
    press.holdAt = this.clock;
    this.inThorns = false;
    if (hold.kind === 'guard') return [{ kind: 'guard', counter: hold.counter }];
    return [{ kind: hold.kind }];
  }

  // ---- the player's taps and holds

  /**
   * The committed technique is spent: off the button, `spend` of a use out
   * of its gauge (a hold's share), or nothing if it was `refund`ed.
   */
  private useUp(refund = false, spend = 1): void {
    const committed = this.committed;
    if (!committed) return;
    this.committed = null;
    // a refund, a sprint (its own gauge), or one that refills at once spends nothing
    if (refund || committed.def.uses.kind === 'gauge' || committed.def.refillMs <= 0) return;
    this.stock[committed.limb] = Math.max(0, (this.stock[committed.limb] ?? 0) - spend);
  }

  /** One use of the committed technique done; it's spent when it has none left. */
  private useOne(refund = false): void {
    const committed = this.committed;
    if (!committed) return;
    committed.usesLeft -= 1;
    if (committed.usesLeft <= 0) this.useUp(refund);
  }

  /** A tap: the committed technique's tap at `angle`. */
  private tap(angle: number): DuelEvent[] {
    const events: DuelEvent[] = [];
    const committed = this.committed;
    const tap: TapDef | undefined = this.action?.tap;
    if (!committed || !tap) return [];
    // a zone running: taps in it are the same blow again; elsewhere they miss
    if (committed.zone) {
      if (tap.kind === 'blow' && inArc(angle, this.limbs[committed.zone])) this.blow(angle, tap.blow, false, events);
      else events.push({ kind: 'miss' });
      return events;
    }
    if (tap.kind === 'answer') {
      this.useOne(this.answer(angle, tap, events));
      return events;
    }
    const landed = this.blow(angle, tap.blow, false, events);
    // a zone technique's first blow must land on a limb: then it runs, there
    if (committed.def.uses.kind === 'zone') {
      if (landed) committed.zone = landed;
      else this.useUp();
      return events;
    }
    this.useOne();
    return events;
  }

  /**
   * A blow at `angle`: into an attack's arc it clashes (unless it passes
   * through, `clashFactor` 0); into a super-armored one it can't, and goes
   * through to the limb at the hit's share of its damage; else on a limb it
   * strikes (a crit-only blow misses off a crit band). `built`: how far a
   * charge built, 0 to 1. Returns the limb it landed on, if any.
   */
  private blow(angle: number, blow: BlowDef, charged: boolean, events: DuelEvent[], built = 0): LimbId | null {
    const clashes = blow.clashFactor > 0;
    const hit = clashes ? this.hitAt(angle, false) : null;
    if (hit) {
      this.clash(hit, angle, blow.damage, blow.clashFactor, events);
      return null;
    }
    const armored = clashes ? this.hitAt(angle, true) : null;
    const struck = strikeAt(angle, this.limbList);
    if (!struck || (blow.critOnly && !struck.crit)) {
      events.push({ kind: 'miss' });
      return null;
    }
    const full = struck.crit ? blow.critDamage : blow.damage;
    const damage = armored ? Math.round(full * armored.superArmor) : full;
    return this.strikeLimb(struck.zone.id, damage, struck.crit, charged, events, { breakMultiplier: blow.breakMultiplier ?? 1, built, halved: !!armored });
  }

  /**
   * A blow meets an attack: it's cancelled, and what's left of it, its damage
   * less `factor` × the blow's (and armor), spills over onto the player. In
   * the attack's crit zone, nothing spills.
   */
  private clash(hit: IncomingHit, angle: number, blow: number, factor: number, events: DuelEvent[]): void {
    hit.answered = true;
    const crit = this.inCritZone(angle, hit);
    const spill = crit ? 0 : Math.max(0, hit.damage - factor * blow - this.armor);
    events.push({ kind: 'clash', hit, spill, crit });
    this.enemy.countered();
    if (crit) this.stagger(hit, events);
    if (spill > 0) {
      this.lastBlow = spill;
      this.hurt(spill);
    }
  }

  /** An answer: the attack at `angle` (or every attack) cancelled. Returns whether its cooldown is skipped. */
  private answer(angle: number, tap: Extract<TapDef, { kind: 'answer' }>, events: DuelEvent[]): boolean {
    const at = this.hitAt(angle);
    const hits = tap.all ? this.hits.filter((hit) => !hit.answered && !hit.landed) : at ? [at] : [];
    if (hits.length === 0) {
      events.push({ kind: 'miss' });
      return false;
    }
    for (const hit of hits) hit.answered = true;
    this.enemy.countered();
    const crit = !tap.all && !!at && this.inCritZone(angle, at);
    const refund = tap.refund === 'always' || (tap.refund === 'crit' && crit);
    events.push({ kind: 'answer', hits, crit, refund, look: tap.look });
    if (crit && at) this.stagger(at, events);
    return refund;
  }

  /** A crit on a hit that staggers: the enemy's next attack comes later. */
  private stagger(hit: IncomingHit, events: DuelEvent[]): void {
    if (hit.staggerMs <= 0) return;
    this.enemy.staggerFor(hit.staggerMs);
    events.push({ kind: 'stagger', hit, ms: hit.staggerMs });
  }

  private releaseCharge(angle: number): DuelEvent[] {
    const hold = this.hold;
    const built = this.charge ?? 1;
    const spend = this.holdSpend();
    this.press = null;
    this.useUp(false, spend);
    if (hold?.kind !== 'charge') return [];
    // exponential: weak if let go early, steep at the end
    const damage = Math.round(hold.damage + (hold.maxDamage - hold.damage) * exponential(built));
    const events: DuelEvent[] = [];
    this.blow(angle, { damage, critDamage: damage + hold.critBonus, clashFactor: hold.clashFactor }, true, events, built);
    return events;
  }

  /**
   * A blow on a limb. While the enemy's stance is up it's parried, and the
   * enemy strikes back there (one counter on the ring at a time), unless it's
   * a charge built to the stance's `breakCharge`, which breaks the stance and
   * lands. Otherwise: its damage less any armor on the limb, toward HP and
   * toward breaking the limb (`breakMultiplier` times over). The limb, or
   * null if it's warded, parried or caught.
   */
  private strikeLimb(
    limb: LimbId,
    damage: number,
    crit: boolean,
    charged: boolean,
    events: DuelEvent[],
    { breakMultiplier = 1, built = 0, halved = false }: { breakMultiplier?: number; built?: number; halved?: boolean } = {},
  ): LimbId | null {
    const zone = this.limbList.find((l) => l.id === limb)!;
    const arc = crit ? critArc(zone) : zone;
    // the enemy's defences first: a stance, a read, a ward, armor (`effects/`)
    const met = this.enemy.meetBlow({
      limb,
      arc,
      damage,
      charged,
      built,
      counterOnRing: this.hits.some((hit) => hit.counter && !hit.landed && !hit.answered),
      clock: this.clock,
    });
    for (const event of met.events) {
      events.push(event);
      if (event.kind === 'hits') this.hits.push(...event.hits);
      if (event.kind === 'caught') this.setBack(event.delayMs);
    }
    if (met.stopped) return null;
    const armored = met.armored;
    damage -= armored;
    const broke = this.enemy.damageLimb(limb, damage * breakMultiplier);
    events.push({ kind: 'strike', limb, crit, damage, arc, charged, broke, halved, armored });
    events.push(...this.enemy.afterStrike(this.clock, broke ? { limb, names: broke } : null));
    this.enemy.health = Math.max(0, this.enemy.health - damage);
    if (this.enemy.health === 0) events.push(...this.end('won'));
    return limb;
  }

  /**
   * A read caught a blow: every active refilling, and the one on the button,
   * loses `ms` of refilling from its gauge (a full one not on the button keeps it).
   */
  private setBack(ms: number): void {
    for (const technique of this.rules.techniques) {
      if (technique.uses.kind === 'gauge') continue;
      const { limb } = technique;
      const stock = this.stock[limb] ?? 0;
      const full = stock >= chargesOf(technique) - EPSILON;
      if (full && this.committed?.limb !== limb) continue;
      const time = technique.refillMs * this.refillScale;
      this.stock[limb] = time <= 0 ? stock : Math.max(0, stock - ms / time);
    }
  }

  /**
   * The soonest unanswered hit whose arc `angle` is in: of any kind, or only
   * super-armored ones (`superArmor` true) or only ones that can be clashed (false).
   */
  private hitAt(angle: number, superArmor?: boolean): IncomingHit | null {
    let target: IncomingHit | null = null;
    for (const hit of this.hits) {
      if (hit.answered || hit.landed || !inArc(angle, hit)) continue;
      // a turning cut can't be touched until it has turned
      if (!hit.turned && hit.turnAt !== Infinity) continue;
      if (superArmor !== undefined && superArmor !== (hit.superArmor > 0)) continue;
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
   * it (a countering guard strikes back).
   */
  private takeHit(hit: IncomingHit, events: DuelEvent[]): void {
    // a heal: the enemy gets it back, whatever the player's guard
    if (hit.heal > 0) {
      const heal = Math.min(hit.heal, this.rules.enemy.health - this.enemy.health);
      this.enemy.health += heal;
      events.push({ kind: 'enemy-heal', hit, heal });
      return;
    }
    const guard = this.guard;
    const damage = Math.max(0, hit.damage * (guard ? guard.takes : 1) - this.armor);
    if (damage > 0) this.lastBlow = damage;
    this.hurt(damage);
    this.enemy.hitLanded();
    events.push({ kind: 'hurt', hit, damage, blocked: !!guard });
    if (guard?.counter) this.strikeLimb(this.nearestLimb(hit.angle), hit.damage, false, false, events);
  }

  /** The enemy limb whose zone is nearest an angle on the ring. */
  private nearestLimb(angle: number): LimbId {
    let nearest = this.limbList[0];
    for (const limb of this.limbList) if (angleBetween(angle, limb.angle) < angleBetween(angle, nearest.angle)) nearest = limb;
    return nearest.id;
  }

  private hurt(damage: number): void {
    this.health = Math.max(0, this.health - damage);
  }

  private end(result: DuelResult): DuelEvent[] {
    if (this.result) return [];
    this.result = result;
    this.press = null;
    this.committed = null;
    this.enemy.stop();
    this.hits = [];
    return [{ kind: 'end', result }];
  }
}
