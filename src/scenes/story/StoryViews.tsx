import type { MarkupNode } from '../ui/markup';
import * as React from 'react';
import { observer } from 'mobx-react-lite';
import { motion } from 'framer-motion';

import styles from './story.module.css';
import { RichText } from '../ui/RichText';
import { Choice, ChoiceList } from '../ui/Choices';
import type { StoryPlayer } from './StoryPlayer';
import { CARD_MS, StoryStore, type Iris, type Message, type Typing } from './storyStore';
import { PLAYER_SPEAKER } from '../../model/storyTags';

/**
 * The stage, filling its container (`styles.container`), with the message box
 * (`styles.menu`) over its bottom. Phaser draws the background, character and
 * foreground (`StoryPlayer.stage`) in it; this view reports where it is and how
 * much of it is in view above the box (`Stage.viewHeight`), and forwards the
 * pointer for parallax. `children` draw over the part in view (the week's
 * map, the battle's countdowns). Anything with a stage will do, not only
 * a story player.
 */
export const StageView = observer((props: { player: Pick<StoryPlayer, 'stage'>; children?: React.ReactNode }): React.JSX.Element => {
  const { player, children } = props;
  // a story player's iris transition, if it has one
  const iris = 'store' in player && player.store instanceof StoryStore ? player.store.iris : null;
  const stageRef = React.useRef<HTMLDivElement>(null);
  const viewRef = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const element = stageRef.current;
    const view = viewRef.current;
    if (!element || !view) return;
    const report = () => player.stage.setRectFromElement(element, view);
    report();
    // the box moves when the layout or the window changes size, and the part in view with it
    const observer = new ResizeObserver(report);
    observer.observe(element);
    observer.observe(view);
    window.addEventListener('resize', report);

    // pointer events cover both mouse and touch drags
    const onPointerMove = (e: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      player.stage.setParallax(((e.clientX - rect.left) / rect.width) * 2 - 1, ((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    // the whole screen, since the message box and what's in view sit over the stage
    const area = element.parentElement ?? element;
    area.addEventListener('pointermove', onPointerMove);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', report);
      area.removeEventListener('pointermove', onPointerMove);
    };
  }, [player]);

  return (
    <>
      <div ref={stageRef} className={styles.stage}>
        {iris && <IrisView key={iris.id} iris={iris} />}
      </div>
      <div ref={viewRef} className={styles.stageView}>
        {children}
      </div>
    </>
  );
});

/**
 * An iris transition (`#transition iris`): a circle in the middle of the
 * stage, everything outside it the stage's black, closing to nothing (`out`)
 * or opening from it (`in`). Fully open, it's just wider than the stage's
 * diagonal, so the whole transition shows.
 */
const IrisView = ({ iris }: { iris: Iris }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState<number | null>(null);
  // measured before the first paint, so the circle starts at the right size
  React.useLayoutEffect(() => {
    const box = ref.current;
    if (box) setOpen(Math.hypot(box.clientWidth, box.clientHeight) + 4);
  }, []);
  const [from, to] = iris.direction === 'out' ? [open, 0] : [0, open];
  return (
    <div ref={ref} className={styles.irisBox}>
      {open !== null && (
        <motion.div
          className={styles.iris}
          initial={{ width: from! }}
          animate={{ width: to! }}
          transition={{ duration: iris.ms / 1000, ease: 'easeInOut' }}
        />
      )}
    </div>
  );
};

/**
 * The message box's story content: the line being said, or the choices with
 * the line they answer dimmed above them.
 */
export const StoryBox = observer(({ player }: { player: StoryPlayer }): React.JSX.Element => {
  const { choices, message } = player.store;
  if (!choices) return <MessageView player={player} />;
  return (
    <div className={styles.dialogueOptions}>
      {message && <MessageLine message={message} answered />}
      <ChoicesView player={player} />
    </div>
  );
});

/** The line in the message box; a tap finishes typing, then continues. */
export const MessageView = observer(({ player }: { player: StoryPlayer }): React.JSX.Element => {
  const { message, typing } = player.store;
  return (
    <div className={styles.actorMessage} onClick={() => player.advance()}>
      {message && <MessageLine message={message} typing={typing} />}
    </div>
  );
});

/**
 * One line, styled by who says it: a character's line is plain, the player's
 * own words are in quotes, narration is italic. No name plate: the stage shows who's talking. `answered` is the line
 * above choices: dimmed, finished. An observer, since typing changes `typing.revealed` in place.
 */
const MessageLine = observer(({ message, typing, answered }: { message: Message; typing?: Typing | null; answered?: boolean }) => {
  const { speaker } = message;
  const kind = speaker === null ? styles.narration : speaker === PLAYER_SPEAKER ? styles.playerLine : '';
  const classes = [styles.actorDialogue, kind, typing ? styles.typing : '', answered ? styles.answered : ''].join(' ');
  return (
    <div className={answered ? styles.answeredLine : undefined}>
      <div className={classes}>
        <span className={styles.lineText}>
          <RichText nodes={message.nodes} revealed={typing ? typing.revealed : undefined} />
        </span>
      </div>
    </div>
  );
});

/**
 * The story's choices. A choice's `<outcome>` (what picking it does, in game
 * terms) shows on its own line under the flavour: `Participate<outcome>Lose 8 HP</outcome>`.
 */
export const ChoicesView = observer(({ player }: { player: StoryPlayer }): React.JSX.Element => (
  <ChoiceList>
    {player.store.choices?.map((choice) => {
      const isOutcome = (node: MarkupNode) => node.kind === 'element' && node.tag === 'outcome';
      const outcome = choice.nodes.filter(isOutcome).flatMap((node) => (node.kind === 'element' ? node.children : []));
      return (
        <Choice key={choice.index} onPick={() => player.selectChoice(choice)} detail={outcome.length > 0 ? <RichText nodes={outcome} /> : undefined}>
          <RichText nodes={choice.nodes.filter((node) => !isOutcome(node))} />
        </Choice>
      );
    })}
  </ChoiceList>
));

/**
 * A transition card over the whole screen (`#card`, a day's card):
 * fades in, holds so it can be read, and fades out, all in `CARD_MS`. It
 * takes no input. Put it last in a screen's root, which must be positioned.
 */
export const CardView = observer(({ player }: { player: StoryPlayer }) => {
  const { card } = player.store;
  if (!card) return null;
  return (
    <motion.div
      key={card.id}
      className={styles.card}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: CARD_MS / 1000, times: [0, 0.25, 0.75, 1], ease: 'easeInOut' }}
    >
      {card.title && <span className={styles.cardTitle}>{card.title}</span>}
      <span className={styles.cardText}>{card.text}</span>
    </motion.div>
  );
});
