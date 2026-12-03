import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './school.module.css';
import { DAY_NAMES, daysUntilRoyale } from '../../model/calendar';
import { SCHOOL_TEXT } from '../../data/school/text';
import { StageView, StoryBox } from '../story/StoryViews';
import { ConstellationSky, Menu } from './menuViews';
import { Briefing, Here, Meeting, PlaceList, RewardOverlay } from './placeViews';
import { Choice, ChoiceList } from '../ui/Choices';
import type { Props } from './viewParts';

/**
 * The story screen's layout: the stage on top, the message box below. The
 * menu button sits in the stage's corner, out of the way of the box.
 */
export const SchoolView = observer(({ school }: Props): React.JSX.Element => (
  <motion.div className={story.container} initial={{ opacity: 0 }} animate={{ opacity: school.store.leaving ? 0 : 1 }} transition={{ duration: 0.5 }}>
    <StageView player={school.player}>
      {school.store.menu === 'constellation' && !school.store.inStory && <ConstellationSky school={school} />}
      {!school.store.menuLocked && <MenuButton school={school} />}
      <RewardOverlay school={school} />
      <AnimatePresence>{school.store.screen.kind === 'day' && <DayCard school={school} />}</AnimatePresence>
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
    <button className={`${styles.menuButton} ${open ? styles.active : ''}`} onClick={() => school.toggleMenu()} aria-label={open ? SCHOOL_TEXT.menu.close : SCHOOL_TEXT.menu.open}>
      <span className={styles.menuWhen}>{DAY_NAMES[now.day].slice(0, 3)}</span>
      <span className={styles.menuIcon}>{open ? '✕' : '☰'}</span>
    </button>
  );
});

/** The card between days, over the stage: the day, and how long until the royale. Tapping it moves on. */
const DayCard = observer(({ school }: Props) => (
  <motion.div
    className={styles.dayCard}
    onClick={() => school.startDay()}
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.4 }}
  >
    <span className={styles.dayCardDay}>{DAY_NAMES[school.now.day]}</span>
    <span className={styles.dayCardCount}>{SCHOOL_TEXT.day.untilRoyale(daysUntilRoyale(school.state.calendar.time))}</span>
  </motion.div>
));

/** What the message box shows: the story while one plays, else the menu if it's open, else the screen. */
const BoxContent = observer(({ school }: Props) => {
  const { store } = school;
  const { screen } = store;
  if (screen.kind === 'scene') return <StoryBox player={school.player} />;
  if (store.menu) return <Menu school={school} tab={store.menu} />;
  switch (screen.kind) {
    case 'day':
      return (
        <ChoiceList>
          <Choice onHover={() => school.hover()} onPick={() => school.startDay()}>{SCHOOL_TEXT.continue}</Choice>
        </ChoiceList>
      );
    case 'here':
      return <Here school={school} notice={screen.notice} />;
    case 'places':
      return <PlaceList school={school} />;
    case 'meeting':
      return <Meeting school={school} meeting={screen.meeting} />;
    case 'friday':
      return <Briefing school={school} />;
  }
});

