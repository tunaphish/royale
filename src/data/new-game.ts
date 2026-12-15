import type { GameStateData } from '../state/gameState';
import { ON_MAP } from '../model/school';

/** Every student's ELO when they enroll. */
export const STARTING_ELO = 1000;

/** The state a brand new game starts with. */
export const newGameState = (): GameStateData => ({
  gold: 0,
  elo: STARTING_ELO,
  stats: {},
  flags: {},
  students: {},
  calendar: { time: 0, lostSlots: [], lostWhy: {}, seed: newSeed(), place: ON_MAP },
  stars: [],
  history: [],
  intel: [],
  inventory: {},
  knowledge: [],
  royale: null,
  week: null,
});

/** A game's random seed, fixed for the whole game. */
export const newSeed = (): number => Math.floor(Math.random() * 0x7fffffff);
