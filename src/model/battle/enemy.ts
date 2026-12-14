/**
 * The enemy's side of one round: its attacks (a rotation, with signature
 * attacks, stances, rests and rushes woven in off cooldown), paced in bursts;
 * and the techniques it has this round, all online from the start, which
 * damage to a limb breaks (everything on that limb, until the round ends).
 * The duel keeps the hits on the ring and lands them; this decides what
 * comes, and when, and what its techniques do to blows (wards, armor, a
 * stance, momentum, a read).
 */
import { inArc, wrapAngle, type Arc } from './ring';
import { LIMB_ORDER, type EnemyAttackDef, type EnemyDef, type EnemyTechniqueDef, type LimbDef, type LimbId } from './types';

/** An enemy blow on the ring. */
export interface IncomingHit {
  id: number;
  name: string;
  angle: number;
  width: number;
  damage: number;
  /** Its crit zone's width, at the centre of its arc: a defensive tap there is a crit. */
  critWidth: number;
  shownAt: number;
  landsAt: number;
  /** Cancelled by the player: drawn no more, lands harmlessly. */
  answered: boolean;
  landed: boolean;
  /** Super armor: it can't be clashed; a blow into it goes through at this share (0: none). */
  superArmor: number;
  /** A stance's counter: it isn't one of the round's attacks. */
  counter: boolean;
  /** When it shows on the ring: `shownAt`, or later for a draw (hidden until the last `hiddenMs`). */
  revealAt: number;
  /** A crit clash or answer on it staggers the enemy this long (0: it doesn't). */
  staggerMs: number;
  /** A turning cut: when it jumps (Infinity: never), and how far. Untouchable until it has. */
  turnAt: number;
  turnBy: number;
  turned: boolean;
}

export interface EnemyTechniqueState {
  /** Online until its limb breaks. */
  online: boolean;
  /** An active: when it's off cooldown, in battle time. */
  readyAt: number;
  /** Armor: the limbs it covers, picked when it's cast. */
  limbs: LimbId[];
  /** Thorns: where they are on the ring, picked each round. */
  arcs: Arc[];
}

/** A stance: announced at `at`, up from `from` to `until`. */
export interface Stance {
  index: number;
  at: number;
  from: number;
  until: number;
}

/** What the enemy does that the duel reports. */
export type EnemyEvent =
  | { kind: 'announce'; attack: EnemyAttackDef }
  | { kind: 'hits'; hits: IncomingHit[] }
  /** The enemy takes a stance: announced now, up from `from` until `until`. */
  | { kind: 'stance'; name: string; from: number; until: number }
  /** The stance is over: its time ran out, or a big enough charge (or a break) `broke` it. */
  | { kind: 'stance-end'; name: string; broken: boolean }
  /** A rush starts: announced as `name`, attacks back to back until `until`. */
  | { kind: 'rush'; name: string; at: number; until: number }
  /** The enemy rests: announced now, resting (and healing) from `from` until `until`. */
  | { kind: 'rest'; name: string; from: number; until: number }
  /** The rest is over: its time ran out, or a blow `interrupted` it. `healed`: HP it got back. */
  | { kind: 'rest-end'; name: string; interrupted: boolean; healed: number };

const randomBetween = (random: () => number, [min, max]: [number, number]): number => min + random() * (max - min);
const randomCount = (random: () => number, [min, max]: [number, number]): number => min + Math.floor(random() * (max - min + 1));

/** Shuffles in place (Fisher–Yates). */
export const shuffle = <T>(random: () => number, items: T[]): T[] => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};

/**
 * Thorns' place on the ring: `count` limbs at random, each covered and
 * spilling past its edges by a random amount from `spread` on either side.
 */
const thornArcs = (random: () => number, limbs: Record<LimbId, LimbDef>, count: number, spread: [number, number]): Arc[] =>
  shuffle(random, [...LIMB_ORDER]).slice(0, count).map((limb) => {
    const zone = limbs[limb];
    const before = randomBetween(random, spread);
    const after = randomBetween(random, spread);
    const width = zone.width + before + after;
    return { angle: wrapAngle(zone.angle - zone.width / 2 - before + width / 2), width };
  });

/** How a round starts for the enemy. */
export interface EnemyStart {
  /** Ambushed by the player: its actives start on their cooldowns. */
  ambushed?: boolean;
  /** Ambushing the player: it attacks at once. */
  attacksAtOnce?: boolean;
  /** Crit zones on its hits are this many times as wide, at most their arc (the player's focus). */
  critScale?: number;
}

export class Enemy {
  health: number;
  /** One per technique this round, in its order. */
  readonly techniques: EnemyTechniqueState[];
  /** Damage dealt to each limb this round, toward breaking it. */
  readonly limbDamage: Record<LimbId, number> = { 'left-arm': 0, 'right-arm': 0, 'left-leg': 0, 'right-leg': 0 };
  /** An announced attack whose hits aren't on the ring yet. */
  announced: { attack: EnemyAttackDef; at: number; hitsAt: number } | null = null;
  /** A stance taken: announced, then up for a while. */
  stance: Stance | null = null;
  /** Momentum stacks: blows of its that weren't clashed or answered. */
  momentum = 0;
  /** A rest taken: announced, then resting (healing) from `from` until `until`; `healed` so far. */
  rest: (Stance & { healed: number }) | null = null;
  /** A rush under way: attacks back to back until `until`. */
  rush: { index: number; at: number; until: number } | null = null;
  /** The limb the player's last blow came down on, for reading them. */
  lastLimb: LimbId | null = null;
  /** Stagger owed: added to the wait before its next attack. */
  private stagger = 0;
  private nextAttackAt: number;
  private actionsLeftInRound: number;
  /** The next attack in the rotation. */
  private rotation = 0;
  private nextHitId = 0;

  private readonly critScale: number;

  constructor(
    readonly def: EnemyDef,
    /** Its techniques this round. */
    readonly loadout: readonly EnemyTechniqueDef[],
    private readonly limbs: Record<LimbId, LimbDef>,
    /** The crit zone at the centre of each hit's arc, in degrees. */
    private readonly critWidth: number,
    private readonly random: () => number,
    start: EnemyStart = {},
  ) {
    this.health = def.health;
    this.critScale = start.critScale ?? 1;
    this.techniques = loadout.map((technique) => ({
      online: true,
      // ambushed: its actives start on their cooldowns
      readyAt: start.ambushed && 'cooldownMs' in technique.effect ? technique.effect.cooldownMs : 0,
      // armor covers limbs picked at random, anew each round
      limbs: technique.effect.kind === 'armor' ? shuffle(random, [...LIMB_ORDER]).slice(0, technique.effect.limbs) : [],
      arcs: technique.effect.kind === 'thorns' ? thornArcs(random, limbs, technique.effect.limbs, technique.effect.spread) : [],
    }));
    this.actionsLeftInRound = randomCount(random, def.pacing.actions);
    this.nextAttackAt = start.attacksAtOnce ? 0 : randomBetween(random, def.openingMs);
  }

  /** Whether an online ward covers `limb`. */
  isWarded(limb: LimbId): boolean {
    return this.loadout.some((def, i) => this.techniques[i].online && def.effect.kind === 'ward' && def.effect.limbs.includes(limb));
  }

  /** Damage a second the player takes holding the button with the indicator at `angle`: every online thorns over it. */
  thornsAt(angle: number): number {
    let sum = 0;
    for (let i = 0; i < this.loadout.length; i++) {
      const { effect } = this.loadout[i];
      const state = this.techniques[i];
      if (effect.kind !== 'thorns' || !state.online) continue;
      for (const arc of state.arcs) {
        if (inArc(angle, arc)) {
          sum += effect.damagePerSecond;
          break;
        }
      }
    }
    return sum;
  }

  /** How long wind-ups and rests take, as a multiple: every online haste, momentum and a rush under way, multiplied together. */
  get haste(): number {
    return this.rushHaste * this.loadout.reduce((m, def, i) => {
      if (!this.techniques[i].online) return m;
      if (def.effect.kind === 'haste') return m * def.effect.multiplier;
      if (def.effect.kind === 'momentum') return m * Math.max(0, 1 - def.effect.perStack * this.momentum);
      return m;
    }, 1);
  }

  /** A rush under way speeds announcements and wind-ups up: its `haste`, else 1. */
  private get rushHaste(): number {
    const effect = this.rush ? this.loadout[this.rush.index].effect : null;
    return effect?.kind === 'rush' ? effect.haste : 1;
  }

  /** How much less a blow on `limb` does: every online armor covering it, added up. */
  armor(limb: LimbId): number {
    return this.loadout.reduce((sum, def, i) => {
      const state = this.techniques[i];
      return state.online && def.effect.kind === 'armor' && state.limbs.includes(limb) ? sum + def.effect.reduction : sum;
    }, 0);
  }

  /** The rest, once it's begun (past its announcement): a blow that lands ends it. */
  get resting(): (Stance & { healed: number }) | null {
    return this.rest && this.clock >= this.rest.from ? this.rest : null;
  }

  /**
   * A blow landed during the rest: it's over, the enemy flustered (its next
   * attack later). The round goes on as after an attack.
   */
  interruptRest(clock: number): EnemyEvent[] {
    const rest = this.resting;
    if (!rest) return [];
    const effect = this.loadout[rest.index].effect;
    this.rest = null;
    if (effect.kind === 'rest') this.staggerFor(effect.flusterMs);
    this.attackOver(clock);
    return [{ kind: 'rest-end', name: this.loadout[rest.index].name, interrupted: true, healed: rest.healed }];
  }

  /** The stance, once it's up (past its announcement): blows on limbs are parried. */
  get stanceUp(): Stance | null {
    return this.stance && this.clock >= this.stance.from ? this.stance : null;
  }

  /** The online momentum's most stacks, or 0 if none is online. */
  private get maxMomentum(): number {
    return this.loadout.reduce((most, def, i) => (this.techniques[i].online && def.effect.kind === 'momentum' ? Math.max(most, def.effect.maxStacks) : most), 0);
  }

  /**
   * A blow comes down on `limb`: if an online read sees it's the same limb as
   * the last, it's caught, and this is how long it sets the player's actives back (else null).
   */
  reads(limb: LimbId): number | null {
    const same = this.lastLimb === limb;
    this.lastLimb = limb;
    if (!same) return null;
    const i = this.loadout.findIndex((t, j) => this.techniques[j].online && t.effect.kind === 'read');
    const effect = i >= 0 ? this.loadout[i].effect : null;
    return effect?.kind === 'read' ? effect.delayMs : null;
  }

  /** Staggered: its next attack comes `ms` later. */
  staggerFor(ms: number): void {
    this.stagger += ms;
  }

  /** One of its blows wasn't clashed or answered: a stack, if momentum is online. */
  gainMomentum(): void {
    this.momentum = Math.min(this.maxMomentum, this.momentum + 1);
  }

  /** A clash, an answer or a break: every stack gone. */
  loseMomentum(): void {
    this.momentum = 0;
  }

  private clock = 0;

  /** What it takes to break a limb: the most `breakDamage` of the online techniques on it (0: nothing to break). */
  breakDamage(limb: LimbId): number {
    return this.loadout.reduce((most, def, i) => (def.limb === limb && this.techniques[i].online ? Math.max(most, def.breakDamage) : most), 0);
  }

  /**
   * Damage dealt to a limb, counted toward breaking it if it has techniques
   * online. A broken limb takes every technique on it offline until the
   * round ends. Returns their names if it broke.
   */
  damageLimb(limb: LimbId, damage: number): string[] | null {
    const breakAt = this.breakDamage(limb);
    if (breakAt <= 0) return null;
    this.limbDamage[limb] += damage;
    if (this.limbDamage[limb] < breakAt) return null;
    const names: string[] = [];
    this.loadout.forEach((def, i) => {
      const state = this.techniques[i];
      if (def.limb !== limb || !state.online) return;
      state.online = false;
      state.limbs = [];
      names.push(def.name);
      // a rush or rest whose technique broke is over: the round goes on as usual
      if (this.rush?.index === i) this.rush = null;
      if (this.rest?.index === i) this.rest = null;
    });
    return names;
  }

  /**
   * The stance ends early: broken by a charge, or its technique broken. The
   * round goes on as after an attack.
   */
  breakStance(clock: number): EnemyEvent[] {
    const stance = this.stance;
    if (!stance) return [];
    this.stance = null;
    this.attackOver(clock);
    return [{ kind: 'stance-end', name: this.loadout[stance.index].name, broken: true }];
  }

  /** A stance's counter, struck back where a parried blow landed (`angle`). */
  counterHits(angle: number): IncomingHit[] {
    const stance = this.stanceUp;
    const effect = stance ? this.loadout[stance.index].effect : null;
    if (effect?.kind !== 'stance') return [];
    return this.hitsOf(effect.counter, angle, true);
  }

  /**
   * Time passes: announced hits appear, a stance or rest runs its course.
   * With the ring clear (`ringClear`), the next attack (or stance, rest,
   * rush) comes when it's due. New hits come back in a `hits` event.
   */
  update(clock: number, ms: number, ringClear: boolean): EnemyEvent[] {
    this.clock = clock;
    const { def } = this;

    if (this.rest) {
      const rest = this.rest;
      const effect = this.loadout[rest.index].effect;
      // healing while it rests, up to its most a rest (and its health)
      if (effect.kind === 'rest' && clock > rest.from) {
        const heal = Math.min(effect.healPerSecond * (Math.min(ms, clock - rest.from) / 1000), effect.maxHeal - rest.healed, def.health - this.health);
        if (heal > 0) {
          this.health += heal;
          rest.healed += heal;
        }
      }
      if (clock < rest.until) return [];
      this.rest = null;
      this.attackOver(clock);
      return [{ kind: 'rest-end', name: this.loadout[rest.index].name, interrupted: false, healed: rest.healed }];
    }
    if (this.stance) {
      if (clock < this.stance.until) return [];
      const { index } = this.stance;
      this.stance = null;
      this.attackOver(clock);
      return [{ kind: 'stance-end', name: this.loadout[index].name, broken: false }];
    }
    if (this.announced) {
      if (clock < this.announced.hitsAt) return [];
      const hits = this.placeHits(this.announced.attack);
      this.announced = null;
      return [{ kind: 'hits', hits }];
    }
    if (!ringClear) return [];
    if (clock < this.nextAttackAt) return [];
    const rush = this.nextRush(clock);
    if (rush) return rush;
    const stance = this.nextStance(clock);
    if (stance) return stance;
    const rest = this.nextRest(clock);
    if (rest) return rest;
    const attack = this.nextAttack(clock);
    this.announced = { attack, at: clock, hitsAt: clock + def.announceMs * this.rushHaste };
    return [{ kind: 'announce', attack }];
  }

  /** A rush off cooldown (and not under way) starts in place of an attack: announced, its first attack after `announceMs`. */
  private nextRush(clock: number): EnemyEvent[] | null {
    if (this.rush) return null;
    const { def, loadout } = this;
    const index = loadout.findIndex((t, j) => this.techniques[j].online && t.effect.kind === 'rush' && clock >= this.techniques[j].readyAt);
    const effect = index >= 0 ? this.loadout[index].effect : null;
    if (effect?.kind !== 'rush') return null;
    this.techniques[index].readyAt = clock + effect.cooldownMs;
    this.rush = { index, at: clock, until: clock + def.announceMs + effect.durationMs };
    this.nextAttackAt = clock + def.announceMs;
    return [{ kind: 'rush', name: this.loadout[index].name, at: clock, until: this.rush.until }];
  }

  /** A rest off cooldown is taken in place of an attack: announced for `announceMs`, then resting. */
  private nextRest(clock: number): EnemyEvent[] | null {
    const { def, loadout } = this;
    const index = loadout.findIndex((t, j) => this.techniques[j].online && t.effect.kind === 'rest' && clock >= this.techniques[j].readyAt);
    const effect = index >= 0 ? this.loadout[index].effect : null;
    if (effect?.kind !== 'rest') return null;
    this.techniques[index].readyAt = clock + effect.cooldownMs;
    const from = clock + def.announceMs;
    this.rest = { index, at: clock, from, until: from + effect.durationMs, healed: 0 };
    return [{ kind: 'rest', name: this.loadout[index].name, from, until: this.rest.until }];
  }

  /** A stance off cooldown is taken in place of an attack: announced for `announceMs`, then up. */
  private nextStance(clock: number): EnemyEvent[] | null {
    const { def, loadout } = this;
    const index = loadout.findIndex((t, j) => this.techniques[j].online && t.effect.kind === 'stance' && clock >= this.techniques[j].readyAt);
    const effect = index >= 0 ? this.loadout[index].effect : null;
    if (effect?.kind !== 'stance') return null;
    this.techniques[index].readyAt = clock + effect.cooldownMs;
    const from = clock + def.announceMs;
    this.stance = { index, at: clock, from, until: from + effect.durationMs };
    return [{ kind: 'stance', name: this.loadout[index].name, from, until: this.stance.until }];
  }

  /** A signature attack off cooldown cuts in; otherwise the rotation goes on. */
  private nextAttack(clock: number): EnemyAttackDef {
    const { def } = this;
    const i = this.loadout.findIndex((t, j) => this.techniques[j].online && t.effect.kind === 'attack' && clock >= this.techniques[j].readyAt);
    const effect = i >= 0 ? this.loadout[i].effect : null;
    if (effect?.kind === 'attack') {
      this.techniques[i].readyAt = clock + effect.cooldownMs;
      return effect.attack;
    }
    const attack = def.attacks[this.rotation % def.attacks.length];
    this.rotation += 1;
    return attack;
  }

  /** An attack's hits on the ring, aimed at a random limb. */
  private placeHits(attack: EnemyAttackDef): IncomingHit[] {
    const aim = this.limbs[LIMB_ORDER[Math.floor(this.random() * LIMB_ORDER.length)]].angle;
    return this.hitsOf(attack, aim, false);
  }

  /** An attack's hits on the ring, aimed at `aim`, sped up by haste. */
  private hitsOf(attack: EnemyAttackDef, aim: number, counter: boolean): IncomingHit[] {
    const haste = this.haste;
    return attack.hits.map((hit) => {
      const landsAt = this.clock + hit.windupMs * haste;
      return {
        id: this.nextHitId++,
        name: hit.name ?? attack.name,
        angle: wrapAngle(aim + hit.offset),
        width: hit.width,
        damage: hit.damage,
        critWidth: Math.min(hit.width, (hit.critWidth ?? this.critWidth) * this.critScale),
        shownAt: this.clock,
        landsAt,
        answered: false,
        landed: false,
        superArmor: attack.superArmor ?? 0,
        counter,
        revealAt: attack.hiddenMs ? Math.max(this.clock, landsAt - attack.hiddenMs) : this.clock,
        staggerMs: attack.staggerMs ?? 0,
        turnAt: attack.turn ? this.clock + attack.turn.afterMs * haste : Infinity,
        turnBy: attack.turn?.by ?? 0,
        turned: false,
      };
    });
  }

  /** The attack's last hit has landed: a short gap before the round's next, or a rest once the round is over. */
  attackOver(clock: number): void {
    const { pacing } = this.def;
    const haste = this.haste;
    const stagger = this.stagger;
    this.stagger = 0;
    // a rush: back to back until it's over, then its rest
    const rush = this.rush;
    const effect = rush ? this.loadout[rush.index].effect : null;
    if (rush && effect?.kind === 'rush') {
      if (clock < rush.until) {
        // the gap is the rush's own, not sped up again by it
        this.nextAttackAt = clock + randomBetween(this.random, effect.gapMs) * (haste / effect.haste) + stagger;
        return;
      }
      this.rush = null;
      this.actionsLeftInRound = randomCount(this.random, pacing.actions);
      this.nextAttackAt = clock + effect.restMs * (haste / effect.haste) + stagger;
      return;
    }
    this.actionsLeftInRound -= 1;
    if (this.actionsLeftInRound > 0) {
      this.nextAttackAt = clock + randomBetween(this.random, pacing.gapMs) * haste + stagger;
      return;
    }
    this.actionsLeftInRound = randomCount(this.random, pacing.actions);
    this.nextAttackAt = clock + randomBetween(this.random, pacing.restMs) * haste + stagger;
  }

  /** The round is over: nothing more is announced. */
  stop(): void {
    this.announced = null;
    this.stance = null;
    this.rush = null;
    this.rest = null;
  }
}
