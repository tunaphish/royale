import { LIGHTING_HEADER } from './lighting';

/**
 * A layer between the viewer and the lights (foreground leaves, curtains), lit from behind:
 * - Front: the side we see gets little direct light (ambient + a small fill).
 * - Translucency: light shows through, tinted by the layer's own color.
 * - Rim: edges facing a light catch a bright outline. Edges come from alpha, so no normal map.
 */
export const BACKLIT_FRAG = `${LIGHTING_HEADER}
uniform float uFill;
uniform float uTranslucency;
uniform float uRim;
// Rim thickness, in art pixels.
uniform float uRimWidth;
// How far behind the layer the lights are, in screen pixels.
uniform float uDepth;
// How far the art sways (a share of its width) and where in the sway it is.
uniform float uSway;
uniform float uSwayPhase;

// What grows in from the sides sways, tips most: each side and height in its own time.
vec2 swayed (vec2 uv) {
  float reach = smoothstep(0.0, 0.35, min(uv.x, 1.0 - uv.x));
  float side = step(0.5, uv.x) * 2.1;
  float slow = sin(uSwayPhase + side + uv.y * 5.0);
  float quick = sin(uSwayPhase * 2.3 + side * 1.7 + uv.y * 11.0);
  return uv + reach * uSway * vec2(0.6 * slow + 0.2 * quick, (slow + 0.35 * quick) * uTexSize.x / uTexSize.y);
}

void main () {
  vec2 uv = swayed(outTexCoord);
  vec4 albedo = texture2D(uTexture, uv);
  if (albedo.a <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 cell = cellOf(uv);
  vec2 screen = toScreen(cell);
  float alphaHere = alphaAt(cell);

  vec3 front = uAmbient + vec3(uFill);
  vec3 glow = band3(mapLight(screen) * uTranslucency);
  vec3 rim = vec3(0.0);

  for (int i = 0; i < POINT_SLOTS; i++) {
    if (uLightIntensity[i] <= 0.0) continue;
    vec3 toLight = vec3(uLightPos[i].xy - screen, uDepth);
    toLight.y = -toLight.y;
    float strength = attenuation(length(toLight), uLightRadius[i]) * uLightIntensity[i];
    glow += uLightColor[i] * bandWith(strength * uTranslucency, uLightBands[i], uLightBandSoftness[i]);

    // An edge faces the light when the art runs out in the light's direction.
    vec2 toward = toLight.xy / max(length(toLight.xy), 0.0001);
    float edge = clamp(alphaHere - alphaAt(cell + toward * uRimWidth * uPixelSize), 0.0, 1.0);
    rim += uLightColor[i] * bandWith(edge * strength * uRim, uLightBands[i], uLightBandSoftness[i]);
  }

  // albedo is premultiplied: tint light by it, keep its alpha.
  vec3 color = albedo.rgb * (front + glow) + rim * albedo.a;
  gl_FragColor = vec4(color, albedo.a) * uAlpha;
}
`;
