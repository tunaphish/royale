/**
 * One duel's rules, without Phaser: the player's one action button (tap to
 * strike or clash, hold to block), mana and technique slots, healing, and the
 * enemy's scripted escalation. The scene feeds it input and time and plays
 * the events it returns.
 */
import { bringOnline, damageLimb, hasteOf, isWarded, newEnemyTechniques, nextToCast, readySignature, signatureCooldown, techniqueFill, thornsOf, type EnemyTechniqueState } from './enemy';
import { critArc, exponential, inArc, strikeAt, wrapAngle, type Arc } from './ring';
import { refillStamina } from './vitals';
import {
  LIMB_ORDER,
  type ActiveEffect,
  type DuelRules,
  type EnemyAttackDef,
  type LimbDef,
  type LimbId,
  type TechniqueDef,
  type Weight,
} from './types';

/** An enemy blow on the ring. */
export interface IncomingHit {
  id: number;
  name: string;
  angle: number;
  width: number;
  damage: number;
  weight: Weight;
  shownAt: number;
  landsAt: number;
  /** Cancelled by the player: drawn no more, lands harmlessly. */
  answered: boolean;
  landed: boolean;
}

export interface SlotState {
  mana: number;
  /** Shattered: can't be infused until then. */
  lockedUntil: number;
  /** An active used: can't be committed until then. */
  cooldownUntil: number;
}

/** The action button while it's down. */
export interface Press {
  at: number;
  /** Where the indicator was when it went down. */
  angle: number;
  /** `pending` until it's a tap (on release) or a hold (after `holdMs`). `held` is a hold with nothing to do. */
  mode: 'pending' | 'block' | 'charge' | 'held';
}

/** A slot being held: infusing it, or (if it was full) shattering it. */
export interface HeldSlot {
  limb: LimbId;
  at: number;
  startedFull: boolean;
}

export type DuelResult = 'won' | 'lost' | 'fled';

export type DuelEvent =
  /** A blow landed on a limb. `broke` is the enemy technique it broke, if any. */
  | { kind: 'strike'; limb: LimbId; crit: boolean; damage: number; arc: Arc; heavy: boolean; mana: number; broke: string | null }
  /** A blow on a warded limb: nothing. */
  | { kind: 'warded'; limb: LimbId; arc: Arc }
  | { kind: 'miss' }
  /** A blow met an attack: both cancelled. */
  | { kind: 'clash'; hit: IncomingHit; mana: number; heavy: boolean }
  /** A light tap into a heavy attack: nothing cancelled. */
  | { kind: 'too-heavy'; hit: IncomingHit }
  /** A parry landed: the attack cancelled, its stamina given back. */
  | { kind: 'parry'; hit: IncomingHit; stamina: number; mana: number }
  /** An evade landed: that blow will miss. */
  | { kind: 'evade'; hit: IncomingHit }
  | { kind: 'sweep'; hits: IncomingHit[]; mana: number }
  /**
   * A blow landed on the player. Blocked, it cost `stamina` instead of HP;
   * `damage` is what got through (the part the stamina couldn't pay for).
   */
  | { kind: 'hurt'; hit: IncomingHit; damage: number; blocked: boolean; stamina: number; exhausted: boolean }
  /** Stamina went below zero: exhausted until it climbs back. */
  | { kind: 'exhausted' }
  | { kind: 'guard-break' }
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
  | { kind: 'infused'; limb: LimbId }
  | { kind: 'slot-locked'; limb: LimbId }
  | { kind: 'shatter'; limb: LimbId; healed: number }
  /** A flurry ended: the indicator left its zone, and the technique cools down. */
  | { kind: 'flurry-end'; limb: LimbId }
  /** A technique took over the button. `switchedFrom` is the one it replaced, now on cooldown. */
  | { kind: 'commit'; limb: LimbId; name: string; switchedFrom: LimbId | null }
  /** The committed technique was tapped again: unselected, and on cooldown, as if it had been used. */
  | { kind: 'uncommit'; limb: LimbId }
  | { kind: 'end'; result: DuelResult };

export interface DuelSetup {
  /** The player's HP going in; full if left out. */
  health?: number;
  /** `you`: the player ambushed them (mana to start). `them`: they attack at once. */
  ambush?: 'you' | 'them';
}

/** Light first, then heavy: a blow of `blow` weight clashes an attack of `attack` weight. */
const outweighs = (blow: Weight, attack: Weight): boolean => blow === 'heavy' || attack === 'light';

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
  stunnedUntil = 0;
  mana = 0;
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
  /** The last tap paid for, so the gauge can show what it took. */
  payment: { id: number; from: number; to: number } | null = null;
  heldSlot: HeldSlot | null = null;

  enemyHealth: number;
  readonly enemyTechniques: EnemyTechniqueState[];
  hits: IncomingHit[] = [];
  /** An announced attack whose hits aren't on the ring yet. */
  announced: { attack: EnemyAttackDef; at: number; hitsAt: number } | null = null;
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
    this.mana = setup.ambush === 'you' ? Math.min(player.ambushMana, player.mana.max) : 0;
    for (const technique of rules.techniques) this.slots[technique.limb] = { mana: 0, lockedUntil: 0, cooldownUntil: 0 };
    this.limbList = LIMB_ORDER.map((id) => ({ id, ...rules.limbs[id] }));
    this.enemyHealth = enemy.health;
    this.enemyTechniques = newEnemyTechniques(enemy.techniques);
    this.actionsLeftInRound = randomCount(random, enemy.rounds.actions);
    this.nextAttackAt = setup.ambush === 'them' ? 0 : randomBetween(random, enemy.openingMs);
  }

  // ---- what the view asks

  get stunned(): boolean {
    return this.clock < this.stunnedUntil;
  }

  get blocking(): boolean {
    return this.press?.mode === 'block';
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

  isFull(limb: LimbId): boolean {
    const slot = this.slots[limb];
    return !!slot && slot.mana >= this.rules.player.mana.slotCost;
  }

  isLocked(limb: LimbId): boolean {
    return this.clock < (this.slots[limb]?.lockedUntil ?? 0);
  }

  /**
   * Infused, off cooldown, and not already committed. Another one committed is
   * switched out (and goes on cooldown), unless it's mid-charge.
   */
  canCommit(limb: LimbId): boolean {
    if (this.result || this.committed === limb || this.charge !== null || this.flurry) return false;
    return this.isFull(limb) && this.clock >= (this.slots[limb]?.cooldownUntil ?? 0);
  }

  /** How far a held full slot is toward shattering, 0 to 1. */
  shatterProgress(limb: LimbId): number {
    const held = this.heldSlot;
    if (!held || !held.startedFull || held.limb !== limb) return 0;
    return Math.min(1, (this.clock - held.at) / this.rules.player.mana.shatterMs);
  }

  enemyTechniqueFill(i: number): number {
    return techniqueFill(this.rules.enemy.techniques[i], this.enemyTechniques[i], this.clock);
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
    if (this.result || this.stunned || this.press) return [];
    const events: DuelEvent[] = [];
    if (this.committedEffect()?.kind === 'charge') {
      if (this.exhausted) return [{ kind: 'short' }];
      this.press = { at: this.clock, angle, mode: 'charge' };
      events.push({ kind: 'charge' });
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
    return press.mode === 'pending' ? this.tap(press.angle) : [];
  }

  /** A technique slot went down. */
  pressSlot(limb: LimbId): DuelEvent[] {
    if (this.result || this.heldSlot || !this.slots[limb]) return [];
    if (this.isLocked(limb)) return [{ kind: 'slot-locked', limb }];
    this.heldSlot = { limb, at: this.clock, startedFull: this.isFull(limb) };
    return [];
  }

  /**
   * The held slot was let go: a quick tap on an infused technique commits it,
   * or unselects it if it's the one committed (not mid-charge). Unselecting or
   * switching away puts it on cooldown, as if it had been used.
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
    if (!held.startedFull || !quick || !this.canCommit(held.limb)) return [];
    // switching: the one given up goes on cooldown, as if it had been used
    const switchedFrom = this.committed;
    this.useCommitted();
    this.committed = held.limb;
    return [{ kind: 'commit', limb: held.limb, name: this.technique(held.limb)?.name ?? '', switchedFrom }];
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
    this.updateSlot(seconds, events);
    this.updateEnemy(events);
    this.landHits(events);
    if (this.result) return events;

    if (this.health <= 0) events.push(...this.end('lost'));
    return events;
  }

  /** A flurry ends when the indicator leaves its zone, and its technique cools down. */
  private updateFlurry(events: DuelEvent[]): void {
    const flurry = this.flurry;
    if (!flurry || inArc(this.indicator, this.rules.limbs[flurry.zone])) return;
    this.flurry = null;
    const technique = this.technique(flurry.from);
    const slot = this.slots[flurry.from];
    if (technique && slot) slot.cooldownUntil = this.clock + technique.cooldownMs;
    events.push({ kind: 'flurry-end', limb: flurry.from });
  }

  private updatePress(seconds: number, events: DuelEvent[]): void {
    const press = this.press;
    if (!press) return;
    const { stamina } = this.rules.player;

    if (press.mode === 'pending' && this.clock - press.at >= this.rules.player.holdMs) {
      if (this.committed || this.flurry) {
        // a technique says what tap and hold do: one with no hold does nothing held (no blocking)
        press.mode = 'held';
      } else if (this.stamina > 0) {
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

    if (press.mode !== 'block' && press.mode !== 'charge') return;
    this.stamina = Math.max(0, this.stamina - stamina.holdPerSecond * seconds);
    this.lastSpentAt = this.clock;
    if (this.stamina > 0) return;
    if (press.mode === 'charge') {
      // out of breath: the charge goes off where the indicator is
      events.push(...this.releaseCharge(this.indicator));
      return;
    }
    this.guardBreak(events);
  }

  /** Out of stamina while blocking: the guard drops, and the player can't act for a moment. */
  private guardBreak(events: DuelEvent[]): void {
    this.press = null;
    this.stunnedUntil = this.clock + this.rules.player.guardBreakMs;
    events.push({ kind: 'guard-break' });
  }

  private thornsWarning(events: DuelEvent[]): void {
    if (thornsOf(this.rules.enemy, this.enemyTechniques) > 0) events.push({ kind: 'thorns' });
  }

  private updateStamina(seconds: number): void {
    if (this.blocking || this.charge !== null) return;
    const { stamina } = this.rules.player;
    if (this.clock - this.lastSpentAt < stamina.pauseMs) return;
    this.stamina = refillStamina(this.stamina, seconds, stamina.regenPerSecond, stamina.max);
  }

  private updateSlot(seconds: number, events: DuelEvent[]): void {
    const held = this.heldSlot;
    if (!held) return;
    const { mana } = this.rules.player;
    const slot = this.slots[held.limb];
    if (!slot) return;
    if (!held.startedFull) {
      const pour = Math.min(mana.infusePerSecond * seconds, this.mana, mana.slotCost - slot.mana);
      if (pour <= 0) return;
      this.mana -= pour;
      slot.mana += pour;
      // float dust: a slot this close is full
      if (mana.slotCost - slot.mana < 1e-6) {
        slot.mana = mana.slotCost;
        events.push({ kind: 'infused', limb: held.limb });
        // the hold that filled it doesn't go on to shatter it
        this.heldSlot = null;
      }
      return;
    }
    // a committed technique can't be shattered out from under the button
    if (this.committed === held.limb) return;
    if (this.clock - held.at < mana.shatterMs) return;
    this.heldSlot = null;
    slot.mana = 0;
    slot.lockedUntil = this.clock + mana.lockoutMs;
    slot.cooldownUntil = 0;
    const healed = Math.min(this.rules.player.shatterHeal, this.rules.player.health - this.health);
    this.health += healed;
    events.push({ kind: 'shatter', limb: held.limb, healed });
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

  private gainMana(amount: number): number {
    const gained = Math.max(0, Math.min(amount, this.rules.player.mana.max - this.mana));
    this.mana += gained;
    return gained;
  }

  private clashMana(): number {
    return this.rules.player.mana.clash;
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

  /** Puts the committed active on cooldown and gives the button back. */
  private useCommitted(): void {
    const limb = this.committed;
    const technique = limb && this.technique(limb);
    const slot = limb && this.slots[limb];
    this.committed = null;
    if (technique && slot) slot.cooldownUntil = this.clock + technique.cooldownMs;
  }

  private tap(angle: number): DuelEvent[] {
    const { player } = this.rules;
    const events: DuelEvent[] = [];
    // a flurry under way: taps in its zone hit again, free (no stamina, no mana)
    const flurry = this.flurry;
    const flurryEffect = flurry && this.technique(flurry.from)?.effect;
    if (flurry && flurryEffect?.kind === 'flurry') {
      if (!inArc(angle, this.rules.limbs[flurry.zone])) return [{ kind: 'miss' }];
      this.strike(angle, flurryEffect.damage, flurryEffect.critDamage, false, events, false);
      return events;
    }
    if (!this.canTap) return [{ kind: 'short' }];
    const cost = (this.committed && this.technique(this.committed)?.cost) ?? player.stamina.tapCost;
    this.spend(cost, events);
    const effect = this.committedEffect();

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
      events.push({ kind: 'parry', hit, stamina: refund, mana: this.gainMana(this.clashMana()) });
      return events;
    }
    if (effect?.kind === 'evade') {
      this.useCommitted();
      const hit = this.hitAt(angle);
      if (!hit) return [{ kind: 'miss' }];
      hit.answered = true;
      return [{ kind: 'evade', hit }];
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
      return [{ kind: 'sweep', hits, mana: this.gainMana(this.clashMana() * hits.length) }];
    }

    const hit = this.hitAt(angle);
    if (hit) {
      if (!outweighs('light', hit.weight)) return [{ kind: 'too-heavy', hit }];
      hit.answered = true;
      return [{ kind: 'clash', hit, mana: this.gainMana(this.clashMana()), heavy: false }];
    }
    this.strike(angle, player.damage, player.critDamage, false, events);
    return events;
  }

  private releaseCharge(angle: number): DuelEvent[] {
    const effect = this.committedEffect();
    const built = this.charge ?? 1;
    this.press = null;
    this.useCommitted();
    if (effect?.kind !== 'charge') return [];
    const hit = this.hitAt(angle);
    if (hit) {
      hit.answered = true;
      return [{ kind: 'clash', hit, mana: this.gainMana(this.clashMana()), heavy: true }];
    }
    // exponential: weak if let go early, steep at the end
    const damage = Math.round(effect.damage + (effect.maxDamage - effect.damage) * exponential(built));
    const events: DuelEvent[] = [];
    this.strike(angle, damage, damage + effect.critBonus, true, events);
    return events;
  }

  /** A blow at `angle`: the limb it landed on (null on a miss or a ward). `mana`: whether it earns any. */
  private strike(angle: number, damage: number, critDamage: number, heavy: boolean, events: DuelEvent[], earnsMana = true): LimbId | null {
    const struck = strikeAt(angle, this.limbList);
    if (!struck) {
      events.push({ kind: 'miss' });
      return null;
    }
    const { zone, crit } = struck;
    const arc = crit ? critArc(zone) : zone;
    if (this.isWarded(zone.id)) {
      events.push({ kind: 'warded', limb: zone.id, arc });
      return null;
    }
    const dealt = crit ? critDamage : damage;
    const { mana } = this.rules.player;
    const gained = earnsMana ? this.gainMana(crit ? mana.crit : mana.hit) : 0;
    const { techniques } = this.rules.enemy;
    const brokeAt = damageLimb(techniques, this.enemyTechniques, zone.id, dealt, this.clock);
    const broke = brokeAt >= 0 ? techniques[brokeAt].name : null;
    events.push({ kind: 'strike', limb: zone.id, crit, damage: dealt, arc, heavy, mana: gained, broke });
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
    // a filled technique is cast as soon as the ring is clear, rest or not
    const ready = nextToCast(enemy.techniques, this.enemyTechniques, this.clock);
    if (ready >= 0) {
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
      damage: def.damage,
      weight: def.weight ?? 'light',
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
    const blocked = this.blocking;
    if (blocked) {
      const cost = hit.damage * this.rules.player.stamina.blockPerDamage;
      events.push({ kind: 'hurt', hit, damage: 0, blocked, stamina: cost, exhausted: this.exhausted });
      this.spend(cost, events);
      // exhausted, the guard drops; the button stays held, doing nothing
      if (this.exhausted && this.press) this.press.mode = 'held';
      return;
    }
    const exhausted = this.exhausted;
    const damage = hit.damage * (exhausted ? this.rules.player.stamina.exhaustedDamage : 1);
    if (damage > 0) this.lastBlow = damage;
    this.hurt(damage);
    events.push({ kind: 'hurt', hit, damage, blocked, stamina: 0, exhausted });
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
