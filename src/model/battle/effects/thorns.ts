import { inAnyArc } from '../zones';
import { breakBandsAt, checkBands, placeBand, placeBands } from './bands';
import type { EnemyEffectModule } from './types';

/**
 * Thorns on the ring: `bands` stretches, placed at random each round, apart
 * (`placeBands`), each `width` degrees (a random amount in the range). Holding the action button
 * (guarding, charging, sprinting) while the indicator is over them hurts,
 * `damagePerSecond`. Magic inside one takes that stretch
 * off; a replating hit (`EnemyAttackDef.replate`) lays one again, somewhere
 * clear of the rest, up to `bands`.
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
  replate: (effect, { enemy, state }) => {
    if (state.arcs.length >= effect.bands) return null;
    const arc = placeBand(enemy.random, state.arcs, effect.width);
    if (arc) state.arcs = [...state.arcs, arc];
    return arc;
  },
  room: (effect, { state }) => Math.max(0, effect.bands - state.arcs.length),
  check: (effect, where, c) => {
    c.positive(`${where}.damagePerSecond`, effect.damagePerSecond);
    checkBands(where, effect.bands, effect.width, c);
  },
};
