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

/**
 * The enemies fights can be against: the ones made for stances (`docs/features/007-stances.md`), and
 * Rena, who isn't reworked for them yet: she's here for her rig and the effects tried on it.
 */
export const ENEMIES: Record<string, EnemyDef> = {
  knight: KNIGHT,
  thief: THIEF,
  mage: MAGE,
  witch: WITCH,
  rena: RENA,
};

/**
 * Enemies set aside until they're reworked for stances: their attacks were
 * built for the action button (some only blockable), so they aren't fought,
 * except in dev builds by URL (`?scene=Battle&enemy=beast`).
 * Kept, with their techniques, for the rework.
 */
export const SHELVED_ENEMIES: Record<string, EnemyDef> = {
  beast: BEAST,
};

/** What an enemy dressed as someone else (a duel week's cast) says between HP bars, in place of its own `story`: narration about `them`. */
export const DRESSED_ROUND_STORY = 'battle-rounds';
