import { describe, expect, it } from 'vitest';
import { ROYALE_TEXT as T } from '../../../src/data/royale/text';
import { exitsFrom, placeDark } from '../../../src/model/royale/arena';
import { available, newRun } from '../../../src/model/royale/run';
import { bagView, hereChoices, menuWhen, resultsView, royaleView, runTabView } from '../../../src/model/royale/view';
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

  it('shows the ways out by place, dark ones noted, and the places one passage away as pickable on the map', () => {
    const { ctx, run } = start();
    const travel = runTabView(run, ctx);
    const exits = exitsFrom(run, ctx.data, ctx.state, run.you.place);
    expect(travel.exits.map((e) => e.id)).toEqual(exits.map((e) => e.to));
    expect(travel.exits.map((e) => e.passage)).toEqual(exits.map((e) => e.passage.id));
    exits.forEach((exit, i) => expect(travel.exits[i].dark).toBe(exit.dark));
    exits.forEach((exit, i) => {
      if (exit.dark) expect(travel.exits[i].note).toContain(T.actions.dark);
    });
    const here = travel.map.places.find((p) => p.here)!;
    expect(here.id).toBe(run.you.place);
    for (const exit of exits) expect(travel.map.places.find((p) => p.id === exit.to)!.passage).toBe(exit.passage.id);
    expect(travel.inDark).toBe(placeDark(run, ctx.data.arena, run.you.place));
  });

  it('hides secret passages until known', () => {
    const { ctx, run } = start();
    const secrets = ctx.data.arena.passages.filter((p) => p.secret);
    const shown = (ids: string[]) => runTabView(run, ctx).map.passages.filter((p) => ids.includes(p.id)).length;
    const far = secrets.filter((p) => !p.between.includes(run.you.place)).map((p) => p.id);
    expect(shown(far)).toBe(0);
    ctx.state.knowledge.push(...secrets.map((p) => p.secret!));
    expect(shown(far)).toBe(far.length);
  });

  it('offers a potion only when it would heal', () => {
    const { ctx, run } = start();
    run.loot.potions = 1;
    expect(bagView(run, ctx).canDrink).toBe(false);
    run.you.hp -= 10;
    expect(bagView(run, ctx).canDrink).toBe(true);
  });

  it('shows on the menu button how soon the next bell rings', () => {
    const { ctx, run } = start();
    run.beat = 1;
    expect(menuWhen(run, ctx)).toBe(T.menu.when(ctx.data.tuning.bellEvery - 1));
  });

  it('has results only once the run is over', () => {
    const { ctx, run } = start();
    expect(royaleView(run, ctx, { name }).results).toBeNull();
    run.you.out = { beat: 2, by: 'thief' };
    run.fallen.push('you');
    expect(resultsView(run)).toEqual({ next: T.results.nextWeek(2) });
  });
});
