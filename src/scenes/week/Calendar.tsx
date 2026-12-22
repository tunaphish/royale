import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './week.module.css';
import type { CalendarCell, WeekViewModel } from '../../model/week/view';
import type { Week } from './Week';

const CELL_CLASS: Record<CalendarCell['state'], string> = {
  joined: styles.cellJoined,
  picked: styles.cellPicked,
  choice: styles.cellChoice,
  attended: styles.cellAttended,
  other: '',
};

/**
 * The duel master's schedule, top to bottom: a row per slot (Monday Morning
 * to Friday Evening: the day's letter, then the time of day's icon), then a
 * column per session running at once. A session is a block of its activities'
 * icons down the rows it covers; what the player has played is gold. Saturday's
 * infirmary and duel run under them all. While `picking`, tapping a session that
 * can be joined picks it (again: unpicks), and tapping what's next goes on to it.
 */
export const Calendar = observer(({ week, calendar, picking }: { week: Week; calendar: WeekViewModel['calendar']; picking: boolean }) => {
  const { columns, rows, cells } = calendar;
  const nowRef = React.useRef<HTMLDivElement>(null);
  // the slot that's next, in view when the schedule opens
  React.useEffect(() => {
    nowRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  return (
    <div className={styles.calendarScroll}>
      <div className={styles.calendar} style={{ gridTemplateColumns: `auto auto repeat(${columns}, minmax(0, 1fr))` }}>
        {rows.map(({ label, day, icon, when }, slot) => {
          const row = { gridRow: slot + 1 };
          const kind = [when === 'past' ? styles.past : '', when === 'now' ? styles.now : '', slot % 3 === 0 ? styles.dayStart : ''].join(' ');
          return (
            <React.Fragment key={slot}>
              <div ref={when === 'now' ? nowRef : undefined} className={`${styles.rowLabel} ${kind}`} style={{ ...row, gridColumn: 1 }} aria-hidden>{day}</div>
              <div className={`${styles.rowTime} ${kind}`} style={{ ...row, gridColumn: 2 }} role="img" aria-label={label} title={label}>{icon}</div>
              <div className={`${styles.rowLine} ${kind}`} style={{ ...row, gridColumn: `3 / span ${columns}` }} />
            </React.Fragment>
          );
        })}
        {cells.map((cell) => {
          const { session, next } = cell;
          const go = picking && next ? () => week.goOn() : picking && session && (cell.state === 'choice' || cell.state === 'picked') ? () => week.pickSession(session) : undefined;
          const className = [
            styles.cell,
            CELL_CLASS[cell.state],
            cell.first ? styles.cellFirst : '',
            cell.last ? styles.cellLast : '',
            picking && next ? styles.cellNext : '',
            rows[cell.slot]?.when === 'past' ? styles.past : '',
          ].join(' ');
          const style = { gridRow: cell.slot + 1, gridColumn: `${3 + cell.column} / span ${cell.span}` };
          const inside = <>{cell.icon}{cell.note && <span className={styles.cellNote}>{cell.note}</span>}</>;
          return go ? (
            <button key={`${cell.session}-${cell.slot}`} className={className} style={style} aria-label={cell.label} title={cell.label} onClick={go}>{inside}</button>
          ) : (
            <div key={`${cell.session}-${cell.slot}`} className={className} style={style} role="img" aria-label={cell.label} title={cell.label}>{inside}</div>
          );
        })}
      </div>
    </div>
  );
});
