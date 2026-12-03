import type { ActivityDef } from '../../model/school';
import { when } from '../../model/conditions';
import { ITEMS } from './items';

/** Buying each gift in town: free (doesn't use the slot), if you have the gold. Paused with gifts: not in ACTIVITIES. */
export const SHOP: Record<string, ActivityDef> = Object.fromEntries(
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
 * Friday. Time with students is hanging out (data/school/hangouts.ts). Every
 * activity that uses the day plays a scene, like a hangout: it sets the place
 * and its ambience, narrates, and gives its rewards in ink (`add_stat`,
 * `add_gold`), listed in `gives`. Only free ones (the shop) have none.
 * Placeholder numbers.
 */
export const ACTIVITIES: Record<string, ActivityDef> = {
  // Classroom
  'attend-class': {
    name: 'Attend class',
    location: 'classroom',
    scene: 'activity-attend-class',
    gives: ['stat'],
  },

  // Training grounds
  train: {
    name: 'Train alone',
    location: 'training',
    scene: 'activity-train',
    gives: ['stat'],
  },

  // Library
  study: {
    name: 'Study',
    location: 'library',
    scene: 'activity-study',
    gives: ['stat'],
  },
  'research-rules': {
    name: "Research Friday's match rules",
    location: 'library',
    when: when.not(when.intel('match-rules')),
    scene: 'activity-research-rules',
    effects: [{ kind: 'intel', intel: 'match-rules' }],
  },
  'research-biome': {
    name: "Research Friday's arena",
    location: 'library',
    when: when.all(when.intel('match-rules'), when.not(when.intel('match-biome'))),
    scene: 'activity-research-biome',
    effects: [{ kind: 'intel', intel: 'match-biome' }],
  },

  // Cafeteria
  'work-the-room': {
    name: 'Work the room',
    location: 'cafeteria',
    scene: 'activity-work-the-room',
    gives: ['stat'],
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
  // gifts are paused (nothing offers them yet), so the shop is shut; spread `...SHOP` back in to reopen it

  // Dorm
  'write-letters': {
    name: 'Write letters home',
    location: 'dorm',
    scene: 'activity-write-letters',
    gives: ['stat'],
  },
};
