import { describe, expect, it } from 'vitest';
import { GameState } from '../../src/state/gameState';
import { newGameState } from '../../src/data/new-game';

const fresh = () => new GameState(newGameState());

describe('GameState', () => {
  it('never lets gold go negative', () => {
    const state = fresh();
    state.addGold(5);
    state.addGold(-8);
    expect(state.gold).toBe(0);
  });

  it('adds stat points, unset stats and flags reading as 0 and false', () => {
    const state = fresh();
    expect(state.stat('wit')).toBe(0);
    expect(state.flag('met_witch')).toBe(false);
    state.addStat('wit', 3);
    state.addStat('wit', 2);
    state.setFlag('met_witch', true);
    expect(state.stat('wit')).toBe(5);
    expect(state.flag('met_witch')).toBe(true);
  });

  it('saves as plain data', () => {
    const state = fresh();
    state.addGold(4);
    expect(state.toData()).toEqual({ gold: 4, stats: {}, flags: {}, week: null });
  });
});
