import { makeAutoObservable } from 'mobx';

import type { MarkupNode } from '../ui/markup';
import type { Speaker } from '../../model/storyTags';

/** A line of text from ink, parsed for markup like `<frenzy>`. */
export type Line = { text: string; nodes: MarkupNode[] };

/** A line in the message box, and who says it: a character, the player (`you`), or nobody (narration). */
export type Message = Line & { speaker: Speaker };
export type Choice = { index: number; nodes: MarkupNode[] };

/** The message being typed out: `revealed` of its `length` letters show. */
export type Typing = { revealed: number; length: number };

export type Portrait = { character: string; emotion?: string };

/** An iris closing on the middle of the stage (`out`) or opening from it (`in`), over `ms`. */
export type Iris = { direction: 'in' | 'out'; ms: number; id: number };

/** A transition card over the whole screen: a title (a day's name) and its text. `id` tells one from the next. */
export type Card = { title?: string; text: string; id: number };

/** How long a transition card plays: it fades in, holds so it can be read, and fades out. */
export const CARD_MS = 3600;

/**
 * What a story screen shows: the stage's pictures, and the message box's
 * line, choices and typing. `StoryPlayer` fills it from ink; screens like
 * Scenes can also set the stage themselves when no story is playing.
 */

export class StoryStore {
  // the script sets the whole stage with #bg / #enter / #foreground / #still
  background: string | null = null;
  portrait: Portrait | null = null;
  foreground: string | null = null;
  /** Draw the foreground lit from behind (`#foreground <key> backlit`). */
  foregroundBacklit = false;
  /** A still (`#still <key>`): a key in `images/stills/`, shown in place of the character and foreground. */
  still: string | null = null;
  /** The still changes at once, with no fade (`#still <key> cut`). */
  stillCut = false;

  /** The last line said. It stays, dimmed, above the choices that answer it. */
  message: Message | null = null;
  typing: Typing | null = null;
  choices: Choice[] | null = null;

  /** A story is playing: the message box belongs to it. */
  playing = false;
  /** The story plays itself (`PlayOptions.clock`): taps do nothing, so nothing asks for one. */
  auto = false;

  /** An iris transition drawing over the stage (`StageView`); `id` tells one from the next. */
  iris: Iris | null = null;
  /** A transition card over the whole screen (`CardView`), from `#card` or the screen (a day's card). */
  card: Card | null = null;

  constructor() {
    makeAutoObservable(this);
  }

  setBackground(background: string | null): void {
    this.background = background;
  }

  setPortrait(portrait: Portrait | null): void {
    this.portrait = portrait;
  }

  setForeground(foreground: string | null, backlit = false): void {
    this.foreground = foreground;
    this.foregroundBacklit = backlit;
  }

  setStill(still: string | null, cut = false): void {
    this.stillCut = cut;
    this.still = still;
  }

  setMessage(message: Message | null): void {
    this.message = message;
    this.choices = null;
  }

  setTyping(typing: Typing | null): void {
    this.typing = typing;
  }

  setRevealed(revealed: number): void {
    if (this.typing) this.typing.revealed = revealed;
  }

  setChoices(choices: Choice[] | null): void {
    this.choices = choices;
  }

  setCard(card: Card | null): void {
    this.card = card;
  }

  setIris(iris: Iris | null): void {
    this.iris = iris;
  }

  setPlaying(playing: boolean, auto = false): void {
    this.playing = playing;
    this.auto = auto;
  }

  /** Clears the message box. */
  clearText(): void {
    this.message = null;
    this.typing = null;
    this.choices = null;
  }
}
