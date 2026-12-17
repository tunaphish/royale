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
import type { EnemyTechniqueView, HitMarker, PrepareView } from './battleStore';
import type { LimbId } from '../../model/battle/types';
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
 *   round, still while preparing, with its techniques beside its limbs
 *   (tap one while preparing to read it). Hits' countdowns sit inside the ring.
 * - **Bottom:** the player's hands: the four quadrants around the one button,
 *   in the corners of the ring's limbs, the same while preparing (tap a
 *   quadrant to pick for it; the button is Fight) and fighting; the mana while
 *   preparing; the run's HUD under them.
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
 * What's drawn over the stage: the enemy's techniques beside its limbs, its
 * attack, the hits' countdowns, flee; while preparing, the picker or an enemy
 * technique popped up over it. (Popups of damage are drawn in Phaser, by `BattleStage`.)
 */
const StageOverlay = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { enemyAction, enemyActionKind, announceStyle, announceRevealed, markers, enemyTechniques, prepare, prepareBadges, picking, inspecting, phase, menu } = battle.store;
  const announceClass =
    enemyActionKind === 'stance' ? styles.announceStance
    : announceStyle === 'ink' ? styles.announceInk
    : '';
  const popup = prepare && !menu && (picking !== null || inspecting !== null);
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
      {/* a tap anywhere else on the stage closes what's popped up */}
      {popup && <div className={styles.popupScrim} onClick={() => battle.closePopup()} />}
      {prepare && !menu && prepare.enemy.map((technique, i) => prepareBadges[i] && (
        <button
          key={technique.name}
          className={`${styles.badge} ${styles.badgeTap} ${inspecting === i ? styles.badgeOpen : ''}`}
          style={{ left: `${prepareBadges[i].x * 100}%`, top: `${prepareBadges[i].y * 100}%` }}
          onClick={() => battle.inspectEnemy(i)}
          aria-label={technique.name}
        >
          {technique.icon}
        </button>
      ))}
      {prepare && !menu && picking && <Picker battle={battle} prepare={prepare} limb={picking} />}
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
 * The player's hands, the same while preparing and fighting: the four
 * quadrants in the corners of the ring's limbs (arms on top, legs below)
 * around the one button. Preparing, the mana is above them, a quadrant opens
 * its picker and the button is Fight; in a round, a quadrant puts its active
 * on the button. Between rounds and after the fight they're shown, dimmed.
 */
const Controls = observer(({ battle }: { battle: Battle }): React.JSX.Element => {
  const { prepare, phase, menu } = battle.store;
  const preparing = prepare !== null && !menu;
  const fighting = phase === 'round';
  const [leftArm, rightArm, leftLeg, rightLeg] = LIMB_ORDER;
  const quadrant = (limb: LimbId, area: string) => (
    <div className={styles.quadrantCell} style={{ gridArea: area }}>
      {preparing ? <PrepareQuadrant battle={battle} prepare={prepare} limb={limb} />
        : fighting ? <SlotButton battle={battle} limb={limb} />
        : <IdleQuadrant battle={battle} limb={limb} />}
    </div>
  );
  return (
    <>
      {preparing ? <ManaLine prepare={prepare} /> : <div className={styles.manaSpace} />}
      <div className={styles.dial}>
        {quadrant(leftArm, 'la')}
        {quadrant(rightArm, 'ra')}
        {quadrant(leftLeg, 'll')}
        {quadrant(rightLeg, 'rl')}
        <div className={styles.buttonCell}>
          {preparing ? (
            <button className={styles.fight} onClick={() => battle.startRound()} disabled={!prepare.canStart}>
              {BATTLE_TEXT.prepare.fight}
            </button>
          ) : fighting ? <ActionButton battle={battle} /> : <div className={`${styles.activate} ${styles['mode-idle']}`} />}
        </div>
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

/** A quadrant while preparing: what's on it (an active filled, a basic plain) and its passives; tap to open its picker (gold while open). */
const PrepareQuadrant = observer(({ battle, prepare, limb }: { battle: Battle; prepare: PrepareView; limb: LimbId }): React.JSX.Element | null => {
  const quadrant = prepare.quadrants.find((q) => q.limb === limb);
  if (!quadrant) return null;
  const open = battle.store.picking === limb;
  return (
    <button
      className={`${styles.slot} ${quadrant.basic ? styles.slotBasic : styles.slotFull} ${open ? styles.slotCommitted : ''}`}
      onClick={() => battle.openPicker(limb)}
    >
      {!quadrant.basic && <span className={styles.slotFill} />}
      <span className={styles.slotName}>{quadrant.name}</span>
      {quadrant.passives.length > 0 && <span className={styles.slotPassives}>{quadrant.passives.join('')}</span>}
    </button>
  );
});

/** A quadrant between rounds or after the fight: its loadout, not tappable. */
const IdleQuadrant = observer(({ battle, limb }: { battle: Battle; limb: LimbId }): React.JSX.Element => {
  const quadrant = battle.store.quadrant(limb);
  return (
    <div className={`${styles.slot} ${quadrant?.name ? styles.slotFull : ''}`}>
      {quadrant?.name && <span className={styles.slotFill} />}
      <span className={styles.slotName}>{quadrant?.name}</span>
      {quadrant && quadrant.passives.length > 0 && <span className={styles.slotPassives}>{quadrant.passives.map((p) => p.icon).join('')}</span>}
    </div>
  );
});

/**
 * The picker, popped up over the stage from a quadrant: every active the
 * player owns, each with its cost and what it does (on this quadrant
 * highlighted, on another named), then the passives that sit on this
 * quadrant. Picking an active puts it here (or takes it off, back to the
 * basic) and closes it; passives toggle and leave it open.
 */
const Picker = observer(({ battle, prepare, limb }: { battle: Battle; prepare: PrepareView; limb: LimbId }): React.JSX.Element => {
  const T = BATTLE_TEXT.prepare;
  const here = prepare.quadrants.find((q) => q.limb === limb)?.name;
  const passives = prepare.passives.filter((passive) => passive.quadrant === limb);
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
            highlight={choice.name === here}
            disabled={choice.disabled}
            onPick={() => battle.choose(choice.id)}
            note={choice.on && choice.name !== here ? T.limb(choice.on) : undefined}
            aside={T.cost(choice.cost)}
          >
            {choice.name}
            <span className={styles.description}>{choice.description}</span>
          </Choice>
        ))}
      </ChoiceList>
      {passives.length > 0 && (
        <>
          <p className={styles.popupLine}>{T.passives}</p>
          <ChoiceList>
            {passives.map((passive) => (
              <Choice
                key={passive.id}
                highlight={passive.on}
                disabled={passive.disabled}
                onPick={() => battle.choosePassive(passive.id)}
                aside={T.cost(passive.cost)}
              >
                {passive.icon} {passive.name}
                <span className={styles.description}>{passive.description}</span>
              </Choice>
            ))}
          </ChoiceList>
        </>
      )}
    </div>
  );
});

/** An enemy technique, popped up over the stage from its badge: its limb and what it does. */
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
        <span className={styles.enemyName}>{technique.icon} {technique.name}</span> <span className={styles.enemyLimb}>{T.limb(technique.limb)}</span>
        <span className={styles.description}>{technique.description}</span>
      </p>
    </div>
  );
};

/**
 * A quadrant's slot in a round: its active's name and its passives' icons.
 * Lit and glowing while the active is ready: tap it to put it on the action
 * button (tap again to take it off). Without a whole use in its gauge it's
 * dark, the dark draining from the top as the next use refills. An active
 * that holds more than one use shows a pip for each, lit for those in it.
 */
const SlotButton = observer((props: { battle: Battle; limb: LimbId }): React.JSX.Element => {
  const { battle, limb } = props;
  const quadrant = battle.store.quadrant(limb);
  const slot = battle.store.slot(limb);
  const name = quadrant?.name ?? null;
  const classes = [
    styles.slot,
    name ? styles.slotFull : '',
    slot.ready ? styles.slotReady : '',
    slot.committed ? styles.slotCommitted : '',
  ].join(' ');

  return (
    <button
      className={classes}
      onPointerDown={() => battle.tapSlot(limb)}
      onContextMenu={(e) => e.preventDefault()}
      disabled={!name}
    >
      {name && <span className={styles.slotFill} />}
      {slot.cooldown > 0 && <span className={styles.slotCooldown} style={{ transform: `scaleY(${slot.cooldown})` }} />}
      <span className={styles.slotName}>{name}</span>
      {/* free taps left on it, while it's committed */}
      {slot.taps > 0 && <span className={styles.slotTaps}>{BATTLE_TEXT.hud.taps(slot.taps)}</span>}
      {slot.maxCharges > 1 && (
        <span className={styles.slotCharges} aria-hidden>
          {Array.from({ length: slot.maxCharges }, (_, i) => <span key={i} className={i < slot.charges ? styles.chargeFull : styles.chargeEmpty} />)}
        </span>
      )}
      {quadrant && quadrant.passives.length > 0 && (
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
