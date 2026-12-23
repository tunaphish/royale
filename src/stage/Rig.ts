import * as Phaser from 'phaser';
import { partKey, RIG_PARTS, SHAPED_PARTS, type RigDef, type RigPart } from '../data/rigs';
import type { LitMaterial } from '../fx/LitMaterial';
import { Blink } from './blink';
import { Mouth } from './mouth';
import { Sway } from './sway';

/** Stamps from the top left, reused so drawing allocates nothing. */
const TOP_LEFT = { originX: 0, originY: 0 };
let made = 0;

/**
 * A character's moving parts (`data/rigs.ts`): the picture with each part's
 * frame drawn over it into one texture, which the material lights as if it were
 * the art. Parts don't know about each other, so any mix of frames works. It's
 * only redrawn when a frame changes. Parts that change its shape (hair) are drawn
 * into a copy of its normal map the same way, so the light moves with them.
 */
export class Rig {
  private readonly texture: Phaser.Textures.DynamicTexture;
  /** Only for art with a normal map and a part that changes its shape. */
  private readonly normals?: Phaser.Textures.DynamicTexture;
  /** The frame each part is on; none is the picture's own. */
  private readonly frames = new Map<RigPart, string>();
  private readonly blink = new Blink();
  private readonly mouth = new Mouth();
  private readonly bangs = new Sway();

  constructor(private scene: Phaser.Scene, private art: string, private def: RigDef, material: LitMaterial) {
    const { width, height } = scene.textures.getFrame(`characters/${art}`);
    // not rounded to even sizes: it has to match the art and its normal map
    const key = `rig/${art}/${made++}`;
    this.texture = scene.textures.addDynamicTexture(key, width, height, false)!;
    if (material.normalMap && SHAPED_PARTS.some((part) => def[part])) {
      this.normals = scene.textures.addDynamicTexture(`${key}_n`, width, height, false)!;
    }
    this.draw(true);
    material.setArt(key, this.normals?.key);
  }

  /** `talking`: they're saying something right now. */
  step(ms: number, talking: boolean): void {
    const eyes = this.blink.step(ms);
    const mouth = this.mouth.step(ms, talking);
    const painted = [this.set('eyes', eyes === 'open' ? undefined : eyes), this.set('mouth', mouth === 'closed' ? undefined : mouth)];
    const shaped = this.set('bangs', this.bangs.step(ms));
    if (shaped || painted.includes(true)) this.draw(shaped);
  }

  destroy(): void {
    this.scene.textures.remove(this.texture.key);
    if (this.normals) this.scene.textures.remove(this.normals.key);
  }

  /** Returns whether that changed what's drawn. */
  private set(part: RigPart, frame: string | undefined): boolean {
    if (!this.def[part] || this.frames.get(part) === frame) return false;
    if (frame) this.frames.set(part, frame);
    else this.frames.delete(part);
    return true;
  }

  /** `shaped`: the art's shape changed too, so its normal map is redrawn. */
  private draw(shaped: boolean): void {
    this.compose(this.texture, RIG_PARTS, '');
    if (shaped && this.normals) this.compose(this.normals, SHAPED_PARTS, '_n');
  }

  /** The picture (or its normal map, by `suffix`) with the frames of `parts` over it. */
  private compose(texture: Phaser.Textures.DynamicTexture, parts: readonly RigPart[], suffix: '' | '_n'): void {
    const { art, def, frames } = this;
    texture.clear();
    texture.stamp(`characters/${art}${suffix}`, undefined, 0, 0, TOP_LEFT);
    for (const part of parts) {
      const at = def[part];
      const frame = frames.get(part);
      if (at && frame) texture.stamp(partKey(art, part, frame) + suffix, undefined, at.x, at.y, TOP_LEFT);
    }
    texture.render();
  }
}
