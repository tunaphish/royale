import * as Phaser from 'phaser';
import type { StoryPlayer } from '../story/StoryPlayer';

/**
 * A scene's own song, looping: School's, the royale's, a fight's. Added with
 * `sound.add`, so it's destroyed when the scene shuts down (Phaser's sound
 * manager is global). A story that plays its own song pauses it (`pauseFor`).
 */
export class SceneSong {
  private sound?: Phaser.Sound.BaseSound;

  /** `play`: start now, else wait for `resume`. A missing song warns and stays silent. */
  constructor(scene: Phaser.Scene, key: string, { play = false }: { play?: boolean } = {}) {
    if (!scene.cache.audio.exists(key)) {
      console.warn(`[${scene.scene.key}] no song loaded with key: ${key}`);
      return;
    }
    const sound = scene.sound.add(key, { loop: true });
    this.sound = sound;
    if (play) sound.play();
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      sound.stop();
      sound.destroy();
      this.sound = undefined;
    });
  }

  /** Pauses whenever the player's story starts a song of its own. */
  pauseFor(player: StoryPlayer): this {
    player.onSong = () => this.pause();
    return this;
  }

  /** A cut, not a fade: tweening a WebAudio sound's volume leaves it stuck partway. */
  pause(): void {
    if (this.sound?.isPlaying) this.sound.pause();
  }

  /** Starts it, or picks it back up. */
  resume(): void {
    const { sound } = this;
    if (!sound || sound.isPlaying) return;
    if (sound.isPaused) sound.resume();
    else sound.play();
  }

  get playing(): boolean {
    return this.sound?.isPlaying ?? false;
  }
}
