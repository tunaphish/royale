/**
 * One duel's rules, without Phaser: the player's one action button (tap to
 * strike or clash, hold to block), techniques enabled on a timer, healing, and the
 * enemy's scripted escalation. The scene feeds it input and time and plays
 * the events it returns.
 */
import { bringOnline, damageLimb, hasteOf, isWarded, newCastQueue, newEnemyTechniques, readySignature, signatureCooldown, thornsOf, type EnemyTechniqueState } from './enemy';
import { angleBetween, critArc, exponential, inArc, strikeAt, wrapAngle, type Arc } from './ring';
import { refillStamina } from './vitals';
import {
  LIMB_ORDER,
  type ActiveEffect,
  type DuelRules,
  type EnemyAttackDef,
  type LimbDef,
  type LimbId,
  type TechniqueDef,
} from './types';

/** An enemy blow on the ring. */
export interface IncomingHit {
  id: number;
  name: string;
  angle: number;
  width: number;
  damage: number;
  shownAt: number;
  landsAt: number;
  /** Its crit zone's width, at the centre of its arc: a defensive tap there is a crit. */
  critWidth: number;
  /** Cancelled by the player: drawn no more, lands harmlessly. */
  answered: boolean;
  landed: boolean;
}

export interface SlotState {
  /** Enabled: it can be committed. */
  enabled: boolean;
}

/** The action button while it's down. */
export interface Press {
  at: number;
  /** Where the indicator was when it went down. */
  angle: number;
  /** `pending` until it's a tap (on release) or a hold (after `holdMs`). `held` is a hold with nothing to do. */
  mode: 'pending' | 'block' | 'charge' | 'riposte' | 'shield' | 'held';
}

/** A slot being held: a tap (enable or commit), or, if it was enabled, a hold toward shattering it. */
export interface HeldSlot {
  limb: LimbId;
  at: number;
  /** It was enabled when it went down: a hold shatters it, a tap commits it. */
  startedFull: boolean;
}

export type DuelResult = 'won' | 'lost' | 'fled';

export type DuelEvent =
  /** A blow landed on a limb. `broke` is the enemy technique it broke, if any. */
  | { kind: 'strike'; limb: LimbId; crit: boolean; damage: number; arc: Arc; heavy: boolean; broke: string | null }
  /** A blow on a warded limb: nothing. */
  | { kind: 'warded'; limb: LimbId; arc: Arc }
  | { kind: 'miss' }
  /** A blow met an attack: both cancelled. */
  /**
   * A blow met an attack: it's cancelled, and what the blow didn't cover
   * spilled over as `spill` stamina. A `crit` (in the attack's crit zone) spills nothing.
   */
  | { kind: 'clash'; hit: IncomingHit; spill: number; crit: boolean }
  /** A parry landed: the attack cancelled, its stamina given back. */
  | { kind: 'parry'; hit: IncomingHit; stamina: number }
  /** An evade landed: that blow will miss. */
  | { kind: 'evade'; hit: IncomingHit; crit: boolean }
  | { kind: 'sweep'; hits: IncomingHit[] }
  /**
   * A blow landed on the player. Blocked, it cost `stamina` instead of HP;
   * `damage` is what got through (the part the stamina couldn't pay for).
   */
  | { kind: 'hurt'; hit: IncomingHit; damage: number; blocked: boolean; stamina: number; exhausted: boolean }
  /** A shield raised: blocking, cheaply, until let go. */
  | { kind: 'shield' }
  /** A riposte started: blocking, striking back at each blow blocked. */
  | { kind: 'riposte' }
  /** Stamina went below zero: exhausted until it climbs back. */
  | { kind: 'exhausted' }
  /** A tap or hold without the stamina for it. */
  | { kind: 'short' }
  | { kind: 'block' }
  | { kind: 'charge' }
  /** Holding the button with thorns online. */
  | { kind: 'thorns' }
  | { kind: 'announce'; attack: EnemyAttackDef }
  | { kind: 'hits'; hits: IncomingHit[] }
  /** The enemy starts casting a technique: announced, in its pose, online `castMs` later. */
  | { kind: 'cast'; limb: LimbId; name: string; pose: string | null }
  | { kind: 'enemy-online'; limb: LimbId; name: string }
  | { kind: 'enemy-broken'; limb: LimbId; name: string }
  /** The unlock timer filled: a technique can be enabled. */
  | { kind: 'unlock-ready' }
  | { kind: 'enabled'; limb: LimbId }
  | { kind: 'shatter'; limb: LimbId; healed: number }
  /** A flurry ended: the indicator left its zone, and the technique cools down. */
  | { kind: 'flurry-end'; limb: LimbId }
  /** A technique took over the button (paid for now). `switchedFrom` is the one it replaced. */
  | { kind: 'commit'; limb: LimbId; name: string; switchedFrom: LimbId | null }
  /** The committed technique was tapped again: unselected, with nothing refunded. */
  | { kind: 'uncommit'; limb: LimbId }
  | { kind: 'end'; result: DuelResult };

export interface DuelSetup {
  /** The player's HP going in; full if left out. */
  health?: number;
  /** `you`: the player ambushed them (an unlock ready at once). `them`: they attack at once. */
  ambush?: 'you' | 'them';
}

const randomBetween = (random: () => number, [min, max]: [number, number]): number => min + random() * (max - min);
const randomCount = (random: () => number, [min, max]: [number, number]): number => min + Math.floor(random() * (max - min + 1));

export class Duel {
  clock = 0;
  /** The indicator's angle on the ring. */
  indicator = 0;
  /** The player's HP. Down at 0. */
  health: number;
  stamina: number;
  private lastSpentAt = -Infinity;
  /** The unlock timer, in ms: it fills with time and good plays, up to `unlockMs`. */
  unlockCharge = 0;
  /** Whether `unlock-ready` has been reported for the current unlock. */
  private unlockReported = false;
  /** One per technique in the loadout, by its limb. */
  readonly slots: Partial<Record<LimbId, SlotState>> = {};
  press: Press | null = null;
  /** The quadrant whose technique has taken over the action button. */
  committed: LimbId | null = null;
  /**
   * A flurry under way: `zone` is the limb it's hitting, `from` the technique's
   * quadrant (it cools down when the flurry ends).
   */
  flurry: { zone: LimbId; from: LimbId } | null = null;
  /** Free taps left on a committed Triple Strike (or the like). */
  tapsLeft = 0;
  /** The last tap paid for, so the gauge can show what it took. */
  payment: { id: number; from: number; to: number } | null = null;
  heldSlot: HeldSlot | null = null;

  enemyHealth: number;
  readonly enemyTechniques: EnemyTechniqueState[];
  hits: IncomingHit[] = [];
  /** An announced attack whose hits aren't on the ring yet. */
  announced: { attack: EnemyAttackDef; at: number; hitsAt: number } | null = null;
  /** The enemy's technique timer, in ms: full at `techniqueMs`. */
  enemyCharge = 0;
  /** Techniques waiting to be cast, next first. */
  readonly castQueue: number[];
  /** A technique the enemy is casting (its index), online at `until`. */
  casting: { index: number; at: number; until: number } | null = null;
  private nextAttackAt: number;
  private actionsLeftInRound: number;
  /** The next attack in the enemy's rotation. */
  private rotation = 0;

  result: DuelResult | null = null;
  /** The last blow that hurt the player, for injuries in the royale. */
  lastBlow = 0;
  private nextId = 0;
  private readonly limbList: (LimbDef & { id: LimbId })[];

  constructor(
    readonly rules: DuelRules,
    setup: DuelSetup = {},
    private readonly random: () => number = Math.random,
  ) {
    const { player, enemy } = rules;
    const health = setup.health !== undefined && setup.health > 0 ? Math.min(setup.health, player.health) : player.health;
    this.health = health;
    this.stamina = player.stamina.start;
    this.unlockCharge = setup.ambush === 'you' ? player.unlock.unlockMs : 0;
    for (const technique of rules.techniques) this.slots[technique.limb] = { enabled: false };
    this.limbList = LIMB_ORDER.map((id) => ({ id, ...rules.limbs[id] }));
    this.enemyHealth = enemy.health;
    this.enemyTechniques = newEnemyTechniques(enemy.techniques);
    this.castQueue = newCastQueue(enemy.techniques);
    this.actionsLeftInRound = randomCount(random, enemy.rounds.actions);
    this.nextAttackAt = setup.ambush === 'them' ? 0 : randomBetween(random, enemy.openingMs);
  }

  // ---- what the view asks

  /** Blocking: plainly, shielded, or as a riposte. */
  get blocking(): boolean {
    return this.press?.mode === 'block' || this.press?.mode === 'riposte' || this.press?.mode === 'shield';
  }


  /** How far a charge has built, 0 to 1, or null when not charging. */
  get charge(): number | null {
    if (this.press?.mode !== 'charge') return null;
    const effect = this.committedEffect();
    return effect?.kind === 'charge' ? Math.min(1, (this.clock - this.press.at) / effect.chargeMs) : 1;
  }

  /**
   * How fast the indicator goes now: a committed technique can change it
   * (parry and evade speed it up), a charge speeds it up as it builds, and a
   * flurry slows it down.
   */
  get indicatorSpeed(): number {
    const base = this.rules.player.indicatorSpeed;
    if (this.flurry) {
      const effect = this.technique(this.flurry.from)?.effect;
      return effect?.kind === 'flurry' ? effect.indicatorSpeed : base;
    }
    const effect = this.committedEffect();
    const charge = this.charge;
    if (charge !== null && effect?.kind === 'charge') return base + (effect.maxIndicatorSpeed - base) * exponential(charge);
    const technique = this.committed && this.technique(this.committed);
    return (technique && technique.indicatorSpeed) || base;
  }

  /** Stamina below zero: blows land harder, and nothing can be done until it climbs back. */
  get exhausted(): boolean {
    return this.stamina < 0;
  }

  /** Whether a tap goes off: anything but exhausted, even if it costs more than there is. */
  get canTap(): boolean {
    return !this.exhausted;
  }

  /** The technique on a limb's quadrant, if the loadout has one. */
  technique(limb: LimbId): TechniqueDef | undefined {
    return this.rules.techniques.find((t) => t.limb === limb);
  }

  isEnabled(limb: LimbId): boolean {
    return !!this.slots[limb]?.enabled;
  }

  /** How full the unlock timer is, 0 to 1. */
  get unlockProgress(): number {
    return Math.min(1, this.unlockCharge / this.rules.player.unlock.unlockMs);
  }

  /** The timer is full: a technique can be enabled. */
  get unlockReady(): boolean {
    return this.unlockProgress >= 1;
  }

  /** Not enabled, with an unlock ready. */
  canEnable(limb: LimbId): boolean {
    return !this.result && !!this.slots[limb] && !this.isEnabled(limb) && this.unlockReady;
  }

  /**
   * Enabled, and not already committed. Another one committed is switched
   * out, unless it's mid-charge.
   */
  canCommit(limb: LimbId): boolean {
    // exhausted, nothing can be committed until the gauge climbs back (as the prototype's ATB debt)
    if (this.result || this.exhausted || this.committed === limb || this.charge !== null || this.flurry) return false;
    return this.isEnabled(limb);
  }

  /** How far a held full slot is toward shattering, 0 to 1. */
  shatterProgress(limb: LimbId): number {
    const held = this.heldSlot;
    if (!held || !held.startedFull || held.limb !== limb) return 0;
    return Math.min(1, (this.clock - held.at) / this.rules.player.unlock.shatterMs);
  }

  /** How full the enemy's technique timer is, 0 to 1. */
  get enemyTechniqueProgress(): number {
    return Math.min(1, this.enemyCharge / this.rules.enemy.techniqueMs);
  }

  isWarded(limb: LimbId): boolean {
    return isWarded(this.rules.enemy.techniques, this.enemyTechniques, limb);
  }

  /** How long a signature attack has left on its cooldown, as a fraction of it. */
  enemySignatureCooldown(i: number): number {
    return signatureCooldown(this.rules.enemy.techniques[i], this.enemyTechniques[i], this.clock);
  }

  private committedEffect(): ActiveEffect | null {
    return this.committed ? (this.technique(this.committed)?.effect ?? null) : null;
  }

  // ---- input

  /** The action button went down, with the indicator at `angle`. */
  pressButton(angle: number): DuelEvent[] {
    if (this.result || this.press) return [];
    const events: DuelEvent[] = [];
    const committed = this.committedEffect()?.kind;
    // a technique whose hold is its own: it starts the moment the button goes down
    if (committed === 'charge' || committed === 'riposte' || committed === 'shield') {
      this.press = { at: this.clock, angle, mode: committed };
      events.push({ kind: committed });
      this.thornsWarning(events);
      return events;
    }
    this.press = { at: this.clock, angle, mode: 'pending' };
    return events;
  }

  /** The action button was let go, with the indicator at `angle`. */
  releaseButton(angle: number): DuelEvent[] {
    const press = this.press;
    if (!press || this.result) return [];
    // a charge measures how far it built before letting go
    if (press.mode === 'charge') return this.releaseCharge(angle);
    this.press = null;
    // a riposte or a shield ends when let go
    if (press.mode === 'riposte' || press.mode === 'shield') {
      this.useCommitted();
      return [];
    }
    return press.mode === 'pending' ? this.tap(press.angle) : [];
  }

  /** A technique slot went down. */
  pressSlot(limb: LimbId): DuelEvent[] {
    if (this.result || this.heldSlot || !this.slots[limb]) return [];
    this.heldSlot = { limb, at: this.clock, startedFull: this.isEnabled(limb) };
    return [];
  }

  /**
   * The held slot was let go. A quick tap enables a technique (with an unlock
   * ready), commits an enabled one, or unselects it if it's the one committed
   * (not mid-charge). Unselecting or switching away refunds nothing.
   */
  releaseSlot(): DuelEvent[] {
    const held = this.heldSlot;
    this.heldSlot = null;
    if (!held || this.result) return [];
    const quick = this.clock - held.at < this.rules.player.holdMs;
    if (quick && this.committed === held.limb && this.charge === null) {
      this.useCommitted();
      return [{ kind: 'uncommit', limb: held.limb }];
    }
    if (!quick) return [];
    if (!held.startedFull) {
      if (!this.canEnable(held.limb)) return [];
      this.slots[held.limb]!.enabled = true;
      this.unlockCharge = 0;
      this.unlockReported = false;
      return [{ kind: 'enabled', limb: held.limb }];
    }
    if (!this.canCommit(held.limb)) return [];
    // switching: the one given up is simply dropped; nothing is refunded
    const switchedFrom = this.committed;
    this.useCommitted();
    this.committed = held.limb;
    const committedEffect = this.technique(held.limb)?.effect;
    this.tapsLeft = committedEffect?.kind === 'triple' ? committedEffect.taps : 0;
    // paid now, on commit, as the prototype's ATB was: into debt if need be. Using it then costs nothing more
    const events: DuelEvent[] = [{ kind: 'commit', limb: held.limb, name: this.technique(held.limb)?.name ?? '', switchedFrom }];
    this.spend(this.commitCost(held.limb), events);
    return events;
  }

  /** What committing a technique costs: its `cost`, or a plain tap's. */
  commitCost(limb: LimbId): number {
    return this.technique(limb)?.cost ?? this.rules.player.stamina.tapCost;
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
    this.updateFlurry(events);

    this.updatePress(seconds, events);
    this.updateStamina(seconds);
    // blocking pauses the unlock timer (and drains it, in updatePress), as it pauses the ATB refill; a shield doesn't
    if (!this.blocking || this.press?.mode === 'shield') this.chargeUnlock(ms);
    this.enemyCharge = Math.min(this.rules.enemy.techniqueMs, this.enemyCharge + ms);
    this.updateSlot(events);
    if (this.unlockReady && !this.unlockReported) {
      this.unlockReported = true;
      events.push({ kind: 'unlock-ready' });
    }
    this.updateEnemy(events);
    this.landHits(events);
    if (this.result) return events;

    if (this.health <= 0) events.push(...this.end('lost'));
    return events;
  }

  /** A flurry ends when the indicator leaves its zone. */
  private updateFlurry(events: DuelEvent[]): void {
    const flurry = this.flurry;
    if (!flurry || inArc(this.indicator, this.rules.limbs[flurry.zone])) return;
    this.flurry = null;
    events.push({ kind: 'flurry-end', limb: flurry.from });
  }

  private updatePress(seconds: number, events: DuelEvent[]): void {
    const press = this.press;
    if (!press) return;
    if (press.mode === 'pending' && this.clock - press.at >= this.rules.player.holdMs) {
      if (this.committed || this.flurry) {
        // a technique says what tap and hold do: one with no hold does nothing held (no blocking)
        press.mode = 'held';
      } else if (!this.exhausted) {
        press.mode = 'block';
        events.push({ kind: 'block' });
        this.thornsWarning(events);
      } else {
        press.mode = 'held';
        events.push({ kind: 'short' });
      }
    }

    // thorns hurt for as long as the button is held
    if (press.mode !== 'pending') {
      const thorns = thornsOf(this.rules.enemy, this.enemyTechniques);
      if (thorns > 0) this.hurt(thorns * seconds * (this.exhausted ? this.rules.player.stamina.exhaustedDamage : 1));
    }

    // holding a block costs progress: the unlock timer drains while it's held
    // (a shield doesn't: it's a technique, paid for)
    if (press.mode === 'block' || press.mode === 'riposte') this.drainUnlock(this.rules.player.unlock.blockDrain.perSecond * seconds);
  }

  /** The unlock timer loses `ms` (blocking), down to empty. */
  private drainUnlock(ms: number): void {
    this.unlockCharge = Math.max(0, this.unlockCharge - ms);
    if (this.unlockCharge < this.rules.player.unlock.unlockMs) this.unlockReported = false;
  }

  private thornsWarning(events: DuelEvent[]): void {
    if (thornsOf(this.rules.enemy, this.enemyTechniques) > 0) events.push({ kind: 'thorns' });
  }

  private updateStamina(seconds: number): void {
    // a held block pauses the refill; a charge doesn't (it was paid for on commit)
    if (this.blocking) return;
    const { stamina } = this.rules.player;
    if (this.clock - this.lastSpentAt < stamina.pauseMs) return;
    this.stamina = refillStamina(this.stamina, seconds, stamina.regenPerSecond, stamina.max);
  }

  /** A held enabled technique shatters once it's held long enough: it heals, and is disabled (an unlock enables it again). */
  private updateSlot(events: DuelEvent[]): void {
    const held = this.heldSlot;
    if (!held || !held.startedFull) return;
    const { unlock } = this.rules.player;
    const slot = this.slots[held.limb];
    if (!slot) return;
    // a committed technique can't be shattered out from under the button
    if (this.committed === held.limb) return;
    if (this.clock - held.at < unlock.shatterMs) return;
    this.heldSlot = null;
    slot.enabled = false;
    const healed = Math.min(this.rules.player.shatterHeal, this.rules.player.health - this.health);
    this.health += healed;
    events.push({ kind: 'shatter', limb: held.limb, healed });
  }

  /** The unlock timer fills with time, up to full (unlocks don't stack). */
  private chargeUnlock(ms: number): void {
    this.unlockCharge = Math.min(this.rules.player.unlock.unlockMs, this.unlockCharge + ms);
  }

  // ---- the player's blows

  /** Pays stamina for a tap or a blocked blow, into debt if need be, marking what it took on the gauge. */
  private spend(amount: number, events: DuelEvent[]): void {
    const from = this.stamina;
    this.stamina = from - amount;
    this.payment = { id: this.nextId++, from, to: this.stamina };
    this.lastSpentAt = this.clock;
    if (from >= 0 && this.stamina < 0) events.push({ kind: 'exhausted' });
  }

  /** The soonest unanswered hit whose arc `angle` is in. */
  private hitAt(angle: number): IncomingHit | null {
    let target: IncomingHit | null = null;
    for (const hit of this.hits) {
      if (hit.answered || hit.landed || !inArc(angle, hit)) continue;
      if (!target || hit.landsAt < target.landsAt) target = hit;
    }
    return target;
  }

  /** The committed technique is used (or given up): the button is plain again. */
  private useCommitted(): void {
    this.committed = null;
  }

  private tap(angle: number): DuelEvent[] {
    // a flurry under way: taps in its zone hit again, free (no stamina, and nothing toward the unlock timer)
    const flurry = this.flurry;
    const flurryEffect = flurry && this.technique(flurry.from)?.effect;
    if (flurry && flurryEffect?.kind === 'flurry') {
      if (!inArc(angle, this.rules.limbs[flurry.zone])) return [{ kind: 'miss' }];
      const events: DuelEvent[] = [];
      this.strike(angle, flurryEffect.damage, flurryEffect.critDamage, false, events);
      return events;
    }
    return this.reward(this.paidTap(angle));
  }

  /**
   * Good plays push the unlock timer forward: a hit, a crit, a clash, a parry
   * or evade that lands, a technique broken. Returns the events it was given.
   */
  private reward(events: DuelEvent[]): DuelEvent[] {
    const { bonus } = this.rules.player.unlock;
    for (const event of events) {
      if (event.kind === 'strike') this.chargeUnlock(event.crit ? bonus.crit : bonus.hit);
      if (event.kind === 'clash') this.chargeUnlock(bonus.clash);
      if (event.kind === 'parry' || event.kind === 'evade') this.chargeUnlock(bonus.answer);
      if (event.kind === 'enemy-broken') this.chargeUnlock(bonus.broke);
    }
    return events;
  }

  /** A tap that costs stamina: a plain blow or clash, or the committed technique's. */
  private paidTap(angle: number): DuelEvent[] {
    const { player } = this.rules;
    const events: DuelEvent[] = [];
    const effect = this.committedEffect();
    // a committed technique was paid for on commit, and goes off even exhausted; a plain tap pays now
    const cost = this.committed ? this.commitCost(this.committed) : player.stamina.tapCost;
    if (!effect) {
      if (!this.canTap) return [{ kind: 'short' }];
      this.spend(cost, events);
    }

    if (effect?.kind === 'parry') {
      this.useCommitted();
      const hit = this.hitAt(angle);
      if (!hit) {
        events.push({ kind: 'miss' });
        return events;
      }
      hit.answered = true;
      // a parry that lands pays for itself
      const refund = Math.min(cost, player.stamina.max - this.stamina);
      this.stamina += refund;
      events.push({ kind: 'parry', hit, stamina: refund });
      return events;
    }
    if (effect?.kind === 'evade') {
      this.useCommitted();
      const hit = this.hitAt(angle);
      if (!hit) {
        events.push({ kind: 'miss' });
        return events;
      }
      hit.answered = true;
      // a crit (in the attack's crit zone) gives its stamina back
      const crit = this.inCritZone(angle, hit);
      if (crit) this.stamina = Math.min(player.stamina.max, this.stamina + cost);
      events.push({ kind: 'evade', hit, crit });
      return events;
    }
    if (effect?.kind === 'deathblow') {
      this.useCommitted();
      // only a crit lands; anywhere else is a miss
      const struck = strikeAt(angle, this.limbList);
      if (!struck?.crit) {
        events.push({ kind: 'miss' });
        return events;
      }
      this.strike(angle, 0, effect.damage, false, events);
      return events;
    }
    if (effect?.kind === 'sunder') {
      this.useCommitted();
      const struck = strikeAt(angle, this.limbList);
      if (!struck) {
        events.push({ kind: 'miss' });
        return events;
      }
      this.strikeLimb(struck.zone.id, struck.crit ? effect.critDamage : effect.damage, struck.crit, false, events, effect.breakMultiplier);
      return events;
    }
    if (effect?.kind === 'flurry') {
      const from = this.committed;
      const zone = this.strike(angle, effect.damage, effect.critDamage, false, events);
      // a miss (or a ward) uses it up; a hit starts the flurry, which cools down when it ends
      if (!zone || !from) {
        this.useCommitted();
        return events;
      }
      this.committed = null;
      this.flurry = { zone, from };
      return events;
    }
    if (effect?.kind === 'sweep') {
      this.useCommitted();
      const hits = this.hits.filter((hit) => !hit.answered && !hit.landed);
      for (const hit of hits) hit.answered = true;
      return [{ kind: 'sweep', hits }];
    }

    if (effect?.kind === 'triple') {
      // a free tap of the few the commit paid for: a clash in an arc, a light blow on a limb, else a miss
      const hit = this.hitAt(angle);
      if (hit) this.clash(hit, angle, effect.damage, effect.clashFactor, events);
      else this.strike(angle, effect.damage, effect.critDamage, false, events);
      this.tapsLeft -= 1;
      if (this.tapsLeft <= 0) this.useCommitted();
      return events;
    }

    const hit = this.hitAt(angle);
    if (hit) {
      this.clash(hit, angle, player.damage, player.clashFactor, events);
      return events;
    }
    this.strike(angle, player.damage, player.critDamage, false, events);
    return events;
  }

  /**
   * A blow meets an attack: the attack is cancelled, and what's left of it,
   * its damage less `factor` × the blow's, spills over as stamina (a bar per
   * 10, as blocking costs), into debt if need be. In the attack's crit zone
   * (at `angle`) it's a crit: nothing spills.
   */
  private clash(hit: IncomingHit, angle: number, blow: number, factor: number, events: DuelEvent[]): void {
    hit.answered = true;
    const crit = this.inCritZone(angle, hit);
    const spill = crit ? 0 : Math.max(0, hit.damage - factor * blow) * this.rules.player.stamina.blockPerDamage;
    events.push({ kind: 'clash', hit, spill, crit });
    if (spill > 0) this.spend(spill, events);
  }

  /** Whether `angle` is in a hit's crit zone, at the centre of its arc. */
  private inCritZone(angle: number, hit: IncomingHit): boolean {
    return inArc(angle, { angle: hit.angle, width: hit.critWidth });
  }

  private releaseCharge(angle: number): DuelEvent[] {
    return this.reward(this.chargedBlow(angle));
  }

  private chargedBlow(angle: number): DuelEvent[] {
    const effect = this.committedEffect();
    const built = this.charge ?? 1;
    this.press = null;
    this.useCommitted();
    if (effect?.kind !== 'charge') return [];
    // exponential: weak if let go early, steep at the end
    const damage = Math.round(effect.damage + (effect.maxDamage - effect.damage) * exponential(built));
    const events: DuelEvent[] = [];
    // into an attack's arc, it's a clash: the bigger the charge, the less spills over
    const hit = this.hitAt(angle);
    if (hit) {
      this.clash(hit, angle, damage, this.rules.player.clashFactor, events);
      return events;
    }
    this.strike(angle, damage, damage + effect.critBonus, true, events);
    return events;
  }

  /** A blow at `angle`: the limb it landed on (null on a miss or a ward). */
  private strike(angle: number, damage: number, critDamage: number, heavy: boolean, events: DuelEvent[]): LimbId | null {
    const struck = strikeAt(angle, this.limbList);
    if (!struck) {
      events.push({ kind: 'miss' });
      return null;
    }
    const { zone, crit } = struck;
    return this.strikeLimb(zone.id, crit ? critDamage : damage, crit, heavy, events);
  }

  /**
   * A blow on a limb: its damage, and toward breaking its technique too
   * (`breakMultiplier` times over, for a sunder). The limb, or null if it's warded.
   */
  private strikeLimb(limb: LimbId, dealt: number, crit: boolean, heavy: boolean, events: DuelEvent[], breakMultiplier = 1): LimbId | null {
    const zone = this.limbList.find((l) => l.id === limb)!;
    const arc = crit ? critArc(zone) : zone;
    if (this.isWarded(zone.id)) {
      events.push({ kind: 'warded', limb: zone.id, arc });
      return null;
    }
    const { techniques } = this.rules.enemy;
    const brokeAt = damageLimb(techniques, this.enemyTechniques, this.castQueue, zone.id, dealt * breakMultiplier);
    const broke = brokeAt >= 0 ? techniques[brokeAt].name : null;
    events.push({ kind: 'strike', limb: zone.id, crit, damage: dealt, arc, heavy, broke });
    if (broke) events.push({ kind: 'enemy-broken', limb: zone.id, name: broke });
    this.damageEnemy(dealt, events);
    return zone.id;
  }

  private damageEnemy(damage: number, events: DuelEvent[]): void {
    this.enemyHealth = Math.max(0, this.enemyHealth - damage);
    if (this.enemyHealth === 0) events.push(...this.end('won'));
  }

  // ---- the enemy

  private updateEnemy(events: DuelEvent[]): void {
    const { enemy } = this.rules;

    if (this.casting) {
      if (this.clock < this.casting.until) return;
      const { index } = this.casting;
      this.casting = null;
      bringOnline(this.enemyTechniques, index);
      const def = enemy.techniques[index];
      events.push({ kind: 'enemy-online', limb: def.limb, name: def.name });
      // a breath before the next attack, so it doesn't land on top of the cast
      this.nextAttackAt = Math.max(this.nextAttackAt, this.clock + enemy.rounds.gapMs[0]);
      return;
    }
    if (this.announced) {
      if (this.clock < this.announced.hitsAt) return;
      events.push({ kind: 'hits', hits: this.placeHits(this.announced.attack) });
      this.announced = null;
      return;
    }
    if (this.hits.length > 0) return;
    // the timer full: the next technique is cast as soon as the ring is clear, rest or not
    if (this.enemyCharge >= enemy.techniqueMs && this.castQueue.length > 0) {
      const ready = this.castQueue.shift()!;
      this.enemyCharge = 0;
      const def = enemy.techniques[ready];
      this.casting = { index: ready, at: this.clock, until: this.clock + enemy.castMs };
      events.push({ kind: 'cast', limb: def.limb, name: def.name, pose: def.pose ?? null });
      return;
    }
    if (this.clock < this.nextAttackAt) return;
    // a signature attack off cooldown cuts in; otherwise the rotation goes on
    const signature = readySignature(enemy, this.enemyTechniques, this.clock);
    let attack: EnemyAttackDef;
    const effect = signature >= 0 ? enemy.techniques[signature].effect : null;
    if (effect?.kind === 'attack') {
      attack = effect.attack;
      this.enemyTechniques[signature].readyAt = this.clock + effect.cooldownMs;
    } else {
      attack = enemy.attacks[this.rotation % enemy.attacks.length];
      this.rotation += 1;
    }
    const { announceMs } = enemy;
    this.announced = { attack, at: this.clock, hitsAt: this.clock + announceMs };
    events.push({ kind: 'announce', attack });
  }

  private placeHits(attack: EnemyAttackDef): IncomingHit[] {
    const aim = this.limbList[Math.floor(this.random() * this.limbList.length)].angle;
    const haste = hasteOf(this.rules.enemy, this.enemyTechniques);
    const placed = attack.hits.map((def) => ({
      id: this.nextId++,
      name: def.name ?? attack.name,
      angle: wrapAngle(aim + def.offset),
      width: def.width,
      critWidth: Math.min(def.width, this.rules.player.attackCritWidth),
      damage: def.damage,
      shownAt: this.clock,
      landsAt: this.clock + def.windupMs * haste,
      answered: false,
      landed: false,
    }));
    this.hits.push(...placed);
    return placed;
  }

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
      if (hit.answered) continue;
      this.takeHit(hit, events);
    }
    if (!landedAny || this.hits.some((hit) => !hit.landed)) return;
    this.hits = [];
    this.pauseAfterAttack();
  }

  /**
   * A blow lands. Blocking, it's paid for in stamina instead of HP, all of it,
   * into debt if need be (a heavy blow can leave the player exhausted, and
   * drops the block). Exhausted, it does double damage.
   */
  private takeHit(hit: IncomingHit, events: DuelEvent[]): void {
    const incoming = hit.damage;
    const blocked = this.blocking;
    if (blocked) {
      const riposte = this.press?.mode === 'riposte';
      // a shield blocks cheaply, and costs no Skill
      const shield = this.committedEffect();
      const shielded = this.press?.mode === 'shield' && shield?.kind === 'shield';
      const cost = incoming * (shielded ? shield.perDamage : this.rules.player.stamina.blockPerDamage);
      events.push({ kind: 'hurt', hit, damage: 0, blocked, stamina: cost, exhausted: this.exhausted });
      this.spend(cost, events);
      if (!shielded) this.drainUnlock(this.rules.player.unlock.blockDrain.perBlow);
      // a riposte strikes back at the limb nearest the blow, for the blow's damage
      if (riposte) this.strikeLimb(this.nearestLimb(hit.angle), hit.damage, false, false, events);
      // exhausted, the guard drops (and a riposte or shield ends); the button stays held, doing nothing
      if (this.exhausted && this.press) {
        if (riposte || shielded) this.useCommitted();
        this.press.mode = 'held';
      }
      return;
    }
    const exhausted = this.exhausted;
    const damage = incoming * (exhausted ? this.rules.player.stamina.exhaustedDamage : 1);
    if (damage > 0) this.lastBlow = damage;
    this.hurt(damage);
    events.push({ kind: 'hurt', hit, damage, blocked, stamina: 0, exhausted });
  }

  /** The enemy limb whose zone is nearest an angle on the ring. */
  private nearestLimb(angle: number): LimbId {
    let nearest = this.limbList[0];
    for (const limb of this.limbList) if (angleBetween(angle, limb.angle) < angleBetween(angle, nearest.angle)) nearest = limb;
    return nearest.id;
  }

  /** A short gap before the round's next attack, or a rest once the round is over. Haste shortens both. */
  private pauseAfterAttack(): void {
    const { rounds } = this.rules.enemy;
    const haste = hasteOf(this.rules.enemy, this.enemyTechniques);
    this.actionsLeftInRound -= 1;
    if (this.actionsLeftInRound > 0) {
      this.nextAttackAt = this.clock + randomBetween(this.random, rounds.gapMs) * haste;
      return;
    }
    this.actionsLeftInRound = randomCount(this.random, rounds.actions);
    this.nextAttackAt = this.clock + randomBetween(this.random, rounds.restMs) * haste;
  }

  /** HP off, at once. */
  private hurt(damage: number): void {
    this.health = Math.max(0, this.health - damage);
  }

  private end(result: DuelResult): DuelEvent[] {
    if (this.result) return [];
    this.result = result;
    this.press = null;
    this.heldSlot = null;
    this.announced = null;
    this.casting = null;
    this.flurry = null;
    this.hits = [];
    return [{ kind: 'end', result }];
  }
}
