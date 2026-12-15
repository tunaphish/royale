import { shuffle } from '../random';
import { LIMB_ORDER } from '../types';
import type { EnemyEffectModule } from './types';

/** Armor: `limbs` limbs, picked at random each round, take `reduction` less from every blow (never below 0), toward breaking too. */
export interface ArmorEffect {
  kind: 'armor';
  reduction: number;
  limbs: number;
}

export const armor: EnemyEffectModule<ArmorEffect> = {
  kind: 'armor',
  start: (effect, _def, random) => ({ limbs: shuffle(random, [...LIMB_ORDER]).slice(0, effect.limbs) }),
  armor: (effect, { state }, limb) => (state.limbs.includes(limb) ? effect.reduction : 0),
  onBlow: (effect, { state }, blow) => (state.limbs.includes(blow.limb) ? { armored: Math.min(blow.damage, effect.reduction) } : null),
  check: (effect, where, c) => {
    c.positive(`${where}.reduction`, effect.reduction);
    c.whole(`${where}.limbs`, effect.limbs, 1, LIMB_ORDER.length);
  },
};
