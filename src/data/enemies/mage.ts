import type { EnemyAttackDef, EnemyDef, EnemyMove } from '../../model/battle/types';

// weak, quick and narrow, a very hard evade: ahead of the indicator, which only gets into it in its last 0.1s (at
// 160°/s it's at 156° when it lands at 0.975s; the arc is 140–156°). A block stops all of it. A well on the way puts the
// evade out of reach
const FROST_NEEDLE: EnemyAttackDef = { name: 'Frost Needle', aim: 'indicator', hits: [{ offset: 148, width: 16, windupMs: 975, damage: 6 }] };

// her light Magic: one Attack stops it. The indicator gets into it 0.56s in, or by about 1s with wells on the way. Her
// casts all land at 5.7s: two full turns of the indicator (`CAST_LOOPS`) even slowed by every well
const ARCANE_BOLT: EnemyAttackDef = { name: 'Arcane Bolt', aim: 'indicator', cast: true, hits: [{ offset: 110, width: 40, windupMs: 5700, damage: 10, threshold: 4 }] };

// puts back a well Magic broke, as the knight's Replate: one Attack stops it, the indicator in it 0.53–0.91s in
// and again a turn later
const REWEAVE: EnemyAttackDef = { name: 'Reweave', aim: 'indicator', cast: true, replate: true, hits: [{ offset: 115, width: 60, windupMs: 5700, damage: 0, threshold: 4 }] };

// her signature, a huge, slow cast (`techniques.ts`)
const METEOR: EnemyMove = { use: 'meteor' };

/**
 * The mage: magic, a test of interrupting. Magic can't be evaded, so most of
 * what she does is struck in time, or blocked at the cost of a Technique.
 * Meteor (half the player's HP, four Attacks to stop, or two Disrupts), Arcane Bolt (one
 * stops it), Frost Needle (her only attack: a very hard evade, a cheap block)
 * and Reweave (puts back a well). Her Gravity Wells slow the indicator on the
 * way to her casts, and are her Techniques: all of them broken, she staggers.
 * For her second HP bar, Twincast (Arcane Bolt twice) and a third well; for
 * her third, Arcane Ward in place of Twincast (her casts warded over their
 * first three quarters: one more blow to stop).
 */
export const MAGE: EnemyDef = {
  name: 'Mage',
  character: 'mage',
  story: 'battle-mage',
  background: 'forest',
  health: 50,
  rounds: 3,
  pose: 'mage-pose',
  music: 'bentley',
  techniques: ['meteor', 'gravity-well'],
  behavior: {
    openingMs: [2500, 3500],
    // a short breath between a string's moves, then a pause to strike back in
    pacing: { gapMs: [400, 700], restMs: [4500, 5500] },
    // Magic is all she has, so she casts whether or not the player has a Technique up to take
    strings: [
      // a well broken: one full string to break the rest in, then she's likely to put it back
      { moves: [REWEAVE, ARCANE_BOLT], when: { plateOpen: true }, waits: 1, weight: 4 },
      // her threat: never first, and at least two strings apart
      { moves: [METEOR], waits: 1, apart: 2, weight: 3 },
      // only while the player has a Technique up to take
      { moves: [ARCANE_BOLT, ARCANE_BOLT], when: { playerTechniques: true }, weight: 2 },
      { moves: [FROST_NEEDLE, ARCANE_BOLT] },
      { moves: [ARCANE_BOLT, FROST_NEEDLE] },
      { moves: [FROST_NEEDLE, FROST_NEEDLE, ARCANE_BOLT] },
    ],
    // a set progression: Twincast and three wells for her second HP bar; Arcane Ward in place of Twincast for her third
    picks: {
      pool: [],
      rounds: { 2: { add: 'twincast', drop: 'gravity-well', also: ['gravity-field'] }, 3: { add: 'arcane-ward', drop: 'twincast' } },
    },
  },
};
