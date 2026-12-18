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
import type { HitMarker, PrepareView } from './battleStore';
import { SettingsTab } from '../ui/GameMenu';
import { Hud } from '../ui/Hud';
import { ATTACK_COLOR, HEAVY_ATTACK_COLOR } from '../../data/battleLook';
import { BATTLE_TEXT } from '../../data/battleText';

const cssColor = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/**
 * The battle screen. The stage and the text are the world; the rest is laid
 * over it, in the same places through the whole fight (`docs/living/design.md`, "Presentation"):
 *
 * - **Top of the stage:** the enemy's name and health (`BattleStage`), its attack announced under them.
 * - **The stage:** the enemy and the ring, up the whole fight: moving in a
 *   round (its open zones on it), still while preparing, with the enemy's
 *   techniques in a row under its name (tap one to read it), only while
 *   preparing. Hits' countdowns sit inside the ring.
 * - **Bottom:** the player's hands: four slots in two rows of two over one plain,
 *   wide button whose background is the ATB bar
 *   it; the same while preparing (tap a slot to pick for it; the button is
 *   Fight) and fighting; the mana while preparing; the run's HUD under them.
 * - **The message box** only for words: the enemy's talk between rounds, the
 *   fight's end, and the menu. It sits over the controls, which dim under it.
 *
 * The picker and an enemy technique pop up over the stage, above the controls,
 * with the stage still there behind them.
 */
export const BattleView = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { result, interlude, menu } = battle.store;
  useKeyboard(battle);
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

/**
 * What's drawn over the stage: the enemy's attack, the hits' countdowns,
 * flee; while preparing, the enemy's techniques in a row, and the picker or
 * an enemy technique popped up over it. (Popups of damage are drawn in Phaser, by `BattleStage`.)
 */
const StageOverlay = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { enemyAction, enemyActionKind, announceStyle, announceRevealed, markers, prepare, picking, inspecting, phase, menu } = battle.store;
  const announceClass =
    enemyActionKind === 'stance' ? styles.announceStance
    : announceStyle === 'ink' ? styles.announceInk
    : '';
  const popup = prepare && !menu && (picking !== null || inspecting !== null);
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
              {/* a pattern's countdown to its first hit, draining behind the name */}
              <AnnounceCountdown battle={battle} />
              {/* typed out in the enemy's voice; the rest is there unseen so the box doesn't grow */}
              <span className={styles.markerName}>{enemyAction.slice(0, announceRevealed)}</span>
              <span className={styles.unrevealed}>{enemyAction.slice(announceRevealed)}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {markers.map((marker) => (
        <MarkerView key={marker.id} marker={marker} battle={battle} />
      ))}
      {/* a tap anywhere else on the stage closes what's popped up */}
      {popup && <div className={styles.popupScrim} onClick={() => battle.closePopup()} />}
      {prepare && !menu && (
        <div className={styles.badgeRow}>
          {prepare.enemy.map((technique, i) => (
            <button
              key={technique.name}
              className={`${styles.badge} ${styles.badgeTap} ${inspecting === i ? styles.badgeOpen : ''}`}
              onClick={() => battle.inspectEnemy(i)}
              aria-label={technique.name}
            >
              {technique.icon}
            </button>
          ))}
        </div>
      )}
      {prepare && !menu && typeof picking === 'number' && <Picker battle={battle} prepare={prepare} slot={picking} />}
      {prepare && !menu && inspecting !== null && prepare.enemy[inspecting] && <EnemyCard prepare={prepare} index={inspecting} onClose={() => battle.closePopup()} />}
      {battle.fleeable && (phase === 'round' || (prepare && !menu)) && (
        <button className={styles.flee} onClick={() => battle.flee()}>
          {BATTLE_TEXT.flee.label} <span className={styles.fleeNote}>{BATTLE_TEXT.flee.note}</span>
        </button>
      )}
    </>
  );
});

/**
 * A pattern's countdown, behind the announcement: it drains on the battle
 * clock from the attack's announcement to its first hit landing, then stays empty
 * while the rest come. Nothing for an attack that isn't a pattern.
 */
const AnnounceCountdown = observer(({ battle }: { battle: Battle }): React.JSX.Element | null => {
  const { clock, announceFrom, announceTo } = battle.store;
  if (announceTo <= announceFrom) return null;
  const left = Math.min(1, Math.max(0, (announceTo - clock) / (announceTo - announceFrom)));
  return <div className={styles.announceFill} style={{ transform: `scaleX(${left})` }} />;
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

/**
 * The run's HUD (`ui/Hud`), as on every screen of the week: the player's HP
 * (shaking on a hurt, glowing on a heal), the run's relics, gold and potions if a run
 * started the fight (potions can't be drunk in it yet), and the menu button, dimmed during a round or the enemy's talk.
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

/**
 * The player's hands, the same while preparing and fighting: four slots in
 * two rows of two, over the one button. Preparing, the mana is above them, a
 * slot opens its picker, and the button is Fight; in a round, a slot puts its
 * active on the button, and the button held with nothing on it blocks. Between rounds and after the fight they're shown, dimmed.
 */
const Controls = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { prepare, phase, menu } = battle.store;
  const preparing = prepare !== null && !menu;
  const fighting = phase === 'round';
  return (
    <>
      {preparing ? <ManaLine prepare={prepare} /> : <div className={styles.manaSpace} />}
      <div className={styles.slots}>
        {Array.from({ length: SLOT_COUNT }, (_, slot) => (
          <div key={slot} className={styles.slotCell}>
            {preparing ? <PrepareSlot battle={battle} prepare={prepare} slot={slot} />
              : fighting ? <SlotButton battle={battle} slot={slot} />
              : <IdleSlot battle={battle} slot={slot} />}
          </div>
        ))}
      </div>
      <div className={styles.buttonRow}>
        {preparing ? (
          <button className={styles.fight} onClick={() => battle.startRound()} disabled={!prepare.canStart}>
            {BATTLE_TEXT.prepare.fight}
          </button>
        ) : fighting ? <ActionButton battle={battle} /> : <div className={`${styles.activate} ${styles['mode-idle']}`} />}
      </div>
    </>
  );
});

/**
 * The mana while preparing: a pip for each point, lit for what the loadout
 * spends, hollow for what carries over, red for what it costs too much. No words: the pips say it.
 */
const ManaLine = ({ prepare }: { prepare: PrepareView }): React.JSX.Element => {
  const { mana, cost } = prepare.mana;
  const pips = Array.from({ length: Math.max(mana, cost) }, (_, i) => (i >= mana ? styles.pipOver : i < cost ? styles.pipSpent : styles.pipCarry));
  return (
    <div className={styles.mana}>
      <div className={styles.pips} aria-hidden>
        {pips.map((kind, i) => <span key={i} className={`${styles.pip} ${kind}`} />)}
      </div>
    </div>
  );
};

/** A technique's ATB cost: its bars (always whole), drawn like the button's segments, red while the button is `short` of them. */
const AtbCost = ({ atb, short = false, className = '' }: { atb: number; short?: boolean; className?: string }): React.JSX.Element => (
  <span className={`${styles.atbCost} ${short ? styles.atbShort : ''} ${className}`} aria-label={`${atb} ATB`}>
    {Array.from({ length: atb }, (_, i) => <span key={i} className={styles.atbCostBar} />)}
  </span>
);

/** A slot while preparing: what's in it; tap to open its picker (gold while open). */
const PrepareSlot = observer(({ battle, prepare, slot }: { battle: Battle; prepare: PrepareView; slot: number }): React.JSX.Element => {
  const { name } = prepare.slots[slot];
  const open = battle.store.picking === slot;
  return (
    <button className={`${styles.slot} ${name ? styles.slotFull : styles.slotBasic} ${open ? styles.slotCommitted : ''}`} onClick={() => battle.openPicker(slot)}>
      {name && <span className={styles.slotFill} />}
      <span className={styles.slotName}>{name ?? BATTLE_TEXT.prepare.empty}</span>
    </button>
  );
});

/** A slot between rounds or after the fight: its loadout, not tappable. */
const IdleSlot = observer(({ battle, slot }: { battle: Battle; slot: number }): React.JSX.Element => {
  const name = battle.store.loadout[slot]?.name;
  return (
    <div className={`${styles.slot} ${name ? styles.slotFull : ''}`}>
      {name && <span className={styles.slotFill} />}
      <span className={styles.slotName}>{name}</span>
    </div>
  );
});

/**
 * The picker, popped up over the stage from a slot: every active the player
 * owns, then the basics, each with its mana and ATB costs and what it does
 * (in this slot highlighted, in another numbered). Picking one puts it here
 * (or takes it out) and closes it.
 */
const Picker = observer(({ battle, prepare, slot }: { battle: Battle; prepare: PrepareView; slot: number }): React.JSX.Element => {
  const T = BATTLE_TEXT.prepare;
  return (
    <div className={styles.popup}>
      <div className={styles.popupHead}>
        <span>{T.placing(prepare.placing)}</span>
        <button className={styles.popupClose} onClick={() => battle.closePopup()}>{T.close}</button>
      </div>
      <ChoiceList>
        {prepare.choices.map((choice) => (
          <Choice
            key={choice.id}
            highlight={choice.slot === slot + 1}
            disabled={choice.disabled}
            onPick={() => battle.choose(choice.id)}
            note={choice.slot !== null && choice.slot !== slot + 1 ? `(${choice.slot})` : undefined}
            aside={<span className={styles.pickCost}>{T.cost(choice.cost)}<AtbCost atb={choice.atb} /></span>}
          >
            {choice.name}
            <span className={styles.description}>{choice.description}</span>
          </Choice>
        ))}
      </ChoiceList>
    </div>
  );
});

/** An enemy technique, popped up over the stage from its badge: what it does. */
const EnemyCard = ({ prepare, index, onClose }: { prepare: PrepareView; index: number; onClose: () => void }): React.JSX.Element => {
  const T = BATTLE_TEXT.prepare;
  const technique = prepare.enemy[index];
  return (
    <div className={styles.popup}>
      <div className={styles.popupHead}>
        <span className={styles.popupMuted}>{T.enemyTab}</span>
        <button className={styles.popupClose} onClick={onClose}>{T.close}</button>
      </div>
      <p className={styles.popupLine}>
        <span className={styles.enemyName}>{technique.icon} {technique.name}</span>
        <span className={styles.description}>{technique.description}</span>
      </p>
    </div>
  );
};

/**
 * A slot in a round: its active's name and its ATB cost. Lit while it can go
 * on the button: tap it to put it there (tap again to take it off). Its cost
 * shows red while the bar doesn't cover it: using it then would lock you out.
 */
const SlotButton = observer((props: { battle: Battle; slot: number }): React.JSX.Element => {
  const { battle, slot: index } = props;
  const name = battle.store.loadout[index]?.name ?? null;
  const slot = battle.store.slot(index);
  const classes = [
    styles.slot,
    name ? styles.slotFull : '',
    slot.ready ? styles.slotReady : '',
    slot.committed ? styles.slotCommitted : '',
  ].join(' ');

  return (
    <button className={classes} onPointerDown={() => battle.tapSlot(index)} onContextMenu={(e) => e.preventDefault()} disabled={!name}>
      {name && <span className={styles.slotFill} />}
      <span className={styles.slotName}>{name}</span>
      {/* free taps left on it, while it's committed */}
      {slot.taps > 0 && <span className={styles.slotTaps}>{BATTLE_TEXT.hud.taps(slot.taps)}</span>}
      {name && <AtbCost atb={slot.cost} short={slot.short} className={styles.slotCost} />}
    </button>
  );
});

/**
 * The one action button: plain and wide, its background the ATB bar, a
 * segment a bar, filling as it refills (red while overspent and locked out).
 * Its border says what it does: dim with nothing on it (held, it blocks),
 * gold with a technique on it, blue guarding or blocking.
 */
const ActionButton = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { button, atb } = battle.store;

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
    >
      <AtbBar value={atb.value} bars={atb.bars} locked={atb.locked} />
      {atb.locked && <span className={styles.lockedText}>{BATTLE_TEXT.hud.locked}</span>}
    </button>
  );
});

/** The ATB bar, as the button's background: a segment a bar; overspent, red filling back up to empty. */
const AtbBar = ({ value, bars, locked }: { value: number; bars: number; locked: boolean }): React.JSX.Element => (
  <span className={styles.atb} aria-hidden>
    {Array.from({ length: bars }, (_, i) => {
      // locked: the first segment shows how far below empty it is, draining as it refills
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

/** Desktop testing: space is the action button, 1–4 the technique slots, in order. */
const useKeyboard = (battle: Battle): void => {
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const slot = Number(e.key) - 1;
      if (Number.isInteger(slot) && slot >= 0 && slot < SLOT_COUNT) battle.tapSlot(slot);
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
