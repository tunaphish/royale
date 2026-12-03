import { describe, expect, it } from 'vitest';
import { GameState } from '../../../src/state/gameState';
import { newGameState } from '../../../src/data/new-game';
import { PLAYER_HEALTH } from '../../../src/data/battle';
import { timeOf } from '../../../src/model/calendar';
import { startRun } from '../../../src/model/royale/start';

const thursday = (week: number, seed = 5) => {
  const state = new GameState({ ...newGameState(), calendar: { ...newGameState().calendar, seed } });
  state.setTime(timeOf(week, 'thu', 'afternoon'));
  return state;
};

describe('startRun', () => {
  it("starts the week's run at full health with the game's gold", () => {
    const state = thursday(2);
    state.addGold(40);
    const run = startRun(state);
    expect(run.week).toBe(2);
    expect(run.tick).toBe(0);
    expect(run.you.hp).toBe(PLAYER_HEALTH);
    expect(run.goldStart).toBe(40);
  });

  it('gives the same week the same royale, and another week another', () => {
    expect(startRun(thursday(1))).toEqual(startRun(thursday(1)));
    expect(startRun(thursday(2)).map).not.toEqual(startRun(thursday(1)).map);
  });
});
