/**
 * A fight: rounds of duels against one enemy, without Phaser. Each round is a
 * `Duel` from full enemy HP; the player's HP carries across. Before the first
 * round the player puts an active on each quadrant, picked from everything;
 * between rounds they prepare: the enemy picks another technique (shown), the
 * player may take one of a few actives offered, onto any quadrant, and may
 * shatter quadrants (everything on one) to heal. Winning the last round wins
 * the fight; losing any round loses it. Passives are out of the pick for now.
 */
import { Duel, type DuelResult, type DuelSetup } from './duel';
import { shuffle } from './enemy';
import {
  isActiveEffect,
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
  /** Every player passive, by ID (none are picked for now). */
  passives: Record<string, PassiveDef>;
  /** Every enemy technique, by ID: what enemies pick from between rounds. */
  enemyTechniques: Record<string, EnemyTechniqueDef>;
  /** What the opening pick starts on. */
  opening: Loadout;
  /** How many actives are offered between rounds. */
  offers: number;
}

/** What the player took between rounds: an active, the quadrant it went on, and what was there. */
export interface Taken {
  id: string;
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
  /** Between rounds: the actives the player is offered. */
  offers: string[] = [];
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

  /** The opening loadout is complete: an active on every quadrant. */
  get openingReady(): boolean {
    return LIMB_ORDER.every((limb) => this.loadout.actives[limb] !== undefined);
  }

  /** Whether a round can start now. */
  get canStart(): boolean {
    return this.phase === 'prepare' && (!this.opening || this.openingReady);
  }

  /** The rules this round's duel plays by. */
  rules(): DuelRules {
    const { content } = this;
    return {
      player: content.player,
      limbs: content.limbs,
      techniques: LIMB_ORDER.flatMap((limb) => {
        const id = this.loadout.actives[limb];
        return id === undefined ? [] : [{ ...content.techniques[id], limb }];
      }),
      passives: this.loadout.passives.map((id) => content.passives[id]),
      enemy: this.enemy,
      enemyTechniques: this.enemyLoadout.map((id) => content.enemyTechniques[id]),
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
    if (this.activeOn(this.placing) !== id) return;
    this.placing = this.nextEmpty(this.placing) ?? this.placing;
  }

  /** The first empty quadrant after `from` (going round), if any. */
  private nextEmpty(from: LimbId): LimbId | undefined {
    const at = LIMB_ORDER.indexOf(from);
    for (let i = 1; i <= LIMB_ORDER.length; i++) {
      const limb = LIMB_ORDER[(at + i) % LIMB_ORDER.length];
      if (this.activeOn(limb) === undefined) return limb;
    }
    return undefined;
  }

  /**
   * The opening pick: puts an active on a quadrant. If it was on another
   * quadrant, the two swap (or it moves, leaving that one empty); the active
   * already on this one comes off. Placing it where it already is takes it off.
   */
  place(id: string, limb: LimbId): void {
    if (!this.opening || !this.content.techniques[id]) return;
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

  /** Between rounds: takes one of the offers (one at most) onto a quadrant, replacing what's there. */
  take(id: string, limb: LimbId): void {
    if (this.phase !== 'prepare' || this.opening || this.taken || !this.offers.includes(id)) return;
    this.taken = { id, limb, replaced: this.loadout.actives[limb] ?? null };
    this.loadout.actives[limb] = id;
  }

  /** Whether a quadrant has anything to shatter. */
  canShatter(limb: LimbId): boolean {
    return this.phase === 'prepare' && !this.opening && (!!this.activeOn(limb) || this.passivesOn(limb).length > 0);
  }

  /** Between rounds: shatters a quadrant, losing everything on it, to heal (up to the most). Returns what it healed. */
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
    this.offers = [];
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
    this.offers = this.offer();
  }

  /** Runs from the fight while preparing (a duel flees through itself). */
  flee(): void {
    if (this.phase !== 'prepare') return;
    this.phase = 'over';
    this.result = 'fled';
  }

  /** The enemy picks one technique it doesn't have, at random; an active replaces the one on its limb. */
  private enemyPicks(): void {
    const { enemyTechniques } = this.content;
    const pool = Object.keys(enemyTechniques).filter((id) => !this.enemyLoadout.includes(id));
    if (pool.length === 0) return;
    const id = pool[Math.floor(this.random() * pool.length)];
    const def = enemyTechniques[id];
    let replaced: string | null = null;
    if (isActiveEffect(def.effect)) {
      const at = this.enemyLoadout.findIndex((other) => enemyTechniques[other].limb === def.limb && isActiveEffect(enemyTechniques[other].effect));
      if (at >= 0) replaced = this.enemyLoadout.splice(at, 1)[0];
    }
    this.enemyLoadout.push(id);
    this.enemyPick = { id, replaced };
  }

  /** What the player is offered: `offers` actives they don't have, at random. */
  private offer(): string[] {
    const { techniques, offers } = this.content;
    const pool = Object.keys(techniques).filter((id) => !this.has(id));
    return shuffle(this.random, pool).slice(0, offers);
  }
}
