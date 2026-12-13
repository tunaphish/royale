import * as Phaser from 'phaser';
import * as React from 'react';
import { observer } from 'mobx-react-lite';
import styles from './dialoguelist.module.css';
import ReactOverlay from '../../plugins/ReactOverlay';
import { STORY_KEYS } from '../../assets/manifest';
import { MENU_TEXT } from '../../data/menuText';
import { SceneExit } from '../common/sceneExit';
import { Choice, ChoiceList } from '../ui/Choices';
import { SceneFade } from '../ui/SceneFade';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'DialogueList',
};

/**
 * List of ink stories in the game, and the way back to the main menu. Each one
 * plays from the top. Its items are the game's choices (`ChoiceList`).
 */
export class DialogueList extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  /** Leaving for another scene: the one fade everywhere. */
  exit: SceneExit;

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.exit = new SceneExit(this);
  }

  create(): void {
    this.exit.fadeIn();
    this.reactOverlay.create(<DialogueListView list={this} />, this);
  }

  /** Plays a story from the top. */
  play(storyKey: string): void {
    if (this.exit.leaving) return;
    this.sound.play('choice-select');
    this.exit.to('Dialogue', { storyKey });
  }

  back(): void {
    if (this.exit.leaving) return;
    this.sound.play('menu-exit');
    this.exit.to('MainMenu');
  }
}

const DialogueListView = observer(({ list }: { list: DialogueList }) => (
  <SceneFade leaving={list.exit.leaving} className={styles.container}>
    <h1 className={styles.title}>{MENU_TEXT.stories.title}</h1>
    <div className={styles.list}>
      <ChoiceList>
        {STORY_KEYS.map((storyKey) => (
          <Choice key={storyKey} onPick={() => list.play(storyKey)}>{storyKey}</Choice>
        ))}
      </ChoiceList>
    </div>
    <div className={styles.back}>
      <ChoiceList>
        <Choice onPick={() => list.back()}>{MENU_TEXT.stories.back}</Choice>
      </ChoiceList>
    </div>
  </SceneFade>
));
