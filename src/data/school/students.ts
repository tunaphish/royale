import type { StudentDef } from '../../model/school';

/**
 * The slice's students: where they always are (a place they look after),
 * the story going up to them plays (`greeting`: what they say, then "Hang
 * out?", or why they won't), and the gifts they like. Their hangouts are in
 * hangouts.ts.
 * Keys match their art in images/characters/ and their names and voices in
 * data/characters.ts. Placeholder posts, lines and gifts.
 */
export const STUDENTS: Record<string, StudentDef> = {
  thief: {
    location: 'dorm',
    role: 'running a black market out of a broom closet',
    greeting: 'greet-thief',
    gifts: { loved: ['whetstone'], hated: ['pressed-flower'] },
  },
  rena: {
    location: 'cafeteria',
    role: 'working the counter',
    greeting: 'greet-rena',
    gifts: { loved: ['sweet-bun', 'pressed-flower'], hated: ['cheap-cologne'] },
  },
  witch: {
    location: 'library',
    role: 'keeping the restricted stacks',
    greeting: 'greet-witch',
    gifts: { loved: ['old-grimoire'], hated: ['sweet-bun'] },
  },
  knight: {
    location: 'training',
    role: 'drilling the recruits',
    greeting: 'greet-knight',
    gifts: { loved: ['whetstone'], hated: ['cheap-cologne'] },
  },
  mage: {
    location: 'classroom',
    role: 'grading papers for the professor',
    greeting: 'greet-mage',
    gifts: { loved: ['old-grimoire', 'sweet-bun'], hated: ['whetstone'] },
  },
};
