import { WEEK_TEXT as T } from '../../data/week/text';
import { canBuy, canClaim, choices, endOf, isOver, nextSlot, nothingToJoin, sessionOf } from './run';
import type { Session, WeekData, WeekEvent, WeekRun } from './types';

/**
 * How the duel week looks, worked out from the run with every word filled
 * in: the scene copies it to the store, and the views read only it. Pure.
 */

/** A session on the calendar: a block over its slots, in a column of its own where sessions overlap. */
export type CalendarBar = {
  id: string;
  label: string;
  /** What fits on the block: the instructor's short name. */
  short: string;
  start: number;
  /** Its last slot. */
  end: number;
  row: number;
  state: 'joined' | 'picked' | 'choice' | 'attended' | 'other';
};

/** The player's own line on the calendar, one per slot: what was played, what's ahead on their way. */
export type CalendarSlot = {
  /** An activity's mark, `?` for a dead slot ahead, or empty. */
  mark: string;
  when: 'past' | 'now' | 'ahead';
};

export type WeekViewModel = {
  /** The menu button's glance: the day and slot. */
  when: string;
  hp: number;
  maxHp: number;
  gold: string;
  opponent: string;
  /** The duel master's schedule, as the box shows it. */
  calendar: {
    title: string;
    /** Day names across; slot names down. */
    days: string[];
    slots: string[];
    /** Columns of sessions a day needs: the most running at once. */
    rows: number;
    bars: CalendarBar[];
    track: CalendarSlot[];
  };
  /** Sessions to join from here. */
  choices: { id: string; label: string; note: string }[];
  /** The picked session, before joining. */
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

/** "Mon morning" for a slot. */
export const slotName = (slot: number): string => `${T.days[Math.floor(slot / T.slots.length)] ?? T.saturday} ${T.slots[slot % T.slots.length]}`;

const sessionTitle = (session: Session, data: WeekData): string => data.instructors[session.instructor]?.name ?? session.instructor;

const sessionSpan = (session: Session): string => T.session.span(slotName(session.start), slotName(endOf(session)), session.activities.length);

/** Rows for overlapping sessions: each takes the first row free from its start (sessions come in order of start). */
const rowsOf = (sessions: Session[]): Record<string, number> => {
  const freeFrom: number[] = [];
  const out: Record<string, number> = {};
  for (const s of sessions) {
    let row = freeFrom.findIndex((slot) => slot <= s.start);
    if (row < 0) row = freeFrom.length;
    freeFrom[row] = endOf(s) + 1;
    out[s.id] = row;
  }
  return out;
};

/** The player's line: marks for what was played, the joined or picked session's activities, and `?` for dead slots on the way. */
const trackOf = (run: WeekRun, data: WeekData, picked: Session | undefined): CalendarSlot[] => {
  const now = nextSlot(run);
  const ahead = sessionOf(run, run.session) ?? picked;
  const deadToEnd = nothingToJoin(run);
  return Array.from({ length: data.tuning.schedule.slots }, (_, slot) => {
    const when = slot < now ? 'past' : slot === now && run.phase === 'week' ? 'now' : 'ahead';
    const played = run.played[slot];
    if (played) return { mark: T.marks[played.activity], when };
    if (ahead && slot >= ahead.start && slot <= endOf(ahead)) return { mark: T.marks[ahead.activities[slot - ahead.start]], when };
    if ((ahead && slot < ahead.start) || deadToEnd) return { mark: T.marks.dead, when };
    return { mark: '', when };
  });
};

/** Options the view model needs from the screen: the session picked on the calendar, the spoils' technique offer open, and names. */
export type ViewOptions = { picked: string | null; cards?: number | null; name: (character: string) => string };

export const weekView = (run: WeekRun, data: WeekData, { picked, cards = null, name }: ViewOptions): WeekViewModel => {
  const options = choices(run);
  const now = nextSlot(run);
  const pickedSession = sessionOf(run, picked);
  const attended = new Set(run.played.map((p) => p.session));
  const joinable = new Set(options.map((o) => o.id));
  const rows = rowsOf(run.schedule.sessions);
  const pending = run.pending;
  const shopping = pending?.kind === 'shop' ? pending : null;

  const barState = (session: Session): CalendarBar['state'] => {
    if (session.id === run.session) return 'joined';
    if (session.id === picked) return 'picked';
    if (joinable.has(session.id)) return 'choice';
    if (attended.has(session.id)) return 'attended';
    return 'other';
  };

  // in the middle of a slot (a fight, a shop, a story) it's that slot; between slots, the next
  const shownSlot = pending && now > 0 ? now - 1 : now;
  const master = data.masters[run.master];

  return {
    when: isOver(run) || run.phase === 'saturday' ? T.saturday : run.phase === 'sunday' ? T.sunday : slotName(Math.min(shownSlot, data.tuning.schedule.slots - 1)),
    hp: run.hp,
    maxHp: run.maxHp,
    gold: T.hud.gold(run.gold),
    opponent: T.hud.opponent(name(run.opponent)),
    calendar: {
      title: T.session.schedule(name(master?.character ?? run.master)),
      days: T.days,
      slots: T.slotsShort,
      rows: Math.max(1, ...Object.values(rows).map((r) => r + 1)),
      bars: run.schedule.sessions.map((session) => ({
        id: session.id,
        label: sessionTitle(session, data),
        short: data.instructors[session.instructor]?.short ?? session.instructor,
        start: session.start,
        end: endOf(session),
        row: rows[session.id],
        state: barState(session),
      })),
      track: trackOf(run, data, pickedSession),
    },
    choices: options.map((session) => ({ id: session.id, label: sessionTitle(session, data), note: sessionSpan(session) })),
    preview: pickedSession
      ? {
        title: `${sessionTitle(pickedSession, data)} (${sessionSpan(pickedSession)})`,
        lines: [
          pickedSession.activities.map((a) => T.activities[a]).join(', '),
          T.session.students(pickedSession.students.map(name).join(', ')),
          ...(pickedSession.start > now ? [T.session.wait(pickedSession.start - now)] : []),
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
