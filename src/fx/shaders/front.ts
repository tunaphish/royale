import { MAX_BREEZES } from '../../data/stills';
import { LIGHTING_HEADER } from './lighting';

/** The art on its own. `bare`: how much of a pixel no hair covers. */
const PLAIN = `
const float bare = 1.0;

vec4 artAt (vec2 uv) {
  return texture2D(uTexture, uv - vec2(0.0, breathAt(uv.y * uTexSize.y) / uTexSize.y));
}

vec3 normalAt (vec2 texel) {
  return texture2D(uNormal, clamp(breathed(texel) / uTexSize, 0.0, 1.0)).rgb * 2.0 - 1.0;
}

float coverAt (vec2 texel) {
  return alphaAt(breathed(texel));
}
`;

/**
 * The art with hair over and under it. Each hair pixel slides sideways by the
 * sway map, in whole pixels, its normal with it. What's on top at a pixel lights it.
 */
const HAIR = `
uniform sampler2D uHair;
uniform sampler2D uHairNormal;
uniform sampler2D uHairSway;
uniform vec2 uHairSize;
// Where each layer goes on the art (left, top, width, height: pixels from its top left), and its left edge in the sheet.
uniform vec4 uHairFront;
uniform vec4 uHairBack;
uniform vec2 uHairLeft;
// How far the tips of each layer go, in pixels.
uniform vec2 uHairReach;
// Where in the loop the sway is, in radians, and how long since a blow, in seconds.
uniform float uHairPhase;
uniform float uHairHit;

float bare = 1.0;
// 0 the art, 1 hair in front, 2 hair behind
float layer = 0.0;
vec2 slide = vec2(0.0);

// Keeps drawn pixels crisp when they're enlarged: only a screen pixel on an edge blends.
vec2 crisp (vec2 at) {
  float zoom = max(uRect.z / uTexSize.x, 1.0);
  vec2 edge = floor(at + 0.5);
  return edge + clamp((at - edge) * zoom, -0.5, 0.5);
}

// How far the hair at a point (pixels from the top left) has slid.
float slideAt (vec2 at, vec4 rect, float left, float reach) {
  vec2 local = floor(at - rect.xy) + 0.5;
  if (local.x < 0.0 || local.y < 0.0 || local.x > rect.z || local.y > rect.w) return 0.0;
  vec4 sway = texture2D(uHairSway, vec2((local.x + left) / uHairSize.x, 1.0 - local.y / uHairSize.y));
  float at1 = uHairPhase - sway.g * 6.2831853;
  float wave = 0.8 * sin(at1) + 0.2 * sin(2.0 * at1 + 1.0);
  float since = uHairHit - sway.g * 0.35;
  if (since > 0.0) wave += 1.8 * exp(-2.4 * since) * sin(6.0 * since);
  return floor(reach * sway.r * wave + 0.5);
}

vec4 hairAt (sampler2D sheet, vec2 at, vec4 rect, float left, float moved) {
  vec2 local = at - rect.xy - vec2(moved, 0.0);
  if (local.x < 0.0 || local.y < 0.0 || local.x > rect.z || local.y > rect.w) return vec4(0.0);
  return texture2D(sheet, vec2((local.x + left) / uHairSize.x, 1.0 - local.y / uHairSize.y));
}

vec2 fromTop (vec2 texel) {
  return vec2(texel.x, uTexSize.y - texel.y);
}

vec4 artAt (vec2 uv) {
  vec2 texel = uv * uTexSize;
  vec2 at = fromTop(texel);
  slide = vec2(slideAt(at, uHairFront, uHairLeft.x, uHairReach.x), slideAt(at, uHairBack, uHairLeft.y, uHairReach.y));
  vec4 front = hairAt(uHair, crisp(at), uHairFront, uHairLeft.x, slide.x);
  vec4 body = texture2D(uTexture, crisp(breathed(texel)) / uTexSize);
  vec4 back = hairAt(uHair, crisp(at), uHairBack, uHairLeft.y, slide.y);
  bare = 1.0 - front.a;
  layer = front.a > 0.5 ? 1.0 : body.a > 0.5 ? 0.0 : back.a > 0.0 ? 2.0 : 0.0;
  return front + (body + back * (1.0 - body.a)) * bare;
}

// Nothing where its layer isn't, so an edge isn't lit by what's past it.
vec3 normalAt (vec2 texel) {
  vec4 found;
  if (layer < 0.5) found = texture2D(uNormal, clamp(breathed(texel) / uTexSize, 0.0, 1.0));
  else if (layer < 1.5) found = hairAt(uHairNormal, fromTop(texel), uHairFront, uHairLeft.x, slide.x);
  else found = hairAt(uHairNormal, fromTop(texel), uHairBack, uHairLeft.y, slide.y);
  return found.rgb * 2.0 - found.a;
}

float coverAt (vec2 texel) {
  vec2 at = fromTop(texel);
  return max(alphaAt(breathed(texel)), max(hairAt(uHair, at, uHairFront, uHairLeft.x, slide.x).a, hairAt(uHair, at, uHairBack, uHairLeft.y, slide.y).a));
}
`;

/**
 * The art with patches of it bent by the wind (`data/stills.ts`): each fades
 * out from its middle, so nothing tears, and moves by whole drawn pixels.
 */
const BREEZE = `
// Each patch's middle and size (pixels from the top left), and how far it goes, how late, and how fast its wave turns (radians a pixel).
uniform vec4 uBreeze[${MAX_BREEZES}];
uniform vec4 uBreezeMove[${MAX_BREEZES}];
uniform float uBreezePhase;
uniform float uBreezePixel;

const float bare = 1.0;

vec2 bent (vec2 texel) {
  vec2 at = (floor(vec2(texel.x, uTexSize.y - texel.y) / uBreezePixel) + 0.5) * uBreezePixel;
  vec2 off = vec2(0.0);
  for (int i = 0; i < ${MAX_BREEZES}; i++) {
    vec4 patch_ = uBreeze[i];
    if (patch_.z <= 0.0) continue;
    vec2 from = at - patch_.xy;
    float share = 1.0 - smoothstep(0.0, 1.0, length(from / patch_.zw));
    if (share <= 0.0) continue;
    vec4 move = uBreezeMove[i];
    // the wave runs across the way it moves
    float along = dot(from, vec2(move.y, -move.x)) / max(length(move.xy), 0.001);
    off += move.xy * share * sin(uBreezePhase - move.z + along * move.w);
  }
  off = floor(off / uBreezePixel + 0.5) * uBreezePixel;
  return breathed(texel) - vec2(off.x, -off.y);
}

vec4 artAt (vec2 uv) {
  return texture2D(uTexture, clamp(bent(uv * uTexSize) / uTexSize, 0.0, 1.0));
}

vec3 normalAt (vec2 texel) {
  return texture2D(uNormal, clamp(bent(texel) / uTexSize, 0.0, 1.0)).rgb * 2.0 - 1.0;
}

float coverAt (vec2 texel) {
  return alphaAt(bent(texel));
}
`;

/**
 * Art lit from the front, the default: characters, backgrounds. Point lights
 * use the normal map; the light map adds flat colored light on top.
 * Light is worked out once per art pixel and split into steps.
 *
 * Lights behind the characters (uLightBehind) light layers behind them as usual;
 * on layers in front of them (uInFront) they only add a rim on edges facing the light.
 * Rim-only ones (uLightBehind 2) skip the layers behind.
 */
const frontFrag = (art: string): string => `${LIGHTING_HEADER}
uniform sampler2D uNormal;
// 0 lights the art as if it were flat.
uniform float uUseNormalMap;
// 1 when this layer is at or in front of the characters' depth.
uniform float uInFront;
// Breathing: the rows it lifts (from, top, bottom, to: texture pixels from the
// top), how far, and the size of one drawn pixel, which rows move by.
uniform vec4 uBreathRows;
uniform float uBreathLift;
uniform float uBreathPixel;
// Light the art gives off itself, painted on black: where it goes (left, top,
// width, height: texture pixels from the top left) and how strong.
uniform sampler2D uGlowMap;
uniform vec4 uGlowRect;
uniform float uGlow;
// Rim from lights behind: brightness, and thickness in art pixels.
const float RIM = 1.0;
const float RIM_WIDTH = 1.0;

// How far the art at a row (texture pixels, y up) is lifted, in texture pixels.
float breathAt (float y) {
  if (uBreathLift <= 0.0) return 0.0;
  float row = (floor((uTexSize.y - y) / uBreathPixel) + 0.5) * uBreathPixel;
  float share = smoothstep(uBreathRows.x, uBreathRows.y, row) * (1.0 - smoothstep(uBreathRows.z, uBreathRows.w, row));
  return floor(uBreathLift * share / uBreathPixel + 0.5) * uBreathPixel;
}

// The art's own light at a texture coordinate.
vec3 glowAt (vec2 uv) {
  if (uGlow <= 0.0) return vec3(0.0);
  vec2 at = (vec2(uv.x, 1.0 - uv.y) * uTexSize - uGlowRect.xy) / uGlowRect.zw;
  if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) return vec3(0.0);
  return texture2D(uGlowMap, vec2(at.x, 1.0 - at.y)).rgb * uGlow;
}

// What's drawn at a texel (texture pixels, y up) comes from here in the art.
vec2 breathed (vec2 texel) {
  return vec2(texel.x, texel.y - breathAt(texel.y));
}

${art}
void main () {
  vec4 albedo = artAt(outTexCoord);
  if (albedo.a <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 cell = cellOf(outTexCoord);
  vec3 normal = vec3(0.0, 0.0, 1.0);
  if (uUseNormalMap > 0.5) {
    // Average the normal over the cell (3x3 samples) so one noisy texel doesn't decide it.
    vec3 sum = vec3(0.0);
    for (int sx = -1; sx <= 1; sx++) {
      for (int sy = -1; sy <= 1; sy++) {
        sum += normalAt(cell + vec2(float(sx), float(sy)) * uPixelSize / 3.0);
      }
    }
    normal = dot(sum, sum) > 0.0 ? normalize(sum) : normal;
  }

  vec2 screen = toScreen(cell);
  vec3 light = uAmbient + band3(mapLight(screen));
  vec3 rim = vec3(0.0);
  float alphaHere = coverAt(cell);
  for (int i = 0; i < POINT_SLOTS; i++) {
    if (uLightIntensity[i] <= 0.0) continue;
    if (uLightBehind[i] > 1.5 && uInFront < 0.5) continue;
    vec3 toLight = uLightPos[i] - vec3(screen, 0.0);
    // Screen y points down; normal maps point up.
    toLight.y = -toLight.y;
    float dist = length(toLight);
    if (uLightBehind[i] > 0.5 && uInFront > 0.5) {
      // An edge faces the light when the art runs out in the light's direction.
      vec2 toward = toLight.xy / max(length(toLight.xy), 0.0001);
      float edge = clamp(alphaHere - coverAt(cell + toward * RIM_WIDTH * uPixelSize), 0.0, 1.0);
      rim += uLightColor[i] * bandWith(edge * attenuation(dist, uLightRadius[i]) * uLightIntensity[i] * RIM, uLightBands[i], uLightBandSoftness[i]);
      continue;
    }
    float diffuse = max(dot(normal, toLight / max(dist, 0.0001)), 0.0);
    light += uLightColor[i] * bandWith(diffuse * attenuation(dist, uLightRadius[i]) * uLightIntensity[i], uLightBands[i], uLightBandSoftness[i]);
  }

  // albedo is premultiplied, so this keeps transparency intact.
  vec3 color = albedo.rgb * light + rim * albedo.a;
  // Its own light fills what's left to white, so it shines in the dark and doesn't blow out in the light.
  color += glowAt(outTexCoord) * bare * albedo.a * (1.0 - clamp(color, 0.0, 1.0));
  gl_FragColor = vec4(color, albedo.a) * uAlpha;
}
`;

/** Lit art, the same with hair in front of it and behind (`HairLayers`), and the same with patches in the wind (`Breeze`). */
export const FRONT_FRAG = frontFrag(PLAIN);
export const FRONT_HAIR_FRAG = frontFrag(HAIR);
export const FRONT_BREEZE_FRAG = frontFrag(BREEZE);
