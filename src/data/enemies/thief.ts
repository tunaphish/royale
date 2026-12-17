import type { EnemyDef } from '../../model/battle/types';

/**
 * The thief: quick. Short bursts with room to react between them, Momentum that
 * speeds her up while her blows get through, and a set progression: Razor
 * Edge before round 2 (her blows narrower), Thousand Cuts before round 3
 * (Hundred Cuts grown to five cuts).
 */
export const THIEF: EnemyDef = {
  name: 'Thief',
  character: 'thief',
  story: 'battle-thief',
  background: 'forest',
  health: 10,
  rounds: 3,
  pose: 'thief-pose',
  music: 'knight',
  techniques: ['hundred-cuts', 'momentum'],
  behavior: {
    openingMs: [4000, 5000],
    // quick, but readable: a jab or two with room between, then a breather
    pacing: { actions: [1, 2], gapMs: [1200, 1600], restMs: [6500, 8000] },
    // the jab goes where you are
    rotation: [{ name: 'Needle Jab', aim: 'indicator', hits: [{ offset: 0, width: 26, windupMs: 2800, damage: 10 }] }],
    // one active at a time: the cuts whenever they're ready
    moves: [],
    // set picks; the pool is only a fallback
    picks: { pool: ['quickstep', 'swallow-return', 'plate-armor', 'minds-eye'], rounds: { 2: 'razor-edge', 3: 'thousand-cuts' } },
  },
};
