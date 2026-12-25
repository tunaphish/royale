import * as Phaser from 'phaser';
import type { StoryPlayer } from '../story/StoryPlayer';
import type { TimedSong } from './songClock';

/**
 * A scene's own song, looping: the week's, a fight's. Added with
 * `sound.add`, so it's destroyed when the scene shuts down (Phaser's sound
 * manager is global). A story that plays its own song pauses it (`pauseFor`).
 */
export class SceneSong implements TimedSong {
  private sound?: Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound;

  /** `play`: start now, else wait for `resume`. A missing song warns and stays silent. */
  constructor(private readonly scene: Phaser.Scene, key: string, { play = false }: { play?: boolean } = {}) {
    if (!scene.cache.audio.exists(key)) {
      console.warn(`[${scene.scene.key}] no song loaded with key: ${key}`);
      return;
    }
    const sound = scene.sound.add(key, { loop: true }) as Phaser.Sound.WebAudioSound;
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

  /** Plays it from `ms` in, wherever it was. */
  start(ms: number): void {
    this.sound?.play({ seek: ms / 1000, loop: true });
  }

  /** How loud it is, 0 to 1. */
  setVolume(volume: number): void {
    this.sound?.setVolume(volume);
  }

  /** How far in it is, in ms, or null when it isn't playing. */
  get at(): number | null {
    return this.sound?.isPlaying ? this.sound.seek * 1000 : null;
  }

  /** The browser hasn't let the page make sound yet. */
  get locked(): boolean {
    return this.scene.sound.locked;
  }

  get playing(): boolean {
    return this.sound?.isPlaying ?? false;
  }
}
