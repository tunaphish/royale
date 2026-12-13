import * as React from 'react';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './royale.module.css';
import { ROYALE_TEXT as T } from '../../data/royale/text';
import type { RoyaleViewModel } from '../../model/royale/view';
import { StoryBox, StageView } from '../story/StoryViews';
import { Choice, ChoiceList } from '../ui/Choices';
import { MenuButton, MenuTabs, SettingsTab } from '../ui/GameMenu';
import { HpBar } from '../ui/HpBar';
import { Lines } from '../ui/Lines';
import { RewardView } from '../ui/RewardView';
import { SceneFade } from '../ui/SceneFade';
import { MapView } from './mapView';
import { MENU_TABS } from './royaleStore';
import type { Royale } from './Royale';

/**
 * The royale's React side. It reads the store, dumbly: the screen, the menu
 * and the view model (`model/royale/view.ts`), with every word already filled
 * in; it only calls the scene's methods back. The stage, the story box, the
 * menu and the map are the ones School uses.
 */
export type Props = { royale: Royale };
type ViewProps = Props & { view: RoyaleViewModel };

/** The story screen's layout: the place on the stage (the map over it on the Run tab), the box below, the menu button in the corner. */
export const RoyaleView = observer(({ royale }: Props): React.JSX.Element => {
  const { store } = royale;
  const { view } = store;
  return (
    <SceneFade leaving={royale.exit.leaving} className={story.container}>
      <StageView player={royale.player}>
        {store.showingMap && view && <MapView royale={royale} map={view.run.map} />}
        {/* while the menu is open, the corner shows the gold (the pop-up takes its place when it changes) */}
        <RewardView rewards={royale.rewards.store} gold={store.menu ? royale.state.gold : null} />
      </StageView>
      <div className={`${story.menu} ${styles.box}`}>
        <div className={styles.boxContent}>
          {view && <BoxContent royale={royale} view={view} />}
        </div>
      </div>
      {store.canPick && view && (
        <MenuButton open={store.menu !== null} when={view.menuWhen} onToggle={() => royale.toggleMenu()} labels={T.menu} />
      )}
    </SceneFade>
  );
});

/** What the box shows, by screen: a story while one is in it, else the menu if it's open, else what's left here. */
const BoxContent = observer(({ royale, view }: ViewProps) => {
  const { store } = royale;
  if (store.talking) return <StoryBox player={royale.player} />;
  switch (store.screen) {
    case 'busy':
      return null;
    case 'results':
      return <Results royale={royale} view={view} />;
    default:
      return store.menu ? <Menu royale={royale} view={view} /> : <Here royale={royale} view={view} />;
  }
});

/** At a place, once everything has played out: the storylets left, and leaving. */
const Here = observer(({ royale, view }: ViewProps) => {
  const { store } = royale;
  return (
    <ChoiceList>
      {view.here.map(({ id, label }) => (
        <Choice key={id} onPick={() => royale.play(id)} disabled={!store.canPick}>{label}</Choice>
      ))}
      <Choice onPick={() => royale.leavePlace()} disabled={!store.canPick}>{T.actions.leave}</Choice>
    </ChoiceList>
  );
});

/** The menu in the box, the same as School's: its tabs along the top and the open one. The menu button closes it. */
const Menu = observer(({ royale, view }: ViewProps) => {
  const tab = royale.store.menu!;
  return (
    <>
      <MenuTabs tabs={MENU_TABS} names={T.menu.tabs} current={tab} onPick={(id) => royale.openMenu(id)} />
      {tab === 'run' && <RunTab royale={royale} view={view} />}
      {tab === 'bag' && <BagTab royale={royale} view={view} />}
      {tab === 'settings' && (
        <SettingsTab settings={royale.session.settings} onChange={(changes) => royale.updateSettings(changes)} quit={T.menu.quit} onQuit={() => royale.quitToMenu()} />
      )}
    </>
  );
});

/** How the player is, the bell, and the ways out (the map over the stage shows them too). */
const RunTab = observer(({ royale, view }: ViewProps) => {
  const { run } = view;
  return (
    <>
      <div className={styles.status}>
        <HpBar label={T.hud.hp} value={run.hp} max={run.maxHp} />
        <div>{run.status}</div>
        {run.bell && <div className={styles.dim}>{run.bell}</div>}
        {run.allDark && <div className={styles.dim}>{T.hud.allDark}</div>}
        {run.inDark && <div className={styles.danger}>{T.hud.inDark}</div>}
      </div>
      <Lines lines={[T.travel.title]} dim />
      <ChoiceList>
        {run.exits.map(({ id, label, note }) => (
          <Choice key={id} onPick={() => royale.pickPlace(id)} note={note}>{label}</Choice>
        ))}
        <Choice onPick={() => royale.openMenu(null)}>{T.actions.stay}</Choice>
      </ChoiceList>
    </>
  );
});

/** The player's things: potions (one to drink), relics, finds. */
const BagTab = observer(({ royale, view }: ViewProps) => {
  const { bag } = view;
  return (
    <>
      <Lines lines={[bag.potions, ...(bag.relics ? [bag.relics] : []), ...(bag.finds ? [bag.finds] : [])]} />
      {bag.canDrink && (
        <ChoiceList>
          <Choice onPick={() => royale.drinkPotion()}>{T.actions.potion}</Choice>
        </ChoiceList>
      )}
    </>
  );
});

/** The end, once its story has told it (`royale-results`): on to next week. */
const Results = observer(({ royale, view }: ViewProps) => {
  const { results } = view;
  if (!results) return null;
  return (
    <ChoiceList>
      <Choice onPick={() => royale.finish()}>{results.next}</Choice>
    </ChoiceList>
  );
});
