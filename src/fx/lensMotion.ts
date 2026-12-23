/** How a lens swells and lets go. */
export interface LensMotion {
  /** The bulge at its fullest: how much of the distance to the centre is taken off there, 0 to under 1 (0.5 doubles the middle's size). */
  bulge: number;
  /** How late it comes: 1 swells evenly, higher keeps it subtle until near the end. */
  curve: number;
  /** Letting go: how fast it springs back (swings a second), and how soon it settles (0 rings on, 1 has no overshoot). */
  spring: { speed: number; damping: number };
}

/** Longest step of the spring, in ms, so a slow frame can't throw it. */
const MAX_STEP_MS = 8;
/** Below this, and this slow, it's still. */
const STILL = 0.002;

/**
 * How bent a lens is now (`amount`: over 0 bulges, under 0 pinches): it follows
 * what's held (`hold`, 0 to 1), and springs back past flat once let go.
 */
export class LensState {
  amount = 0;
  private velocity = 0;

  /** Moves it on by `ms`. `hold` is null when nothing's held. */
  step(motion: LensMotion, hold: number | null, ms: number): void {
    if (hold !== null) {
      this.amount = motion.bulge * Math.min(1, Math.max(0, hold)) ** motion.curve;
      this.velocity = 0;
      return;
    }
    if (this.amount === 0 && this.velocity === 0) return;
    const omega = motion.spring.speed * Math.PI * 2;
    for (let left = ms; left > 0; left -= MAX_STEP_MS) {
      const dt = Math.min(left, MAX_STEP_MS) / 1000;
      this.velocity += (-omega * omega * this.amount - 2 * motion.spring.damping * omega * this.velocity) * dt;
      this.amount += this.velocity * dt;
    }
    if (Math.abs(this.amount) < STILL && Math.abs(this.velocity) < STILL * omega) this.reset();
  }

  reset(): void {
    this.amount = 0;
    this.velocity = 0;
  }
}
