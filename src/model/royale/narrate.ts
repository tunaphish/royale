import { ROYALE_TEXT as T } from '../../data/royale/text';
import { siteStatus } from './zones';
import type { RoyaleData, RunEvent, RunState } from './types';

/** How the royale says things: node names, and what an action did. */

/** A node's name as the player knows it. */
export const nodeName = (run: RunState, id: string): string => {
  const node = run.map.nodes[id];
  if (!node) return T.node.unknown;
  // rest sites are landmarks: always known
  if (node.kind !== 'rest' && !run.known[id]) return T.node.unknown;
  let name: string = T.node.kinds[node.kind];
  if (run.emptied[id] && node.kind === 'fauna') name = T.node.emptyDen;
  if (run.emptied[id] && node.kind === 'cache') name = T.node.looted;
  if (node.kind === 'rest') {
    const status = siteStatus(run, id);
    if (status === 'marked') name += ` ${T.node.marked}`;
    else if (status === 'out') name += ` ${T.node.out}`;
    else if (id === run.final && run.finalKnown) name += ` ${T.node.final}`;
  }
  return name;
};

/** Which way a linked node lies: further along the map, back, or across. */
export const wayTo = (run: RunState, id: string): string => {
  const from = run.map.nodes[run.you.node].row;
  const to = run.map.nodes[id].row;
  return to > from ? T.node.ways.ahead : to < from ? T.node.ways.back : T.node.ways.across;
};

/** What happened, as lines for the box. `name` gives a student's name. */
export const narrate = (events: RunEvent[], data: RoyaleData, name: (student: string) => string): string[] =>
  events.flatMap((event): string[] => {
    const E = T.events;
    switch (event.kind) {
      case 'moved':
        return [event.careful ? E.movedCarefully : E.moved];
      case 'stayed':
        return [E.stayed];
      case 'hid':
        return [E.hid];
      case 'scouted':
        return [E.scouted(event.students.map(name))];
      case 'found': {
        const what = [
          event.gold ? E.gold(event.gold) : '',
          event.potion ? E.potion : '',
          event.reward ? `a ${data.rewards[event.reward]?.name ?? event.reward}` : '',
          event.relic ? `the ${data.relics[event.relic]?.name ?? event.relic}` : '',
        ].filter(Boolean);
        return [E.found(what.join(' and '))];
      }
      case 'nothing':
        return [E.nothing];
      case 'rested':
        return [E.rested(event.hp)];
      case 'potion':
        return [E.potionDrunk(event.hp)];
      case 'bought':
        return [E.bought];
      case 'zoneDamage':
        return [E.zoneDamage(event.hp)];
      case 'marked':
        return [E.marked];
      case 'siteOut':
        return [E.siteOut];
      case 'shrunk':
        return [E.shrunk];
      case 'beatFauna':
        return [E.beatFauna(event.gold), ...(event.reward ? [E.loot(data.rewards[event.reward]?.name ?? event.reward)] : [])];
      case 'beatStudent':
        return [
          E.beatStudent(name(event.student), event.gold),
          ...[event.relic && data.relics[event.relic]?.name, event.reward && data.rewards[event.reward]?.name]
            .filter((item): item is string => !!item)
            .map(E.loot),
        ];
      case 'fled':
        return [E.fled(event.gold, event.hp)];
      case 'bet':
        return [E.bet(name(event.student))];
      case 'passed':
        return [E.passed(name(event.student))];
      case 'left':
        return [E.left(name(event.student))];
      case 'talked':
        return [E.talked(name(event.student))];
      case 'event':
        return [E.event(event.hp, event.gold)];
      case 'out':
        return [E.out];
    }
  });
