import * as Phaser from 'phaser';
import { FisheyeFilter } from './fisheye';
import { channels, colorInt } from './random';
import type { Color } from './types';

const IMPACT_FRAG = `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uMainSampler;
varying vec2 outTexCoord;

uniform vec2 resolution;
uniform vec2 uCenter;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform float uCutoff;
uniform float uFlipped;
uniform float uSeed;
uniform float uPixel;

// Lines round the full circle, and how far from the centre the nearest start (a share of the stage's height).
const float LINES = 60.0;
const float CLEAR = 0.14;

float hash (float n) {
  return fract(sin(n * 12.9898 + uSeed) * 43758.5453);
}

void main () {
  // Blocky, like the art.
  vec2 at = (floor(outTexCoord * resolution / uPixel) + 0.5) * uPixel;
  vec3 color = texture2D(uMainSampler, at / resolution).rgb;
  float paper = step(uCutoff, dot(color, vec3(0.299, 0.587, 0.114)));

  // Speed lines: wedges pointing at the centre, each starting somewhere of its own and widening outward.
  vec2 from = at - uCenter;
  float turn = (atan(from.y, from.x) / 6.2831853 + 0.5) * LINES;
  float line = floor(turn);
  float away = length(from) / resolution.y;
  float start = CLEAR + hash(line + 1.0) * 0.35;
  float width = clamp((away - start) * 5.0, 0.0, 1.0) * (0.15 + 0.75 * hash(line + 101.0));
  float inLine = step(abs(fract(turn) - 0.5) * 2.0, width) * step(start, away);
  paper = max(paper, inLine);

  paper = abs(paper - uFlipped);
  gl_FragColor = vec4(mix(uInk, uPaper, paper), 1.0);
}
`;

/** The render node that runs the impact shader. Registered once per game by `addImpact`. */
class ImpactNode extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super('FilterImpact', manager, undefined, IMPACT_FRAG);
  }

  setupUniforms(impact: ImpactFilter, drawingContext: Phaser.Renderer.WebGL.DrawingContext): void {
    const pm = this.programManager;
    const { width, height } = drawingContext;
    pm.setUniform('resolution', [width, height]);
    // Framebuffers are stored bottom-up.
    pm.setUniform('uCenter', [impact.x, height - impact.y]);
    pm.setUniform('uInk', impact.ink);
    pm.setUniform('uPaper', impact.paper);
    pm.setUniform('uCutoff', impact.cutoff);
    pm.setUniform('uFlipped', impact.flipped ? 1 : 0);
    pm.setUniform('uSeed', impact.seed);
    pm.setUniform('uPixel', impact.pixel);
  }
}

const rgb = (color: Color): number[] => {
  const c = { r: 0, g: 0, b: 0 };
  channels(colorInt(color), c);
  return [c.r, c.g, c.b];
};

/**
 * An impact frame: everything a camera draws in two flat colors, ink and
 * paper, with speed lines pointing at where it hit. It shows while it's
 * `active`; off, it costs nothing.
 */
export class ImpactFilter extends Phaser.Filters.Controller {
  /** Where it hit, in the camera's pixels. */
  x = 0;
  y = 0;
  ink = [0, 0, 0];
  paper = [1, 1, 1];
  /** Anything brighter than this is paper, the rest ink. */
  cutoff = 0.2;
  flipped = false;
  /** Size of its blocks, in pixels. */
  pixel = 3;
  /** Which lines there are: a new one each time, so no two look the same. */
  seed = 0;

  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    super(camera, 'FilterImpact');
    this.active = false;
  }

  /** Readies a new one at a point. */
  aim(x: number, y: number, look: { ink: Color; paper: Color; cutoff: number }): void {
    this.x = x;
    this.y = y;
    this.ink = rgb(look.ink);
    this.paper = rgb(look.paper);
    this.cutoff = look.cutoff;
    this.seed = Math.random() * 100;
  }
}

/**
 * Puts an impact frame on a camera (default: the main one), off until it's made
 * `active`. It goes after a fisheye, so its lines stay straight, and before
 * everything else, so it shows through the CRT. It goes with the scene. Null without WebGL.
 */
export function addImpact(scene: Phaser.Scene, camera = scene.cameras.main): ImpactFilter | null {
  const renderer = scene.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) || !camera.filters) return null;
  if (!renderer.renderNodes.hasNode('FilterImpact')) renderer.renderNodes.addNodeConstructor('FilterImpact', ImpactNode);
  const { internal } = camera.filters;
  const filter = new ImpactFilter(camera);
  internal.add(filter, internal.list.some((other) => other instanceof FisheyeFilter) ? 1 : 0);
  return filter;
}
