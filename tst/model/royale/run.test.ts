import { describe, expect, it } from 'vitest';
import { TUNING } from '../../../src/data/royale/tuning';
import { distances, neighbours, stepToward } from '../../../src/model/royale/map';
import {
  act, canAct, canSee, chooseMeeting, choosePassing, dismissNotice, finishScene, isOver, newRun, resolveFight, studentsLeft, worldTick,
} from '../../../src/model/royale/run';
import { placements, resultOf } from '../../../src/model/royale/results';
import { safeNodes } from '../../../src/model/royale/zones';
import type { RunState } from '../../../src/model/royale/types';
import { context, keepStill } from './helpers';

const start = (seed = 3) => {
  const ctx = context();
  const run = newRun(ctx, { seed, week: 1, playerHp: 100 });
  return { ctx, run };
};

/** Moves every student to the node farthest from the player, for tests that want the map to themselves. */
const isolate = (run: RunState) => {
  const far = Object.entries(distances(run.map, [run.you.node])).sort((a, b) => b[1] - a[1])[0][0];
  for (const student of Object.values(run.students)) student.node = far;
};

describe('newRun', () => {
  it('spawns everyone apart, on quiet nodes', () => {
    const { run } = start();
    const nodes = [run.you.node, ...Object.values(run.students).map((s) => s.node)];
    expect(new Set(nodes).size).toBe(nodes.length);
    for (const node of nodes) expect(['empty', 'cache']).toContain(run.map.nodes[node].kind);
  });

  it('is the same for the same seed and week', () => {
    const a = start(9).run;
    const b = start(9).run;
    expect(a).toEqual(b);
  });

  it('reveals what the intel says', () => {
    const ctx = context();
    ctx.state.intel = ['match-rules', 'match-biome', 'deck:thief'];
    const run = newRun(ctx, { seed: 3, week: 1, playerHp: 100 });
    expect(run.finalKnown).toBe(true);
    expect(Object.keys(run.known).length).toBeGreaterThan(5);
    expect(canSee(run, 'thief')).toBe(true);
    expect(canSee(run, 'rena')).toBe(false);
  });
});

describe('actions', () => {
  it('moving costs a tick, carefully two', () => {
    const { ctx, run } = start();
    isolate(run);
    const to = neighbours(run.map, run.you.node)[0];
    act(run, ctx, { kind: 'move', to });
    expect(run.you.node).toBe(to);
    expect(run.tick).toBe(1);
    run.pending = null;
    act(run, ctx, { kind: 'move', to: neighbours(run.map, to)[0], careful: true });
    expect(run.tick).toBe(3);
  });

  it("can't move to a node that isn't linked", () => {
    const { ctx, run } = start();
    const far = Object.keys(run.map.nodes).find((id) => id !== run.you.node && !neighbours(run.map, run.you.node).includes(id))!;
    expect(canAct(run, ctx, { kind: 'move', to: far })).toBe(false);
    expect(act(run, ctx, { kind: 'move', to: far })).toEqual([]);
  });

  it('starts a fight on arriving at fauna', () => {
    const { ctx, run } = start();
    isolate(run);
    const to = neighbours(run.map, run.you.node)[0];
    run.map.nodes[to].kind = 'fauna';
    run.map.nodes[to].fauna = 'beast';
    act(run, ctx, { kind: 'move', to });
    expect(run.pending).toEqual({ kind: 'fight', enemy: { kind: 'fauna', fauna: 'beast' } });
  });

  it.each([false, true])('a hidden student ambushes a fast mover, but not a careful one (careful: %s)', (careful) => {
    const { ctx, run } = start();
    // the thief hides on the final rest site, safe and open, and stays there hidden
    const to = run.final;
    run.you.node = neighbours(run.map, to)[0];
    isolate(run);
    run.students.thief.node = to;
    run.students.thief.hidden = true;
    keepStill(ctx);
    ctx.data.tuning.sim.hide = 1;
    act(run, ctx, { kind: 'move', to, careful });
    expect(run.students.thief.node).toBe(to);
    if (careful) expect(run.pending).toMatchObject({ kind: 'meeting', student: 'thief' });
    else expect(run.pending).toEqual({ kind: 'fight', enemy: { kind: 'student', student: 'thief' }, ambush: 'them' });
  });

  it('investigating a cache finds gold, once', () => {
    const { ctx, run } = start();
    isolate(run);
    run.map.nodes[run.you.node].kind = 'cache';
    ctx.data.tuning.investigate.cacheOdds = 1;
    act(run, ctx, { kind: 'investigate' });
    expect(ctx.state.gold).toBeGreaterThan(0);
    expect(run.emptied[run.you.node]).toBe(true);
    expect(run.investigated[run.you.node]).toBe(1);
  });

  it('buys and drinks potions at a rest site', () => {
    const { ctx, run } = start();
    isolate(run);
    run.you.node = run.final;
    ctx.state.gold = 100;
    act(run, ctx, { kind: 'buy' });
    expect(run.loot.potions).toBe(1);
    expect(ctx.state.gold).toBe(100 - TUNING.potion.price);
    expect(canAct(run, ctx, { kind: 'potion' })).toBe(false); // full HP
    run.you.hp = 50;
    act(run, ctx, { kind: 'potion' });
    expect(run.you.hp).toBe(50 + TUNING.potion.heal);
    expect(run.tick).toBe(0);
  });

  it('takes zone damage outside the safe zone', () => {
    const { ctx, run } = start();
    isolate(run);
    const unsafe = Object.keys(run.map.nodes).find((id) => !safeNodes(run, TUNING).has(id))!;
    run.you.node = unsafe;
    const events = act(run, ctx, { kind: 'stay' });
    expect(events).toContainEqual({ kind: 'zoneDamage', hp: TUNING.zones.damage });
    expect(run.you.hp).toBe(100 - TUNING.zones.damage);
  });
});

describe('meeting students', () => {
  /** Meets the thief on the final rest site, where neither has a reason to move. */
  const meet = (disposition = 0) => {
    const { ctx, run } = start();
    run.you.node = run.final;
    isolate(run);
    keepStill(ctx);
    ctx.state.dispositions.thief = disposition;
    run.students.thief.node = run.you.node;
    act(run, ctx, { kind: 'stay' });
    if (run.pending?.kind !== 'meeting') throw new Error(`expected a meeting, got ${JSON.stringify(run.pending)}`);
    return { ctx, run, pending: run.pending };
  };

  it('always offers fight and leave, plus one or two drawn options', () => {
    const { pending } = meet();
    expect(pending.options[0]).toBe('fight');
    expect(pending.options.at(-1)).toBe('leave');
    expect(pending.options.length).toBeGreaterThanOrEqual(3);
    expect(pending.options.length).toBeLessThanOrEqual(4);
  });

  it('Hostile students only fight', () => {
    const { pending } = meet(-10);
    expect(pending.options).toEqual(['fight']);
  });

  it('leaving parts ways until one of you moves', () => {
    const { ctx, run } = meet();
    chooseMeeting(run, ctx, 'leave');
    expect(run.pending).toBeNull();
    expect(run.parted).toContain('thief');
  });

  it('a bet is recorded', () => {
    const { ctx, run, pending } = meet();
    pending.options = ['fight', 'bet', 'leave'];
    chooseMeeting(run, ctx, 'bet');
    expect(run.bets).toEqual(['thief']);
    expect(ctx.state.history).toContainEqual({ student: 'thief', event: 'bet' });
  });

  it('a talk with a scene waits for the scene, then records it', () => {
    const { ctx, run, pending } = meet();
    pending.options = ['fight', 'talk', 'leave'];
    chooseMeeting(run, ctx, 'talk');
    expect(run.pending).toMatchObject({ kind: 'scene', scene: 'talk', story: 'royale-talk-thief' });
    finishScene(run, ctx);
    expect(ctx.state.history).toContainEqual({ student: 'thief', event: 'talked' });
  });

  it('a hidden player can ambush a student who walks in', () => {
    const { ctx, run } = start();
    isolate(run);
    run.pending = { kind: 'passing', student: 'thief' };
    choosePassing(run, ctx, true);
    expect(run.pending).toEqual({ kind: 'fight', enemy: { kind: 'student', student: 'thief' }, ambush: 'you' });
  });
});

describe('fights', () => {
  const fighting = () => {
    const { ctx, run } = start();
    isolate(run);
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'thief' } };
    return { ctx, run };
  };

  it('beating a student knocks them out and loots them', () => {
    const { ctx, run } = fighting();
    resolveFight(run, ctx, { outcome: 'won', hp: 70, lastBlow: 5 });
    expect(run.students.thief.out?.by).toBe('you');
    expect(run.loot.relics).toHaveLength(1);
    expect(run.loot.rewards).toHaveLength(1);
    expect(ctx.state.gold).toBeGreaterThan(0);
    expect(ctx.state.history).toContainEqual({ student: 'thief', event: 'beaten' });
    expect(ctx.state.disposition('thief')).toBe(TUNING.beatDisposition);
  });

  it('fleeing costs gold and HP and lands on a linked node', () => {
    const { ctx, run } = fighting();
    ctx.state.gold = 100;
    const from = run.you.node;
    resolveFight(run, ctx, { outcome: 'fled', hp: 80, lastBlow: 5 });
    expect(ctx.state.gold).toBe(75);
    expect(run.you.hp).toBeLessThanOrEqual(80 - 10);
    expect(neighbours(run.map, from)).toContain(run.you.node);
    expect(run.fled).toBe(1);
  });

  it('losing ends the run, plays the rest out, and a big last blow injures', () => {
    const { ctx, run } = fighting();
    resolveFight(run, ctx, { outcome: 'lost', hp: 0, lastBlow: 30 });
    expect(isOver(run)).toBe(true);
    expect(run.injured).toBe(true);
    expect(studentsLeft(run)).toBe(1);
    expect(placements(run).you).toBe(6);
  });
});

/**
 * A whole run, played by a simple scripted player: heads for safety, looks
 * around, talks, wins fights while healthy. Checks the run ends, and how long it takes.
 */
const playThrough = (seed: number) => {
  const { ctx, run } = start(seed);
  let actions = 0;
  for (; actions < 500 && !isOver(run); actions++) {
    const { pending } = run;
    if (run.notices.length > 0) dismissNotice(run);
    else if (pending?.kind === 'fight') {
      const win = run.you.hp > 40;
      resolveFight(run, ctx, { outcome: win ? 'won' : 'lost', hp: win ? run.you.hp - 25 : 0, lastBlow: 10 });
    } else if (pending?.kind === 'meeting') chooseMeeting(run, ctx, pending.options.find((o) => o !== 'fight' && o !== 'leave') ?? 'fight');
    else if (pending?.kind === 'passing') choosePassing(run, ctx, false);
    else if (pending?.kind === 'scene') finishScene(run, ctx);
    else {
      const safe = safeNodes(run, TUNING);
      if (!safe.has(run.you.node)) act(run, ctx, { kind: 'move', to: stepToward(run.map, run.you.node, safe) });
      else if (run.you.hp < 60 && canAct(run, ctx, { kind: 'rest' })) act(run, ctx, { kind: 'rest' });
      else if ((run.investigated[run.you.node] ?? 0) < 1) act(run, ctx, { kind: 'investigate' });
      else act(run, ctx, { kind: 'move', to: stepToward(run.map, run.you.node, safe, 0.5) === run.you.node
        ? neighbours(run.map, run.you.node).find((n) => safe.has(n)) ?? run.you.node
        : stepToward(run.map, run.you.node, safe, 0.5) });
    }
  }
  return { run, ctx, actions };
};

describe('a whole run', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('seed %i ends with one winner and a placement for everyone', (seed) => {
    const { run, ctx, actions } = playThrough(seed);
    expect(isOver(run)).toBe(true);
    expect(actions).toBeLessThan(500);
    const places = placements(run);
    expect(Object.values(places).sort()).toEqual([1, 2, 3, 4, 5, 6]);
    const result = resultOf(run, TUNING, ctx.state.gold);
    expect(result.placement).toBe(places.you);
    expect(result.elo).toBe(result.eloParts.placement + result.eloParts.bets + result.eloParts.fled);
  });

  it('the world alone settles the match in a run-like number of ticks', () => {
    const { ctx, run } = start(4);
    // the world alone: the player already out
    run.you.out = { tick: 0, by: 'zone' };
    for (let i = 0; i < 200 && studentsLeft(run) > 1; i++) worldTick(run, ctx, []);
    expect(run.tick).toBeGreaterThan(20);
    expect(run.tick).toBeLessThan(80);
  });
});
