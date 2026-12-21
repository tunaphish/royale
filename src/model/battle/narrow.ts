import type { MatchContent } from './match';
import type { EnemyDef } from './types';

/**
 * A fight narrowed to what a run has (the duel week, `docs/features/004-duel-week.md`):
 * the player's max HP, and fewer HP bars. Battle reads it from its optional inputs;
 * with none set, a fight is as it always was.
 */
export type Narrowing = {
  /** The player's max HP, if not the content's. */
  maxHp?: number;
  /** At most this many HP bars, if fewer than the enemy's own. */
  rounds?: number;
};

/** The fight's content, narrowed: the run's max HP. */
export const narrowContent = (content: MatchContent, { maxHp }: Narrowing): MatchContent =>
  maxHp && maxHp > 0 ? { ...content, player: { ...content.player, health: maxHp } } : content;

/** The enemy, fought over fewer HP bars than its own if asked. */
export const narrowEnemy = (enemy: EnemyDef, { rounds }: Narrowing): EnemyDef =>
  rounds && rounds > 0 && rounds < enemy.rounds ? { ...enemy, rounds } : enemy;
