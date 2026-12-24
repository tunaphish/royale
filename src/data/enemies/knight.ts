import type { EnemyAttackDef, EnemyDef } from '../../model/battle/types';

// weak and quick, 150° ahead: at 160°/s the indicator gets into it only in its last 0.08s. A very hard evade, or a
// block, which stops all of it
const GRIP_JAB: EnemyAttackDef = { name: 'Grip Jab', aim: 'indicator', hits: [{ offset: 150, width: 14, windupMs: 975, damage: 6 }] };

// the baseline attack, what the others are measured against: one 12-damage cut, 28° wide, landing 2s after it shows.
// Evade, with block to fall back on: at 160°/s the indicator is in it 1.25–1.43s in, so a missed evade leaves over
// half a second to raise a block (which lets half of it through)
const LONGSWORD_CUT: EnemyAttackDef = { name: 'Longsword Cut', aim: 'indicator', hits: [{ offset: 214, width: 28, windupMs: 2000, damage: 12 }] };

// her Magic: it can't be evaded, and if any of it gets past a block it disables the player's oldest Technique. Two
// Attacks on its arc (or a crit) stop it: 40° wide, the indicator is in it for a quarter of a second a turn, twice (0.69–0.94s in, then 2.94–3.19s),
// before it lands at 4.5s (`CAST_LOOPS`)
const SIGIL_FLARE: EnemyAttackDef = { name: 'Sigil Flare', aim: 'indicator', cast: true, hits: [{ offset: 130, width: 40, windupMs: 4500, damage: 12, threshold: 8 }] };

// building back what Magic broke: a cast that plates one open zone if it lands. One Attack on its wide arc stops it;
// the indicator is in it 0.53–0.91s in, and again a turn (2.25s) later
const REPLATE: EnemyAttackDef = { name: 'Replate', aim: 'indicator', cast: true, replate: true, hits: [{ offset: 115, width: 60, windupMs: 4500, damage: 0, threshold: 4 }] };

/**
 * The knight: the baseline, the shoto, a jack of all trades, and the one
 * enemy of the stances proof of concept (`docs/features/007-stances.md`).
 * Three attacks, each a check of one answer: Grip Jab (weak, quick and
 * narrow, the indicator only getting into it at the very end: a very hard
 * evade, or a cheap block), Longsword Cut (the baseline attack: evade it, with
 * time to block if that misses) and Sigil Flare (her Magic: a cast stopped by
 * striking it, or half blocked; cast only while the player has a Technique up,
 * which it disables). Half-Plate plates two of her zones (Heavy Plate three, from her
 * second HP bar): her Techniques, which Magic breaks one at a time; with all
 * broken she staggers, and when it's over they're back. Between Staggers she
 * casts Replate to get one back. From her second HP bar she's Sharpened (the
 * three, tighter); from her third she adds Trinity Edge (all three answers in
 * one pattern). She does a quick string of moves, then a long pause to strike
 * back in: three normal strings, and Replate, Sigil Flare and Trinity Edge each
 * in one of their own.
 */
export const KNIGHT: EnemyDef = {
  name: 'Knight',
  character: 'knight',
  story: 'battle-knight',
  background: 'forest',
  health: 50,
  rounds: 3,
  pose: 'knight-pose',
  music: 'bentley',
  techniques: ['half-plate'],
  behavior: {
    openingMs: [1500, 2500],
    // a string's moves come back to back (each announced as the last lands), then a long pause to strike back in
    pacing: { gapMs: [100, 250], restMs: [4500, 5500] },
    strings: [
      // once she has it (her third HP bar): her signature, on its own, at least two strings apart
      { moves: [{ use: 'trinity-edge' }], apart: 2, weight: 3 },
      // a plate broken: one full string to break the rest in, then she's likely to put it back
      { moves: [REPLATE, GRIP_JAB, LONGSWORD_CUT], when: { plateOpen: true }, waits: 1, weight: 4 },
      // only while the player has a Technique up to take
      { moves: [GRIP_JAB, LONGSWORD_CUT, SIGIL_FLARE], when: { playerTechniques: true }, weight: 2 },
      { moves: [GRIP_JAB, GRIP_JAB, LONGSWORD_CUT] },
      { moves: [LONGSWORD_CUT, GRIP_JAB, LONGSWORD_CUT] },
      { moves: [GRIP_JAB, LONGSWORD_CUT, GRIP_JAB] },
    ],
    // a set progression: Sharpened (her three attacks, tighter) and three plates for her second HP bar; Trinity Edge
    // (all three in one pattern) for her third, still three plates
    picks: { pool: [], rounds: { 2: { add: 'sharpened', drop: 'half-plate', also: ['heavy-plate'] }, 3: { add: 'trinity-edge' } } },
  },
};
