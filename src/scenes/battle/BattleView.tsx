import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { observer } from 'mobx-react-lite';

import story from '../story/story.module.css';
import styles from './battle.module.css';
import { StageView } from '../story/StoryViews';
import type { Battle } from './Battle';
import { ACTIONS, ACTION_ORDER } from '../../data/battle';
import { Choice, ChoiceList } from '../ui/Choices';

/**
 * The battle screen, laid out like every story screen (Dialogue, School): the
 * stage on top (enemy and ring, drawn by Phaser) with the enemy's health, its
 * action and the hits' countdown boxes over it; the message box below with the
 * player's health and stamina, the four actions, and the activate button at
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
  const { enemyName, enemyHealth, enemyMaxHealth, enemyAction, markers, popups } = battle.store;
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
              {enemyAction}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {markers.map((marker) => (
        <div
          key={marker.id}
          className={styles.marker}
          style={{ left: `${marker.x * 100}%`, top: `${marker.y * 100}%`, borderColor: marker.color }}
        >
          <div
            className={styles.markerFill}
            style={{ backgroundColor: marker.color, animationDuration: `${marker.durationMs}ms` }}
          />
          <span className={styles.markerName}>{marker.name}</span>
        </div>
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

const PlayerBars = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { playerHealth, playerMaxHealth, stamina, staminaMax, hurtCount } = battle.store;
  return (
    <div className={styles.bars}>
      {/* a new key on each hurt replays the shake */}
      <div key={hurtCount} className={hurtCount > 0 ? styles.hurtBar : undefined}>
        <Bar label="HP" value={playerHealth} max={playerMaxHealth} className={styles.health} />
      </div>
      <Bar label="Stamina" value={stamina} max={staminaMax} className={styles.stamina} />
    </div>
  );
});

/** A labelled bar, like School's stat bars. */
const Bar = ({ label, value, max, className = styles.health }: { label: string; value: number; max: number; className?: string }) => (
  <div className={styles.bar}>
    <span className={styles.barLabel}>{label}</span>
    <span className={styles.barTrack}>
      <span className={className} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </span>
    <span className={styles.barValue}>{value}</span>
  </div>
);

/** The four actions and the activate button. */
const Actions = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { readied, stamina, blocking, stunned } = battle.store;
  const enabled = battle.canActivate() || blocking;
  const action = readied ? ACTIONS[readied] : null;

  let label = 'Pick an action';
  if (stunned) label = 'Guard broken';
  else if (action?.kind === 'block') label = blocking ? 'Blocking…' : 'Hold to block';
  else if (action) label = action.name;

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    // keep getting this pointer's events even if the thumb slides off, so a block always ends
    e.currentTarget.setPointerCapture(e.pointerId);
    battle.press(e.timeStamp);
  };

  return (
    <>
      <ChoiceList>
        {ACTION_ORDER.map((id) => {
          const def = ACTIONS[id];
          const cost = def.kind === 'block' ? `${def.costPerSecond}/s` : `${def.cost}`;
          const affordable = def.kind === 'block' ? stamina > 0 : stamina >= def.cost;
          return (
            <Choice
              key={id}
              onPick={() => battle.ready(id)}
              onHover={() => battle.hover()}
              highlight={readied === id}
              note={def.kind === 'block' ? '(hold)' : undefined}
              aside={<span className={affordable ? undefined : styles.short}>{cost}</span>}
            >
              {def.name}
            </Choice>
          );
        })}
      </ChoiceList>
      <button
        className={`${styles.activate} ${blocking ? styles.held : ''}`}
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
const ResultView = observer(({ battle }: { battle: Battle }): React.JSX.Element => (
  <>
    <div className={styles.lines}>{battle.store.result === 'won' ? 'You won.' : 'You lost.'}</div>
    <ChoiceList>
      <Choice onHover={() => battle.hover()} onPick={() => battle.restart()}>Fight again</Choice>
      <Choice onHover={() => battle.hover()} onPick={() => battle.leave()}>Main menu</Choice>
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
