import * as React from 'react';
import { motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './school.module.css';
import { DAY_NAMES } from '../../model/calendar';
import { SCHOOL_TEXT } from '../../data/school/text';
import { StageView, StoryBox } from '../story/StoryViews';
import { ConstellationSky, Menu } from './menuViews';
import { Briefing, CampusMap, Here, MapBox, Meeting, RewardOverlay } from './placeViews';
import { CARD_MS, type Card } from './schoolStore';
import type { Props } from './viewParts';

/**
 * The story screen's layout: the stage on top, the message box below. The
 * menu button sits in the screen's bottom-right corner, under the thumb.
 * A transition card covers both while it plays.
 */
export const SchoolView = observer(({ school }: Props): React.JSX.Element => {
  const { store } = school;
  const { screen } = store;
  return (
    <motion.div className={`${story.container} ${styles.screen}`} initial={{ opacity: 0 }} animate={{ opacity: store.leaving ? 0 : 1 }} transition={{ duration: 0.5 }}>
      <StageView player={school.player}>
        {screen.kind === 'map' && !store.menu && <CampusMap school={school} />}
        {store.menu === 'constellation' && !store.inStory && <ConstellationSky school={school} />}
        <RewardOverlay school={school} />
      </StageView>
      <div className={`${story.menu} ${styles.box}`}>
        <div className={styles.boxContent}>
          <BoxContent school={school} />
        </div>
      </div>
      {!store.menuLocked && <MenuButton school={school} />}
      {screen.kind === 'card' && <TransitionCard key={`${screen.card.title ?? ''}${screen.card.text}${school.state.calendar.time}`} card={screen.card} />}
    </motion.div>
  );
});

/** Opens and closes the menu (tap it again to close); shows the day, the one thing worth a glance. */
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

/**
 * A transition card over the whole screen: fades in, holds so it can be
 * read, and fades out, all in `CARD_MS`. It takes no input; the scene moves
 * on when it's done.
 */
const TransitionCard = ({ card }: { card: Card }) => (
  <motion.div
    className={styles.card}
    initial={{ opacity: 0 }}
    animate={{ opacity: [0, 1, 1, 0] }}
    transition={{ duration: CARD_MS / 1000, times: [0, 0.25, 0.75, 1], ease: 'easeInOut' }}
  >
    {card.title && <span className={styles.cardTitle}>{card.title}</span>}
    <span className={styles.cardText}>{card.text}</span>
  </motion.div>
);

/** What the message box shows: the story while one plays, else the menu if it's open, else the screen. */
const BoxContent = observer(({ school }: Props) => {
  const { store } = school;
  const { screen } = store;
  if (screen.kind === 'scene') return <StoryBox player={school.player} />;
  if (store.menu) return <Menu school={school} tab={store.menu} />;
  switch (screen.kind) {
    case 'map':
      return <MapBox school={school} picked={screen.picked} />;
    case 'here':
      return <Here school={school} notice={screen.notice} />;
    case 'meeting':
      return <Meeting school={school} meeting={screen.meeting} step={screen.step} />;
    case 'friday':
      return <Briefing school={school} />;
    case 'card':
      return null;
  }
});
