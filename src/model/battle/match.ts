/**
 * A fight: rounds of duels against one enemy, without Phaser. Each round is a
 * `Duel` from full enemy HP; the player's HP carries across. Every quadrant
 * has a basic action under it, used while no active is on it. Before the
 * first round the player puts up to `openingActives` actives on quadrants
 * and takes up to `openingPassives` passives, picked from everything; between
 * rounds they prepare: the enemy picks another technique (shown), the player
 * may take one more technique, any they don't have (an active onto any
 * quadrant, or a passive), and may shatter quadrants (everything on one) to
 * heal. Winning the last round wins the fight; losing any round loses it.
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

/** Everything a fight reads (`MATCH_CONTENT` in `data/battle.ts`). */
export interface MatchContent {
  player: PlayerTuning;
  limbs: Record<LimbId, LimbDef>;
  /** Every player active, by ID. */
  techniques: Record<string, TechniqueDef>;
  /** Each quadrant's basic action, used while there's no active on it. */
  basics: Record<LimbId, TechniqueDef>;
  /** Every player passive, by ID (none are picked for now). */
  passives: Record<string, PassiveDef>;
  /** Every enemy technique, by ID: what enemies pick from between rounds. */
  enemyTechniques: Record<string, EnemyTechniqueDef>;
  /** What the opening pick starts on. */
  opening: Loadout;
  /** How many actives the opening pick puts on quadrants, at most. */
  openingActives: number;
  /** How many passives the opening pick takes, at most. */
  openingPassives: number;
}

/** What the player took between rounds: an active (the quadrant it went on, and the active that was there) or a passive (on its own quadrant). */
export interface Taken {
  id: string;
  passive: boolean;
  limb: LimbId;
  replaced: string | null;
}

/** `prepare`: before a round (the opening pick before the first); `round`: a duel under way; `over`. */
export type MatchPhase = 'prepare' | 'round' | 'over';

export class Match {
  phase: MatchPhase = 'prepare';
  /** The round under way, or the next one while preparing: 1 to `enemy.rounds`. */
  round = 1;
  /** The player's HP between rounds (the duel's during one). */
  health: number;
  /** The player's techniques, by ID. */
  readonly loadout: Loadout;
  /** The enemy's techniques, by ID. */
  readonly enemyLoadout: string[];
  /** Between rounds: what the enemy picked, and what it replaced (an active on the same limb). */
  enemyPick: { id: string; replaced: string | null } | null = null;
  /** What the player took this time, if anything: one at most. */
  taken: Taken | null = null;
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
    this.loadout = { actives: { ...content.opening.actives }, passives: [...content.opening.passives] };
    this.enemyLoadout = [...enemy.techniques];
  }

  /** Before the first round: the opening loadout is picked from everything. */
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

  /** What a quadrant does this round: its active, else its basic. */
  techniqueOn(limb: LimbId): TechniqueDef {
    const id = this.loadout.actives[limb];
    return id === undefined ? this.content.basics[limb] : this.content.techniques[id];
  }

  /** How many actives are on quadrants. */
  get activeCount(): number {
    return LIMB_ORDER.filter((limb) => this.loadout.actives[limb] !== undefined).length;
  }

  /**
   * The opening: whether an active can go on the quadrant being placed. Not a
   * new one once `openingActives` are on (it can still swap, move, or replace one).
   */
  canPlace(id: string): boolean {
    if (!this.opening) return false;
    if (this.has(id) || this.activeOn(this.placing) !== undefined) return true;
    return this.activeCount < this.content.openingActives;
  }

  /** Whether a round can start now: any time while preparing (the basics fill what's empty). */
  get canStart(): boolean {
    return this.phase === 'prepare';
  }

  /** The rules this round's duel plays by. */
  rules(): DuelRules {
    const { content } = this;
    return {
      player: content.player,
      limbs: content.limbs,
      techniques: LIMB_ORDER.map((limb) => ({ ...this.techniqueOn(limb), limb })),
      passives: this.loadout.passives.map((id) => content.passives[id]),
      enemy: this.enemy,
      enemyTechniques: this.enemyLoadout.map((id) => content.enemyTechniques[id]),
      enemyTechniqueIds: [...this.enemyLoadout],
    };
  }

  // ---- preparing

  /** Picks the quadrant the next pick goes on. */
  select(limb: LimbId): void {
    if (this.phase === 'prepare') this.placing = limb;
  }

  /**
   * Picks an active for the quadrant being placed: the opening puts it there
   * (`place`) and moves on to the next empty quadrant; between rounds it's
   * taken there (`take`).
   */
  choose(id: string): void {
    if (!this.opening) {
      this.take(id, this.placing);
      return;
    }
    this.place(id, this.placing);
    if (this.activeOn(this.placing) !== id || this.activeCount >= this.content.openingActives) return;
    this.placing = this.nextEmpty(this.placing) ?? this.placing;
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
   * The opening pick: puts an active on a quadrant, over its basic. If it was
   * on another quadrant, the two swap (or it moves, leaving that one to its
   * basic); the active already on this one comes off. Placing it where it
   * already is takes it off. No new active once `openingActives` are on.
   */
  place(id: string, limb: LimbId): void {
    if (!this.opening || !this.content.techniques[id]) return;
    if (!this.has(id) && this.activeOn(limb) === undefined && this.activeCount >= this.content.openingActives) return;
    const { actives } = this.loadout;
    const there = actives[limb];
    if (there === id) {
      delete actives[limb];
      return;
    }
    const from = this.limbOf(id);
    actives[limb] = id;
    if (from === undefined) return;
    if (there === undefined) delete actives[from];
    else actives[from] = there;
  }

  /** Between rounds: whether a technique can be taken now (one a round, any the player doesn't have). */
  canTake(id: string): boolean {
    return this.phase === 'prepare' && !this.opening && !this.taken && !this.has(id) && !this.hasPassive(id);
  }

  /** Between rounds: takes an active (one technique at most) onto a quadrant, replacing what's there. */
  take(id: string, limb: LimbId): void {
    if (!this.content.techniques[id] || !this.canTake(id)) return;
    this.taken = { id, passive: false, limb, replaced: this.loadout.actives[limb] ?? null };
    this.loadout.actives[limb] = id;
  }

  /** Whether a passive is in the loadout. */
  hasPassive(id: string): boolean {
    return this.loadout.passives.includes(id);
  }

  /** Whether a passive can be picked now: in the opening, on or off (no more than `openingPassives` on); between rounds, taken as the round's one technique. */
  canPickPassive(id: string): boolean {
    if (!this.content.passives[id]) return false;
    if (this.opening) return this.hasPassive(id) || this.loadout.passives.length < this.content.openingPassives;
    return this.canTake(id);
  }

  /** Picks a passive: in the opening it goes on (or comes off if it's on); between rounds it's taken. It sits on its own quadrant. */
  choosePassive(id: string): void {
    if (!this.canPickPassive(id)) return;
    const { passives } = this.loadout;
    if (this.opening && this.hasPassive(id)) {
      passives.splice(passives.indexOf(id), 1);
      return;
    }
    passives.push(id);
    if (!this.opening) this.taken = { id, passive: true, limb: this.content.passives[id].limb, replaced: null };
  }

  /** Whether a quadrant has anything to shatter (its basic can't be). */
  canShatter(limb: LimbId): boolean {
    return this.phase === 'prepare' && !this.opening && (!!this.activeOn(limb) || this.passivesOn(limb).length > 0);
  }

  /** Between rounds: shatters a quadrant, losing everything on it but its basic, to heal (up to the most). Returns what it healed. */
  shatter(limb: LimbId): number {
    if (!this.canShatter(limb)) return 0;
    const { loadout } = this;
    delete loadout.actives[limb];
    // the next pick goes where it was
    this.placing = limb;
    for (const id of this.passivesOn(limb)) loadout.passives.splice(loadout.passives.indexOf(id), 1);
    const healed = Math.min(this.content.player.shatterHeal, this.content.player.health - this.health);
    this.health += healed;
    return healed;
  }

  // ---- rounds

  /** Starts the round: its duel, the player's HP carried in (with any second wind after the first). */
  startRound(): Duel | null {
    if (!this.canStart) return null;
    if (this.round > 1) {
      const heal = this.loadout.passives.reduce((sum, id) => {
        const { effect } = this.content.passives[id];
        return effect.kind === 'second-wind' ? sum + effect.heal : sum;
      }, 0);
      this.health = Math.min(this.content.player.health, this.health + heal);
    }
    this.phase = 'round';
    this.enemyPick = null;
    this.taken = null;
    this.duel = new Duel(this.rules(), { health: this.health, ambush: this.round === 1 ? this.setup.ambush : undefined }, this.random);
    return this.duel;
  }

  /**
   * The round's duel is over: the fight is too if it was lost or fled, or
   * the last round won; otherwise it's on to preparing the next.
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
    this.placing = this.nextEmpty(LIMB_ORDER[LIMB_ORDER.length - 1]) ?? LIMB_ORDER[0];
    this.enemyPicks();
  }

  /** Runs from the fight while preparing (a duel flees through itself). */
  flee(): void {
    if (this.phase !== 'prepare') return;
    this.phase = 'over';
    this.result = 'fled';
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
