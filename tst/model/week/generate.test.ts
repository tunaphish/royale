import { describe, expect, it } from 'vitest';
import { generateWeek } from '../../../src/model/week/generate';
import { WEEK_TUNING } from '../../../src/data/week/tuning';
import type { WeekMap } from '../../../src/model/week/types';

const cast = { instructors: ['a', 'b', 'c', 'd', 'e'], students: ['s1', 's2', 's3'], studentsPerCamp: 2 };
const tuning = WEEK_TUNING.generation;
const weeks: WeekMap[] = Array.from({ length: 200 }, (_, seed) => generateWeek(seed + 1, tuning, cast));

const parents = (map: WeekMap): Record<string, string[]> => {
  const out: Record<string, string[]> = {};
  for (const n of Object.values(map.nodes)) for (const next of n.next) (out[next] ??= []).push(n.id);
  return out;
};

describe('generateWeek', () => {
  it('makes the same week from the same seed', () => {
    expect(generateWeek(42, tuning, cast)).toEqual(generateWeek(42, tuning, cast));
  });

  it('runs every route from Monday morning to Friday evening, one slot at a time', () => {
    for (const map of weeks) {
      for (const n of Object.values(map.nodes)) {
        if (n.slot < tuning.floors - 1) expect(n.next.length).toBeGreaterThan(0);
        else expect(n.next).toEqual([]);
        for (const next of n.next) {
          expect(map.nodes[next].slot).toBe(n.slot + 1);
          expect(Math.abs(map.nodes[next].column - n.column)).toBeLessThanOrEqual(1);
        }
      }
      const into = parents(map);
      for (const n of Object.values(map.nodes)) if (n.slot > 0) expect(into[n.id]?.length).toBeGreaterThan(0);
    }
  });

  it('puts every node in exactly one camp, each a stretch with one way through', () => {
    for (const map of weeks) {
      const seen = map.camps.flatMap((c) => c.nodes);
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen.length).toBe(Object.keys(map.nodes).length);
      for (const camp of map.camps) {
        for (let i = 0; i < camp.nodes.length - 1; i++) expect(map.nodes[camp.nodes[i]].next).toEqual([camp.nodes[i + 1]]);
        expect(camp.instructor === null).toBe(camp.nodes.length === 1);
      }
    }
  });

  it('keeps the fixed slots and StS’s rules', () => {
    for (const map of weeks) {
      const into = parents(map);
      for (const n of Object.values(map.nodes)) {
        if (tuning.fixed[n.slot]) expect(n.activity).toBe(tuning.fixed[n.slot]);
        if (n.slot < tuning.safeSlots) expect(['elite', 'infirmary']).not.toContain(n.activity);
        if (tuning.noInfirmary.includes(n.slot)) expect(n.activity).not.toBe('infirmary');
        if (['elite', 'infirmary', 'shop'].includes(n.activity)) {
          for (const p of into[n.id] ?? []) expect(map.nodes[p].activity).not.toBe(n.activity);
        }
      }
    }
  });

  it('makes camps of a few slots on average', () => {
    const camps = weeks.flatMap((m) => m.camps).filter((c) => c.nodes.length > 1);
    const average = camps.reduce((sum, c) => sum + c.nodes.length, 0) / camps.length;
    expect(average).toBeGreaterThan(3);
  });
});
