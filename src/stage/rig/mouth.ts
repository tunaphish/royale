export type MouthShape = 'closed' | 'half' | 'open';

/** How a mouth moves while its character talks, in ms. */
export const TALK = {
  half: 100,
  /** Wide open and shut last a little longer or shorter each time, at random. */
  open: { min: 130, max: 210 },
  closed: { min: 90, max: 170 },
  /** How often it only half opens. */
  small: 0.35,
} as const;

/** A character's mouth: step it with the time that passed and whether they're talking, and it says its shape. */
export class Mouth {
  private shape: MouthShape = 'closed';
  private left = 0;
  /** Half open on the way to open, not to closed. */
  private opening = false;

  constructor(private random: () => number = Math.random) {}

  step(ms: number, talking: boolean): MouthShape {
    if (this.shape === 'closed' && !talking) {
      this.left = 0;
      return this.shape;
    }
    this.left -= ms;
    while (this.left <= 0 && (talking || this.shape !== 'closed')) this.left += this.next(talking);
    return this.shape;
  }

  /** Moves on to the next shape: through half each way, and shut once they stop. Returns how long it lasts. */
  private next(talking: boolean): number {
    if (this.shape === 'closed') {
      this.shape = 'half';
      this.opening = this.random() >= TALK.small;
      return TALK.half;
    }
    if (this.shape === 'half' && this.opening && talking) {
      this.shape = 'open';
      this.opening = false;
      return this.pick(TALK.open);
    }
    if (this.shape === 'open') {
      this.shape = 'half';
      this.opening = false;
      return TALK.half;
    }
    this.shape = 'closed';
    return this.pick(TALK.closed);
  }

  private pick({ min, max }: { min: number; max: number }): number {
    return min + this.random() * (max - min);
  }
}
