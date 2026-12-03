import type { EncounterDef, EventDef, FaunaDef, LootDef } from '../../model/royale/types';

/** Creatures on fauna nodes. `enemy` is their fight in `data/battle.ts`. */
export const FAUNA: Record<string, FaunaDef> = {
  beast: { enemy: 'beast', gold: [6, 14], rewardChance: 0.5 },
};

/** Relics, looted from beaten students. Placeholders: they do nothing yet. */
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

/** Event nodes: a story, then what it does to HP, gold and potions. */
export const EVENTS: Record<string, EventDef> = {
  shrine: { story: 'royale-event-shrine', hp: 20 },
  snare: { story: 'royale-event-snare', hp: -10, gold: 15 },
};

/**
 * Students' scenes when met in the royale. A student without `talk` gets a
 * stock line; without `tent`, there's no tent to visit.
 */
export const ENCOUNTERS: Record<string, EncounterDef> = {
  thief: { talk: 'royale-talk-thief', tent: 'royale-tent-thief' },
  rena: { talk: 'royale-talk-rena', tent: 'royale-tent-rena' },
  witch: {},
  knight: {},
  mage: {},
};
