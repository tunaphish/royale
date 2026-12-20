import type { EnemyDef } from '../../model/battle/types';

/**
 * The thief: multi-hit. Every attack of hers is several blows, each a check
 * of one answer, like the knight's: Hundred Cuts (two wide cuts in a run: evade
 * them), Needle Jab (one quick, narrow jab the indicator only reaches in
 * its last 0.1s: a hard evade, a cheap block) and Smoke Hex (a wide, slow cast the indicator passes
 * through: strike it). Razor Wire on the ring makes long blocks hurt. Before
 * round 2, Sleight of Hand: every attack one blow longer. Before round 3,
 * Shadow Partner: every blow echoed a beat later at half damage.
 */
export const THIEF: EnemyDef = {
  name: 'Thief',
  character: 'thief',
  story: 'battle-thief',
  background: 'forest',
  health: 50,
  rounds: 3,
  pose: 'thief-pose',
  music: 'knight',
  techniques: ['hundred-cuts', 'razor-wire'],
  behavior: {
    openingMs: [4000, 5000],
    pacing: { actions: [1, 2], gapMs: [1200, 1600], restMs: [6500, 8000] },
    rotation: [
      // weak, quick and narrow, a hard evade: ahead of the indicator, which only gets into it in its last 0.1s (at
      // 160°/s it's at 156° when it lands at 0.975s; the arc is 140–156°). Blocking it is cheap
      { attack: { name: 'Needle Jab', aim: 'indicator', hits: [{ offset: 148, width: 16, windupMs: 975, damage: 6 }] } },
      // an easy strike check: a cast, wide and slow, ahead of the indicator, which passes through it 0.7–1.0s in;
      // it lands at 1.8s
      { attack: { name: 'Smoke Hex', aim: 'indicator', cast: true, hits: [{ offset: 140, width: 50, windupMs: 1800, damage: 10 }] } },
    ],
    // a set progression: Sleight of Hand (every attack one blow longer) for round 2; Shadow Partner (every blow echoed)
    // for round 3. The pool is only a fallback
    picks: {
      pool: ['quickstep', 'swallow-return'],
      rounds: { 2: { add: 'sleight-of-hand' }, 3: { add: 'shadow-partner' } },
    },
  },
};
