import type { StudentDef } from '../../model/school';

/**
 * The slice's students: where they always are (a place they look after),
 * what they say when the player goes up to them, what the plain hangout with
 * them comes to, and the gifts they like.
 * Keys match their art in images/characters/ and their names and voices in
 * data/characters.ts. Placeholder posts, lines and gifts.
 */
export const STUDENTS: Record<string, StudentDef> = {
  thief: {
    location: 'dorm',
    role: 'running a black market out of a broom closet',
    greeting: 'You buying something, or just loitering?',
    hangout: 'You help the thief count stock in the closet. Nothing is missing, for once.',
    gifts: { loved: ['whetstone'], hated: ['pressed-flower'] },
  },
  rena: {
    location: 'cafeteria',
    role: 'working the counter',
    greeting: "Oh, hey. The rush is over, if you want to keep me company.",
    hangout: 'You keep Rena company through the lunch rush. It goes by fast.',
    gifts: { loved: ['sweet-bun', 'pressed-flower'], hated: ['cheap-cologne'] },
  },
  witch: {
    location: 'library',
    role: 'keeping the restricted stacks',
    greeting: 'You again. Sit, if you must.',
    hangout: 'You read beside the witch until the candles gutter. Neither of you says much.',
    gifts: { loved: ['old-grimoire'], hated: ['sweet-bun'] },
  },
  knight: {
    location: 'training',
    role: 'drilling the recruits',
    greeting: 'Here to train, or to talk?',
    hangout: 'You run drills with the knight until your arms give out. A good afternoon.',
    gifts: { loved: ['whetstone'], hated: ['cheap-cologne'] },
  },
  mage: {
    location: 'classroom',
    role: 'grading papers for the professor',
    greeting: "Oh! Hi. Did you want to hang out? I'm almost done here.",
    hangout: 'You help the mage grade papers. The red ink gets everywhere.',
    gifts: { loved: ['old-grimoire', 'sweet-bun'], hated: ['whetstone'] },
  },
};
