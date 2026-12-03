import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';

import story from '../story/story.module.css';
import styles from './battle.module.css';
import { StageView } from '../story/StoryViews';
import type { Battle } from './Battle';
import { ACTIONS, ACTION_ORDER } from '../../data/battle';
import { Choice, ChoiceList } from '../ui/Choices';
import type { HitMarker, Payment } from './battleStore';
import { gaugeSegments } from '../../model/battle';

/**
 * The battle screen, laid out like every story screen (Dialogue, School): the
 * stage on top (enemy and ring, drawn by Phaser) with the enemy's health, its
 * action and the hits' countdown boxes over it; the message box below with the
 * player's health and ATB gauge, the four actions, and the activate button at
 * the bottom, in reach of a thumb.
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
          {result ? <ResultView battle={battle} /> : <Actions battle={battle} />}
        </div>
      </div>
    </motion.div>
  );
});

/** What's drawn over the stage: the enemy's health, its action, the hits' countdowns, popups. */
const StageOverlay = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { enemyName, enemyHealth, enemyMaxHealth, enemyAction, announceRevealed, markers, popups } = battle.store;
  return (
    <>
      <div className={styles.enemyBar}>
        <Bar label={enemyName} value={enemyHealth} max={enemyMaxHealth} />
      </div>
      <div className={styles.announce}>
        {/* slams in, then fades away once the hits are on the ring */}
        <AnimatePresence>
          {enemyAction && (
            <motion.div
              key={enemyAction}
              className={styles.announceBox}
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
 * A hit's countdown box, centred inside its arc. It drains with the battle
 * clock, so it holds through hit-stops and pauses and empties as the hit lands.
 */
const MarkerView = observer(({ marker, battle }: { marker: HitMarker; battle: Battle }): React.JSX.Element => {
  const { clock } = battle.store;
  const left = Math.min(1, Math.max(0, (marker.landsAt - clock) / (marker.landsAt - marker.shownAt)));
  return (
    <div
      className={styles.marker}
      style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%`, borderColor: marker.color }}
    >
      <div className={styles.markerFill} style={{ backgroundColor: marker.color, transform: `scaleX(${left})` }} />
      <span className={styles.markerName}>{marker.name}</span>
    </div>
  );
});

const PlayerBars = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { playerHealth, playerMaxHealth, hurtCount, hurtHard, shortCount } = battle.store;
  return (
    <div className={styles.bars}>
      {/* a new key on each hurt replays the shake, harder for a blow taken in debt */}
      <div key={hurtCount} className={hurtCount > 0 ? (hurtHard ? styles.hurtBarHard : styles.hurtBar) : undefined}>
        <Bar label="HP" value={playerHealth} max={playerMaxHealth} className={styles.health} />
      </div>
      {/* and on each pick below zero */}
      <div key={`short-${shortCount}`} className={shortCount > 0 ? styles.shortShake : undefined}>
        <AtbGauge battle={battle} />
      </div>
    </div>
  );
});

/**
 * The ATB gauge: one segment per bar, filling in turn and lighting up when
 * full. Below zero, the debt shows red from the left and drains as it refills.
 * What the last pick paid flashes hollow over the bars it took.
 */
const AtbGauge = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { atbShown, atbBars, inDebt, payment } = battle.store;
  return (
    <div className={styles.bar}>
      <span className={styles.barLabel}>ATB</span>
      <span className={styles.atb}>
        {gaugeSegments(atbShown, atbBars).map(({ fill, debt }, i) => (
          <span key={i} className={`${styles.atbSegment} ${fill >= 1 ? styles.atbFull : ''}`}>
            <span className={styles.atbFill} style={{ width: `${fill * 100}%` }} />
            {debt > 0 && <span className={styles.atbDebt} style={{ width: `${debt * 100}%` }} />}
            {payment && <PaidGhost payment={payment} segment={i} />}
          </span>
        ))}
      </span>
      <span className={`${styles.barValue} ${inDebt ? styles.short : ''}`}>
        {inDebt ? atbShown.toFixed(1) : Math.floor(atbShown)}
      </span>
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

/** A labelled bar, like School's stat bars. */
const Bar = (props: { label: string; value: number; max: number; className?: string }) => {
  const { label, value, max, className = styles.health } = props;
  const percent = (n: number) => `${max ? Math.min(100, (n / max) * 100) : 0}%`;
  return (
    <div className={styles.bar}>
      <span className={styles.barLabel}>{label}</span>
      <span className={styles.barTrack}>
        <span className={className} style={{ width: percent(value) }} />
      </span>
      <span className={styles.barValue}>{value}</span>
    </div>
  );
};

/** The four actions, each with its cost in bars, and the activate button. */
const Actions = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { readied, blocking, stunned, shortCount, inDebt } = battle.store;
  const enabled = (readied !== null && !stunned) || blocking;
  const action = readied ? ACTIONS[readied] : null;
  // only block can be readied and still not work: it needs some ATB
  const tired = action?.kind === 'block' && !blocking && !stunned && !battle.canActivate();

  let label = inDebt ? 'Recovering…' : 'Pick an action';
  if (stunned) label = 'Guard broken';
  else if (tired) label = 'Out of ATB';
  else if (action?.kind === 'block') label = blocking ? 'Blocking…' : 'Hold to block';
  else if (action) label = action.name;

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    // keep getting this pointer's events even if the thumb slides off, so a block always ends
    e.currentTarget.setPointerCapture(e.pointerId);
    battle.press(e.timeStamp);
  };

  return (
    <>
      {/* dimmed below zero, when nothing can be picked (a tap still says so) */}
      <div className={inDebt ? styles.inDebt : undefined}>
        <ChoiceList>
          {ACTION_ORDER.map((id) => {
            const def = ACTIONS[id];
            const cost = def.kind === 'block' ? `${'●'.repeat(def.costPerSecond)}/s` : '●'.repeat(def.cost);
            const affordable = battle.canAfford(id);
            return (
              <Choice
                key={id}
                onPick={() => battle.ready(id)}
                onHover={() => battle.hover()}
                highlight={readied === id}
                note={def.kind === 'block' ? '(hold)' : undefined}
                aside={<span className={`${styles.pips} ${affordable ? '' : styles.short}`}>{cost}</span>}
              >
                {def.name}
              </Choice>
            );
          })}
        </ChoiceList>
      </div>
      {battle.fleeable && (
        <ChoiceList>
          <Choice onPick={() => battle.flee()} onHover={() => battle.hover()} note="(costs gold, HP and ELO)">Flee</Choice>
        </ChoiceList>
      )}
      <button
        // a new key on each pick below zero replays the shake
        key={`short-${shortCount}`}
        className={`${styles.activate} ${blocking ? styles.held : ''} ${tired ? styles.tired : ''} ${shortCount > 0 ? styles.shortShake : ''}`}
        disabled={!enabled}
        onPointerDown={onPointerDown}
        onPointerUp={() => battle.release()}
        onPointerCancel={() => battle.release()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {label}
      </button>
    </>
  );
});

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

/** Desktop testing: 1–4 ready an action, space is the activate button. */
const useKeyboard = (battle: Battle): void => {
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const index = Number(e.key) - 1;
      if (index >= 0 && index < ACTION_ORDER.length) battle.ready(ACTION_ORDER[index]);
      if (e.code === 'Space') {
        e.preventDefault();
        battle.press(e.timeStamp);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') battle.release();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [battle]);
};
