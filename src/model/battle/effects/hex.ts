import type { EnemyEffectModule } from './types';

/**
 * Hex (the witch's Hexed Touch): when her Magic gets through to the player
 * (any of its damage, past a block), it also puts back something of hers
 * Magic broke, as a replating hit does: the one down longest.
 */
export interface HexEffect {
  kind: 'hex';
}

export const hex: EnemyEffectModule<HexEffect> = {
  kind: 'hex',
  hexes: () => true,
  check: () => {},
};
