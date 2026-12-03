import { pickWeighted, seededRoll } from '../random';
import type { MapNode, NodeKind, RoyaleMap, Tuning } from './types';

/**
 * The royale's map: a graph of nodes in rows, like a Slay the Spire act, but
 * moves go both ways along links. Generated from a seed, so the same run
 * always gets the same map.
 */

type Roll = (...keys: (string | number)[]) => number;

const between = (roll: number, [min, max]: [number, number]): number => min + Math.floor(roll * (max - min + 1));

const closest = (nodes: MapNode[], x: number, skip?: MapNode): MapNode =>
  nodes.filter((node) => node !== skip).reduce((best, node) => (Math.abs(node.x - x) < Math.abs(best.x - x) ? node : best));

/**
 * A new map: `rows` rows of 2–3 nodes, each linked to the closest node in the
 * next row (and sometimes a second), every node reached from the row above,
 * some neighbours in a row linked, and the whole graph connected. Rest sites
 * are spread down the map; the other nodes are shared out by `nodeShares`.
 */
export const generateMap = (seed: number, tuning: Tuning, fauna: string[], events: string[]): RoyaleMap => {
  const roll: Roll = (...keys) => seededRoll(seed, 'map', ...keys);
  const rows: MapNode[][] = [];
  for (let row = 0; row < tuning.rows; row++) {
    const count = between(roll('count', row), tuning.perRow);
    rows.push(Array.from({ length: count }, (_, col) => ({
      id: `n${row}-${col}`,
      row,
      col,
      // a little jitter so rows don't look ruled
      x: (col + 1) / (count + 1) + (roll('x', row, col) - 0.5) * 0.08,
      y: tuning.rows === 1 ? 0.5 : row / (tuning.rows - 1),
      kind: 'empty' as NodeKind,
    })));
  }

  const links = new Set<string>();
  const link = (a: MapNode, b: MapNode) => {
    if (a.id !== b.id) links.add(a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);
  };
  for (let row = 0; row + 1 < rows.length; row++) {
    const here = rows[row];
    const next = rows[row + 1];
    for (const node of here) {
      const first = closest(next, node.x);
      link(node, first);
      if (next.length > 1 && roll('extra', node.id) < tuning.extraLinkChance) link(node, closest(next, node.x, first));
    }
    // nothing below is cut off from above
    for (const node of next) link(node, closest(here, node.x));
  }
  for (const row of rows) {
    for (let col = 0; col + 1 < row.length; col++) {
      if (roll('side', row[col].id) < tuning.rowLinkChance) link(row[col], row[col + 1]);
    }
  }

  const nodes = Object.fromEntries(rows.flat().map((node) => [node.id, node]));
  const map: RoyaleMap = { nodes, links: [...links].map((key) => key.split('|') as [string, string]) };
  connect(map);
  assignKinds(map, rows, tuning, roll, fauna, events);
  return map;
};

/** Links the graph's parts until it's in one piece, closest nodes first. */
const connect = (map: RoyaleMap): void => {
  for (;;) {
    const reached = new Set(Object.keys(distances(map, [Object.keys(map.nodes)[0]])));
    const outside = Object.values(map.nodes).filter((node) => !reached.has(node.id));
    if (outside.length === 0) return;
    let best: [MapNode, MapNode] | null = null;
    let bestDistance = Infinity;
    for (const a of outside) {
      for (const id of reached) {
        const b = map.nodes[id];
        const d = Math.hypot(a.x - b.x, (a.y - b.y) * 2);
        if (d < bestDistance) {
          bestDistance = d;
          best = [a, b];
        }
      }
    }
    map.links.push([best![0].id, best![1].id]);
    ADJACENCY.delete(map);
  }
};

const assignKinds = (map: RoyaleMap, rows: MapNode[][], tuning: Tuning, roll: Roll, fauna: string[], events: string[]): void => {
  // rest sites spread evenly down the map, never on the first or last row
  const sites = Math.min(tuning.restSites, Math.max(0, rows.length - 2));
  for (let i = 0; i < sites; i++) {
    const row = rows[1 + Math.floor(((i + 0.5) * (rows.length - 2)) / sites)];
    row[Math.floor(roll('rest', i) * row.length)].kind = 'rest';
  }
  const shares = Object.entries(tuning.nodeShares) as [Exclude<NodeKind, 'rest'>, number][];
  for (const node of Object.values(map.nodes)) {
    if (node.kind === 'rest') continue;
    node.kind = pickWeighted(shares, ([, share]) => share, roll('kind', node.id))![0];
    if (node.kind === 'fauna') {
      if (fauna.length === 0) node.kind = 'empty';
      else node.fauna = fauna[Math.floor(roll('fauna', node.id) * fauna.length)];
    }
    if (node.kind === 'event') {
      if (events.length === 0) node.kind = 'empty';
      else node.event = events[Math.floor(roll('event', node.id) * events.length)];
    }
  }
};

/** Each map's neighbours by node, worked out once. */
const ADJACENCY = new WeakMap<RoyaleMap, Record<string, string[]>>();

/** The nodes linked to `node`, in a fixed order. */
export const neighbours = (map: RoyaleMap, node: string): string[] => {
  let adjacency = ADJACENCY.get(map);
  if (!adjacency) {
    adjacency = Object.fromEntries(Object.keys(map.nodes).map((id) => [id, [] as string[]]));
    for (const [a, b] of map.links) {
      adjacency[a].push(b);
      adjacency[b].push(a);
    }
    for (const list of Object.values(adjacency)) list.sort();
    ADJACENCY.set(map, adjacency);
  }
  return adjacency[node] ?? [];
};

/** Steps from the nearest of `from` to every node it reaches. */
export const distances = (map: RoyaleMap, from: Iterable<string>): Record<string, number> => {
  const result: Record<string, number> = {};
  const queue: string[] = [];
  for (const id of from) {
    if (result[id] !== undefined) continue;
    result[id] = 0;
    queue.push(id);
  }
  for (let i = 0; i < queue.length; i++) {
    for (const next of neighbours(map, queue[i])) {
      if (result[next] !== undefined) continue;
      result[next] = result[queue[i]] + 1;
      queue.push(next);
    }
  }
  return result;
};

/** The linked node one step closer to the nearest of `targets` (`from` itself if it's one, or none is reachable). */
export const stepToward = (map: RoyaleMap, from: string, targets: Iterable<string>, roll = 0): string => {
  const distance = distances(map, targets);
  if (distance[from] === undefined || distance[from] === 0) return from;
  const closer = neighbours(map, from).filter((next) => distance[next] === distance[from] - 1);
  return closer[Math.floor(roll * closer.length)] ?? from;
};

export const restSites = (map: RoyaleMap): string[] =>
  Object.values(map.nodes).filter((node) => node.kind === 'rest').map((node) => node.id).sort();
