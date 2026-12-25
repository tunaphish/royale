import * as Phaser from 'phaser';
import { baseKey, GLOW_COVERS, glowKey, hasFrame, partKey, RIG_PARTS, SHAPED_PARTS, type Expression, type RigDef, type RigPart } from '../../data/rigs';
import type { LitMaterial } from '../../fx/LitMaterial';
import type { BreathDef } from '../../data/rigs/breathing';
import { Blink } from './blink';
import { Breath } from './breath';
import { Glow } from './glow';
import { HairSway } from './hairSway';
import { Mouth } from './mouth';
import { Sway } from './sway';

/** What a rig is told each frame. */
export type RigInput = {
  /** They're saying something right now. */
  talking: boolean;
  breath: BreathDef;
  /** How much their eyes glow, 0 to 1. Blinking covers it. */
  glow?: number;
  /** What just happened shows on their face, if they have it: it takes the whole face, blinking and talking held until it's over. */
  expression?: Expression | null;
  /** Parts kept on one frame (null: the picture's own) instead of moving by themselves. */
  hold?: Partial<Record<RigPart, string | null>>;
  /** How long each frame of the hair's sway is up. Default: `SWAY_MS`. */
  swayMs?: number;
};

/** Stamps from the top left, reused so drawing allocates nothing. */
const TOP_LEFT = { originX: 0, originY: 0 };
let made = 0;

/**
 * A character's moving parts (`data/rigs/`): the picture with each part's
 * frame drawn over it into one texture, which the material lights as if it were
 * the art. Parts don't know about each other, so any mix of frames works. It's
 * only redrawn when a frame changes. Parts that change its shape (hair) are drawn
 * into a copy of its normal map the same way, so the light moves with them.
 * Breathing isn't drawn: the material shifts rows of the art as it lights it.
 * Nor is hair in layers of its own (`HairDef`): the material draws and sways it.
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
  private readonly breath = new Breath();
  private readonly glow = new Glow();
  private readonly hair = new HairSway();

  constructor(private scene: Phaser.Scene, private art: string, private def: RigDef, private material: LitMaterial) {
    const { width, height } = scene.textures.getFrame(baseKey(art));
    // not rounded to even sizes: it has to match the art and its normal map
    const key = `rig/${art}/${made++}`;
    this.texture = scene.textures.addDynamicTexture(key, width, height, false)!;
    if (material.normalMap && SHAPED_PARTS.some((part) => def[part])) {
      this.normals = scene.textures.addDynamicTexture(`${key}_n`, width, height, false)!;
    }
    this.draw(true);
    material.setArt(key, this.normals?.key);
    if (def.chest) {
      const { from, top, bottom, to, pixel } = def.chest;
      material.breath.rows = [from, top, bottom, to];
      material.breath.pixel = pixel;
    }
    if (def.hair) material.hairSway.reach = [def.hair.reach.front, def.hair.reach.back];
    if (def.glow) {
      material.setGlow(glowKey(art), def.glow.x, def.glow.y);
    }
  }

  step(ms: number, { talking, breath, hold = {}, swayMs, glow = 0, expression = null }: RigInput): void {
    if (this.def.chest) this.material.breath.lift = this.breath.step(ms, breath) * this.def.chest.pixel;
    const face = hold.face !== undefined ? hold.face : expression && hasFrame(this.def, expression) ? expression : null;
    const covered = !!face && !!this.def.face;
    if (this.def.hair) {
      this.hair.step(ms, covered && face === 'hurt');
      this.material.hairSway.phase = this.hair.phase;
      this.material.hairSway.hit = this.hair.sinceHit;
    }
    const eyes = this.blink.step(covered ? 0 : ms);
    const mouth = this.mouth.step(covered ? 0 : ms, talking);
    const now: Record<RigPart, string | null> = {
      eyes: eyes === 'open' ? null : eyes,
      mouth: mouth === 'closed' ? null : mouth,
      face,
      bangs: this.bangs.step(covered ? 0 : ms, swayMs),
      ...hold,
      // hair frames repaint the skin they uncover with the face at rest, so they'd cut into an expression
      ...(covered && { eyes: null, mouth: null, bangs: null }),
    };
    const changed = RIG_PARTS.filter((part) => this.set(part, now[part]));
    if (this.def.glow) this.shine(this.glow.step(ms, glow), changed.includes('eyes') || changed.includes('face'));
    if (changed.length > 0) this.draw(changed.some((part) => SHAPED_PARTS.includes(part)));
  }

  /** Lights the eyes, by what covers them (`moved`: it just changed): half-closed lids and an expression cut them short, closed eyes hide them. */
  private shine(level: number, moved: boolean): void {
    const { x, y } = this.def.glow!;
    const over = this.frames.get('face') ?? this.frames.get('eyes');
    if (moved) this.material.setGlow(glowKey(this.art, GLOW_COVERS.find((cover) => cover === over)), x, y);
    this.material.glow = over === 'closed' ? 0 : level;
  }

  destroy(): void {
    this.scene.textures.remove(this.texture.key);
    if (this.normals) this.scene.textures.remove(this.normals.key);
  }

  /** Returns whether that changed what's drawn. */
  private set(part: RigPart, frame: string | null): boolean {
    if (!this.def[part] || (this.frames.get(part) ?? null) === frame) return false;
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
    texture.stamp(baseKey(art) + suffix, undefined, 0, 0, TOP_LEFT);
    for (const part of parts) {
      const at = def[part];
      const frame = frames.get(part);
      if (at && frame) texture.stamp(partKey(art, part, frame) + suffix, undefined, at.x, at.y, TOP_LEFT);
    }
    texture.render();
  }
}
