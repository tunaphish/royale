import * as React from 'react';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './week.module.css';
import { WEEK_TEXT as T } from '../../data/week/text';
import type { WeekViewModel } from '../../model/week/view';
import { StoryBox, StageView } from '../story/StoryViews';
import { Choice, ChoiceList } from '../ui/Choices';
import { MenuButton, MenuTabs, SettingsTab } from '../ui/GameMenu';
import { HpBar } from '../ui/HpBar';
import { Lines } from '../ui/Lines';
import { RewardView } from '../ui/RewardView';
import { SceneFade } from '../ui/SceneFade';
import { MENU_TABS } from './weekStore';
import { WeekMap } from './weekMap';
import type { Week } from './Week';

/**
 * The duel week's React side. It reads the store, dumbly (the screen, the
 * menu, the view model from `model/week/view.ts`, every word filled in), and
 * calls the scene back. The stage, story box and menu are the shared ones (`scenes/story/`, `GameMenu`).
 */
type Props = { week: Week };
type ViewProps = Props & { view: WeekViewModel };

export const WeekView = observer(({ week }: Props): React.JSX.Element => {
  const { store } = week;
  const { view } = store;
  return (
    <SceneFade leaving={week.exit.leaving} className={story.container}>
      <StageView player={week.player}>
        {store.showingMap && view && <WeekMap week={week} map={view.map} />}
        {store.screen === 'cards' && store.menu === null && view && <Cards week={week} view={view} />}
        <RewardView rewards={week.rewards.store} gold={null} />
      </StageView>
      <div className={`${story.menu} ${styles.box}`}>
        <div className={styles.boxContent}>
          {view && <BoxContent week={week} view={view} />}
        </div>
      </div>
      {store.canPick && view && (
        <MenuButton open={store.menu !== null} when={view.when} onToggle={() => week.toggleMenu()} labels={T.menu} />
      )}
    </SceneFade>
  );
});

/** What the box shows: a story while one plays, the menu if it's open, else the screen's choices. */
const BoxContent = observer(({ week, view }: ViewProps) => {
  const { store } = week;
  if (store.screen === 'story') return <StoryBox player={week.player} />;
  if (store.menu) return <Menu week={week} view={view} />;
  switch (store.screen) {
    case 'boon':
      return (
        <>
          <Lines lines={[T.boon.title]} dim />
          <ChoiceList>
            {view.boons.map(({ id, label }) => <Choice key={id} onPick={() => week.pickBoon(id)}>{label}</Choice>)}
          </ChoiceList>
        </>
      );
    case 'pick':
      return (
        <>
          <Status view={view} />
          <Lines lines={[T.camp.where]} dim />
          <ChoiceList>
            {view.choices.map(({ id, label, note }) => <Choice key={id} onPick={() => week.pickCamp(id)} note={note}>{label}</Choice>)}
          </ChoiceList>
        </>
      );
    case 'camp':
      return view.preview ? (
        <>
          <Lines lines={[view.preview.title, ...view.preview.lines]} />
          <ChoiceList>
            <Choice onPick={() => week.join()}>{T.camp.join}</Choice>
            <Choice onPick={() => week.pickCamp(null)}>{T.camp.notNow}</Choice>
          </ChoiceList>
        </>
      ) : null;
    case 'reward':
      return (
        <>
          <Status view={view} />
          <Lines lines={[T.reward.title]} dim />
          <ChoiceList>
            {view.rewards.map(({ index, label, note, disabled }) => (
              <Choice key={`${index}-${label}`} onPick={() => week.claim(index)} note={note} disabled={disabled}>{label}</Choice>
            ))}
            <Choice onPick={() => week.leaveRewards()}>{T.reward.leave}</Choice>
          </ChoiceList>
        </>
      );
    case 'cards':
      return (
        <>
          <Lines lines={[T.reward.pick]} dim />
          <ChoiceList>
            {view.cards.map(({ id, name, kind }) => <Choice key={id} onPick={() => week.pickCard(id)} note={kind}>{name}</Choice>)}
            <Choice onPick={() => week.closeCards()}>{T.reward.back}</Choice>
          </ChoiceList>
        </>
      );
    case 'results':
      return (
        <>
          <Status view={view} />
          <Lines lines={[T.results.title, ...week.store.results]} />
          <ChoiceList>
            <Choice onPick={() => week.continueOn()}>{T.results.continue}</Choice>
          </ChoiceList>
        </>
      );
    case 'shop':
      return view.shop ? (
        <>
          <Lines lines={[view.shop.title]} dim />
          <ChoiceList>
            {view.shop.items.map(({ index, label, note, disabled }) => (
              <Choice key={`${index}-${label}`} onPick={() => week.buy(index)} note={note} disabled={disabled}>{label}</Choice>
            ))}
            <Choice onPick={() => week.leaveShop()}>{T.shop.leave}</Choice>
          </ChoiceList>
        </>
      ) : null;
    case 'over':
      return (
        <ChoiceList>
          <Choice onPick={() => week.finish()}>{T.over.menu}</Choice>
        </ChoiceList>
      );
    default:
      return null;
  }
});

/** HP, gold and who's waiting on Saturday. */
const Status = ({ view }: { view: WeekViewModel }) => (
  <div className={styles.status}>
    <HpBar label={T.hud.hp} value={view.hp} max={view.maxHp} />
    <div>{view.gold}</div>
    <div className={styles.dim}>{view.opponent}</div>
  </div>
);

/** The open technique offer as cards over the stage; the box lists them too, with Back. */
const Cards = ({ week, view }: ViewProps) => (
  <div className={styles.cards}>
    {view.cards.map(({ id, name, description, kind }) => (
      <button key={id} className={styles.card} onClick={() => week.pickCard(id)}>
        <span className={styles.cardName}>{name}</span>
        <span className={styles.cardKind}>{kind}</span>
        <span className={styles.cardText}>{description}</span>
      </button>
    ))}
  </div>
);

const Menu = observer(({ week, view }: ViewProps) => {
  const tab = week.store.menu!;
  return (
    <>
      <MenuTabs tabs={MENU_TABS} names={T.menu.tabs} current={tab} onPick={(id) => week.openMenu(id)} />
      {tab === 'build' && (
        <>
          <Status view={view} />
          <div className={styles.heading}>{T.menu.techniques}</div>
          {view.build.techniques.map(({ name, description, kind }) => (
            <div key={name} className={styles.entry}>{name} <span>({kind}) {description}</span></div>
          ))}
        </>
      )}
      {tab === 'bag' && (
        <>
          <div className={styles.heading}>{T.menu.relics}</div>
          {view.build.relics.length === 0 && <div className={styles.entry}><span>{T.menu.none}</span></div>}
          {view.build.relics.map(({ name, description }) => (
            <div key={name} className={styles.entry}>{name} <span>{description}</span></div>
          ))}
          <div className={styles.heading}>{view.build.potionsTitle}</div>
          <ChoiceList>
            {view.build.potions.map(({ index, label, description }) => (
              <Choice key={index} onPick={() => week.drink(index)} note={description}>{label}</Choice>
            ))}
          </ChoiceList>
        </>
      )}
      {tab === 'settings' && (
        <SettingsTab settings={week.session.settings} onChange={(changes) => week.updateSettings(changes)} quit={T.menu.quit} onQuit={() => week.quitToMenu()} />
      )}
    </>
  );
});
