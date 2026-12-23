/** How a character's eyes are: `half` and `closed` are frames of their rig (`data/rigs.ts`). */
export type Eyes = 'open' | 'half' | 'closed';

/** When and how characters blink, in ms. */
export const BLINK = {
  /** Open for this long between blinks, at random. */
  gap: { min: 2000, max: 6000 },
  /** One blink: each frame and how long it's up. */
  frames: [
    { eyes: 'half', ms: 50 },
    { eyes: 'closed', ms: 90 },
    { eyes: 'half', ms: 60 },
  ],
  /** How often a blink is followed by another, and how soon. */
  again: { chance: 0.2, ms: 130 },
} as const;

/** A character's blinking: step it with the time that passed, and it says how the eyes are. */
export class Blink {
  /** The frame of the blink under way, or -1 while the eyes are open. */
  private frame = -1;
  private left: number;
  /** The blink under way is the second of a pair: no third. */
  private second = false;

  constructor(private random: () => number = Math.random) {
    this.left = this.gap();
  }

  get eyes(): Eyes {
    return this.frame < 0 ? 'open' : BLINK.frames[this.frame].eyes;
  }

  step(ms: number): Eyes {
    this.left -= ms;
    while (this.left <= 0) this.left += this.next();
    return this.eyes;
  }

  /** Moves on to the next frame, or opens the eyes. Returns how long that lasts. */
  private next(): number {
    this.frame += 1;
    if (this.frame < BLINK.frames.length) return BLINK.frames[this.frame].ms;
    this.frame = -1;
    this.second = !this.second && this.random() < BLINK.again.chance;
    return this.second ? BLINK.again.ms : this.gap();
  }

  private gap(): number {
    return BLINK.gap.min + this.random() * (BLINK.gap.max - BLINK.gap.min);
  }
}
