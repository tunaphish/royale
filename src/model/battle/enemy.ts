/**
 * The enemy's side of a duel: its attacks (a rotation, with signature attacks
 * woven in off cooldown), paced in rounds; and its escalation, a technique
 * timer that casts the next technique in its script, which damage to its limb
 * can break (back to the queue). The duel keeps the hits on the ring and
 * lands them; this decides what comes, and when.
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
}

export interface EnemyTechniqueState {
  online: boolean;
  /** Damage dealt to its limb since it came online; `breakDamage` breaks it. */
  damage: number;
  /** Times it's been broken. */
  broken: number;
  /** A signature attack: when it's off cooldown, in battle time. */
  readyAt: number;
}

/** What the enemy does that the duel reports. */
export type EnemyEvent =
  | { kind: 'announce'; attack: EnemyAttackDef }
  | { kind: 'hits'; hits: IncomingHit[] }
  /** The enemy starts casting a technique: announced, in its pose, online `castMs` later. */
  | { kind: 'cast'; limb: LimbId; name: string; pose: string | null }
  | { kind: 'enemy-online'; limb: LimbId; name: string };

const randomBetween = (random: () => number, [min, max]: [number, number]): number => min + random() * (max - min);
const randomCount = (random: () => number, [min, max]: [number, number]): number => min + Math.floor(random() * (max - min + 1));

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
    this.techniques = def.techniques.map(() => ({ online: false, damage: 0, broken: 0, readyAt: 0 }));
    this.castQueue = def.techniques.map((_, i) => i);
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

  /** How long wind-ups and rests take, as a multiple: every online haste, multiplied together. */
  get haste(): number {
    return this.def.techniques.reduce((m, def, i) => (this.techniques[i].online && def.effect.kind === 'haste' ? m * def.effect.multiplier : m), 1);
  }

  /** How long a signature attack has left on its cooldown, as a fraction of it (0 when ready, or not a signature). */
  signatureCooldown(i: number): number {
    const def = this.def.techniques[i];
    const state = this.techniques[i];
    return def.effect.kind === 'attack' && state.online ? Math.max(0, state.readyAt - this.clock) / def.effect.cooldownMs : 0;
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
    this.castQueue.push(i);
    return this.def.techniques[i].name;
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
      // a signature attack is ready the moment it's cast
      state.readyAt = 0;
      const technique = def.techniques[index];
      // a breath before the next attack, so it doesn't land on top of the cast
      this.nextAttackAt = Math.max(this.nextAttackAt, clock + def.rounds.gapMs[0]);
      return [{ kind: 'enemy-online', limb: technique.limb, name: technique.name }];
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
    const attack = this.nextAttack(clock);
    this.announced = { attack, at: clock, hitsAt: clock + def.announceMs };
    return [{ kind: 'announce', attack }];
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

  /** An attack's hits on the ring, aimed at a random limb, sped up by haste. */
  private placeHits(attack: EnemyAttackDef): IncomingHit[] {
    const aim = this.limbs[LIMB_ORDER[Math.floor(this.random() * LIMB_ORDER.length)]].angle;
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
  }
}
