import * as Phaser from 'phaser';
import * as React from 'react';
import { observable } from 'mobx';
import { observer } from 'mobx-react-lite';
import styles from './mainmenu.module.css';
import ReactOverlay from '../../plugins/ReactOverlay';
import GameSession from '../../plugins/GameSession';
import { SettingsPanel } from '../ui/SettingsPanel';
import { Choice, ChoiceList } from '../ui/Choices';
import { SceneFade } from '../ui/SceneFade';
import { SceneExit } from '../common/sceneExit';
import { MENU_TEXT } from '../../data/menuText';
import type { Settings } from '../../state/saves';
import { BATTLE_VERSION, PATCH_NOTES_URL } from '../../data/battle';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'MainMenu',
};

/** Where each menu item goes. */
type Destination = 'continue' | 'new-game' | 'stories' | 'battle' | 'battle-knight' | 'fx-lab';

/**
 * The game's front door, where Boot goes once loading finishes: continue the
 * save, start a new game (both into the school week), the story list, the
 * battle prototype, the FX lab, or the settings (shown in place of the menu).
 * Its items are the game's choices (`ChoiceList`), and it leaves like every
 * scene (`SceneExit`).
 */
export class MainMenu extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  session: GameSession;
  /** Leaving for another scene: the one fade everywhere. */
  exit: SceneExit;
  /** "New game" over a save needs a second tap. */
  readonly confirmingNewGame = observable.box(false);
  /** The settings show in place of the menu's items. */
  readonly showingSettings = observable.box(false);

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.exit = new SceneExit(this);
    this.confirmingNewGame.set(false);
    this.showingSettings.set(false);
  }

  create(): void {
    this.exit.fadeIn();
    this.reactOverlay.create(<MainMenuView menu={this} />, this);
  }

  showSettings(show: boolean): void {
    this.sound.play(show ? 'choice-select' : 'menu-exit');
    this.showingSettings.set(show);
  }

  updateSettings(changes: Partial<Settings>): void {
    this.session.updateSettings(changes);
    this.sound.play('choice-hover');
  }

  /** The session's slot has a save to continue. */
  get hasSave(): boolean {
    return this.session.saves.listSlots().some((slot) => slot.id === this.session.slotId);
  }

  pick(destination: Destination): void {
    if (this.exit.leaving) return;
    if (destination === 'continue' && !this.hasSave) return;
    if (destination === 'new-game' && this.hasSave && !this.confirmingNewGame.get()) {
      this.sound.play('choice-hover');
      this.confirmingNewGame.set(true);
      return;
    }
    this.sound.play('choice-select');
    const { session } = this;
    switch (destination) {
      case 'continue':
        // the save as last written: anything since (an unsaved new game) is dropped
        if (!session.loadSlot(session.slotId)) session.newGame(session.slotId);
        this.exit.to('School');
        return;
      case 'new-game':
        session.newGame(session.slotId);
        session.save();
        this.exit.to('School');
        return;
      case 'stories':
        this.exit.to('DialogueList');
        return;
      case 'battle':
        this.exit.to('Battle');
        return;
      case 'battle-knight':
        this.exit.to('Battle', { enemy: 'knight' });
        return;
      case 'fx-lab':
        this.exit.to('FxLab');
        return;
    }
  }
}

const T = MENU_TEXT;

const MainMenuView = observer(({ menu }: { menu: MainMenu }) => {
  const item = (destination: Destination, label: string, disabled = false) => (
    <Choice onPick={() => menu.pick(destination)} disabled={disabled}>{label}</Choice>
  );
  return (
    <SceneFade leaving={menu.exit.leaving} className={styles.container}>
      {/* which build this is, and what changed: the patch notes open in a new tab */}
      <div className={styles.version}>
        <span>{T.version(BATTLE_VERSION)}</span>
        <a className={styles.patchNotes} href={PATCH_NOTES_URL} target="_blank" rel="noopener noreferrer">{T.patchNotes}</a>
      </div>
      <h1 className={styles.title}>{T.title}</h1>
      {menu.showingSettings.get() ? (
        <div className={styles.settings}>
          <SettingsPanel settings={menu.session.settings} onChange={(changes) => menu.updateSettings(changes)} />
          <ChoiceList>
            <Choice onPick={() => menu.showSettings(false)}>{T.main.back}</Choice>
          </ChoiceList>
        </div>
      ) : (
        <nav className={styles.items}>
          <ChoiceList>
            {item('continue', T.main.continue, !menu.hasSave)}
            {item('new-game', menu.confirmingNewGame.get() ? T.main.confirmNewGame : T.main.newGame)}
            {item('stories', T.main.stories)}
            {item('battle', T.main.battle)}
            {item('battle-knight', T.main.battleKnight)}
            {item('fx-lab', T.main.fxLab)}
            <Choice onPick={() => menu.showSettings(true)}>{T.main.settings}</Choice>
          </ChoiceList>
        </nav>
      )}
    </SceneFade>
  );
});
