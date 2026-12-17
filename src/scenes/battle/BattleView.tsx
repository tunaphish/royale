import * as React from 'react';
import { SceneFade } from '../ui/SceneFade';
import { AnimatePresence, motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';

import story from '../story/story.module.css';
import styles from './battle.module.css';
import { StageView, StoryBox } from '../story/StoryViews';
import type { Battle } from './Battle';
import { LIMB_ORDER } from '../../model/battle/types';
import { Choice, ChoiceList } from '../ui/Choices';
import { PREPARE_TABS, type EnemyTechniqueView, type HitMarker, type LoadoutSlot, type PrepareView } from './battleStore';
import { MenuTabs, SettingsTab } from '../ui/GameMenu';
import { Hud } from '../ui/Hud';
import { ATTACK_COLOR, HEAVY_ATTACK_COLOR } from '../../data/battleLook';
import { BATTLE_TEXT } from '../../data/battleText';

const cssColor = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/**
 * The battle screen, laid out like every story screen (Dialogue, the week): the
 * stage fills the screen (enemy and ring, drawn by Phaser, with the enemy's
 * name and health at the top, behind its portrait: `BattleStage`), its
 * techniques, its attack and the hits' countdowns over the part in view; the message box over the bottom with either the preparation
 * before a round or the technique slots and the one action button, in reach of
 * a thumb, and under them the run's HUD (the player's HP, gold, the day, the menu).
 */
export const BattleView = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { result, interlude, prepare, menu } = battle.store;
  useKeyboard(battle);

  return (
    <SceneFade leaving={battle.exit.leaving} className={story.container}>
      <StageView player={battle.player}>
        <StageOverlay battle={battle} />
      </StageView>
      <div className={`${story.menu} ${styles.box}`}>
        <div className={styles.boxContent}>
          {menu ? <BattleMenu battle={battle} /> : (
            <>
              {result ? <ResultView battle={battle} />
                : interlude ? <Interlude battle={battle} />
                : prepare ? <Prepare battle={battle} prepare={prepare} />
                : <Controls battle={battle} />}
            </>
          )}
        </div>
        {/* preparing: Fight stays at the bottom, in reach of a thumb, while the list scrolls above it */}
        {!menu && !result && !interlude && prepare && (
          <button className={styles.fight} onClick={() => battle.startRound()} disabled={!prepare.canStart}>
            {BATTLE_TEXT.prepare.fight}
          </button>
        )}
        <BattleHud battle={battle} />
      </div>
    </SceneFade>
  );
});

/** What's drawn over the stage: the enemy's health and techniques, its attack, the hits' countdowns. (Popups are drawn in Phaser, by `BattleStage`.) */
const StageOverlay = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { enemyAction, enemyActionKind, announceStyle, announceRevealed, markers, enemyTechniques } = battle.store;
  const announceClass =
    enemyActionKind === 'stance' ? styles.announceStance
    : announceStyle === 'ink' ? styles.announceInk
    : '';
  return (
    <>
      {enemyTechniques.map((technique, i) => (
        <EnemyTechniqueBadge key={i} technique={technique} />
      ))}
      <div className={styles.announce}>
        {/* slams in, then fades away once the hits are on the ring */}
        <AnimatePresence>
          {enemyAction && (
            <motion.div
              key={enemyAction}
              className={`${styles.announceBox} ${announceClass}`}
              initial={{ opacity: 0, scale: 1.4 }}
              animate={{ opacity: 1, scale: 1, transition: { duration: 0.25, ease: 'easeOut' } }}
              exit={{ opacity: 0, scale: 0.92, y: -6, transition: { duration: 0.35, ease: 'easeIn' } }}
            >
              {/* typed out in the enemy's voice; the rest is there unseen so the box doesn't grow */}
              {enemyAction.slice(0, announceRevealed)}
              <span className={styles.unrevealed}>{enemyAction.slice(announceRevealed)}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {markers.map((marker) => (
        <MarkerView key={marker.id} marker={marker} battle={battle} />
      ))}
    </>
  );
});

/**
 * An enemy technique beside its limb, as its icon, while it's online (until
 * its limb breaks): no fill or cooldown shown.
 */
const EnemyTechniqueBadge = observer(({ technique }: { technique: EnemyTechniqueView }): React.JSX.Element | null => {
  const { name, icon, online, stacks, x, y } = technique;
  if (!online) return null;
  return (
    <div className={styles.badge} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} title={name} aria-label={name}>
      {icon}
      {stacks > 0 && <span className={styles.badgeStacks}>{stacks}</span>}
    </div>
  );
});

/**
 * A hit's countdown box, centred inside its arc. It drains with the battle
 * clock, so it holds through hit-stops and pauses and empties as the hit lands.
 */
const MarkerView = observer(({ marker, battle }: { marker: HitMarker; battle: Battle }): React.JSX.Element => {
  const { clock } = battle.store;
  const left = Math.min(1, Math.max(0, (marker.landsAt - clock) / (marker.landsAt - marker.shownAt)));
  // matching its arc on the ring: big ones darker
  const color = cssColor(marker.big ? HEAVY_ATTACK_COLOR : ATTACK_COLOR);
  return (
    <div
      className={`${styles.marker} ${marker.big ? styles.markerHeavy : ''}`}
      style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%`, borderColor: color }}
    >
      <div className={styles.markerFill} style={{ backgroundColor: color, transform: `scaleX(${left})` }} />
      <span className={styles.markerName}>{marker.big ? BATTLE_TEXT.hud.bigHit(marker.name) : marker.name}</span>
    </div>
  );
});

/** HP, and the round. */
/**
 * The run's HUD (`ui/Hud`), as on every screen of the week: the player's HP
 * (shaking on a hurt, glowing on a heal), the run's gold and day if a run
 * started the fight, and the menu button, dimmed during a round or the enemy's talk.
 */
const BattleHud = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { health, maxHealth, hurtCount, healCount, menu, canMenu } = battle.store;
  const { hud } = battle;
  return (
    <Hud
      hp={{ label: BATTLE_TEXT.hud.hp, value: Math.ceil(health), max: maxHealth }}
      // a new key on each hurt or heal replays its animation
      hpKey={`${hurtCount}-${healCount}`}
      hpClassName={healCount > 0 && hurtCount === 0 ? styles.healBar : hurtCount > 0 ? styles.hurtBar : undefined}
      gold={hud?.gold}
      when={hud?.when}
      menu={{ open: menu, onToggle: () => battle.toggleMenu(), labels: BATTLE_TEXT.menu, disabled: !menu && !canMenu }}
    />
  );
});

/** The menu, in the box: the shared settings, and quitting to the main menu. */
const BattleMenu = observer(({ battle }: { battle: Battle }) => (
  <SettingsTab settings={battle.session.settings} onChange={(changes) => battle.updateSettings(changes)} quit={BATTLE_TEXT.menu.quit} onQuit={() => battle.leave()} />
));

/**
 * Before a round: the mana (what there is, what the loadout costs, what
 * carries over), the quadrants, one picked (where the next active goes),
 * then every active and passive the player owns, each with its cost and what
 * it does. The enemy's tab shows what it fields and what it holds back.
 * Fight is pinned below it (`BattleView`), closed while the loadout costs
 * more than the mana.
 */
const Prepare = observer(({ battle, prepare }: { battle: Battle; prepare: PrepareView }): React.JSX.Element => {
  const T = BATTLE_TEXT.prepare;
  const { enemyName, prepareTab } = battle.store;
  const tabs = <MenuTabs tabs={PREPARE_TABS} names={T.tabs(enemyName)} current={prepareTab} onPick={(tab) => battle.store.setPrepareTab(tab)} />;
  if (prepareTab === 'enemy') {
    const fielded = prepare.enemy.filter((technique) => technique.fielded);
    const held = prepare.enemy.filter((technique) => !technique.fielded);
    const { mana, cost, left } = prepare.enemyMana;
    return (
      <div className={styles.prepare}>
        {tabs}
        <p className={styles.prepareLine}>{T.enemyMana(mana, cost, left)}</p>
        <EnemyTechniques techniques={fielded} />
        {held.length > 0 && (
          <>
            <p className={styles.prepareLine}>{T.held}</p>
            <EnemyTechniques techniques={held} />
          </>
        )}
      </div>
    );
  }
  const { mana, cost, left } = prepare.mana;
  return (
    <div className={styles.prepare}>
      {tabs}
      {prepare.opening && <p className={styles.prepareLine}>{T.opening}</p>}
      <p className={`${styles.prepareLine} ${left < 0 ? styles.overBudget : ''}`}>{T.mana(mana, cost, left)}</p>
      <div className={styles.slots}>
        {prepare.quadrants.map((quadrant) => (
          <button
            key={quadrant.limb}
            className={`${styles.slot} ${quadrant.basic ? styles.slotBasic : styles.slotFull} ${quadrant.placing ? styles.slotCommitted : ''}`}
            onClick={() => battle.selectQuadrant(quadrant.limb)}
          >
            {/* an active shows filled; a quadrant on its basic, plain */}
            {!quadrant.basic && <span className={styles.slotFill} />}
            <span className={styles.slotName}>{quadrant.name}</span>
            {quadrant.passives.length > 0 && <span className={styles.slotPassives}>{quadrant.passives.join('')}</span>}
          </button>
        ))}
      </div>
      <p className={styles.prepareLine}>{T.placing(prepare.placing)}</p>
      <ChoiceList>
        {prepare.choices.map((choice) => (
          <Choice
            key={choice.id}
            highlight={choice.on !== null}
            disabled={choice.disabled}
            onPick={() => battle.choose(choice.id)}
            aside={T.cost(choice.cost)}
          >
            {choice.name}
            <span className={styles.description}>{choice.description}</span>
          </Choice>
        ))}
      </ChoiceList>
      <p className={styles.prepareLine}>{T.passives}</p>
      <ChoiceList>
        {prepare.passives.map((passive) => (
          <Choice
            key={passive.id}
            highlight={passive.on}
            disabled={passive.disabled}
            onPick={() => battle.choosePassive(passive.id)}
            aside={T.cost(passive.cost)}
          >
            {passive.icon} {passive.name} <span className={styles.enemyLimb}>{T.limb(passive.limb)}</span>
            <span className={styles.description}>{passive.description}</span>
          </Choice>
        ))}
      </ChoiceList>
      {battle.fleeable && (
        <ChoiceList>
          <Choice onPick={() => battle.flee()} note={BATTLE_TEXT.flee.note}>{BATTLE_TEXT.flee.label}</Choice>
        </ChoiceList>
      )}
    </div>
  );
});

/** Enemy techniques as its tab lists them: icon, name, limb, cost and what each does. */
const EnemyTechniques = ({ techniques }: { techniques: PrepareView['enemy'] }): React.JSX.Element => (
  <ul className={styles.enemyList}>
    {techniques.map((technique) => (
      <li key={technique.name} className={technique.fielded ? undefined : styles.held}>
        <span className={styles.enemyName}>{technique.icon} {technique.name}</span> <span className={styles.enemyLimb}>{T_LIMB(technique.limb)} {BATTLE_TEXT.prepare.cost(technique.cost)}</span>
        <span className={styles.description}>{technique.description}</span>
      </li>
    ))}
  </ul>
);

const T_LIMB = BATTLE_TEXT.prepare.limb;

/** The technique slots, flee, and the action button. */
const Controls = observer(({ battle }: { battle: Battle }): React.JSX.Element => (
  <>
    <div className={styles.slots}>
      {/* in quadrant order: arms on top, legs below */}
      {LIMB_ORDER.map((limb) => battle.store.quadrant(limb)).map((quadrant, i) =>
        quadrant ? <SlotButton key={quadrant.limb} battle={battle} quadrant={quadrant} /> : <div key={i} />,
      )}
    </div>
    {battle.fleeable && (
      <ChoiceList>
        <Choice onPick={() => battle.flee()} note={BATTLE_TEXT.flee.note}>{BATTLE_TEXT.flee.label}</Choice>
      </ChoiceList>
    )}
    <ActionButton battle={battle} />
  </>
));

/**
 * A quadrant's slot: its active's name (empty without one) and its passives'
 * icons. Lit and glowing while the active is ready: tap it to put it on the
 * action button (tap again to take it off). Cooling down, it's dark, the
 * cooldown draining from the top.
 */
const SlotButton = observer((props: { battle: Battle; quadrant: LoadoutSlot }): React.JSX.Element => {
  const { battle, quadrant } = props;
  const { limb } = quadrant;
  const slot = battle.store.slot(limb);
  const classes = [
    styles.slot,
    quadrant.name ? styles.slotFull : '',
    slot.ready ? styles.slotReady : '',
    slot.committed ? styles.slotCommitted : '',
  ].join(' ');

  return (
    <button
      className={classes}
      onPointerDown={() => battle.tapSlot(limb)}
      onContextMenu={(e) => e.preventDefault()}
      disabled={!quadrant.name}
    >
      {quadrant.name && <span className={styles.slotFill} />}
      {slot.cooldown > 0 && <span className={styles.slotCooldown} style={{ transform: `scaleY(${slot.cooldown})` }} />}
      <span className={styles.slotName}>{quadrant.name}</span>
      {/* free taps left on it, while it's committed */}
      {slot.taps > 0 && <span className={styles.slotTaps}>{BATTLE_TEXT.hud.taps(slot.taps)}</span>}
      {quadrant.passives.length > 0 && (
        <span className={styles.slotPassives}>
          {quadrant.passives.map((passive) => (
            <span key={passive.name} title={passive.name} aria-label={passive.name}>{passive.icon}</span>
          ))}
        </span>
      )}
    </button>
  );
});

/**
 * The one action button, with no text. Its border says what it does: dim
 * with nothing on it, gold with a technique on it, blue guarding.
 */
const ActionButton = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { button } = battle.store;

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    // keep getting this pointer's events even if the thumb slides off, so a guard always ends
    e.currentTarget.setPointerCapture(e.pointerId);
    battle.pressButton(e.timeStamp);
  };

  return (
    <button
      className={`${styles.activate} ${styles[`mode-${button}`] ?? ''}`}
      onPointerDown={onPointerDown}
      onPointerUp={(e) => battle.releaseButton(e.timeStamp)}
      onPointerCancel={(e) => battle.releaseButton(e.timeStamp)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
});

/** Between rounds: the enemy's talk in the box; nothing while it shows the technique it picked. */
const Interlude = observer(({ battle }: { battle: Battle }): React.JSX.Element | null => (battle.player.playing ? <StoryBox player={battle.player} /> : null));

const ResultView = observer(({ battle }: { battle: Battle }): React.JSX.Element => (battle.player.playing ? <StoryBox player={battle.player} /> : (
  <>
    <ChoiceList>
      {battle.returnTo ? (
        <Choice onPick={() => battle.goBack()}>{BATTLE_TEXT.after.continue}</Choice>
      ) : (
        <>
          <Choice onPick={() => battle.restart()}>{BATTLE_TEXT.after.again}</Choice>
          <Choice onPick={() => battle.leave()}>{BATTLE_TEXT.after.menu}</Choice>
        </>
      )}
    </ChoiceList>
  </>
)));

/** Desktop testing: space is the action button, 1–4 the technique slots in quadrant order (arms, then legs). */
const useKeyboard = (battle: Battle): void => {
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const limb = LIMB_ORDER[Number(e.key) - 1];
      if (limb) battle.tapSlot(limb);
      if (e.code === 'Space') {
        e.preventDefault();
        battle.pressButton(e.timeStamp);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') battle.releaseButton(e.timeStamp);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [battle]);
};
