/**
 * A fight: rounds of duels against one enemy, without Phaser. Each round is a
 * `Duel` from full enemy HP; the player's HP carries across, and nothing heals
 * between rounds but Second Wind. The player has `SLOT_COUNT` slots; the
 * basics (free) fill four of them to start, and anything can replace them.
 *
 * Mana fields the player's techniques. Before every round the player gets
 * their income (`PlayerTuning.income`), then puts actives in slots and
 * passives on from what they own; what's fielded is paid for when the round
 * starts, and what isn't spent carries over, so a lighter round now is a
 * stronger one later. The enemy has no mana: before every round after the
 * first it may add a technique (shown) and drop one (not shown: it just
 * stops using it), and fields everything it owns. Winning the last round
 * wins the fight; losing any round loses it.
 */
import { Duel, type DuelResult, type DuelSetup } from './duel';
import { SLOT_COUNT, type DuelRules, type EnemyDef, type EnemyTechniqueDef, type Loadout, type PassiveDef, type PlayerTuning, type TechniqueDef, type ZoneDef } from './types';

/** Mana income for a round, from an income list (the last repeats; 0 if it's empty). */
export const incomeFor = (income: readonly number[], round: number): number =>
  income.length === 0 ? 0 : income[Math.min(round, income.length) - 1];

/** Everything a fight reads (`MATCH_CONTENT` in `data/battle.ts`). */
export interface MatchContent {
  player: PlayerTuning;
  /** The enemy's hit zones. */
  zones: ZoneDef[];
  /** Every player active the player owns, by ID: what they field from. */
  techniques: Record<string, TechniqueDef>;
  /** The basics, by ID: free, always on offer, and in the slots to start. */
  basics: Record<string, TechniqueDef>;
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
  /** The enemy's techniques, by ID: what it owns, and fields every round. */
  readonly enemyLoadout: string[];
  /** Between rounds: what the enemy added, if anything (what it dropped isn't told). */
  enemyPick: { id: string } | null = null;
  /** While preparing: the slot the next pick goes in. */
  placing = 0;
  duel: Duel | null = null;
  result: DuelResult | null = null;
  /** The last blow that hurt the player. */
  lastBlow = 0;

  constructor(
    readonly content: MatchContent,
    readonly enemy: EnemyDef,
    private readonly setup: DuelSetup = {},
    private readonly random: () => number = Math.random,
  ) {
    const { health } = content.player;
    this.health = setup.health !== undefined && setup.health > 0 ? Math.min(setup.health, health) : health;
    this.loadout = {
      actives: Array.from({ length: SLOT_COUNT }, (_, slot) => {
        const id = content.opening.actives[slot];
        return id && this.known(id) ? id : null;
      }),
      passives: [],
    };
    this.loadout.passives = content.opening.passives.filter((id) => !!content.passives[id]);
    this.enemyLoadout = [...enemy.techniques];
    this.mana = incomeFor(content.player.income, 1);
  }

  /** Before the first round. */
  get opening(): boolean {
    return this.phase === 'prepare' && this.round === 1;
  }

  // ---- what the view asks

  /** An active the player can field: one of theirs, or a basic. */
  technique(id: string): TechniqueDef | undefined {
    return this.content.techniques[id] ?? this.content.basics[id];
  }

  private known(id: string): boolean {
    return !!this.technique(id);
  }

  /** The active in a slot, if any. */
  activeIn(slot: number): string | null {
    return this.loadout.actives[slot] ?? null;
  }

  /** The slot an active is in, if it's in the loadout. */
  slotOf(id: string): number | undefined {
    const at = this.loadout.actives.indexOf(id);
    return at >= 0 ? at : undefined;
  }

  /** Whether an active is in the loadout. */
  has(id: string): boolean {
    return this.slotOf(id) !== undefined;
  }

  /** Whether a passive is in the loadout. */
  hasPassive(id: string): boolean {
    return this.loadout.passives.includes(id);
  }

  /** What the loadout costs to field: its actives and passives (the basics are free). */
  get cost(): number {
    let cost = 0;
    for (const id of this.loadout.actives) if (id) cost += this.technique(id)!.cost;
    for (const id of this.loadout.passives) cost += this.content.passives[id].cost;
    return cost;
  }

  /** Mana an active takes, in place of what's in the slot being placed. */
  private costInPlace(id: string): number {
    const there = this.activeIn(this.placing);
    return this.technique(id)!.cost - (there ? this.technique(there)!.cost : 0);
  }

  /** The player's mana left over once this round's loadout is paid for (negative: it costs too much). */
  get left(): number {
    return this.mana - this.cost;
  }

  /**
   * Whether an active can go in the slot being placed: one already in the
   * loadout can always move (or come out), and a new one if the mana covers
   * it in place of what's there.
   */
  canPlace(id: string): boolean {
    if (this.phase !== 'prepare' || !this.known(id)) return false;
    return this.has(id) || this.costInPlace(id) <= this.left;
  }

  /** Whether a passive can be picked now: one on can always come off, one off goes on if the mana covers it. */
  canPickPassive(id: string): boolean {
    const def = this.content.passives[id];
    if (this.phase !== 'prepare' || !def) return false;
    return this.hasPassive(id) || def.cost <= this.left;
  }

  /** Whether a round can start now: while preparing, with the loadout paid for. */
  get canStart(): boolean {
    return this.phase === 'prepare' && this.left >= 0;
  }

  /** The rules this round's duel plays by: what each side fields. */
  rules(): DuelRules {
    const { content } = this;
    return {
      player: content.player,
      zones: content.zones,
      techniques: this.loadout.actives.flatMap((id, slot) => (id ? [{ ...this.technique(id)!, slot }] : [])),
      passives: this.loadout.passives.map((id) => content.passives[id]),
      enemy: this.enemy,
      enemyTechniques: this.enemyLoadout.map((id) => content.enemyTechniques[id]),
      enemyTechniqueIds: [...this.enemyLoadout],
    };
  }

  // ---- preparing

  /** Picks the slot the next pick goes in. */
  select(slot: number): void {
    if (this.phase === 'prepare' && slot >= 0 && slot < SLOT_COUNT) this.placing = slot;
  }

  /** Picks an active for the slot being placed (`place`), then moves on to the next empty slot if it went in. */
  choose(id: string): void {
    const placed = !this.has(id) && this.canPlace(id);
    this.place(id, this.placing);
    if (placed && this.activeIn(this.placing) === id) this.placing = this.nextEmpty(this.placing) ?? this.placing;
  }

  /** The first slot after `from` (going round) with nothing in it, if any. */
  private nextEmpty(from: number): number | undefined {
    for (let i = 1; i <= SLOT_COUNT; i++) {
      const slot = (from + i) % SLOT_COUNT;
      if (!this.activeIn(slot)) return slot;
    }
    return undefined;
  }

  /**
   * Puts an active in a slot. If it was in another slot, the two swap (or it
   * moves, leaving that one empty); the active already in this one comes
   * out. Placing it where it already is takes it out. A new one only if the
   * mana covers it.
   */
  place(id: string, slot: number): void {
    if (this.phase !== 'prepare' || !this.known(id) || slot < 0 || slot >= SLOT_COUNT) return;
    const { actives } = this.loadout;
    const there = actives[slot];
    if (there === id) {
      actives[slot] = null;
      return;
    }
    const from = this.slotOf(id);
    if (from === undefined) {
      const freed = there ? this.technique(there)!.cost : 0;
      if (this.technique(id)!.cost - freed > this.left) return;
    }
    actives[slot] = id;
    if (from !== undefined) actives[from] = there;
  }

  /** Puts a passive on, or takes it off if it's on. */
  choosePassive(id: string): void {
    if (!this.canPickPassive(id)) return;
    const { passives } = this.loadout;
    if (this.hasPassive(id)) passives.splice(passives.indexOf(id), 1);
    else passives.push(id);
  }

  // ---- rounds

  /** Starts the round: the player pays for what they field, and the duel starts with the player's HP carried in (with any second wind after the first). */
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
    this.phase = 'round';
    this.enemyPick = null;
    this.duel = new Duel(this.rules(), { health: this.health, ambush: this.round === 1 ? this.setup.ambush : undefined }, this.random);
    return this.duel;
  }

  /**
   * The round's duel is over: the fight is too if it was lost or fled, or
   * the last round won; otherwise it's on to preparing the next, with each
   * player's income added and their loadout kept, and the enemy's pick.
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
    this.placing = this.nextEmpty(SLOT_COUNT - 1) ?? 0;
    this.enemyPicks();
  }

  /** Runs from the fight while preparing (a duel flees through itself). */
  flee(): void {
    if (this.phase !== 'prepare') return;
    this.phase = 'over';
    this.result = 'fled';
  }

  /**
   * The enemy's picks before this round, by its `picks`: a set pick for the
   * round (what it adds, and what it drops), else one technique it doesn't
   * have from its pool, at random by weight (and, picking by `counter`, three
   * times as likely for each of the player's techniques it answers). Only
   * what it adds is told; what it drops it just stops using.
   */
  private enemyPicks(): void {
    const { enemyTechniques } = this.content;
    const { picks } = this.enemy.behavior;
    const free = (id: string) => !!enemyTechniques[id] && !this.enemyLoadout.includes(id);
    const set = picks.rounds?.[this.round];
    if (set?.drop) {
      const at = this.enemyLoadout.indexOf(set.drop);
      if (at >= 0) this.enemyLoadout.splice(at, 1);
    }
    const id = set ? (set.add && free(set.add) ? set.add : null) : this.pickFrom((picks.pool ?? Object.keys(enemyTechniques)).filter(free));
    if (!id) return;
    this.enemyLoadout.push(id);
    this.enemyPick = { id };
  }

  /** One of `pool` at random, by the enemy's weights (and what it counters of the player's): null if it's empty. */
  private pickFrom(pool: string[]): string | null {
    if (pool.length === 0) return null;
    const { picks } = this.enemy.behavior;
    const theirs = new Set<string>([...this.loadout.actives.filter((id): id is string => !!id), ...this.loadout.passives]);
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
