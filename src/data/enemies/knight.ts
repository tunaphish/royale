import type { EnemyDef } from '../../model/battle/types';

/**
 * The knight: the baseline, a jack of all trades. She tests the basics one
 * at a time, then together: Straight Cut (timing, at the indicator) and Lunge
 * (positioning, the far side) with long rests (Attack, budgeting) in round 1;
 * Twin Cut (budgeting, two cuts on one arc) from round 2; Crossing Strikes
 * (Block: two blows that land together on opposite sides) from round 3.
 */
export const KNIGHT: EnemyDef = {
  name: 'Knight',
  character: 'knight',
  story: 'battle-knight',
  background: 'forest',
  health: 40,
  rounds: 3,
  pose: 'knight-pose',
  music: 'knight',
  techniques: ['lunge'],
  behavior: {
    openingMs: [3000, 4000],
    pacing: { actions: [1, 2], gapMs: [900, 1300], restMs: [6000, 7000] },
    rotation: [
      // where you are: a test of the release
      { attack: { name: 'Straight Cut', aim: 'indicator', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 10 }] } },
    ],
    // a set progression, a new test each round
    picks: { rounds: { 2: { add: 'twin-cut' }, 3: { add: 'crossing-strikes' } } },
  },
};
