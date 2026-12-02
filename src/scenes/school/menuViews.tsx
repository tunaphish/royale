import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './school.module.css';
import { SCHOOL } from '../../data/school';
import { INTEL } from '../../data/school/intel';
import { calendarAt, DAYS, DAY_NAMES, SLOTS, timeOf } from '../../model/calendar';
import { constellationLayout } from '../../model/constellation';
import { dispositionBand, DISPOSITION_MAX, DISPOSITION_MIN } from '../../model/disposition';
import { nextBond, starStatus, studentAround } from '../../model/school';
import { BAND_NAMES, intelName, studentName } from '../../model/schoolText';
import { MAX_RANK, pointsToNextRank, RANK_POINTS, rankOf, SOCIAL_STATS, SOCIAL_STAT_NAMES } from '../../model/socialStats';
import { Choice, ChoiceList } from '../ui/Choices';
import { SettingsPanel } from '../ui/SettingsPanel';
import { MENU_TABS, type MenuTab } from './schoolStore';
import { Lines, type Props } from './viewParts';

/** The menu's tabs (status, stars, students, settings), and the constellation drawn over the stage. */

/**
 * How a star looks in the constellation: lit, or dim. A ready star looks dim
 * too, so the player only finds out by going up to the student, like in Persona.
 */
const shownStatus = (school: Props['school'], star: string): 'lit' | 'dim' =>
  starStatus(SCHOOL, star, school.state) === 'lit' ? 'lit' : 'dim';

/** The constellation, drawn over the (empty) stage: lit and dim stars around each student. */
export const ConstellationSky = observer(({ school }: Props) => {
  const layout = React.useMemo(() => constellationLayout(SCHOOL), []);
  const at = new Map(layout.nodes.map((node) => [node.id, node]));
  const selected = school.store.selectedStar;
  const statusOf = (star: string) => shownStatus(school, star);
  return (
    <svg className={styles.sky} viewBox="-1.05 -1.05 2.1 2.1">
      {layout.edges.map(({ from, to }) => {
        const a = at.get(from)!;
        const b = at.get(to)!;
        const lit = b.kind !== 'star' || statusOf(b.id) === 'lit';
        return <line key={`${from}-${to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={lit ? styles.edgeLit : styles.edge} />;
      })}
      {layout.nodes.map((node) => {
        if (node.kind === 'player') return <text key="player" x={0} y={0.03} className={styles.playerLabel}>you</text>;
        if (node.kind === 'student') {
          const band = dispositionBand(school.state.disposition(node.id));
          return (
            <text key={node.id} x={node.x} y={node.y + 0.03} className={`${styles.studentLabel} ${styles[band]}`}>
              {studentName(node.id)}
            </text>
          );
        }
        const status = statusOf(node.id);
        return (
          <g key={node.id} onClick={() => school.selectStar(node.id)} className={styles.starNode}>
            <circle cx={node.x} cy={node.y} r={0.09} fill="transparent" />
            <text x={node.x} y={node.y + 0.035} className={`${styles.star} ${styles[status]} ${selected === node.id ? styles.picked : ''}`}>
              {status === 'dim' ? '☆' : '★'}
            </text>
          </g>
        );
      })}
    </svg>
  );
});

/** The picked star in the message box. */
const StarDetails = observer(({ school }: Props) => {
  const id = school.store.selectedStar;
  let lines = ['The constellation. Tap a star: bright ones are lit, outlined ones are still ahead.'];
  if (id) {
    const star = SCHOOL.stars[id];
    const lit = shownStatus(school, id) === 'lit';
    lines = [`${lit ? star.name : '???'}. ${studentName(star.student)}: ${lit ? 'lit' : 'not yet'}.`];
    if (!lit) lines.push(star.hint);
  }
  return <Lines lines={lines} />;
});


const TAB_NAMES: Record<MenuTab, string> = { status: 'Status', constellation: '★ Stars', students: 'Students', settings: 'Settings' };

/** The menu in the message box: its tabs along the top, the open one, and the way back. */
export const Menu = observer(({ school, tab }: Props & { tab: MenuTab }) => (
  <>
    <div className={styles.tabs} role="tablist">
      {MENU_TABS.map((id) => (
        <button key={id} role="tab" aria-selected={id === tab} className={`${styles.tab} ${id === tab ? styles.activeTab : ''}`} onClick={() => school.openMenu(id)}>
          {TAB_NAMES[id]}
        </button>
      ))}
    </div>
    {tab === 'status' && <StatusPanel school={school} />}
    {tab === 'constellation' && <StarDetails school={school} />}
    {tab === 'students' && <StudentProfile school={school} />}
    {tab === 'settings' && <SettingsTab school={school} />}
    <ChoiceList>
      <Choice onHover={() => school.hover()} onPick={() => school.openMenu(null)}>Back</Choice>
    </ChoiceList>
  </>
));

/** The week so far, money and standing, social stats, the bag and what's known about Friday. */
const StatusPanel = observer(({ school }: Props) => {
  const { now, state } = school;
  const { time, lostSlots } = state.calendar;
  const items = Object.keys(state.inventory);
  return (
    <div className={styles.statusPanel}>
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span>Week {now.week}, {DAY_NAMES[now.day]} {now.slot}</span>
        </div>
        <div className={styles.week}>
          {DAYS.map((day) => (
            <div key={day} className={styles.day}>
              <div className={styles.daySlots}>
                {SLOTS.map((slot) => {
                  const t = timeOf(now.week, day, slot);
                  const status = lostSlots.includes(t) ? styles.lost : t < time ? styles.past : t === time ? styles.current : '';
                  return <span key={slot} className={`${styles.slot} ${status}`} />;
                })}
              </div>
              <span className={styles.dayName}>{DAY_NAMES[day].slice(0, 3)}</span>
            </div>
          ))}
          <div className={styles.day}>
            <span className={styles.royale}>⚔</span>
            <span className={`${styles.dayName} ${styles.royaleName}`}>Fri</span>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.standing}`}>
        <span>Gold <b className={styles.gold}>{state.gold}g</b></span>
        <span>ELO <b>{state.elo}</b></span>
      </section>

      <section className={styles.section}>
        {SOCIAL_STATS.map((stat) => {
          const points = state.stat(stat);
          const rank = rankOf(points);
          const next = pointsToNextRank(points);
          const floor = RANK_POINTS[rank - 1];
          const fill = next === null ? 1 : (points - floor) / (RANK_POINTS[rank] - floor);
          return (
            <div key={stat} className={styles.statRow}>
              <span className={styles.statName}>{SOCIAL_STAT_NAMES[stat]}</span>
              <span className={styles.rank}>{'◆'.repeat(rank)}<span className={styles.rankEmpty}>{'◇'.repeat(MAX_RANK - rank)}</span></span>
              <span className={styles.statBar}><span style={{ width: `${fill * 100}%` }} /></span>
              <span className={styles.note}>{next === null ? 'max' : `${next} to go`}</span>
            </div>
          );
        })}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>Bag</div>
        <div className={styles.dimLines}>
          {items.length === 0
            ? 'Nothing.'
            : items.map((item) => `${SCHOOL.items[item]?.name ?? item} ×${state.items(item)}`).join(', ')}
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>Known about Friday</div>
        <div className={styles.dimLines}>
          {state.intel.length === 0 ? 'Nothing yet.' : state.intel.map((id) => <div key={id}>{intelName(SCHOOL, INTEL, id)}</div>)}
        </div>
      </section>
    </div>
  );
});

/** Every student to pick from, then the picked one's place, disposition, bond, moods, stars and history. */
const StudentProfile = observer(({ school }: Props) => {
  const { state } = school;
  const id = school.store.selectedStudent;
  return (
    <>
      <div className={styles.chips}>
        {Object.keys(SCHOOL.students).map((student) => {
          const band = dispositionBand(state.disposition(student));
          return (
            <button key={student} className={`${styles.chip} ${styles[band]} ${student === id ? styles.activeChip : ''}`} onClick={() => school.selectStudent(student)}>
              {studentName(student)}
            </button>
          );
        })}
      </div>
      {id ? <Profile school={school} student={id} /> : <Lines lines={['Pick a student to see where you stand with them.']} dim />}
    </>
  );
});

const Profile = observer(({ school, student }: Props & { student: string }) => {
  const { state } = school;
  const time = state.calendar.time;
  const disposition = state.disposition(student);
  const band = dispositionBand(disposition);
  const moods = (state.students[student]?.moods ?? []).filter((m) => m.until > time);
  const stars = Object.keys(SCHOOL.stars).filter((star) => SCHOOL.stars[star].student === student);
  const lit = stars.filter((star) => state.stars.includes(star)).length;
  const history = state.history.filter((entry) => entry.student === student).reverse();
  const def = SCHOOL.students[student];
  const around = studentAround(SCHOOL, student, state);
  const bond = state.bond(student);
  const needed = nextBond(SCHOOL, student, state);
  const at = (disposition - DISPOSITION_MIN) / (DISPOSITION_MAX - DISPOSITION_MIN);
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return (
    <div className={styles.profile}>
      <div className={styles.profileRow}>
        <span>Found at: {SCHOOL.locations[def.location]?.name ?? def.location}{around ? '' : ' (not there now)'}</span>
      </div>
      <div className={styles.profileRow}>
        <span className={styles[band]}>{BAND_NAMES[band]}</span>
        <span className={styles.bar}>
          <span className={styles.barMid} />
          <span className={`${styles.barMark} ${styles[band]}`} style={{ left: `${at * 100}%` }} />
        </span>
        <span className={styles.note}>{disposition > 0 ? `+${disposition}` : disposition}</span>
      </div>
      <div className={styles.profileRow}>
        <span>Stars: <b className={styles.starMark}>{lit}</b> of {stars.length} lit</span>
      </div>
      {needed !== undefined && (
        <div className={styles.profileRow}>
          <span>Bond</span>
          <span className={styles.statBar}><span style={{ width: `${needed === 0 ? 100 : Math.min(1, bond / needed) * 100}%` }} /></span>
          <span className={styles.note}>{Math.min(bond, needed)} / {needed}</span>
        </div>
      )}
      <div className={styles.profileRow}>
        <span>{moods.length === 0 ? 'No particular mood.' : moods.map((m) => `${m.mood} (${plural(m.until - time, 'slot')})`).join(', ')}</span>
      </div>
      <div className={styles.dimLines}>
        {history.length === 0
          ? <div>Nothing between you yet.</div>
          : history.map((entry, i) => <div key={i}>Wk {calendarAt(entry.time).week}: won&apos;t forget: {entry.event}</div>)}
      </div>
    </div>
  );
});

/** The shared settings panel, and the way out to the main menu. */
const SettingsTab = observer(({ school }: Props) => (
  <SettingsPanel settings={school.session.settings} onChange={(changes) => school.updateSettings(changes)}>
    <ChoiceList>
      <Choice onHover={() => school.hover()} onPick={() => school.quitToMenu()}>Save and quit to the main menu</Choice>
    </ChoiceList>
  </SettingsPanel>
));
