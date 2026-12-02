import type { HangoutDef } from '../../model/school';

/**
 * Hangout scenes: what hanging out with a student plays when none of their
 * stars is ready. Each is the story of the same name in scripts/stories/,
 * plays once, and its choices can change moods, disposition and bond
 * (`add_bond`). Once a student's are used up, hangouts with them are their
 * `StudentDef.hangout` line. Placeholder scenes, two per student.
 */
export const HANGOUTS: Record<string, HangoutDef> = {
  'hangout-thief-dice': { student: 'thief', scene: 'hangout-thief-dice' },
  'hangout-thief-lookout': { student: 'thief', scene: 'hangout-thief-lookout' },
  'hangout-rena-dishes': { student: 'rena', scene: 'hangout-rena-dishes' },
  'hangout-rena-gossip': { student: 'rena', scene: 'hangout-rena-gossip' },
  'hangout-witch-reading': { student: 'witch', scene: 'hangout-witch-reading' },
  'hangout-witch-ink': { student: 'witch', scene: 'hangout-witch-ink' },
  // watching the knight spar is how you learn their deck, now that sparring isn't an activity
  'hangout-knight-sparring': {
    student: 'knight',
    scene: 'hangout-knight-sparring',
    effects: [{ kind: 'intel', intel: 'deck', ofStudent: true, line: "You've watched the knight fight long enough to know their deck." }],
  },
  'hangout-knight-polish': { student: 'knight', scene: 'hangout-knight-polish' },
  'hangout-mage-chalk': { student: 'mage', scene: 'hangout-mage-chalk' },
  'hangout-mage-familiar': { student: 'mage', scene: 'hangout-mage-familiar' },
};
