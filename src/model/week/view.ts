import { WEEK_TEXT as T } from '../../data/week/text';
import { campOf, canBuy, canClaim, choices, here, isOver } from './run';
import type { Activity, Camp, WeekData, WeekEvent, WeekNode, WeekRun } from './types';

/**
 * How the duel week looks, worked out from the run with every word filled
 * in: the scene copies it to the store, and the views read only it. Pure.
 */

export type MapNodeView = {
  id: string;
  /** Stage fractions. */
  at: [number, number];
  activity: Activity;
  mark: string;
  done: boolean;
  here: boolean;
  /** The camp (or drop-in) it's in. */
  camp: string;
};

/** A camp's line through its nodes on the map, and how it stands. */
export type BandView = {
  id: string;
  points: [number, number][];
  state: 'joined' | 'picked' | 'choice' | 'done' | 'other';
};

export type EdgeView = { from: [number, number]; to: [number, number]; between: boolean };

export type WeekViewModel = {
  /** The menu button's glance: the day and slot. */
  when: string;
  hp: number;
  maxHp: number;
  gold: string;
  opponent: string;
  map: {
    nodes: MapNodeView[];
    bands: BandView[];
    edges: EdgeView[];
    /** Day names down the side, at their middle slot. */
    days: { label: string; y: number }[];
  };
  /** Camps to join from here. */
  choices: { id: string; label: string; note: string }[];
  /** The picked camp, before joining. */
  preview: { title: string; lines: string[] } | null;
  boons: { id: string; label: string }[];
  /** A won fight's spoils, one tap each. */
  rewards: { index: number; label: string; note?: string; disabled: boolean; technique: boolean }[];
  /** The technique offer open from the spoils (`cards`), as cards to pick one from. */
  cards: { id: string; name: string; description: string; kind: string }[];
  shop: { title: string; items: { index: number; label: string; note: string; disabled: boolean }[] } | null;
  build: {
    techniques: { name: string; description: string; kind: string }[];
    relics: { name: string; description: string }[];
    potionsTitle: string;
    potions: { index: number; label: string; description: string }[];
  };
};

const at = (data: WeekData, node: WeekNode): [number, number] => {
  const { floors, columns } = data.tuning.generation;
  // days a little apart, so the calendar reads down the side
  const day = Math.floor(node.slot / 3);
  const y = 0.06 + (node.slot / (floors - 1)) * 0.82 + day * 0.02;
  const x = 0.2 + (node.column / Math.max(1, columns - 1)) * 0.72;
  return [x, y];
};

/** "Mon morning" for a slot. */
export const slotName = (slot: number): string => `${T.days[Math.floor(slot / 3)] ?? T.saturday} ${T.slots[slot % 3]}`;

const campTitle = (camp: Camp, run: WeekRun, data: WeekData): string =>
  camp.instructor ? data.instructors[camp.instructor]?.name ?? camp.instructor : T.camp.dropIn(T.activities[run.map.nodes[camp.nodes[0]].activity]);

const campSpan = (camp: Camp, run: WeekRun): string => {
  const first = run.map.nodes[camp.nodes[0]];
  const last = run.map.nodes[camp.nodes[camp.nodes.length - 1]];
  return T.camp.span(slotName(first.slot), slotName(last.slot), camp.nodes.length);
};

/** Options the view model needs from the screen: the camp picked on the map, the spoils' technique offer open, and names. */
export type ViewOptions = { picked: string | null; cards?: number | null; name: (character: string) => string };

export const weekView = (run: WeekRun, data: WeekData, { picked, cards = null, name }: ViewOptions): WeekViewModel => {
  const options = choices(run);
  const current = here(run);
  const nodes = run.map.nodes;
  const campOfNode: Record<string, string> = {};
  for (const camp of run.map.camps) for (const n of camp.nodes) campOfNode[n] = camp.id;

  const bandState = (camp: Camp): BandView['state'] => {
    if (camp.id === run.camp) return 'joined';
    if (camp.id === picked) return 'picked';
    if (options.some((o) => o.id === camp.id)) return 'choice';
    if (camp.nodes.every((n) => run.done.includes(n))) return 'done';
    return 'other';
  };

  const pickedCamp = picked ? campOf(run, picked) : undefined;
  const pending = run.pending;
  const shopping = pending?.kind === 'shop' ? pending : null;

  return {
    when: isOver(run) ? T.saturday : run.phase === 'sunday' ? T.sunday : run.phase === 'saturday' ? T.saturday : current ? slotName(current.slot) : slotName(0),
    hp: run.hp,
    maxHp: run.maxHp,
    gold: T.hud.gold(run.gold),
    opponent: T.hud.opponent(name(run.opponent)),
    map: {
      nodes: Object.values(nodes).map((n) => ({
        id: n.id,
        at: at(data, n),
        activity: n.activity,
        mark: T.marks[n.activity],
        done: run.done.includes(n.id),
        here: current?.id === n.id,
        camp: campOfNode[n.id],
      })),
      bands: run.map.camps.filter((c) => c.nodes.length > 1).map((c) => ({ id: c.id, points: c.nodes.map((n) => at(data, nodes[n])), state: bandState(c) })),
      edges: Object.values(nodes).flatMap((n) => n.next.map((next) => ({ from: at(data, n), to: at(data, nodes[next]), between: campOfNode[n.id] !== campOfNode[next] }))),
      days: T.days.map((label, day) => ({ label, y: at(data, { id: '', slot: day * 3 + 1, column: 0, activity: 'training', next: [] })[1] })),
    },
    choices: options.map((camp) => ({ id: camp.id, label: campTitle(camp, run, data), note: campSpan(camp, run) })),
    preview: pickedCamp
      ? {
        title: `${campTitle(pickedCamp, run, data)} (${campSpan(pickedCamp, run)})`,
        lines: [
          pickedCamp.nodes.map((n) => T.activities[nodes[n].activity]).join(', '),
          ...(pickedCamp.instructor ? [T.camp.students(pickedCamp.students.map(name).join(', '))] : []),
        ],
      }
      : null,
    boons: pending?.kind === 'boon' ? pending.offer.map((id) => ({ id, label: data.boons[id]?.name ?? id })) : [],
    rewards: pending?.kind === 'reward'
      ? pending.items.map((item, index) => {
        const full = !canClaim(run, data, item);
        switch (item.kind) {
          case 'gold':
            return { index, label: T.reward.gold(item.amount), disabled: false, technique: false };
          case 'potion':
            return { index, label: T.reward.potion(data.potions[item.id]?.name ?? item.id), note: full ? T.reward.potionsFull : undefined, disabled: full, technique: false };
          case 'relic':
            return { index, label: T.reward.relic(data.relics[item.id]?.name ?? item.id), disabled: false, technique: false };
          case 'technique':
            return { index, label: T.reward.technique, disabled: false, technique: true };
        }
      })
      : [],
    cards: (() => {
      const item = pending?.kind === 'reward' && cards !== null ? pending.items[cards] : undefined;
      if (item?.kind !== 'technique') return [];
      return item.offer.map((id) => ({ id, name: data.techniques[id].name, description: data.techniques[id].description, kind: data.techniques[id].passive ? T.reward.passive : T.reward.active }));
    })(),
    shop: shopping
      ? {
        title: T.shop.title(run.gold),
        items: shopping.stock.map((item, index) => {
          const def = item.kind === 'technique' ? data.techniques[item.id] : item.kind === 'relic' ? data.relics[item.id] : data.potions[item.id];
          return { index, label: def?.name ?? item.id, note: `${T.shop.kinds[item.kind]}, ${T.shop.price(item.price)}`, disabled: !canBuy(run, data, item) };
        }),
      }
      : null,
    build: {
      techniques: run.techniques.map((id) => ({
        name: data.techniques[id]?.name ?? id,
        description: data.techniques[id]?.description ?? '',
        kind: data.techniques[id]?.passive ? T.reward.passive : T.reward.active,
      })),
      relics: run.relics.map((id) => ({ name: data.relics[id]?.name ?? id, description: data.relics[id]?.description ?? '' })),
      potionsTitle: T.menu.potions(run.potions.length, data.tuning.potionSlots),
      potions: run.potions.map((id, index) => ({ index, label: T.menu.drink(data.potions[id]?.name ?? id), description: data.potions[id]?.description ?? '' })),
    },
  };
};

/** What an event came to, one line per change, in words (`WEEK_TEXT.results`). */
export const resultLines = (events: WeekEvent[], data: WeekData): string[] =>
  events.map((event) => {
    switch (event.kind) {
      case 'gold':
        return T.results.gold(event.amount);
      case 'heal':
        return T.results.heal(event.amount);
      case 'hurt':
        return T.results.hurt(event.amount);
      case 'maxHp':
        return T.results.maxHp(event.amount);
      case 'got': {
        const def = event.what === 'technique' ? data.techniques[event.id] : event.what === 'relic' ? data.relics[event.id] : data.potions[event.id];
        return T.results.got(T.shop.kinds[event.what], def?.name ?? event.id);
      }
    }
  });
