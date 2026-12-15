import type { EnemyDef } from '../../model/battle/types';

/** The knight: a wall. Light blows and clashing don't work on her; big blows and answers do. */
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
  behavior: {
    openingMs: [5000, 6000],
    // slower than the thief: fewer, heavier blows, longer rests
    pacing: { actions: [1, 2], gapMs: [900, 1400], restMs: [5000, 7000] },
    announceMs: 1000,
    rotation: [
      { name: 'Pommel Strike', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 10 }] },
      { name: 'Shield Bash', hits: [{ offset: 0, width: 34, windupMs: 2600, damage: 14 }] },
    ],
    priority: ['rush', 'stance', 'rest', 'attack'],
  },
};
