import type { EnemyAttackDef } from '../types';
import type { EnemyEffectModule } from './types';

/**
 * Ward (the mage's Arcane Ward): every cast of the enemy's is warded over
 * `share` of its arc, the part the indicator gets to first (`wardArc`). A
 * blow there breaks the ward and lands, but doesn't interrupt the cast; once
 * the ward is broken, any blow in the arc interrupts it. A blow in the open
 * part interrupts it at once. Sunder is a blow here: a layer at a time.
 */
export interface WardEffect {
  kind: 'ward';
  share: number;
}

/** An attack with its casts warded: the same attack if it has none. */
export const warded = (effect: WardEffect, attack: EnemyAttackDef): EnemyAttackDef => {
  if (!attack.hits.some((hit) => hit.cast ?? attack.cast)) return attack;
  return { ...attack, hits: attack.hits.map((hit) => ((hit.cast ?? attack.cast) ? { ...hit, ward: effect.share } : hit)) };
};

export const ward: EnemyEffectModule<WardEffect> = {
  kind: 'ward',
  hone: (effect, _ctx, attack) => warded(effect, attack),
  check: (effect, where, c) => {
    if (!(effect.share > 0 && effect.share < 1)) c.fail(`${where}.share`, `must be over 0, under 1 (is ${effect.share})`);
  },
};
