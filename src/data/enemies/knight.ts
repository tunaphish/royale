import type { EnemyDef } from '../../model/battle/types';

/**
 * The knight: the baseline, a jack of all trades. Every action is a check of
 * one answer: Grip Jab (weak, quick, narrow, just behind the indicator, out of
 * reach: a block, a cheap one if it's raised late) and Dual Strike (two cuts
 * ahead, in reach: an evade); before round 2 Triple Strike takes Dual
 * Strike's place. She keeps up a quick pace, with short rests between bursts.
 */
export const KNIGHT: EnemyDef = {
  name: 'Knight',
  character: 'knight',
  story: 'battle-knight',
  background: 'forest',
  health: 40,
  rounds: 3,
  pose: 'knight-pose',
  music: 'knight',
  techniques: ['dual-strike'],
  behavior: {
    openingMs: [1500, 2500],
    pacing: { actions: [2, 3], gapMs: [500, 800], restMs: [3000, 4000] },
    rotation: [
      // a block check: just behind the indicator, almost a lap away (2s at 160°/s), landing in under a second
      { attack: { name: 'Grip Jab', aim: 'indicator', hits: [{ offset: -45, width: 14, windupMs: 975, damage: 6 }] } },
    ],
    // a set progression: Triple Strike in Dual Strike's place for round 2; nothing to pick from after (an empty pool), so nothing new for round 3
    picks: { pool: [], rounds: { 2: { add: 'triple-strike', drop: 'dual-strike' } } },
  },
};
