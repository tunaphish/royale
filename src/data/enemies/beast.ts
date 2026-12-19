import type { EnemyDef } from '../../model/battle/types';

/** A beast: placeholder art, no pose. Restless: long bursts, short rests, and it mauls whenever it can. */
export const BEAST: EnemyDef = {
  name: 'Beast',
  character: 'beast',
  story: 'battle-beast',
  background: 'forest',
  health: 20,
  rounds: 3,
  music: 'knight',
  techniques: ['maul'],
  behavior: {
    openingMs: [3000, 4000],
    pacing: { actions: [2, 4], gapMs: [500, 1200], restMs: [3500, 6000] },
    rotation: [
      { attack: { name: 'Snap', hits: [{ offset: 0, width: 28, windupMs: 1650, damage: 11 }] } },
      { attack: { name: 'Swipe', hits: [{ offset: 0, width: 36, windupMs: 2100, damage: 15 }] } },
      { use: 'maul', weight: 2 },
    ],
    picks: { pool: ['quickstep', 'plate-armor', 'bramble-skin'] },
  },
};
