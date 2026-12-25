/** How long hair in layers takes to sway there and back, in ms. */
export const HAIR_SWAY_MS = 3600;
/** Long after a blow, when hair has settled, in seconds. */
const SETTLED = 1000;

/**
 * Hair in layers (`HairDef`) swaying: step it with the time that passed, and it
 * says where in its loop it is and how long ago a blow swung it. How each
 * lock follows is in the sway map and the shader (`fx/shaders/front.ts`).
 */
export class HairSway {
  /** In radians. */
  phase = 0;
  /** Seconds since a blow. */
  sinceHit = SETTLED;
  private wasHurt = false;

  step(ms: number, hurt: boolean): void {
    this.phase = (this.phase + (ms / HAIR_SWAY_MS) * 2 * Math.PI) % (2 * Math.PI);
    this.sinceHit = hurt && !this.wasHurt ? 0 : Math.min(SETTLED, this.sinceHit + ms / 1000);
    this.wasHurt = hurt;
  }
}
