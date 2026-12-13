import { describe, expect, it } from 'vitest';
import { ROYALE_TEXT as T } from '../../../src/data/royale/text';
import { exitsFrom, placeDark } from '../../../src/model/royale/arena';
import { available, newRun } from '../../../src/model/royale/run';
import { fightLine, hereChoices, resultsView, royaleView, travelView } from '../../../src/model/royale/view';
import { context } from './helpers';

const name = (student: string) => student.toUpperCase();

const start = () => {
  const ctx = context();
  const run = newRun(ctx, { seed: 1, week: 1, playerHp: 100 });
  run.notices = [];
  return { ctx, run };
};

describe('royaleView', () => {
  it('lists the storylets left here by name, with their student', () => {
    const { ctx, run } = start();
    const choices = hereChoices(run, ctx, { name });
    expect(choices.map((c) => c.id)).toEqual(available(run, ctx));
    for (const choice of choices) expect(choice.label).not.toBe('');
  });

  it('shows the ways out, dark ones noted, and the places one passage away as tappable on the map', () => {
    const { ctx, run } = start();
    const travel = travelView(run, ctx, { gold: 12 });
    const exits = exitsFrom(run, ctx.data, ctx.state, run.you.place);
    expect(travel.exits.map((e) => e.id)).toEqual(exits.map((e) => e.passage.id));
    exits.forEach((exit, i) => {
      if (exit.dark) expect(travel.exits[i].note).toContain(T.actions.dark);
    });
    const here = travel.map.places.find((p) => p.here)!;
    expect(here.id).toBe(run.you.place);
    for (const exit of exits) expect(travel.map.places.find((p) => p.id === exit.to)!.passage).toBe(exit.passage.id);
    expect(travel.status).toContain('12g');
    expect(travel.inDark).toBe(placeDark(run, ctx.data.arena, run.you.place));
  });

  it('hides secret passages until known', () => {
    const { ctx, run } = start();
    const secrets = ctx.data.arena.passages.filter((p) => p.secret);
    const shown = (ids: string[]) => travelView(run, ctx, { gold: 0 }).map.passages.filter((p) => ids.includes(p.id)).length;
    const far = secrets.filter((p) => !p.between.includes(run.you.place)).map((p) => p.id);
    expect(shown(far)).toBe(0);
    ctx.state.knowledge.push(...secrets.map((p) => p.secret!));
    expect(shown(far)).toBe(far.length);
  });

  it('offers a potion only when it would heal', () => {
    const { ctx, run } = start();
    run.loot.potions = 1;
    expect(travelView(run, ctx, { gold: 0 }).canDrink).toBe(false);
    run.you.hp -= 10;
    expect(travelView(run, ctx, { gold: 0 }).canDrink).toBe(true);
  });

  it('says who a fight is with, and who struck first', () => {
    const { ctx, run } = start();
    expect(fightLine(run, ctx, { name })).toBeNull();
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'thief' }, ambush: 'them' };
    expect(fightLine(run, ctx, { name })).toBe(T.fight.ambushedBy('THIEF'));
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'thief' } };
    expect(fightLine(run, ctx, { name })).toBe(T.fight.student('THIEF'));
  });

  it('has results only once the run is over', () => {
    const { ctx, run } = start();
    expect(royaleView(run, ctx, { name, gold: 0, elo: 1000 }).results).toBeNull();
    run.you.out = { beat: 2, by: 'thief' };
    run.fallen.push('you');
    expect(resultsView(run)).toEqual({ next: T.results.nextWeek(2) });
  });
});
