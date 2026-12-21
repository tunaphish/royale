import { WEEK_TEXT as T } from '../../data/week/text';
import { canBuy, canClaim, choices, endOf, loadoutActions, nextSlot, nothingToJoin, sessionOf } from './run';
import type { Session, WeekData, WeekRun } from './types';

/**
 * How the duel week looks, worked out from the run with every word filled
 * in: the scene copies it to the store, and the views read only it. Pure.
 */

/** One slot of a session on the calendar: a cell in its session's column, on that slot's row. */
export type CalendarCell = {
  session: string;
  /** Its column: sessions running at once sit side by side. */
  column: number;
  slot: number;
  /** The activity there. */
  label: string;
  /** The session's first and last slot: the block's ends. */
  first: boolean;
  last: boolean;
  state: 'joined' | 'picked' | 'choice' | 'attended' | 'other';
};

/** A row of the calendar: one slot, Monday morning to Friday evening. */
export type CalendarRow = {
  /** "Monday Morning". */
  label: string;
  /** What was played there, or `?` for a dead slot on the player's way. */
  mark: string;
  when: 'past' | 'now' | 'ahead';
};

/** A relic or potion as the HUD and the spoils show it. */
export type ItemView = { key: string; name: string; description: string; icon: string };

export type WeekViewModel = {
  hp: number;
  maxHp: number;
  opponent: string;
  /** The HUD: gold, potions, relics. */
  bag: { gold: number; potions: ItemView[]; potionSlots: number; relics: ItemView[] };
  /** The duel master's schedule, in its own modal: a row per slot, a column per session running at once. */
  calendar: {
    title: string;
    columns: number;
    rows: CalendarRow[];
    cells: CalendarCell[];
    /** A session is picked and can be joined. */
    canJoin: boolean;
  };
  boons: { id: string; label: string }[];
  /** A won fight's spoils, one tap each. */
  rewards: { index: number; icon: string; label: string; note?: string; disabled: boolean }[];
  /** Technique cards to pick from (or one given, to take). */
  cards: { id: string; name: string; description: string; kind: string }[];
  shop: { title: string; items: { index: number; label: string; note: string; disabled: boolean }[] } | null;
  /** The menu's Build tab. */
  techniques: { name: string; description: string; kind: string }[];
  /** The menu's Loadout tab: each stance's slots (the action's name, or null), and what can go in them. */
  loadout: {
    stances: ({ id: string; name: string } | null)[][];
    actions: { id: string; name: string; description: string }[];
  };
};

/** An action by ID, a basic or a technique: its name and description. */
const actionOf = (data: WeekData, id: string): { name: string; description: string } => {
  const def = data.basics[id] ?? data.techniques[id];
  return { name: def?.name ?? id, description: def?.description ?? '' };
};

/** "Monday Morning" for a slot of the week; Saturday's are after it. */
export const slotName = (slot: number): string =>
  `${T.days[Math.floor(slot / T.slots.length)] ?? T.saturday} ${T.slots[slot % T.slots.length]}`;

/** Columns for sessions running at once: each takes the first column free from its start (sessions come in order of start). */
const columnsOf = (sessions: Session[]): Record<string, number> => {
  const freeFrom: number[] = [];
  const out: Record<string, number> = {};
  for (const s of sessions) {
    let column = freeFrom.findIndex((slot) => slot <= s.start);
    if (column < 0) column = freeFrom.length;
    freeFrom[column] = endOf(s) + 1;
    out[s.id] = column;
  }
  return out;
};

/** The player's marks: what was played, and `?` for dead slots on the way to the joined or picked session (or to the week's end). */
const rowsOf = (run: WeekRun, data: WeekData, picked: Session | undefined): CalendarRow[] => {
  const now = nextSlot(run);
  const ahead = sessionOf(run, run.session) ?? picked;
  const deadToEnd = nothingToJoin(run);
  return Array.from({ length: data.tuning.schedule.slots }, (_, slot) => {
    const when = slot < now ? 'past' : slot === now && run.phase === 'week' ? 'now' : 'ahead';
    const played = run.played[slot];
    const dead = !played && ((ahead && slot < ahead.start) || deadToEnd);
    return { label: slotName(slot), mark: played ? T.marks[played.activity] : dead ? T.marks.dead : '', when };
  });
};

const relicView = (data: WeekData, id: string, icon: string): ItemView =>
  ({ key: `relic:${id}`, name: data.relics[id]?.name ?? id, description: data.relics[id]?.description ?? '', icon: data.relics[id]?.icon ?? icon });

const potionView = (data: WeekData, id: string, index: number, icon: string): ItemView =>
  ({ key: `potion:${index}:${id}`, name: data.potions[id]?.name ?? id, description: data.potions[id]?.description ?? '', icon: data.potions[id]?.icon ?? icon });

/** Options from the screen: the session picked on the calendar, the technique cards up, the icons, and names. */
export type ViewOptions = {
  picked: string | null;
  /** Technique IDs shown as cards. */
  cards?: string[];
  icons: { relic: string; potion: string };
  name: (character: string) => string;
};

export const weekView = (run: WeekRun, data: WeekData, { picked, cards = [], icons, name }: ViewOptions): WeekViewModel => {
  const pickedSession = sessionOf(run, picked);
  const attended = new Set(run.played.map((p) => p.session));
  const joinable = new Set(choices(run).map((o) => o.id));
  const columns = columnsOf(run.schedule.sessions);
  const pending = run.pending;
  const shopping = pending?.kind === 'shop' ? pending : null;
  const master = data.masters[run.master];

  const stateOf = (session: Session): CalendarCell['state'] => {
    if (session.id === run.session) return 'joined';
    if (session.id === picked) return 'picked';
    if (joinable.has(session.id)) return 'choice';
    if (attended.has(session.id)) return 'attended';
    return 'other';
  };

  return {
    hp: run.hp,
    maxHp: run.maxHp,
    opponent: T.hud.opponent(name(run.opponent)),
    bag: {
      gold: run.gold,
      potions: run.potions.map((id, index) => potionView(data, id, index, icons.potion)),
      potionSlots: data.tuning.potionSlots,
      relics: run.relics.map((id) => relicView(data, id, icons.relic)),
    },
    calendar: {
      title: T.calendar.title(name(master?.character ?? run.master)),
      columns: Math.max(1, ...Object.values(columns).map((c) => c + 1)),
      rows: rowsOf(run, data, pickedSession),
      cells: run.schedule.sessions.flatMap((session) => session.activities.map((activity, i) => ({
        session: session.id,
        column: columns[session.id],
        slot: session.start + i,
        label: T.activities[activity],
        first: i === 0,
        last: i === session.activities.length - 1,
        state: stateOf(session),
      }))),
      canJoin: !!pickedSession && joinable.has(pickedSession.id),
    },
    boons: pending?.kind === 'boon' ? pending.offer.map((id) => ({ id, label: data.boons[id]?.name ?? id })) : [],
    rewards: pending?.kind === 'reward'
      ? pending.items.map((item, index) => {
        switch (item.kind) {
          case 'gold':
            return { index, icon: T.icons.gold, label: T.reward.gold(item.amount), disabled: false };
          case 'potion': {
            const full = !canClaim(run, data, item);
            const potion = potionView(data, item.id, index, icons.potion);
            return { index, icon: potion.icon, label: potion.name, note: full ? T.reward.potionsFull : potion.description, disabled: full };
          }
          case 'relic': {
            const relic = relicView(data, item.id, icons.relic);
            return { index, icon: relic.icon, label: relic.name, note: relic.description, disabled: false };
          }
          case 'technique':
            return { index, icon: T.icons.technique, label: T.reward.technique, disabled: false };
        }
      })
      : [],
    cards: cards.filter((id) => data.techniques[id]).map((id) => ({
      id,
      name: data.techniques[id].name,
      description: data.techniques[id].description,
      kind: data.techniques[id].passive ? T.reward.passive : T.reward.active,
    })),
    shop: shopping
      ? {
        title: T.shop.title,
        items: shopping.stock.map((item, index) => {
          const def = item.kind === 'technique' ? data.techniques[item.id] : item.kind === 'relic' ? data.relics[item.id] : data.potions[item.id];
          return { index, label: def?.name ?? item.id, note: `${T.shop.kinds[item.kind]}, ${T.shop.price(item.price)}`, disabled: !canBuy(run, data, item) };
        }),
      }
      : null,
    techniques: run.techniques.filter((id) => data.techniques[id]).map((id) => ({
      name: data.techniques[id]?.name ?? id,
      description: data.techniques[id]?.description ?? '',
      kind: data.techniques[id]?.passive ? T.reward.passive : T.reward.active,
    })),
    loadout: {
      stances: run.stances.map((slots) => slots.map((id) => (id === null ? null : { id, name: actionOf(data, id).name }))),
      actions: loadoutActions(run, data).map((id) => ({ id, ...actionOf(data, id) })),
    },
  };
};
