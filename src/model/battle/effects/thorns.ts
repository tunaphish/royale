import { inAnyArc } from '../zones';
import { breakBandsAt, checkBands, placeBands } from './bands';
import type { EnemyEffectModule } from './types';

/**
 * Thorns on the ring: `bands` stretches, placed at random each round, apart
 * (`placeBands`), each `width` degrees (a random amount in the range). Holding the action button
 * (guarding, charging, sprinting) while the indicator is over them hurts,
 * `damagePerSecond`. Magic inside one takes that stretch off for the round.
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
  built: (_effect, { state }) => state.arcs.length,
  sunder: (_effect, { state }, angle) => {
    const { left, broken } = breakBandsAt(state.arcs, angle);
    state.arcs = left;
    return broken;
  },
  check: (effect, where, c) => {
    c.positive(`${where}.damagePerSecond`, effect.damagePerSecond);
    checkBands(where, effect.bands, effect.width, c);
  },
};
