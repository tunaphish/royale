import type { HangoutDef } from '../../model/school';

/**
 * Time with a student, each the story of the same name in scripts/stories/.
 * - A hangout that lights a `star` plays as soon as the star is ready, and
 *   shows its rank-up in ink (`rank_up`).
 * - Otherwise it plays once and gives its bond in ink (`add_bond`); its choices
 *   can change disposition too. Once a student's are used up, the one that
 *   `repeats` plays (every student has one).
 * Placeholder scenes.
 */
export const HANGOUTS: Record<string, HangoutDef> = {
  'hangout-thief-dice': { student: 'thief', scene: 'hangout-thief-dice' },
  'hangout-thief-lookout': { student: 'thief', scene: 'hangout-thief-lookout' },
  'hangout-rena-dishes': { student: 'rena', scene: 'hangout-rena-dishes' },
  'hangout-rena-gossip': { student: 'rena', scene: 'hangout-rena-gossip' },
  'hangout-witch-reading': { student: 'witch', scene: 'hangout-witch-reading' },
  'hangout-witch-ink': { student: 'witch', scene: 'hangout-witch-ink' },
  // watching the knight spar is how you learn their deck (`learn_intel` in its ink)
  'hangout-knight-sparring': {
    student: 'knight',
    scene: 'hangout-knight-sparring',
  },
  'hangout-knight-polish': { student: 'knight', scene: 'hangout-knight-polish' },
  'hangout-mage-chalk': { student: 'mage', scene: 'hangout-mage-chalk' },
  'hangout-mage-familiar': { student: 'mage', scene: 'hangout-mage-familiar' },
  // the hangout each student falls back on once the others are used up
  'hangout-thief': { student: 'thief', scene: 'hangout-thief', repeats: true },
  'hangout-rena': { student: 'rena', scene: 'hangout-rena', repeats: true },
  'hangout-witch': { student: 'witch', scene: 'hangout-witch', repeats: true },
  'hangout-knight': { student: 'knight', scene: 'hangout-knight', repeats: true },
  'hangout-mage': { student: 'mage', scene: 'hangout-mage', repeats: true },

  // the hangouts that light stars: each plays once its star is ready
  'thief-sizing-up': { student: 'thief', scene: 'thief-sizing-up', star: 'thief-sizing-up' },
  'thief-rematch': { student: 'thief', scene: 'thief-rematch', star: 'thief-rematch' },
  'thief-scars': { student: 'thief', scene: 'thief-scars', star: 'thief-scars' },
  'rena-first-words': { student: 'rena', scene: 'rena-first-words', star: 'rena-first-words', music: 'day-with-coffee' },
  'rena-the-ask': { student: 'rena', scene: 'rena-the-ask', star: 'rena-the-ask' },
  'rena-day-off': { student: 'rena', scene: 'rena-day-off', star: 'rena-day-off', music: 'day-with-coffee' },
  'rena-spared': { student: 'rena', scene: 'rena-spared', star: 'rena-spared' },
  'witch-cold-fire': { student: 'witch', scene: 'witch-cold-fire', star: 'witch-cold-fire' },
  'witch-the-price': { student: 'witch', scene: 'witch-the-price', star: 'witch-the-price' },
  'witch-her-room': { student: 'witch', scene: 'witch-her-room', star: 'witch-her-room' },
  'witch-debt': { student: 'witch', scene: 'witch-debt', star: 'witch-debt' },
  'knight-vigil': { student: 'knight', scene: 'knight-vigil', star: 'knight-vigil' },
  'knight-the-oath': { student: 'knight', scene: 'knight-the-oath', star: 'knight-the-oath' },
  'knight-confession': { student: 'knight', scene: 'knight-confession', star: 'knight-confession' },
  'knight-honor': { student: 'knight', scene: 'knight-honor', star: 'knight-honor' },
  'mage-spilled-ink': { student: 'mage', scene: 'mage-spilled-ink', star: 'mage-spilled-ink' },
  'mage-study-group': { student: 'mage', scene: 'mage-study-group', star: 'mage-study-group', music: 'day-with-coffee' },
  'mage-under-the-hat': { student: 'mage', scene: 'mage-under-the-hat', star: 'mage-under-the-hat' },
  'mage-backfire': { student: 'mage', scene: 'mage-backfire', star: 'mage-backfire' },
};
