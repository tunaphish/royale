import { inAnyArc } from '../zones';
import { placeBands } from './bands';
import type { EnemyEffectModule } from './types';

/**
 * Thorns on the ring: `bands` stretches, placed at random each round, each
 * `width` degrees (a random amount in the range). Holding the action button
 * (guarding, charging, sprinting) while the indicator is over them hurts,
 * `damagePerSecond`.
 */
export interface ThornsEffect {
  kind: 'thorns';
  damagePerSecond: number;
  bands: number;
  width: [number, number];
}

export const thorns: EnemyEffectModule<ThornsEffect> = {
  kind: 'thorns',
  start: (effect, _def, random) => ({ arcs: placeBands(random, effect.bands, effect.width) }),
  holdDamage: (effect, { state }, angle) => (inAnyArc(angle, state.arcs) ? effect.damagePerSecond : 0),
  check: (effect, where, c) => {
    c.positive(`${where}.damagePerSecond`, effect.damagePerSecond);
    c.whole(`${where}.bands`, effect.bands, 1, 6);
    c.range(`${where}.width`, effect.width);
    if (!(effect.width[1] < 360)) c.fail(`${where}.width`, `must be under 360 (is ${effect.width[1]})`);
  },
};
