import type * as Phaser from 'phaser';
import { observable } from 'mobx';

/** Every change of scene fades to black over this long, and the next fades in over the same. */
export const SCENE_FADE_MS = 500;

/**
 * Leaving a scene for another, the same way everywhere: the camera fades to
 * black (and the UI with it, `SceneFade`), then the next scene starts. Made in
 * each scene's `init`, so it's fresh every start.
 */
export class SceneExit {
  private readonly leavingBox = observable.box(false);

  constructor(private readonly scene: Phaser.Scene) {}

  /** Fading out to the next scene: nothing more can be picked. Observable. */
  get leaving(): boolean {
    return this.leavingBox.get();
  }

  /** The scene fading in from black, as it starts. */
  fadeIn(): void {
    this.scene.cameras.main.fadeIn(SCENE_FADE_MS);
  }

  /** Fades out and starts `key` with `data`. False if already leaving. */
  to(key: string, data?: object): boolean {
    if (this.leaving) return false;
    this.leavingBox.set(true);
    this.scene.cameras.main.fadeOut(SCENE_FADE_MS);
    this.scene.time.delayedCall(SCENE_FADE_MS, () => this.scene.scene.start(key, data));
    return true;
  }
}
