import type { EnemyDef } from '../../model/battle/types';

/**
 * The knight: the baseline, the shoto, a jack of all trades. Three attacks,
 * each a check of one answer: Grip Jab (weak, quick, narrow, just behind the
 * indicator, out of reach: a block), Longsword Cut (the baseline attack, split
 * between evading and blocking) and Sigil Flare (a cast, answered only by
 * striking it). Half-Plate plates all four of her zones as each round
 * starts, so light blows do half until Sunder breaks it. Before round 2 she's Sharpened (the
 * three, tighter); before round 3 she adds Trinity Edge (all three answers in
 * one pattern). Her cadence is a string: two actions back to back, then a pause.
 */
export const KNIGHT: EnemyDef = {
  name: 'Knight',
  character: 'knight',
  story: 'battle-knight',
  background: 'forest',
  health: 50,
  rounds: 3,
  pose: 'knight-pose',
  music: 'knight',
  techniques: ['half-plate'],
  behavior: {
    openingMs: [1500, 2500],
    // a string: two actions back to back (the second announced as the first lands), then a pause. About as many
    // attacks over a round as her old bursts of 2–3 (0.5–0.8s apart, rests 3–4s)
    pacing: { actions: [2, 2], gapMs: [100, 250], restMs: [3000, 3800] },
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
    // a set progression: Sharpened (her three attacks, tighter) for round 2; Trinity Edge (all three in one pattern) for round 3
    picks: { pool: [], rounds: { 2: { add: 'sharpened' }, 3: { add: 'trinity-edge' } } },
  },
};
