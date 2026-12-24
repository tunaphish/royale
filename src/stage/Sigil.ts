import * as Phaser from 'phaser';
import type { FxHandle } from '../fx/FxHandle';
import type { FxSystem } from '../fx/FxSystem';
import type { LitMaterial } from '../fx/LitMaterial';
import { DEPTH, type StagePoint } from '../fx/types';
import { shardAt, type Shard } from './shards';
import type { Stage } from './Stage';

/** How a technique that has taken shape looks (`data/sigils.ts`). */
export interface SigilLook {
  /** An image key; its `_n`, `-glow`, `-halo` and `-shards` go with it. */
  art: string;
  /** Its middle on the stage, and its height as a share of the stage's. */
  at: StagePoint;
  height: number;
  /** The FX that is its light. */
  light: string;
  /** It rises and sinks by this share of the stage's height, this often. */
  float: { rise: number; ms: number };
  /** Its glow wavers by this share, this often. */
  pulse: { share: number; ms: number };
  /** How long it takes to form, and its shards to go out. */
  formMs: number;
  shatterMs: number;
}

/** The pieces it breaks into, across and down: each has a slot in the `-shards` picture (`scripts/rigs/sigil.py`), drawn at a third of the art's size. */
const SLOTS = [8, 16] as const;
const SHARD_SCALE = 3;
/** Samples a side, in each slot, to tell the empty ones. */
const SAMPLES = 12;

interface Piece extends Shard {
  image: Phaser.GameObjects.Image;
}

/**
 * A technique floating behind its owner: solid, so the stage's lights fall on
 * it, its lines burning with mana, and the source of the light behind them.
 * It starts unformed: `form` it, and `shatter` it.
 */
export class Sigil {
  private readonly image: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly material: LitMaterial;
  private readonly pieces: Piece[];
  private light?: FxHandle;
  private formed = false;
  private since = -Infinity;
  private readonly moved = { dx: 0, dy: 0, lit: 0 };

  constructor(private readonly scene: Phaser.Scene, private readonly fx: FxSystem, private readonly stage: Stage, private readonly look: SigilLook) {
    const { art } = look;
    // behind the enemy, and its name and health bar
    this.halo = scene.add.image(0, 0, `${art}-halo`).setDepth(DEPTH.behind - 2).setBlendMode(Phaser.BlendModes.ADD);
    this.image = scene.add.image(0, 0, art).setDepth(DEPTH.behind - 1);
    this.material = fx.lit(this.image);
    this.material.setGlow(`${art}-glow`, 0, 0);
    this.pieces = this.cut(`${art}-shards`);
    this.update();
  }

  static ready(scene: Phaser.Scene, look: SigilLook | undefined): look is SigilLook {
    return !!look && ['', '-glow', '-halo', '-shards'].every((part) => scene.textures.exists(look.art + part));
  }

  form(): void {
    if (this.formed) return;
    this.formed = true;
    this.since = this.scene.time.now;
    this.light?.stop();
    this.light = this.fx.play(this.look.light, { at: { stage: this.look.at }, duration: 'infinite' });
  }

  /** It breaks: its pieces fly, and its light goes out. */
  shatter(): void {
    if (!this.formed) return;
    this.formed = false;
    this.since = this.scene.time.now;
    this.light?.stop();
    this.light = undefined;
  }

  /** Places and lights it. Call it every frame. */
  update(): void {
    const { fx, halo, image, look, material, scene, stage } = this;
    const { now } = scene.time;
    const calm = fx.reducedMotion;
    const scale = (stage.height * look.height) / image.height;
    const bob = calm ? 0 : Math.sin((now / look.float.ms) * Math.PI * 2) * look.float.rise * stage.height;
    const x = stage.width * look.at[0];
    const y = stage.height * look.at[1] + bob;
    // it burns in: too hot at first, then its body cools behind the lines
    const t = this.formed ? Math.min((now - this.since) / look.formMs, 1) : 0;
    const waver = 1 - look.pulse.share * (0.5 - 0.5 * Math.cos((now / look.pulse.ms) * Math.PI * 2));
    image.setScale(scale).setPosition(x, y).setAlpha(Math.min(t * 2, 1));
    halo.setScale(scale).setPosition(x, y).setAlpha(t * waver);
    material.glow = waver + (1 - t) * 1.5;
    this.fly(x, y, scale, calm);
  }

  private fly(x: number, y: number, scale: number, calm: boolean): void {
    const t = this.formed ? 1 : (this.scene.time.now - this.since) / this.look.shatterMs;
    const { moved } = this;
    const { width, height } = this.image;
    for (const piece of this.pieces) {
      if (!(t < 1)) {
        piece.image.setVisible(false);
        continue;
      }
      shardAt(piece, t, this.look.shatterMs, moved);
      const by = calm ? 0 : height * scale;
      piece.image
        .setVisible(moved.lit > 0)
        .setAlpha(moved.lit)
        .setScale(scale * SHARD_SCALE)
        .setPosition(x + piece.x * width * scale + moved.dx * by, y + piece.y * height * scale + moved.dy * by);
    }
  }

  /** The pieces in the shards picture, leaving out the empty slots. */
  private cut(key: string): Piece[] {
    const [columns, rows] = SLOTS;
    const texture = this.scene.textures.get(key);
    // drawn small and shown larger: keep its pixels hard
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    const { width, height } = texture.getSourceImage();
    const canvas = document.createElement('canvas');
    canvas.width = columns * SAMPLES;
    canvas.height = rows * SAMPLES;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(texture.getSourceImage() as HTMLImageElement, 0, 0, canvas.width, canvas.height);
    const w = width / columns;
    const h = height / rows;
    const pieces: Piece[] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const { data } = context.getImageData(column * SAMPLES, row * SAMPLES, SAMPLES, SAMPLES);
        // painted on black, so red is how much there is
        if (!data.some((value, i) => i % 4 === 0 && value > 20)) continue;
        const name = `piece-${column}-${row}`;
        if (!texture.has(name)) texture.add(name, 0, Math.round(column * w), Math.round(row * h), Math.round(w), Math.round(h));
        pieces.push({
          x: (column + 0.5) / columns - 0.5,
          y: (row + 0.5) / rows - 0.5,
          roll: Math.random(),
          image: this.scene.add.image(0, 0, key, name).setDepth(DEPTH.front + 1).setBlendMode(Phaser.BlendModes.ADD).setVisible(false),
        });
      }
    }
    return pieces;
  }
}
