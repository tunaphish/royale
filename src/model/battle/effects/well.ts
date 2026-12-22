import { inAnyArc } from '../zones';
import { breakBandsAt, checkBands, placeBand, placeBands } from './bands';
import type { EnemyEffectModule } from './types';

/**
 * Wells (the mage's Gravity Well): `bands` stretches of the ring, placed at
 * random each round, apart (`placeBands`), each `width` degrees (a random
 * amount in the range). While the indicator is inside one it runs at
 * `multiplier` of its speed, whatever that is (a sprint, a charge). Magic
 * inside one takes that stretch off; a replating hit
 * (`EnemyAttackDef.replate`) lays one again, somewhere clear of the rest, up
 * to `bands`.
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
  replate: (effect, { enemy, state }) => {
    if (state.arcs.length >= effect.bands) return null;
    const arc = placeBand(enemy.random, state.arcs, effect.width);
    if (arc) state.arcs = [...state.arcs, arc];
    return arc;
  },
  room: (effect, { state }) => Math.max(0, effect.bands - state.arcs.length),
  check: (effect, where, c) => {
    if (!(effect.multiplier > 0 && effect.multiplier < 1)) c.fail(`${where}.multiplier`, `must be over 0, under 1 (is ${effect.multiplier})`);
    checkBands(where, effect.bands, effect.width, c);
  },
};
