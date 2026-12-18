import type { EnemyEffectModule } from './types';

/** Wind-ups, gaps and rests take this many times as long (under 1 is faster). */
export interface HasteEffect {
  kind: 'haste';
  multiplier: number;
}

export const haste: EnemyEffectModule<HasteEffect> = {
  kind: 'haste',
  haste: (effect) => effect.multiplier,
  check: (effect, where, c) => c.positive(`${where}.multiplier`, effect.multiplier),
};
