import { ROYALE_TEXT as T } from '../../data/royale/text';
import { exitsFrom, lastBellRung, nextDark, passageDark, placeDark } from './arena';
import { placeName } from './narrate';
import { available, isOver, storyletOf, studentsLeft } from './run';
import type { RunContext, RunState } from './types';

/**
 * How the royale looks in the box and the travel menu, worked out from the
 * run, with every word filled in: the scene copies it into the store and the
 * views only show it (like `model/battle/view.ts` for Battle).
 */

/** Something to pick: its ID (a dealt storylet, a passage), its words, and a grey note. */
export type ChoiceView = { id: string; label: string; note?: string };

/** A passage on the travel menu's map; points are fractions of the map. */
export type MapPassage = { id: string; from: [number, number]; to: [number, number]; dark: boolean; secret: boolean; near: boolean };

/** A place on the travel menu's map. `passage` is the way there from here, if it's one passage away. */
export type MapPlace = {
  id: string;
  name: string;
  at: [number, number];
  here: boolean;
  dark: boolean;
  goingDark: boolean;
  final: boolean;
  visited: boolean;
  passage?: string;
};

/** The travel menu: the map, the run's status, the player's things, the ways out. */
export type TravelView = {
  map: { passages: MapPassage[]; places: MapPlace[] };
  hp: number;
  maxHp: number;
  /** Gold, students left, the beat. */
  status: string;
  /** When the next bell rings and what goes dark, until the last. */
  bell: string | null;
  allDark: boolean;
  inDark: boolean;
  potions: string;
  relics: string | null;
  finds: string | null;
  /** A potion would do something. */
  canDrink: boolean;
  exits: ChoiceView[];
};

/** The end, once its story has told it: the way on. */
export type ResultsView = { next: string };

export type RoyaleViewModel = {
  /** The storylets left here, to pick. */
  here: ChoiceView[];
  travel: TravelView;
  /** The line for a fight waiting: who, and who struck first. */
  fight: string | null;
  results: ResultsView | null;
};

/** What the run is shown with that the run doesn't hold: names, and the game's gold and ELO. */
export type ViewInput = {
  name: (student: string) => string;
  gold: number;
  elo: number;
};

export const royaleView = (run: RunState, ctx: RunContext, input: ViewInput): RoyaleViewModel => ({
  here: hereChoices(run, ctx, input),
  travel: travelView(run, ctx, input),
  fight: fightLine(run, ctx, input),
  results: resultsView(run),
});

/** The storylets that can be played here, by name, with the student in each. */
export const hereChoices = (run: RunState, ctx: RunContext, { name }: Pick<ViewInput, 'name'>): ChoiceView[] =>
  available(run, ctx).map((dealt) => {
    const { storylet } = storyletOf(dealt);
    const student = run.cast[dealt];
    return { id: dealt, label: T.storylets[storylet]?.(student ? name(student) : '') ?? storylet };
  });

export const travelView = (run: RunState, ctx: RunContext, { gold }: Pick<ViewInput, 'gold'>): TravelView => {
  const { data } = ctx;
  const { arena, tuning } = data;
  const { you, loot } = run;
  const exits = exitsFrom(run, data, ctx.state, you.place);
  const ways = new Map(exits.map((exit) => [exit.to, exit.passage.id]));
  const near = new Set(exits.map((exit) => exit.passage.id));
  const next = nextDark(run);
  const goingDark = next === 'final' ? run.order[run.order.length - 1] : next;
  const final = lastBellRung(run);
  const relics = loot.relics.map((id) => data.relics[id]?.name ?? id);
  const finds = loot.rewards.map((id) => data.rewards[id]?.name ?? id);
  const beatsToBell = tuning.bellEvery - (run.beat % tuning.bellEvery);
  return {
    map: {
      passages: arena.passages
        .filter((passage) => !passage.secret || ctx.state.knows(passage.secret) || near.has(passage.id))
        .map((passage) => ({
          id: passage.id,
          from: arena.places[passage.between[0]].map,
          to: arena.places[passage.between[1]].map,
          dark: passageDark(run, arena, passage),
          secret: !!passage.secret,
          near: near.has(passage.id),
        })),
      places: Object.entries(arena.places).map(([id, place]) => {
        const isFinal = id === run.finalPlace && final;
        return {
          id,
          name: place.name,
          at: place.map,
          here: id === you.place,
          dark: placeDark(run, arena, id),
          goingDark: place.wing === goingDark && !isFinal,
          final: isFinal,
          visited: run.visited.includes(id),
          passage: ways.get(id),
        };
      }),
    },
    hp: you.hp,
    maxHp: you.maxHp,
    status: [`${gold}g`, T.hud.left(studentsLeft(run) + (you.out ? 0 : 1)), T.hud.beat(run.beat)].join('  |  '),
    bell: next ? `${T.hud.nextBell(beatsToBell)}: ${T.hud.goingDark(T.wings[goingDark!])}` : null,
    allDark: final,
    inDark: placeDark(run, arena, you.place),
    potions: T.hud.potions(loot.potions),
    relics: relics.length > 0 ? T.travel.relics(relics) : null,
    finds: finds.length > 0 ? T.travel.rewards(finds) : null,
    canDrink: loot.potions > 0 && you.hp < you.maxHp,
    exits: exits.map(({ passage, to, dark }) => ({
      id: passage.id,
      label: placeName(data, to),
      note: [passage.secret ? T.actions.secret : '', dark ? T.actions.dark : ''].filter(Boolean).join(' ') || undefined,
    })),
  };
};

/** A fight waiting: who, and who struck first. */
export const fightLine = (run: RunState, ctx: RunContext, { name }: Pick<ViewInput, 'name'>): string | null => {
  const { pending } = run;
  if (pending?.kind !== 'fight') return null;
  const { enemy, ambush } = pending;
  if (enemy.kind === 'fauna') return T.fight.fauna(name(ctx.data.fauna[enemy.fauna].enemy));
  if (ambush === 'them') return T.fight.ambushedBy(name(enemy.student));
  if (ambush === 'you') return T.fight.ambushing(name(enemy.student));
  return T.fight.student(name(enemy.student));
};

/** The end, once the run is over: the way on to next week. What it came to is told in its story (`royale-results`), in words. */
export const resultsView = (run: RunState): ResultsView | null => (isOver(run) ? { next: T.results.nextWeek(run.week + 1) } : null);
