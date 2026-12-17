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
 * to Friday Evening), the player's own mark beside it (what was played, `?`
 * for a dead slot on the way), then a column per session running at once.
 * A session is a block of its activities down the rows it covers. While
 * `picking`, tapping a session that can be joined picks it (again: unpicks).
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
      <div className={styles.calendar} style={{ gridTemplateColumns: `auto 14px repeat(${columns}, minmax(0, 1fr))` }}>
        {rows.map(({ label, mark, when }, slot) => {
          const row = { gridRow: slot + 1 };
          const kind = [when === 'past' ? styles.past : '', when === 'now' ? styles.now : '', slot % 3 === 0 ? styles.dayStart : ''].join(' ');
          return (
            <React.Fragment key={slot}>
              <div ref={when === 'now' ? nowRef : undefined} className={`${styles.rowLabel} ${kind}`} style={{ ...row, gridColumn: 1 }}>{label}</div>
              <div className={`${styles.rowMark} ${kind}`} style={{ ...row, gridColumn: 2 }}>{mark}</div>
              <div className={`${styles.rowLine} ${kind}`} style={{ ...row, gridColumn: `3 / span ${columns}` }} />
            </React.Fragment>
          );
        })}
        {cells.map((cell) => {
          const tappable = picking && (cell.state === 'choice' || cell.state === 'picked');
          const className = [
            styles.cell,
            CELL_CLASS[cell.state],
            cell.first ? styles.cellFirst : '',
            cell.last ? styles.cellLast : '',
            rows[cell.slot]?.when === 'past' ? styles.past : '',
          ].join(' ');
          const style = { gridRow: cell.slot + 1, gridColumn: 3 + cell.column };
          return tappable ? (
            <button key={`${cell.session}-${cell.slot}`} className={className} style={style} onClick={() => week.pickSession(cell.session)}>{cell.label}</button>
          ) : (
            <div key={`${cell.session}-${cell.slot}`} className={className} style={style}>{cell.label}</div>
          );
        })}
      </div>
    </div>
  );
});
