import type { Arena } from '../../model/royale/types';

/**
 * The Old Campus (`docs/features/003-royale-arena.md`): the school's sealed original
 * grounds, where every royale is fought. Twelve places in four wings, joined
 * by passages; which passages are lit changes week to week, and wings go dark
 * at the bells. The footbridge is the only way across the river, unless you
 * know the drain. Placeholder looks: the school's backgrounds, darker.
 */
export const ARENA: Arena = {
  places: {
    // north
    'bell-tower': { name: 'The bell tower', wing: 'north', map: [0.2, 0.14], look: { background: 'classroom', mood: 'dim', fx: ['god-rays'] } },
    'old-library': { name: 'The old library', wing: 'north', map: [0.44, 0.1], look: { background: 'library', mood: 'dim', fx: ['candlelight'] } },
    chapel: { name: 'The chapel', wing: 'north', map: [0.68, 0.16], look: { background: 'classroom', mood: 'dim', fx: ['candlelight'] } },
    // west
    'old-dormitory': { name: 'The old dormitory', wing: 'west', map: [0.1, 0.46], look: { background: 'dorm', mood: 'dim', fx: ['soft-light'] } },
    refectory: { name: 'The refectory', wing: 'west', map: [0.22, 0.7], look: { background: 'cafeteria', mood: 'dim', fx: ['warm-light'] } },
    'fencing-hall': { name: 'The fencing hall', wing: 'west', map: [0.14, 0.9], look: { background: 'classroom', mood: 'dim', fx: ['god-rays'] } },
    // centre
    cloister: {
      name: 'The cloister',
      wing: 'centre',
      map: [0.42, 0.46],
      look: { background: 'forest', mood: 'dim', foreground: 'layers/forest-foreground', ambience: [{ sound: 'crickets', volume: 0.25 }] },
    },
    'boiler-room': { name: 'The boiler room', wing: 'centre', map: [0.4, 0.8], look: { background: 'indoor-dorm', mood: 'firelit', fx: ['warm-light'] } },
    'headmasters-house': { name: "The headmaster's house", wing: 'centre', map: [0.62, 0.52], look: { background: 'dorm', mood: 'dim', fx: ['soft-light'] } },
    // river
    footbridge: {
      name: 'The footbridge',
      wing: 'river',
      map: [0.8, 0.4],
      look: { background: 'forest', mood: 'dim', foreground: 'layers/forest-foreground', ambience: [{ sound: 'crickets', volume: 0.3 }] },
    },
    boathouse: { name: 'The boathouse', wing: 'river', map: [0.9, 0.72], look: { background: 'forest', mood: 'night', fx: ['moon-behind'] } },
    greenhouse: { name: 'The greenhouse', wing: 'river', map: [0.68, 0.86], look: { background: 'forest', mood: 'forest-day', fx: ['dappled-light'], foreground: 'layers/foliage' } },
  },
  passages: [
    { id: 'tower-library', between: ['bell-tower', 'old-library'] },
    { id: 'library-chapel', between: ['old-library', 'chapel'] },
    { id: 'library-dormitory', between: ['old-library', 'old-dormitory'] },
    { id: 'tower-cloister', between: ['bell-tower', 'cloister'] },
    { id: 'chapel-house', between: ['chapel', 'headmasters-house'] },
    { id: 'cloister-house', between: ['cloister', 'headmasters-house'] },
    { id: 'cloister-dormitory', between: ['cloister', 'old-dormitory'] },
    { id: 'cloister-boiler', between: ['cloister', 'boiler-room'] },
    { id: 'dormitory-refectory', between: ['old-dormitory', 'refectory'] },
    { id: 'refectory-fencing', between: ['refectory', 'fencing-hall'] },
    { id: 'refectory-boiler', between: ['refectory', 'boiler-room'] },
    { id: 'boiler-fencing', between: ['boiler-room', 'fencing-hall'] },
    { id: 'house-bridge', between: ['headmasters-house', 'footbridge'] },
    { id: 'bridge-boathouse', between: ['footbridge', 'boathouse'] },
    { id: 'bridge-greenhouse', between: ['footbridge', 'greenhouse'] },
    { id: 'boathouse-greenhouse', between: ['boathouse', 'greenhouse'] },
    // secret: known only once learned (old library carvings, the bell tower's lookout)
    { id: 'drain', between: ['boathouse', 'cloister'], secret: 'drain' },
    { id: 'roof-walk', between: ['bell-tower', 'old-dormitory'], secret: 'roof-walk' },
  ],
};

/** How a dark place looks: a lantern's light in the pitch dark. */
export const DARK_LOOK = { mood: 'pitch-dark', fx: ['candlelight'] };
