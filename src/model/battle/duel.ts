/**
 * One duel's rules, without Phaser. The core: one button (its action is a tap
 * and a hold: the base action strikes or clashes, and guards), the ATB gauge
 * (stamina, into debt: exhausted), the Skill timer that enables techniques,
 * and shattering them to heal. Techniques are actions too, defined in the
 * same shape (`model/battle/types.ts`): committed, theirs replace the base
 * action's for their uses. The enemy's side is `Enemy` (`enemy.ts`). The
 * scene feeds this input and time and plays the events it returns.
 */
import { Enemy, type EnemyEvent, type IncomingHit } from './enemy';
import { angleBetween, critArc, exponential, inArc, strikeAt, wrapAngle, type Arc } from './ring';
import { refillStamina } from './vitals';
import {
  LIMB_ORDER,
  type ActionDef,
  type BlowDef,
  type DuelRules,
  type HoldDef,
  type LimbDef,
  type LimbId,
  type TapDef,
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
}

/** A technique slot being held: a tap (enable, commit, unselect), or toward shattering it. */
export interface HeldSlot {
  limb: LimbId;
  at: number;
  /** It was enabled when it went down: holding it shatters it. */
  wasEnabled: boolean;
}

/** The technique on the button. */
export interface Committed {
  limb: LimbId;
  def: TechniqueDef;
  /** Taps (or holds) left: 1 for `once`, `count` for `taps`. */
  usesLeft: number;
  /** For `zone` uses: the limb its first blow landed on, once it has. */
  zone: LimbId | null;
}

/** How a technique slot looks. */
export interface SlotView {
  enabled: boolean;
  /** Not enabled, and a Skill unlock is ready for it. */
  enableable: boolean;
  /** Enabled, and committing it is possible now. */
  ready: boolean;
  /** On the button. */
  committed: boolean;
  /** Taps left on it, for a technique with several. */
  taps: number;
  /** How far a hold on it has gone toward shattering it, 0 to 1. */
  shatter: number;
}

/** What the button is doing. */
export type ButtonMode = 'strike' | 'guard' | 'charge' | 'technique';

export type DuelResult = 'won' | 'lost' | 'fled';

export type DuelEvent =
  | EnemyEvent
  /**
   * A blow landed on a limb (`charged`: a charge's). `broke` is the enemy
   * technique it broke, if any. `halved`: it went through a super-armored
   * hit's arc instead of clashing; `armored`: what armor took off.
   */
  | { kind: 'strike'; limb: LimbId; crit: boolean; damage: number; arc: Arc; charged: boolean; broke: string | null; halved: boolean; armored: number }
  /** A blow on a warded limb: nothing. */
  | { kind: 'warded'; limb: LimbId; arc: Arc }
  /** A blow on a limb while the enemy's stance is up: parried, nothing (its counter comes in a `hits` event). */
  | { kind: 'parried'; limb: LimbId; arc: Arc }
  | { kind: 'miss' }
  /**
   * A blow met an attack: it's cancelled, and what the blow didn't cover
   * spilled over as `spill` stamina. A `crit` (in its crit zone) spills nothing.
   */
  | { kind: 'clash'; hit: IncomingHit; spill: number; crit: boolean }
  /** An answer: these attacks cancelled. `refund`: stamina given back. `look` is how it's shown. */
  | { kind: 'answer'; hits: IncomingHit[]; crit: boolean; refund: number; look: 'parry' | 'evade' | 'sweep' }
  /** A blow landed on the player. Guarded, it cost `stamina` instead of HP (`damage` 0). */
  | { kind: 'hurt'; hit: IncomingHit; damage: number; blocked: boolean; stamina: number; exhausted: boolean }
  /** A guard raised (`counter`: it strikes back). */
  | { kind: 'guard'; counter: boolean }
  | { kind: 'charge' }
  /** Stamina went below zero: exhausted until it climbs back. */
  | { kind: 'exhausted' }
  /** A tap or hold that can't go off: exhausted. */
  | { kind: 'short' }
  /** Holding the button with thorns online. */
  | { kind: 'thorns' }
  | { kind: 'enemy-broken'; limb: LimbId; name: string }
  /** The Skill timer filled: a technique can be enabled. */
  | { kind: 'skill-ready' }
  | { kind: 'enabled'; limb: LimbId }
  | { kind: 'shatter'; limb: LimbId; healed: number }
  /** A technique took over the button (paid for now). `switchedFrom` is the one it replaced. */
  | { kind: 'commit'; limb: LimbId; name: string; switchedFrom: LimbId | null }
  /** The committed technique was tapped again: unselected, with nothing refunded. */
  | { kind: 'uncommit'; limb: LimbId }
  /** A `zone` technique ended: the indicator left its limb's zone. */
  | { kind: 'zone-end'; limb: LimbId }
  | { kind: 'end'; result: DuelResult };

export interface DuelSetup {
  /** The player's HP going in; full if left out. */
  health?: number;
  /** `you`: the player ambushed them (a Skill unlock ready at once). `them`: they attack at once. */
  ambush?: 'you' | 'them';
}

export class Duel {
  clock = 0;
  /** The indicator's angle on the ring. */
  indicator = 0;
  /** The player's HP. Down at 0. */
  health: number;
  stamina: number;
  private lastSpentAt = -Infinity;
  /** The Skill timer, in ms: it fills with time and good plays, up to `fillMs`. */
  skill = 0;
  /** Whether `skill-ready` has been reported for the current unlock. */
  private skillReported = false;
  /** One per technique in the loadout, by its limb: whether it's enabled. */
  readonly enabled: Partial<Record<LimbId, boolean>> = {};
  press: Press | null = null;
  committed: Committed | null = null;
  /** The last stamina paid, so the gauge can show what it took. */
  payment: { id: number; from: number; to: number } | null = null;
  heldSlot: HeldSlot | null = null;

  readonly enemy: Enemy;
  /** Enemy hits on the ring. */
  hits: IncomingHit[] = [];

  result: DuelResult | null = null;
  /** The last blow that hurt the player, for injuries in the royale. */
  lastBlow = 0;
  private nextPaymentId = 0;
  private readonly limbList: (LimbDef & { id: LimbId })[];

  constructor(
    readonly rules: DuelRules,
    setup: DuelSetup = {},
    random: () => number = Math.random,
  ) {
    const { player } = rules;
    this.health = setup.health !== undefined && setup.health > 0 ? Math.min(setup.health, player.health) : player.health;
    this.stamina = player.stamina.start;
    this.skill = setup.ambush === 'you' ? player.skill.fillMs : 0;
    for (const technique of rules.techniques) this.enabled[technique.limb] = false;
    this.limbList = LIMB_ORDER.map((id) => ({ id, ...rules.limbs[id] }));
    this.enemy = new Enemy(rules.enemy, rules.limbs, player.attackCritWidth, random, setup.ambush === 'them');
  }

  // ---- what the view asks

  /** The player's loadout. */
  get loadout(): TechniqueDef[] {
    return this.rules.techniques;
  }

  technique(limb: LimbId): TechniqueDef | undefined {
    return this.rules.techniques.find((t) => t.limb === limb);
  }

  /** What the button does now: the committed technique, or the base action. */
  get action(): ActionDef {
    return this.committed?.def ?? this.rules.player.action;
  }

  /** The hold under way (a guard or a charge), if the button is held as one. */
  private get hold(): HoldDef | null {
    return this.press?.mode === 'hold' ? (this.action.hold ?? null) : null;
  }

  /** The guard held up, if any: a block, or a technique's. */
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
    return Math.min(1, (this.clock - this.press.at) / hold.chargeMs);
  }

  /** How fast the indicator goes: the action's speed; a charge speeds it up as it builds; a zone slows it. */
  get indicatorSpeed(): number {
    const base = this.rules.player.indicatorSpeed;
    const uses = this.committed?.def.uses;
    if (uses?.kind === 'zone' && this.committed?.zone) return uses.indicatorSpeed;
    const hold = this.hold;
    const charge = this.charge;
    if (hold?.kind === 'charge' && charge !== null) return base + (hold.maxIndicatorSpeed - base) * exponential(charge);
    return this.action.indicatorSpeed ?? base;
  }

  /** Stamina below zero: blows land harder, and nothing new can be started until it climbs back. */
  get exhausted(): boolean {
    return this.stamina < 0;
  }

  /** How full the Skill timer is, 0 to 1. */
  get skillProgress(): number {
    return Math.min(1, this.skill / this.rules.player.skill.fillMs);
  }

  /** Full: a technique can be enabled. */
  get skillReady(): boolean {
    return this.skillProgress >= 1;
  }

  isEnabled(limb: LimbId): boolean {
    return !!this.enabled[limb];
  }

  canEnable(limb: LimbId): boolean {
    return !this.result && limb in this.enabled && !this.isEnabled(limb) && this.skillReady;
  }

  /** The committed technique is mid-use: a hold under way, or a zone running. It can't be swapped then. */
  private get midUse(): boolean {
    return this.press?.mode === 'hold' || !!this.committed?.zone;
  }

  /** Enabled, not already on the button, nothing mid-use, and not exhausted. */
  canCommit(limb: LimbId): boolean {
    if (this.result || this.exhausted || this.midUse || this.committed?.limb === limb) return false;
    return this.isEnabled(limb);
  }

  /** How a slot looks now. */
  slotView(limb: LimbId): SlotView {
    const committed = this.committed?.limb === limb ? this.committed : null;
    const held = this.heldSlot;
    const shattering = held && held.wasEnabled && held.limb === limb;
    return {
      enabled: this.isEnabled(limb),
      enableable: this.canEnable(limb),
      ready: this.canCommit(limb),
      committed: !!committed,
      taps: committed && committed.def.uses.kind === 'taps' ? committed.usesLeft : 0,
      shatter: shattering ? Math.min(1, (this.clock - held.at) / this.rules.player.shatter.holdMs) : 0,
    };
  }

  /** What the button is doing now. */
  get buttonMode(): ButtonMode {
    if (this.guarding) return 'guard';
    if (this.charge !== null) return 'charge';
    return this.committed ? 'technique' : 'strike';
  }

  isWarded(limb: LimbId): boolean {
    return this.enemy.isWarded(limb);
  }

  // ---- input

  /** The action button went down, with the indicator at `angle`. */
  pressButton(angle: number): DuelEvent[] {
    if (this.result || this.press) return [];
    this.press = { at: this.clock, angle, mode: 'pending' };
    const action = this.action;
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
    // a technique's guard is used up when it's let go
    if (hold?.kind === 'guard' && this.committed) this.useUp();
    return [];
  }

  /** A technique slot went down. */
  pressSlot(limb: LimbId): DuelEvent[] {
    if (this.result || this.heldSlot || !(limb in this.enabled)) return [];
    this.heldSlot = { limb, at: this.clock, wasEnabled: this.isEnabled(limb) };
    return [];
  }

  /**
   * The held slot was let go. A quick tap enables a technique (with a Skill
   * unlock ready), commits an enabled one (paying its cost, into debt if need
   * be), or unselects it if it's on the button (refunding nothing). Switching
   * drops the one on the button. Not while the one on the button is mid-use.
   */
  releaseSlot(): DuelEvent[] {
    const held = this.heldSlot;
    this.heldSlot = null;
    if (!held || this.result || this.clock - held.at >= this.rules.player.holdMs) return [];
    const { limb } = held;
    if (this.committed?.limb === limb) {
      if (this.midUse) return [];
      this.committed = null;
      return [{ kind: 'uncommit', limb }];
    }
    if (!held.wasEnabled) {
      if (!this.canEnable(limb)) return [];
      this.enabled[limb] = true;
      this.skill = 0;
      this.skillReported = false;
      return [{ kind: 'enabled', limb }];
    }
    const def = this.technique(limb);
    if (!def || !this.canCommit(limb)) return [];
    const switchedFrom = this.committed?.limb ?? null;
    this.committed = { limb, def, usesLeft: def.uses.kind === 'taps' ? def.uses.count : 1, zone: null };
    const events: DuelEvent[] = [{ kind: 'commit', limb, name: def.name, switchedFrom }];
    this.spend(def.cost, events);
    return events;
  }

  flee(): DuelEvent[] {
    if (this.result) return [];
    return this.end('fled');
  }

  // ---- time

  /** Advances the duel by `ms` of battle time. */
  tick(ms: number): DuelEvent[] {
    if (this.result) return [];
    const events: DuelEvent[] = [];
    const seconds = ms / 1000;
    this.clock += ms;
    this.indicator = wrapAngle(this.indicator + this.indicatorSpeed * seconds);

    this.updateZone(events);
    this.updatePress(seconds, events);
    this.updateStamina(seconds);
    this.updateSkill(ms, events);
    this.updateShatter(events);
    const enemyEvents = this.enemy.update(this.clock, ms, this.hits.length === 0);
    for (const event of enemyEvents) if (event.kind === 'hits') this.hits.push(...event.hits);
    events.push(...enemyEvents);
    this.landHits(events);
    if (this.result) return events;

    if (this.health <= 0) events.push(...this.end('lost'));
    return events;
  }

  /** A zone technique ends when the indicator leaves its limb's zone. */
  private updateZone(events: DuelEvent[]): void {
    const committed = this.committed;
    if (!committed?.zone || inArc(this.indicator, this.rules.limbs[committed.zone])) return;
    this.committed = null;
    events.push({ kind: 'zone-end', limb: committed.limb });
  }

  private updatePress(seconds: number, events: DuelEvent[]): void {
    const press = this.press;
    if (!press) return;
    // held long enough: the action's hold, if it has one
    if (press.mode === 'pending' && this.clock - press.at >= this.rules.player.holdMs) {
      if (this.action.hold) events.push(...this.startHold());
      else press.mode = 'held';
    }
    if (press.mode === 'pending') return;
    // thorns hurt for as long as the button is held
    const thorns = this.enemy.thorns;
    if (thorns > 0) this.hurt(thorns * seconds * (this.exhausted ? this.rules.player.stamina.exhaustedDamage : 1));
    if (this.guard?.drainsSkill) this.drainSkill(this.rules.player.skill.guardDrain.perSecond * seconds);
  }

  /** The action's hold begins: a guard or a charge. The base action's can't while exhausted; a technique's is paid for. */
  private startHold(): DuelEvent[] {
    const press = this.press;
    const hold = this.action.hold;
    if (!press || !hold) return [];
    if (!this.committed && this.exhausted) {
      press.mode = 'held';
      return [{ kind: 'short' }];
    }
    press.mode = 'hold';
    const events: DuelEvent[] = [hold.kind === 'guard' ? { kind: 'guard', counter: hold.counter } : { kind: 'charge' }];
    if (this.enemy.thorns > 0) events.push({ kind: 'thorns' });
    return events;
  }

  private updateStamina(seconds: number): void {
    // a guard pauses the refill
    if (this.guarding) return;
    const { stamina } = this.rules.player;
    if (this.clock - this.lastSpentAt < stamina.pauseMs) return;
    this.stamina = refillStamina(this.stamina, seconds, stamina.regenPerSecond, stamina.max);
  }

  /** The Skill timer fills with time (not while a guard that drains it is up), and says when it's full. */
  private updateSkill(ms: number, events: DuelEvent[]): void {
    if (!this.guard?.drainsSkill) this.gainSkill(ms);
    if (this.skillReady && !this.skillReported) {
      this.skillReported = true;
      events.push({ kind: 'skill-ready' });
    }
  }

  /** Up to full: unlocks don't stack. */
  private gainSkill(ms: number): void {
    this.skill = Math.min(this.rules.player.skill.fillMs, this.skill + ms);
  }

  private drainSkill(ms: number): void {
    this.skill = Math.max(0, this.skill - ms);
    if (!this.skillReady) this.skillReported = false;
  }

  /** A held enabled technique shatters once it's held long enough: it heals, and is disabled (a Skill unlock enables it again). */
  private updateShatter(events: DuelEvent[]): void {
    const held = this.heldSlot;
    if (!held || !held.wasEnabled) return;
    // one on the button can't be shattered out from under it
    if (this.committed?.limb === held.limb) return;
    const { shatter, health } = this.rules.player;
    if (this.clock - held.at < shatter.holdMs) return;
    this.heldSlot = null;
    this.enabled[held.limb] = false;
    const healed = Math.min(shatter.heal, health - this.health);
    this.health += healed;
    events.push({ kind: 'shatter', limb: held.limb, healed });
  }

  // ---- the player's taps and holds

  /** Pays stamina, into debt if need be, marking what it took on the gauge. */
  private spend(amount: number, events: DuelEvent[]): void {
    const from = this.stamina;
    this.stamina = from - amount;
    this.payment = { id: this.nextPaymentId++, from, to: this.stamina };
    this.lastSpentAt = this.clock;
    if (from >= 0 && this.stamina < 0) events.push({ kind: 'exhausted' });
  }

  /** The committed technique is spent: the button is the base action again. */
  private useUp(): void {
    this.committed = null;
  }

  /** One use of the committed technique done; it's spent when it has none left. */
  private useOne(): void {
    const committed = this.committed;
    if (!committed) return;
    committed.usesLeft -= 1;
    if (committed.usesLeft <= 0) this.useUp();
  }

  /**
   * A tap: the action's tap at `angle`. The base action's costs a tap of
   * stamina (and can't go off exhausted); a technique's was paid for on commit.
   */
  private tap(angle: number): DuelEvent[] {
    const events: DuelEvent[] = [];
    const committed = this.committed;
    const tap: TapDef | undefined = this.action.tap;
    if (!tap) return [];
    if (!committed) {
      if (this.exhausted) return [{ kind: 'short' }];
      this.spend(this.rules.player.stamina.tapCost, events);
    }
    // a zone running: taps in it are the same blow again, free; elsewhere they miss
    if (committed?.zone) {
      if (tap.kind === 'blow' && inArc(angle, this.rules.limbs[committed.zone])) this.blow(angle, tap.blow, false, events);
      else events.push({ kind: 'miss' });
      return events;
    }
    if (tap.kind === 'answer') this.answer(angle, tap, events);
    else {
      const landed = this.blow(angle, tap.blow, false, events);
      // a zone technique's first blow must land on a limb: then it runs, there
      if (committed?.def.uses.kind === 'zone') {
        if (landed) committed.zone = landed;
        else this.useUp();
        return events;
      }
    }
    if (committed) this.useOne();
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
   * less `factor` × the blow's, spills over as stamina, into debt if need be.
   * In the attack's crit zone, nothing spills.
   */
  private clash(hit: IncomingHit, angle: number, blow: number, factor: number, events: DuelEvent[]): void {
    hit.answered = true;
    const crit = this.inCritZone(angle, hit);
    const spill = crit ? 0 : Math.max(0, hit.damage - factor * blow) * this.rules.player.stamina.perDamage;
    events.push({ kind: 'clash', hit, spill, crit });
    this.enemy.loseMomentum();
    if (spill > 0) this.spend(spill, events);
    this.gainSkill(this.rules.player.skill.bonus.clash);
  }

  /** An answer: the attack at `angle` (or every attack) cancelled, its cost given back as the answer says. */
  private answer(angle: number, tap: Extract<TapDef, { kind: 'answer' }>, events: DuelEvent[]): void {
    const at = this.hitAt(angle);
    const hits = tap.all ? this.hits.filter((hit) => !hit.answered && !hit.landed) : at ? [at] : [];
    if (hits.length === 0) {
      events.push({ kind: 'miss' });
      return;
    }
    for (const hit of hits) hit.answered = true;
    this.enemy.loseMomentum();
    const crit = !tap.all && !!at && this.inCritZone(angle, at);
    const cost = this.committed?.def.cost ?? 0;
    const refund = tap.refund === 'always' || (tap.refund === 'crit' && crit) ? Math.min(cost, this.rules.player.stamina.max - this.stamina) : 0;
    this.stamina += refund;
    events.push({ kind: 'answer', hits, crit, refund, look: tap.look });
    this.gainSkill(this.rules.player.skill.bonus.answer);
  }

  private releaseCharge(angle: number): DuelEvent[] {
    const hold = this.hold;
    const built = this.charge ?? 1;
    this.press = null;
    this.useUp();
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
   * toward breaking the limb's technique (`breakMultiplier` times over).
   * Every blow that lands pushes the Skill timer, and a break more. The limb,
   * or null if it's warded or parried.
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
    const stance = this.enemy.stanceUp;
    if (stance) {
      const effect = this.enemy.def.techniques[stance.index].effect;
      if (effect.kind === 'stance' && charged && built >= effect.breakCharge) events.push(...this.enemy.breakStance(this.clock));
      else {
        events.push({ kind: 'parried', limb, arc });
        if (!this.hits.some((hit) => hit.counter && !hit.landed && !hit.answered)) {
          const hits = this.enemy.counterHits(arc.angle);
          this.hits.push(...hits);
          events.push({ kind: 'hits', hits });
        }
        return null;
      }
    }
    if (this.enemy.isWarded(limb)) {
      events.push({ kind: 'warded', limb, arc });
      return null;
    }
    const armored = Math.min(damage, this.enemy.armor(limb));
    damage -= armored;
    const broke = this.enemy.damageLimb(limb, damage * breakMultiplier);
    events.push({ kind: 'strike', limb, crit, damage, arc, charged, broke, halved, armored });
    const { bonus } = this.rules.player.skill;
    this.gainSkill(crit ? bonus.crit : bonus.hit);
    if (broke) {
      events.push({ kind: 'enemy-broken', limb, name: broke });
      this.gainSkill(bonus.broke);
      this.enemy.loseMomentum();
      // a stance whose technique broke is over
      const taken = this.enemy.stance;
      if (taken && !this.enemy.techniques[taken.index].online) events.push(...this.enemy.breakStance(this.clock));
    }
    this.enemy.health = Math.max(0, this.enemy.health - damage);
    if (this.enemy.health === 0) events.push(...this.end('won'));
    return limb;
  }

  /**
   * The soonest unanswered hit whose arc `angle` is in: of any kind, or only
   * super-armored ones (`superArmor` true) or only ones that can be clashed (false).
   */
  private hitAt(angle: number, superArmor?: boolean): IncomingHit | null {
    let target: IncomingHit | null = null;
    for (const hit of this.hits) {
      if (hit.answered || hit.landed || !inArc(angle, hit)) continue;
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
   * A blow lands. Guarded, it costs stamina instead of HP, all of it, into
   * debt if need be (exhausted, the guard drops, and a technique's is spent);
   * a guard that drains Skill takes some off; a countering guard strikes back.
   * Unguarded, exhausted, it does double damage.
   */
  private takeHit(hit: IncomingHit, events: DuelEvent[]): void {
    const guard = this.guard;
    const { stamina, skill } = this.rules.player;
    if (guard) {
      const cost = hit.damage * stamina.perDamage * guard.cost;
      events.push({ kind: 'hurt', hit, damage: 0, blocked: true, stamina: cost, exhausted: this.exhausted });
      this.spend(cost, events);
      if (guard.drainsSkill) this.drainSkill(skill.guardDrain.perBlow);
      this.enemy.gainMomentum();
      if (guard.counter) this.strikeLimb(this.nearestLimb(hit.angle), hit.damage, false, false, events);
      if (this.exhausted && this.press) {
        if (this.committed) this.useUp();
        this.press.mode = 'held';
      }
      return;
    }
    const exhausted = this.exhausted;
    const damage = hit.damage * (exhausted ? stamina.exhaustedDamage : 1);
    if (damage > 0) this.lastBlow = damage;
    this.hurt(damage);
    this.enemy.gainMomentum();
    events.push({ kind: 'hurt', hit, damage, blocked: false, stamina: 0, exhausted });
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
    this.heldSlot = null;
    this.committed = null;
    this.enemy.stop();
    this.hits = [];
    return [{ kind: 'end', result }];
  }
}
