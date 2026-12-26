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
import { CURSE_COLORS } from '../../data/battleLook';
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
  const { result, interlude, menu, opening, cutscene, paused } = battle.store;
  const talking = (interlude || result !== null) && battle.player.playing;
  const boxOpen = menu || talking || result !== null;

  return (
    <SceneFade leaving={battle.exit.leaving} className={`${story.container} ${styles.fight}`}>
      <StageView player={battle.player}>
        <StageOverlay battle={battle} />
      </StageView>
      {/* a tap anywhere cuts the opening short */}
      {opening && <div className={styles.openingTap} onPointerDown={() => battle.skipOpening()} />}
      {paused !== null && <div className={styles.paused}>{paused}</div>}
      {/* a scene playing itself before the fight: only its words, and nothing to tap */}
      {cutscene && <div className={`${story.menu} ${styles.cutscene}`}><StoryBox player={battle.player} /></div>}
      <div className={`${styles.hands} ${opening ? styles.opening : ''}`}>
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
 * (shaking on a hurt, glowing on a heal, what Grit holds back greyed), the run's relics, gold and potions if a run
 * started the fight (potions can't be drunk in it yet), and the menu button, dimmed until the fight is over.
 */
const BattleHud = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { health, maxHealth, held, hurtCount, menu, canMenu } = battle.store;
  const { hud } = battle;
  return (
    <Hud
      hp={{ label: BATTLE_TEXT.hud.hp, value: Math.ceil(health), max: maxHealth, held }}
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

/** How far a finger goes sideways to be a swipe, in px: well past what a thumb rolls on a tap. */
const SWIPE_PX = 72;
/** How much further sideways than up or down it must go to be one. */
const SWIPE_SLOPE = 1.5;
/** How far it can drift and still be a press, in px. */
const DRIFT_PX = 12;
/** How long a finger that's down has to start moving before it's a press, in ms. Lifted sooner, it's one at once. */
const PRESS_MS = 80;
/** How long one that has drifted, but not swiped, is given before it's a press after all, in ms. */
const DRIFT_MS = 200;
/** How soon after going down a finger that has already pressed can still swipe, in ms: a thumb sliding on a held slot isn't one. */
const LATE_SWIPE_MS = 300;

/** A finger on the controls: `waiting` to be told a press from a swipe, `pressed` (its slot is down), or `done` (swiped). */
interface Touch {
  x: number;
  y: number;
  dx: number;
  at: number;
  /** The slot under it as it went down, or null. */
  slot: number | null;
  /** The stance whose bar it went down on, or null. */
  stance: number | null;
  /** Where the indicator was as it went down: a press is judged there, however late it's known to be one. */
  angle: number;
  state: 'waiting' | 'pressed' | 'done';
  timer: number;
}

/**
 * Taps and swipes anywhere on the controls. A finger that lifts, or stays put
 * for `PRESS_MS`, presses the slot under it, judged where the indicator was
 * as it went down; one that goes well sideways switches stance.
 */
const useControls = (battle: Battle, fighting: boolean) => {
  const touches = React.useRef(new Map<number, Touch>());
  React.useEffect(() => {
    const all = touches.current;
    return () => {
      for (const touch of all.values()) window.clearTimeout(touch.timer);
      all.clear();
    };
  }, []);

  const settle = (touch: Touch, state: Touch['state']) => {
    window.clearTimeout(touch.timer);
    touch.state = state;
    battle.awaitPress([...touches.current.values()].some((t) => t.state === 'waiting' && t.slot !== null));
  };
  const press = (touch: Touch) => {
    if (touch.slot !== null) battle.pressSlot(touch.slot, touch.angle);
    settle(touch, 'pressed');
  };
  /** A `data-` number on what's under the pointer, or null. */
  const under = (e: React.PointerEvent, name: 'slot' | 'stance'): number | null => {
    const value = (e.target as Element).closest<HTMLElement>(`[data-${name}]`)?.dataset[name];
    return value === undefined ? null : Number(value);
  };

  return {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!fighting) return;
      const slot = under(e, 'slot');
      const stance = under(e, 'stance');
      // keep this pointer's events even if the thumb slides off, so a hold always ends
      e.currentTarget.setPointerCapture(e.pointerId);
      const touch: Touch = { x: e.clientX, y: e.clientY, dx: 0, at: e.timeStamp, slot, stance, angle: battle.aim(e.timeStamp), state: 'waiting', timer: 0 };
      if (slot !== null) {
        touch.timer = window.setTimeout(() => {
          if (Math.abs(touch.dx) <= DRIFT_PX) press(touch);
          else touch.timer = window.setTimeout(() => press(touch), DRIFT_MS - PRESS_MS);
        }, PRESS_MS);
      }
      touches.current.set(e.pointerId, touch);
      if (slot !== null) battle.awaitPress(true);
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const touch = touches.current.get(e.pointerId);
      if (!touch || touch.state === 'done') return;
      touch.dx = e.clientX - touch.x;
      if (Math.abs(touch.dx) < SWIPE_PX || Math.abs(touch.dx) < SWIPE_SLOPE * Math.abs(e.clientY - touch.y)) return;
      if (touch.state === 'pressed' && e.timeStamp - touch.at > LATE_SWIPE_MS) return;
      settle(touch, 'done');
      battle.swipeStance(touch.dx < 0 ? 1 : -1);
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      const touch = touches.current.get(e.pointerId);
      if (!touch) return;
      if (touch.state === 'waiting') {
        press(touch);
        if (touch.stance !== null) battle.switchStance(touch.stance);
      }
      touches.current.delete(e.pointerId);
      if (touch.state === 'pressed' && touch.slot !== null) battle.releaseSlot(touch.slot, e.timeStamp);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      const touch = touches.current.get(e.pointerId);
      if (!touch) return;
      const pressed = touch.state === 'pressed';
      settle(touch, 'done');
      touches.current.delete(e.pointerId);
      if (pressed && touch.slot !== null) battle.releaseSlot(touch.slot, e.timeStamp);
    },
  };
};

/** Each stance's color (`--stance`): its bar, its costs, and the panel behind its slots. */
const STANCE_COLORS = [styles.stance1, styles.stance2, styles.stance3];

/** Each kind of action's color (`--kind`): its slot. */
const KIND_COLORS = { attack: styles.kindAttack, defense: styles.kindDefense, magic: styles.kindMagic, technique: styles.kindTechnique };

/**
 * The player's hands: the stances' bars, and the active stance's four slots,
 * two by two. A swipe anywhere on them switches stance.
 */
const Controls = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const fighting = battle.store.phase === 'round';
  const touch = useControls(battle, fighting);
  return (
    <div className={`${styles.hands} ${STANCE_COLORS[battle.store.active]}`} {...touch}>
      <StanceBars battle={battle} />
      <div className={styles.slotRow}>
        {Array.from({ length: SLOT_COUNT }, (_, slot) => (
          <div key={slot} className={styles.slotCell}>
            <SlotButton battle={battle} slot={slot} fighting={fighting} />
          </div>
        ))}
      </div>
    </div>
  );
});

/**
 * The stances' ATB bars: the active one's across the whole width; the ones a
 * swipe either way goes to behind it, dim, their bottoms showing under it at
 * the left and the right. Red while exhausted. A tap on one behind switches to it.
 */
const StanceBars = observer(({ battle }: { battle: Battle }): React.JSX.Element | null => {
  const { stances, active } = battle.store;
  const front = stances[active];
  if (!front) return null;
  const name = battle.store.stanceNames[active] ?? BATTLE_TEXT.hud.stance(active);
  const behind = (stance: number, side: string) => (
    <div className={`${styles.stanceBehind} ${STANCE_COLORS[stance]} ${side} ${stances[stance].exhausted ? styles.stanceExhausted : ''} ${stances[stance].leaden ? styles.stanceLeaden : ''}`} data-stance={stance}>
      <AtbBar value={stances[stance].value} bars={stances[stance].bars} locked={stances[stance].exhausted} />
    </div>
  );
  return (
    <div className={styles.stanceStrip}>
      {behind((active + stances.length - 1) % stances.length, styles.stanceLeft)}
      {behind((active + 1) % stances.length, styles.stanceRight)}
      <div className={`${styles.stanceFront} ${front.exhausted ? styles.stanceExhausted : ''} ${front.channelling ? styles.stanceChannelling : ''} ${front.leaden ? styles.stanceLeaden : ''}`}>
        <AtbBar value={front.value} bars={front.bars} locked={front.exhausted} />
        <span className={front.exhausted ? styles.lockedText : styles.stanceNumber}>{front.exhausted ? BATTLE_TEXT.hud.exhausted : front.streak > 0 ? BATTLE_TEXT.hud.streak(name, front.streak) : name}</span>
      </div>
    </div>
  );
});

/** An action's ATB cost: its bars (a part of one half as wide), drawn like the stances' segments, red while the stance is `short` of them. */
const AtbCost = ({ atb, short = false, className = '' }: { atb: number; short?: boolean; className?: string }): React.JSX.Element => (
  <span className={`${styles.atbCost} ${short ? styles.atbShort : ''} ${className}`} aria-label={`${atb} ATB`}>
    {Array.from({ length: Math.ceil(atb) }, (_, i) => <span key={i} className={`${styles.atbCostBar} ${atb - i < 1 ? styles.atbCostHalf : ''}`} />)}
  </span>
);

/**
 * A slot of the active stance: its action's name and ATB cost, in its kind's
 * color. Pressed, it does its action: a tap goes off, a hold runs while it's
 * held, a cast (hollow until it's cast) starts channelling, its slot filling
 * up, and Magic that's ready is lit solid and fires on the next tap. A readied Deathblow
 * glows gold, and so does an attack something has made stronger (Counter, Shatter, Overload); Cadence's rising marks light for each zone struck in a row; a curse on what it does edges it in the curse's color; a Technique that's up is dark with a green edge, and can't be pressed; one with an injury in it is dull red, and can't be either.
 */
const SlotButton = observer((props: { battle: Battle; slot: number; fighting: boolean }): React.JSX.Element => {
  const { battle, slot: index, fighting } = props;
  const { names, injuries, active, stances } = battle.store;
  const name = names[active]?.[index] ?? null;
  const injury = injuries[active]?.[index] ?? null;
  const slot = battle.store.slots[index];
  // an exhausted stance's slots are dark
  const exhausted = stances[active]?.exhausted ?? false;
  const classes = [
    styles.slot,
    name ? styles.slotFull : '',
    injury ? styles.slotInjured : '',
    slot.kind ? KIND_COLORS[slot.kind] : '',
    fighting && !slot.ready && !slot.up && slot.channelling === 0 ? styles.slotIdle : '',
    slot.kind === 'magic' || slot.kind === 'technique' ? styles.slotHollow : '',
    slot.cast ? styles.slotCast : '',
    slot.readied || slot.holding ? styles.slotCommitted : '',
    exhausted ? styles.slotLocked : '',
    slot.curse && !slot.up ? styles.slotCursed : '',
    slot.up ? styles.slotUp : '',
    slot.primed ? styles.slotPrimed : '',
  ].join(' ');

  return (
    <button
      className={classes}
      style={slot.curse ? ({ '--curse': `#${CURSE_COLORS[slot.curse].toString(16).padStart(6, '0')}` } as React.CSSProperties) : undefined}
      data-slot={name ? index : undefined}
      onContextMenu={(e) => e.preventDefault()}
      // not `disabled`: a swipe can start on an empty slot, and a disabled button swallows it
      aria-disabled={!name || slot.up}
    >
      {name && <span className={styles.slotFill} />}
      {slot.channelling > 0 && <span className={styles.slotCasting} style={{ transform: `scaleX(${slot.channelling})` }} />}
      <span className={styles.slotName}>{injury ?? name}</span>
      {slot.chainOf > 0 && (
        <span className={`${styles.slotCost} ${styles.chain}`} aria-label={`${slot.chain} of ${slot.chainOf}`}>
          {Array.from({ length: slot.chainOf }, (_, i) => <span key={i} className={i < slot.chain ? styles.chainLit : ''} />)}
        </span>
      )}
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
