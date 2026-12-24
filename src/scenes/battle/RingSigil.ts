import * as Phaser from 'phaser';
import { channels, colorInt } from '../../fx/random';
import { DEPTH, type Color } from '../../fx/types';

const ART = 'sigils/ring';
/** The picture's half width, in ring radii (`REACH` in scripts/rigs/ring.py). */
const REACH = 1.75;

const FRAG = `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform sampler2D uTexture;
uniform vec3 uColor;
uniform float uDrawn;
uniform float uStrength;

// How much of the way round is still burning behind the edge it's drawn to.
const float BURN = 0.16;

void main () {
  // red: ink, green: the glow round it, blue: how hot the ink is
  vec3 art = texture2D(uTexture, outTexCoord).rgb;
  vec2 from = outTexCoord - 0.5;
  // from the top down both sides, 0 to 1
  float turn = acos(clamp(from.y / max(length(from), 0.0001), -1.0, 1.0)) / 3.14159265;
  float behind = uDrawn * (1.0 + BURN) - turn;
  if (behind <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }
  float burn = floor(clamp(1.0 - behind / BURN, 0.0, 1.0) * 3.0 + 0.99) / 3.0;
  vec3 ink = mix(uColor * mix(0.75, 1.15, art.b), vec3(1.0), burn);
  float strength = mix(uStrength, 1.0, burn);
  float solid = art.r * strength;
  float glow = art.g * (0.22 + 0.5 * burn) * strength;
  // the glow adds light and hides nothing; the ink covers
  gl_FragColor = vec4(min(ink, 1.0) * solid + uColor * glow, solid);
}
`;

/** The sigil the ring is part of: under everything on it, drawing itself on from the top down both sides. */
export class RingSigil {
  /** How much of it is drawn, 0 to 1. */
  drawn = 0;
  private readonly shader: Phaser.GameObjects.Shader | null;
  private readonly rgb = { r: 0, g: 0, b: 0 };

  constructor(scene: Phaser.Scene, color: Color, strength: number) {
    channels(colorInt(color), this.rgb);
    const tint = [this.rgb.r, this.rgb.g, this.rgb.b];
    this.shader = scene.textures.exists(ART)
      ? scene.add.shader({
        name: 'RingSigil',
        fragmentSource: FRAG,
        initialUniforms: { uTexture: 0 },
        setupUniforms: (setUniform: (name: string, value: unknown) => void) => {
          setUniform('uColor', tint);
          setUniform('uDrawn', this.drawn);
          setUniform('uStrength', strength);
        },
      }, 0, 0, 64, 64, [ART]).setDepth(DEPTH.top - 1)
      : null;
  }

  /** Puts it round a ring. */
  place(x: number, y: number, radius: number, visible: boolean): void {
    this.shader?.setPosition(x, y).setDisplaySize(radius * REACH * 2, radius * REACH * 2).setVisible(visible && this.drawn > 0);
  }
}
