import * as Phaser from 'phaser';
import * as React from 'react';
import { SceneExit } from '../common/sceneExit';
import ReactOverlay from '../../plugins/ReactOverlay';
import GameSession from '../../plugins/GameSession';
import type { FxSystem } from '../../fx/FxSystem';
import { Stage } from '../../stage/Stage';
import { StoryPlayer } from '../story/StoryPlayer';
import { DialogueView } from './DialogueView';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Dialogue',
};

export type DialogueData = {
  storyKey: string;
  /** The scene it leads to, instead of back to the story list. */
  next?: { scene: string; data?: object };
};

/**
 * Plays one ink story, then goes back to the story list, or on to the scene it leads to (`next`). The story itself
 * runs in a `StoryPlayer`, shared with other screens that play stories.
 */
export class Dialogue extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  session: GameSession;
  fx: FxSystem;
  player: StoryPlayer;
  /** Leaving for another scene: the one fade everywhere. */
  exit: SceneExit;

  private storyKey: string;
  private next: DialogueData['next'];

  constructor() {
    super(sceneConfig);
  }

  init(data: DialogueData): void {
    if (!data.storyKey) {
      throw new Error('[Dialogue] started without a storyKey');
    }
    this.storyKey = data.storyKey;
    this.next = data.next;
    this.exit = new SceneExit(this);

    // leaving the scene is an autosave checkpoint, for anything ink changed
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.session.save());
  }

  create(): void {
    this.player = new StoryPlayer(this, new Stage(this, this.fx));
    this.exit.fadeIn();
    this.reactOverlay.create(<DialogueView dialogue={this} />, this);
    void this.player.play(this.storyKey).then(() => this.exit.to(this.next?.scene ?? 'DialogueList', this.next?.data));
  }
}
