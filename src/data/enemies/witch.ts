import type { EnemyAttackDef, EnemyDef } from '../../model/battle/types';

// a late, very hard evade: narrow, just ahead of the indicator's reach; it gets in only in the hit's last 0.1s
// (0.8–0.9s, at 160°/s). A block stops all of it; under Jinx, 2 gets through
const PINPRICK: EnemyAttackDef = { name: 'Pinprick', aim: 'indicator', hits: [{ offset: 136, width: 16, windupMs: 900, damage: 5 }] };

// an early evade: the indicator passes through it 0.5–0.625s in and is gone a lap before it lands at 1.6s, so a missed
// pass leaves only blocking, with about a second to do it
const WISP: EnemyAttackDef = { name: 'Wisp', aim: 'indicator', hits: [{ offset: 90, width: 20, windupMs: 1600, damage: 10 }] };

// her Magic, the knight's Sigil Flare a little lighter: the indicator passes through it 0.69–0.94s in, and again a
// turn later; it lands at 4.5s. Two Attacks (or a crit) stop it
const EVIL_EYE: EnemyAttackDef = { name: 'Evil Eye', aim: 'indicator', cast: true, hits: [{ offset: 130, width: 40, windupMs: 4500, damage: 10, threshold: 8 }] };

// puts back the curse that's been lifted longest, as the knight's Replate: one Attack stops it, the indicator in it
// 0.53–0.91s in and again a turn later
const REHEX: EnemyAttackDef = { name: 'Rehex', aim: 'indicator', cast: true, replate: true, hits: [{ offset: 115, width: 60, windupMs: 4500, damage: 0, threshold: 4 }] };

/**
 * The witch: curses, a test of playing while weakened. Her curses are her
 * Techniques: on the player from the start, each a sigil on the ring. Magic
 * lifts one, which frees the player of it and brings her Stagger closer, so
 * the choice is which first. Leaden (ATB refills slower) and Jinx (Block takes
 * off less) from the start; Muddle (casts take longer) from her second HP bar;
 * for her third, Hexed Touch (her Magic getting through puts one back). Her
 * attacks want opposite timing: Pinprick caught late, Wisp caught early; Evil
 * Eye is her Magic, and Rehex puts a curse back.
 */
export const WITCH: EnemyDef = {
  name: 'Witch',
  character: 'witch',
  story: 'battle-witch',
  background: 'library',
  health: 50,
  rounds: 3,
  pose: 'witch-2',
  music: 'bentley',
  techniques: ['leaden', 'jinx'],
  behavior: {
    openingMs: [2000, 3000],
    // a short breath between a string's moves, then a pause to strike back in
    pacing: { gapMs: [400, 700], restMs: [4500, 5500] },
    strings: [
      // a curse lifted: one full string to lift the rest in, then she's likely to put it back
      { moves: [REHEX, WISP], when: { plateOpen: true }, waits: 1, weight: 4 },
      // only while the player has a Technique up to take
      { moves: [PINPRICK, EVIL_EYE], when: { playerTechniques: true }, weight: 2 },
      { moves: [PINPRICK, WISP] },
      { moves: [WISP, PINPRICK] },
      { moves: [PINPRICK, PINPRICK, WISP] },
    ],
    // a set progression: a third curse for her second HP bar; Hexed Touch for her third
    picks: { pool: [], rounds: { 2: { add: 'muddle' }, 3: { add: 'hexed-touch' } } },
  },
};
