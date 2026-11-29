import * as React from 'react';
import { motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './school.module.css';
import type { School } from './School';
import { SCHOOL } from '../../data/school';
import { INTEL } from '../../data/school/intel';
import { imageUrl } from '../../assets/manifest';
import { calendarAt, DAYS, DAY_NAMES, SLOTS, timeOf } from '../../model/calendar';
import { constellationLayout } from '../../model/constellation';
import { dispositionBand, DISPOSITION_MAX, DISPOSITION_MIN } from '../../model/disposition';
import { ordinal, ROYALE_SIZE } from '../../model/royaleStub';
import { starStatus } from '../../model/school';
import { BAND_NAMES, intelName, studentName } from '../../model/schoolText';
import { MAX_RANK, pointsToNextRank, RANK_POINTS, rankOf, SOCIAL_STATS, SOCIAL_STAT_NAMES } from '../../model/socialStats';
import { StageView, StoryBox } from '../story/StoryViews';
import { Choice, ChoiceList } from '../ui/Choices';
import { MENU_TABS, type MenuTab } from './schoolStore';

type Props = { school: School };

/**
 * The story screen's layout: the stage on top, the message box below. The
 * menu button sits in the stage's corner, out of the way of the box.
 */
export const SchoolView = observer(({ school }: Props): JSX.Element => (
  <motion.div className={story.container} initial={{ opacity: 0 }} animate={{ opacity: school.store.leaving ? 0 : 1 }} transition={{ duration: 0.5 }}>
    <StageView player={school.player}>
      {school.store.menu === 'constellation' && !school.player.playing && <ConstellationSky school={school} />}
      {!school.player.playing && <MenuButton school={school} />}
    </StageView>
    <div className={`${story.menu} ${styles.box}`}>
      <div className={styles.boxContent}>
        <BoxContent school={school} />
      </div>
    </div>
  </motion.div>
));

/** Opens and closes the menu; shows the day and slot, the one thing worth a glance. */
const MenuButton = observer(({ school }: Props) => {
  const { now } = school;
  const open = school.store.menu !== null;
  return (
    <button className={`${styles.menuButton} ${open ? styles.active : ''}`} onClick={() => school.toggleMenu()} aria-label={open ? 'Close menu' : 'Menu'}>
      <span className={styles.menuWhen}>{DAY_NAMES[now.day].slice(0, 3)} {now.slot === 'morning' ? 'AM' : 'PM'}</span>
      <span className={styles.menuIcon}>{open ? '✕' : '☰'}</span>
    </button>
  );
});

/** What the message box shows, most pressing first. */
const BoxContent = observer(({ school }: Props) => {
  const { store } = school;
  if (school.player.playing) return <StoryBox player={school.player} />;
  if (store.menu) return <Menu school={school} tab={store.menu} />;
  if (store.friday?.stage === 'briefing') return <Briefing school={school} />;
  if (store.friday?.stage === 'results') return <RoyaleResults school={school} />;
  if (store.result) return <Result school={school} />;
  if (store.choosingPlace) return <PlaceList school={school} />;
  return <Here school={school} />;
});

// #region Building blocks: lines, styled like a story's (choices are `ui/Choices`)

const Lines = ({ lines, dim }: { lines: string[]; dim?: boolean }) => (
  <div className={`${styles.lines} ${dim ? styles.dimLines : ''}`}>
    {lines.map((line, i) => <div key={i}>{line}</div>)}
  </div>
);

// #endregion

/** "Go somewhere else…": every other place, with a ★ where a star is ready and the faces of who's there. */
const PlaceList = observer(({ school }: Props) => {
  const open = school.openLocations;
  return (
    <>
      <Lines lines={['Where to?']} dim />
      <ChoiceList>
        {Object.entries(SCHOOL.locations).filter(([id]) => id !== school.place).map(([id, location]) => {
          const isOpen = open.includes(id);
          const hasStar = isOpen && school.options(id).some((option) => option.kind === 'star');
          const faces = school.studentsAt(id).map((student) => <Face key={student} school={school} student={student} />);
          return (
            <Choice
              key={id}
              onPick={() => school.goTo(id)}
              onHover={school.hover}
              disabled={!isOpen}
              note={isOpen ? undefined : '(closed)'}
              aside={isOpen && faces.length > 0 ? faces : undefined}
            >
              {location.name}
              {hasStar && <span className={styles.starMark}> ★</span>}
            </Choice>
          );
        })}
        <Choice onPick={() => school.choosePlace(false)} onHover={school.hover}>Back</Choice>
      </ChoiceList>
    </>
  );
});

/** A student's face, ringed in the color of how they feel about the player. */
const Face = observer(({ school, student }: Props & { student: string }) => {
  const band = dispositionBand(school.state.disposition(student));
  const art = imageUrl(`characters/${student}`);
  const name = SCHOOL.students[student].name;
  return art
    ? <img className={`${styles.face} ${styles[band]}`} src={art} alt={name} title={`${name}: ${BAND_NAMES[band]}`} />
    : <span className={`${styles.faceName} ${styles[band]}`}>{name}</span>;
});

/** Where the player is: who's here, what can be done here, and the way to somewhere else. */
const Here = observer(({ school }: Props) => {
  const location = school.place;
  const here = school.studentsAt(location).map((student) => studentName(SCHOOL, student));
  const who = here.length === 0 ? 'Nobody else is here.' : `${here.join(' and ')} ${here.length === 1 ? 'is' : 'are'} here.`;
  const notice = school.store.notice;
  return (
    <>
      <Lines lines={[`${SCHOOL.locations[location].name}. ${who}`]} />
      {notice && notice.length > 0 && <Lines lines={notice.map(school.describe)} dim />}
      <ChoiceList>
        {school.options(location).map((option, i) => {
          const free = option.kind === 'activity' && SCHOOL.activities[option.activity].free;
          return (
            <Choice key={i} onPick={() => school.pick(option)} onHover={school.hover} highlight={option.kind === 'star'} note={free ? '(free)' : undefined}>
              {school.optionName(option)}
            </Choice>
          );
        })}
        <Choice onPick={() => school.choosePlace(true)} onHover={school.hover}>Go somewhere else…</Choice>
      </ChoiceList>
    </>
  );
});

/** What the slot's activity did, a gift for the student involved, and on to the next slot. */
const Result = observer(({ school }: Props) => {
  const result = school.store.result!;
  const gifts = Object.keys(school.state.inventory);
  const canGift = result.student && !result.giftGiven && gifts.length > 0;
  const lines = result.changes.length > 0 ? result.changes.map(school.describe) : ['Nothing much came of it.'];
  return (
    <>
      <Lines lines={[`${result.title}.`]} dim />
      <Lines lines={lines} />
      <ChoiceList>
        {canGift && gifts.map((item) => (
          <Choice key={item} onHover={school.hover} onPick={() => school.gift(item)} note={`×${school.state.items(item)}`}>
            Give {studentName(SCHOOL, result.student!)} the {SCHOOL.items[item].name.toLowerCase()}
          </Choice>
        ))}
        <Choice onHover={school.hover} onPick={() => school.continue()}>
          {result.usedSlot && school.now.lastOfWeek ? 'On to Friday' : 'Continue'}
        </Choice>
      </ChoiceList>
    </>
  );
});

/** Thursday night: everything the player learned about Friday's match. */
const Briefing = observer(({ school }: Props) => {
  const intel = school.state.intel;
  return (
    <>
      <Lines lines={['The night before the royale. What you know about Friday:']} dim />
      <Lines lines={intel.length === 0 ? ['Nothing. You go in blind.'] : intel.map((id) => intelName(SCHOOL, INTEL, id))} />
      <ChoiceList>
        <Choice onHover={school.hover} onPick={() => school.continue()}>To the royale</Choice>
      </ChoiceList>
    </>
  );
});

/** Friday's results. Made up by `stubRoyale` until the royale exists. */
const RoyaleResults = observer(({ school }: Props) => {
  const friday = school.store.friday;
  if (friday?.stage !== 'results') return null;
  const { result } = friday;
  return (
    <>
      <Lines lines={['Friday: the royale. (Placeholder results until the royale exists.)']} dim />
      <Lines lines={[
        `You placed ${ordinal(result.placement)} of ${ROYALE_SIZE}. ELO ${result.elo >= 0 ? '+' : ''}${result.elo}, now ${school.state.elo}. Gold +${result.gold}.`,
        ...result.history.map(({ student, event }) => `${studentName(SCHOOL, student)} won't forget: ${event}.`),
      ]} />
      <ChoiceList>
        <Choice onHover={school.hover} onPick={() => school.continue()}>On to week {school.now.week}</Choice>
      </ChoiceList>
    </>
  );
});

/** The constellation, drawn over the (empty) stage: lit, ready and dim stars around each student. */
const ConstellationSky = observer(({ school }: Props) => {
  const layout = React.useMemo(() => constellationLayout(SCHOOL), []);
  const at = new Map(layout.nodes.map((node) => [node.id, node]));
  const selected = school.store.selectedStar;
  const statusOf = (star: string) => starStatus(SCHOOL, star, school.state);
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
              {SCHOOL.students[node.id].name}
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
  let lines = ['The constellation. Tap a star: bright ones are lit, outlined ones are ready to play.'];
  if (id) {
    const star = SCHOOL.stars[id];
    const status = starStatus(SCHOOL, id, school.state);
    const where = status === 'lit' ? 'lit' : status === 'ready' ? 'ready to play' : 'not yet';
    lines = [`${status === 'dim' ? '???' : star.name}. ${studentName(SCHOOL, star.student)}: ${where}.`];
    if (status !== 'lit') lines.push(star.hint);
  }
  return <Lines lines={lines} />;
});

// #region The menu

const TAB_NAMES: Record<MenuTab, string> = { status: 'Status', constellation: '★ Stars', students: 'Students', settings: 'Settings' };

/** The menu in the message box: its tabs along the top, the open one, and the way back. */
const Menu = observer(({ school, tab }: Props & { tab: MenuTab }) => (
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
    {tab === 'settings' && <SettingsPanel school={school} />}
    <ChoiceList>
      <Choice onHover={school.hover} onPick={() => school.openMenu(null)}>Back</Choice>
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

/** Every student to pick from, then the picked one's disposition, moods, stars and history. */
const StudentProfile = observer(({ school }: Props) => {
  const { state } = school;
  const id = school.store.selectedStudent;
  return (
    <>
      <div className={styles.chips}>
        {Object.entries(SCHOOL.students).map(([student, def]) => {
          const band = dispositionBand(state.disposition(student));
          return (
            <button key={student} className={`${styles.chip} ${styles[band]} ${student === id ? styles.activeChip : ''}`} onClick={() => school.selectStudent(student)}>
              {def.name}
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
  const at = (disposition - DISPOSITION_MIN) / (DISPOSITION_MAX - DISPOSITION_MIN);
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return (
    <div className={styles.profile}>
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

const TEXT_SPEEDS = [{ name: 'Slow', value: 0.5 }, { name: 'Normal', value: 1 }, { name: 'Fast', value: 2 }];

/** Volume, text speed, FX and CRT settings. Changes apply straight away and are saved. */
const SettingsPanel = observer(({ school }: Props) => {
  const settings = school.session.settings;
  const update = (changes: Parameters<School['updateSettings']>[0]) => school.updateSettings(changes);
  return (
    <div className={styles.settings}>
      <label className={styles.settingRow}>
        <span>Volume</span>
        <input
          type="range" min={0} max={1} step={0.05} value={settings.volume}
          className={styles.slider}
          onChange={(e) => update({ volume: Number(e.target.value) })}
        />
        <span className={styles.note}>{Math.round(settings.volume * 100)}%</span>
      </label>
      <SettingChoices
        label="Text speed"
        options={TEXT_SPEEDS}
        value={settings.textSpeed}
        onPick={(textSpeed) => update({ textSpeed })}
      />
      <SettingChoices
        label="Effects"
        options={[{ name: 'High', value: 'high' as const }, { name: 'Low', value: 'low' as const }]}
        value={settings.fxQuality}
        onPick={(fxQuality) => update({ fxQuality })}
      />
      <SettingChoices
        label="Shake & flash"
        options={[{ name: 'On', value: false }, { name: 'Off', value: true }]}
        value={settings.reducedMotion}
        onPick={(reducedMotion) => update({ reducedMotion })}
      />
      <SettingChoices
        label="CRT screen"
        options={[{ name: 'On', value: true }, { name: 'Off', value: false }]}
        value={settings.crt}
        onPick={(crt) => update({ crt })}
      />
      <ChoiceList>
        <Choice onHover={school.hover} onPick={() => school.quitToMenu()}>Save and quit to the main menu</Choice>
      </ChoiceList>
    </div>
  );
});

const SettingChoices = <T,>({ label, options, value, onPick }: { label: string; options: { name: string; value: T }[]; value: T; onPick: (value: T) => void }) => (
  <div className={styles.settingRow}>
    <span>{label}</span>
    <span className={styles.segments}>
      {options.map((option) => (
        <button key={option.name} className={`${styles.segment} ${option.value === value ? styles.activeChip : ''}`} onClick={() => onPick(option.value)}>
          {option.name}
        </button>
      ))}
    </span>
  </div>
);
// #endregion
