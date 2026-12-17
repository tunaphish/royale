import type { EnemyEffectModule } from './types';

/**
 * Narrow: every hit of the enemy's is `multiplier` times as wide on the ring
 * (0.6: 40% narrower), its crit zone no wider than the hit. Clashes and
 * answers (Evade, Parry) have less room to land in; guards don't care where
 * a blow is, so they're untouched.
 */
export interface NarrowEffect {
  kind: 'narrow';
  multiplier: number;
}

export const narrow: EnemyEffectModule<NarrowEffect> = {
  kind: 'narrow',
  narrow: (effect) => effect.multiplier,
  check: (effect, where, c) => {
    if (!(effect.multiplier > 0 && effect.multiplier <= 1)) c.fail(`${where}.multiplier`, `must be over 0, at most 1 (is ${effect.multiplier})`);
  },
};
