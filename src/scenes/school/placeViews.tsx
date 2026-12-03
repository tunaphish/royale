import * as React from 'react';
import { observer } from 'mobx-react-lite';
import { AnimatePresence, motion } from 'framer-motion';
import styles from './school.module.css';
import { SCHOOL } from '../../data/school';
import { SCHOOL_TEXT as T } from '../../data/school/text';
import { studentName } from '../../model/schoolText';
import { Choice, ChoiceList } from '../ui/Choices';
import { Face, Lines, type Props } from './viewParts';

/**
 * The box outside the menu and stories: the places to pick on the map, and
 * what can be done at a place. Everything said in the box (greetings, a
 * place's description, the briefing) is a story, played in the `StoryBox`.
 */

/**
 * The campus map, over the (empty) stage: a marker for each place on it,
 * with the faces of who's there. Picking one moves the map to it and
 * highlights it, while its description story asks "Go here?".
 */
export const CampusMap = observer(({ school }: Props) => {
  const { screen } = school.store;
  const picked = screen.kind === 'map' ? screen.picked : undefined;
  const open = school.openLocations;
  const spot = picked ? SCHOOL.locations[picked].map : undefined;
  // the picked place moves to the middle, closer. Always the same shape of transform: animating to
  // 'none' makes framer-motion end at scale(0), and the map would vanish.
  const [zoom, x, y] = spot ? [MAP_ZOOM, (0.5 - spot[0]) * 100, (0.5 - spot[1]) * 100] : [1, 0, 0];
  const transform = `scale(${zoom}) translate(${x}%, ${y}%)`;
  return (
    <div className={styles.map}>
      <motion.div className={styles.mapWorld} animate={{ transform }} transition={{ duration: 0.6, ease: 'easeInOut' }}>
        <svg className={styles.mapArt} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d="M8 18 Q30 8 52 14 T94 10 L96 92 Q60 98 30 92 T4 94 Z" className={styles.mapGround} />
          <path d="M30 30 Q42 42 55 52 T45 82 M55 52 Q66 38 75 22 M55 52 Q70 64 82 78 M30 30 Q24 46 22 62" className={styles.mapPath} />
          <path d="M70 6 Q74 40 92 56" className={styles.mapRiver} />
        </svg>
        {Object.entries(SCHOOL.locations).map(([id, location]) => {
          if (!location.map) return null;
          const isOpen = open.includes(id);
          const [x, y] = location.map;
          return (
            <button
              key={id}
              className={`${styles.mapSpot} ${picked === id ? styles.mapPicked : ''} ${isOpen ? '' : styles.mapClosed}`}
              style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
              onClick={() => school.pickPlace(id)}
              disabled={!isOpen}
            >
              <span className={styles.mapMarker} />
              <span className={styles.mapLabel}>{location.name}</span>
              {isOpen && (
                <span className={styles.mapFaces}>
                  {school.studentsAt(id).map((student) => <Face key={student} school={school} student={student} />)}
                </span>
              )}
            </button>
          );
        })}
      </motion.div>
    </div>
  );
});

/** How far the map zooms in on a picked place. */
const MAP_ZOOM = 1.8;

/** The box on the map: every place to pick (no faces: the map shows who's where). */
export const MapBox = observer(({ school }: Props) => {
  const open = school.openLocations;
  return (
    <>
      <Lines lines={[T.map.whereTo]} dim />
      <ChoiceList>
        {Object.entries(SCHOOL.locations).filter(([, location]) => location.map).map(([id, location]) => {
          const isOpen = open.includes(id);
          return (
            <Choice key={id} onPick={() => school.pickPlace(id)} onHover={() => school.hover()} disabled={!isOpen} note={isOpen ? undefined : T.place.closed}>
              {location.name}
            </Choice>
          );
        })}
      </ChoiceList>
    </>
  );
});

/**
 * Where the player is: who's here and what they're doing, what can be done
 * here, and the way to somewhere else. Whether a student's star is ready only
 * shows in the star's scene.
 */
export const Here = observer(({ school }: Props) => {
  const location = school.place;
  const options = school.options(location);
  const lines = [SCHOOL.locations[location].name + '.'];
  for (const option of options) {
    if (option.kind !== 'hangout') continue;
    const name = studentName(option.student);
    const role = SCHOOL.students[option.student].role;
    lines.push(T.place.isHere(name, role));
  }
  if (lines.length === 1) lines.push(T.place.nobodyHere);
  return (
    <>
      <Lines lines={lines} />
      <ChoiceList>
        {options.map((option, i) => {
          const free = option.kind === 'activity' && SCHOOL.activities[option.activity].free;
          return (
            <Choice key={i} onPick={() => school.pick(option)} onHover={() => school.hover()} note={free ? T.place.free : undefined}>
              {school.optionName(option)}
            </Choice>
          );
        })}
        <Choice onPick={() => school.toMap()} onHover={() => school.hover()}>{T.place.goElsewhere}</Choice>
      </ChoiceList>
    </>
  );
});

/**
 * Rewards over the stage: the gold pop-up in the top-left corner, and the
 * stat banner. While the menu is open, the corner shows the player's gold in
 * the same box (the pop-up takes its place when gold changes).
 */
export const RewardOverlay = observer(({ school }: Props) => {
  const { goldPop, banners } = school.rewards.store;
  const banner = banners[0];
  const showGold = !goldPop && school.store.menu !== null && !school.store.menuLocked;
  return (
    <>
      <AnimatePresence>
        {showGold && (
          <motion.div
            key="gold"
            className={styles.goldPop}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
          >
            <span className={styles.goldPopAmount}>{school.state.gold}g</span>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {goldPop && (
          <motion.div
            key={goldPop.id}
            className={styles.goldPop}
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
          >
            <span className={styles.goldPopAmount}>{goldPop.amount >= 0 ? '+' : ''}{goldPop.amount}g</span>
            <span className={styles.goldPopTotal}>{goldPop.total}g</span>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.id}
            className={styles.banner}
            initial={{ opacity: 0, x: '-110%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '40%' }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          >
            <span className={styles.bannerText}>{banner.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});
