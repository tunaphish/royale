/** What the clock needs of a song (`SceneSong`). */
export interface TimedSong {
  /** The browser hasn't let the page make sound yet (nothing has been tapped). */
  readonly locked: boolean;
  /** How far into it the song is, in ms, or null when it isn't playing. */
  readonly at: number | null;
  start(ms: number): void;
}

/**
 * Time as a song tells it, so what's timed to it lands on the beat whatever
 * the frame rate does. While sound is locked (or there's no song) it runs on
 * frames instead, and the song joins in where it should be. Below 0 the song
 * hasn't started yet: it does at 0.
 */
export class SongClock {
  constructor(private readonly song: TimedSong, public at = 0) {}

  /** Moves on by a frame. Never goes back. */
  step(ms: number): number {
    const { song } = this;
    if (song.locked || this.at + ms < 0) {
      this.at += ms;
      return this.at;
    }
    if (song.at === null) song.start(Math.max(this.at, 0));
    this.at = song.at === null ? this.at + ms : Math.max(this.at, song.at);
    return this.at;
  }
}
