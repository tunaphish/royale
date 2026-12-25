import * as Phaser from 'phaser';
import { BACKLIT_FRAG } from './shaders/backlit';
import { MAX_BREEZES, type Breeze } from '../data/stills';
import { FRONT_BREEZE_FRAG, FRONT_FRAG, FRONT_HAIR_FRAG } from './shaders/front';
import type { FxSystem } from './FxSystem';
import { DEPTH, type HairLayers, type HairSheetPart } from './types';

export interface BacklitSettings {
  /** Direct light on the side we see, on top of ambient. */
  fill: number;
  /** How much light shows through, tinted by the layer's color. */
  translucency: number;
  /** Bright outline on edges facing a light. */
  rim: number;
  /** Rim thickness, in art pixels. */
  rimWidth: number;
  /** How far behind the layer the lights are, in screen pixels. Further is softer. */
  depth: number;
}

export const DEFAULT_BACKLIT: BacklitSettings = { fill: 0.12, translucency: 0.9, rim: 1.5, rimWidth: 1, depth: 120 };

export interface LitOptions {
  /** `'front'` (default) or `'backlit'`. */
  material?: 'front' | 'backlit';
  /** Texture key of the normal map. Front only. Default: `<texture>_n` if it exists. */
  normalMap?: string | null;
  /** Size of one art pixel in texture pixels. Default: the system's art pixel size ÷ the image's scale. */
  pixelSize?: number;
  gridOffset?: [number, number];
  backlit?: Partial<BacklitSettings>;
  /** Hair drawn over and under the art, and swayed (`hairSway`). Front only. */
  hair?: HairLayers;
  /** Patches of the art the wind moves (`breeze`), and the size of one drawn pixel. Front only, and not with `hair`. */
  breezes?: { patches: readonly Breeze[]; pixel: number };
}

const rectOf = ({ x, y, width, height }: HairSheetPart): number[] => [x, y, width, height];

/**
 * Draws an image through a lit shader. The image stays in the scene as the
 * source of position, size and alpha (move it, tween it), but is
 * hidden: the material draws in its place at the same depth.
 */
export class LitMaterial {
  readonly shader: Phaser.GameObjects.Shader;
  readonly kind: 'front' | 'backlit';
  normalMap: string | null;
  pixelSize: number | undefined;
  gridOffset: [number, number];
  backlit: BacklitSettings;
  /** Draw with the normal map. Off lights the art as if flat, to compare. */
  useNormalMap = true;
  visible = true;
  /** Rows of the art lifted by a breath (`data/rigs/`), and how far now, in texture pixels. Front only. */
  readonly breath = { rows: [0, 1, 2, 3], pixel: 1, lift: 0 };

  /** How the hair moves: how far the tips go in front and behind, in the art's pixels, where in the loop it is, in radians, and seconds since a blow. */
  readonly hairSway = { reach: [0, 0], phase: 0, hit: 1000 };
  private readonly hair?: { layers: HairLayers; size: number[]; front: number[]; back: number[]; left: number[] };

  /** Where in the sway its patches in the wind are, in radians, and how much they move, 0 to 1. */
  readonly breeze = { phase: 0, amount: 1 };
  private readonly breezes?: { patches: number[]; moves: number[]; now: number[]; pixel: number };

  /** Bends the art as if in a breeze: how far, as a share of its width, and where in the sway it is, in radians. Its sides hold still. Backlit only. */
  readonly sway = { amount: 0, phase: 0 };

  /** How strongly the art gives off its own light (`setGlow`), 0 to 1. Front only. */
  glow = 0;
  private glowMap?: { key: string; rect: number[] };
  private artKey: string;

  private readonly rect = [0, 0, 1, 1];
  private readonly texSize: [number, number];

  constructor(private fx: FxSystem, readonly source: Phaser.GameObjects.Image, options: LitOptions = {}) {
    const scene = source.scene;
    this.kind = options.material ?? 'front';
    const textureKey = source.texture.key;
    const defaultNormal = `${textureKey}_n`;
    this.normalMap = options.normalMap !== undefined
      ? options.normalMap
      : scene.textures.exists(defaultNormal) ? defaultNormal : null;
    this.pixelSize = options.pixelSize;
    this.gridOffset = options.gridOffset ?? [0, 0];
    this.backlit = { ...DEFAULT_BACKLIT, ...options.backlit };
    this.artKey = textureKey;
    this.texSize = [source.frame.width, source.frame.height];
    if (options.hair && this.kind === 'front') {
      const { key, front, back } = options.hair;
      const { width, height } = scene.textures.getFrame(key);
      this.hair = { layers: options.hair, size: [width, height], front: rectOf(front), back: rectOf(back), left: [front.left, back.left] };
    }

    if (options.breezes && this.kind === 'front' && !this.hair) {
      const { patches, pixel } = options.breezes;
      // patches that aren't there have no size
      const all = Array.from({ length: MAX_BREEZES }, (_, i) => patches[i]);
      const moves = all.flatMap((b) => (b ? [...b.move, (b.lag ?? 0) * 2 * Math.PI, b.wave ? (2 * Math.PI) / b.wave : 0] : [0, 0, 0, 0]));
      this.breezes = { patches: all.flatMap((b) => (b ? [...b.at, ...b.size] : [0, 0, 0, 0])), moves, now: [...moves], pixel };
    }

    const samplers = this.kind === 'front'
      ? { uTexture: 0, uNormal: 1, uLightMap: 2, ...(this.hair && { uHair: 3, uHairNormal: 4, uHairSway: 5 }) }
      : { uTexture: 0, uLightMap: 1 };

    this.shader = scene.add.shader(
      {
        name: this.kind !== 'front' ? 'FxBacklit' : this.hair ? 'FxFrontHair' : this.breezes ? 'FxFrontBreeze' : 'FxFront',
        fragmentSource: this.kind !== 'front' ? BACKLIT_FRAG : this.hair ? FRONT_HAIR_FRAG : this.breezes ? FRONT_BREEZE_FRAG : FRONT_FRAG,
        initialUniforms: { ...samplers, uTexSize: this.texSize },
        setupUniforms: (setUniform: (name: string, value: unknown) => void) => this.setupUniforms(setUniform),
      },
      source.x,
      source.y,
      source.displayWidth,
      source.displayHeight,
      this.textures(),
    );
    source.setVisible(false);
    this.sync();
  }

  /**
   * Draws another texture in the same place: the same art with its parts moved
   * (`stage/rig/Rig.ts`). It has to be the same size, and so does `normalMap`, by
   * default the one it's lit with now.
   */
  setArt(textureKey: string, normalMap = this.normalMap): void {
    this.normalMap = normalMap;
    this.artKey = textureKey;
    this.bindTextures();
  }

  /** Light the art gives off, painted on black, with its top left at (`x`, `y`) on the art. `glow` turns it up. Front only. */
  setGlow(textureKey: string, x: number, y: number): void {
    // the whole picture, whatever frames it's been cut into
    const { width, height } = this.source.scene.textures.getFrame(textureKey, '__BASE');
    this.glowMap = { key: textureKey, rect: [x, y, width, height] };
    this.bindTextures();
  }

  private bindTextures(): void {
    this.shader.setTextures(this.textures());
  }

  /** In the order of the samplers. The glow is last: it comes and goes. */
  private textures(): string[] {
    if (this.kind !== 'front') return [this.artKey, this.fx.lightMapKey];
    const hair = this.hair?.layers.key;
    return [
      this.artKey, this.normalMap ?? '__DEFAULT', this.fx.lightMapKey,
      ...(hair ? [hair, `${hair}_n`, `${hair}-sway`] : []),
      ...(this.glowMap ? [this.glowMap.key] : []),
    ];
  }

  /** Copies the source image's place on screen. `FxSystem` calls this every frame. */
  sync(): void {
    const { source, shader } = this;
    const width = source.displayWidth;
    const height = source.displayHeight;
    const left = source.x - source.originX * width;
    const top = source.y - source.originY * height;
    // Scale the quad rather than resizing it: Shader.setSize doesn't change what's drawn.
    if (shader.displayWidth !== width || shader.displayHeight !== height) shader.setDisplaySize(width, height);
    shader.setPosition(left + width / 2, top + height / 2);
    shader.setDepth(source.depth);
    shader.setVisible(this.visible && source.alpha > 0);
    this.rect[0] = left;
    this.rect[1] = top;
    this.rect[2] = width;
    this.rect[3] = height;
  }

  private setupUniforms(setUniform: (name: string, value: unknown) => void): void {
    const { fx } = this;
    fx.setSharedUniforms(setUniform);
    setUniform('uRect', this.rect);
    setUniform('uTexSize', this.texSize);
    const scale = this.rect[2] / this.texSize[0];
    setUniform('uPixelSize', Math.max(this.pixelSize ?? fx.artPixel / scale, 1));
    setUniform('uGridOffset', this.gridOffset);
    setUniform('uAlpha', this.source.alpha);
    if (this.kind === 'front') {
      // without a glow the sampler has to point at something: the art
      setUniform('uGlowMap', this.glowMap ? (this.hair ? 6 : 3) : 0);
      setUniform('uGlow', this.glowMap ? this.glow : 0);
      if (this.glowMap) setUniform('uGlowRect', this.glowMap.rect);
      if (this.hair) {
        setUniform('uHairSize', this.hair.size);
        setUniform('uHairFront', this.hair.front);
        setUniform('uHairBack', this.hair.back);
        setUniform('uHairLeft', this.hair.left);
        setUniform('uHairReach', this.hairSway.reach);
        setUniform('uHairPhase', this.hairSway.phase);
        setUniform('uHairHit', this.hairSway.hit);
      }
      if (this.breezes) {
        const { patches, moves, now, pixel } = this.breezes;
        for (let i = 0; i < moves.length; i += 4) {
          now[i] = moves[i] * this.breeze.amount;
          now[i + 1] = moves[i + 1] * this.breeze.amount;
        }
        // Phaser names an array's uniform by its first element
        setUniform('uBreeze[0]', patches);
        setUniform('uBreezeMove[0]', now);
        setUniform('uBreezePhase', this.breeze.phase);
        setUniform('uBreezePixel', pixel);
      }
      setUniform('uBreathRows', this.breath.rows);
      setUniform('uBreathPixel', this.breath.pixel);
      setUniform('uBreathLift', this.breath.lift);
      setUniform('uUseNormalMap', this.normalMap && this.useNormalMap ? 1 : 0);
      // Lights behind the characters only rim layers at their depth or in front.
      setUniform('uInFront', this.source.depth >= DEPTH.characters ? 1 : 0);
    } else {
      const b = this.backlit;
      setUniform('uFill', b.fill);
      setUniform('uTranslucency', b.translucency);
      setUniform('uRim', b.rim);
      setUniform('uRimWidth', b.rimWidth);
      setUniform('uDepth', b.depth);
      setUniform('uSway', this.sway.amount);
      setUniform('uSwayPhase', this.sway.phase);
    }
  }

  destroy(): void {
    this.shader.destroy();
  }
}
