import * as Phaser from 'phaser';
import { partKey, RIG_PARTS, type RigDef, type RigPart } from '../data/rigs';
import type { LitMaterial } from '../fx/LitMaterial';
import { Blink } from './blink';
import { Mouth } from './mouth';

/** Stamps from the top left, reused so drawing allocates nothing. */
const TOP_LEFT = { originX: 0, originY: 0 };
let made = 0;

/**
 * A character's moving parts (`data/rigs.ts`): the picture with each part's
 * frame drawn over it into one texture, which the material lights as if it were
 * the art. Parts don't know about each other, so any mix of frames works. It's
 * only redrawn when a frame changes.
 */
export class Rig {
  private readonly texture: Phaser.Textures.DynamicTexture;
  /** The frame each part is on; none is the picture's own. */
  private readonly frames = new Map<RigPart, string>();
  private readonly blink = new Blink();
  private readonly mouth = new Mouth();

  constructor(private scene: Phaser.Scene, private art: string, private def: RigDef, material: LitMaterial) {
    const { width, height } = scene.textures.getFrame(`characters/${art}`);
    // not rounded to even sizes: it has to match the art and its normal map
    this.texture = scene.textures.addDynamicTexture(`rig/${art}/${made++}`, width, height, false)!;
    this.draw();
    material.setArt(this.texture.key);
  }

  /** `talking`: they're saying something right now. */
  step(ms: number, talking: boolean): void {
    const eyes = this.blink.step(ms);
    const mouth = this.mouth.step(ms, talking);
    const changed = [this.set('eyes', eyes === 'open' ? undefined : eyes), this.set('mouth', mouth === 'closed' ? undefined : mouth)];
    if (changed.includes(true)) this.draw();
  }

  destroy(): void {
    this.scene.textures.remove(this.texture.key);
  }

  /** Returns whether that changed what's drawn. */
  private set(part: RigPart, frame: string | undefined): boolean {
    if (!this.def[part] || this.frames.get(part) === frame) return false;
    if (frame) this.frames.set(part, frame);
    else this.frames.delete(part);
    return true;
  }

  private draw(): void {
    const { texture, art, def, frames } = this;
    texture.clear();
    texture.stamp(`characters/${art}`, undefined, 0, 0, TOP_LEFT);
    for (const part of RIG_PARTS) {
      const at = def[part];
      const frame = frames.get(part);
      if (at && frame) texture.stamp(partKey(art, part, frame), undefined, at.x, at.y, TOP_LEFT);
    }
    texture.render();
  }
}
