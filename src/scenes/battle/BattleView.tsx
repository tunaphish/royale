import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';

import story from '../story/story.module.css';
import styles from './battle.module.css';
import { StageView } from '../story/StoryViews';
import type { Battle } from './Battle';
import { TECHNIQUES } from '../../data/battle';
import { LIMB_ORDER, type TechniqueDef } from '../../model/battle/types';
import { gaugeSegments } from '../../model/battle/vitals';
import { Choice, ChoiceList } from '../ui/Choices';
import type { EnemyTechniqueView, HitMarker, Payment } from './battleStore';

/**
 * The battle screen, laid out like every story screen (Dialogue, School): the
 * stage on top (enemy and ring, drawn by Phaser) with the enemy's health, its
 * techniques, its attack and the hits' countdowns over it; the message box
 * below with the player's health and mana, the technique slots, and the one
 * action button at the bottom, in reach of a thumb.
 */
export const BattleView = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { result, leaving } = battle.store;
  useKeyboard(battle);

  return (
    <motion.div className={story.container} initial={{ opacity: 0 }} animate={{ opacity: leaving ? 0 : 1 }} transition={{ duration: 0.5 }}>
      <StageView player={battle}>
        <StageOverlay battle={battle} />
      </StageView>
      <div className={`${story.menu} ${styles.box}`}>
        <div className={styles.boxContent}>
          <PlayerBars battle={battle} />
          {result ? <ResultView battle={battle} /> : <Controls battle={battle} />}
        </div>
      </div>
    </motion.div>
  );
});

/** What's drawn over the stage: the enemy's health and techniques, its attack, the hits' countdowns, popups. */
const StageOverlay = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { enemyName, enemyHealth, enemyMaxHealth, enemyAction, enemyActionKind, announceRevealed, markers, popups, enemyTechniques } = battle.store;
  return (
    <>
      <div className={styles.enemyBar}>
        <Bar label={enemyName} value={enemyHealth} max={enemyMaxHealth} />
      </div>
      {enemyTechniques.map((technique, i) => (
        <EnemyTechniqueBadge key={i} technique={technique} />
      ))}
      <div className={styles.announce}>
        {/* slams in, then fades away once the hits are on the ring */}
        <AnimatePresence>
          {enemyAction && (
            <motion.div
              key={enemyAction}
              className={`${styles.announceBox} ${enemyActionKind === 'technique' ? styles.announceTechnique : ''}`}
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
      <div className={styles.popups}>
        {popups.filter((popup) => popup.x === undefined).map((popup) => (
          <div key={popup.id} className={`${styles.popup} ${styles[popup.kind]}`}>
            {popup.text}
          </div>
        ))}
      </div>
      {popups.filter((popup) => popup.x !== undefined).map((popup) => (
        // the outer box places it, the inner one animates
        <div key={popup.id} className={styles.popupAt} style={{ left: `${popup.x! * 100}%`, top: `${popup.y! * 100}%` }}>
          <div className={`${styles.popup} ${styles[popup.kind]}`}>{popup.text}</div>
        </div>
      ))}
    </>
  );
});

/**
 * An enemy technique beside its limb: its name, filling as it comes; lit while
 * online. A signature attack darkens when used, draining until she can use it again.
 */
const EnemyTechniqueBadge = observer(({ technique }: { technique: EnemyTechniqueView }): React.JSX.Element | null => {
  const { name, fill, online, cooldown, x, y } = technique;
  // nothing to show until it starts filling, so the fight opens bare
  if (fill <= 0) return null;
  return (
    <div className={`${styles.badge} ${online ? styles.badgeOnline : ''}`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
      <div className={styles.badgeFill} style={{ transform: `scaleX(${fill})` }} />
      {cooldown > 0 && <div className={styles.badgeCooldown} style={{ transform: `scaleX(${cooldown})` }} />}
      <span className={styles.badgeName}>{name}</span>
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
  return (
    <div
      className={`${styles.marker} ${marker.heavy ? styles.markerHeavy : ''}`}
      style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%`, borderColor: marker.color }}
    >
      <div className={styles.markerFill} style={{ backgroundColor: marker.color, transform: `scaleX(${left})` }} />
      <span className={styles.markerName}>{marker.heavy ? `${marker.name} ◆` : marker.name}</span>
    </div>
  );
});

/** HP, the ATB gauge and the mana pool. */
const PlayerBars = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { health, maxHealth, hurtCount, healCount, mana, manaMax } = battle.store;
  const percent = (n: number) => `${maxHealth ? Math.min(100, (n / maxHealth) * 100) : 0}%`;
  return (
    <div className={styles.bars}>
      {/* a new key on each hurt or heal replays its animation */}
      <div key={`${hurtCount}-${healCount}`} className={healCount > 0 && hurtCount === 0 ? styles.healBar : hurtCount > 0 ? styles.hurtBar : undefined}>
        <div className={styles.bar}>
          <span className={styles.barLabel}>HP</span>
          <span className={styles.barTrack}>
            <span className={styles.health} style={{ width: percent(health) }} />
          </span>
          <span className={styles.barValue}>{health}</span>
        </div>
      </div>
      <AtbGauge battle={battle} />
      <div className={styles.bar}>
        <span className={styles.barLabel}>Mana</span>
        <span className={styles.manaPips}>
          {Array.from({ length: manaMax }, (_, i) => (
            <span key={i} className={`${styles.manaPip} ${i < mana ? styles.manaFull : ''}`} />
          ))}
        </span>
        <span className={styles.barValue}>{mana}</span>
      </div>
    </div>
  );
});

/** A labelled bar, like School's stat bars. */
const Bar = (props: { label: string; value: number; max: number }) => {
  const { label, value, max } = props;
  return (
    <div className={styles.bar}>
      <span className={styles.barLabel}>{label}</span>
      <span className={styles.barTrack}>
        <span className={styles.health} style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
      </span>
      <span className={styles.barValue}>{value}</span>
    </div>
  );
};

/** The technique slots, flee, and the action button. */
const Controls = observer(({ battle }: { battle: Battle }): React.JSX.Element => (
  <>
    <div className={styles.slots}>
      {/* in quadrant order: arms on top, legs below */}
      {LIMB_ORDER.map((limb) => TECHNIQUES.find((t) => t.limb === limb)).map((technique, i) =>
        technique ? <SlotButton key={technique.limb} battle={battle} technique={technique} /> : <div key={i} />,
      )}
    </div>
    {battle.fleeable && (
      <ChoiceList>
        <Choice onPick={() => battle.flee()} onHover={() => battle.hover()} note="(costs gold, HP and ELO)">Flee</Choice>
      </ChoiceList>
    )}
    <ActionButton battle={battle} />
  </>
));

/**
 * A technique's slot. Its background is its mana, filling while it's held;
 * once full, it glows while it's ready: tap it to commit it to the action
 * button. Holding it again shatters it (the background cracks white).
 */
const SlotButton = observer((props: { battle: Battle; technique: TechniqueDef }): React.JSX.Element => {
  const { battle, technique } = props;
  const { limb } = technique;
  const slot = battle.store.slot(limb);
  const classes = [
    styles.slot,
    slot.full ? styles.slotFull : '',
    slot.ready ? styles.slotReady : '',
    slot.committed ? styles.slotCommitted : '',
    slot.locked > 0 ? styles.slotLocked : '',
  ].join(' ');

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    battle.pressSlot(limb);
  };

  return (
    <button
      className={classes}
      onPointerDown={onPointerDown}
      onPointerUp={() => battle.releaseSlot()}
      onPointerCancel={() => battle.releaseSlot()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className={styles.slotFill} style={{ transform: `scaleX(${slot.fill})` }} />
      {slot.cooldown > 0 && <span className={styles.slotCooldown} style={{ transform: `scaleX(${slot.cooldown})` }} />}
      {slot.locked > 0 && <span className={styles.slotLock} style={{ transform: `scaleX(${slot.locked})` }} />}
      {slot.shatter > 0 && <span className={styles.slotShatter} style={{ transform: `scaleY(${slot.shatter})` }} />}
      <span className={styles.slotName}>{technique.name}</span>
    </button>
  );
});

/**
 * The one action button, with no text: its color says what it does (blue
 * blocking, gold with a technique on it, red guard broken).
 */
const ActionButton = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { button } = battle.store;

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    // keep getting this pointer's events even if the thumb slides off, so a block always ends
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

/**
 * The ATB gauge, as the prototype had it: one segment per bar, filling in turn
 * and lighting up when full. Below zero (exhausted), the debt shows red from
 * the left and drains as it refills. What the last tap (or blocked blow) paid
 * flashes hollow over the bars it took.
 */
const AtbGauge = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { stamina, staminaMax, payment } = battle.store;
  return (
    <div className={styles.bar}>
      <span className={styles.barLabel}>ATB</span>
      <span className={styles.atb}>
        {gaugeSegments(stamina, staminaMax).map(({ fill, debt }, i) => (
          <span key={i} className={`${styles.atbSegment} ${fill >= 1 ? styles.atbFull : ''}`}>
            <span className={styles.atbFill} style={{ width: `${fill * 100}%` }} />
            {debt > 0 && <span className={styles.atbDebt} style={{ width: `${debt * 100}%` }} />}
            {payment && <PaidGhost payment={payment} segment={i} />}
          </span>
        ))}
      </span>
      <span className={styles.barValue}>{stamina < 0 ? stamina.toFixed(1) : Math.floor(stamina)}</span>
    </div>
  );
});

/** The part of one segment a payment took, fading out; keyed by the payment so each one replays. */
const PaidGhost = ({ payment, segment }: { payment: Payment; segment: number }): React.JSX.Element | null => {
  const low = Math.max(payment.to, segment);
  const high = Math.min(payment.from, segment + 1);
  if (high <= low) return null;
  return (
    <span
      key={payment.id}
      className={styles.atbPaid}
      style={{ left: `${(low - segment) * 100}%`, width: `${(high - low) * 100}%` }}
    />
  );
};

/** The fight's outcome, as lines in the message box like School's results. */
const RESULT_LINES = { won: 'You won.', lost: 'You lost.', fled: 'You got away.' };

const ResultView = observer(({ battle }: { battle: Battle }): React.JSX.Element => (
  <>
    <div className={styles.lines}>{battle.store.result ? RESULT_LINES[battle.store.result] : ''}</div>
    <ChoiceList>
      {battle.returnTo ? (
        <Choice onHover={() => battle.hover()} onPick={() => battle.goBack()}>Continue</Choice>
      ) : (
        <>
          <Choice onHover={() => battle.hover()} onPick={() => battle.restart()}>Fight again</Choice>
          <Choice onHover={() => battle.hover()} onPick={() => battle.leave()}>Main menu</Choice>
        </>
      )}
    </ChoiceList>
  </>
));

/** Desktop testing: space is the action button, 1–4 the technique slots in the loadout's order. */
const useKeyboard = (battle: Battle): void => {
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const technique = TECHNIQUES[Number(e.key) - 1];
      if (technique) battle.pressSlot(technique.limb);
      if (e.code === 'Space') {
        e.preventDefault();
        battle.pressButton(e.timeStamp);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (TECHNIQUES[Number(e.key) - 1]) battle.releaseSlot();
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
