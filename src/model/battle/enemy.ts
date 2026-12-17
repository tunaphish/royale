/**
 * The enemy's side of one round, played by its `behavior`: its attacks (a
 * rotation, with its actives taken in their priority whenever one is off
 * cooldown), paced in bursts; and the techniques it has this round, all
 * online from the start, which damage to a limb breaks (everything on that
 * limb, until the round ends). What each technique does is its effect's
 * module (`effects/`): this runs their hooks. The duel keeps the hits on the
 * ring and lands them, and tells the enemy what happened.
 */
import { BLOW_ORDER, effectModule, type Blow, type EffectContext, type EnemyEffect, type EnemyEffectModule } from './effects';
import { ANNOUNCE_MS } from '../../data/battle';
import { wrapAngle, type Arc } from './ring';
import { randomBetween, randomCount } from './random';
import { LIMB_ORDER, type EnemyAttackDef, type EnemyDef, type EnemyTechniqueDef, type LimbDef, type LimbId, type MoveCondition } from './types';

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
  /** A heal: landing unanswered, it heals the enemy this much instead of hurting (0: it hurts). */
  heal: number;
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
  /** The limbs it covers (armor, a ward), picked when the round starts. */
  limbs: LimbId[];
  /** What it lays on the ring (thorns), picked when the round starts. */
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
  | { kind: 'rest-end'; name: string; interrupted: boolean; healed: number }
  /** A blow on a warded limb: nothing. */
  | { kind: 'warded'; limb: LimbId; arc: Arc }
  /** A blow on a limb while the enemy's stance is up: parried, nothing (its counter comes in a `hits` event). */
  | { kind: 'parried'; limb: LimbId; arc: Arc }
  /** A blow on the same limb as the last, read and caught: no damage, and the player's actives set back `delayMs`. */
  | { kind: 'caught'; limb: LimbId; arc: Arc; delayMs: number }
  /** A limb broken: every enemy technique on it offline until the round ends. */
  | { kind: 'enemy-broken'; limb: LimbId; names: string[] };

/** What the enemy sees of the player, each frame. */
export interface EnemySees {
  /** The indicator's angle. */
  indicator: number;
  /** Holding the button: guarding, charging, sprinting. */
  holding: boolean;
  /** The player's HP, as a share of their full HP (0 to 1). */
  health: number;
}

/** How a round starts for the enemy. */
export interface EnemyStart {
  /** Ambushed by the player: its actives start on their cooldowns. */
  ambushed?: boolean;
  /** Ambushing the player: it attacks at once. */
  attacksAtOnce?: boolean;
  /** Crit zones on its hits are this many times as wide, at most their arc (the player's focus). */
  critScale?: number;
}

/** What a player's blow came to, once the enemy's defences met it. */
export interface BlowResult {
  events: EnemyEvent[];
  /** It goes no further: parried, caught or warded. */
  stopped: boolean;
  /** What armor took off it. */
  armored: number;
}

type Module = EnemyEffectModule<EnemyEffect>;

export class Enemy {
  health: number;
  /** One per technique this round, in its order. */
  readonly techniques: EnemyTechniqueState[];
  /** Damage dealt to each limb this round, toward breaking it. */
  readonly limbDamage: Record<LimbId, number> = { 'left-arm': 0, 'right-arm': 0, 'left-leg': 0, 'right-leg': 0 };
  /** An announced attack whose hits aren't on the ring yet. */
  announced: { attack: EnemyAttackDef; at: number; hitsAt: number } | null = null;
  /** A stance taken: announced, then up for a while (`effects/stance.ts`). */
  stance: Stance | null = null;
  /** A rest taken: announced, then resting (healing) from `from` until `until`; `healed` so far (`effects/rest.ts`). */
  rest: (Stance & { healed: number }) | null = null;
  /** A rush under way: attacks back to back until `until` (`effects/rush.ts`). */
  rush: { index: number; at: number; until: number } | null = null;
  /** Momentum stacks: blows of its that weren't clashed or answered (`effects/momentum.ts`). */
  momentum = 0;
  /** The limb the player's last blow came down on, for reading them (`effects/read.ts`). */
  lastLimb: LimbId | null = null;
  /** The limb the player last struck (whatever met it), for attacks aimed at it. */
  lastStruck: LimbId | null = null;
  /** What it sees of the player, as of the last update. */
  sees: EnemySees = { indicator: 0, holding: false, health: 1 };
  /** When its next action is due, in battle time. */
  nextAttackAt: number;
  /** Battle time, as of the last update. */
  clock = 0;
  /** Stagger owed: added to the wait before its next attack. */
  private stagger = 0;
  private actionsLeftInRound: number;
  /** The next attack in the rotation. */
  private rotation = 0;
  private nextHitId = 0;
  private readonly critScale: number;
  /** Each technique's module and what its hooks are handed, made once. */
  private readonly modules: Module[];
  private readonly contexts: EffectContext[];

  constructor(
    readonly def: EnemyDef,
    /** Its techniques this round. */
    readonly loadout: readonly EnemyTechniqueDef[],
    private readonly limbs: Record<LimbId, LimbDef>,
    /** The crit zone at the centre of each hit's arc, in degrees. */
    private readonly critWidth: number,
    readonly random: () => number,
    start: EnemyStart = {},
    /** Its techniques' IDs, in order, for its move rules (which then match by kind alone without them). */
    private readonly ids: readonly string[] = [],
  ) {
    this.health = def.health;
    this.critScale = start.critScale ?? 1;
    this.modules = loadout.map((technique) => effectModule(technique.effect));
    this.techniques = loadout.map((technique, i) => {
      const placed = this.modules[i].start?.(technique.effect, technique, random, limbs) ?? {};
      return {
        online: true,
        // ambushed: its actives start on their cooldowns
        readyAt: start.ambushed && 'cooldownMs' in technique.effect ? technique.effect.cooldownMs : 0,
        limbs: placed.limbs ?? [],
        arcs: placed.arcs ?? [],
      };
    });
    this.contexts = loadout.map((def, index) => ({ enemy: this, index, def, state: this.techniques[index] }));
    this.actionsLeftInRound = randomCount(random, def.behavior.pacing.actions);
    this.nextAttackAt = start.attacksAtOnce ? 0 : randomBetween(random, def.behavior.openingMs);
  }

  // ---- what its techniques add up to

  /** Whether an online technique wards `limb`. */
  isWarded(limb: LimbId): boolean {
    for (let i = 0; i < this.loadout.length; i++) {
      if (this.techniques[i].online && this.modules[i].wards?.(this.loadout[i].effect, this.contexts[i], limb)) return true;
    }
    return false;
  }

  /** How much less a blow on `limb` does: every online armor over it, added up. */
  armor(limb: LimbId): number {
    let sum = 0;
    for (let i = 0; i < this.loadout.length; i++) {
      if (this.techniques[i].online) sum += this.modules[i].armor?.(this.loadout[i].effect, this.contexts[i], limb) ?? 0;
    }
    return sum;
  }

  /** Damage a second the player takes holding the button with the indicator at `angle`: every online thorns over it. */
  thornsAt(angle: number): number {
    let sum = 0;
    for (let i = 0; i < this.loadout.length; i++) {
      if (this.techniques[i].online) sum += this.modules[i].holdDamage?.(this.loadout[i].effect, this.contexts[i], angle) ?? 0;
    }
    return sum;
  }

  /** How long wind-ups and rests take, as a multiple: every online technique's haste and a rush under way, multiplied together. */
  get haste(): number {
    let multiple = this.announceHaste;
    for (let i = 0; i < this.loadout.length; i++) {
      if (this.techniques[i].online) multiple *= this.modules[i].haste?.(this.loadout[i].effect, this.contexts[i]) ?? 1;
    }
    return multiple;
  }

  /** How wide its hits are, as a multiple: every online technique's narrowing, multiplied together. */
  get narrow(): number {
    let multiple = 1;
    for (let i = 0; i < this.loadout.length; i++) {
      if (this.techniques[i].online) multiple *= this.modules[i].narrow?.(this.loadout[i].effect, this.contexts[i]) ?? 1;
    }
    return multiple;
  }

  /** How long announcements take, as a multiple: sped up by a rush under way. */
  get announceHaste(): number {
    let multiple = 1;
    for (let i = 0; i < this.loadout.length; i++) multiple *= this.modules[i].announceHaste?.(this.loadout[i].effect, this.contexts[i]) ?? 1;
    return multiple;
  }

  /** The stacks a technique's badge shows. */
  stacks(index: number): number {
    return this.modules[index].stacks?.(this.loadout[index].effect, this.contexts[index]) ?? 0;
  }

  /** What a technique under way shows at the top of the stage, from `at` (`between`: only between its attacks). */
  shown(index: number): { at: number; between: boolean } | null {
    return this.modules[index].shown?.(this.loadout[index].effect, this.contexts[index]) ?? null;
  }

  /** The rest, once it's begun (past its announcement). */
  get resting(): (Stance & { healed: number }) | null {
    return this.rest && this.clock >= this.rest.from ? this.rest : null;
  }

  /** The stance, once it's up (past its announcement): blows on limbs are parried. */
  get stanceUp(): Stance | null {
    return this.stance && this.clock >= this.stance.from ? this.stance : null;
  }

  // ---- what happens to it

  /**
   * A player's blow is about to land on a limb: its online techniques'
   * defences meet it, in `BLOW_ORDER`, until one stops it.
   */
  meetBlow(blow: Blow): BlowResult {
    const result: BlowResult = { events: [], stopped: false, armored: 0 };
    this.lastStruck = blow.limb;
    for (const kind of BLOW_ORDER) {
      for (let i = 0; i < this.loadout.length; i++) {
        const { effect } = this.loadout[i];
        if (effect.kind !== kind || !this.techniques[i].online) continue;
        const outcome = this.modules[i].onBlow?.(effect, this.contexts[i], { ...blow, damage: blow.damage - result.armored });
        if (!outcome) continue;
        if (outcome.events) result.events.push(...outcome.events);
        result.armored += outcome.armored ?? 0;
        if (outcome.stop) {
          result.stopped = true;
          return result;
        }
      }
    }
    return result;
  }

  /**
   * A blow landed on a limb (and has been reported): what follows (a rest
   * ended), and, if it broke the limb, the break and what that ends.
   */
  afterStrike(clock: number, broke: { limb: LimbId; names: string[] } | null): EnemyEvent[] {
    const events: EnemyEvent[] = [];
    for (let i = 0; i < this.loadout.length; i++) {
      const after = this.modules[i].afterStrike?.(this.loadout[i].effect, this.contexts[i], clock);
      if (after) events.push(...after);
    }
    if (!broke) return events;
    events.push({ kind: 'enemy-broken', limb: broke.limb, names: broke.names });
    this.countered();
    for (let i = 0; i < this.loadout.length; i++) {
      if (this.loadout[i].limb !== broke.limb) continue;
      const after = this.modules[i].afterBreak?.(this.loadout[i].effect, this.contexts[i], clock);
      if (after) events.push(...after);
    }
    return events;
  }

  /** The player got the better of it: a clash, an answer, a break. */
  countered(): void {
    for (let i = 0; i < this.loadout.length; i++) this.modules[i].countered?.(this.loadout[i].effect, this.contexts[i]);
  }

  /** One of its blows got through (it hurt, or was blocked). */
  hitLanded(): void {
    for (let i = 0; i < this.loadout.length; i++) {
      if (this.techniques[i].online) this.modules[i].hitLanded?.(this.loadout[i].effect, this.contexts[i]);
    }
  }

  /** Staggered: its next attack comes `ms` later. */
  staggerFor(ms: number): void {
    this.stagger += ms;
  }

  /** What it takes to break a limb: the most `breakDamage` of the online techniques on it (0: nothing to break). */
  breakDamage(limb: LimbId): number {
    return this.loadout.reduce((most, def, i) => (def.limb === limb && this.techniques[i].online ? Math.max(most, def.breakDamage) : most), 0);
  }

  /**
   * Damage dealt to a limb, counted toward breaking it if it has techniques
   * online. A broken limb takes every technique on it offline until the
   * round ends (what they were doing stops). Returns their names if it broke.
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
      this.modules[i].offline?.(def.effect, this.contexts[i]);
    });
    return names;
  }

  // ---- time

  /**
   * Time passes: announced hits appear, whatever holds it (a stance, a rest)
   * runs its course. With the ring clear (`ringClear`), its next action
   * comes when it's due: the first of its `priority` with an active off
   * cooldown, else the next attack in its rotation. New hits come back in a
   * `hits` event.
   */
  update(clock: number, ms: number, ringClear: boolean, sees?: EnemySees): EnemyEvent[] {
    this.clock = clock;
    if (sees) this.sees = sees;
    for (let i = 0; i < this.loadout.length; i++) {
      const held = this.modules[i].hold?.(this.loadout[i].effect, this.contexts[i], clock, ms);
      if (held) return held;
    }
    if (this.announced) {
      if (clock < this.announced.hitsAt) return [];
      const hits = this.placeHits(this.announced.attack);
      this.announced = null;
      return [{ kind: 'hits', hits }];
    }
    if (!ringClear || clock < this.nextAttackAt) return [];
    const index = this.chooseActive(clock);
    if (index >= 0) {
      const { effect } = this.loadout[index];
      if ('cooldownMs' in effect) this.techniques[index].readyAt = clock + effect.cooldownMs;
      return this.modules[index].take?.(effect, this.contexts[index], clock) ?? [];
    }
    const { rotation } = this.def.behavior;
    const attack = rotation[this.rotation % rotation.length];
    this.rotation += 1;
    return this.announce(attack, clock);
  }

  /**
   * Which active it takes now: of those online, off cooldown, free to be
   * taken and allowed by their rule (`behavior.moves`), one at random by
   * weight; -1 for none.
   */
  private chooseActive(clock: number): number {
    let total = 0;
    let only = -1;
    let count = 0;
    for (let i = 0; i < this.loadout.length; i++) {
      const weight = this.moveWeight(i, clock);
      if (weight <= 0) continue;
      total += weight;
      only = i;
      count += 1;
    }
    // one choice needs no roll
    if (count <= 1) return only;
    let roll = this.random() * total;
    for (let i = 0; i < this.loadout.length; i++) {
      const weight = this.moveWeight(i, clock);
      if (weight <= 0) continue;
      roll -= weight;
      if (roll < 0) return i;
    }
    return only;
  }

  /** How much it favours a technique as its next action now: 0 if it isn't an active ready and allowed. */
  private moveWeight(i: number, clock: number): number {
    const { effect } = this.loadout[i];
    const state = this.techniques[i];
    if (!this.modules[i].take || !state.online || clock < state.readyAt) return 0;
    if (this.modules[i].blocked?.(effect, this.contexts[i])) return 0;
    // the rules naming it (by ID, else by kind): the first that holds now says how much; if none holds, not now
    const { moves } = this.def.behavior;
    const id = this.ids[i];
    const byId = moves.some((rule) => rule.use === id);
    let named = false;
    for (const rule of moves) {
      if (rule.use !== (byId ? id : effect.kind)) continue;
      named = true;
      if (!rule.when || this.holds(rule.when)) return rule.weight ?? 1;
    }
    return named ? 0 : 1;
  }

  /** Whether a move's condition holds now. */
  private holds(when: MoveCondition): boolean {
    const share = this.health / this.def.health;
    if (when.hpBelow !== undefined && !(share < when.hpBelow)) return false;
    if (when.hpAbove !== undefined && !(share >= when.hpAbove)) return false;
    if (when.playerHolding !== undefined && this.sees.holding !== when.playerHolding) return false;
    if (when.playerHpBelow !== undefined && !(this.sees.health < when.playerHpBelow)) return false;
    return true;
  }

  /** For effects: an attack is announced, its hits coming `ANNOUNCE_MS` later (sooner in a rush). */
  announce(attack: EnemyAttackDef, clock: number): EnemyEvent[] {
    this.announced = { attack, at: clock, hitsAt: clock + ANNOUNCE_MS * this.announceHaste };
    return [{ kind: 'announce', attack }];
  }

  /** An attack's hits on the ring, aimed by its `aim` (else the enemy's). */
  private placeHits(attack: EnemyAttackDef): IncomingHit[] {
    return this.hitsOf(attack, this.aimAt(attack.aim ?? this.def.behavior.aim ?? 'random'), false);
  }

  /** Where an aim points on the ring now. */
  private aimAt(aim: NonNullable<EnemyAttackDef['aim']>): number {
    if (aim === 'indicator') return this.sees.indicator;
    if (aim === 'away') return wrapAngle(this.sees.indicator + 180);
    if (aim === 'last' && this.lastStruck) return this.limbs[this.lastStruck].angle;
    return this.limbs[LIMB_ORDER[Math.floor(this.random() * LIMB_ORDER.length)]].angle;
  }

  /** For effects: an attack's hits on the ring, aimed at `aim`, sped up by haste and narrowed (`counter`: a stance's). */
  hitsOf(attack: EnemyAttackDef, aim: number, counter: boolean): IncomingHit[] {
    const haste = this.haste;
    const narrow = this.narrow;
    return attack.hits.map((hit) => {
      const landsAt = this.clock + hit.windupMs * haste;
      const width = hit.width * narrow;
      return {
        id: this.nextHitId++,
        name: hit.name ?? attack.name,
        angle: wrapAngle(aim + hit.offset),
        width,
        damage: hit.damage,
        critWidth: Math.min(width, (hit.critWidth ?? this.critWidth) * this.critScale),
        shownAt: this.clock,
        landsAt,
        answered: false,
        landed: false,
        superArmor: attack.superArmor ?? 0,
        counter,
        heal: attack.heal ?? 0,
        revealAt: attack.hiddenMs ? Math.max(this.clock, landsAt - attack.hiddenMs) : this.clock,
        staggerMs: attack.staggerMs ?? 0,
        turnAt: attack.turn ? this.clock + attack.turn.afterMs * haste : Infinity,
        turnBy: attack.turn?.by ?? 0,
        turned: false,
      };
    });
  }

  /**
   * An attack (or a stance, a rest) is over: a short gap before the burst's
   * next, or a rest once the burst is done, unless a technique paces it
   * (a rush).
   */
  attackOver(clock: number): void {
    const haste = this.haste;
    const stagger = this.stagger;
    this.stagger = 0;
    for (let i = 0; i < this.loadout.length; i++) {
      if (this.modules[i].pace?.(this.loadout[i].effect, this.contexts[i], clock, haste, stagger)) return;
    }
    const { pacing } = this.def.behavior;
    this.actionsLeftInRound -= 1;
    if (this.actionsLeftInRound > 0) {
      this.nextAttackAt = clock + randomBetween(this.random, pacing.gapMs) * haste + stagger;
      return;
    }
    this.newBurst();
    this.nextAttackAt = clock + randomBetween(this.random, pacing.restMs) * haste + stagger;
  }

  /** For effects: a new burst, its number of actions picked. */
  newBurst(): void {
    this.actionsLeftInRound = randomCount(this.random, this.def.behavior.pacing.actions);
  }

  /** The round is over: nothing more is announced or under way. */
  stop(): void {
    this.announced = null;
    this.stance = null;
    this.rush = null;
    this.rest = null;
  }
}
