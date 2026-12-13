import * as React from 'react';
import { MenuButton as GameMenuButton } from '../ui/GameMenu';
import { SceneFade } from '../ui/SceneFade';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './school.module.css';
import { DAY_NAMES } from '../../model/calendar';
import { SCHOOL_TEXT } from '../../data/school/text';
import { CardView, StageView, StoryBox } from '../story/StoryViews';
import { ConstellationSky, Menu } from './menuViews';
import { CampusMap, Here, MapBox, RewardOverlay } from './placeViews';
import type { Props } from './viewParts';

/**
 * The story screen's layout: the stage on top, the message box below. The
 * menu button sits in the screen's bottom-right corner, under the thumb.
 * A transition card (`CardView`) covers both while it plays.
 */
export const SchoolView = observer(({ school }: Props): React.JSX.Element => {
  const { store } = school;
  const { screen } = store;
  return (
    <SceneFade leaving={school.exit.leaving} className={`${story.container} ${styles.screen}`}>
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
      <CardView player={school.player} />
    </SceneFade>
  );
});

/** Opens and closes the menu (tap it again to close); shows the day, the one thing worth a glance. */
const MenuButton = observer(({ school }: Props) => (
  <GameMenuButton
    open={school.store.menu !== null}
    when={DAY_NAMES[school.now.day].slice(0, 3)}
    onToggle={() => school.toggleMenu()}
    labels={SCHOOL_TEXT.menu}
  />
));

/**
 * What the message box shows: a story while one is in it (a scene, a
 * greeting, a place's description, the briefing), else the menu if it's
 * open, else the places on the map, or what can be done here.
 */
const BoxContent = observer(({ school }: Props) => {
  const { store } = school;
  const { screen } = store;
  if (store.talking) return <StoryBox player={school.player} />;
  if (store.menu) return <Menu school={school} tab={store.menu} />;
  if (screen.kind === 'map') return <MapBox school={school} />;
  if (screen.kind === 'here') return <Here school={school} />;
  return null;
});
