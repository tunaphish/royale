import { ROYALE_TEXT as T } from '../../data/royale/text';
import type { Notice, RoyaleData, RunEvent, RunState } from './types';

/** How the royale says things: places, bells, and what happened. */

export const placeName = (data: RoyaleData, id: string): string => data.arena.places[id]?.name ?? id;

/** What goes dark next, as words. */
const darkName = (next: Notice['next']): string | null => (next && next !== 'final' ? T.wings[next] : null);

/** A bell's lines: who fell, and what goes dark next (or where the last lamp burns). */
export const bellLines = (notice: Notice, run: RunState, data: RoyaleData, name: (student: string) => string): string[] => {
  const lines = [notice.bell === 0 ? T.bell.opening : T.bell.title(notice.bell)];
  if (notice.bell > 0) lines.push(T.bell.fallen(notice.fallen.map(name)));
  const wing = darkName(notice.next);
  if (wing) lines.push(T.bell.next(wing));
  else if (notice.next === 'final') lines.push(T.bell.nextFinal);
  else lines.push(T.bell.final(placeName(data, run.finalPlace)));
  return lines;
};

/**
 * Something the box tells after a rule ran, as a knot of the news story
 * (`ROYALE.stories.news`, `royale-news.ink`) and who it's about (`them`).
 * Every line is a story, so the wording is in ink.
 */
export type News = { knot: string; them?: string };

/**
 * What happened, as news. Arriving says where the player is and the bell has
 * its own story, so those tell nothing here; gold and loot show as rewards.
 */
export const newsOf = (events: readonly RunEvent[]): News[] =>
  events.flatMap((event): News[] => {
    switch (event.kind) {
      case 'moved':
      case 'bell':
        return [];
      case 'darkToll':
        return [{ knot: 'dark_toll' }];
      case 'potion':
        return [{ knot: 'potion' }];
      case 'beatFauna':
        return [{ knot: 'beat_fauna' }];
      case 'beatStudent':
        return [{ knot: 'beat_student', them: event.student }];
      case 'fled':
        return [{ knot: 'fled' }];
      case 'ambushed':
        return [{ knot: 'ambushed' }];
      case 'final':
        return [{ knot: 'final', them: event.student }];
      case 'out':
        return [{ knot: 'out', them: event.by }];
    }
  });

/** After a fight a storylet started, when the storylet has no `after` knot. */
export const AFTER_FIGHT: News = { knot: 'after_fight' };

/**
 * A fight about to start, as news: who it's with (a creature's own character,
 * or the student) and who struck first. Its knot ends on the choice that goes into Battle.
 */
export const fightNews = (run: RunState, data: RoyaleData): News | null => {
  const { pending } = run;
  if (pending?.kind !== 'fight') return null;
  const { enemy, ambush } = pending;
  if (enemy.kind === 'fauna') return { knot: 'fight_fauna', them: data.fauna[enemy.fauna].enemy };
  if (ambush === 'them') return { knot: 'fight_ambushed', them: enemy.student };
  if (ambush === 'you') return { knot: 'fight_ambushing', them: enemy.student };
  return { knot: 'fight_student', them: enemy.student };
};
