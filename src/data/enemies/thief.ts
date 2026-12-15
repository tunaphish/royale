import type { EnemyDef } from '../../model/battle/types';

/** The thief: quick, many cuts, thorns that punish holding the button. */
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
  behavior: {
    openingMs: [5000, 6000],
    pacing: { actions: [2, 3], gapMs: [600, 1200], restMs: [5000, 7000] },
    announceMs: 1000,
    rotation: [{ name: 'Needle Jab', hits: [{ offset: 0, width: 26, windupMs: 2000, damage: 10 }] }],
    priority: ['rush', 'stance', 'rest', 'attack'],
  },
};
