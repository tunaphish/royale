import type { EnemyDef } from '../../model/battle/types';

/**
 * The thief: multi-hit, a test of the player's ATB. Every attack of hers is
 * several blows, so evading them all empties a stance; blocking is the cheap
 * answer, and her Razor Wire makes long blocks hurt, until Magic breaks it.
 * The wire is her Techniques: all of it broken, she staggers. Hundred Cuts
 * (two cuts in a run: evade them, or block), Needle Jab (one quick, narrow
 * jab the indicator only reaches in its last 0.1s: a very hard evade, a cheap
 * block), Smoke Hex (her Magic: two Attacks stop it) and Restring (puts back
 * a stretch of wire). For her second HP bar, Sleight of Hand (every attack one
 * blow longer) and a third stretch of wire; for her third, Shadow Partner in
 * place of Sleight of Hand (every blow echoed a beat later at half damage).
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
    // strings of two, shorter than the knight's as each is several blows, then a pause to strike back in
    pacing: { actions: [2, 2], gapMs: [400, 700], restMs: [4500, 5500] },
    rotation: [
      // weak, quick and narrow, a hard evade: ahead of the indicator, which only gets into it in its last 0.1s (at
      // 160°/s it's at 156° when it lands at 0.975s; the arc is 140–156°). Blocking it is cheap
      { attack: { name: 'Needle Jab', aim: 'indicator', hits: [{ offset: 148, width: 16, windupMs: 975, damage: 6 }] } },
      // her Magic, an easy one to stop: wide and slow, the indicator passing through it 0.7–1.0s in; it lands at 1.8s.
      // Two Attacks (or a crit) stop it. Only once the player has had a Technique up for 8s, and at most every 15s
      { attack: { name: 'Smoke Hex', aim: 'indicator', cast: true, hits: [{ offset: 140, width: 50, windupMs: 1800, damage: 10, threshold: 8 }] }, when: { playerTechniques: true }, delayMs: 8000, cooldownMs: 15000 },
      // puts back a stretch of wire Magic broke, as the knight's Replate: one Attack stops it, the indicator in it
      // 0.53–0.91s in. Only once one has been down for 12s, and at most every 15s
      { attack: { name: 'Restring', aim: 'indicator', cast: true, replate: true, hits: [{ offset: 115, width: 60, windupMs: 2000, damage: 0, threshold: 4 }] }, when: { plateOpen: true }, delayMs: 12000, cooldownMs: 15000 },
    ],
    // a set progression: Sleight of Hand and three stretches of wire for her second HP bar; Shadow Partner in place of
    // Sleight of Hand for her third (both would make six blows of Hundred Cuts, a whole stance to evade)
    picks: {
      pool: ['quickstep', 'swallow-return'],
      rounds: { 2: { add: 'sleight-of-hand', drop: 'razor-wire', also: ['barbed-wire'] }, 3: { add: 'shadow-partner', drop: 'sleight-of-hand' } },
    },
  },
};
