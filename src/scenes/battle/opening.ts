/** When each beat of a fight's opening starts, in ms from the scene's start. */
export interface OpeningTimes {
  /** The enemy's eyes light in the dark. */
  eyes: number;
  /** Its technique takes shape, and lights the stage. */
  technique: number;
  /** The ring starts drawing itself. */
  ring: number;
  /** The indicator catches fire. */
  ignite: number;
  /** The controls come up and the fight starts. */
  fight: number;
}

export type OpeningBeat = 'eyes' | 'technique' | 'ring' | 'ignite' | 'fight';
export const OPENING_BEATS: readonly OpeningBeat[] = ['eyes', 'technique', 'ring', 'ignite', 'fight'];

/** Runs a fight's opening: step it with the time that passed, and it says which beats that brought. */
export class Opening {
  private at = 0;
  private next = 0;

  constructor(private readonly times: OpeningTimes) {}

  step(ms: number): OpeningBeat[] {
    this.at += ms;
    const beats: OpeningBeat[] = [];
    while (!this.over && this.at >= this.times[OPENING_BEATS[this.next]]) beats.push(OPENING_BEATS[this.next++]);
    return beats;
  }

  /** Straight to the fight: every beat still to come, at once. */
  skip(): OpeningBeat[] {
    return this.step(this.times.fight - this.at);
  }

  /** Whether a beat has come. */
  past(beat: OpeningBeat): boolean {
    return this.next > OPENING_BEATS.indexOf(beat);
  }

  get over(): boolean {
    return this.next >= OPENING_BEATS.length;
  }
}
