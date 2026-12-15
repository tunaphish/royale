import { shuffle } from '../random';
import { LIMB_ORDER } from '../types';
import type { EnemyEffectModule } from './types';

/** `limbs` limbs, picked at random each round (never its own), take no damage, so their techniques can't be broken. */
export interface WardEffect {
  kind: 'ward';
  limbs: number;
}

export const ward: EnemyEffectModule<WardEffect> = {
  kind: 'ward',
  start: (effect, def, random) => ({ limbs: shuffle(random, LIMB_ORDER.filter((limb) => limb !== def.limb)).slice(0, effect.limbs) }),
  wards: (_effect, { state }, limb) => state.limbs.includes(limb),
  onBlow: (_effect, { state }, blow) => (state.limbs.includes(blow.limb) ? { events: [{ kind: 'warded', limb: blow.limb, arc: blow.arc }], stop: true } : null),
  // never its own limb, so at most the other three
  check: (effect, where, c) => c.whole(`${where}.limbs`, effect.limbs, 1, LIMB_ORDER.length - 1),
};
