import { describe, expect, it } from 'vitest';
import { TUNING } from '../../../src/data/royale/tuning';
import { GameState } from '../../../src/state/gameState';
import { newGameState } from '../../../src/data/new-game';
import { advance, SLOTS_PER_WEEK, timeOf } from '../../../src/model/calendar';
import { applyRoyaleResult, ordinal, placements, resultOf } from '../../../src/model/royale/results';
import { newRun } from '../../../src/model/royale/run';
import { context } from './helpers';

const finished = () => {
  const ctx = context();
  const run = newRun(ctx, { seed: 2, week: 1, playerHp: 100 });
  // rena, then the player, then witch, knight and mage fall; the thief wins
  run.fallen = ['rena', 'you', 'witch', 'knight', 'mage'];
  for (const id of ['rena', 'witch', 'knight', 'mage']) run.students[id].out = { beat: 1, by: 'dark' };
  run.you.out = { beat: 1, by: 'thief' };
  return { ctx, run };
};

describe('placements', () => {
  it('places the first to fall last and whoever is left first', () => {
    const { run } = finished();
    expect(placements(run)).toEqual({ rena: 6, you: 5, witch: 4, knight: 3, mage: 2, thief: 1 });
  });
});

describe('resultOf', () => {
  it('adds ELO for the place, bets won and lost, and fleeing', () => {
    const { run } = finished();
    run.bets = ['rena', 'thief'];
    run.fled = 2;
    const result = resultOf(run, TUNING, 40);
    expect(result.placement).toBe(5);
    expect(result.winner).toBe('thief');
    expect(result.eloParts).toEqual({ placement: TUNING.placementElo[4], bets: 0, fled: 2 * TUNING.flee.elo });
    expect(result.elo).toBe(TUNING.placementElo[4] + 2 * TUNING.flee.elo);
    expect(result.gold).toBe(40 - run.goldStart);
  });
});

describe('applyRoyaleResult', () => {
  it('adds ELO, forgets intel, and an injury loses the start of next week', () => {
    const state = new GameState(newGameState());
    state.setTime(timeOf(1, 'thu', 'day'));
    state.learnIntel('match-rules');
    const { run } = finished();
    run.injured = true;
    const result = resultOf(run, TUNING, 0);
    applyRoyaleResult(state, result, TUNING);
    expect(state.elo).toBe(1000 + result.elo);
    expect(state.intel).toEqual([]);
    expect(state.calendar.lostSlots).toEqual([6, 7]);
    // lost to the injury, so each plays the infirmary's story at school
    expect(state.calendar.lostWhy).toEqual({ 6: 'injury', 7: 'injury' });
    // the weekend is lost: the next playable day is Monday
    expect(advance(state.calendar.time, state.calendar.lostSlots).time).toBe(SLOTS_PER_WEEK + TUNING.injury.slots);
  });
});

describe('ordinal', () => {
  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 8, 11, 12, 13, 21].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '8th', '11th', '12th', '13th', '21st']);
  });
});
