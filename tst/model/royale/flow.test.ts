import { describe, expect, it } from 'vitest';
import { fightSetup, nextStep, startProgress, type Progress } from '../../../src/model/royale/flow';
import { newRun } from '../../../src/model/royale/run';
import { context } from './helpers';

const start = () => {
  const ctx = context();
  const run = newRun(ctx, { seed: 1, week: 1, playerHp: 100 });
  run.notices = [];
  run.introduced = true;
  return { ctx, run };
};

/** Arrived at the player's place, its storylet already picked. */
const settled = (place: string): Progress => ({ arrivedAt: place, pickedAt: place, resultsTold: false });

describe('nextStep', () => {
  it('arrives first, then picks a storylet, then waits for the player', () => {
    const { run } = start();
    const here = run.you.place;
    expect(nextStep(run, { arrivedAt: null, pickedAt: null, resultsTold: false })).toBe('arrive');
    expect(nextStep(run, { arrivedAt: here, pickedAt: null, resultsTold: false })).toBe('pick');
    expect(nextStep(run, settled(here))).toBe('wait');
  });

  it('starts over somewhere new: arriving and picking again', () => {
    const { run } = start();
    const progress = settled(run.you.place);
    run.you.place = 'chapel';
    expect(nextStep(run, progress)).toBe('arrive');
    expect(nextStep(run, { ...progress, arrivedAt: 'chapel' })).toBe('pick');
  });

  it("plays a storylet's after knot before the beat's bell, and the bell before whoever walks in", () => {
    const { run } = start();
    const here = run.you.place;
    const progress = settled(here);
    run.notices = [{ bell: 1, fallen: [], next: 'west' }];
    run.pending = { kind: 'storylet', dealt: `${here}:x`, after: true };
    expect(nextStep(run, progress)).toBe('after');
    run.pending = { kind: 'storylet', dealt: `${here}:arrival`, student: 'thief', offGuard: 'you' };
    expect(nextStep(run, progress)).toBe('bell');
    run.notices = [];
    expect(nextStep(run, progress)).toBe('storylet');
  });

  it('stops at a fight waiting, after its bells', () => {
    const { run } = start();
    const progress = settled(run.you.place);
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'thief' } };
    run.notices = [{ bell: 1, fallen: [], next: 'west' }];
    expect(nextStep(run, progress)).toBe('bell');
    run.notices = [];
    expect(nextStep(run, progress)).toBe('fight');
  });

  it('brings the player in first, once', () => {
    const { run } = start();
    run.introduced = false;
    expect(nextStep(run, { arrivedAt: null, pickedAt: null, resultsTold: false })).toBe('intro');
    run.introduced = true;
    expect(nextStep(run, { arrivedAt: null, pickedAt: null, resultsTold: false })).toBe('arrive');
  });

  it("tells the results once the player's out, whatever else waits, then is over", () => {
    const { run } = start();
    run.you.out = { beat: 3, by: 'thief' };
    run.notices = [{ bell: 1, fallen: [], next: 'west' }];
    expect(nextStep(run, { arrivedAt: null, pickedAt: null, resultsTold: false })).toBe('results');
    expect(nextStep(run, { arrivedAt: null, pickedAt: null, resultsTold: true })).toBe('over');
  });
});

describe('startProgress', () => {
  it('arrives again on a fresh start', () => {
    const { run } = start();
    expect(startProgress(run)).toEqual({ arrivedAt: null, pickedAt: null, resultsTold: false });
  });

  it("doesn't pick again where a storylet was played (a reload while choosing)", () => {
    const { run } = start();
    run.played.push(`${run.you.place}:x`);
    expect(startProgress(run)).toEqual({ arrivedAt: null, pickedAt: run.you.place, resultsTold: false });
  });

  it('is already there with a fight waiting, and has picked when back from one', () => {
    const { run } = start();
    const here = run.you.place;
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'thief' } };
    expect(startProgress(run)).toEqual({ arrivedAt: here, pickedAt: null, resultsTold: false });
    expect(startProgress(run, { fromFight: true })).toEqual({ arrivedAt: here, pickedAt: here, resultsTold: false });
  });
});

describe('fightSetup', () => {
  const hasFight = (student: string) => student === 'knight';

  it("fights a student as their own fight, or as the thief dressed as them, where the player is", () => {
    const { ctx, run } = start();
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'knight' }, ambush: 'them' };
    expect(fightSetup(run, ctx.data, { dark: true, hasFight })).toEqual({
      enemy: 'knight', fleeable: true, place: run.you.place, dark: true, hp: run.you.hp, ambush: 'them',
    });
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'rena' } };
    expect(fightSetup(run, ctx.data, { dark: false, hasFight })).toMatchObject({ enemy: 'thief', dressAs: 'rena', fleeable: true });
  });

  it("won't let the final be fled, and creatures fight as themselves", () => {
    const { ctx, run } = start();
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'mage' }, from: { dealt: `${run.finalPlace}:final` } };
    expect(fightSetup(run, ctx.data, { dark: false, hasFight })).toMatchObject({ fleeable: false });
    run.pending = { kind: 'fight', enemy: { kind: 'fauna', fauna: 'beast' } };
    expect(fightSetup(run, ctx.data, { dark: false, hasFight })).toMatchObject({ enemy: 'beast' });
  });

  it('is nothing without a fight waiting', () => {
    const { ctx, run } = start();
    expect(fightSetup(run, ctx.data, { dark: false, hasFight })).toBeNull();
  });
});
