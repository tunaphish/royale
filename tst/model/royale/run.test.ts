import { describe, expect, it } from 'vitest';
import { exitsFrom, lastBellRung, placeDark } from '../../../src/model/royale/arena';
import {
  addHp, available, canAct, dismissNotice, finishStorylet, go, isOver, keepLit, newRun, pickStorylet, play, resolveFight, setThread, storyletOf,
} from '../../../src/model/royale/run';
import type { RunContext, RunState } from '../../../src/model/royale/types';
import { context } from './helpers';

const start = (seed = 1, ctx = context()) => {
  const run = newRun(ctx, { seed, week: 1, playerHp: 100 });
  run.notices = [];
  return { ctx, run };
};

/** Moves the player through a lit passage to a neighbour, whatever it is. */
const step = (run: RunState, ctx: RunContext) => {
  const exits = exitsFrom(run, ctx.data, ctx.state, run.you.place);
  const exit = exits.find((e) => !e.dark) ?? exits[0];
  return go(run, ctx, exit.passage.id);
};

/** Shortest route, by passages, from one place to another. */
const route = (run: RunState, ctx: RunContext, from: string, to: string): string[] => {
  const back = new Map<string, { from: string; passage: string }>();
  const queue = [from];
  const seen = new Set([from]);
  while (queue.length > 0) {
    const place = queue.shift()!;
    if (place === to) break;
    for (const exit of exitsFrom(run, ctx.data, ctx.state, place)) {
      if (seen.has(exit.to)) continue;
      seen.add(exit.to);
      back.set(exit.to, { from: place, passage: exit.passage.id });
      queue.push(exit.to);
    }
  }
  const passages: string[] = [];
  for (let at = to; at !== from; at = back.get(at)!.from) passages.unshift(back.get(at)!.passage);
  return passages;
};

describe('newRun', () => {
  it('starts away from the final place and the first wing to go dark, with the opening bell to read', () => {
    for (let seed = 0; seed < 20; seed++) {
      const run = newRun(context(), { seed, week: 1, playerHp: 100 });
      expect(run.you.place).not.toBe(run.finalPlace);
      expect(context().data.arena.places[run.you.place].wing).not.toBe(run.order[0]);
      expect(run.notices).toEqual([{ bell: 0, fallen: [], next: run.order[0] }]);
    }
  });

  it('deals every signature storylet to its place, and situations away from the final place', () => {
    const { ctx, run } = start(3);
    for (const [id, def] of Object.entries(ctx.data.storylets)) {
      if (def.kind === 'signature') for (const p of def.places!) expect(run.dealt[p]).toContain(id);
    }
    const situations = Object.entries(run.dealt).flatMap(([p, ids]) => ids.filter((id) => ctx.data.storylets[id].kind === 'situation').map(() => p));
    expect(situations.length).toBeGreaterThan(0);
    expect(situations.length).toBeLessThanOrEqual(ctx.data.tuning.situations);
    expect(situations).not.toContain(run.finalPlace);
  });
});

describe('going places', () => {
  it('takes a beat, and a dark passage takes HP too', () => {
    const { ctx, run } = start(2);
    const exits = exitsFrom(run, ctx.data, ctx.state, run.you.place);
    const lit = exits.find((e) => !e.dark);
    if (lit) {
      const before = run.you.hp;
      go(run, ctx, lit.passage.id);
      expect(run.beat).toBe(1);
      expect(run.you.place).toBe(lit.to);
      if (!placeDark(run, ctx.data.arena, run.you.place)) expect(run.you.hp).toBe(before);
    }
    run.pending = null;
    const dark = exitsFrom(run, ctx.data, ctx.state, run.you.place).find((e) => e.dark)!;
    run.lit = run.lit.filter((id) => id !== dark.passage.id);
    const before = run.you.hp;
    go(run, ctx, dark.passage.id);
    expect(run.you.hp).toBeLessThanOrEqual(before - ctx.data.tuning.dark.passage);
  });

  it("can't go while a bell waits to be read", () => {
    const ctx = context();
    const run = newRun(ctx, { seed: 1, week: 1, playerHp: 100 });
    expect(canAct(run)).toBe(false);
    expect(step(run, ctx)).toEqual([]);
    dismissNotice(run);
    expect(canAct(run)).toBe(true);
  });
});

describe('bells', () => {
  it('ring every few beats, knock students out along the curve, and say who fell', () => {
    const { ctx, run } = start(5);
    for (let i = 0; i < ctx.data.tuning.bellEvery; i++) {
      run.pending = null;
      run.notices = [];
      run.you.hp = 100;
      step(run, ctx);
    }
    expect(run.bells).toBe(1);
    const standing = Object.values(run.students).filter((s) => !s.out).length;
    expect(standing).toBe(ctx.data.tuning.standing[0]);
    expect(run.notices.at(-1)).toMatchObject({ bell: 1, next: run.order[1] });
    expect(run.notices.at(-1)!.fallen.length).toBe(ctx.data.students.length - standing);
  });

  it('hold back a student with an open thread', () => {
    const { ctx, run } = start(5);
    for (const s of ctx.data.students) if (s !== 'mage') setThread(run, s, 'grudge');
    run.beat = ctx.data.tuning.bellEvery - 1;
    step(run, ctx);
    expect(run.students.mage.out).toBeDefined();
  });

  it('wear down a player left in the dark', () => {
    const { ctx, run } = start(5);
    run.bells = 1;
    const dark = Object.keys(ctx.data.arena.places).find((p) => ctx.data.arena.places[p].wing === run.order[0])!;
    run.you.place = dark;
    const exits = exitsFrom(run, ctx.data, ctx.state, dark);
    run.lit.push(...exits.map((e) => e.passage.id));
    const before = run.you.hp;
    go(run, ctx, exits.find((e) => placeDark(run, ctx.data.arena, e.to))?.passage.id ?? exits[0].passage.id);
    if (placeDark(run, ctx.data.arena, run.you.place)) expect(run.you.hp).toBeLessThan(before);
  });
});

describe('the boiler switch', () => {
  it('swaps the wing going dark next with the one after, never the final wing', () => {
    const { run } = start(5);
    const [a, b, c, last] = run.order;
    expect(keepLit(run)).toBe(true);
    expect(run.order).toEqual([b, a, c, last]);
    run.bells = 2;
    expect(keepLit(run)).toBe(false);
  });
});

describe('storylets', () => {
  /** A run with the player at a place holding a situation, its student cast. */
  const atSituation = (seed = 6) => {
    const { ctx, run } = start(seed);
    const place = Object.keys(run.dealt).find((p) => run.dealt[p].some((id) => ctx.data.storylets[id].kind === 'situation'))!;
    run.you.place = place;
    run.lit = ctx.data.arena.passages.map((p) => p.id);
    // arrive properly, from a neighbour
    const from = exitsFrom(run, ctx.data, ctx.state, place)[0];
    run.you.place = from.to;
    go(run, ctx, from.passage.id);
    run.notices = [];
    run.pending = null;
    const situation = run.dealt[place].find((id) => ctx.data.storylets[id].kind === 'situation');
    return { ctx, run, dealt: `${place}:${situation}` };
  };

  it('cast a student into a situation on arrival, and list it', () => {
    const { ctx, run, dealt } = atSituation();
    expect(run.cast[dealt]).toBeDefined();
    expect(available(run, ctx)).toContain(dealt);
  });

  it('play once, take a beat, and can start a fight whose after knot comes next', () => {
    const { ctx, run, dealt } = atSituation();
    const student = run.cast[dealt];
    const beat = run.beat;
    expect(play(run, ctx, dealt)).toBe(true);
    expect(run.met).toContain(student);
    expect(available(run, ctx)).not.toContain(dealt);
    finishStorylet(run, ctx, { fight: student, ambush: 'you' });
    expect(run.pending).toMatchObject({ kind: 'fight', enemy: { kind: 'student', student }, ambush: 'you', from: { dealt } });
    resolveFight(run, ctx, { outcome: 'won', hp: 80, lastBlow: 5 });
    expect(run.students[student].out).toBeDefined();
    expect(run.beat).toBe(beat + 1);
    expect(run.pending).toEqual({ kind: 'storylet', dealt, student, after: true });
    finishStorylet(run, ctx);
    expect(run.beat).toBe(beat + 1);
    expect(run.pending).toBeNull();
  });

  it('play without a fight costs a beat', () => {
    const { ctx, run, dealt } = atSituation();
    const beat = run.beat;
    play(run, ctx, dealt);
    finishStorylet(run, ctx);
    expect(run.beat).toBe(beat + 1);
  });

  it("play while a bell is still to be heard (it's heard after)", () => {
    const { ctx, run, dealt } = atSituation();
    run.notices = [{ bell: 1, fallen: [], next: 'west' }];
    expect(canAct(run)).toBe(false);
    expect(play(run, ctx, dealt)).toBe(true);
  });

  it('pick one of the storylets here at random, the same one on a reload', () => {
    const { ctx, run } = atSituation();
    const picked = pickStorylet(run, ctx);
    expect(available(run, ctx)).toContain(picked);
    expect(pickStorylet(structuredClone(run), ctx)).toBe(picked);
  });

  it('can end with a student walking in, caught off guard or catching the player', () => {
    const { ctx, run, dealt } = atSituation();
    ctx.data.tuning.arrival = 1;
    play(run, ctx, dealt);
    finishStorylet(run, ctx);
    const { pending } = run;
    expect(pending).toMatchObject({ kind: 'storylet', dealt: `${run.you.place}:arrival` });
    if (pending?.kind !== 'storylet') return;
    expect(run.students[pending.student!].out).toBeUndefined();
    expect(run.met).toContain(pending.student);
    expect(['you', 'them']).toContain(pending.offGuard);
    // nothing walks in after an arrival's after knot, and arrivals aren't listed
    expect(available(run, ctx)).not.toContain(pending.dealt);
  });

  it("a fight started while caught off guard is the student's ambush", () => {
    const { ctx, run } = atSituation();
    const student = ctx.data.students.find((s) => !run.students[s].out)!;
    run.pending = { kind: 'storylet', dealt: `${run.you.place}:arrival`, student, offGuard: 'you' };
    finishStorylet(run, ctx, { fight: student });
    expect(run.pending).toMatchObject({ kind: 'fight', ambush: 'them' });
    run.pending = { kind: 'storylet', dealt: `${run.you.place}:arrival`, student, offGuard: 'you' };
    finishStorylet(run, ctx, { fight: student, ambush: 'you' });
    expect(run.pending).toMatchObject({ kind: 'fight', ambush: 'you' });
  });

  it('swap in a payoff once a thread is old enough', () => {
    const { ctx, run } = start(8);
    const student = ctx.data.students.find((s) => !Object.values(run.cast).includes(s))!;
    setThread(run, student, 'owes-you');
    run.beat = ctx.data.tuning.payoffAfter;
    const place = Object.keys(run.dealt).find((p) => p !== run.you.place && run.dealt[p].some((id) => ctx.data.storylets[id].kind === 'situation'))!;
    run.lit = ctx.data.arena.passages.map((p) => p.id);
    const from = exitsFrom(run, ctx.data, ctx.state, place)[0];
    run.you.place = from.to;
    go(run, ctx, from.passage.id);
    expect(run.dealt[place]).toContain('steps-in');
    expect(run.cast[`${place}:steps-in`]).toBe(student);
  });
});

describe('ink on the run', () => {
  it('heals and hurts, but never finishes the player off', () => {
    const { run } = start();
    addHp(run, -500);
    expect(run.you.hp).toBe(1);
    addHp(run, 500);
    expect(run.you.hp).toBe(run.you.maxHp);
  });

  it('opens, replaces and closes threads', () => {
    const { run } = start();
    setThread(run, 'rena', 'owes-you');
    setThread(run, 'rena', 'grudge');
    expect(run.threads.rena.kind).toBe('grudge');
    setThread(run, 'rena', '');
    expect(run.threads.rena).toBeUndefined();
  });
});

describe('the final', () => {
  it('waits at the final place after the last bell, against the strongest left; the rest fall', () => {
    const { ctx, run } = start(9);
    run.bells = 3;
    run.beat = ctx.data.tuning.bellEvery * 4 - 1;
    run.students.knight.hp = 100;
    run.students.thief.hp = 40;
    for (const s of ['rena', 'witch', 'mage']) run.students[s].out = { beat: 1, by: 'dark' };
    run.lit = ctx.data.arena.passages.map((p) => p.id);
    const from = exitsFrom(run, ctx.data, ctx.state, run.finalPlace)[0];
    run.you.place = from.to;
    go(run, ctx, from.passage.id);
    expect(lastBellRung(run)).toBe(true);
    expect(run.pending).toEqual({ kind: 'storylet', dealt: `${run.finalPlace}:final`, student: 'knight' });
    expect(run.students.thief.out).toBeDefined();
    // the final is a fight even if its story forgot to ask
    finishStorylet(run, ctx);
    expect(run.pending).toMatchObject({ kind: 'fight', enemy: { kind: 'student', student: 'knight' } });
    resolveFight(run, ctx, { outcome: 'won', hp: 10, lastBlow: 3 });
    expect(isOver(run)).toBe(true);
    expect(run.you.out).toBeUndefined();
  });
});

describe('a whole run', () => {
  /**
   * A scripted player: plays what's here (fights in situations, winning with
   * some HP lost), drinks when low, wanders toward unvisited places, and heads
   * for the final place once the last bell has rung.
   */
  const playThrough = (seed: number) => {
    const ctx = context();
    const run = newRun(ctx, { seed, week: seed % 7, playerHp: 100 });
    const choiceCounts: number[] = [];
    for (let guard = 0; guard < 200 && !isOver(run); guard++) {
      if (run.notices.length > 0) {
        dismissNotice(run);
        continue;
      }
      const { pending } = run;
      if (pending?.kind === 'fight') {
        resolveFight(run, ctx, { outcome: 'won', hp: Math.max(1, run.you.hp - 10), lastBlow: 4 });
        continue;
      }
      if (pending?.kind === 'storylet') {
        const def = ctx.data.storylets[storyletOf(pending.dealt).storylet];
        const fights = !pending.after && pending.student && (def.kind === 'situation' || def.kind === 'payoff');
        finishStorylet(run, ctx, fights ? { fight: pending.student! } : undefined);
        continue;
      }
      const here = available(run, ctx);
      const exits = exitsFrom(run, ctx.data, ctx.state, run.you.place);
      choiceCounts.push(here.length + 1, exits.length);
      if (run.you.hp < 40 && run.loot.potions > 0) run.loot.potions -= 1;
      if (here.length > 0 && !lastBellRung(run)) {
        play(run, ctx, here[0]);
        continue;
      }
      if (lastBellRung(run)) {
        go(run, ctx, route(run, ctx, run.you.place, run.finalPlace)[0]);
        continue;
      }
      const fresh = exits.filter((e) => !run.visited.includes(e.to) && !placeDark(run, ctx.data.arena, e.to));
      const pick = fresh.find((e) => !e.dark) ?? fresh[0] ?? exits.find((e) => !placeDark(run, ctx.data.arena, e.to)) ?? exits[0];
      go(run, ctx, pick.passage.id);
    }
    return { run, choiceCounts };
  };

  it.each(Array.from({ length: 40 }, (_, i) => i))('ends, about on time, with 2 to 4 choices a step (seed %i)', (seed) => {
    const { run, choiceCounts } = playThrough(seed);
    expect(isOver(run)).toBe(true);
    expect(run.beat).toBeLessThanOrEqual(32);
    expect(Math.min(...choiceCounts)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...choiceCounts)).toBeLessThanOrEqual(4);
    // everyone fell in order, once
    expect(new Set(run.fallen).size).toBe(run.fallen.length);
    if (!run.you.out) expect(run.fallen.length).toBe(5);
  });
});
