import type { EnemyDef } from '../../model/battle/types';

/**
 * The thief: frenetic. Many quick actions and short rests, Momentum that
 * speeds her up while her blows get through, and a set progression: Razor
 * Edge before round 2 (her blows narrower), Thousand Cuts before round 3
 * (Hundred Cuts grown to five cuts).
 */
export const THIEF: EnemyDef = {
  name: 'Thief',
  character: 'thief',
  story: 'battle-thief',
  background: 'forest',
  health: 80,
  rounds: 3,
  pose: 'thief-pose',
  music: 'knight',
  techniques: ['hundred-cuts', 'momentum'],
  behavior: {
    openingMs: [4000, 5000],
    // busy: long runs of actions close together, short breathers
    pacing: { actions: [3, 5], gapMs: [400, 700], restMs: [3000, 4000] },
    announceMs: 1000,
    // the jab goes where you are
    rotation: [{ name: 'Needle Jab', aim: 'indicator', hits: [{ offset: 0, width: 26, windupMs: 2000, damage: 10 }] }],
    // one active at a time: the cuts whenever they're ready
    moves: [],
    // set picks; the pool is only a fallback
    picks: { pool: ['quickstep', 'swallow-return', 'plate-armor', 'minds-eye'], rounds: { 2: 'razor-edge', 3: 'thousand-cuts' } },
  },
};
