/**
 * A fight: rounds of duels against one enemy, without Phaser. Each round is a
 * `Duel` from full enemy HP; the player's HP carries across, and nothing heals
 * between rounds but Second Wind. Every quadrant has a basic action under it,
 * used while no active is on it.
 *
 * Mana fields techniques. Before every round each side gets its income
 * (`PlayerTuning.income`, `EnemyDef.income`), then picks what to field from
 * what it owns: the player puts actives on quadrants and passives on, the
 * enemy takes up one more technique (shown) and fields what it can afford
 * (newest first, then the costliest, holding back its `save` before its last
 * round). What's fielded is paid for when the round starts; what isn't spent
 * carries over, so a lighter round now is a stronger one later. Winning the
 * last round wins the fight; losing any round loses it.
 */
import { Duel, type DuelResult, type DuelSetup } from './duel';
import { isActiveEffect } from './effects';
import {
  LIMB_ORDER,
  type DuelRules,
  type EnemyDef,
  type EnemyTechniqueDef,
  type LimbDef,
  type LimbId,
  type Loadout,
  type PassiveDef,
  type PlayerTuning,
  type TechniqueDef,
} from './types';

/** Mana income for a round, from an income list (the last repeats; 0 if it's empty). */
export const incomeFor = (income: readonly number[], round: number): number =>
  income.length === 0 ? 0 : income[Math.min(round, income.length) - 1];

/** Everything a fight reads (`MATCH_CONTENT` in `data/battle.ts`). */
export interface MatchContent {
  player: PlayerTuning;
  limbs: Record<LimbId, LimbDef>;
  /** Every player active the player owns, by ID: what they field from. */
  techniques: Record<string, TechniqueDef>;
  /** Each quadrant's basic action, used while there's no active on it. */
  basics: Record<LimbId, TechniqueDef>;
  /** Every player passive the player owns, by ID. */
  passives: Record<string, PassiveDef>;
  /** Every enemy technique, by ID: what enemies pick from between rounds. */
  enemyTechniques: Record<string, EnemyTechniqueDef>;
  /** What the first round's preparing starts on. */
  opening: Loadout;
}

/** `prepare`: before a round, fielding; `round`: a duel under way; `over`. */
export type MatchPhase = 'prepare' | 'round' | 'over';

export class Match {
  phase: MatchPhase = 'prepare';
  /** The round under way, or the next one while preparing: 1 to `enemy.rounds`. */
  round = 1;
  /** The player's HP between rounds (the duel's during one). */
  health: number;
  /** The player's mana: while preparing, this round's income and what carried over; it pays for the loadout when the round starts. */
  mana: number;
  /** The player's loadout: what they field, by ID. */
  readonly loadout: Loadout;
  /** The enemy's techniques, by ID: what it owns. */
  readonly enemyLoadout: string[];
  /** What the enemy fields this round, by ID (a share of what it owns, by its mana). */
  enemyField: string[] = [];
  /** The enemy's mana, as the player's. */
  enemyMana: number;
  /** Between rounds: what the enemy picked, and what it replaced (an active on the same limb). */
  enemyPick: { id: string; replaced: string | null } | null = null;
  /** While preparing: the quadrant the next pick goes on. */
  placing: LimbId = LIMB_ORDER[0];
  duel: Duel | null = null;
  result: DuelResult | null = null;
  /** The last blow that hurt the player, for injuries in the royale. */
  lastBlow = 0;

  constructor(
    readonly content: MatchContent,
    readonly enemy: EnemyDef,
    private readonly setup: DuelSetup = {},
    private readonly random: () => number = Math.random,
  ) {
    const { health } = content.player;
    this.health = setup.health !== undefined && setup.health > 0 ? Math.min(setup.health, health) : health;
    this.loadout = { actives: {}, passives: [] };
    for (const limb of LIMB_ORDER) {
      const id = content.opening.actives[limb];
      if (id && content.techniques[id]) this.loadout.actives[limb] = id;
    }
    this.loadout.passives = content.opening.passives.filter((id) => !!content.passives[id]);
    this.enemyLoadout = [...enemy.techniques];
    this.mana = incomeFor(content.player.income, 1);
    this.enemyMana = incomeFor(enemy.income, 1);
    this.enemyFields();
  }

  /** Before the first round. */
  get opening(): boolean {
    return this.phase === 'prepare' && this.round === 1;
  }

  // ---- what the view asks

  /** The active on a quadrant, if any. */
  activeOn(limb: LimbId): string | undefined {
    return this.loadout.actives[limb];
  }

  /** The quadrant an active is on, if it's in the loadout. */
  limbOf(id: string): LimbId | undefined {
    return LIMB_ORDER.find((limb) => this.loadout.actives[limb] === id);
  }

  /** The passives on a quadrant. */
  passivesOn(limb: LimbId): string[] {
    return this.loadout.passives.filter((id) => this.content.passives[id].limb === limb);
  }

  /** Whether an active is in the loadout. */
  has(id: string): boolean {
    return this.limbOf(id) !== undefined;
  }

  /** Whether a passive is in the loadout. */
  hasPassive(id: string): boolean {
    return this.loadout.passives.includes(id);
  }

  /** What a quadrant does this round: its active, else its basic. */
  techniqueOn(limb: LimbId): TechniqueDef {
    const id = this.loadout.actives[limb];
    return id === undefined ? this.content.basics[limb] : this.content.techniques[id];
  }

  /** What the loadout costs to field: its actives and passives (the basics are free). */
  get cost(): number {
    const { techniques, passives } = this.content;
    let cost = 0;
    for (const limb of LIMB_ORDER) {
      const id = this.loadout.actives[limb];
      if (id !== undefined) cost += techniques[id].cost;
    }
    for (const id of this.loadout.passives) cost += passives[id].cost;
    return cost;
  }

  /** What the enemy's field costs. */
  get enemyCost(): number {
    return this.enemyField.reduce((sum, id) => sum + this.content.enemyTechniques[id].cost, 0);
  }

  /** The player's mana left over once this round's loadout is paid for (negative: it costs too much). */
  get left(): number {
    return this.mana - this.cost;
  }

  /**
   * Whether an active can go on the quadrant being placed: one already in the
   * loadout can always move (or come off), and a new one if the mana covers
   * it in place of what's there.
   */
  canPlace(id: string): boolean {
    const def = this.content.techniques[id];
    if (this.phase !== 'prepare' || !def) return false;
    if (this.has(id)) return true;
    const there = this.activeOn(this.placing);
    return def.cost - (there === undefined ? 0 : this.content.techniques[there].cost) <= this.left;
  }

  /** Whether a passive can be picked now: one on can always come off, one off goes on if the mana covers it. */
  canPickPassive(id: string): boolean {
    const def = this.content.passives[id];
    if (this.phase !== 'prepare' || !def) return false;
    return this.hasPassive(id) || def.cost <= this.left;
  }

  /** Whether a round can start now: while preparing, with the loadout paid for (the basics fill what's empty). */
  get canStart(): boolean {
    return this.phase === 'prepare' && this.left >= 0;
  }

  /** The rules this round's duel plays by: what each side fields. */
  rules(): DuelRules {
    const { content } = this;
    return {
      player: content.player,
      limbs: content.limbs,
      techniques: LIMB_ORDER.map((limb) => ({ ...this.techniqueOn(limb), limb })),
      passives: this.loadout.passives.map((id) => content.passives[id]),
      enemy: this.enemy,
      enemyTechniques: this.enemyField.map((id) => content.enemyTechniques[id]),
      enemyTechniqueIds: [...this.enemyField],
    };
  }

  // ---- preparing

  /** Picks the quadrant the next pick goes on. */
  select(limb: LimbId): void {
    if (this.phase === 'prepare') this.placing = limb;
  }

  /** Picks an active for the quadrant being placed (`place`), then moves on to the next empty quadrant if it went on. */
  choose(id: string): void {
    const placed = !this.has(id) && this.canPlace(id);
    this.place(id, this.placing);
    if (placed && this.activeOn(this.placing) === id) this.placing = this.nextEmpty(this.placing) ?? this.placing;
  }

  /** The first quadrant after `from` (going round) with no active on it, if any. */
  private nextEmpty(from: LimbId): LimbId | undefined {
    const at = LIMB_ORDER.indexOf(from);
    for (let i = 1; i <= LIMB_ORDER.length; i++) {
      const limb = LIMB_ORDER[(at + i) % LIMB_ORDER.length];
      if (this.activeOn(limb) === undefined) return limb;
    }
    return undefined;
  }

  /**
   * Puts an active on a quadrant, over its basic. If it was on another
   * quadrant, the two swap (or it moves, leaving that one to its basic); the
   * active already on this one comes off. Placing it where it already is
   * takes it off. A new one only if the mana covers it.
   */
  place(id: string, limb: LimbId): void {
    if (this.phase !== 'prepare' || !this.content.techniques[id]) return;
    const { actives } = this.loadout;
    const there = actives[limb];
    if (there === id) {
      delete actives[limb];
      return;
    }
    const from = this.limbOf(id);
    if (from === undefined) {
      const freed = there === undefined ? 0 : this.content.techniques[there].cost;
      if (this.content.techniques[id].cost - freed > this.left) return;
    }
    actives[limb] = id;
    if (from === undefined) return;
    if (there === undefined) delete actives[from];
    else actives[from] = there;
  }

  /** Puts a passive on, or takes it off if it's on. It sits on its own quadrant. */
  choosePassive(id: string): void {
    if (!this.canPickPassive(id)) return;
    const { passives } = this.loadout;
    if (this.hasPassive(id)) passives.splice(passives.indexOf(id), 1);
    else passives.push(id);
  }

  // ---- rounds

  /** Starts the round: both sides pay for what they field, and the duel starts with the player's HP carried in (with any second wind after the first). */
  startRound(): Duel | null {
    if (!this.canStart) return null;
    if (this.round > 1) {
      const heal = this.loadout.passives.reduce((sum, id) => {
        const { effect } = this.content.passives[id];
        return effect.kind === 'second-wind' ? sum + effect.heal : sum;
      }, 0);
      this.health = Math.min(this.content.player.health, this.health + heal);
    }
    this.mana -= this.cost;
    this.enemyMana -= this.enemyCost;
    this.phase = 'round';
    this.enemyPick = null;
    this.duel = new Duel(this.rules(), { health: this.health, ambush: this.round === 1 ? this.setup.ambush : undefined }, this.random);
    return this.duel;
  }

  /**
   * The round's duel is over: the fight is too if it was lost or fled, or
   * the last round won; otherwise it's on to preparing the next, with each
   * side's income added and the player's loadout kept.
   */
  endRound(): void {
    const { duel } = this;
    if (this.phase !== 'round' || !duel?.result) return;
    this.health = duel.health;
    if (duel.lastBlow > 0) this.lastBlow = duel.lastBlow;
    if (duel.result !== 'won' || this.round >= this.enemy.rounds) {
      this.phase = 'over';
      this.result = duel.result;
      return;
    }
    this.round += 1;
    this.phase = 'prepare';
    this.mana += incomeFor(this.content.player.income, this.round);
    this.enemyMana += incomeFor(this.enemy.income, this.round);
    this.placing = this.nextEmpty(LIMB_ORDER[LIMB_ORDER.length - 1]) ?? LIMB_ORDER[0];
    this.enemyPicks();
    this.enemyFields();
  }

  /** Runs from the fight while preparing (a duel flees through itself). */
  flee(): void {
    if (this.phase !== 'prepare') return;
    this.phase = 'over';
    this.result = 'fled';
  }

  /**
   * What the enemy fields this round, from what it owns: its newest pick
   * first, then the costliest (in the order it got them, on a tie), each that
   * fits what it spends. Before its last round it spends its mana less its
   * `save` share of this round's income; in the last, all of it.
   */
  private enemyFields(): void {
    const { enemyTechniques } = this.content;
    const last = this.round >= this.enemy.rounds;
    const held = last ? 0 : Math.floor(incomeFor(this.enemy.income, this.round) * (this.enemy.behavior.save ?? 0));
    let budget = this.enemyMana - held;
    const newest = this.enemyPick?.id;
    const order = this.enemyLoadout
      .map((id, at) => ({ id, at }))
      .sort((a, b) => Number(b.id === newest) - Number(a.id === newest) || enemyTechniques[b.id].cost - enemyTechniques[a.id].cost || a.at - b.at);
    const field = new Set<string>();
    for (const { id } of order) {
      const { cost } = enemyTechniques[id];
      if (cost > budget) continue;
      budget -= cost;
      field.add(id);
    }
    this.enemyField = this.enemyLoadout.filter((id) => field.has(id));
  }

  /**
   * The enemy picks one technique it doesn't have, by its `picks`: a set
   * pick for this round, else one from its pool at random by weight (and,
   * picking by `counter`, three times as likely for each of the player's
   * techniques it answers). An active replaces the one on its limb.
   */
  private enemyPicks(): void {
    const { enemyTechniques } = this.content;
    const { picks } = this.enemy.behavior;
    const free = (id: string) => !!enemyTechniques[id] && !this.enemyLoadout.includes(id);
    const set = picks.rounds?.[this.round];
    const id = set && free(set) ? set : this.pickFrom((picks.pool ?? Object.keys(enemyTechniques)).filter(free));
    if (!id) return;
    const def = enemyTechniques[id];
    let replaced: string | null = null;
    if (isActiveEffect(def.effect)) {
      const at = this.enemyLoadout.findIndex((other) => enemyTechniques[other].limb === def.limb && isActiveEffect(enemyTechniques[other].effect));
      if (at >= 0) replaced = this.enemyLoadout.splice(at, 1)[0];
    }
    this.enemyLoadout.push(id);
    this.enemyPick = { id, replaced };
  }

  /** One of `pool` at random, by the enemy's weights (and what it counters of the player's): null if it's empty. */
  private pickFrom(pool: string[]): string | null {
    if (pool.length === 0) return null;
    const { picks } = this.enemy.behavior;
    const theirs = new Set<string>([...Object.values(this.loadout.actives).filter((id): id is string => !!id), ...this.loadout.passives]);
    const weights = pool.map((id) => {
      const answers = picks.style === 'counter' ? (this.content.enemyTechniques[id].counters ?? []).filter((other) => theirs.has(other)).length : 0;
      return (picks.weights?.[id] ?? 1) * 3 ** answers;
    });
    let roll = this.random() * weights.reduce((sum, w) => sum + w, 0);
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll < 0) return pool[i];
    }
    return pool[pool.length - 1];
  }
}
