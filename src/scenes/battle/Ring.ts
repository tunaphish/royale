import * as Phaser from 'phaser';
import { DEPTH } from '../../fx/types';
import { ATTACK_COLOR, BIG_HIT, CAST_COLOR, CURSE_COLORS, HEAVY_ATTACK_COLOR, SHADOW_ATTACK_COLOR, SHADOW_CAST_COLOR, WARD_COLOR, WELL_COLOR } from '../../data/battleLook';
import { countdownLeft, critArc, grownWidth, wardArc } from '../../model/battle/ring';
import { ringGeometry, ringPlace, ringRadians as toRadians, type RingLook } from '../../model/battle/view';

/** An incoming hit as the ring draws it. */
export interface RingHit {
  angle: number;
  width: number;
  damage: number;
  /** Its crit zone's width, at the centre of its arc, drawn brighter. */
  critWidth: number;
  answered: boolean;
  landed: boolean;
  /** Hidden until then (a draw, a pattern's later hits), in battle time. */
  revealAt: number;
  /** Grows out from its centre over this long once it shows (a pattern's), 0 if it shows whole. */
  growMs: number;
  landsAt: number;
  /** One of a pattern's hits: its countdown starts once the pattern's last arc is out (a hit on its own counts down from when it shows). */
  pattern: { countsFrom: number } | null;
  /** A cast: drawn in its own color, with no crit zone (it can't be answered). */
  cast: boolean;
  /** Its shadow's (an echo): drawn dark. */
  shadow: boolean;
  /** A warded cast: the share of its arc warded (0: none), drawn as a shell until it's broken. */
  ward: number;
  wardBroken: boolean;
}

/** What's on the ring is cut like the sigil it lies on: flat strokes, tapering to points. Bone, not white, so they don't glare. */
const ZONE_COLOR = 0xd8d2ca;
const ZONE_WIDTH = 11;
/** How much of a stroke tapers, at each end. */
const TAPER = 0.22;
/** Degrees between the points a stroke is drawn through. */
const STROKE_STEP = 2;
/** The dark edge round a blow's flare. */
const FLARE_EDGE = 0x140a10;
/** A hit's countdown: a fill over its arc, this solid. */
const COUNTDOWN_ALPHA = 0.85;
const CRIT_COLOR = 0xd99a3a;
/** An enemy hit's crit zone: a pale gold band down the middle of its arc. */
const ATTACK_CRIT_COLOR = 0xffe9a8;
/** Armor: a steel band just inside the ring. */
const ARMOR_COLOR = 0x9aa6b2;
/** A curse's sigil: its band on a track this far outside the ring, edged dark; its diamond mark this far out, this big (half its length). */
const SIGIL_TRACK = 12;
const SIGIL_EDGE = 0x140a10;
const SIGIL_MARK_AT = 28;
const SIGIL_MARK = 8;
/** Thorns: a green band over the ring with spikes outward. */
const THORN_COLOR = 0x6fbf5a;
/** Degrees between thorn spikes. */
const THORN_STEP = 6;
/** The enemy's stance up: a steel-blue ring outside the whole ring. */
const STANCE_COLOR = 0x8fb8de;
const INDICATOR_COLOR = 0xf7f6f2;
/** The flare a landed blow leaves on the ring: a hard star, spikes long and short in turn, edged in ink. */
const FLARE_COLOR = 0xffe8c0;
const FLARE_RAYS = 8;
const FLARE_RAY = { long: 38, short: 20, foot: 6, edge: 3 } as const;
/** The guard drawn around the ring while guarding: block's blue, a band this wide, pulsing this often. */
const GUARD_COLOR = 0x4ea8de;
const GUARD_WIDTH = 26;
const GUARD_PULSE_MS = 700;
/** The charge building: a ring inside the ring, this color. */
const CHARGE_COLOR = 0xffd25e;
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

/**
 * The ring around the enemy, drawn in stage coordinates on top of the stage:
 * the enemy's open zones, armor and thorns (redrawn only when they change or
 * the stage changes size), and the incoming hits and the indicator (redrawn
 * every frame).
 */
export class Ring {
  /** Centre and radius, in stage pixels. */
  x = 0;
  y = 0;
  radius = 0;

  private zones: Phaser.GameObjects.Graphics;
  private live: Phaser.GameObjects.Graphics;
  private laidOutFor = { width: 0, height: 0 };
  /** The version of the ring's look the zones were last drawn with, to redraw only when it changes. */
  private lookVersion = -1;
  private look: RingLook | null = null;
  private flashes: Flash[] = Array.from({ length: FLASH_SLOTS }, () => ({ angle: 0, width: 0, color: 0, at: -Infinity }));
  private nextFlash = 0;

  constructor(scene: Phaser.Scene) {
    this.zones = scene.add.graphics().setDepth(DEPTH.top);
    this.live = scene.add.graphics().setDepth(DEPTH.top + 1);
  }

  /**
   * Shows or hides the ring. `live` is what moves (the indicator, the hits):
   * while preparing the ring is up but still, bare.
   */
  setVisible(visible: boolean, live = visible): void {
    if (this.zones.visible !== visible) this.zones.setVisible(visible);
    if (this.live.visible !== live) this.live.setVisible(live);
  }

  /** Centres the ring where `ringGeometry` puts it, around a close-up's face. */
  layout(width: number, height: number): void {
    if (width === this.laidOutFor.width && height === this.laidOutFor.height) return;
    this.laidOutFor = { width, height };
    ({ x: this.x, y: this.y, radius: this.radius } = ringGeometry(width, height));
    this.drawZones();
  }

  /** Redraws the zones if the look changed (new zones opened, a stance); null between rounds, a bare ring. */
  setLook(look: RingLook | null): void {
    if (look === this.look && (look === null || look.version === this.lookVersion)) return;
    this.lookVersion = look?.version ?? -1;
    this.look = look;
    this.drawZones();
  }

  /**
   * A point at `angle`, `beyond` pixels outside the ring (inside if negative),
   * as fractions of the stage (for React views over it).
   */
  placeAt(angle: number, beyond: number): { x: number; y: number } {
    return ringPlace(angle, beyond, this.laidOutFor.width, this.laidOutFor.height);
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
   * `now` is battle time, so flashes hold still during a hit-stop. `guarding`
   * puts a guard around the whole ring, pulsing while it's held; `charge`
   * (0 to 1) draws a charge building inside it.
   */
  draw(indicator: number, hits: readonly RingHit[], now: number, guarding = false, charge: number | null = null): void {
    const g = this.live;
    g.clear();

    if (guarding) {
      const pulse = 0.5 + 0.5 * Math.sin((now / GUARD_PULSE_MS) * Math.PI * 2);
      g.lineStyle(GUARD_WIDTH, GUARD_COLOR, 0.25 + 0.2 * pulse);
      g.strokeCircle(this.x, this.y, this.radius);
      g.lineStyle(2, GUARD_COLOR, 0.9);
      g.strokeCircle(this.x, this.y, this.radius + GUARD_WIDTH / 2);
      g.strokeCircle(this.x, this.y, this.radius - GUARD_WIDTH / 2);
    }

    if (charge !== null) {
      // a ring inside the ring, sweeping round as the charge builds, full and bright at the top
      const inner = this.radius - 22;
      g.lineStyle(charge >= 1 ? 8 : 5, CHARGE_COLOR, charge >= 1 ? 0.6 + 0.4 * Math.sin((now / 120) * Math.PI) : 0.8);
      g.beginPath();
      g.arc(this.x, this.y, inner, toRadians(0), toRadians(360 * charge));
      g.strokePath();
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
      if (hit.answered || hit.landed || now < hit.revealAt) continue;
      // a pattern's arc grows out from its centre
      const width = grownWidth(hit.width, hit.revealAt, hit.growMs, now);
      // on the ring itself, see-through so the zones under it still show; its fill tells when it lands.
      // big ones are thicker and darker: they cost more to block
      const heavy = hit.damage >= BIG_HIT;
      const color = hit.shadow ? (hit.cast ? SHADOW_CAST_COLOR : SHADOW_ATTACK_COLOR) : hit.cast ? CAST_COLOR : heavy ? HEAVY_ATTACK_COLOR : ATTACK_COLOR;
      const thickness = heavy ? 26 : 16;
      this.stroke(g, hit.angle, width, thickness, color, heavy || hit.shadow ? 0.6 : 0.4);
      // its countdown, on its arc: a solid fill shrinking to its centre until it lands (a pattern's from when its last arc is out, or it shows)
      const left = width * countdownLeft(Math.max(hit.pattern?.countsFrom ?? 0, hit.revealAt), hit.landsAt, now);
      if (left > 0) {
        this.stroke(g, hit.angle, left, thickness, color, COUNTDOWN_ALPHA);
      }
      // its ward, until it's broken: a pale shell round the part it covers, the first the indicator gets to
      if (hit.ward > 0 && !hit.wardBroken) {
        const ward = wardArc({ angle: hit.angle, width }, hit.ward);
        const from = toRadians(ward.angle - ward.width / 2);
        const to = toRadians(ward.angle + ward.width / 2);
        g.lineStyle(3, WARD_COLOR, 0.95);
        for (const r of [this.radius + thickness / 2 + 2, this.radius - thickness / 2 - 2]) {
          g.beginPath();
          g.arc(this.x, this.y, r, from, to);
          g.strokePath();
        }
      }
      // its crit zone, at the centre: a defensive tap there is a crit
      const crit = hit.cast ? 0 : Math.min(hit.critWidth, width);
      if (crit > 0) {
        this.stroke(g, hit.angle, crit, heavy ? 10 : 6, ATTACK_CRIT_COLOR, 0.9);
      }
    }

    // the indicator: a needle across the ring, a diamond where they meet
    const a = toRadians(indicator);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const kite = (from: number, to: number, half: number) => {
      const mx = this.x + cos * this.radius;
      const my = this.y + sin * this.radius;
      const [ix, iy] = [this.x + cos * (this.radius + from), this.y + sin * (this.radius + from)];
      const [ox, oy] = [this.x + cos * (this.radius + to), this.y + sin * (this.radius + to)];
      g.fillTriangle(ix, iy, mx - sin * half, my + cos * half, ox, oy);
      g.fillTriangle(ix, iy, mx + sin * half, my - cos * half, ox, oy);
    };
    g.fillStyle(INDICATOR_COLOR, 1);
    kite(-24, 32, 3.5);
    kite(-9, 9, 7);
  }

  /** The flare where a blow landed, over the ring; `left` (1 to 0) is how much of it is left. Call after `draw`, which clears it. */
  drawFlare(angle: number, left: number): void {
    if (left <= 0) return;
    const g = this.live;
    const at = toRadians(angle);
    const x = this.x + Math.cos(at) * this.radius;
    const y = this.y + Math.sin(at) * this.radius;
    // it shrinks as it goes, rather than fading: hard to the end
    const size = 0.25 + 0.75 * left;
    const star = (color: number, grow: number) => {
      g.fillStyle(color, 1);
      for (let i = 0; i < FLARE_RAYS; i++) {
        const a = at + (i / FLARE_RAYS) * Math.PI * 2;
        const length = (i % 2 === 0 ? FLARE_RAY.long : FLARE_RAY.short) * size + grow * 2;
        const foot = FLARE_RAY.foot * size + grow;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        g.fillTriangle(x + cos * length, y + sin * length, x - sin * foot, y + cos * foot, x + sin * foot, y - cos * foot);
      }
    };
    star(FLARE_EDGE, FLARE_RAY.edge);
    star(FLARE_COLOR, 0);
  }

  /** A stroke along the ring, as wide as `width` degrees and `thickness` in its middle, its ends tapering to points (`taper` of it each; 0 is square). */
  private stroke(g: Phaser.GameObjects.Graphics, angle: number, width: number, thickness: number, color: number, alpha: number, taper = TAPER): void {
    if (width <= 0) return;
    g.fillStyle(color, alpha);
    const steps = Math.max(Math.ceil(width / STROKE_STEP), 6);
    let innerX = 0;
    let innerY = 0;
    let outerX = 0;
    let outerY = 0;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const end = Math.min(t, 1 - t);
      const half = (thickness / 2) * (taper > 0 ? Math.min(end / taper, 1) : 1);
      const a = toRadians(angle - width / 2 + width * t);
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const ix = this.x + cos * (this.radius - half);
      const iy = this.y + sin * (this.radius - half);
      const ox = this.x + cos * (this.radius + half);
      const oy = this.y + sin * (this.radius + half);
      if (i > 0) {
        g.fillTriangle(innerX, innerY, outerX, outerY, ox, oy);
        g.fillTriangle(innerX, innerY, ox, oy, ix, iy);
      }
      innerX = ix;
      innerY = iy;
      outerX = ox;
      outerY = oy;
    }
  }

  private drawZones(): void {
    const g = this.zones;
    g.clear();
    if (this.look?.stance) {
      g.lineStyle(4, STANCE_COLOR, 0.9);
      g.strokeCircle(this.x, this.y, this.radius + 16);
    }

    for (const arc of this.look?.thorns ?? []) {
      const from = arc.angle - arc.width / 2;
      g.lineStyle(14, THORN_COLOR, 0.45);
      g.beginPath();
      g.arc(this.x, this.y, this.radius, toRadians(from), toRadians(arc.angle + arc.width / 2));
      g.strokePath();
      // spikes along it, outward
      g.lineStyle(2, THORN_COLOR, 0.95);
      for (let a = from + THORN_STEP / 2; a < from + arc.width; a += THORN_STEP) {
        const r = toRadians(a);
        const cos = Math.cos(r);
        const sin = Math.sin(r);
        g.lineBetween(this.x + cos * (this.radius + 6), this.y + sin * (this.radius + 6), this.x + cos * (this.radius + 15), this.y + sin * (this.radius + 15));
      }
    }

    // wells: a deep band over the ring, edged, where the indicator slows
    for (const arc of this.look?.wells ?? []) {
      const from = toRadians(arc.angle - arc.width / 2);
      const to = toRadians(arc.angle + arc.width / 2);
      g.lineStyle(20, WELL_COLOR, 0.45);
      g.beginPath();
      g.arc(this.x, this.y, this.radius, from, to);
      g.strokePath();
      g.lineStyle(2, WELL_COLOR, 0.95);
      for (const r of [this.radius + 11, this.radius - 11]) {
        g.beginPath();
        g.arc(this.x, this.y, r, from, to);
        g.strokePath();
      }
    }

    for (const arc of this.look?.armor ?? []) {
      g.lineStyle(6, ARMOR_COLOR, 0.8);
      g.beginPath();
      g.arc(this.x, this.y, this.radius - 9, toRadians(arc.angle - arc.width / 2), toRadians(arc.angle + arc.width / 2));
      g.strokePath();
    }

    // the enemy's open zones, each with its crit band at its centre
    for (const zone of this.look?.zones ?? []) {
      this.stroke(g, zone.angle, zone.width, ZONE_WIDTH, ZONE_COLOR, 1);
      if (zone.critWidth <= 0) continue;
      const crit = critArc(zone);
      // square-ended, and standing a little proud: a notch in the stroke
      this.stroke(g, crit.angle, crit.width, ZONE_WIDTH + 6, CRIT_COLOR, 1, 0);
    }

    // curses' sigils, over everything on the ring: a band on a track just outside it, edged dark so it reads on any
    // stage, and a diamond mark outside its middle, in the curse's color
    for (const sigil of this.look?.sigils ?? []) {
      const color = CURSE_COLORS[sigil.curse];
      const from = toRadians(sigil.angle - sigil.width / 2);
      const to = toRadians(sigil.angle + sigil.width / 2);
      const track = this.radius + SIGIL_TRACK;
      g.lineStyle(10, SIGIL_EDGE, 0.85);
      g.beginPath();
      g.arc(this.x, this.y, track, from, to);
      g.strokePath();
      g.lineStyle(6, color, 1);
      g.beginPath();
      g.arc(this.x, this.y, track, from, to);
      g.strokePath();
      const r = toRadians(sigil.angle);
      const cos = Math.cos(r);
      const sin = Math.sin(r);
      const cx = this.x + cos * (this.radius + SIGIL_MARK_AT);
      const cy = this.y + sin * (this.radius + SIGIL_MARK_AT);
      // a diamond, long along the radius: its outer and inner tips, and its sides
      const corner = (along: number, across: number): [number, number] => [cx + cos * along - sin * across, cy + sin * along + cos * across];
      const [ox, oy] = corner(SIGIL_MARK, 0);
      const [ix, iy] = corner(-SIGIL_MARK, 0);
      const [ax, ay] = corner(0, SIGIL_MARK * 0.6);
      const [bx, by] = corner(0, -SIGIL_MARK * 0.6);
      g.lineStyle(2, SIGIL_EDGE, 0.85);
      g.fillStyle(color, 1);
      g.fillTriangle(ox, oy, ax, ay, ix, iy);
      g.fillTriangle(ox, oy, bx, by, ix, iy);
      g.strokeTriangle(ox, oy, ax, ay, ix, iy);
      g.strokeTriangle(ox, oy, bx, by, ix, iy);
    }
  }
}
