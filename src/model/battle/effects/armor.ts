import { inAnyArc } from '../zones';
import { breakBandsAt, checkBands, placeBands } from './bands';
import type { EnemyEffectModule } from './types';

/**
 * Armor: `bands` stretches of the ring, placed at random each round, each
 * `width` degrees (a random amount in the range). A blow that comes down
 * inside one does `reduction` less, never below 0. Magic inside one takes
 * that stretch off for the round.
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
  built: (_effect, { state }) => state.arcs.length,
  sunder: (_effect, { state }, angle) => {
    const { left, broken } = breakBandsAt(state.arcs, angle);
    state.arcs = left;
    return broken;
  },
  check: (effect, where, c) => {
    c.positive(`${where}.reduction`, effect.reduction);
    checkBands(where, effect.bands, effect.width, c);
  },
};
