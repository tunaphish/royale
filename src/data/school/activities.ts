import type { ActivityDef } from '../../model/school';
import { when } from '../../model/conditions';
import { ITEMS } from './items';

/** Buying each gift in town: free (doesn't use the slot), if you have the gold. */
const shop: Record<string, ActivityDef> = Object.fromEntries(
  Object.entries(ITEMS).map(([id, item]) => [
    `buy-${id}`,
    {
      name: `Buy a ${item.name.toLowerCase()} (${item.price}g)`,
      location: 'town',
      free: true,
      when: when.gold(item.price),
      effects: [
        { kind: 'gold', amount: -item.price },
        { kind: 'item', item: id, amount: 1 },
      ],
    },
  ]),
);

/**
 * What the player can do on campus, alone: raise stats, work, learn about
 * Friday. Time with students is hanging out (data/school/hangouts.ts). An
 * activity with a `scene` gives its rewards in ink (`add_gold`, so the person
 * paying says so as it shows) and lists them in `gives`.
 * Placeholder numbers.
 */
export const ACTIVITIES: Record<string, ActivityDef> = {
  // Classroom
  'attend-class': {
    name: 'Attend class',
    location: 'classroom',
    effects: [{ kind: 'stat', stat: 'wit', points: 2, line: 'You follow the lecture to the end. It finally makes sense.' }],
  },

  // Training grounds
  train: {
    name: 'Train alone',
    location: 'training',
    effects: [{ kind: 'stat', stat: 'nerve', points: 2, line: 'Your intense training made you more courageous.' }],
  },

  // Library
  study: {
    name: 'Study',
    location: 'library',
    effects: [{ kind: 'stat', stat: 'wit', points: 2, line: 'Hours with the books sharpen your mind.' }],
  },
  'research-rules': {
    name: "Research Friday's match rules",
    location: 'library',
    when: when.not(when.intel('match-rules')),
    effects: [{ kind: 'intel', intel: 'match-rules', line: "Buried in the archives: the rules for Friday's match." }],
  },
  'research-biome': {
    name: "Research Friday's arena",
    location: 'library',
    when: when.all(when.intel('match-rules'), when.not(when.intel('match-biome'))),
    effects: [{ kind: 'intel', intel: 'match-biome', line: "An old map shows you where Friday's match will be fought." }],
  },

  // Cafeteria
  'work-the-room': {
    name: 'Work the room',
    location: 'cafeteria',
    effects: [{ kind: 'stat', stat: 'charm', points: 2, line: 'You leave a few tables laughing. People are starting to like you.' }],
  },

  // A weekday job, while town is closed
  'wash-dishes': {
    name: 'Wash dishes in the kitchen',
    location: 'cafeteria',
    when: when.weekday(),
    // Rena pays you in the scene
    scene: 'activity-wash-dishes',
    gives: ['gold'],
  },

  // Town
  'part-time-job': {
    name: 'Part-time job',
    location: 'town',
    // the shopkeeper pays you in the scene
    scene: 'activity-part-time-job',
    gives: ['gold'],
  },
  ...shop,

  // Dorm
  'write-letters': {
    name: 'Write letters home',
    location: 'dorm',
    effects: [
      { kind: 'stat', stat: 'charm', points: 1, line: 'Writing home warmly comes easier than you expected.' },
      { kind: 'stat', stat: 'wit', points: 1, line: 'Putting the week into words helps you make sense of it.' },
    ],
  },
};
