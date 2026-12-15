import type { EnemyDef } from '../../model/battle/types';

/** The knight: a wall. Light blows and clashing don't work on her; big blows and answers do. She comes in bursts, then waits behind her shield. */
export const KNIGHT: EnemyDef = {
  name: 'Knight',
  character: 'knight',
  story: 'battle-knight',
  background: 'forest',
  health: 80,
  rounds: 3,
  pose: 'knight-pose',
  music: 'knight',
  techniques: ['oathblade', 'vigil', 'plate-armor', 'momentum'],
  // a saver: holds back for the last round, when she fields everything
  income: [10, 11, 12],
  behavior: {
    openingMs: [5000, 6000],
    // bursts: two or three heavy blows in quick succession, then a long wait
    pacing: { actions: [2, 3], gapMs: [500, 800], restMs: [6500, 8000] },
    announceMs: 1000,
    rotation: [
      { name: 'Pommel Strike', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 10 }] },
      // the bash answers the limb you hit last
      { name: 'Shield Bash', aim: 'last', hits: [{ offset: 0, width: 34, windupMs: 2600, damage: 14 }] },
    ],
    // she takes her stance against a player who isn't holding a charge back
    moves: [{ use: 'vigil', when: { playerHolding: false }, weight: 2 }],
    picks: { pool: ['iron-ward', 'maul', 'quickstep', 'frenzy', 'minds-eye'], weights: { 'iron-ward': 2 } },
    save: 0.3,
  },
};
