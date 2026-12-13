/**
 * The enemy's side of a duel: its attacks (a rotation, with signature attacks
 * and stances woven in off cooldown), paced in rounds; and its escalation, a
 * technique timer that casts the next technique in its script (stage by
 * stage, shuffled within one), which damage to its limb can break (back to
 * the queue). The duel keeps the hits on the ring and lands them; this
 * decides what comes, and when, and what its techniques do to blows (wards,
 * armor, a stance, momentum).
 */
import { wrapAngle } from './ring';
import { LIMB_ORDER, type EnemyAttackDef, type EnemyDef, type LimbDef, type LimbId } from './types';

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
}

export interface EnemyTechniqueState {
  online: boolean;
  /** Damage dealt to its limb since it came online; `breakDamage` breaks it. */
  damage: number;
  /** Times it's been broken. */
  broken: number;
  /** A signature attack or a stance: when it's off cooldown, in battle time. */
  readyAt: number;
  /** Armor: the limbs it covers, picked when it's cast. */
  limbs: LimbId[];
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
  /** The enemy starts casting a technique: announced, in its pose, online `castMs` later. */
  | { kind: 'cast'; limb: LimbId; name: string; pose: string | null }
  | { kind: 'enemy-online'; limb: LimbId; name: string }
  /** The enemy takes a stance: announced now, up from `from` until `until`. */
  | { kind: 'stance'; name: string; from: number; until: number }
  /** The stance is over: its time ran out, or a big enough charge (or a break) `broke` it. */
  | { kind: 'stance-end'; name: string; broken: boolean };

const randomBetween = (random: () => number, [min, max]: [number, number]): number => min + random() * (max - min);
const randomCount = (random: () => number, [min, max]: [number, number]): number => min + Math.floor(random() * (max - min + 1));

/** Shuffles in place (Fisher–Yates). */
const shuffle = <T>(random: () => number, items: T[]): T[] => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};

/**
 * The script's order, by index: stage by stage, lowest first, shuffled within
 * a stage; without stages, as listed.
 */
export const scriptOrder = (def: EnemyDef, random: () => number): number[] => {
  const stages = [...new Set(def.techniques.map((t, i) => t.stage ?? i))].sort((a, b) => a - b);
  return stages.flatMap((stage) => shuffle(random, def.techniques.flatMap((t, i) => ((t.stage ?? i) === stage ? [i] : []))));
};
export class Enemy {
  health: number;
  readonly techniques: EnemyTechniqueState[];
  /** Techniques waiting to be cast, by index, next first. */
  readonly castQueue: number[];
  /** The technique timer, in ms: full at `techniqueMs`. */
  charge = 0;
  /** A technique being cast (its index), online at `until`. */
  casting: { index: number; at: number; until: number } | null = null;
  /** An announced attack whose hits aren't on the ring yet. */
  announced: { attack: EnemyAttackDef; at: number; hitsAt: number } | null = null;
  /** A stance taken: announced, then up for a while. */
  stance: Stance | null = null;
  /** Momentum stacks: blows of its that weren't clashed or answered. */
  momentum = 0;
  private nextAttackAt: number;
  private actionsLeftInRound: number;
  /** The next attack in the rotation. */
  private rotation = 0;
  private nextHitId = 0;

  constructor(
    readonly def: EnemyDef,
    private readonly limbs: Record<LimbId, LimbDef>,
    /** The crit zone at the centre of each hit's arc, in degrees. */
    private readonly critWidth: number,
    private readonly random: () => number,
    /** Ambushed by the player: no. Ambushing them: they attack at once. */
    attacksAtOnce: boolean,
  ) {
    this.health = def.health;
    this.techniques = def.techniques.map(() => ({ online: false, damage: 0, broken: 0, readyAt: 0, limbs: [] }));
    this.castQueue = scriptOrder(def, random);
    this.actionsLeftInRound = randomCount(random, def.rounds.actions);
    this.nextAttackAt = attacksAtOnce ? 0 : randomBetween(random, def.openingMs);
  }

  /** How full the technique timer is, 0 to 1. */
  get techniqueProgress(): number {
    return Math.min(1, this.charge / this.def.techniqueMs);
  }

  /** Whether an online ward covers `limb`. */
  isWarded(limb: LimbId): boolean {
    return this.def.techniques.some((def, i) => this.techniques[i].online && def.effect.kind === 'ward' && def.effect.limbs.includes(limb));
  }

  /** Damage a second the player takes while holding the button, from every online thorns. */
  get thorns(): number {
    return this.def.techniques.reduce((sum, def, i) => (this.techniques[i].online && def.effect.kind === 'thorns' ? sum + def.effect.damagePerSecond : sum), 0);
  }

  /** How long wind-ups and rests take, as a multiple: every online haste, and momentum, multiplied together. */
  get haste(): number {
    return this.def.techniques.reduce((m, def, i) => {
      if (!this.techniques[i].online) return m;
      if (def.effect.kind === 'haste') return m * def.effect.multiplier;
      if (def.effect.kind === 'momentum') return m * Math.max(0, 1 - def.effect.perStack * this.momentum);
      return m;
    }, 1);
  }

  /** How much less a blow on `limb` does: every online armor covering it, added up. */
  armor(limb: LimbId): number {
    return this.def.techniques.reduce((sum, def, i) => {
      const state = this.techniques[i];
      return state.online && def.effect.kind === 'armor' && state.limbs.includes(limb) ? sum + def.effect.reduction : sum;
    }, 0);
  }

  /** The stance, once it's up (past its announcement): blows on limbs are parried. */
  get stanceUp(): Stance | null {
    return this.stance && this.clock >= this.stance.from ? this.stance : null;
  }

  /** The online momentum's most stacks, or 0 if none is online. */
  private get maxMomentum(): number {
    return this.def.techniques.reduce((most, def, i) => (this.techniques[i].online && def.effect.kind === 'momentum' ? Math.max(most, def.effect.maxStacks) : most), 0);
  }

  /** One of its blows wasn't clashed or answered: a stack, if momentum is online. */
  gainMomentum(): void {
    this.momentum = Math.min(this.maxMomentum, this.momentum + 1);
  }

  /** A clash, an answer or a break: every stack gone. */
  loseMomentum(): void {
    this.momentum = 0;
  }

  /** How long a signature attack or stance has left on its cooldown, as a fraction of it (0 when ready, or neither). */
  signatureCooldown(i: number): number {
    const def = this.def.techniques[i];
    const state = this.techniques[i];
    return (def.effect.kind === 'attack' || def.effect.kind === 'stance') && state.online ? Math.max(0, state.readyAt - this.clock) / def.effect.cooldownMs : 0;
  }

  private clock = 0;

  /**
   * Damage dealt to a limb, counted toward breaking its technique if that's
   * online (`breakDamage` worth). A broken technique goes offline, to the back
   * of the queue. Returns its name if it broke.
   */
  damageLimb(limb: LimbId, damage: number): string | null {
    const i = this.def.techniques.findIndex((def) => def.limb === limb);
    if (i < 0 || !this.techniques[i].online) return null;
    const state = this.techniques[i];
    state.damage += damage;
    if (state.damage < this.def.techniques[i].breakDamage) return null;
    state.online = false;
    state.damage = 0;
    state.broken += 1;
    state.limbs = [];
    this.castQueue.push(i);
    return this.def.techniques[i].name;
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
    return [{ kind: 'stance-end', name: this.def.techniques[stance.index].name, broken: true }];
  }

  /** A stance's counter, struck back where a parried blow landed (`angle`). */
  counterHits(angle: number): IncomingHit[] {
    const stance = this.stanceUp;
    const effect = stance ? this.def.techniques[stance.index].effect : null;
    if (effect?.kind !== 'stance') return [];
    return this.hitsOf(effect.counter, angle, true);
  }

  /**
   * Time passes: the technique timer fills, a cast finishes, announced hits
   * appear. With the ring clear (`ringClear`), the next technique is cast if
   * the timer is full (rest or not), else the next attack is announced when
   * it's due. New hits come back in a `hits` event.
   */
  update(clock: number, ms: number, ringClear: boolean): EnemyEvent[] {
    this.clock = clock;
    this.charge = Math.min(this.def.techniqueMs, this.charge + ms);
    const { def } = this;

    if (this.casting) {
      if (clock < this.casting.until) return [];
      const { index } = this.casting;
      this.casting = null;
      const state = this.techniques[index];
      state.online = true;
      state.damage = 0;
      // a signature attack (or a stance) is ready the moment it's cast
      state.readyAt = 0;
      const technique = def.techniques[index];
      // armor covers limbs picked at random, anew each cast
      if (technique.effect.kind === 'armor') state.limbs = shuffle(this.random, [...LIMB_ORDER]).slice(0, technique.effect.limbs);
      // a breath before the next attack, so it doesn't land on top of the cast
      this.nextAttackAt = Math.max(this.nextAttackAt, clock + def.rounds.gapMs[0]);
      return [{ kind: 'enemy-online', limb: technique.limb, name: technique.name }];
    }
    if (this.stance) {
      if (clock < this.stance.until) return [];
      const { index } = this.stance;
      this.stance = null;
      this.attackOver(clock);
      return [{ kind: 'stance-end', name: def.techniques[index].name, broken: false }];
    }
    if (this.announced) {
      if (clock < this.announced.hitsAt) return [];
      const hits = this.placeHits(this.announced.attack);
      this.announced = null;
      return [{ kind: 'hits', hits }];
    }
    if (!ringClear) return [];
    if (this.charge >= def.techniqueMs && this.castQueue.length > 0) {
      const index = this.castQueue.shift()!;
      this.charge = 0;
      const technique = def.techniques[index];
      this.casting = { index, at: clock, until: clock + def.castMs };
      return [{ kind: 'cast', limb: technique.limb, name: technique.name, pose: technique.pose ?? null }];
    }
    if (clock < this.nextAttackAt) return [];
    const stance = this.nextStance(clock);
    if (stance) return stance;
    const attack = this.nextAttack(clock);
    this.announced = { attack, at: clock, hitsAt: clock + def.announceMs };
    return [{ kind: 'announce', attack }];
  }

  /** A stance off cooldown is taken in place of an attack: announced for `announceMs`, then up. */
  private nextStance(clock: number): EnemyEvent[] | null {
    const { def } = this;
    const index = def.techniques.findIndex((t, j) => this.techniques[j].online && t.effect.kind === 'stance' && clock >= this.techniques[j].readyAt);
    const effect = index >= 0 ? def.techniques[index].effect : null;
    if (effect?.kind !== 'stance') return null;
    this.techniques[index].readyAt = clock + effect.cooldownMs;
    const from = clock + def.announceMs;
    this.stance = { index, at: clock, from, until: from + effect.durationMs };
    return [{ kind: 'stance', name: def.techniques[index].name, from, until: this.stance.until }];
  }

  /** A signature attack off cooldown cuts in; otherwise the rotation goes on. */
  private nextAttack(clock: number): EnemyAttackDef {
    const { def } = this;
    const i = def.techniques.findIndex((t, j) => this.techniques[j].online && t.effect.kind === 'attack' && clock >= this.techniques[j].readyAt);
    const effect = i >= 0 ? def.techniques[i].effect : null;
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
    return attack.hits.map((hit) => ({
      id: this.nextHitId++,
      name: hit.name ?? attack.name,
      angle: wrapAngle(aim + hit.offset),
      width: hit.width,
      damage: hit.damage,
      critWidth: Math.min(hit.width, this.critWidth),
      shownAt: this.clock,
      landsAt: this.clock + hit.windupMs * haste,
      answered: false,
      landed: false,
      superArmor: attack.superArmor ?? 0,
      counter,
    }));
  }

  /** The attack's last hit has landed: a short gap before the round's next, or a rest once the round is over. */
  attackOver(clock: number): void {
    const { rounds } = this.def;
    const haste = this.haste;
    this.actionsLeftInRound -= 1;
    if (this.actionsLeftInRound > 0) {
      this.nextAttackAt = clock + randomBetween(this.random, rounds.gapMs) * haste;
      return;
    }
    this.actionsLeftInRound = randomCount(this.random, rounds.actions);
    this.nextAttackAt = clock + randomBetween(this.random, rounds.restMs) * haste;
  }

  /** The fight is over: nothing more is cast or announced. */
  stop(): void {
    this.casting = null;
    this.announced = null;
    this.stance = null;
  }
}
