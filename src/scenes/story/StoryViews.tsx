import * as React from 'react';
import { observer } from 'mobx-react-lite';

import styles from './story.module.css';
import { RichText } from '../ui/RichText';
import { Choice, ChoiceList } from '../ui/Choices';
import type { StoryPlayer } from './StoryPlayer';
import type { Message, Typing } from './storyStore';
import { PLAYER_SPEAKER } from '../../model/storyTags';
import { SCHOOL } from '../../data/school';

/** A character's name for their name plate: their school name (`The Thief`), else their key, capitalized. */
const speakerName = (key: string): string =>
  SCHOOL.students[key]?.name ?? key.charAt(0).toUpperCase() + key.slice(1);

/**
 * The stage's box. Phaser draws the background, character and foreground
 * (`StoryPlayer.stage`) inside it; this view reports where the box is, forwards
 * the pointer for parallax. `children` draw over the stage (the school's
 * constellation).
 */
export const StageView = observer((props: { player: StoryPlayer; children?: React.ReactNode }): JSX.Element => {
  const { player, children } = props;
  const stageRef = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const element = stageRef.current;
    if (!element) return;
    const report = () => player.stage.setRectFromElement(element);
    report();
    // the box moves when the layout or the window changes size
    const observer = new ResizeObserver(report);
    observer.observe(element);
    window.addEventListener('resize', report);

    // pointer events cover both mouse and touch drags
    const onPointerMove = (e: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      player.stage.setParallax(((e.clientX - rect.left) / rect.width) * 2 - 1, ((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    element.addEventListener('pointermove', onPointerMove);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', report);
      element.removeEventListener('pointermove', onPointerMove);
    };
  }, [player]);

  return (
    <div ref={stageRef} className={styles.stage}>
      {children}
    </div>
  );
});

/**
 * The message box's story content: the line being said, or the choices with
 * the line they answer dimmed above them.
 */
export const StoryBox = observer(({ player }: { player: StoryPlayer }): JSX.Element => {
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
export const MessageView = observer(({ player }: { player: StoryPlayer }): JSX.Element => {
  const { message, typing } = player.store;
  return (
    <div className={styles.actorMessage} onClick={() => player.advance()}>
      {message && <MessageLine message={message} typing={typing} />}
    </div>
  );
});

/**
 * One line, styled by who says it: a character gets a name plate, the player's
 * own words are in quotes, narration is plain italic. `answered` is the line
 * above choices: dimmed, finished. An observer, since typing changes `typing.revealed` in place.
 */
const MessageLine = observer(({ message, typing, answered }: { message: Message; typing?: Typing | null; answered?: boolean }) => {
  const { speaker } = message;
  const kind = speaker === null ? styles.narration : speaker === PLAYER_SPEAKER ? styles.playerLine : styles.characterLine;
  const classes = [styles.actorDialogue, kind, typing ? styles.typing : '', answered ? styles.answered : ''].join(' ');
  return (
    <div className={answered ? styles.answeredLine : undefined}>
      {speaker && speaker !== PLAYER_SPEAKER && <div className={styles.namePlate}>{speakerName(speaker)}</div>}
      <div className={classes}>
        <span className={styles.lineText}>
          <RichText nodes={message.nodes} revealed={typing ? typing.revealed : undefined} />
        </span>
      </div>
    </div>
  );
});

export const ChoicesView = observer(({ player }: { player: StoryPlayer }): JSX.Element => (
  <ChoiceList>
    {player.store.choices?.map((choice) => (
      <Choice key={choice.index} onPick={() => player.selectChoice(choice)}>
        <RichText nodes={choice.nodes} />
      </Choice>
    ))}
  </ChoiceList>
));
