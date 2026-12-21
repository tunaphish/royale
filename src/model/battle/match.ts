/**
 * A fight: the enemy's HP bars ("rounds" in code), one duel each, without
 * Phaser. Each HP bar is a `Duel` from the enemy's full HP; the player's HP
 * carries across, nothing heals between bars, the stances' bars start over,
 * and the player's Techniques stay up. The player's loadout is set before the
 * fight (three stances of four slots) and doesn't change in it; it starts
 * with the player's opening Techniques up (`player.techniques`: Buff).
 *
 * Between bars the enemy talks and may add a technique (shown) and drop one
 * (not shown: it just stops using it); it fields everything it owns. Emptying
 * the last bar wins the fight; losing in any loses it.
 */
import { Duel, startingHealth, type DuelResult, type DuelSetup, type PlayerTechnique } from './duel';
import { pickWeighted } from './random';
import { SLOT_COUNT, STANCE_COUNT, type ActionDef, type DuelRules, type EnemyDef, type EnemyTechniqueDef, type Loadout, type PlacedAction, type PlayerTuning, type ZoneDef } from './types';

/** Everything a fight reads (`MATCH_CONTENT` in `data/battle.ts`). */
export interface MatchContent {
  player: PlayerTuning;
  /** The enemy's hit zones. */
  zones: ZoneDef[];
  /** Every action, by ID. */
  actions: Record<string, ActionDef>;
  /** Every enemy technique, by ID: what enemies pick from between HP bars. */
  enemyTechniques: Record<string, EnemyTechniqueDef>;
}

/** `between`: between HP bars (the enemy's talk and pick); `round`: a duel under way; `over`. */
export type MatchPhase = 'between' | 'round' | 'over';

/** A loadout made whole: `STANCE_COUNT` stances of `SLOT_COUNT` slots, unknown actions taken out. */
export const fullLoadout = (loadout: Loadout, actions: Record<string, ActionDef>): Loadout => ({
  stances: Array.from({ length: STANCE_COUNT }, (_, stance) =>
    Array.from({ length: SLOT_COUNT }, (_, slot) => {
      const id = loadout.stances[stance]?.[slot] ?? null;
      return id && actions[id] ? id : null;
    })),
});

export class Match {
  phase: MatchPhase = 'between';
  /** The HP bar under way, or the next one between them: 1 to `enemy.rounds`. */
  round = 1;
  /** The player's HP between HP bars (the duel's during one). */
  health: number;
  /** The player's loadout, by ID. */
  readonly loadout: Loadout;
  /** The enemy's techniques, by ID: what it owns, and fields every HP bar. */
  readonly enemyLoadout: string[];
  /** Between HP bars: what the enemy added, if anything (what it dropped isn't told). */
  enemyPick: { id: string } | null = null;
  /** The player's Techniques still up, carried from one HP bar to the next. */
  techniques: PlayerTechnique[] = [];
  duel: Duel | null = null;
  result: DuelResult | null = null;
  /** The last blow that hurt the player. */
  lastBlow = 0;

  constructor(
    readonly content: MatchContent,
    readonly enemy: EnemyDef,
    loadout: Loadout,
    private readonly setup: DuelSetup = {},
    private readonly random: () => number = Math.random,
  ) {
    this.health = startingHealth(setup.health, content.player.health);
    this.loadout = fullLoadout(loadout, content.actions);
    this.enemyLoadout = [...enemy.techniques];
    this.techniques = this.openingTechniques();
  }

  /** The Techniques up as the fight starts (`player.techniques`), each on the first slot holding it (-1 if none does). */
  private openingTechniques(): PlayerTechnique[] {
    return (this.content.player.techniques ?? []).flatMap((id) => {
      const def = this.content.actions[id];
      if (def?.use.kind !== 'technique') return [];
      const stance = this.loadout.stances.findIndex((ids) => ids.includes(id));
      const slot = stance >= 0 ? this.loadout.stances[stance].indexOf(id) : -1;
      return [{ name: def.name, stance, slot, effect: def.use.effect }];
    });
  }

  /** The action in a slot, if any. */
  actionIn(stance: number, slot: number): ActionDef | null {
    const id = this.loadout.stances[stance][slot];
    return id ? this.content.actions[id] : null;
  }

  /** The rules this HP bar's duel plays by. */
  rules(): DuelRules {
    const { content } = this;
    const actions: PlacedAction[] = this.loadout.stances.flatMap((ids, stance) =>
      ids.flatMap((id, slot) => (id ? [{ ...content.actions[id], stance, slot }] : [])));
    return {
      player: content.player,
      zones: content.zones,
      actions,
      enemy: this.enemy,
      enemyTechniques: this.enemyLoadout.map((id) => content.enemyTechniques[id]),
      enemyTechniqueIds: [...this.enemyLoadout],
    };
  }

  /** Starts the next HP bar: the player's HP and Techniques carried in, the first stance's bar at its opening, the others empty. */
  startRound(): Duel | null {
    if (this.phase !== 'between') return null;
    this.phase = 'round';
    this.enemyPick = null;
    this.duel = new Duel(this.rules(), {
      health: this.health,
      ambush: this.round === 1 ? this.setup.ambush : undefined,
      techniques: this.techniques,
    }, this.random);
    return this.duel;
  }

  /**
   * The HP bar's duel is over: the fight is too if it was lost or fled, or
   * the last bar emptied; otherwise it's on to the next, after the enemy's pick.
   */
  endRound(): void {
    const { duel } = this;
    if (this.phase !== 'round' || !duel?.result) return;
    this.health = duel.health;
    this.techniques = [...duel.techniques];
    if (duel.lastBlow > 0) this.lastBlow = duel.lastBlow;
    if (duel.result !== 'won' || this.round >= this.enemy.rounds) {
      this.phase = 'over';
      this.result = duel.result;
      return;
    }
    this.round += 1;
    this.phase = 'between';
    this.enemyPicks();
  }

  /**
   * The enemy's picks before this HP bar, by its `picks`: a set pick (what
   * it adds, and what it drops), else one technique it doesn't have from its
   * pool, at random by weight (and, picking by `counter`, three times as
   * likely for each of the player's actions it answers). Only what it adds
   * is told; what it drops it just stops using.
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
    // added without being shown
    for (const also of set?.also ?? []) if (free(also)) this.enemyLoadout.push(also);
    const id = set ? (set.add && free(set.add) ? set.add : null) : this.pickFrom((picks.pool ?? Object.keys(enemyTechniques)).filter(free));
    if (!id) return;
    this.enemyLoadout.push(id);
    this.enemyPick = { id };
  }

  /** One of `pool` at random, by the enemy's weights (and what it counters of the player's): null if it's empty. */
  private pickFrom(pool: string[]): string | null {
    const { picks } = this.enemy.behavior;
    const theirs = new Set<string>(this.loadout.stances.flat().filter((id): id is string => !!id));
    return pickWeighted(this.random, pool, (id) => {
      const answers = picks.style === 'counter' ? (this.content.enemyTechniques[id].counters ?? []).filter((other) => theirs.has(other)).length : 0;
      return (picks.weights?.[id] ?? 1) * 3 ** answers;
    });
  }
}
