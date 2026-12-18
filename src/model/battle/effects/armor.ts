import { inAnyArc } from '../zones';
import { placeBands } from './bands';
import type { EnemyEffectModule } from './types';

/**
 * Armor: `bands` stretches of the ring, placed at random each round, each
 * `width` degrees (a random amount in the range). A blow that comes down
 * inside one does `reduction` less, never below 0.
 */
export interface ArmorEffect {
  kind: 'armor';
  reduction: number;
  bands: number;
  width: [number, number];
}

export const armor: EnemyEffectModule<ArmorEffect> = {
  kind: 'armor',
  start: (effect, _def, random) => ({ arcs: placeBands(random, effect.bands, effect.width) }),
  armor: (effect, { state }, angle) => (inAnyArc(angle, state.arcs) ? effect.reduction : 0),
  onBlow: (effect, { state }, blow) => (inAnyArc(blow.angle, state.arcs) ? { armored: Math.min(blow.damage, effect.reduction) } : null),
  check: (effect, where, c) => {
    c.positive(`${where}.reduction`, effect.reduction);
    c.whole(`${where}.bands`, effect.bands, 1, 6);
    c.range(`${where}.width`, effect.width);
    if (!(effect.width[1] < 360)) c.fail(`${where}.width`, `must be under 360 (is ${effect.width[1]})`);
  },
};
