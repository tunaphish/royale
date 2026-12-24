import type { EnemyDef } from '../../model/battle/types';

/** A beast: placeholder art, no pose. Restless: short rests. */
export const BEAST: EnemyDef = {
  name: 'Beast',
  character: 'beast',
  story: 'battle-beast',
  background: 'forest',
  health: 50,
  rounds: 3,
  music: 'bentley',
  techniques: ['maul'],
  behavior: {
    openingMs: [3000, 4000],
    pacing: { gapMs: [500, 1200], restMs: [3500, 6000] },
    // one move a string, for now: its strings are written when it comes back
    strings: [
      { moves: [{ name: 'Snap', hits: [{ offset: 0, width: 28, windupMs: 1650, damage: 11 }] }] },
      { moves: [{ name: 'Swipe', hits: [{ offset: 0, width: 36, windupMs: 2100, damage: 15 }] }] },
      { moves: [{ use: 'maul' }] },
    ],
    picks: { pool: ['quickstep', 'razor-wire'] },
  },
};
