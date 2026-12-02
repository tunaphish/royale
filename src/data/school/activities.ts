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
 * Friday. Time with students is hanging out (data/school/hangouts.ts).
 * Placeholder numbers.
 */
export const ACTIVITIES: Record<string, ActivityDef> = {
  // Classroom
  'attend-class': {
    name: 'Attend class',
    location: 'classroom',
    effects: [{ kind: 'stat', stat: 'wit', points: 2 }],
  },

  // Training grounds
  train: {
    name: 'Train alone',
    location: 'training',
    effects: [{ kind: 'stat', stat: 'nerve', points: 2 }],
  },

  // Library
  study: {
    name: 'Study',
    location: 'library',
    effects: [{ kind: 'stat', stat: 'wit', points: 2 }],
  },
  'research-rules': {
    name: "Research Friday's match rules",
    location: 'library',
    when: when.not(when.intel('match-rules')),
    effects: [{ kind: 'intel', intel: 'match-rules' }],
  },
  'research-biome': {
    name: "Research Friday's arena",
    location: 'library',
    when: when.all(when.intel('match-rules'), when.not(when.intel('match-biome'))),
    effects: [{ kind: 'intel', intel: 'match-biome' }],
  },

  // Cafeteria
  'work-the-room': {
    name: 'Work the room',
    location: 'cafeteria',
    effects: [{ kind: 'stat', stat: 'charm', points: 2 }],
  },

  // A weekday job, while town is closed
  'wash-dishes': {
    name: 'Wash dishes in the kitchen',
    location: 'cafeteria',
    when: when.weekday(),
    effects: [{ kind: 'gold', amount: 8 }],
  },

  // Town
  'part-time-job': {
    name: 'Part-time job',
    location: 'town',
    effects: [{ kind: 'gold', amount: 12 }],
  },
  ...shop,

  // Dorm
  'write-letters': {
    name: 'Write letters home',
    location: 'dorm',
    effects: [
      { kind: 'stat', stat: 'charm', points: 1 },
      { kind: 'stat', stat: 'wit', points: 1 },
    ],
  },
};
