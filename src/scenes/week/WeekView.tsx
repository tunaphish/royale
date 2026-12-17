import * as React from 'react';
import { observer } from 'mobx-react-lite';
import story from '../story/story.module.css';
import styles from './week.module.css';
import { WEEK_TEXT as T } from '../../data/week/text';
import type { WeekViewModel } from '../../model/week/view';
import { StoryBox, StageView } from '../story/StoryViews';
import { Choice, ChoiceList } from '../ui/Choices';
import { MenuTabs, SettingsTab } from '../ui/GameMenu';
import { Hud } from '../ui/Hud';
import { Lines } from '../ui/Lines';
import { RewardView } from '../ui/RewardView';
import { SceneFade } from '../ui/SceneFade';
import { MENU_TABS } from './weekStore';
import { Calendar } from './Calendar';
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
        {store.screen === 'cards' && store.menu === null && view && <Cards week={week} view={view} />}
        <RewardView rewards={week.rewards.store} gold={null} />
      </StageView>
      <div className={`${story.menu} ${styles.box}`}>
        <div className={styles.boxContent}>
          {view && <BoxContent week={week} view={view} />}
        </div>
        {view && <WeekHud week={week} view={view} />}
      </div>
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
    // the schedule sits in the same place on both: under its title, the list or the picked session below
    case 'pick':
      return (
        <>
          <Schedule week={week} view={view} />
          <Lines lines={[T.session.where]} dim />
          <ChoiceList>
            {view.choices.map(({ id, label, note }) => <Choice key={id} onPick={() => week.pickSession(id)} note={note}>{label}</Choice>)}
          </ChoiceList>
        </>
      );
    case 'session':
      return view.preview ? (
        <>
          <Schedule week={week} view={view} />
          <Lines lines={[view.preview.title, ...view.preview.lines]} />
          <ChoiceList>
            <Choice onPick={() => week.join()}>{T.session.join}</Choice>
            <Choice onPick={() => week.pickSession(null)}>{T.session.notNow}</Choice>
          </ChoiceList>
        </>
      ) : null;
    case 'reward':
      return (
        <>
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

/** The duel master's schedule under its title, at the top of the box. */
const Schedule = ({ week, view }: ViewProps) => (
  <>
    <Lines lines={[view.calendar.title]} dim />
    <Calendar week={week} calendar={view.calendar} />
  </>
);

/** The run's HUD (`ui/Hud`), on every screen of the week; the menu button is dimmed while it can't open (a story, leaving). */
const WeekHud = observer(({ week, view }: ViewProps) => (
  <Hud
    hp={{ label: T.hud.hp, value: view.hp, max: view.maxHp }}
    gold={view.gold}
    when={view.when}
    menu={{ open: week.store.menu !== null, onToggle: () => week.toggleMenu(), labels: T.menu, disabled: !week.store.canPick }}
  />
));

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
          <div className={`${styles.entry} ${styles.dim}`}>{view.opponent}</div>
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
