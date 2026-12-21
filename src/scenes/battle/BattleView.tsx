import * as React from 'react';
import { SceneFade } from '../ui/SceneFade';
import { AnimatePresence, motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';

import story from '../story/story.module.css';
import styles from './battle.module.css';
import { StageView, StoryBox } from '../story/StoryViews';
import type { Battle } from './Battle';
import { SLOT_COUNT } from '../../model/battle/types';
import { Choice, ChoiceList } from '../ui/Choices';
import { SettingsTab } from '../ui/GameMenu';
import { Hud } from '../ui/Hud';
import { BATTLE_TEXT } from '../../data/battleText';

/**
 * The battle screen. The stage and the text are the world; the rest is laid
 * over it, in the same places through the whole fight (`docs/living/design.md`, "Presentation"):
 *
 * - **Top of the stage:** the enemy's name and health (`BattleStage`), its attack announced under them.
 * - **The stage:** the enemy and the ring, moving through each HP bar.
 *   Hits' countdowns are on their arcs.
 * - **Bottom:** the player's hands: the stances' tabs, each with its ATB bar
 *   (swipe across them, or tap one, to switch), and the active stance's four
 *   slots under them; the run's HUD under those.
 * - **The message box** only for words: the enemy's talk between HP bars, the
 *   fight's end, and the menu. It sits over the controls, which dim under it.
 */
export const BattleView = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { result, interlude, menu } = battle.store;
  const talking = (interlude || result !== null) && battle.player.playing;
  const boxOpen = menu || talking || result !== null;

  return (
    <SceneFade leaving={battle.exit.leaving} className={story.container}>
      <StageView player={battle.player}>
        <StageOverlay battle={battle} />
      </StageView>
      <div className={styles.hands}>
        <div className={styles.controlsArea}>
          <div className={`${styles.controls} ${boxOpen ? styles.dimmed : ''}`}>
            <Controls battle={battle} />
          </div>
          {boxOpen && (
            <div className={`${story.menu} ${styles.box}`}>
              {menu ? <BattleMenu battle={battle} />
                : talking ? <StoryBox player={battle.player} />
                : <ResultView battle={battle} />}
            </div>
          )}
        </div>
        <BattleHud battle={battle} />
      </div>
    </SceneFade>
  );
});

/** What's drawn over the stage: the enemy's attack, flee. (Popups of damage are drawn in Phaser, by `BattleStage`.) */
const StageOverlay = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { enemyAction, enemyActionKind, announceStyle, announceRevealed, phase } = battle.store;
  const announceClass =
    enemyActionKind === 'stance' ? styles.announceStance
    : announceStyle === 'ink' ? styles.announceInk
    : '';
  return (
    <>
      <div className={styles.announce}>
        {/* slams in, then fades away once the hits are on the ring (a pattern's once its hits are all done) */}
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
      {battle.fleeable && phase === 'round' && (
        <button className={styles.flee} onClick={() => battle.flee()}>
          {BATTLE_TEXT.flee.label} <span className={styles.fleeNote}>{BATTLE_TEXT.flee.note}</span>
        </button>
      )}
    </>
  );
});

/**
 * The run's HUD (`ui/Hud`), as on every screen of the week: the player's HP
 * (shaking on a hurt, glowing on a heal), the run's relics, gold and potions if a run
 * started the fight (potions can't be drunk in it yet), and the menu button, dimmed until the fight is over.
 */
const BattleHud = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { health, maxHealth, hurtCount, menu, canMenu } = battle.store;
  const { hud } = battle;
  return (
    <Hud
      hp={{ label: BATTLE_TEXT.hud.hp, value: Math.ceil(health), max: maxHealth }}
      // a new key on each hurt replays its animation
      hpKey={String(hurtCount)}
      hpClassName={hurtCount > 0 ? styles.hurtBar : undefined}
      bag={hud}
      menu={{ open: menu, onToggle: () => battle.toggleMenu(), labels: BATTLE_TEXT.menu, disabled: !menu && !canMenu }}
    />
  );
});

/** The menu, in the box: the shared settings, and quitting to the main menu. */
const BattleMenu = observer(({ battle }: { battle: Battle }) => (
  <div className={styles.boxContent}>
    <SettingsTab settings={battle.session.settings} onChange={(changes) => battle.updateSettings(changes)} quit={BATTLE_TEXT.menu.quit} onQuit={() => battle.leave()} />
  </div>
));

/** How far a swipe across the stances' tabs has to go to switch, in pixels. */
const SWIPE_PX = 36;

/**
 * The player's hands: the stances' tabs, each with its ATB bar (swipe
 * across them, or tap one, to switch stance), and the active stance's four
 * slots in a row under them. Between HP bars and after the fight they're shown, dimmed.
 */
const Controls = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const fighting = battle.store.phase === 'round';
  return (
    <>
      <StanceTabs battle={battle} />
      <div className={styles.slotRow}>
        {Array.from({ length: SLOT_COUNT }, (_, slot) => (
          <div key={slot} className={styles.slotCell}>
            <SlotButton battle={battle} slot={slot} fighting={fighting} />
          </div>
        ))}
      </div>
    </>
  );
});

/**
 * The stances, as tabs in a strip: each its number and its ATB bar (a
 * segment a bar, red while it's exhausted; violet while it channels). The
 * active one is lit. A swipe across the strip switches to the next or the one
 * before; a tap on a tab switches to it.
 */
const StanceTabs = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { stances, active } = battle.store;
  const swipe = React.useRef<{ x: number; id: number; swiped: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    swipe.current = { x: e.clientX, id: e.pointerId, swiped: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipe.current;
    if (!start || start.id !== e.pointerId || start.swiped) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) < SWIPE_PX) return;
    start.swiped = true;
    battle.swipeStance(dx < 0 ? 1 : -1);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>, stance: number | null) => {
    const start = swipe.current;
    swipe.current = null;
    if (start && start.id === e.pointerId && !start.swiped && stance !== null) battle.switchStance(stance);
  };
  return (
    <div
      className={styles.stanceStrip}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => onPointerUp(e, null)}
      onPointerCancel={() => (swipe.current = null)}
    >
      {stances.map((stance, i) => (
        <div
          key={i}
          className={`${styles.stanceTab} ${i === active ? styles.stanceActive : ''} ${stance.exhausted ? styles.stanceExhausted : ''} ${stance.locked ? styles.stanceLocked : ''}`}
          onPointerUp={(e) => {
            e.stopPropagation();
            onPointerUp(e, i);
          }}
        >
          <AtbBar value={stance.value} bars={stance.bars} locked={stance.exhausted} />
          <span className={stance.exhausted ? styles.lockedText : styles.stanceNumber}>{stance.exhausted ? BATTLE_TEXT.hud.exhausted : BATTLE_TEXT.hud.stance(i)}</span>
        </div>
      ))}
    </div>
  );
});

/** An action's ATB cost: its bars (whole, or Evade's half), drawn like the stances' segments, red while the stance is `short` of them. */
const AtbCost = ({ atb, short = false, className = '' }: { atb: number; short?: boolean; className?: string }): React.JSX.Element => (
  <span className={`${styles.atbCost} ${short ? styles.atbShort : ''} ${className}`} aria-label={`${atb} ATB`}>
    {Array.from({ length: Math.ceil(atb) }, (_, i) => <span key={i} className={`${styles.atbCostBar} ${atb - i < 1 ? styles.atbCostHalf : ''}`} />)}
  </span>
);

/**
 * A slot of the active stance: its action's name and ATB cost. Pressed, it
 * does its action: a tap goes off, a hold runs while it's held, a cast starts
 * channelling (its slot filling violet, the rest of the stance dark), and a
 * cast that's ready glows and fires on the next tap. A readied Deathblow
 * glows gold; a Technique up from it shows its count.
 */
const SlotButton = observer((props: { battle: Battle; slot: number; fighting: boolean }): React.JSX.Element => {
  const { battle, slot: index, fighting } = props;
  const { names, active, stances } = battle.store;
  const name = names[active]?.[index] ?? null;
  const slot = battle.store.slots[index];
  // an exhausted stance's slots are dark, like a channelling stance's
  const exhausted = stances[active]?.exhausted ?? false;
  const classes = [
    styles.slot,
    name ? styles.slotFull : '',
    fighting && slot.ready ? styles.slotReady : '',
    slot.channelling > 0 ? styles.slotCastingOn : '',
    slot.cast ? styles.slotCast : '',
    slot.readied || slot.holding ? styles.slotCommitted : '',
    slot.locked || exhausted ? styles.slotLocked : '',
    slot.sealed ? styles.slotSealed : '',
    slot.up > 0 ? styles.slotUp : '',
  ].join(' ');

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!fighting) return;
    // keep getting this pointer's events even if the thumb slides off, so a hold always ends
    e.currentTarget.setPointerCapture(e.pointerId);
    battle.pressSlot(index, e.timeStamp);
  };
  const onRelease = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (fighting) battle.releaseSlot(index, e.timeStamp);
  };

  return (
    <button
      className={classes}
      onPointerDown={onPointerDown}
      onPointerUp={onRelease}
      onPointerCancel={onRelease}
      onContextMenu={(e) => e.preventDefault()}
      disabled={!name}
    >
      {name && <span className={styles.slotFill} />}
      {slot.channelling > 0 && <span className={styles.slotCasting} style={{ transform: `scaleX(${slot.channelling})` }} />}
      <span className={styles.slotName}>{name}</span>
      {slot.up > 1 && <span className={styles.slotTaps}>{BATTLE_TEXT.hud.up(slot.up)}</span>}
      {name && <AtbCost atb={slot.cost} short={slot.short} className={styles.slotCost} />}
    </button>
  );
});

/** A stance's ATB bar: a segment a bar; exhausted, red filling back up to empty. */
const AtbBar = ({ value, bars, locked }: { value: number; bars: number; locked: boolean }): React.JSX.Element => (
  <span className={styles.atb} aria-hidden>
    {Array.from({ length: bars }, (_, i) => {
      // exhausted: the first segment shows how far below empty it is, draining as it refills
      const fill = locked ? (i === 0 ? Math.min(1, -value) : 0) : Math.min(1, Math.max(0, value - i));
      return (
        <span key={i} className={styles.atbSegment}>
          <span className={`${styles.atbFill} ${locked ? styles.atbLocked : fill >= 1 ? styles.atbFull : ''}`} style={{ transform: `scaleX(${fill})` }} />
        </span>
      );
    })}
  </span>
);

/** Once the fight's end is told: the way on. */
const ResultView = observer(({ battle }: { battle: Battle }): React.JSX.Element => (
  <div className={styles.boxContent}>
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
  </div>
));
