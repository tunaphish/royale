import type { EnemyEffectModule } from './types';

/**
 * Seep (the witch's Hexed Touch): her curses get through blocks. A cursing
 * hit that's blocked still puts its curse on (`effects/curse.ts`); only
 * evading it (or interrupting a cast) keeps it off.
 */
export interface SeepEffect {
  kind: 'seep';
}

export const seep: EnemyEffectModule<SeepEffect> = {
  kind: 'seep',
  seeps: () => true,
  check: () => {},
};
