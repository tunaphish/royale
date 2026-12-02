import type { HangoutDef } from '../../model/school';

/**
 * Hangout scenes: what hanging out with a student plays when none of their
 * stars is ready. Each is the story of the same name in scripts/stories/,
 * plays once, and gives its bond in ink (`add_bond`, so `gives: ['bond']`);
 * its choices can change moods and disposition too. Once a student's are
 * used up, hangouts with them are their `StudentDef.hangout` line. Placeholder scenes, two per student.
 */
export const HANGOUTS: Record<string, HangoutDef> = {
  'hangout-thief-dice': { student: 'thief', scene: 'hangout-thief-dice', gives: ['bond'] },
  'hangout-thief-lookout': { student: 'thief', scene: 'hangout-thief-lookout', gives: ['bond'] },
  'hangout-rena-dishes': { student: 'rena', scene: 'hangout-rena-dishes', gives: ['bond'] },
  'hangout-rena-gossip': { student: 'rena', scene: 'hangout-rena-gossip', gives: ['bond'] },
  'hangout-witch-reading': { student: 'witch', scene: 'hangout-witch-reading', gives: ['bond'] },
  'hangout-witch-ink': { student: 'witch', scene: 'hangout-witch-ink', gives: ['bond'] },
  // watching the knight spar is how you learn their deck, now that sparring isn't an activity
  'hangout-knight-sparring': {
    student: 'knight',
    scene: 'hangout-knight-sparring',
    gives: ['bond'],
    effects: [{ kind: 'intel', intel: 'deck', ofStudent: true, line: "You've watched the knight fight long enough to know their deck." }],
  },
  'hangout-knight-polish': { student: 'knight', scene: 'hangout-knight-polish', gives: ['bond'] },
  'hangout-mage-chalk': { student: 'mage', scene: 'hangout-mage-chalk', gives: ['bond'] },
  'hangout-mage-familiar': { student: 'mage', scene: 'hangout-mage-familiar', gives: ['bond'] },
};
