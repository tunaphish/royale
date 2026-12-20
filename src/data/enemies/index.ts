/**
 * Every enemy, by the key fights use (`BattleData.enemy`, the duel week's
 * fights): one file each in this folder, its techniques referenced by ID
 * from `ENEMY_TECHNIQUES` (`techniques.ts`). Shapes: `EnemyDef` in
 * `model/battle/types.ts`.
 */
import type { EnemyDef } from '../../model/battle/types';
import { BEAST } from './beast';
import { KNIGHT } from './knight';
import { MAGE } from './mage';
import { RENA } from './rena';
import { THIEF } from './thief';
import { WITCH } from './witch';

export { ENEMY_TECHNIQUES } from './techniques';

export const ENEMIES: Record<string, EnemyDef> = {
  thief: THIEF,
  knight: KNIGHT,
  rena: RENA,
  beast: BEAST,
  mage: MAGE,
  witch: WITCH,
};

/** What an enemy dressed as someone else (a duel week's cast) says between rounds, in place of its own `story`: narration about `them`. */
export const DRESSED_ROUND_STORY = 'battle-rounds';
