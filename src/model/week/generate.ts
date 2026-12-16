import type { Activity, Camp, GenerationTuning, WeekMap, WeekNode } from './types';

/**
 * Generating the week ("Generating the week" in `docs/features/004-duel-week.md`), and
 * only here: everything else reads the finished `WeekMap`, so this can be
 * swapped out without touching the rest.
 *
 * Slay the Spire's map generation, with fewer paths and a pull toward going
 * straight, so the map has long stretches without forks: those are the camps.
 * 1. Draw paths from Monday morning to Friday evening, one slot per floor.
 * 2. A camp is a maximal stretch with only one way through.
 * 3. Roll each node's activity from weights, with StS's rules.
 */

/** A repeatable stream of rolls in [0, 1) from a seed (mulberry32). */
export const rolls = (seed: number): (() => number) => {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const nodeId = (slot: number, column: number): string => `${slot}:${column}`;

/** Activities that can't follow themselves along a path, or sit side by side at a fork. */
const SPECIAL: ReadonlySet<Activity> = new Set(['elite', 'infirmary', 'shop']);

/** Who runs camps and who signs up, drawn on as camps are found. */
export type Cast = { instructors: readonly string[]; students: readonly string[]; studentsPerCamp: number };

/** The week's map, from a seed: the same seed always makes the same week. */
export const generateWeek = (seed: number, tuning: GenerationTuning, cast: Cast): WeekMap => {
  const roll = rolls(seed);
  const nodes = drawPaths(tuning, roll);
  rollActivities(nodes, tuning, roll);
  return { nodes, camps: findCamps(nodes, cast, roll) };
};

/** Step 1: StS's paths. Each climbs one floor at a time, up-left, straight or up-right, never crossing an edge already drawn. */
const drawPaths = (tuning: GenerationTuning, roll: () => number): Record<string, WeekNode> => {
  const { floors, columns, paths, straight } = tuning;
  const nodes: Record<string, WeekNode> = {};
  const node = (slot: number, column: number): WeekNode => {
    const id = nodeId(slot, column);
    nodes[id] ??= { id, slot, column, activity: 'training', next: [] };
    return nodes[id];
  };
  const hasEdge = (from: [number, number], to: [number, number]) => nodes[nodeId(...from)]?.next.includes(nodeId(...to)) ?? false;
  let first = -1;
  for (let path = 0; path < paths; path++) {
    let column = Math.floor(roll() * columns);
    // the first two paths start apart, so the week opens on a choice
    if (path === 1) while (column === first && columns > 1) column = Math.floor(roll() * columns);
    if (path === 0) first = column;
    node(0, column);
    for (let slot = 0; slot < floors - 1; slot++) {
      const options: number[] = [];
      for (const dx of [-1, 0, 1]) {
        const to = column + dx;
        if (to < 0 || to >= columns) continue;
        // moving across would cross the edge between the two columns going the other way
        if (dx !== 0 && hasEdge([column + dx, slot], [column, slot + 1])) continue;
        options.push(to);
      }
      const to = options.includes(column) && roll() < straight ? column : options[Math.floor(roll() * options.length)];
      const from = node(slot, column);
      const target = node(slot + 1, to);
      if (!from.next.includes(target.id)) from.next.push(target.id);
      column = to;
    }
  }
  for (const n of Object.values(nodes)) n.next.sort();
  return nodes;
};

/** The nodes that lead into each node. */
const parentsOf = (nodes: Record<string, WeekNode>): Record<string, string[]> => {
  const parents: Record<string, string[]> = {};
  for (const n of Object.values(nodes)) for (const next of n.next) (parents[next] ??= []).push(n.id);
  return parents;
};

/** Nodes in a stable order: by slot, then column. */
const ordered = (nodes: Record<string, WeekNode>): WeekNode[] =>
  Object.values(nodes).sort((a, b) => a.slot - b.slot || a.column - b.column);

/** Step 3: fixed slots, then a weighted roll for the rest, rerolled while it breaks a rule. */
const rollActivities = (nodes: Record<string, WeekNode>, tuning: GenerationTuning, roll: () => number): void => {
  const parents = parentsOf(nodes);
  const weights = Object.entries(tuning.weights) as [Activity, number][];
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  const rolled = new Set<string>();
  for (const n of ordered(nodes)) {
    const fixed = tuning.fixed[n.slot];
    if (fixed) {
      n.activity = fixed;
      rolled.add(n.id);
      continue;
    }
    const before = parents[n.id] ?? [];
    const breaks = (activity: Activity): boolean => {
      if (n.slot < tuning.safeSlots && (activity === 'elite' || activity === 'infirmary')) return true;
      if (activity === 'infirmary' && tuning.noInfirmary.includes(n.slot)) return true;
      if (!SPECIAL.has(activity)) return false;
      // not right after the same, and not beside the same at a fork
      return before.some((p) => nodes[p].activity === activity
        || nodes[p].next.some((sibling) => sibling !== n.id && rolled.has(sibling) && nodes[sibling].activity === activity));
    };
    let activity: Activity = 'training';
    for (let tries = 0; tries < 30; tries++) {
      let left = roll() * total;
      const pick = weights.find(([, w]) => (left -= w) < 0)?.[0] ?? 'training';
      if (!breaks(pick)) {
        activity = pick;
        break;
      }
    }
    n.activity = activity;
    rolled.add(n.id);
  }
};

/** Step 2: camps are the maximal stretches with one way through; each gets an instructor and students (drop-ins get none). */
const findCamps = (nodes: Record<string, WeekNode>, cast: Cast, roll: () => number): Camp[] => {
  const parents = parentsOf(nodes);
  // it continues the stretch it comes from: its one parent has it as its one way on
  const continues = (n: WeekNode): boolean => {
    const before = parents[n.id] ?? [];
    return before.length === 1 && nodes[before[0]].next.length === 1;
  };
  const instructors = shuffled(cast.instructors, roll);
  const camps: Camp[] = [];
  for (const start of ordered(nodes)) {
    if (continues(start)) continue;
    const chain = [start.id];
    let at = start;
    while (at.next.length === 1 && continues(nodes[at.next[0]])) {
      at = nodes[at.next[0]];
      chain.push(at.id);
    }
    const isCamp = chain.length > 1;
    camps.push({
      id: `camp-${start.id}`,
      nodes: chain,
      instructor: isCamp ? instructors[camps.filter((c) => c.instructor).length % instructors.length] ?? null : null,
      students: shuffled(cast.students, roll).slice(0, isCamp ? cast.studentsPerCamp : 1),
    });
  }
  return camps;
};

const shuffled = <T>(items: readonly T[], roll: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
