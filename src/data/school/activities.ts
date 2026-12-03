import type { ActivityDef } from '../../model/school';
import { when } from '../../model/conditions';

/**
 * The town shop: buying gifts, in its scene's choices (`add_gold`, `add_item`).
 * Free: it doesn't use the day. Paused with gifts: not in ACTIVITIES.
 */
export const SHOP: Record<string, ActivityDef> = {
  shop: { name: 'Browse the stalls', location: 'town', free: true, scene: 'activity-shop' },
};

/**
 * What the player can do on campus, alone: raise stats, work, learn about
 * Friday. Time with students is hanging out (data/school/hangouts.ts). Every
 * activity plays a scene, like a hangout: it opens on the place (`#place`),
 * narrates, and does what it does in ink (`add_stat`, `add_gold`,
 * `learn_intel`). `free` ones (the shop) don't use the day.
 * Placeholder numbers.
 */
export const ACTIVITIES: Record<string, ActivityDef> = {
  // Classroom
  'attend-class': {
    name: 'Attend class',
    location: 'classroom',
    scene: 'activity-attend-class',
  },

  // Training grounds
  train: {
    name: 'Train alone',
    location: 'training',
    scene: 'activity-train',
  },

  // Library
  study: {
    name: 'Study',
    location: 'library',
    scene: 'activity-study',
  },
  'research-rules': {
    name: "Research Friday's match rules",
    location: 'library',
    when: when.not(when.intel('match-rules')),
    scene: 'activity-research-rules',
  },
  'research-biome': {
    name: "Research Friday's arena",
    location: 'library',
    when: when.all(when.intel('match-rules'), when.not(when.intel('match-biome'))),
    scene: 'activity-research-biome',
  },

  // Cafeteria
  'work-the-room': {
    name: 'Work the room',
    location: 'cafeteria',
    scene: 'activity-work-the-room',
  },

  // A weekday job, while town is closed
  'wash-dishes': {
    name: 'Wash dishes in the kitchen',
    location: 'cafeteria',
    when: when.weekday(),
    // Rena pays you in the scene
    scene: 'activity-wash-dishes',
  },

  // Town
  'part-time-job': {
    name: 'Part-time job',
    location: 'town',
    // the shopkeeper pays you in the scene
    scene: 'activity-part-time-job',
  },
  // gifts are paused (nothing offers them yet), so the shop is shut; spread `...SHOP` back in to reopen it

  // Dorm
  'write-letters': {
    name: 'Write letters home',
    location: 'dorm',
    scene: 'activity-write-letters',
  },
};
