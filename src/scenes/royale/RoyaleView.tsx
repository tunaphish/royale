import * as React from 'react';
import { motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './royale.module.css';
import { ROYALE_TEXT as T } from '../../data/royale/text';
import type { RoyaleViewModel } from '../../model/royale/view';
import { StoryBox, StageView } from '../story/StoryViews';
import { Choice, ChoiceList } from '../ui/Choices';
import { MapView } from './mapView';
import { RewardView } from '../ui/RewardView';
import type { Royale } from './Royale';

/**
 * The royale's React side. It reads the store, dumbly: the screen, the lines
 * and the view model (`model/royale/view.ts`), with every word already filled
 * in; it only calls the scene's methods back. The stage and the story box are
 * the shared story screen's.
 */
export type Props = { royale: Royale };
type ViewProps = Props & { view: RoyaleViewModel };

/** The story screen's layout: the place on the stage, the box below; the travel menu over both once the player leaves. */
export const RoyaleView = observer(({ royale }: Props): React.JSX.Element => {
  const { store } = royale;
  const { view } = store;
  return (
    <motion.div className={story.container} initial={{ opacity: 0 }} animate={{ opacity: store.leaving ? 0 : 1 }} transition={{ duration: 0.5 }}>
      <StageView player={royale.player}>
        <RewardView rewards={royale.rewards.store} />
      </StageView>
      <div className={`${story.menu} ${styles.box}`}>
        <div className={styles.boxContent}>
          {view && <BoxContent royale={royale} view={view} />}
        </div>
      </div>
      {store.screen === 'travel' && view && <Travel royale={royale} view={view} />}
    </motion.div>
  );
});

const Lines = ({ lines, dim }: { lines: string[]; dim?: boolean }) =>
  lines.length === 0 ? null : (
    <div className={`${styles.lines} ${dim ? styles.dimLines : ''}`}>
      {lines.map((line, i) => <div key={i}>{line}</div>)}
    </div>
  );

/** What the box shows, by screen. The travel menu covers it, so it shows the place's choices underneath. */
const BoxContent = observer(({ royale, view }: ViewProps) => {
  switch (royale.store.screen) {
    case 'story':
      return <StoryBox player={royale.player} />;
    case 'busy':
      return <Lines lines={royale.store.lines} dim />;
    case 'results':
      return <Results royale={royale} view={view} />;
    case 'fight':
      return <FightIntro royale={royale} view={view} />;
    case 'here':
    case 'travel':
      return <Here royale={royale} view={view} />;
  }
});

/** At a place, once everything has played out: what happened, the storylets left, leaving. */
const Here = observer(({ royale, view }: ViewProps) => {
  const { store } = royale;
  return (
    <>
      <Lines lines={store.lines} dim />
      <ChoiceList>
        {view.here.map(({ id, label }) => (
          <Choice key={id} onPick={() => royale.play(id)} onHover={() => royale.hover()} disabled={!store.canPick}>{label}</Choice>
        ))}
        <Choice onPick={() => royale.openTravel(true)} onHover={() => royale.hover()} disabled={!store.canPick}>{T.actions.leave}</Choice>
      </ChoiceList>
    </>
  );
});

/** Leaving: the map, the run's status and the player's things (a potion to drink), and the ways out. */
const Travel = observer(({ royale, view }: ViewProps) => {
  const { travel } = view;
  return (
    <div className={styles.travel}>
      <div className={styles.travelMap}>
        <MapView royale={royale} map={travel.map} />
      </div>
      <div className={styles.status}>
        <div className={styles.hpRow}>
          <span>{T.hud.hp}</span>
          <span className={styles.hpTrack}><span className={styles.hpFill} style={{ width: `${(travel.hp / travel.maxHp) * 100}%` }} /></span>
          <span>{travel.hp}/{travel.maxHp}</span>
        </div>
        <div>{travel.status}</div>
        {travel.bell && <div className={styles.dim}>{travel.bell}</div>}
        {travel.allDark && <div className={styles.dim}>{T.hud.allDark}</div>}
        {travel.inDark && <div className={styles.danger}>{T.hud.inDark}</div>}
      </div>
      <div className={styles.sectionTitle}>{T.travel.things}</div>
      <div className={styles.status}>
        <div>{travel.potions}</div>
        {travel.relics && <div>{travel.relics}</div>}
        {travel.finds && <div>{travel.finds}</div>}
      </div>
      {travel.canDrink && (
        <ChoiceList>
          <Choice onPick={() => royale.drinkPotion()} onHover={() => royale.hover()}>{T.actions.potion}</Choice>
        </ChoiceList>
      )}
      <Lines lines={royale.store.lines} dim />
      <div className={styles.sectionTitle}>{T.travel.title}</div>
      <ChoiceList>
        {travel.exits.map(({ id, label, note }) => (
          <Choice key={id} onPick={() => royale.go(id)} onHover={() => royale.hover()} note={note}>{label}</Choice>
        ))}
        <Choice onPick={() => royale.openTravel(false)} onHover={() => royale.hover()}>{T.actions.stay}</Choice>
      </ChoiceList>
    </div>
  );
});

/** A fight about to start: who, and who struck first. Tapping on goes into Battle. */
const FightIntro = observer(({ royale, view }: ViewProps) => (
  <>
    <Lines lines={royale.store.lines} dim />
    {view.fight && <Lines lines={[view.fight]} />}
    <ChoiceList>
      <Choice onPick={() => royale.fight()} onHover={() => royale.hover()}>{T.fight.start}</Choice>
    </ChoiceList>
  </>
));

/** The end, once its story has told it (`royale-results`): on to next week. */
const Results = observer(({ royale, view }: ViewProps) => {
  const { results } = view;
  if (!results) return null;
  return (
    <>
      <ChoiceList>
        <Choice onPick={() => royale.finish()} onHover={() => royale.hover()}>{results.next}</Choice>
      </ChoiceList>
    </>
  );
});
