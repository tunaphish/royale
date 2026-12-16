import type { StoryletDef } from '../../model/royale/types';

/**
 * Everything that can happen at a place in the Old Campus (`docs/features/003-royale-arena.md`).
 * Everything a storylet does is in its ink (rewards, HP, threads, knowledge,
 * fights); the data only says where and when. Placeholders for the PoC.
 * Each plays once a run. Their names in the box are in `ROYALE_TEXT.storylets`.
 */
export const STORYLETS: Record<string, StoryletDef> = {
  // signature: always at their place
  'chapel-rest': { kind: 'signature', story: 'royale-chapel-rest', places: ['chapel'] },
  'tower-lookout': { kind: 'signature', story: 'royale-tower-lookout', places: ['bell-tower'] },
  'library-carvings': { kind: 'signature', story: 'royale-library-carvings', places: ['old-library'] },
  'bridge-planks': { kind: 'signature', story: 'royale-bridge-planks', places: ['footbridge'] },
  'boiler-switches': { kind: 'signature', story: 'royale-boiler-switches', places: ['boiler-room'] },
  'headmaster-desk': { kind: 'signature', story: 'royale-headmaster-desk', places: ['headmasters-house'] },

  // pool: dealt to places each run
  search: { kind: 'pool', story: 'royale-search' },
  'beast-den': { kind: 'pool', story: 'royale-beast-den', places: ['greenhouse', 'boathouse', 'fencing-hall', 'refectory', 'boiler-room'] },

  // situations: a student is drawn into them when the player arrives
  snare: { kind: 'situation', story: 'royale-snare', bands: ['cold', 'neutral', 'warm', 'close'] },
  camp: { kind: 'situation', story: 'royale-camp', bands: ['neutral', 'warm', 'close'], places: ['chapel', 'refectory', 'old-dormitory', 'cloister', 'boathouse', 'greenhouse'] },
  looting: { kind: 'situation', story: 'royale-looting' },
  'lying-in-wait': { kind: 'situation', story: 'royale-lying-in-wait', enters: true, bands: ['hostile', 'cold', 'neutral'] },

  // payoffs: replace a situation once a thread is ready
  'steps-in': { kind: 'payoff', story: 'royale-steps-in', thread: 'owes-you' },
  waiting: { kind: 'payoff', story: 'royale-waiting', thread: 'grudge' },

  // someone walking in on the player after a beat, wherever they are
  arrival: { kind: 'arrival', story: 'royale-arrival', enters: true },

  // the last fight
  final: { kind: 'final', story: 'royale-final' },
};
