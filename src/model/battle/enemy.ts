/**
 * The enemy's side of one round, played by its `behavior`: its cadence
 * (bursts of actions and rests between them); its rotation, what it does
 * (plain attacks and its actives, at random by weight among what's allowed,
 * past their waits and cooldowns); its four hit zones; and its techniques, all on from the start. What each
 * technique does is its effect's module (`effects/`): this runs their hooks.
 * The duel keeps the hits on the ring and lands them, and tells the enemy
 * what happened.
 */
import { BLOW_ORDER, effectModule, isActiveEffect, type Blow, type CurseKind, type EffectContext, type EnemyEffect, type EnemyEffectModule } from './effects';
import { ANNOUNCE_MS, ARC_APPEAR_MS, ARC_GROW_MS } from '../../data/battle';
import { wrapAngle, type Arc, type Zone } from './ring';
import { pickWeighted, randomBetween, randomCount } from './random';
import { placeZones } from './zones';
import type { Aim, EnemyAttackDef, EnemyDef, EnemyTechniqueDef, MoveCondition, MoveRule, ZoneDef } from './types';

/**
 * A pattern: the hits of an attack with several, shown in the rhythm they
 * land in, counted down together by the announcement (`EnemyAttackDef`).
 */
export interface Pattern {
  /** The attack's name, kept up at the top of the stage while its hits are coming. */
  name: string;
  announcedAt: number;
  /** When its last arc is out, and when its first hit lands: the announcement's countdown. */
  countsFrom: number;
  startsAt: number;
}

/**
 * A pattern's timing, its hits going on the ring at `at`. Its arcs come out
 * quickly, for feel: one every `ARC_APPEAR_MS` in the order they land, each
 * growing out over `ARC_GROW_MS`. Once the last is out, the countdown (the
 * first hit's `windupMs`) runs; then they land on their beats (each hit's
 * `windupMs` less the first's). Wind-ups and beats are sped up by `haste`.
 */
export function patternTimes(attack: EnemyAttackDef, at: number, haste: number): { appears: number[]; beats: number[]; countsFrom: number; startsAt: number } {
  const first = Math.min(...attack.hits.map((hit) => hit.windupMs));
  const beats = attack.hits.map((hit) => (hit.windupMs - first) * haste);
  // the order they land in (ties keep their order in the data)
  const order = beats.map((_, i) => i).sort((a, b) => beats[a] - beats[b] || a - b);
  const appears: number[] = [];
  order.forEach((hit, place) => (appears[hit] = at + place * ARC_APPEAR_MS));
  const countsFrom = at + (beats.length - 1) * ARC_APPEAR_MS + ARC_GROW_MS;
  return { appears, beats, countsFrom, startsAt: countsFrom + first * haste };
}

/** An enemy blow on the ring. */
export interface IncomingHit {
  id: number;
  name: string;
  angle: number;
  /** Its arc's width. */
  width: number;
  /** Its damage. */
  damage: number;
  /** Its crit zone's width, at the centre of its arc: a defensive tap there is a crit. */
  critWidth: number;
  shownAt: number;
  landsAt: number;
  /** Cancelled by the player: drawn no more, lands harmlessly. */
  answered: boolean;
  landed: boolean;
  /** Super armor: a blow into it goes through at this share (0: none). */
  superArmor: number;
  /** A stance's counter: it isn't one of the round's attacks. */
  counter: boolean;
  /** A heal: landing unanswered, it heals the enemy this much instead of hurting (0: it hurts). */
  heal: number;
  /** When it shows on the ring: `shownAt`, or later for a draw (hidden until the last `hiddenMs`) or a pattern's later hits. */
  revealAt: number;
  /** A crit evade on it dazes the enemy this long (0: it doesn't). */
  dazeMs: number;
  /** A turning cut: when it jumps (Infinity: never), and how far. Untouchable until it has. */
  turnAt: number;
  turnBy: number;
  turned: boolean;
  /** One of a pattern's hits (no countdown of its own), or null for a hit on its own. */
  pattern: Pattern | null;
  /** How long its arc takes to grow out from its centre once it shows (a pattern's), 0 if it shows whole. */
  growMs: number;
  /** A cast: it can't be evaded, only blocked; blows on its arc count toward its `threshold`, which interrupts it. */
  cast: boolean;
  /** A cast's threshold, and the damage on its arc so far. */
  threshold: number;
  taken: number;
  /** Replating: landing uninterrupted, it plates one of the enemy's open zones instead of hurting. */
  replate: boolean;
  /** Its shadow's (an echo): drawn dark. Only a look. */
  shadow: boolean;
  /** A warded cast: this share of its arc (`wardArc`) is warded until a blow breaks it (0: no ward). */
  ward: number;
  wardBroken: boolean;
  /** A curse it carries: landing (hurting, or blocked through a seep), its sigil goes on the ring (null: none). */
  curse: CurseKind | null;
}

export interface EnemyTechniqueState {
  /** What it lays on the ring this round (armor's bands, thorns), placed when the round starts. */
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
  /** The stance is over: its time ran out, or a big enough charge `broke` it. */
  | { kind: 'stance-end'; name: string; broken: boolean }
  /** The enemy rests: announced now, resting (and healing) from `from` until `until`. */
  | { kind: 'rest'; name: string; from: number; until: number }
  /** A Stagger is over: what it built is back on the ring, and it acts again. */
  | { kind: 'stagger-end' }
  /** The rest is over: its time ran out, or a blow `interrupted` it. `healed`: HP it got back. */
  | { kind: 'rest-end'; name: string; interrupted: boolean; healed: number }
  /** A blow on a zone while the enemy's stance is up: parried, nothing (its counter comes in a `hits` event). */
  | { kind: 'parried'; arc: Arc };

/** What the enemy sees of the player, each frame. */
export interface EnemySees {
  /** The indicator's angle. */
  indicator: number;
  /** Holding the button: guarding, charging, sprinting. */
  holding: boolean;
  /** The player's HP, as a share of their full HP (0 to 1). */
  health: number;
  /** The player has a Technique up. */
  techniques: boolean;
}

/** How a round starts for the enemy. */
export interface EnemyStart {
  /** Ambushing the player: it acts at once. */
  attacksAtOnce?: boolean;
  /** Crit zones on its hits and zones are this many times as wide, at most their arc. */
  critScale?: number;
  /** A cast's threshold when its hit doesn't set one. */
  castThreshold?: number;
}

/** What a player's blow came to, once the enemy's defences met it. */
export interface BlowResult {
  events: EnemyEvent[];
  /** It goes no further: parried. */
  stopped: boolean;
  /** What armor took off it. */
  armored: number;
}

/** Something in its rotation: a plain attack, or one of its actives (by its place in the loadout). */
type Option = {
  rules: MoveRule[];
  /** Since when each rule's `when` has held, in battle time (null: it doesn't now). */
  since: (number | null)[];
  /** When it was last taken. */
  takenAt: number;
} & ({ attack: EnemyAttackDef; index?: undefined } | { index: number; attack?: undefined });

type Module = EnemyEffectModule<EnemyEffect>;

export class Enemy {
  health: number;
  /** One per technique this round, in its order. */
  readonly techniques: EnemyTechniqueState[];
  /** Its hit zones: the four at the ring's diagonals. */
  readonly zones: Zone[];
  /** An announced attack whose hits aren't on the ring yet, and where it aims. */
  announced: { attack: EnemyAttackDef; at: number; hitsAt: number } | null = null;
  /** A stance taken: announced, then up for a while (`effects/stance.ts`). */
  stance: Stance | null = null;
  /** A rest taken: announced, then resting (healing) from `from` until `until`; `healed` so far (`effects/rest.ts`). */
  rest: (Stance & { healed: number }) | null = null;
  /** Momentum stacks: blows of its that weren't cancelled (`effects/momentum.ts`). */
  momentum = 0;
  /** Where the player last struck (the zone's centre), for attacks aimed at it. */
  lastStruck: number | null = null;
  /** What it sees of the player, as of the last update. */
  sees: EnemySees = { indicator: 0, holding: false, health: 1, techniques: false };
  /** Staggered until then (battle time), or null: it does nothing, and takes more. */
  staggeredUntil: number | null = null;
  /** Goes up whenever what its techniques have on the ring changes mid-round (plate broken or put back), so the ring redraws. */
  lookVersion = 0;
  /** When it next acts, in battle time. */
  nextActionAt: number;
  /** Actions left in its burst before it rests. */
  private actionsLeft: number;
  /** Battle time, as of the last update. */
  clock = 0;
  /** Daze owed: added to the gap before its next action. */
  private daze = 0;
  private nextHitId = 0;
  private readonly critScale: number;
  private readonly castThreshold: number;
  /** Each technique's module and what its hooks are handed, made once. */
  private readonly modules: Module[];
  private readonly contexts: EffectContext[];
  /** Everything in its rotation, made once. */
  private readonly options: Option[];

  constructor(
    readonly def: EnemyDef,
    /** Its hit zones. */
    zones: readonly ZoneDef[],
    /** Its techniques this round. */
    readonly loadout: readonly EnemyTechniqueDef[],
    /** The crit zone at the centre of each hit's arc, in degrees. */
    private readonly critWidth: number,
    readonly random: () => number,
    start: EnemyStart = {},
    /** Its techniques' IDs, in order, for its rotation's rules (which then match by kind alone without them). */
    private readonly ids: readonly string[] = [],
  ) {
    this.health = def.health;
    this.critScale = start.critScale ?? 1;
    this.castThreshold = start.castThreshold ?? 1;
    this.zones = placeZones(zones, 0, this.critScale);
    this.modules = loadout.map((technique) => effectModule(technique.effect));
    this.techniques = loadout.map((technique, i) => ({ arcs: this.modules[i].start?.(technique.effect, technique, random, this.zones).arcs ?? [] }));
    this.contexts = loadout.map((def, index) => ({ enemy: this, index, def, state: this.techniques[index] }));
    this.options = this.rotationOf(def);
    this.actionsLeft = randomCount(random, def.behavior.pacing.actions);
    this.nextActionAt = start.attacksAtOnce ? 0 : randomBetween(random, def.behavior.openingMs);
  }

  /**
   * What it can do: every active it owns, with the rules naming it (by ID,
   * else by its kind), then its rotation's plain attacks. An entry for an
   * active it doesn't own (dropped, or not picked yet) is left out.
   */
  private rotationOf(def: EnemyDef): Option[] {
    const options: Option[] = [];
    const fresh = (rules: MoveRule[]) => ({ rules, since: rules.map(() => null), takenAt: -Infinity });
    this.loadout.forEach((technique, index) => {
      if (!isActiveEffect(technique.effect)) return;
      const id = this.ids[index];
      const byId = def.behavior.rotation.filter((entry) => 'use' in entry && entry.use === id);
      const rules = byId.length > 0 ? byId : def.behavior.rotation.filter((entry) => 'use' in entry && entry.use === technique.effect.kind);
      options.push({ index, ...fresh(rules) });
    });
    for (const entry of def.behavior.rotation) if ('attack' in entry) options.push({ attack: entry.attack, ...fresh([entry]) });
    return options;
  }

  // ---- what its techniques add up to

  /**
   * Runs `step` over every technique's module, in loadout order, carrying a
   * result along: how the enemy adds up its techniques' hooks.
   */
  private fold<T>(start: T, step: (acc: T, module: Module, effect: EnemyEffect, context: EffectContext) => T): T {
    let acc = start;
    for (let i = 0; i < this.loadout.length; i++) acc = step(acc, this.modules[i], this.loadout[i].effect, this.contexts[i]);
    return acc;
  }

  /** Runs `step` over every technique's module, in loadout order. */
  private each(step: (module: Module, effect: EnemyEffect, context: EffectContext) => void): void {
    for (let i = 0; i < this.loadout.length; i++) step(this.modules[i], this.loadout[i].effect, this.contexts[i]);
  }

  /** How much less a blow at `angle` does: every armor over it, added up. */
  armor(angle: number): number {
    return this.fold(0, (sum, m, effect, ctx) => sum + (m.armor?.(effect, ctx, angle) ?? 0));
  }

  /** How fast the indicator runs at `angle`, as a multiple: every well over it, multiplied together. */
  slowAt(angle: number): number {
    return this.fold(1, (multiple, m, effect, ctx) => multiple * (m.slow?.(effect, ctx, angle) ?? 1));
  }

  /** Damage a second the player takes holding the button with the indicator at `angle`: every thorns over it. */
  thornsAt(angle: number): number {
    return this.fold(0, (sum, m, effect, ctx) => sum + (m.holdDamage?.(effect, ctx, angle) ?? 0));
  }

  /** How long wind-ups, gaps and rests take, as a multiple: every technique's haste multiplied together. */
  get haste(): number {
    return this.fold(1, (multiple, m, effect, ctx) => multiple * (m.haste?.(effect, ctx) ?? 1));
  }

  /** How wide its hits are, as a multiple: every technique's narrowing, multiplied together. */
  get narrow(): number {
    return this.fold(1, (multiple, m, effect, ctx) => multiple * (m.narrow?.(effect, ctx) ?? 1));
  }

  /** An attack as it comes out: every technique's honing, in turn (the same attack if none hones it). */
  honed(attack: EnemyAttackDef): EnemyAttackDef {
    return this.fold(attack, (honed, m, effect, ctx) => m.hone?.(effect, ctx, honed) ?? honed);
  }

  /** How fast the player's ATB bar refills, as a multiple: every curse on them (Leaden) multiplied together. */
  get refillRate(): number {
    return this.fold(1, (multiple, m, effect, ctx) => multiple * (m.refill?.(effect, ctx) ?? 1));
  }

  /** How fast the player's block drains, as a multiple: every curse on them (Jinx) multiplied together. */
  get blockDrain(): number {
    return this.fold(1, (multiple, m, effect, ctx) => multiple * (m.blockDrain?.(effect, ctx) ?? 1));
  }

  /** Whether a curse seals one of the player's slots now (Sealed). */
  get seals(): boolean {
    return this.fold(false, (any, m, effect, ctx) => any || (m.seals?.(effect, ctx) ?? false));
  }

  /** Whether its curses get through the player's blocks (Hexed Touch). */
  get seeps(): boolean {
    return this.fold(false, (any, m, effect, ctx) => any || (m.seeps?.(effect, ctx) ?? false));
  }

  /** How much it has built on the ring now (plate, thorns, armor, wells): what Magic breaks, and stripping it all staggers it. */
  get built(): number {
    return this.fold(0, (sum, m, effect, ctx) => sum + (m.built?.(effect, ctx) ?? 0));
  }

  /** Staggered: it does nothing until its Stagger is over. */
  get staggered(): boolean {
    return this.staggeredUntil !== null;
  }

  /** How many of its zones are plated now. */
  get plated(): number {
    return this.fold(0, (sum, m, effect, ctx) => sum + (m.plated?.(effect, ctx) ?? 0));
  }

  /** How much it could put back now: zones its plate could cover, stretches of thorns it could lay. */
  get plateRoom(): number {
    return this.fold(0, (sum, m, effect, ctx) => sum + (m.room?.(effect, ctx) ?? 0));
  }

  /** What a technique under way shows at the top of the stage, from `at`. */
  shown(index: number): { at: number } | null {
    return this.modules[index].shown?.(this.loadout[index].effect, this.contexts[index]) ?? null;
  }

  /** The rest, once it's begun (past its announcement). */
  get resting(): (Stance & { healed: number }) | null {
    return this.rest && this.clock >= this.rest.from ? this.rest : null;
  }

  /** The stance, once it's up (past its announcement): blows on zones are parried. */
  get stanceUp(): Stance | null {
    return this.stance && this.clock >= this.stance.from ? this.stance : null;
  }

  // ---- what happens to it

  /** A player's blow is about to land on an open zone: its techniques' defences meet it, in `BLOW_ORDER`, until one stops it. */
  meetBlow(blow: Blow): BlowResult {
    const result: BlowResult = { events: [], stopped: false, armored: 0 };
    this.lastStruck = blow.arc.angle;
    for (const kind of BLOW_ORDER) {
      for (let i = 0; i < this.loadout.length; i++) {
        const { effect } = this.loadout[i];
        if (effect.kind !== kind) continue;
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

  /** A blow landed on a zone (and has been reported): what follows (a rest ended). */
  afterStrike(clock: number): EnemyEvent[] {
    return this.fold<EnemyEvent[]>([], (events, m, effect, ctx) => {
      const after = m.afterStrike?.(effect, ctx, clock);
      if (after) events.push(...after);
      return events;
    });
  }

  /** The player got the better of it: an attack cancelled by an answer. */
  countered(): void {
    this.each((m, effect, ctx) => m.countered?.(effect, ctx));
  }

  /** One of its blows got through (it hurt, or was blocked). */
  hitLanded(): void {
    this.each((m, effect, ctx) => m.hitLanded?.(effect, ctx));
  }

  /** Sundered at `angle`: what it has built there (plate, thorns, armor) comes down. The arcs taken off the ring (none: it had nothing there). */
  sunder(angle: number): Arc[] {
    const broken = this.fold<Arc[]>([], (arcs, m, effect, ctx) => {
      arcs.push(...(m.sunder?.(effect, ctx, angle) ?? []));
      return arcs;
    });
    if (broken.length > 0) this.lookVersion += 1;
    return broken;
  }

  /** A replating hit landed: the first of its techniques with something down puts one back. Its arc, or null. */
  replate(): Arc | null {
    for (let i = 0; i < this.loadout.length; i++) {
      const arc = this.modules[i].replate?.(this.loadout[i].effect, this.contexts[i]);
      if (!arc) continue;
      this.lookVersion += 1;
      return arc;
    }
    return null;
  }

  /** A cursing hit landed at `angle`: the curse's sigil goes there (moved, if it was up). The sigil's arc, or null if it owns no such curse. */
  sigil(kind: CurseKind, angle: number): Arc | null {
    for (let i = 0; i < this.loadout.length; i++) {
      const arc = this.modules[i].sigil?.(this.loadout[i].effect, this.contexts[i], kind, angle);
      if (!arc) continue;
      this.lookVersion += 1;
      return arc;
    }
    return null;
  }

  /** Dazed: its next action comes `ms` later. */
  dazeFor(ms: number): void {
    this.daze += ms;
  }

  /** Staggered at `clock` for `ms`: whatever it had announced or under way is called off. */
  stagger(clock: number, ms: number): void {
    this.staggeredUntil = clock + ms;
    this.stop();
  }

  /** Its Stagger is over: everything that builds on the ring lays its arcs again, as at the HP bar's start. */
  private rebuild(): void {
    this.each((m, effect, ctx) => {
      if (!m.built || !m.start) return;
      ctx.state.arcs = m.start(effect, ctx.def, this.random, this.zones).arcs ?? [];
    });
    this.lookVersion += 1;
  }

  // ---- time

  /**
   * Time passes: announced hits appear, whatever holds it (a stance, a rest)
   * runs its course. With the ring clear (`ringClear`) and its time come, it
   * acts: something in its rotation, at random by weight. New hits come back
   * in a `hits` event.
   */
  update(clock: number, ms: number, ringClear: boolean, sees?: EnemySees): EnemyEvent[] {
    this.clock = clock;
    if (sees) this.sees = sees;
    if (this.staggeredUntil !== null) {
      if (clock < this.staggeredUntil) return [];
      this.staggeredUntil = null;
      this.rebuild();
      this.actionsLeft = randomCount(this.random, this.def.behavior.pacing.actions);
      this.nextActionAt = clock + randomBetween(this.random, this.def.behavior.openingMs);
      return [{ kind: 'stagger-end' }];
    }
    for (const option of this.options) {
      option.rules.forEach((rule, i) => (option.since[i] = !rule.when || this.holds(rule.when) ? option.since[i] ?? clock : null));
    }
    for (let i = 0; i < this.loadout.length; i++) {
      const held = this.modules[i].hold?.(this.loadout[i].effect, this.contexts[i], clock, ms);
      if (held) return held;
    }
    if (this.announced) {
      if (clock < this.announced.hitsAt) return [];
      // aimed now, as its arcs appear: so `indicator` is where the player is when they see it
      const attack = this.honed(this.announced.attack);
      const hits = this.hitsOf(attack, this.aimAt(attack.aim ?? this.def.behavior.aim ?? 'random'), false, this.announced.at);
      this.announced = null;
      return [{ kind: 'hits', hits }];
    }
    if (!ringClear || clock < this.nextActionAt) return [];
    const option = this.choose();
    if (!option) return [];
    option.takenAt = clock;
    if (option.attack) return this.announce(option.attack, clock);
    const { effect } = this.loadout[option.index];
    return this.modules[option.index].take?.(effect, this.contexts[option.index], clock) ?? [];
  }

  /** What it does now: of what's allowed, one at random by weight. */
  private choose(): Option | null {
    return pickWeighted(this.random, this.options, (option) => this.weightOf(option));
  }

  /** How much it favours an option now: its first rule that allows it says how much; none, not now. */
  private weightOf(option: Option): number {
    if (option.rules.length === 0) return 1;
    const allowed = option.rules.find((rule, i) => {
      const since = option.since[i];
      return since !== null && this.clock - since >= (rule.delayMs ?? 0) && this.clock - option.takenAt >= (rule.cooldownMs ?? 0);
    });
    return allowed ? allowed.weight ?? 1 : 0;
  }

  /** Whether a rule's condition holds now. */
  private holds(when: MoveCondition): boolean {
    const share = this.health / this.def.health;
    if (when.hpBelow !== undefined && !(share < when.hpBelow)) return false;
    if (when.hpAbove !== undefined && !(share >= when.hpAbove)) return false;
    if (when.playerHolding !== undefined && this.sees.holding !== when.playerHolding) return false;
    if (when.playerHpBelow !== undefined && !(this.sees.health < when.playerHpBelow)) return false;
    if (when.platedBelow !== undefined && !(this.plated < when.platedBelow)) return false;
    if (when.plateOpen !== undefined && (this.plateRoom > 0) !== when.plateOpen) return false;
    if (when.playerTechniques !== undefined && this.sees.techniques !== when.playerTechniques) return false;
    return true;
  }

  /** For effects: an attack is announced; its hits come `ANNOUNCE_MS` later, aimed then. */
  announce(attack: EnemyAttackDef, clock: number): EnemyEvent[] {
    this.announced = { attack, at: clock, hitsAt: clock + ANNOUNCE_MS };
    return [{ kind: 'announce', attack }];
  }

  /** Where an aim points on the ring now. */
  private aimAt(aim: Aim): number {
    if (aim === 'indicator') return this.sees.indicator;
    if (aim === 'away') return wrapAngle(this.sees.indicator + 180);
    if (aim === 'last' && this.lastStruck !== null) return this.lastStruck;
    return this.random() * 360;
  }

  /**
   * For effects: an attack's hits on the ring, aimed at `aim`, sped up by
   * haste and narrowed (`counter`: a stance's). Several make a pattern
   * (`patternTimes`; `announcedAt`: when the attack was announced).
   */
  hitsOf(attack: EnemyAttackDef, aim: number, counter: boolean, announcedAt = this.clock): IncomingHit[] {
    const haste = this.haste;
    const narrow = this.narrow;
    const times = attack.hits.length > 1 ? patternTimes(attack, this.clock, haste) : null;
    const pattern: Pattern | null = times ? { name: attack.name, announcedAt, countsFrom: times.countsFrom, startsAt: times.startsAt } : null;
    return attack.hits.map((hit, i) => {
      const landsAt = times ? times.startsAt + times.beats[i] : this.clock + hit.windupMs * haste;
      const width = hit.width * narrow;
      const appearsAt = times ? times.appears[i] : this.clock;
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
        revealAt: attack.hiddenMs ? Math.max(appearsAt, landsAt - attack.hiddenMs) : appearsAt,
        dazeMs: attack.dazeMs ?? 0,
        turnAt: attack.turn ? this.clock + attack.turn.afterMs * haste : Infinity,
        turnBy: attack.turn?.by ?? 0,
        turned: false,
        pattern,
        growMs: pattern ? ARC_GROW_MS : 0,
        cast: hit.cast ?? attack.cast ?? false,
        threshold: hit.threshold ?? this.castThreshold,
        taken: 0,
        replate: attack.replate ?? false,
        shadow: hit.shadow ?? false,
        ward: hit.ward ?? 0,
        wardBroken: false,
        curse: hit.curse ?? null,
      };
    });
  }

  /**
   * An action (an attack, a stance, a rest) is over: a short gap before the
   * burst's next, or a rest once the burst is done; plus any daze owed.
   */
  attackOver(clock: number): void {
    const stagger = this.daze;
    this.daze = 0;
    const { pacing } = this.def.behavior;
    this.actionsLeft -= 1;
    if (this.actionsLeft > 0) {
      this.nextActionAt = clock + randomBetween(this.random, pacing.gapMs) * this.haste + stagger;
      return;
    }
    this.actionsLeft = randomCount(this.random, pacing.actions);
    this.nextActionAt = clock + randomBetween(this.random, pacing.restMs) * this.haste + stagger;
  }

  /** The round is over: nothing more is announced or under way. */
  stop(): void {
    this.announced = null;
    this.stance = null;
    this.rest = null;
  }
}
