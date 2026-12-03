import type { StudentDef } from '../../model/school';

/**
 * The slice's students: where they always are (a place they look after),
 * what they say when the player goes up to them, the story the plain hangout
 * with them plays (`hangout`), and the gifts they like.
 * Keys match their art in images/characters/ and their names and voices in
 * data/characters.ts. Placeholder posts, lines and gifts.
 */
export const STUDENTS: Record<string, StudentDef> = {
  thief: {
    location: 'dorm',
    role: 'running a black market out of a broom closet',
    greeting: 'You buying something, or just loitering?',
    hangout: 'hangout-thief',
    gifts: { loved: ['whetstone'], hated: ['pressed-flower'] },
  },
  rena: {
    location: 'cafeteria',
    role: 'working the counter',
    greeting: "Oh, hey. The rush is over, if you want to keep me company.",
    hangout: 'hangout-rena',
    gifts: { loved: ['sweet-bun', 'pressed-flower'], hated: ['cheap-cologne'] },
  },
  witch: {
    location: 'library',
    role: 'keeping the restricted stacks',
    greeting: 'You again. Sit, if you must.',
    hangout: 'hangout-witch',
    gifts: { loved: ['old-grimoire'], hated: ['sweet-bun'] },
  },
  knight: {
    location: 'training',
    role: 'drilling the recruits',
    greeting: 'Here to train, or to talk?',
    hangout: 'hangout-knight',
    gifts: { loved: ['whetstone'], hated: ['cheap-cologne'] },
  },
  mage: {
    location: 'classroom',
    role: 'grading papers for the professor',
    greeting: "Oh! Hi. Did you want to hang out? I'm almost done here.",
    hangout: 'hangout-mage',
    gifts: { loved: ['old-grimoire', 'sweet-bun'], hated: ['whetstone'] },
  },
};
