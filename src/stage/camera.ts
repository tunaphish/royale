/**
 * What of the stage is being looked at: how close (1 is the whole stage), and
 * the point in the middle, as fractions of the part in view (0 to 1).
 */
export interface Shot {
  zoom: number;
  x: number;
  y: number;
}

export const WIDE: Shot = { zoom: 1, x: 0.5, y: 0.5 };

/** Where a layer goes for a shot: `x' = x * zoom + left`, and the same down. */
export interface Placement {
  zoom: number;
  left: number;
  top: number;
}

const mix = (from: number, to: number, t: number): number => from + (to - from) * t;

/** Moves from one shot to the next: a cut, or a push, pull or pan that eases in and out. Allocates nothing per frame. */
export class ShotMove {
  readonly now: Shot = { ...WIDE };
  private from: Shot = WIDE;
  private to: Shot = WIDE;
  private ms = 0;
  private at = 0;

  /** Goes to a shot over `ms`, from wherever it is. 0 is a cut. */
  go(to: Shot, ms: number): void {
    this.from = { ...this.now };
    this.to = to;
    this.ms = ms;
    this.at = 0;
    this.step(0);
  }

  step(ms: number): void {
    this.at = Math.min(this.at + ms, this.ms);
    const share = this.ms > 0 ? this.at / this.ms : 1;
    const t = 0.5 - 0.5 * Math.cos(Math.PI * share);
    this.now.zoom = mix(this.from.zoom, this.to.zoom, t);
    this.now.x = mix(this.from.x, this.to.x, t);
    this.now.y = mix(this.from.y, this.to.y, t);
  }
}

/**
 * Places a layer for a shot, into `out`. `depth` is how much of the zoom it
 * takes: 1 for the character, less for what's further off, more for what's
 * nearer. It never looks past the stage's edges. `view` is how much of the
 * stage's height is in view, from the top (the message box covers the rest).
 */
export function placeShot(shot: Shot, depth: number, width: number, height: number, view: number, out: Placement): Placement {
  const zoom = 1 + (shot.zoom - 1) * depth;
  const middleX = width / 2;
  const middleY = view / 2;
  const x = Math.min(Math.max(shot.x * width, middleX / zoom), width - middleX / zoom);
  const y = Math.min(Math.max(shot.y * view, middleY / zoom), height - (height - middleY) / zoom);
  out.zoom = zoom;
  out.left = middleX - x * zoom;
  out.top = middleY - y * zoom;
  return out;
}
