import { describe, expect, it } from 'vitest';
import { ROYALE } from '../../../src/data/royale';
import { darkOrder, exitsFrom, litPassages, nextDark, passageDark, placeDark, reachable } from '../../../src/model/royale/arena';
import { newRun } from '../../../src/model/royale/run';
import { context } from './helpers';

const { arena } = ROYALE;

describe('the arena', () => {
  it('reaches every place without secret passages', () => {
    expect(reachable(arena, 'chapel').size).toBe(Object.keys(arena.places).length);
  });

  it('lights a different share of passages each week, never a secret one', () => {
    const week1 = litPassages(arena, 7, 1, 0.67);
    const week2 = litPassages(arena, 7, 2, 0.67);
    expect(week1).not.toEqual(week2);
    expect(week1.some((id) => arena.passages.find((p) => p.id === id)?.secret)).toBe(false);
    expect(litPassages(arena, 7, 1, 0.67)).toEqual(week1);
  });

  it('puts the final wing last', () => {
    expect(darkOrder('river', 3).at(-1)).toBe('river');
    expect(new Set(darkOrder('river', 3)).size).toBe(4);
  });
});

describe('the dark', () => {
  it('darkens a wing at each bell, and everything but the final place at the last', () => {
    const run = newRun(context(), { seed: 4, week: 1, playerHp: 100 });
    const first = run.order[0];
    const inFirst = Object.keys(arena.places).find((p) => arena.places[p].wing === first)!;
    expect(placeDark(run, arena, inFirst)).toBe(false);
    run.bells = 1;
    expect(placeDark(run, arena, inFirst)).toBe(true);
    expect(nextDark(run)).toBe(run.order[1]);
    run.bells = 3;
    expect(nextDark(run)).toBe('final');
    run.bells = 4;
    expect(nextDark(run)).toBe(null);
    expect(placeDark(run, arena, run.finalPlace)).toBe(false);
    const others = Object.keys(arena.places).filter((p) => p !== run.finalPlace);
    expect(others.every((p) => placeDark(run, arena, p))).toBe(true);
  });

  it('makes passages dark when unlit, secret, or into the dark', () => {
    const run = newRun(context(), { seed: 4, week: 1, playerHp: 100 });
    const unlit = arena.passages.find((p) => !p.secret && !run.lit.includes(p.id))!;
    expect(passageDark(run, arena, unlit)).toBe(true);
    expect(passageDark(run, arena, arena.passages.find((p) => p.id === 'drain')!)).toBe(true);
  });

  it('shows secret passages only once known', () => {
    const ctx = context();
    const run = newRun(ctx, { seed: 4, week: 1, playerHp: 100 });
    const ways = () => exitsFrom(run, ctx.data, ctx.state, 'boathouse').map((e) => e.to);
    expect(ways()).not.toContain('cloister');
    ctx.state.knowledge.push('drain');
    expect(ways()).toContain('cloister');
  });
});
