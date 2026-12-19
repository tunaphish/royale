import type { EnemyDef } from '../../model/battle/types';

/**
 * The knight: the baseline, a jack of all trades. Every action is a check of
 * one answer: Grip Jab (weak, quick, narrow, just behind the indicator, out of
 * reach: a block, a cheap one if it's raised late) and Dual Strike (two cuts
 * ahead, in reach: an evade); before round 2 Triple Strike takes Dual
 * Strike's place. Longsword Cut is the baseline attack, split between evading
 * and blocking; Sigil Flare is a cast (magic), answered only by striking it.
 * She keeps up a quick pace, with short rests between bursts.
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
      // the baseline attack, what the others are measured against: one 12-damage cut, 28° wide, landing 1.5s after it shows.
      // Split between the answers: its near edge is 216° ahead, so at 160°/s the indicator only gets into it in its last
      // 0.15s. Evade late (half a bar, a tight tap) or block early (safe, about a bar)
      { attack: { name: 'Longsword Cut', aim: 'indicator', hits: [{ offset: 230, width: 28, windupMs: 1500, damage: 12 }] } },
      // a cast (proof of concept): the baseline's size and timing, but it can't be evaded or blocked. Strike inside it
      // (Attack) while the indicator passes through it, 0.85–1.0s in, to interrupt it
      { attack: { name: 'Sigil Flare', aim: 'indicator', cast: true, hits: [{ offset: 150, width: 28, windupMs: 1500, damage: 12 }] } },
    ],
    // a set progression: Triple Strike in Dual Strike's place for round 2; nothing to pick from after (an empty pool), so nothing new for round 3
    picks: { pool: [], rounds: { 2: { add: 'triple-strike', drop: 'dual-strike' } } },
  },
};
