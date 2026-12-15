import type { EnemyDef } from '../../model/battle/types';

/**
 * Rena, a samurai who works the cafeteria counter: calm, waits, then cuts
 * once. She tests watching, not force: keep moving round the ring, wait for
 * the swallow to turn, strike while she sips. The draw may come later.
 */
export const RENA: EnemyDef = {
  name: 'Rena',
  character: 'rena',
  story: 'battle-rena',
  background: 'cafeteria',
  health: 80,
  rounds: 3,
  pose: 'rena-pose',
  announceStyle: 'ink',
  music: 'knight',
  techniques: ['swallow-return', 'tea-break', 'minds-eye', 'iron-ward'],
  behavior: {
    openingMs: [5000, 6000],
    pacing: { actions: [1, 2], gapMs: [700, 1200], restMs: [5500, 7000] },
    announceMs: 1000,
    rotation: [
      { name: 'Draw Cut', hits: [{ offset: 0, width: 26, windupMs: 1600, damage: 8 }] },
      // two cuts on the same arc, half a second apart: clash twice
      { name: 'Kesa Slash', hits: [{ offset: 0, width: 28, windupMs: 2000, damage: 7 }, { offset: 0, width: 28, windupMs: 2500, damage: 7 }] },
    ],
    priority: ['rush', 'stance', 'rest', 'attack'],
  },
};
