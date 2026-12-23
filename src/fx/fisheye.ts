import * as Phaser from 'phaser';

const FISHEYE_FRAG = `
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
uniform float uRadius;
uniform float uAmount;

void main () {
  // In pixels, so a circle round the centre stays a circle, and points stay at their angle.
  vec2 from = outTexCoord * resolution - uCenter;
  float away = dot(from, from) / (uRadius * uRadius);
  // Strongest in the middle, fading smoothly to nothing past the radius.
  vec2 uv = (uCenter + from * (1.0 - uAmount * exp(-away))) / resolution;
  // A pinch reaches a little past the edges: mirror them.
  uv = 1.0 - abs(1.0 - abs(uv));
  gl_FragColor = texture2D(uMainSampler, uv);
}
`;

/** The render node that runs the fisheye shader. Registered once per game by `addFisheye`. */
class FisheyeNode extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader {
  constructor(manager: Phaser.Renderer.WebGL.RenderNodes.RenderNodeManager) {
    super('FilterFisheye', manager, undefined, FISHEYE_FRAG);
  }

  setupUniforms(lens: FisheyeFilter, drawingContext: Phaser.Renderer.WebGL.DrawingContext): void {
    const pm = this.programManager;
    const { width, height } = drawingContext;
    pm.setUniform('resolution', [width, height]);
    // Framebuffers are stored bottom-up.
    pm.setUniform('uCenter', [lens.x, height - lens.y]);
    pm.setUniform('uRadius', Math.max(lens.radius, 1));
    pm.setUniform('uAmount', lens.amount);
  }
}

/**
 * A lens over everything a camera draws, bulging (or pinching) round a point.
 * Place it with `x`, `y` and `radius`, in the camera's pixels, and bend it
 * with `bend`. Flat, it costs nothing.
 */
export class FisheyeFilter extends Phaser.Filters.Controller {
  x = 0;
  y = 0;
  /** Its reach: at this distance the bend is about a third of the middle's. */
  radius = 1;
  amount = 0;

  constructor(camera: Phaser.Cameras.Scene2D.Camera) {
    super(camera, 'FilterFisheye');
    this.active = false;
  }

  /** Over 0 bulges, up to under 1; under 0 pinches; 0 is flat. */
  bend(amount: number): void {
    this.amount = amount;
    this.active = amount !== 0;
  }
}

/**
 * Puts a fisheye on a camera (default: the main one), flat until it's bent.
 * It goes before the camera's other filters, whenever they're added, so it bends the
 * picture and not the CRT's glass and scanlines. It goes with the scene. Null without WebGL.
 */
export function addFisheye(scene: Phaser.Scene, camera = scene.cameras.main): FisheyeFilter | null {
  const renderer = scene.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) || !camera.filters) return null;
  if (!renderer.renderNodes.hasNode('FilterFisheye')) renderer.renderNodes.addNodeConstructor('FilterFisheye', FisheyeNode);
  const filter = new FisheyeFilter(camera);
  camera.filters.internal.add(filter, 0);
  return filter;
}
