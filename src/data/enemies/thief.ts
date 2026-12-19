import type { EnemyDef } from '../../model/battle/types';

/**
 * The thief: quick. Short bursts, a jab or her cuts, with Momentum speeding her up while her blows get through, and a
 * set progression: Razor Edge before round 2 (her blows narrower), Thousand
 * Cuts in place of Hundred Cuts before round 3.
 */
export const THIEF: EnemyDef = {
  name: 'Thief',
  character: 'thief',
  story: 'battle-thief',
  background: 'forest',
  health: 50,
  rounds: 3,
  pose: 'thief-pose',
  music: 'knight',
  techniques: ['hundred-cuts', 'momentum'],
  behavior: {
    openingMs: [4000, 5000],
    pacing: { actions: [1, 2], gapMs: [1200, 1600], restMs: [6500, 8000] },
    rotation: [
      // the jab goes where you were when it was announced (a third of a lap behind)
      { attack: { name: 'Needle Jab', aim: 'indicator', hits: [{ offset: -120, width: 26, windupMs: 2100, damage: 15 }] } },
    ],
    // set picks; the pool is only a fallback
    picks: {
      pool: ['quickstep', 'swallow-return', 'plate-armor'],
      rounds: { 2: { add: 'razor-edge' }, 3: { add: 'thousand-cuts', drop: 'hundred-cuts' } },
    },
  },
};
