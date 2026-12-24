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
import { ENEMIES } from '../../data/enemies';
import { RENA_STORY } from '../../data/cutscenes';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'MainMenu',
};

/** Where each menu item goes. */
type Destination = 'continue' | 'new-game' | 'rena' | 'stories' | 'fx-lab';

/** What shows under the title: the menu's items, or a panel in their place (the settings, the opponents to fight). */
type Panel = 'items' | 'settings' | 'battle';

/**
 * The game's front door, where Boot goes once loading finishes: continue the
 * save, start a new game (both into the duel week), Rena's story (her lessons,
 * then her fight), the story list, a
 * battle (its opponents, every enemy in `ENEMIES`, listed in place of the
 * menu), the FX lab, or the settings (shown in place of the menu).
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
  /** The items, or the panel showing in their place. */
  readonly panel = observable.box<Panel>('items');

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.exit = new SceneExit(this);
    this.confirmingNewGame.set(false);
    this.panel.set('items');
  }

  create(): void {
    this.exit.fadeIn();
    this.reactOverlay.create(<MainMenuView menu={this} />, this);
  }

  /** Opens a panel in place of the items, or goes back to them (`items`). */
  show(panel: Panel): void {
    this.sound.play(panel === 'items' ? 'menu-exit' : 'choice-select');
    this.panel.set(panel);
  }

  /** A fight against an enemy in `ENEMIES`, by its key. */
  fight(enemy: string): void {
    if (this.exit.leaving) return;
    this.sound.play('choice-select');
    this.exit.to('Battle', { enemy });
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
        // the save as last written: anything since (an unsaved new game) is dropped; a week in progress picks up where it was
        if (!session.loadSlot(session.slotId)) session.newGame(session.slotId);
        this.exit.to('Week');
        return;
      case 'new-game':
        // the duel week (docs/features/004-duel-week.md) starts one when the slot has none
        session.newGame(session.slotId);
        session.save();
        this.exit.to('Week');
        return;
      case 'rena':
        this.exit.to('Dialogue', RENA_STORY);
        return;
      case 'stories':
        this.exit.to('DialogueList');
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
  const panel = menu.panel.get();
  return (
    <SceneFade leaving={menu.exit.leaving} className={styles.container}>
      {/* which build this is, and what changed: the patch notes open in a new tab */}
      <div className={styles.version}>
        <span>{T.version(BATTLE_VERSION)}</span>
        <a className={styles.patchNotes} href={PATCH_NOTES_URL} target="_blank" rel="noopener noreferrer">{T.patchNotes}</a>
      </div>
      <h1 className={styles.title}>{T.title}</h1>
      {panel === 'settings' ? (
        <div className={styles.settings}>
          <SettingsPanel settings={menu.session.settings} onChange={(changes) => menu.updateSettings(changes)} />
          <ChoiceList>
            <Choice onPick={() => menu.show('items')}>{T.main.back}</Choice>
          </ChoiceList>
        </div>
      ) : panel === 'battle' ? (
        // every enemy with a fight of its own, in the order they're defined: a new one shows up here by itself
        <nav className={styles.items}>
          <ChoiceList>
            {Object.entries(ENEMIES).map(([id, enemy]) => (
              <Choice key={id} onPick={() => menu.fight(id)} note={T.battle.health(enemy.health, enemy.rounds)}>{enemy.name}</Choice>
            ))}
            <Choice onPick={() => menu.show('items')}>{T.battle.back}</Choice>
          </ChoiceList>
        </nav>
      ) : (
        <nav className={styles.items}>
          <ChoiceList>
            {item('continue', T.main.continue, !menu.hasSave)}
            {item('new-game', menu.confirmingNewGame.get() ? T.main.confirmNewGame : T.main.newGame)}
            {item('rena', T.main.rena)}
            {item('stories', T.main.stories)}
            <Choice onPick={() => menu.show('battle')}>{T.main.battle}</Choice>
            {item('fx-lab', T.main.fxLab)}
            <Choice onPick={() => menu.show('settings')}>{T.main.settings}</Choice>
          </ChoiceList>
        </nav>
      )}
    </SceneFade>
  );
});
