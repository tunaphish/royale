import * as Phaser from 'phaser';
import { ROYALE } from '../../data/royale';
import { ROYALE_TEXT as T } from '../../data/royale/text';
import type { RunEvent } from '../../model/royale/types';
import type { StoryPlayer } from '../story/StoryPlayer';
import type { Rewards } from '../school/Rewards';

/** How long the stage takes to go to black, and back, when the player arrives somewhere. */
const ARRIVE_FADE_MS = 800;
/** The song that loops through the royale. */
const ROYALE_MUSIC = 'palace';

/**
 * What the royale shows in Phaser, on the story stage (`StoryPlayer`): the
 * place, lit or dark, whoever's on it, the royale's song, and rewards. The
 * scene tells it where the player is and hands it the rules' events, the way
 * Battle hands `BattleStage` the duel's; it doesn't touch the run.
 */
export class RoyaleStage {
  private music?: Phaser.Sound.BaseSound;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: StoryPlayer,
    private readonly rewards: Rewards,
  ) {
    this.startMusic();
  }

  /** The place, lit or dark, and who's on it (a student or creature waiting to fight; `undefined` leaves the stage's as it is). */
  showPlace(place: string, { dark, onStage }: { dark: boolean; onStage?: string | null }): void {
    this.player.showPlace(place, { dark });
    if (onStage !== undefined) this.setPortrait(onStage);
  }

  /** Someone on the stage, or no one. */
  setPortrait(character: string | null): void {
    this.player.store.setPortrait(character ? { character } : null);
  }

  /** Arriving: the stage goes to black, is cleared, and lights up on the place, with the royale's song. */
  async arrive(place: string, dark: boolean): Promise<void> {
    await this.player.fade('out', ARRIVE_FADE_MS);
    this.player.reset();
    this.showPlace(place, { dark, onStage: null });
    this.resumeMusic();
    await this.player.fade('in', ARRIVE_FADE_MS);
  }

  /** Gold and loot from the rules' events, as School's rewards. */
  showEvents(events: RunEvent[], gold: number): void {
    for (const event of events) {
      if (event.kind !== 'beatFauna' && event.kind !== 'beatStudent') continue;
      this.rewards.showGoldChange(event.gold, gold);
      if (event.kind === 'beatStudent' && event.relic) this.showLoot(event.relic);
      if (event.reward) this.showLoot(event.reward);
    }
  }

  /** A banner and the reward sound for something picked up. */
  showLoot(id: string): void {
    const name = id === 'potion' ? T.loot.potion : ROYALE.relics[id]?.name ?? ROYALE.rewards[id]?.name;
    if (name) this.rewards.announce(T.loot.got(name));
  }

  /** The royale's song, if a story's song paused it. */
  resumeMusic(): void {
    const { music } = this;
    if (!music || music.isPlaying) return;
    if (music.isPaused) music.resume();
    else music.play();
  }

  private startMusic(): void {
    const { scene } = this;
    if (!scene.cache.audio.exists(ROYALE_MUSIC)) return;
    const music = scene.sound.add(ROYALE_MUSIC, { loop: true });
    this.music = music;
    music.play();
    // a story's own song pauses it
    this.player.onSong = () => {
      if (music.isPlaying) music.pause();
    };
    // music is added, so it goes when the scene does
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      music.stop();
      music.destroy();
      this.music = undefined;
    });
  }
}
