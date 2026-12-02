import * as Phaser from 'phaser';
import { DEPTH } from '../../fx/types';
import { ZONES } from '../../data/battle';
import { critArc } from '../../model/battle';

/** An incoming hit as the ring draws it. */
export interface RingHit {
  angle: number;
  width: number;
  color: number;
  avoided: boolean;
}

const ZONE_COLOR = 0xfdfcfa;
const CRIT_COLOR = 0xf2b134;
const TRACK_COLOR = 0xfdfcfa;
const INDICATOR_COLOR = 0xf7f6f2;
/** The guard drawn around the ring while blocking: block's blue, a band this wide, pulsing this often. */
const GUARD_COLOR = 0x4ea8de;
const GUARD_WIDTH = 26;
const GUARD_PULSE_MS = 700;
/** How long a struck zone flashes. */
const FLASH_MS = 220;
/** Most flashes at once; reused, so drawing allocates nothing. */
const FLASH_SLOTS = 4;

/** A struck zone lighting up and fading. */
interface Flash {
  angle: number;
  width: number;
  color: number;
  /** Battle time it started; -Infinity when the slot is free. */
  at: number;
}

/** Ring angles (degrees, clockwise from the top) to Phaser's (radians, clockwise from the right). */
const toRadians = (angle: number): number => Phaser.Math.DegToRad(angle - 90);

/**
 * The ring around the enemy, drawn in stage coordinates on top of the stage:
 * the body zones (redrawn only when the stage changes size), and the incoming
 * hits and the indicator (redrawn every frame).
 */
export class Ring {
  /** Centre and radius, in stage pixels. */
  x = 0;
  y = 0;
  radius = 0;

  private zones: Phaser.GameObjects.Graphics;
  private live: Phaser.GameObjects.Graphics;
  private laidOutFor = { width: 0, height: 0 };
  private flashes: Flash[] = Array.from({ length: FLASH_SLOTS }, () => ({ angle: 0, width: 0, color: 0, at: -Infinity }));
  private nextFlash = 0;

  constructor(scene: Phaser.Scene) {
    this.zones = scene.add.graphics().setDepth(DEPTH.top);
    this.live = scene.add.graphics().setDepth(DEPTH.top + 1);
  }

  /** Centres the ring on the stage's upper middle, where the enemy's body is. */
  layout(width: number, height: number): void {
    if (width === this.laidOutFor.width && height === this.laidOutFor.height) return;
    this.laidOutFor = { width, height };
    this.x = width / 2;
    this.y = height * 0.48;
    this.radius = Math.min(width, height) * 0.36;
    this.drawZones();
  }

  /**
   * A point at `angle`, `beyond` pixels outside the ring (inside if negative),
   * as fractions of the stage (for React views over it).
   */
  placeAt(angle: number, beyond: number): { x: number; y: number } {
    const a = toRadians(angle);
    const r = this.radius + beyond;
    const { width, height } = this.laidOutFor;
    return { x: (this.x + Math.cos(a) * r) / width, y: (this.y + Math.sin(a) * r) / height };
  }

  /** Lights up a stretch of the ring (a struck zone), fading over `FLASH_MS` of battle time. */
  flash(angle: number, width: number, color: number, now: number): void {
    const flash = this.flashes[this.nextFlash];
    this.nextFlash = (this.nextFlash + 1) % FLASH_SLOTS;
    flash.angle = angle;
    flash.width = width;
    flash.color = color;
    flash.at = now;
  }

  /**
   * `now` is battle time, so flashes hold still during a hit-stop. `blocking`
   * puts a guard around the whole ring, pulsing while it's held.
   */
  draw(indicator: number, hits: readonly RingHit[], now: number, blocking = false): void {
    const g = this.live;
    g.clear();

    if (blocking) {
      const pulse = 0.5 + 0.5 * Math.sin((now / GUARD_PULSE_MS) * Math.PI * 2);
      g.lineStyle(GUARD_WIDTH, GUARD_COLOR, 0.25 + 0.2 * pulse);
      g.strokeCircle(this.x, this.y, this.radius);
      g.lineStyle(2, GUARD_COLOR, 0.9);
      g.strokeCircle(this.x, this.y, this.radius + GUARD_WIDTH / 2);
      g.strokeCircle(this.x, this.y, this.radius - GUARD_WIDTH / 2);
    }

    for (const flash of this.flashes) {
      const t = (now - flash.at) / FLASH_MS;
      if (t < 0 || t >= 1) continue;
      // starts thick and bright, thins and fades
      g.lineStyle(10 + 14 * (1 - t), flash.color, 1 - t);
      g.beginPath();
      g.arc(this.x, this.y, this.radius, toRadians(flash.angle - flash.width / 2), toRadians(flash.angle + flash.width / 2));
      g.strokePath();
    }

    for (const hit of hits) {
      if (hit.avoided) continue;
      const start = toRadians(hit.angle - hit.width / 2);
      const end = toRadians(hit.angle + hit.width / 2);
      // on the ring itself, see-through so the zones under it still show; its box tells when it lands
      g.lineStyle(16, hit.color, 0.4);
      g.beginPath();
      g.arc(this.x, this.y, this.radius, start, end);
      g.strokePath();
    }

    // the indicator: a line across the ring and a dot on it
    const a = toRadians(indicator);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    g.lineStyle(3, INDICATOR_COLOR, 1);
    g.lineBetween(
      this.x + cos * (this.radius - 16),
      this.y + sin * (this.radius - 16),
      this.x + cos * (this.radius + 22),
      this.y + sin * (this.radius + 22),
    );
    g.fillStyle(INDICATOR_COLOR, 1);
    g.fillCircle(this.x + cos * this.radius, this.y + sin * this.radius, 5);
  }

  private drawZones(): void {
    const g = this.zones;
    g.clear();
    g.lineStyle(2, TRACK_COLOR, 0.25);
    g.strokeCircle(this.x, this.y, this.radius);

    for (const zone of ZONES) {
      g.lineStyle(8, ZONE_COLOR, 0.7);
      g.beginPath();
      g.arc(this.x, this.y, this.radius, toRadians(zone.angle - zone.width / 2), toRadians(zone.angle + zone.width / 2));
      g.strokePath();
      // the crit band, at the zone's clockwise end
      const crit = critArc(zone);
      g.lineStyle(8, CRIT_COLOR, 1);
      g.beginPath();
      g.arc(this.x, this.y, this.radius, toRadians(crit.angle - crit.width / 2), toRadians(crit.angle + crit.width / 2));
      g.strokePath();
    }
  }
}
