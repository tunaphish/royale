import { describe, expect, it } from 'vitest';
import { ROYALE } from '../../../src/data/royale';
import { narrate, nodeName } from '../../../src/model/royale/narrate';
import { newRun } from '../../../src/model/royale/run';
import { context } from './helpers';

const name = (student: string) => student.toUpperCase();

describe('narrate', () => {
  it('says what was found, and what fights and events did', () => {
    expect(narrate([{ kind: 'found', gold: 5, potion: true }], ROYALE, name)).toEqual(['You find 5g and a potion.']);
    expect(narrate([{ kind: 'beatStudent', student: 'rena', gold: 12, relic: 'iron-tooth' }], ROYALE, name))
      .toEqual(['RENA is out. You take 12g.', 'You take the Iron Tooth.']);
    expect(narrate([{ kind: 'event', hp: -10, gold: 15 }], ROYALE, name)).toEqual(['−10 HP. +15g.']);
  });
});

describe('nodeName', () => {
  it('hides what an unvisited node holds, but rest sites are landmarks', () => {
    const run = newRun(context(), { seed: 1, week: 1, playerHp: 100 });
    const unknown = Object.keys(run.map.nodes).find((id) => !run.known[id] && run.map.nodes[id].kind !== 'rest')!;
    const site = Object.keys(run.map.nodes).find((id) => run.map.nodes[id].kind === 'rest')!;
    expect(nodeName(run, unknown)).toBe('Unknown ground');
    expect(nodeName(run, site)).toMatch(/^Rest site/);
  });
});
