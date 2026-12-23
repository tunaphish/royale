import { BIG_BLOW } from '../../data/battle';
import type { DuelEvent } from '../../model/battle/duel';

/** The impact frame a moment calls for: a `blow` of the player's that did a lot (`BIG_BLOW`), a `stagger`, or none. */
export const impactOf = (event: DuelEvent): 'blow' | 'stagger' | null => {
  if (event.kind === 'stagger') return 'stagger';
  if ((event.kind === 'strike' || event.kind === 'magic') && event.damage >= BIG_BLOW) return 'blow';
  return null;
};
