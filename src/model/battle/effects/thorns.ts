import { inArc, wrapAngle } from '../ring';
import { randomBetween, shuffle } from '../random';
import { LIMB_ORDER } from '../types';
import type { EnemyEffectModule } from './types';

/**
 * Thorns on the ring: `limbs` limbs, picked at random each round, each with
 * thorns over its zone and past its edges by `spread` degrees (a random
 * amount each side). Holding the action button (guarding or charging) while
 * the indicator is over them hurts, `damagePerSecond`.
 */
export interface ThornsEffect {
  kind: 'thorns';
  damagePerSecond: number;
  limbs: number;
  spread: [number, number];
}

export const thorns: EnemyEffectModule<ThornsEffect> = {
  kind: 'thorns',
  start: (effect, _def, random, limbs) => ({
    arcs: shuffle(random, [...LIMB_ORDER]).slice(0, effect.limbs).map((limb) => {
      const zone = limbs[limb];
      const before = randomBetween(random, effect.spread);
      const after = randomBetween(random, effect.spread);
      const width = zone.width + before + after;
      return { angle: wrapAngle(zone.angle - zone.width / 2 - before + width / 2), width };
    }),
  }),
  holdDamage: (effect, { state }, angle) => {
    for (const arc of state.arcs) if (inArc(angle, arc)) return effect.damagePerSecond;
    return 0;
  },
  check: (effect, where, c) => {
    c.positive(`${where}.damagePerSecond`, effect.damagePerSecond);
    c.whole(`${where}.limbs`, effect.limbs, 1, LIMB_ORDER.length);
    c.range(`${where}.spread`, effect.spread);
  },
};
