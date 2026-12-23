import { RIG_FRAMES } from '../../data/rigs';

/** How long each frame of swaying hair is up, in ms: a loop of the eight takes a bit over two seconds. */
export const SWAY_MS = 280;

/** Hair swaying in a loop: step it with the time that passed, and it says its frame. `frameMs` can change as it goes. */
export class Sway {
  /** How many frames in. */
  private at = 0;

  step(ms: number, frameMs = SWAY_MS): string {
    const frames = RIG_FRAMES.bangs;
    this.at = (this.at + ms / frameMs) % frames.length;
    return frames[Math.floor(this.at)];
  }
}
