import * as Phaser from 'phaser';
import type { Framing } from '../data/framing';
import type { FxSystem } from '../fx/FxSystem';
import type { LitMaterial, LitOptions } from '../fx/LitMaterial';
import { DEPTH } from '../fx/types';
import { STILLS } from '../data/stills';
import { BREATHS, type BreathId } from '../data/rigs/breathing';
import { characterArt } from '../data/rigs';
import type { Eyes } from './rig/blink';
import { Rig } from './rig/Rig';
import { StillMover } from './stillMotion';
import { placeShot, ShotMove, WIDE, type Placement, type Shot } from './camera';

/** The stage's area, in game pixels. */
export interface StageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How much of a shot's zoom each layer takes (`setShot`): further ones less, so going in has depth. */
const SHOT_DEPTH = { background: 0.5, portrait: 1, foreground: 1.4 } as const;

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
  /** A still at least this many times as tall as it's wide is a whole scene: it covers the stage. */
  sceneShape: 1.5,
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
  /** Its scale in the wide shot, from `layout`. */
  scale: number;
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
 * - still: bottom-centered, covering the width and most of the height (`BLEED`),
 *   or, when it's drawn as tall as a phone, the whole stage;
 *   while one is up, the character and foreground are hidden
 * The stage fills the screen; the message box covers its bottom (`viewHeight` is what's left).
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
  /** How their eyes are held, if they aren't blinking by themselves. */
  private eyes: { eyes?: string | null } = {};
  private readonly shot = new ShotMove();
  private readonly placement: Placement = { zoom: 1, left: 0, top: 0 };
  /** How much longer they look hurt, in ms. */
  private hurtMs = 0;
  /** How much longer they look like their blow landed, in ms. */
  private landedMs = 0;
  private foreground?: Layer;
  private foregroundKey: string | null = null;
  private foregroundBacklit = false;
  private still?: Layer & { mover?: StillMover };
  /** How much of the stage, from the top, the message box leaves in view, in game pixels. */
  private view = 1;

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
    if (portrait?.character !== this.portrait?.portrait.character) {
      this.breath = 'calm';
      this.setEyes('blink');
    }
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

  /** Holds the eyes of the character on stage open, half shut or closed, if their art can, or lets them blink by themselves again. */
  setEyes(eyes: Eyes | 'blink'): void {
    this.eyes = eyes === 'blink' ? {} : { eyes: eyes === 'open' ? null : eyes };
  }

  /**
   * Looks at part of the stage, closer (`Shot`), getting there over `ms`; 0 is
   * a cut. Layers further off move less. FX and lights stay where they are.
   */
  setShot(shot: Shot = WIDE, ms = 0): void {
    this.shot.go(shot, ms);
    this.place();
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
   * `fadeMs` (300ms unless a caller wants it quicker, like the battle's poses); 0 is a cut.
   */
  setStill(key: string | null, fadeMs = STILL_FADE_MS): void {
    const old = this.still;
    this.still = undefined;
    if (old && fadeMs <= 0) {
      this.removeLayer(old);
    } else if (old) {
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
      const motion = Object.hasOwn(STILLS, key) ? STILLS[key] : undefined;
      const layer: Layer & { mover?: StillMover } = this.addLayer(`stills/${key}`, DEPTH.characters + 1, motion && { breezes: { patches: motion.breezes, pixel: motion.pixel } });
      if (motion) layer.mover = new StillMover(motion);
      if (motion?.glow) layer.material.setGlow(`stills/${key}_glow`, 0, 0);
      this.still = layer;
      if (fadeMs <= 0) {
        this.updateCovered();
      } else {
        layer.image.setAlpha(0);
        this.scene.tweens.add({
          targets: layer.image,
          alpha: 1,
          duration: fadeMs,
          onComplete: () => this.still === layer && this.updateCovered(),
        });
      }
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
    return { image, material: this.fx.lit(image, options), scale: 1 };
  }

  private removeLayer(layer: Layer | undefined): void {
    if (!layer) return;
    this.scene.tweens.killTweensOf(layer.image);
    this.fx.unlit(layer.material);
    layer.image.destroy();
  }

  /** Sizes every layer for the current stage, in the wide shot. Positions, and the shot, come from `place`. */
  private layout(): void {
    const { width, height } = this.rect;
    if (this.background) {
      const { image } = this.background;
      const cover = Math.max(width / image.width, height / image.height);
      image.setOrigin(0.5, 1);
      this.background.scale = cover;
    }
    if (this.portrait) {
      const { image, framing } = this.portrait;
      if (framing) {
        // placed by the face: `place` puts the image's origin where the face goes
        const { face, crown, chin } = framing;
        image.setOrigin(face.x / image.width, face.y / image.height);
        this.portrait.scale = (height * this.closeUp.head) / (chin - crown);
      } else {
        const fit = Math.min((height * BLEED.portraitHeight) / image.height, (width * BLEED.portraitWidth) / image.width, this.cssToGame);
        image.setOrigin(0.5, 1);
        this.portrait.scale = fit;
      }
    }
    if (this.still) {
      const { image } = this.still;
      const share = image.height / image.width >= BLEED.sceneShape ? 1 : BLEED.stillHeight;
      const fit = Math.max(width / image.width, (height * share) / image.height);
      image.setOrigin(0.5, 1);
      this.still.scale = fit;
    }
    if (this.foreground) {
      const { image } = this.foreground;
      const cover = Math.max(width / image.width, height / image.height);
      image.setOrigin(0.5, 0.5);
      this.foreground.scale = cover;
    }
    this.place();
  }

  private place(): void {
    const { width, height } = this.rect;
    this.placeLayer(this.background, SHOT_DEPTH.background, width / 2, height);
    this.placeLayer(this.portrait, SHOT_DEPTH.portrait, width / 2, this.portrait?.framing ? height * this.closeUp.face : height);
    this.placeLayer(this.still, SHOT_DEPTH.portrait, width / 2, height);
    this.placeLayer(this.foreground, SHOT_DEPTH.foreground, width / 2, height / 2);
  }

  /** Puts a layer where the shot has it, from where it is in the wide shot. */
  private placeLayer(layer: Layer | undefined, depth: number, x: number, y: number): void {
    if (!layer) return;
    const { zoom, left, top } = placeShot(this.shot.now, depth, this.rect.width, this.rect.height, this.viewHeight, this.placement);
    layer.image.setScale(layer.scale * zoom).setPosition(x * zoom + left, y * zoom + top);
  }

  private update(_time: number, delta: number): void {
    this.shot.step(delta);
    this.moveStill(delta);
    this.place();
    this.portrait?.rig?.step(delta, { talking: this.talking, hold: this.eyes, breath: BREATHS[this.breath], glow: this.glow, expression: this.hurtMs > 0 ? 'hurt' : this.landedMs > 0 ? 'landed' : null });
    this.hurtMs = Math.max(0, this.hurtMs - delta);
    this.landedMs = Math.max(0, this.landedMs - delta);
  }

  /** The wind and the light in a still (`data/stills.ts`). With reduced motion the wind drops. */
  private moveStill(delta: number): void {
    const { still } = this;
    if (!still?.mover) return;
    still.mover.step(delta);
    still.material.breeze.phase = still.mover.phase;
    still.material.breeze.amount = this.fx.reducedMotion ? 0 : 1;
    still.material.glow = still.mover.glow;
  }

  private destroy(): void {
    this.portrait?.rig?.destroy();
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
  }
}
