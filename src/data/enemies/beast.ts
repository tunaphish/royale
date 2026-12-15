import type { EnemyDef } from '../../model/battle/types';

/** Royale fauna: placeholder art, no pose. Restless: uneven bursts, and it mauls whenever it can. */
export const BEAST: EnemyDef = {
  name: 'Beast',
  character: 'beast',
  story: 'battle-beast',
  background: 'forest',
  health: 80,
  rounds: 3,
  music: 'knight',
  techniques: ['maul', 'thousand-cuts', 'bristle', 'momentum'],
  // a spender: everything it can, every round
  income: [10, 11, 12],
  behavior: {
    openingMs: [3000, 4000],
    // restless: uneven bursts, uneven gaps
    pacing: { actions: [2, 4], gapMs: [500, 1200], restMs: [3500, 6000] },
    announceMs: 900,
    rotation: [
      { name: 'Snap', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 7 }] },
      { name: 'Swipe', hits: [{ offset: 0, width: 36, windupMs: 2800, damage: 10 }] },
    ],
    moves: [{ use: 'maul', weight: 2 }],
    picks: { pool: ['frenzy', 'quickstep', 'plate-armor', 'bramble-skin'] },
  },
};
