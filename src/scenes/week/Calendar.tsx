import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './week.module.css';
import type { CalendarBar, WeekViewModel } from '../../model/week/view';
import type { Week } from './Week';

const BAR_CLASS: Record<CalendarBar['state'], string> = {
  joined: styles.barJoined,
  picked: styles.barPicked,
  choice: styles.barChoice,
  attended: styles.barAttended,
  other: '',
};

/**
 * The duel master's schedule, in the box over the stage, as a phone's week
 * view: days across, morning to evening down. Each day has the player's own
 * column (what was played, what's ahead, `?` for dead slots on their way),
 * then a narrow column per session running at once, each session a block over
 * its slots, wrapping onto the next day. Sessions that can be joined are
 * tapped to see what they hold.
 */
export const Calendar = observer(({ week, calendar }: { week: Week; calendar: WeekViewModel['calendar'] }) => {
  const { days, slots, rows, bars, track } = calendar;
  const perSlot = slots.length;
  // a day: the player's column, a column per session lane, and a gap
  const perDay = rows + 2;
  const dayColumn = (day: number) => 2 + day * perDay;
  const template = ['auto', ...days.flatMap(() => ['var(--track)', ...Array<string>(rows).fill('minmax(0, 1fr)'), 'var(--day-gap)'])].join(' ');

  return (
    <div className={styles.calendar} style={{ gridTemplateColumns: template, gridTemplateRows: `auto repeat(${perSlot}, var(--slot))` }}>
      {days.map((name, day) => (
        <div key={name} className={styles.dayName} style={{ gridRow: 1, gridColumn: `${dayColumn(day)} / span ${rows + 1}` }}>{name}</div>
      ))}
      {slots.map((name, i) => (
        <div key={name} className={styles.slotName} style={{ gridRow: i + 2, gridColumn: 1 }}>{name}</div>
      ))}
      {track.map(({ mark, when }, slot) => (
        <div
          key={`t${slot}`}
          className={[styles.trackSlot, when === 'past' ? styles.past : '', when === 'now' ? styles.now : ''].join(' ')}
          style={{ gridRow: (slot % perSlot) + 2, gridColumn: dayColumn(Math.floor(slot / perSlot)) }}
        >
          {mark}
        </div>
      ))}
      {bars.flatMap((bar) => segments(bar, perSlot).map(([from, to], i, all) => {
        const style = {
          gridRow: `${(from % perSlot) + 2} / ${(to % perSlot) + 3}`,
          gridColumn: dayColumn(Math.floor(from / perSlot)) + 1 + bar.row,
        };
        const className = [styles.bar, BAR_CLASS[bar.state], i > 0 ? styles.barCont : '', i < all.length - 1 ? styles.barMore : ''].join(' ');
        return bar.state === 'choice' || bar.state === 'picked' ? (
          <button key={`${bar.id}-${i}`} className={className} style={style} onClick={() => week.pickSession(bar.id)} aria-label={bar.label}>{bar.short}</button>
        ) : (
          <div key={`${bar.id}-${i}`} className={className} style={style}>{bar.short}</div>
        );
      }))}
    </div>
  );
});

/** A bar's pieces, one per day it covers: [first slot, last slot]. */
const segments = (bar: CalendarBar, perDay: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let from = bar.start; from <= bar.end;) {
    const to = Math.min(bar.end, (Math.floor(from / perDay) + 1) * perDay - 1);
    out.push([from, to]);
    from = to + 1;
  }
  return out;
};
