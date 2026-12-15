import type { MatchContent } from './match';
import type { EnemyDef } from './types';

/**
 * A fight narrowed to what a run has (the duel week, `docs/duel-week.md`):
 * the player's own techniques and passives, their max HP, fewer passives in
 * the opening, and fewer rounds. Battle reads it from its optional inputs;
 * with none set, a fight is as it always was.
 */
export type Narrowing = {
  /** Technique and passive IDs the player can pick from; every one if left out. */
  owned?: readonly string[];
  /** The player's max HP, if not the content's. */
  maxHp?: number;
  /** How many passives the opening takes, if not the content's. */
  passives?: number;
  /** At most this many rounds, if fewer than the enemy's own. */
  rounds?: number;
};

/** The fight's content, narrowed: only owned techniques and passives listed, and the run's max HP. */
export const narrowContent = (content: MatchContent, { owned, maxHp, passives }: Narrowing): MatchContent => {
  const keep = <T>(all: Record<string, T>): Record<string, T> =>
    owned ? Object.fromEntries(Object.entries(all).filter(([id]) => owned.includes(id))) : all;
  return {
    ...content,
    player: maxHp && maxHp > 0 ? { ...content.player, health: maxHp } : content.player,
    techniques: keep(content.techniques),
    passives: keep(content.passives),
    openingPassives: passives ?? content.openingPassives,
  };
};

/** The enemy, fought for fewer rounds than its own if asked. */
export const narrowEnemy = (enemy: EnemyDef, { rounds }: Narrowing): EnemyDef =>
  rounds && rounds > 0 && rounds < enemy.rounds ? { ...enemy, rounds } : enemy;
