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
  techniques: ['swallow-return', 'tea-time', 'minds-eye', 'iron-ward'],
  // saves a little for the last round, and the Iai it brings
  income: [11, 12, 13],
  behavior: {
    openingMs: [5000, 6000],
    // calm: one or two cuts, unhurried, then she waits
    pacing: { actions: [1, 2], gapMs: [900, 1400], restMs: [5500, 7000] },
    announceMs: 1000,
    rotation: [
      // the draw meets you where you are
      { name: 'Draw Cut', aim: 'indicator', hits: [{ offset: 0, width: 26, windupMs: 1600, damage: 8 }] },
      // two cuts on the same arc, half a second apart: clash twice
      { name: 'Kesa Slash', hits: [{ offset: 0, width: 28, windupMs: 2000, damage: 7 }, { offset: 0, width: 28, windupMs: 2500, damage: 7 }] },
    ],
    // tea once she's been hurt
    moves: [{ use: 'tea-time', when: { hpBelow: 0.75 } }],
    // the draw, always before the last round; otherwise what answers you
    picks: { pool: ['iai', 'quickstep', 'vigil', 'plate-armor'], style: 'counter', rounds: { 3: 'iai' } },
    save: 0.2,
  },
};
