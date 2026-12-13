import { runInAction } from 'mobx';
import { ROYALE } from '../../data/royale';
import { ROYALE_TEXT as T } from '../../data/royale/text';
import { lastBellRung } from '../../model/royale/arena';
import { placeName } from '../../model/royale/narrate';
import { addHp, addLoot, alive, keepLit, recordHistory, setThread, type StoryAnswer } from '../../model/royale/run';
import { THREADS, type Notice, type RunContext, type RunState, type Thread } from '../../model/royale/types';
import type { RoyaleResult } from '../../model/royale/results';
import type { RoyaleInk } from '../story/inkBindings';
import type { ExitView } from '../../model/royale/view';

/** What the royale's ink needs from the scene, read live: the run as it is now, and what to do when ink gives loot or asks for a fight. */
export interface RoyaleInkHost {
  run(): RunState;
  ctx(): RunContext;
  /** The bell being heard, while its story plays. */
  notice(): Notice | undefined;
  hereDark(): boolean;
  name(student: string): string;
  /** Ink gave the player something (`add_loot`): show it. */
  onLoot(id: string): void;
  /** Ink asked for a fight (`start_fight`, `start_ambush`), started when the storylet ends. */
  onFight(answer: StoryAnswer): void;
  /** What the run came to, once it's over. */
  result(): RoyaleResult | null;
  /** Ink asked for the gold pop-up (`show_gold`): the gold made this run. */
  onGold(): void;
  /** The way to the place picked on the menu's map, while its line plays. */
  way(): ExitView | null;
}

/** What ink reads and does in the run, while a storylet plays (`RoyaleInk`, bound in `story/inkBindings.ts`). Changes go through the rules, in MobX actions. */
export const royaleInk = (host: RoyaleInkHost): RoyaleInk => {
  const change = <R,>(fn: () => R): R => runInAction(fn);
  return {
    thread: (student) => host.run().threads[student]?.kind ?? '',
    setThread: (student, kind) => {
      if (kind === '' || (THREADS as readonly string[]).includes(kind)) change(() => setThread(host.run(), student, kind as Thread | ''));
      else console.warn(`[royale] set_thread: "${kind}" isn't a thread`);
    },
    hp: () => host.run().you.hp,
    addHp: (amount) => change(() => addHp(host.run(), amount)),
    addLoot: (id) => {
      change(() => addLoot(host.run(), host.ctx(), id));
      host.onLoot(id);
    },
    alive: (student) => !!host.run().students[student] && !host.run().students[student].out,
    standing: () => alive(host.run()).map((student) => host.name(student)).join(', '),
    beat: () => host.run().beat,
    here: () => host.run().you.place,
    fight: (enemy, ambush) => host.onFight({ fight: enemy, ambush: ambush ? 'you' : undefined }),
    fightResult: () => host.run().lastFight ?? '',
    keepLit: () => {
      change(() => keepLit(host.run()));
    },
    recorded: (student, event) => change(() => recordHistory(host.run(), student, event)),
    inDark: () => host.hereDark(),
    offGuard: () => {
      const { pending } = host.run();
      return pending?.kind === 'storylet' ? pending.offGuard ?? '' : '';
    },
    bellNumber: () => host.notice()?.bell ?? 0,
    bellFallen: (i) => {
      const student = host.notice()?.fallen[i];
      return student ? host.name(student) : '';
    },
    bellNext: () => {
      const next = host.notice()?.next;
      return !next ? '' : next === 'final' ? 'final' : T.wings[next];
    },
    finalPlace: () => (lastBellRung(host.run()) ? placeName(ROYALE, host.run().finalPlace) : ''),
    result: (key) => {
      const result = host.result();
      if (!result) return 0;
      switch (key) {
        case 'placement': return result.placement;
        case 'size': return result.size;
        case 'winner': return result.winner === 'you' ? '' : host.name(result.winner);
        case 'elo': return result.elo;
        case 'gold': return result.gold;
        case 'injured': return result.injured;
        case 'loot': return [
          ...result.loot.relics.map((id) => ROYALE.relics[id]?.name ?? id),
          ...result.loot.rewards.map((id) => ROYALE.rewards[id]?.name ?? id),
        ].join(', ');
      }
      console.warn(`[royale] royale_result: no "${key}"`);
      return 0;
    },
    resultEvent: (i) => host.result()?.history[i]?.event ?? '',
    resultWith: (i) => {
      const entry = host.result()?.history[i];
      return entry ? host.name(entry.student) : '';
    },
    showGold: () => host.onGold(),
    // as it reads mid-sentence: "the chapel"
    wayTo: () => (host.way()?.label ?? '').replace(/^The /, 'the '),
    wayDark: () => host.way()?.dark ?? false,
    waySecret: () => host.way()?.secret ?? false,
  };
};
