import type { EnemyDef } from '../../model/battle/types';

/** Royale fauna: placeholder art, no pose. */
export const BEAST: EnemyDef = {
  name: 'Beast',
  character: 'beast',
  story: 'battle-beast',
  background: 'forest',
  health: 80,
  rounds: 3,
  music: 'knight',
  techniques: ['maul', 'thousand-cuts', 'bristle', 'momentum'],
  behavior: {
    openingMs: [3000, 4000],
    pacing: { actions: [1, 2], gapMs: [800, 1400], restMs: [5000, 7000] },
    announceMs: 900,
    rotation: [
      { name: 'Snap', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 7 }] },
      { name: 'Swipe', hits: [{ offset: 0, width: 36, windupMs: 2800, damage: 10 }] },
    ],
    priority: ['rush', 'stance', 'rest', 'attack'],
  },
};
