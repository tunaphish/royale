import type { FaunaDef, LootDef } from '../../model/royale/types';

/** Creatures, fought from storylets (`fight("beast")`) and in the dark. `enemy` is their fight in `data/battle.ts`. */
export const FAUNA: Record<string, FaunaDef> = {
  beast: { enemy: 'beast', gold: [6, 14], rewardChance: 0.5 },
};

/** Relics, looted from beaten students or given by ink (`add_loot`). Placeholders: they do nothing yet. */
export const RELICS: Record<string, LootDef> = {
  'cracked-locket': { name: 'Cracked Locket' },
  'iron-tooth': { name: 'Iron Tooth' },
  'moth-lantern': { name: 'Moth Lantern' },
  'bent-crown': { name: 'Bent Crown' },
};

/** The reward that will replace cards. Placeholders: picked up and listed, nothing more. */
export const REWARDS: Record<string, LootDef> = {
  spark: { name: 'Spark' },
  ember: { name: 'Ember' },
  shard: { name: 'Shard' },
};

/** Who takes part in the royale, besides the player. */
export const STUDENTS = ['thief', 'rena', 'witch', 'knight', 'mage'];
