import type { EnemyDef } from '../../model/battle/types';

/**
 * The knight: the baseline, the shoto, a jack of all trades, and the one
 * enemy of the stances proof of concept (`docs/features/007-stances.md`).
 * Three attacks, each a check of one answer: Grip Jab (weak, quick and
 * narrow, the indicator only getting into it at the very end: a very hard
 * evade, or a cheap block), Longsword Cut (the baseline attack, split between
 * evading and blocking) and Sigil Flare (her Magic: a cast answered only by
 * striking it, cast only while the player has a Technique up, which it
 * disables). Half-Plate plates all four of her zones: her Techniques, which
 * Magic breaks one at a time; with all four broken she staggers, and when it's
 * over all four are back. Between Staggers she casts Replate to get one back.
 * From her second HP bar she's Sharpened (the three, tighter); from her third
 * she adds Trinity Edge (all three answers in one pattern). Her cadence is a
 * string: two actions back to back, then a pause.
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
    // a string: two actions back to back (the second announced as the first lands), then a pause
    pacing: { actions: [2, 2], gapMs: [100, 250], restMs: [3000, 3800] },
    rotation: [
      // weak and quick, 150° ahead: at 160°/s the indicator gets into it only in its last 0.08s. A very hard evade, or
      // a cheap block (a quarter of a bar)
      { attack: { name: 'Grip Jab', aim: 'indicator', hits: [{ offset: 150, width: 14, windupMs: 975, damage: 6 }] } },
      // the baseline attack, what the others are measured against: one 12-damage cut, 28° wide, landing 1.5s after it shows.
      // Split between the answers: its near edge is 216° ahead, so at 160°/s the indicator only gets into it in its last
      // 0.15s. Evade late (half a bar, a tight tap) or block early (safe, about a bar)
      { attack: { name: 'Longsword Cut', aim: 'indicator', hits: [{ offset: 230, width: 28, windupMs: 1500, damage: 12 }] } },
      // her Magic: the baseline's damage and timing, but it can't be evaded or blocked, and it disables the player's
      // oldest Technique. Two Attacks on its arc (or a crit) stop it: 40° wide, the indicator is in it for a quarter of a
      // second, 0.69–0.94s in. Only while the player has a Technique up
      { attack: { name: 'Sigil Flare', aim: 'indicator', cast: true, hits: [{ offset: 130, width: 40, windupMs: 1500, damage: 12 }] }, when: { playerTechniques: true }, weight: 2 },
      // building back what Magic broke: a cast that plates one open zone if it lands. One Attack on its wide arc stops
      // it; the indicator is in it 0.56–0.94s in. Only while a zone is open
      { attack: { name: 'Replate', aim: 'indicator', cast: true, replate: true, hits: [{ offset: 115, width: 60, windupMs: 2000, damage: 0, threshold: 8 }] }, when: { platedBelow: 4 }, weight: 2 },
    ],
    // a set progression: Sharpened (her three attacks, tighter) for her second HP bar; Trinity Edge (all three in one pattern) for her third
    picks: { pool: [], rounds: { 2: { add: 'sharpened' }, 3: { add: 'trinity-edge' } } },
  },
};
