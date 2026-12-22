import * as React from 'react';
import { observer } from 'mobx-react-lite';
import { AnimatePresence, motion } from 'framer-motion';
import story from '../story/story.module.css';
import styles from './week.module.css';
import hud from '../ui/hud.module.css';
import { WEEK_TEXT as T } from '../../data/week/text';
import type { LoadoutSlot } from '../../model/week/run';
import type { OwnedStanceView, SlotPromptView, WeekViewModel } from '../../model/week/view';
import { StoryBox, StageView } from '../story/StoryViews';
import { Choice, ChoiceList } from '../ui/Choices';
import { MenuTabs, SettingsTab } from '../ui/GameMenu';
import { Hud } from '../ui/Hud';
import { Lines } from '../ui/Lines';
import { SceneFade } from '../ui/SceneFade';
import { MENU_TABS } from './weekStore';
import { Calendar } from './Calendar';
import type { Week } from './Week';

/**
 * The duel week's React side. It reads the store, dumbly (the screen, the
 * menu, the view model from `model/week/view.ts`, every word filled in), and
 * calls the scene back. Over the stage: the calendar in the top right corner,
 * and modals (the schedule, the spoils, technique cards); in the box, only
 * stories and the screen's choices; along the bottom, the HUD. Between slots
 * everything but the corner's calendar fades out (`shifting`).
 */
type Props = { week: Week };
type ViewProps = Props & { view: WeekViewModel };

export const WeekView = observer(({ week }: Props): React.JSX.Element => {
  const { store } = week;
  const { view } = store;
  const hidden = store.shifting ? styles.shifted : '';
  // choices all show at once: what one costs can't be below the fold
  const choosing = store.screen === 'infirmary' || (store.screen === 'story' && week.player.store.choices !== null);
  return (
    <SceneFade leaving={week.exit.leaving} className={`${story.container} ${choosing && store.menu === null ? styles.choosing : ''}`}>
      <StageView player={week.player}>
        <div className={`${styles.overStage} ${hidden}`}>
          {view && (store.screen === 'pick' || store.calendarOpen) && <ScheduleModal week={week} view={view} />}
          {view && store.screen === 'reward' && store.menu === null && <SpoilsModal week={week} view={view} />}
          {view && store.screen === 'stance' && <StanceCards week={week} view={view} />}
          {view && store.cards && !store.prompt && <Cards week={week} view={view} />}
          {view?.prompt && <SlotModal week={week} view={view} prompt={view.prompt} />}
          <Popups week={week} />
        </div>
        <CornerCalendar week={week} />
      </StageView>
      <div className={`${story.menu} ${styles.box} ${hidden}`}>
        <div className={styles.boxContent}>
          {view && <BoxContent week={week} view={view} />}
        </div>
        {view && <WeekHud week={week} view={view} />}
      </div>
    </SceneFade>
  );
});

/** What the box shows: a story while one plays, the menu if it's open, else the screen's choices. Modals over the stage hold the rest. */
const BoxContent = observer(({ week, view }: ViewProps) => {
  const { store } = week;
  if (store.screen === 'story') return <StoryBox player={week.player} />;
  if (store.menu) return <Menu week={week} view={view} />;
  switch (store.screen) {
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
    case 'infirmary':
      return (
        <ChoiceList>
          {view.infirmary.map(({ id, label, detail, disabled }) => (
            <Choice key={id} onPick={() => week.visitInfirmary(id)} detail={detail} disabled={disabled}>{label}</Choice>
          ))}
        </ChoiceList>
      );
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

/** The day and slot in the top right corner. It turns (Persona-style) when the slot changes; tap it for the schedule. */
const CornerCalendar = observer(({ week }: Props) => {
  const { chip, shifting } = week.store;
  if (!chip) return null;
  const [day, ...rest] = chip.split(' ');
  return (
    <button className={`${styles.chip} ${shifting ? styles.chipShifting : ''}`} onClick={() => week.toggleCalendar()} aria-label={T.calendar.open}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={chip}
          className={styles.chipText}
          initial={{ opacity: 0, y: -28, rotateX: 90, scale: 1.3 }}
          animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
          exit={{ opacity: 0, y: 28, rotateX: -90, scale: 0.8 }}
          transition={{ duration: 0.45, ease: [0.2, 0.9, 0.3, 1.2] }}
        >
          <span className={styles.chipDay}>{day}</span>
          {rest.length > 0 && <span className={styles.chipSlot}>{rest.join(' ')}</span>}
        </motion.span>
      </AnimatePresence>
    </button>
  );
});

/** The duel master's schedule in its own modal: Join while picking a session, Next to go on to the slot that's next, else Close. */
const ScheduleModal = observer(({ week, view }: ViewProps) => {
  const picking = week.store.screen === 'pick';
  return (
    <div className={styles.modalBackdrop}>
      <div className={`${styles.modal} ${styles.scheduleModal}`}>
        <div className={styles.modalTitle}>{view.calendar.title}</div>
        <Calendar week={week} calendar={view.calendar} picking={picking} />
        <div className={styles.modalActions}>
          {picking && view.calendar.canGo ? (
            <button className={styles.primary} onClick={() => week.goOn()}>{T.calendar.next}</button>
          ) : picking ? (
            <button className={styles.primary} disabled={!view.calendar.canJoin} onClick={() => week.join()}>{T.calendar.join}</button>
          ) : (
            <button className={styles.secondary} onClick={() => week.toggleCalendar()}>{T.calendar.close}</button>
          )}
        </div>
      </div>
    </div>
  );
});

/** A won fight's spoils, in a modal over the stage: tap each to take it; Move on leaves the rest. */
const SpoilsModal = ({ week, view }: ViewProps) => (
  <div className={styles.modalBackdrop}>
    <div className={styles.modal}>
      <div className={styles.modalTitle}>{T.reward.title}</div>
      <div className={styles.spoils}>
        {view.rewards.map(({ index, icon, label, note, disabled }) => (
          <button key={`${index}-${label}`} className={styles.spoil} disabled={disabled} onClick={() => week.claim(index)}>
            <span className={styles.spoilIcon}>{icon}</span>
            <span className={styles.spoilText}>
              <span>{label}</span>
              {note && <span className={styles.spoilNote}>{note}</span>}
            </span>
          </button>
        ))}
      </div>
      <div className={styles.modalActions}>
        <button className={styles.secondary} onClick={() => week.leaveRewards()}>{T.reward.leave}</button>
      </div>
    </div>
  </div>
);

/** A card pulled down over the stage: a name and what it does. */
const Card = ({ index, name, description, injury, onPick, children }: { index: number; name: string; description: string; injury?: boolean; onPick: () => void; children?: React.ReactNode }) => (
  <motion.button
    className={`${styles.card} ${injury ? styles.cardInjury : ''}`}
    onClick={onPick}
    initial={{ y: '-120vh', rotate: (index - 1) * 6 }}
    animate={{ y: 0, rotate: 0 }}
    transition={{ type: 'spring', stiffness: 170, damping: 18, delay: index * 0.08 }}
  >
    <span className={styles.cardName}>{name}</span>
    <span className={styles.cardText}>{description}</span>
    {children}
  </motion.button>
);

/** Named stances: one to take, midweek's with the action that comes in it. */
const StanceCards = ({ week, view }: ViewProps) => (
  <div className={styles.cardsBackdrop}>
    <div className={styles.cards}>
      {view.stanceCards.map(({ id, name, description, action }, i) => (
        <Card key={id} index={i} name={name} description={description} onPick={() => week.pickStance(id)}>
          {action && <span className={styles.cardTake}>{action}</span>}
        </Card>
      ))}
    </div>
  </div>
);

/** Technique cards pulled down over the stage: pick one (Back to the spoils, or Skip an event's), or take the one given. */
const Cards = observer(({ week, view }: ViewProps) => {
  const mode = week.store.cards?.mode;
  return (
    <div className={styles.cardsBackdrop}>
      <div className={styles.cards}>
        {view.cards.map(({ id, name, description, injury }, i) => (
          <Card key={`${i}-${id}`} index={i} name={name} description={description} injury={injury} onPick={() => week.pickCard(id)}>
            {mode === 'given' && <span className={styles.cardTake}>{T.reward.take}</span>}
          </Card>
        ))}
      </div>
      {mode !== 'given' && (
        <button className={styles.secondary} onClick={() => week.backFromCards()}>{mode === 'reward' ? T.reward.back : T.reward.skip}</button>
      )}
    </div>
  );
});

/** Numbers floating up over the stage: a hurt or a heal, as in a fight. */
const Popups = observer(({ week }: Props) => (
  <AnimatePresence>
    {week.store.popups.map(({ id, text, kind }) => (
      <motion.div
        key={id}
        className={`${styles.popup} ${kind === 'hurt' ? styles.popupHurt : styles.popupHeal}`}
        initial={{ opacity: 0, y: 10, scale: 0.6 }}
        animate={{ opacity: 1, y: -30, scale: 1.2 }}
        exit={{ opacity: 0, y: -60 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      >
        {text}
      </motion.div>
    ))}
  </AnimatePresence>
));

/** The run's HUD (`ui/Hud`), on every screen of the week: relics, HP, gold, potions (drunk from their tooltips on the player's move), the menu. */
const WeekHud = observer(({ week, view }: ViewProps) => {
  const { store } = week;
  return (
    <Hud
      hp={{ label: T.hud.hp, value: view.hp, max: view.maxHp }}
      bag={view.bag}
      hpKey={String(store.hpCount)}
      hpClassName={store.hpFlash === 'hurt' ? hud.hurt : store.hpFlash === 'heal' ? hud.heal : undefined}
      goldKey={store.goldCount || undefined}
      fresh={store.fresh}
      onDrink={store.canPick ? (index) => week.drink(index) : undefined}
      drinkLabel={T.hud.drink}
      menu={{ open: store.menu !== null, onToggle: () => week.toggleMenu(), labels: T.menu, disabled: !store.canPick }}
    />
  );
});

const Menu = observer(({ week, view }: ViewProps) => {
  const tab = week.store.menu!;
  return (
    <>
      <MenuTabs tabs={MENU_TABS} names={T.menu.tabs} current={tab} onPick={(id) => week.openMenu(id)} />
      {tab === 'stances' && <StancesTab week={week} view={view} />}
      {tab === 'settings' && (
        <SettingsTab settings={week.session.settings} onChange={(changes) => week.updateSettings(changes)} quit={T.menu.quit} onQuit={() => week.quitToMenu()} />
      )}
    </>
  );
});

/** Each kind of action's color, and each stance's, as in a fight. */
const KIND_COLORS = { attack: styles.kindAttack, defense: styles.kindDefense, magic: styles.kindMagic, technique: styles.kindTechnique };
const STANCE_COLORS = [styles.stance1, styles.stance2, styles.stance3];

/** The color of each stance owned, by its index in the run's: the equipped ones' as in a fight, by where they are; none for the rest. */
const stanceColor = (view: WeekViewModel, index: number): string =>
  STANCE_COLORS[view.loadout.equipped.findIndex((s) => s.index === index)] ?? styles.stanceBenched;

type StanceGridProps = {
  view: WeekViewModel;
  stances: OwnedStanceView[];
  /** The stance or slot lit gold. */
  held: { stance: number; slot: number | null } | null;
  onSlot: (at: LoadoutSlot) => void;
  /** Tapping a stance's name; left out, it's only a name. */
  onName?: (stance: number) => void;
  /** Only these can be tapped, the rest dimmed; all if left out. */
  eligible?: LoadoutSlot[];
};

/** Stances side by side, each its slots two by two, where they are in a fight; an injury shows over what it's in. */
const StanceGrid = ({ view, stances, held, onSlot, onName, eligible }: StanceGridProps) => (
  <div className={styles.stances}>
    {stances.map(({ index, name, slots }) => (
      <div key={index} className={`${styles.stance} ${stanceColor(view, index)}`}>
        <button
          className={`${styles.stanceName} ${held?.stance === index && held.slot === null ? styles.held : ''}`}
          disabled={!onName}
          onClick={() => onName?.(index)}
        >
          {name ?? T.menu.stance(index)}
        </button>
        <div className={styles.stanceSlots}>
          {slots.map(({ action, injury }, slot) => {
            const label = injury?.name ?? action?.name;
            const look = injury ? styles.stanceSlotInjured : action ? KIND_COLORS[action.kind] : styles.stanceSlotEmpty;
            return (
              <button
                key={slot}
                className={`${styles.stanceSlot} ${look} ${held?.stance === index && held.slot === slot ? styles.held : ''}`}
                aria-label={label ?? T.menu.empty}
                disabled={eligible && !eligible.some((at) => at.stance === index && at.slot === slot)}
                onClick={() => onSlot({ stance: index, slot })}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    ))}
  </div>
);

/** A slot asked for, in its own modal: tap one that's lit, see what it comes to, and confirm (it's for good). */
const SlotModal = ({ week, view, prompt }: ViewProps & { prompt: SlotPromptView }) => (
  <div className={styles.modalBackdrop}>
    <div className={styles.modal}>
      <div className={styles.modalTitle}>{prompt.title}</div>
      <div className={styles.slotStances}>
        <StanceGrid
          view={view}
          stances={[...view.loadout.equipped, ...view.loadout.benched]}
          held={prompt.picked}
          eligible={prompt.eligible}
          onSlot={(at) => week.pickSlot(at)}
        />
      </div>
      <div className={`${styles.entry} ${styles.slotAbout}`}>{prompt.about && <>{prompt.about.name} <span>{prompt.about.description}</span></>}</div>
      <div className={styles.modalActions}>
        {prompt.cancel && <button className={styles.secondary} onClick={() => week.cancelSlot()}>{prompt.cancel}</button>}
        <button className={styles.primary} disabled={!prompt.picked} onClick={() => week.confirmSlot()}>{prompt.confirm}</button>
      </div>
    </div>
  </div>
);

/**
 * The menu's Stances tab: the three equipped, then any others owned. Tap a
 * slot to pick it up, then another of its stance to swap them (actions don't
 * leave their stance). Tap a stance's name, then another's, to swap the two:
 * that's how one is equipped. Below: what's picked up, or what each stance does.
 */
const StancesTab = observer(({ week, view }: ViewProps) => {
  const { held } = week.store;
  const { equipped, benched } = view.loadout;
  const all = [...equipped, ...benched];
  const slot = held && held.slot !== null ? all.find((s) => s.index === held.stance)?.slots[held.slot] : null;
  const grid = { view, held, onSlot: (at: LoadoutSlot) => week.hold(at.stance, at.slot), onName: (stance: number) => week.hold(stance, null) };
  const entries = slot
    ? [slot.injury, slot.action]
    : all.flatMap(({ name, description, slots }) => [name && description ? { name, description } : null, ...slots.map(({ injury }) => injury)]);
  return (
    <>
      <StanceGrid {...grid} stances={equipped} />
      {benched.length > 0 && (
        <>
          <div className={styles.heading}>{T.menu.benched}</div>
          <StanceGrid {...grid} stances={benched} />
        </>
      )}
      {entries.map((entry, i) => entry && <div key={i} className={styles.entry}>{entry.name} <span>{entry.description}</span></div>)}
    </>
  );
});
