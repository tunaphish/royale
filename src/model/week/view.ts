import { WEEK_TEXT as T } from '../../data/week/text';
import { canBuy, canClaim, choices, endOf, nextSlot, sessionOf, spareActions } from './run';
import type { ActionKind } from '../battle/duel';
import type { Session, WeekData, WeekRun } from './types';

/**
 * How the duel week looks, worked out from the run with every word filled
 * in: the scene copies it to the store, and the views read only it. Pure.
 */

/** One slot of a session on the calendar: a cell in its session's column, on that slot's row. */
export type CalendarCell = {
  /** Its session, or null on Saturday: the infirmary and the duel are everyone's. */
  session: string | null;
  /** Its column: sessions running at once sit side by side. */
  column: number;
  /** How many columns it covers: a session's one; all of them on Saturday. */
  span: number;
  slot: number;
  /** The activity there: its icon, and its name for screen readers. */
  icon: string;
  label: string;
  /** Words beside the icon: only the duel's, who it's against. */
  note?: string;
  /** What's next, already decided: tap it to go on. */
  next: boolean;
  /** The session's first and last slot: the block's ends. */
  first: boolean;
  last: boolean;
  /**
   * `joined`, `picked` and `choice` are only the slots still to play, so a
   * session joined midway shows what the player gets of it; `attended` only those played.
   */
  state: 'joined' | 'picked' | 'choice' | 'attended' | 'other';
};

/** A row of the calendar: one slot, Monday morning to Friday evening. */
export type CalendarRow = {
  /** "Monday Morning". */
  label: string;
  /** The day's first letter, on its first row only. */
  day: string;
  /** The time of day's icon. */
  icon: string;
  when: 'past' | 'now' | 'ahead';
};

/** A relic or potion as the HUD and the spoils show it. */
export type ItemView = { key: string; name: string; description: string; icon: string };

/** An action in a slot (null: an empty one). */
export type ActionView = { id: string; name: string; description: string; kind: ActionKind } | null;

export type WeekViewModel = {
  hp: number;
  maxHp: number;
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
    /** What's next is decided (the session's next slot, Saturday's): on to it, or not yet. */
    canGo: boolean;
  };
  /** Sunday's named stances to pick from, as cards. */
  stanceCards: { id: string; name: string; description: string }[];
  /** A won fight's spoils, one tap each. */
  rewards: { index: number; icon: string; label: string; note?: string; disabled: boolean }[];
  /** Technique cards to pick from (or one given, to take). */
  cards: { id: string; name: string; description: string }[];
  shop: { title: string; items: { index: number; label: string; note: string; disabled: boolean }[] } | null;
  /** The menu's Stances tab: the three stances, and the actions owned that aren't in one. */
  loadout: {
    stances: { name: string | null; description: string | null; slots: ActionView[] }[];
    spare: (NonNullable<ActionView> & { copies: number })[];
  };
};

const actionView = (data: WeekData, id: string): NonNullable<ActionView> => {
  const def = data.techniques[id];
  return { id, name: def?.name ?? id, description: def?.description ?? '', kind: def?.kind ?? 'attack' };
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

/** The slot next on the calendar: Saturday morning, then its afternoon, after Friday evening. */
const calendarNow = (run: WeekRun): number => nextSlot(run) + (run.rested ? 1 : 0);

const rowsOf = (run: WeekRun, data: WeekData): CalendarRow[] => {
  const now = calendarNow(run);
  // Saturday's morning and afternoon too
  return Array.from({ length: data.tuning.schedule.slots + 2 }, (_, slot) => ({
    label: slotName(slot),
    day: slot % T.slots.length === 0 ? (T.days[slot / T.slots.length] ?? T.saturday)[0] : '',
    icon: T.slotIcons[slot % T.slots.length],
    when: slot < now ? 'past' : slot === now && run.phase !== 'sunday' ? 'now' : 'ahead',
  }));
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
  const now = nextSlot(run);
  const joinable = new Set(choices(run).map((o) => o.id));
  const columns = columnsOf(run.schedule.sessions);
  const pending = run.pending;
  const shopping = pending?.kind === 'shop' ? pending : null;
  const master = data.masters[run.master];

  const stateOf = (session: Session, slot: number): CalendarCell['state'] => {
    if (slot < now) return run.played[slot].session === session.id ? 'attended' : 'other';
    if (session.id === run.session) return 'joined';
    if (session.id === picked) return 'picked';
    if (joinable.has(session.id)) return 'choice';
    return 'other';
  };

  const width = Math.max(1, ...Object.values(columns).map((c) => c + 1));
  const { slots } = data.tuning.schedule;
  const saturday = [
    { icon: T.activityIcons.infirmary, label: T.activities.infirmary },
    { icon: T.duel.icon, label: T.duel.label(name(run.opponent)), note: name(run.opponent) },
  ].map((cell, i): CalendarCell => {
    const next = run.phase === 'saturday' && !run.pending && calendarNow(run) === slots + i;
    return { ...cell, session: null, column: 0, span: width, slot: slots + i, first: i === 0, last: i === 1, next, state: next ? 'joined' : i === 0 && run.rested ? 'attended' : 'other' };
  });
  const spare = spareActions(run);

  return {
    hp: run.hp,
    maxHp: run.maxHp,
    bag: {
      gold: run.gold,
      potions: run.potions.map((id, index) => potionView(data, id, index, icons.potion)),
      potionSlots: data.tuning.potionSlots,
      relics: run.relics.map((id) => relicView(data, id, icons.relic)),
    },
    calendar: {
      title: T.calendar.title(name(master?.character ?? run.master)),
      columns: width,
      rows: rowsOf(run, data),
      cells: [...run.schedule.sessions.flatMap((session) => session.activities.map((activity, i) => ({
        session: session.id,
        column: columns[session.id],
        span: 1,
        next: session.id === run.session && session.start + i === now,
        slot: session.start + i,
        icon: T.activityIcons[activity],
        label: T.activities[activity],
        first: i === 0,
        last: i === session.activities.length - 1,
        state: stateOf(session, session.start + i),
      }))), ...saturday],
      canGo: !run.pending && (!!run.session || run.phase === 'saturday'),
      canJoin: !!pickedSession && joinable.has(pickedSession.id),
    },
    stanceCards: pending?.kind === 'stance' ? pending.offer.map((id) => ({ id, name: data.stances[id].name, description: data.stances[id].description })) : [],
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
    loadout: {
      stances: run.stances.map((slots, i) => {
        const named = run.named[i] ? data.stances[run.named[i]] : undefined;
        return { name: named?.name ?? null, description: named?.description ?? null, slots: slots.map((id) => (id === null ? null : actionView(data, id))) };
      }),
      spare: [...new Set(spare)].map((id) => ({ ...actionView(data, id), copies: spare.filter((s) => s === id).length })),
    },
  };
};
