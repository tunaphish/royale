import { inAnyArc } from '../zones';
import { breakBandsAt, checkBands, placeBands } from './bands';
import type { EnemyEffectModule } from './types';

/**
 * Wells (the mage's Gravity Well): `bands` stretches of the ring, placed at
 * random each round, apart (`placeBands`), each `width` degrees (a random
 * amount in the range). While the indicator is inside one it runs at
 * `multiplier` of its speed, whatever that is (a sprint, a charge). Magic
 * inside one takes that stretch off for the round.
 */
export interface WellEffect {
  kind: 'well';
  multiplier: number;
  bands: number;
  width: [number, number];
}

export const well: EnemyEffectModule<WellEffect> = {
  kind: 'well',
  start: (effect, _def, random) => ({ arcs: placeBands(random, effect.bands, effect.width) }),
  slow: (effect, { state }, angle) => (inAnyArc(angle, state.arcs) ? effect.multiplier : 1),
  built: (_effect, { state }) => state.arcs.length,
  sunder: (_effect, { state }, angle) => {
    const { left, broken } = breakBandsAt(state.arcs, angle);
    state.arcs = left;
    return broken;
  },
  check: (effect, where, c) => {
    if (!(effect.multiplier > 0 && effect.multiplier < 1)) c.fail(`${where}.multiplier`, `must be over 0, under 1 (is ${effect.multiplier})`);
    checkBands(where, effect.bands, effect.width, c);
  },
};
