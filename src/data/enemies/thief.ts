import type { EnemyDef } from '../../model/battle/types';

/** The thief: fast and busy. Many quick actions, short rests, thorns that punish holding the button, and she picks what answers you. */
export const THIEF: EnemyDef = {
  name: 'Thief',
  character: 'thief',
  story: 'battle-thief',
  background: 'forest',
  health: 80,
  rounds: 3,
  pose: 'thief-pose',
  music: 'knight',
  techniques: ['thousand-cuts', 'crescent-cleave', 'iron-ward', 'bramble-skin'],
  // a spender: everything it can, every round
  income: [11, 12, 13],
  behavior: {
    openingMs: [4000, 5000],
    // busy: long runs of actions close together, short breathers
    pacing: { actions: [3, 5], gapMs: [400, 700], restMs: [3000, 4000] },
    announceMs: 1000,
    // the jab goes where you are
    rotation: [{ name: 'Needle Jab', aim: 'indicator', hits: [{ offset: 0, width: 26, windupMs: 2000, damage: 10 }] }],
    // the cuts keep coming; the cleave mostly once you're hurt
    moves: [
      { use: 'thousand-cuts', weight: 2 },
      { use: 'crescent-cleave', when: { playerHpBelow: 0.6 }, weight: 3 },
      { use: 'crescent-cleave' },
    ],
    picks: { pool: ['frenzy', 'quickstep', 'swallow-return', 'plate-armor', 'minds-eye'], style: 'counter' },
  },
};
