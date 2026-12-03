import type { GameStateData } from '../state/gameState';
import { HOME_LOCATION } from './school/locations';

/** Every student's ELO when they enroll. */
export const STARTING_ELO = 1000;

/** The state a brand new game starts with. */
export const newGameState = (): GameStateData => ({
  gold: 0,
  elo: STARTING_ELO,
  stats: {},
  flags: {},
  students: {},
  calendar: { time: 0, lostSlots: [], seed: newSeed(), place: HOME_LOCATION },
  stars: [],
  history: [],
  intel: [],
  inventory: {},
  royale: null,
});

/** A game's random seed, fixed for the whole game. */
export const newSeed = (): number => Math.floor(Math.random() * 0x7fffffff);
