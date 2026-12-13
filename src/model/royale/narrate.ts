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

/** What happened, as lines for the box. `name` gives a student's name. */
export const narrate = (
  events: RunEvent[], data: RoyaleData, name: (student: string) => string, { loot = true }: { loot?: boolean } = {},
): string[] =>
  events.flatMap((event): string[] => {
    const E = T.events;
    switch (event.kind) {
      case 'moved':
        return [event.dark ? E.movedDark(placeName(data, event.to)) : E.moved(placeName(data, event.to))];
      case 'darkToll':
        return [E.darkToll(event.hp)];
      case 'bell':
        return [E.bell];
      case 'potion':
        return [E.potionDrunk(event.hp)];
      case 'beatFauna':
        return [E.beatFauna(event.gold), ...(loot && event.reward ? [E.loot(data.rewards[event.reward]?.name ?? event.reward)] : [])];
      case 'beatStudent':
        return [
          E.beatStudent(name(event.student), event.gold),
          ...(!loot ? [] : [event.relic && data.relics[event.relic]?.name, event.reward && data.rewards[event.reward]?.name]
            .filter((item): item is string => !!item)
            .map(E.loot)),
        ];
      case 'fled':
        return [E.fled(event.gold, event.hp)];
      case 'ambushed':
        return [E.ambushed];
      case 'final':
        return [E.final(name(event.student))];
      case 'out':
        return [E.out];
    }
  });
