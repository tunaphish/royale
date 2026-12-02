import * as React from 'react';
import { motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './school.module.css';
import { DAY_NAMES } from '../../model/calendar';
import { StageView, StoryBox } from '../story/StoryViews';
import { ConstellationSky, Menu } from './menuViews';
import { Beats, Briefing, Here, Meeting, PlaceList, RewardOverlay, RoyaleResults } from './placeViews';
import type { Props } from './viewParts';

/**
 * The story screen's layout: the stage on top, the message box below. The
 * menu button sits in the stage's corner, out of the way of the box.
 */
export const SchoolView = observer(({ school }: Props): React.JSX.Element => (
  <motion.div className={story.container} initial={{ opacity: 0 }} animate={{ opacity: school.store.leaving ? 0 : 1 }} transition={{ duration: 0.5 }}>
    <StageView player={school.player}>
      {school.store.menu === 'constellation' && !school.player.playing && <ConstellationSky school={school} />}
      {!school.player.playing && <MenuButton school={school} />}
      <RewardOverlay school={school} />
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
  if (store.beats) return <Beats school={school} />;
  if (store.meeting) return <Meeting school={school} />;
  if (store.choosingPlace) return <PlaceList school={school} />;
  return <Here school={school} />;
});

