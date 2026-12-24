import type { EnemyDef } from '../../model/battle/types';

/**
 * Rena, a samurai who works the cafeteria counter: calm, waits, then cuts.
 * Calm bursts, long waits. She
 * tests watching, not force: keep moving round the ring, wait for the swallow
 * to turn, strike while she sips. The draw comes before the last round.
 */
export const RENA: EnemyDef = {
  name: 'Rena',
  character: 'rena',
  story: 'battle-rena',
  background: 'cafeteria',
  health: 50,
  rounds: 3,
  pose: 'rena-pose',
  announceStyle: 'ink',
  music: 'bentley',
  // the plate is what holds her sword together (`data/sigils.ts`): break it all and it shatters, and she staggers
  techniques: ['half-plate', 'swallow-return', 'tea-time'],
  behavior: {
    openingMs: [5000, 6000],
    pacing: { gapMs: [900, 1400], restMs: [5500, 7000] },
    // one move a string, for now: her strings are written when she comes back
    strings: [
      // the draw meets you where you are
      { moves: [{ name: 'Draw Cut', aim: 'indicator', hits: [{ offset: -120, width: 26, windupMs: 1500, damage: 12 }] }] },
      // two cuts on the same arc, half a second apart: answer twice
      { moves: [{ name: 'Kesa Slash', hits: [{ offset: 0, width: 28, windupMs: 1500, damage: 11 }, { offset: 0, width: 28, windupMs: 1875, damage: 11 }] }] },
      // tea once she's been hurt
      { moves: [{ use: 'tea-time' }], when: { hpBelow: 0.75 } },
    ],
    // the draw, always before the last round; otherwise what answers you
    picks: { pool: ['iai', 'quickstep', 'vigil'], rounds: { 3: { add: 'iai' } } },
  },
};
