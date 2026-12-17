import type { GameStateData } from '../state/gameState';

/** The state a brand new game starts with. */
export const newGameState = (): GameStateData => ({
  gold: 0,
  stats: {},
  flags: {},
  week: null,
});

/** A random seed, e.g. for a duel week's map. */
export const newSeed = (): number => Math.floor(Math.random() * 0x7fffffff);
