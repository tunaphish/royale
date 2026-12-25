import * as Phaser from 'phaser';
import type { Framing } from '../data/framing';
import type { FxSystem } from '../fx/FxSystem';
import type { LitMaterial, LitOptions } from '../fx/LitMaterial';
import { DEPTH } from '../fx/types';
import { BREATHS, type BreathId } from '../data/rigs/breathing';
import { characterArt } from '../data/rigs';
import { Rig } from './rig/Rig';

/** The stage's area, in game pixels. */
export interface StageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Most each layer moves with parallax, in game pixels. Nearer layers move more. */
const PARALLAX = { background: 0, portrait: 20, foreground: 40 } as const;

/**
 * Full-bleed sizes: the stage fills the screen and the message box covers its
 * bottom, so the character is scaled up, bottom-anchored, until their head is
 * near the top and their waist meets the box, and a still covers most of the screen.
 */
const BLEED = {
  /** The portrait's height, as a share of the stage's. */
  portraitHeight: 0.92,
  /** The widest a portrait may get, as a share of the stage's width (wider ones are scaled down). */
  portraitWidth: 1.4,
  /** The least of the stage's height a still covers (it covers the full width too). */
  stillHeight: 0.7,
} as const;
/**
 * Close-ups (rigs, and art in `data/framing.ts`), as shares of the stage's height: how
 * tall the head is, crown to chin, and how far down the face is.
 */
export interface CloseUp {
  head: number;
  face: number;
}
/** Close-ups in stories. A fight has its own (`FIGHT_CLOSE_UP` in `data/battleLook.ts`). */
export const CLOSE_UP: CloseUp = { head: 0.33, face: 0.35625 };
/** Parallax spring, matching the feel of the old framer-motion spring. */
const SPRING = { stiffness: 120, damping: 20 };
/**
 * The empty stage, and what `#fade out` fades to: the page's off-black
 * (`--ink-black` in index.html), so the stage blends into the page.
 */
export const STAGE_COLOR = { r: 0x1c, g: 0x1c, b: 0x1c } as const;

const PORTRAIT_FADE_MS = 300;
const STILL_FADE_MS = 300;

export interface Portrait {
  character: string;
  emotion?: string;
}

/** An image on the stage and the lit material drawing it. */
interface Layer {
  image: Phaser.GameObjects.Image;
  material: LitMaterial;
}

/**
 * The presentation layer for story scenes: background, the character on stage,
 * and a foreground, drawn in Phaser so `this.fx` can light them and FX can
 * play around them.
 *
 * The main camera is pointed at the stage's area, so the stage has its own
 * coordinates: (0, 0) is its top left, and everything outside is cut off.
 * The scene's React UI decides where the stage is and reports it with `setRect`.
 *
 * Layout matches what React used to draw:
 * - background: covers the stage whatever its shape, bottom-aligned, so a tall
 *   image loses its top and a wide one its sides, and the ground stays in view
 * - portrait: bottom-centered, scaled up until the head is near the top and the
 *   waist meets the message box (`BLEED`), never upscaled past its own size; a
 *   close-up (a rig, or in `data/framing.ts`) is placed by its face instead (`CLOSE_UP`)
 * - foreground: covers the stage
 * - still: bottom-centered, covering the width and most of the height (`BLEED`);
 *   while one is up, the character and foreground are hidden
 * The stage fills the screen; the message box covers its bottom (`viewHeight` is what's left).
 * Each layer extends past the stage edges by its parallax, so parallax never shows a gap.
 */
export class Stage {
  private rect: StageRect = { x: 0, y: 0, width: 1, height: 1 };
  /** Game pixels per CSS pixel. Caps portrait size like an `<img>`'s natural size did. */
  private cssToGame = 1;
  private background?: Layer;
  private portrait?: Layer & { portrait: Portrait; framing?: Framing; rig?: Rig };
  private talking = false;
  private breath: BreathId = 'calm';
  private glow = 0;
  /** How much longer they look hurt, in ms. */
  private hurtMs = 0;
  /** How much longer they look like their blow landed, in ms. */
  private landedMs = 0;
  private foreground?: Layer;
  private foregroundKey: string | null = null;
  private foregroundBacklit = false;
  private still?: Layer;
  /** How much of the stage, from the top, the message box leaves in view, in game pixels. */
  private view = 1;

  /** Parallax: target and current offset (-1 to 1 on each axis), and the spring's velocity. */
  private target = new Phaser.Math.Vector2();
  private offset = new Phaser.Math.Vector2();
  private velocity = new Phaser.Math.Vector2();

  constructor(private scene: Phaser.Scene, private fx: FxSystem, private readonly closeUp: CloseUp = CLOSE_UP) {
    const camera = scene.cameras.main;
    camera.setBackgroundColor(Phaser.Display.Color.GetColor(STAGE_COLOR.r, STAGE_COLOR.g, STAGE_COLOR.b));
    // Hidden until the UI reports where the stage is.
    camera.setVisible(false);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
  }

  get width(): number {
    return this.rect.width;
  }

  get height(): number {
    return this.rect.height;
  }

  /**
   * How much of the stage, from the top, is in view above the message box, in
   * game pixels. HUDs and FX placed as fractions of the stage use it as their
   * height, so they land where they can be seen.
   */
  get viewHeight(): number {
    return Math.min(this.view, this.rect.height);
  }

  /** Where the stage is on the canvas, and how much of it is in view from the top (`viewHeight`), in game pixels. */
  setRect(rect: StageRect, cssToGame: number, view = rect.height): void {
    this.rect = rect;
    this.view = view;
    this.cssToGame = cssToGame;
    const camera = this.scene.cameras.main;
    camera.setViewport(Math.round(rect.x), Math.round(rect.y), Math.round(rect.width), Math.round(rect.height));
    camera.setVisible(true);
    this.layout();
  }

  /**
   * Converts a DOM element's box to game pixels and makes it the stage.
   * For React views: call it with the stage element whenever it may have moved,
   * and the element over the part in view (above the message box), if any.
   */
  setRectFromElement(element: HTMLElement, view?: HTMLElement): void {
    const canvas = this.scene.game.canvas.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const seen = view ? view.getBoundingClientRect().bottom - box.top : box.height;
    if (canvas.width === 0 || box.width === 0) return;
    const scale = this.scene.scale.width / canvas.width;
    this.setRect(
      {
        x: (box.left - canvas.left) * scale,
        y: (box.top - canvas.top) * scale,
        width: box.width * scale,
        height: box.height * scale,
      },
      scale,
      seen * scale,
    );
  }

  /** Parallax target, -1 to 1 on each axis (where the player is pointing, relative to the stage). */
  setParallax(x: number, y: number): void {
    this.target.set(Phaser.Math.Clamp(x, -1, 1), Phaser.Math.Clamp(y, -1, 1));
  }

  setBackground(key: string | null): void {
    this.removeLayer(this.background);
    this.background = undefined;
    if (!key) return;
    const texture = `backgrounds/${key}`;
    if (!this.exists(texture, `#bg ${key}`)) return;
    this.background = this.addLayer(texture, DEPTH.background);
    this.layout();
  }

  setPortrait(portrait: Portrait | null): void {
    // someone else breathes their own way; another picture of the same character carries on
    if (portrait?.character !== this.portrait?.portrait.character) this.breath = 'calm';
    this.removeLayer(this.portrait);
    this.portrait?.rig?.destroy();
    this.portrait = undefined;
    if (!portrait) return;
    const { character, emotion } = portrait;
    const art = `${character}${emotion ? `-${emotion}` : ''}`;
    const { texture, framing, hair, rig } = characterArt(art, (key) => this.scene.textures.exists(key));
    if (!this.exists(texture, `#enter ${character}${emotion ? ` ${emotion}` : ''}`)) return;
    const layer = this.addLayer(texture, DEPTH.characters, { hair });
    this.portrait = { ...layer, portrait, framing, rig: rig && new Rig(this.scene, art, rig, layer.material) };
    this.updateCovered();
    layer.image.setAlpha(0);
    this.scene.tweens.add({ targets: layer.image, alpha: 1, duration: PORTRAIT_FADE_MS });
    this.layout();
  }

  /** Whether the character on stage has moving parts (`data/rigs/`), rather than being a still picture. */
  get rigged(): boolean {
    return this.portrait?.rig !== undefined;
  }

  /** The character on stage is saying something right now: their mouth moves, if it can. */
  setTalking(talking: boolean): void {
    this.talking = talking;
  }

  /** The character on stage is hurt: it shows on their face for this long, if their art can. A shorter one doesn't cut a longer one off. */
  hurt(ms: number): void {
    this.hurtMs = Math.max(this.hurtMs, ms);
    // it wipes the look off their face
    this.landedMs = 0;
  }

  /** The character on stage has hurt the player: it shows on their face for this long, if their art can and they aren't hurt themselves. */
  landed(ms: number): void {
    this.landedMs = ms;
  }

  /** How much the eyes of the character on stage should glow, 0 to 1 (`data/rigs/eyeGlow.ts`), if their art can. */
  setGlow(glow: number): void {
    this.glow = glow;
  }

  /** How the character on stage breathes (`data/rigs/breathing.ts`), if their art can, until someone else takes their place. */
  setBreath(breath: BreathId): void {
    this.breath = breath;
  }

  /**
   * `key` is a file in `images/foregrounds/`, any image key (`layers/sakura`), or a URL.
   * `backlit` draws it lit from behind, for leaves and curtains between the viewer and the light.
   */
  setForeground(key: string | null, options: { backlit?: boolean } = {}): void {
    this.removeLayer(this.foreground);
    this.foreground = undefined;
    this.foregroundKey = key;
    this.foregroundBacklit = options.backlit ?? false;
    if (!key) return;

    if (/^https?:\/\//.test(key)) {
      this.loadUrl(key, () => this.foregroundKey === key && this.showForeground(key));
      return;
    }
    const texture = this.scene.textures.exists(`foregrounds/${key}`) ? `foregrounds/${key}` : key;
    if (!this.exists(texture, `#foreground ${key}`)) return;
    this.showForeground(texture);
  }

  /**
   * A still from `images/stills/`, for peak moments: drawn lit like the
   * character, in front of them, and hiding them and the foreground while it's up.
   * It fades in over what was there; `null` fades it out. Each fade takes
   * `fadeMs` (300ms unless a caller wants it quicker, like the battle's poses).
   */
  setStill(key: string | null, fadeMs = STILL_FADE_MS): void {
    const old = this.still;
    this.still = undefined;
    if (old) {
      this.scene.tweens.killTweensOf(old.image);
      // a new still fades in over the old one, which goes once it's covered
      this.scene.tweens.add({
        targets: old.image,
        alpha: 0,
        duration: fadeMs,
        delay: key ? fadeMs : 0,
        onComplete: () => this.removeLayer(old),
      });
    }
    if (key && this.exists(`stills/${key}`, `#still ${key}`)) {
      const layer = this.addLayer(`stills/${key}`, DEPTH.characters + 1);
      this.still = layer;
      layer.image.setAlpha(0);
      this.scene.tweens.add({
        targets: layer.image,
        alpha: 1,
        duration: fadeMs,
        onComplete: () => this.still === layer && this.updateCovered(),
      });
      this.layout();
    } else {
      this.updateCovered();
    }
  }

  /** The character on stage, if it's `character`. For FX that follow them. */
  characterImage(character: string): Phaser.GameObjects.Image | undefined {
    return this.portrait?.portrait.character === character ? this.portrait.image : undefined;
  }

  private showForeground(texture: string): void {
    this.foreground = this.addLayer(texture, DEPTH.foreground, { material: this.foregroundBacklit ? 'backlit' : 'front' });
    this.updateCovered();
    this.layout();
  }

  private loadUrl(url: string, onLoad: () => void): void {
    if (this.scene.textures.exists(url)) {
      onLoad();
      return;
    }
    const { load } = this.scene;
    // WebGL can't use images from other sites without CORS.
    load.setCORS('anonymous');
    load.image(url, url);
    load.once(`filecomplete-image-${url}`, onLoad);
    load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      if (file.key === url) console.warn(`[Stage] couldn't load foreground ${url}`);
    });
    load.start();
  }

  /** Hides the character and foreground while a still is up (once it has faded in). */
  private updateCovered(): void {
    const covered = this.still !== undefined && this.still.image.alpha >= 1;
    if (this.portrait) this.portrait.material.visible = !covered;
    if (this.foreground) this.foreground.material.visible = !covered;
  }

  private exists(texture: string, from: string): boolean {
    if (this.scene.textures.exists(texture)) return true;
    console.warn(`[Stage] ${from}: no image "${texture}" in src/assets/images`);
    return false;
  }

  private addLayer(texture: string, depth: number, options?: LitOptions): Layer {
    const image = this.scene.add.image(0, 0, texture).setDepth(depth);
    return { image, material: this.fx.lit(image, options) };
  }

  private removeLayer(layer: Layer | undefined): void {
    if (!layer) return;
    this.scene.tweens.killTweensOf(layer.image);
    this.fx.unlit(layer.material);
    layer.image.destroy();
  }

  /** Sizes every layer for the current stage. Positions come from `update`. */
  private layout(): void {
    const { width, height } = this.rect;
    if (this.background) {
      const { image } = this.background;
      const pad = PARALLAX.background * 2;
      const cover = Math.max((width + pad) / image.width, (height + pad) / image.height);
      image.setOrigin(0.5, 1).setScale(cover);
    }
    if (this.portrait) {
      const { image, framing } = this.portrait;
      if (framing) {
        // placed by the face: `place` puts the image's origin where the face goes
        const { face, crown, chin } = framing;
        image.setOrigin(face.x / image.width, face.y / image.height).setScale((height * this.closeUp.head) / (chin - crown));
      } else {
        const fit = Math.min((height * BLEED.portraitHeight) / image.height, (width * BLEED.portraitWidth) / image.width, this.cssToGame);
        image.setOrigin(0.5, 1).setScale(fit);
      }
    }
    if (this.still) {
      const { image } = this.still;
      const pad = PARALLAX.portrait * 2;
      const fit = Math.max((width + pad) / image.width, (height * BLEED.stillHeight) / image.height);
      image.setOrigin(0.5, 1).setScale(fit);
    }
    if (this.foreground) {
      const { image } = this.foreground;
      const pad = PARALLAX.foreground * 2;
      const cover = Math.max((width + pad) / image.width, (height + pad) / image.height);
      image.setOrigin(0.5, 0.5).setScale(cover);
    }
    this.place();
  }

  private place(): void {
    const { width, height } = this.rect;
    const { x, y } = this.offset;
    this.background?.image.setPosition(width / 2 - x * PARALLAX.background, height + PARALLAX.background - y * PARALLAX.background);
    const portraitY = this.portrait?.framing ? height * this.closeUp.face : height + PARALLAX.portrait;
    this.portrait?.image.setPosition(width / 2 - x * PARALLAX.portrait, portraitY - y * PARALLAX.portrait);
    this.still?.image.setPosition(width / 2 - x * PARALLAX.portrait, height + PARALLAX.portrait - y * PARALLAX.portrait);
    this.foreground?.image.setPosition(width / 2 - x * PARALLAX.foreground, height / 2 - y * PARALLAX.foreground);
  }

  private update(_time: number, delta: number): void {
    // A damped spring toward the target, stepped in small slices so a slow frame can't overshoot.
    let remaining = Math.min(delta, 100) / 1000;
    while (remaining > 0) {
      const dt = Math.min(remaining, 1 / 120);
      remaining -= dt;
      this.velocity.x += (SPRING.stiffness * (this.target.x - this.offset.x) - SPRING.damping * this.velocity.x) * dt;
      this.velocity.y += (SPRING.stiffness * (this.target.y - this.offset.y) - SPRING.damping * this.velocity.y) * dt;
      this.offset.x += this.velocity.x * dt;
      this.offset.y += this.velocity.y * dt;
    }
    this.place();
    this.portrait?.rig?.step(delta, { talking: this.talking, breath: BREATHS[this.breath], glow: this.glow, expression: this.hurtMs > 0 ? 'hurt' : this.landedMs > 0 ? 'landed' : null });
    this.hurtMs = Math.max(0, this.hurtMs - delta);
    this.landedMs = Math.max(0, this.landedMs - delta);
  }

  private destroy(): void {
    this.portrait?.rig?.destroy();
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
  }
}
