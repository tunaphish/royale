/** The Lance's set: Retort, Anchor, Stonework, Shield Bash and the Steady Arm stance. */
import { describe, expect, it, vi } from 'vitest';
import { ACTIONS, STANCES } from '../../../src/data/battle';
import { Duel, type PlayerTechnique } from '../../../src/model/battle/duel';
import type { PlacedAction } from '../../../src/model/battle/types';
import { BLOCK, duelWith, fill, kinds, RESTING, rules, run, TEST_PLAYER, type Fixture } from './duelFixtures';

vi.mock('../../../src/data/battle', async (original) => ({ ...(await original<typeof import('../../../src/data/battle')>()), ANNOUNCE_MS: 500 }));

const RETORT: PlacedAction = { ...ACTIONS.retort, stance: 0, slot: 0 };
const STONE: PlacedAction = { ...ACTIONS.stonework, stance: 0, slot: 1 };
const ANCHOR: PlacedAction = { ...ACTIONS.anchor, stance: 0, slot: 2 };
const FLICKER: PlacedAction = { ...ACTIONS.flicker, stance: 0, slot: 3 };
const BASH: PlayerTechnique = { name: 'Shield Bash', stance: 2, slot: 0, effect: { kind: 'bash', damage: 4 } };

/** Poke (10 damage, at 2.5s) about to land, with Anchor held at `at`. */
const anchored = (at = RESTING, fixture: Fixture = {}) => {
  const duel = duelWith({ actions: [RETORT, STONE, ANCHOR, FLICKER], ...fixture });
  run(duel, 2000);
  fill(duel);
  duel.pressSlot(ANCHOR.slot, at);
  return duel;
};

describe('Anchor', () => {
  it('stops the ring where it was pressed, and takes 10 off', () => {
    const duel = anchored();
    expect(duel.indicatorSpeed).toBe(0);
    const events = run(duel, 600);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ damage: 0, blocked: true });
    expect(duel.indicator).toBe(RESTING);
    duel.releaseSlot(ANCHOR.slot, RESTING);
    expect(duel.indicatorSpeed).toBe(TEST_PLAYER.indicatorSpeed);
  });

  it("doesn't keep Flicker's free taps coming", () => {
    const duel = anchored();
    duel.pressSlot(FLICKER.slot, RESTING);
    const { value } = duel.stances[0].atb;
    duel.pressSlot(FLICKER.slot, RESTING);
    expect(duel.stances[0].atb.value).toBe(value - 1);
  });
});

describe('Retort', () => {
  it('hits as hard as the last blow blocked, once', () => {
    const duel = anchored();
    expect(duel.pressSlot(RETORT.slot, RESTING)[0]).toMatchObject({ damage: 2 });
    run(duel, 600);
    duel.releaseSlot(ANCHOR.slot, RESTING);
    fill(duel);
    expect(duel.slotView(0, RETORT.slot).primed).toBe(true);
    expect(duel.pressSlot(RETORT.slot, RESTING)[0]).toMatchObject({ damage: 10 });
    expect(duel.slotView(0, RETORT.slot).primed).toBe(false);
    expect(duel.pressSlot(RETORT.slot, RESTING)[0]).toMatchObject({ damage: 2 });
  });

  it('is used up by a miss, and a blow that was not blocked gives none', () => {
    const missed = anchored();
    run(missed, 600);
    expect(kinds(missed.pressSlot(RETORT.slot, 90))).toEqual(['miss']);
    expect(missed.pressSlot(RETORT.slot, RESTING)[0]).toMatchObject({ damage: 2 });
    const hurt = duelWith({ actions: [RETORT] });
    run(hurt, 2600);
    expect(hurt.pressSlot(RETORT.slot, RESTING)[0]).toMatchObject({ damage: 2 });
  });
});

describe('Stonework', () => {
  it('each blow blocked brings it 4s closer', () => {
    const duel = duelWith({ actions: [STONE, ANCHOR] });
    duel.pressSlot(STONE.slot, 0);
    run(duel, 2000);
    fill(duel);
    duel.pressSlot(ANCHOR.slot, 0);
    expect(kinds(run(duel, 600))).toContain('quicken');
    // 14s, 2.6s gone and 4s off
    expect(duel.casts[0].readyAt - duel.clock).toBe(7400);
    const alone = duelWith({ actions: [STONE] });
    alone.pressSlot(STONE.slot, 0);
    expect(kinds(run(alone, 2600))).not.toContain('quicken');
  });
});

describe('Shield Bash', () => {
  const bashing = (at = RESTING) => anchored(at, { setup: { techniques: [BASH] } });

  it('strikes where a block that met a blow is let go', () => {
    const duel = bashing();
    run(duel, 600);
    expect(duel.releaseSlot(ANCHOR.slot, RESTING)).toMatchObject([{ kind: 'hold-end' }, { kind: 'strike', damage: 4 }]);
  });

  it('does nothing for a block that met nothing, or off every zone', () => {
    expect(kinds(bashing().releaseSlot(ANCHOR.slot, RESTING))).toEqual(['hold-end']);
    const off = bashing(90);
    run(off, 600);
    expect(kinds(off.releaseSlot(ANCHOR.slot, 90))).toEqual(['hold-end']);
  });
});

describe('Steady Arm', () => {
  it('halves what blocking drains, and nothing else', () => {
    const drained = (named: boolean, action: PlacedAction) => {
      const duel = new Duel({ ...rules({ actions: [action] }), stances: [named ? STANCES['steady-arm'] : null, null, null] }, {}, () => 0);
      fill(duel);
      duel.pressSlot(action.slot, 0);
      // no refill, to see the drain alone
      duel.stances[0].atb.refill = () => {};
      run(duel, 1000);
      return 3 - duel.stances[0].atb.value;
    };
    expect(drained(false, BLOCK)).toBeCloseTo(1);
    expect(drained(true, BLOCK)).toBeCloseTo(0.5);
    expect(drained(true, { ...ACTIONS.grit, stance: 0, slot: 2 })).toBeCloseTo(1);
  });
});
