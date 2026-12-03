import { ROYALE } from '../../data/royale';
import { PLAYER_HEALTH } from '../../data/battle';
import { weekOf } from '../calendar';
import { newRun } from './run';
import type { RoyaleData, RunGameState, RunState } from './types';

/** What starting a run reads: the game's seed and the week, besides what a run reads as it goes. */
export interface StartRunState extends RunGameState {
  readonly calendar: { readonly seed: number; readonly time: number };
}

/**
 * A new run for the game's current week: seeded by the game's seed and the
 * week (so the same week always gets the same royale), with what the week's
 * intel reveals. School starts one on Friday; Royale starts one if it's
 * opened without (dev).
 */
export const startRun = (state: StartRunState, data: RoyaleData = ROYALE, playerHp = PLAYER_HEALTH): RunState =>
  newRun({ data, state }, { seed: state.calendar.seed, week: weekOf(state.calendar.time), playerHp });
