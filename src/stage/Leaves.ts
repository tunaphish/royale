import * as Phaser from 'phaser';
import type { FxSystem } from '../fx/FxSystem';
import type { BacklitSettings, LitMaterial } from '../fx/LitMaterial';
import { DEPTH } from '../fx/types';
import type { Stage } from './Stage';

/** How out-of-focus leaves close to the viewer look and move. Distances are shares of the stage's width, so they look the same on every screen. */
export interface LeavesLook {
  /** An image key: art growing in from the sides. */
  art: string;
  /** How much larger than the stage it's drawn: more pushes it out past the sides, so it covers less. At least 1.08, or its blurred edges show. */
  spread: number;
  /** How far out of focus. 0 is sharp. */
  blur: number;
  /** How far the tips sway, and how long one sway takes. What's at the sides holds still. */
  sway: number;
  swayMs: number;
  /** How they take the light behind them. */
  backlit: Partial<BacklitSettings>;
}

/** The blur's passes: more is smoother, and slower. */
const BLUR_STEPS = 4;

/**
 * Leaves between the viewer and the stage: out of focus, swaying, and lit from
 * behind by whatever lights the stage, like the FX lab's petals. They cover the
 * whole stage, framing it. Still with reduced motion.
 */
export class Leaves {
  private readonly image: Phaser.GameObjects.Image;
  private readonly material: LitMaterial;
  private readonly blur: Phaser.Filters.Blur;

  constructor(private readonly scene: Phaser.Scene, private readonly fx: FxSystem, private readonly stage: Stage, private readonly look: LeavesLook) {
    // over a place's own foreground
    this.image = scene.add.image(0, 0, look.art).setDepth(DEPTH.foreground + 1);
    this.material = fx.lit(this.image, { material: 'backlit', backlit: look.backlit });
    this.material.shader.enableFilters();
    this.blur = this.material.shader.filters!.internal.addBlur(1, 1, 1, 0, 0xffffff, BLUR_STEPS);
  }

  show(shown: boolean): void {
    this.material.visible = shown;
  }

  /** Places them for the stage as it is now, and sways them. Call it every frame. */
  update(): void {
    const { image, look, material, stage } = this;
    const cover = Math.max(stage.width / image.width, stage.height / image.height) * look.spread;
    image.setScale(cover).setPosition(stage.width / 2, stage.height / 2);
    this.blur.strength = look.blur * stage.width;
    this.blur.active = look.blur > 0;
    material.sway.amount = this.fx.reducedMotion ? 0 : look.sway;
    material.sway.phase = (this.scene.time.now / look.swayMs) * Math.PI * 2;
  }
}
