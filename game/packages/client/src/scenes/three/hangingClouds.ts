/** @spec docs/BACKLOG.md#O2-22 | docs/FLIGHT.md §19.1 | docs/GAME_BOOK.md §8/22/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/ANIMATION.md §5.2 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
import * as THREE from 'three';

/**
 * Corrosive cloud world seen beneath an orbiting freighter during inspection.
 *
 * The planet is not a mesh: a camera-facing plane, 42 units away, carries the
 * view rays and the fragment shader intersects them analytically with spherical
 * shells (abyss, convective deck, cirrus) expressed in planet radii. Everything
 * the GPU handles therefore stays close to 1, whatever the camera's position.
 *
 * Conventions
 * - `root` is a direct child of the camera, with an identity transform.
 * - Heading is the camera azimuth around +Y, as in OrbitControls.
 * - `sample` is a pure function of its arguments: no clock, no hidden state.
 */

export interface HangingClouds {
  readonly root: THREE.Group;
  sample(
    timeSeconds: number,
    progress: number,
    still: boolean,
    aspect: number,
    fovDegrees: number,
    headingRadians: number,
  ): void;
  dispose(): void;
}

export interface LimbFraming {
  /** Half extents of the view at unit distance, without overscan. */
  readonly halfWidth: number;
  readonly halfHeight: number;
  /** Height of the limb on the centre column, in NDC (-1 bottom, 1 top). */
  readonly crest: number;
  /** Observer relative to the planet centre: view axes, planet radii. */
  readonly observer: readonly [x: number, y: number, z: number];
  /** Altitude at which the haze reaches exactly zero, in planet radii. */
  readonly ceiling: number;
}

const TAU = Math.PI * 2;

/** Camera-space distance of the colour plane; the ship lives at 5–18 units. */
const PLANE_DISTANCE = 42;
/** The depth plane sits further back than the depth resolution at 42 units. */
const OCCLUDER_DISTANCE = 42.25;
const OVERSCAN = 1.03;

/** Apparent angular radius of the planet: fixes the orbit's altitude. */
const LIMB_ANGLE = THREE.MathUtils.degToRad(58);
const ORBIT_RADIUS = 1 / Math.sin(LIMB_ANGLE);
const CREST_AT_START = -0.47;
const CREST_AT_END = -0.4;
/** Nothing, haze included, is drawn above this NDC height. */
const CLEAR_SKY_LINE = -1 / 3;
const MAX_CEILING = 0.016;

/** Angular radius of the observer's circle, which yields true parallax. */
const PARALLAX_ARM = 0.03;

/** Radians per second: well under one pixel per second at 1080p. */
const ABYSS_RATE = 0.00005;
const DECK_RATE = 0.0001;
const CIRRUS_RATE = 0.00018;
/** Seconds; the slow eddies travel on closed circles and never drift away. */
const EDDY_PERIOD_A = 1900;
const EDDY_PERIOD_B = 2630;

/** Reduced motion always shows this single pose. */
const STILL_SECONDS = 0;
const STILL_PROGRESS = 0.5;

const DEFAULT_ASPECT = 16 / 9;
const DEFAULT_FOV = 35;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/** Places the planet so that its limb stays in the lower third of the view. */
export function frameLimb(progress: number, aspect: number, fovDegrees: number): LimbFraming {
  const safeAspect = THREE.MathUtils.clamp(
    aspect > 0 ? finiteOr(aspect, DEFAULT_ASPECT) : DEFAULT_ASPECT,
    0.2,
    8,
  );
  const safeFov = THREE.MathUtils.clamp(finiteOr(fovDegrees, DEFAULT_FOV), 5, 90);
  const eased = THREE.MathUtils.smoothstep(finiteOr(progress, 0), 0, 1);

  const halfHeight = Math.tan(THREE.MathUtils.degToRad(safeFov) / 2);
  const crest = THREE.MathUtils.lerp(CREST_AT_START, CREST_AT_END, eased);
  const crestDip = Math.atan(-crest * halfHeight);
  const skyDip = Math.atan(-CLEAR_SKY_LINE * halfHeight);

  // The planet's centre lies one limb angle below the crest.
  const nadir = LIMB_ANGLE + crestDip;
  // Closest approach of the ray through the clear-sky line, minus the surface.
  const available = ORBIT_RADIUS * Math.sin(nadir - skyDip) - 1;

  return {
    halfWidth: halfHeight * safeAspect,
    halfHeight,
    crest,
    observer: [0, ORBIT_RADIUS * Math.sin(nadir), ORBIT_RADIUS * Math.cos(nadir)],
    ceiling: Math.min(MAX_CEILING, available * 0.98),
  };
}

/** Small deterministic generator; every bit of the seed counts, fractions too. */
function seededRandom(seed: number): () => number {
  const bits = new DataView(new ArrayBuffer(8));
  bits.setFloat64(0, finiteOr(seed, 0));
  let state = (Math.imul(bits.getUint32(0), 0x9e3779b1) ^ bits.getUint32(4)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const VERTEX_SHADER = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>

uniform vec2 uSpan;
varying vec3 vRay;

void main() {
  vRay = vec3(position.xy * uSpan, -1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`;

/** Writes depth only, so that distant stars never shine through the planet. */
const OCCLUDER_SHADER = /* glsl */ `
#include <logdepthbuf_pars_fragment>

uniform vec3 uObserver;
varying vec3 vRay;

void main() {
  vec3 ray = normalize(vRay);
  float pixelAngle = max(length(dFdx(ray)), length(dFdy(ray)));
  float approach = dot(uObserver, ray);
  float rim = length(uObserver - approach * ray) - 1.0;
  if (approach >= 0.0 || rim > 0.5 * pixelAngle * approach) discard;
  #include <logdepthbuf_fragment>
  gl_FragColor = vec4(0.0);
}
`;

const CLOUD_SHADER = /* glsl */ `
#include <logdepthbuf_pars_fragment>

uniform vec3 uObserver;
uniform vec3 uSun;
uniform vec3 uSeedShift;
uniform vec4 uEddy;
uniform float uCeiling;
uniform float uVeil;
uniform mat3 uAbyssFrame;
uniform mat3 uDeckFrame;
uniform mat3 uCirrusFrame;

varying vec3 vRay;

const float HC_PEAK = 0.84;
const float HC_RELIEF = 0.022;
const float HC_CELL_SCALE = 44.0;

// ---------------------------------------------------------------- noise

// PCG3D integer hash: identical on every GPU, unlike sine-based hashes.
vec3 hcScatter(vec3 lattice) {
  uvec3 v = uvec3(ivec3(lattice));
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return vec3(v) * (2.0 / 4294967295.0) - 1.0;
}

// Gradient noise: value in x, analytic derivative in yzw.
vec4 hcField(vec3 x) {
  vec3 i = floor(x);
  vec3 w = x - i;
  vec3 u = w * w * w * (w * (w * 6.0 - 15.0) + 10.0);
  vec3 du = 30.0 * w * w * (w * (w - 2.0) + 1.0);

  vec3 ga = hcScatter(i);
  vec3 gb = hcScatter(i + vec3(1.0, 0.0, 0.0));
  vec3 gc = hcScatter(i + vec3(0.0, 1.0, 0.0));
  vec3 gd = hcScatter(i + vec3(1.0, 1.0, 0.0));
  vec3 ge = hcScatter(i + vec3(0.0, 0.0, 1.0));
  vec3 gf = hcScatter(i + vec3(1.0, 0.0, 1.0));
  vec3 gg = hcScatter(i + vec3(0.0, 1.0, 1.0));
  vec3 gh = hcScatter(i + vec3(1.0, 1.0, 1.0));

  float va = dot(ga, w);
  float vb = dot(gb, w - vec3(1.0, 0.0, 0.0));
  float vc = dot(gc, w - vec3(0.0, 1.0, 0.0));
  float vd = dot(gd, w - vec3(1.0, 1.0, 0.0));
  float ve = dot(ge, w - vec3(0.0, 0.0, 1.0));
  float vf = dot(gf, w - vec3(1.0, 0.0, 1.0));
  float vg = dot(gg, w - vec3(0.0, 1.0, 1.0));
  float vh = dot(gh, w - vec3(1.0, 1.0, 1.0));

  float kxy = va - vb - vc + vd;
  float kyz = va - vc - ve + vg;
  float kzx = va - vb - ve + vf;
  float kxyz = -va + vb + vc - vd + ve - vf - vg + vh;

  float value = va
    + u.x * (vb - va) + u.y * (vc - va) + u.z * (ve - va)
    + u.x * u.y * kxy + u.y * u.z * kyz + u.z * u.x * kzx
    + u.x * u.y * u.z * kxyz;

  vec3 slope = ga
    + u.x * (gb - ga) + u.y * (gc - ga) + u.z * (ge - ga)
    + u.x * u.y * (ga - gb - gc + gd)
    + u.y * u.z * (ga - gc - ge + gg)
    + u.z * u.x * (ga - gb - ge + gf)
    + u.x * u.y * u.z * (-ga + gb + gc - gd + ge - gf - gg + gh)
    + du * (vec3(vb, vc, ve) - va
      + u.yzx * vec3(kxy, kyz, kzx)
      + u.zxy * vec3(kzx, kxy, kyz)
      + u.yzx * u.zxy * kxyz);

  return vec4(value, slope);
}

// Rayleigh-Benard style cells: domed tops separated by narrow sinking lanes.
vec4 hcCells(vec3 x) {
  vec3 base = floor(x);
  vec3 inner = x - base;
  float nearest = 8.0;
  vec3 toward = vec3(0.0);
  for (int k = -1; k <= 1; k++) {
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec3 offset = vec3(float(i), float(j), float(k));
        vec3 r = offset + 0.5 + 0.42 * hcScatter(base + offset) - inner;
        float d = dot(r, r);
        if (d < nearest) {
          nearest = d;
          toward = r;
        }
      }
    }
  }
  return vec4(0.32 - nearest, 2.0 * toward);
}

// --------------------------------------------------------------- clouds

// Each noise acts as a stream function: q x grad(psi) is tangent to the sphere
// and divergence free, so the deck folds into eddies without ever pinching.
vec3 hcStir(vec3 q) {
  vec3 g = hcField(q * 2.6 + uSeedShift + 0.30 * uEddy.xyx).yzw;
  q += 0.105 * cross(q, g);
  g = hcField(q * vec3(8.3, 12.0, 8.3) - uSeedShift.zxy + 0.30 * uEddy.zwz).yzw;
  q += 0.024 * cross(q, g);
  g = hcField(q * 27.0 + uSeedShift.yzx + 0.22 * uEddy.wxy).yzw;
  q += 0.0050 * cross(q, g);
  return q;
}

// Height in x, gradient in yzw. Octaves thinner than a pixel fade to their mean.
vec4 hcRelief(vec3 q, float grain, float convection, int octaves) {
  vec4 total = vec4(0.0);
  vec3 stretch = vec3(1.0, 1.9, 1.0);
  float frequency = 13.0;
  float amplitude = 0.5;
  for (int i = 0; i < octaves; i++) {
    float keep = 1.0 - smoothstep(0.22, 0.62, frequency * grain);
    if (keep <= 0.0) break;
    vec3 scale = stretch * frequency;
    vec4 n = hcField(q * scale + uSeedShift + float(i) * vec3(7.3, 3.1, 5.7));
    float puff = sqrt(n.x * n.x + 0.0025);
    vec4 billow = vec4(2.0 * puff - 0.42, n.yzw * (2.0 * n.x / puff));
    vec4 layer = mix(1.5 * n, billow, convection);
    total += amplitude * keep * vec4(layer.x, layer.yzw * scale);
    frequency *= 2.07;
    amplitude *= 0.49;
    stretch = mix(stretch, vec3(1.0), 0.5);
  }
  return total;
}

// Fibrous ice: long filaments combed by the wind, gathered in loose banks.
float hcCirrus(vec3 q, float grain) {
  vec3 g = hcField(q * 3.4 - uSeedShift.yxz + 0.25 * uEddy.wxy).yzw;
  q += 0.12 * cross(q, g);
  float bank = smoothstep(-0.10, 0.34, hcField(q * vec3(3.0, 6.5, 3.0) + uSeedShift.zyx).x);
  if (bank <= 0.0) return 0.0;

  float fibres = 0.0;
  float frequency = 15.0;
  float amplitude = 0.53;
  for (int i = 0; i < 4; i++) {
    float ridge = 0.55;
    float keep = 1.0 - smoothstep(0.22, 0.62, 5.0 * frequency * grain);
    if (keep > 0.0) {
      vec3 x = q * vec3(1.0, 5.0, 1.0) * frequency + uSeedShift + float(i) * vec3(3.7, 9.1, 1.3);
      ridge = mix(ridge, 1.0 - 2.2 * abs(hcField(x).x), keep);
    }
    fibres += amplitude * ridge;
    frequency *= 2.2;
    amplitude *= 0.5;
  }
  return bank * smoothstep(0.40, 0.88, fibres);
}

// First crossing of a shell; grazing rays resolve to their closest approach.
float hcReach(float approach, float impact, float radius) {
  return -approach - sqrt(max((radius - impact) * (radius + impact), 0.0));
}

float hcGrain(float pixelAngle, float reach, float slant) {
  return pixelAngle * reach / pow(max(slant, 0.02), 0.8);
}

vec3 hcAbyss(vec3 ray, float approach, float impact, float daylight) {
  vec3 q = uAbyssFrame * normalize(uObserver + ray * hcReach(approach, impact, 0.985));
  float shape = hcField(q * 11.0 + uSeedShift.zxy).x + 0.5 * hcField(q * 29.0 - uSeedShift).x;
  vec3 tint = mix(vec3(0.010, 0.028, 0.032), vec3(0.120, 0.070, 0.030), smoothstep(-0.20, 0.45, shape));
  return tint * (0.25 + 1.1 * daylight);
}

vec3 hcDeck(vec3 surface, vec3 ray, float approach, float impact, float slant, float grain) {
  vec3 n = uDeckFrame * surface;
  vec3 sun = uDeckFrame * uSun;
  float sunHeight = dot(surface, uSun);
  float daylight = smoothstep(-0.10, 0.50, sunHeight);

  vec3 q = hcStir(n);
  vec3 beltScale = vec3(2.1, 7.5, 2.1);
  vec4 belt = hcField(q * beltScale + uSeedShift.zyx);
  float convection = smoothstep(-0.22, 0.26, hcField(q * 4.7 - uSeedShift).x + 0.35 * belt.x);

  vec4 relief = hcRelief(q, grain, convection, 7);
  float level = relief.x;
  relief += 0.35 * vec4(belt.x, belt.yzw * beltScale);
  float cellular = convection * (1.0 - smoothstep(0.20, 0.55, HC_CELL_SCALE * grain));
  if (cellular > 0.0) {
    vec4 cells = hcCells(q * HC_CELL_SCALE + uSeedShift);
    relief += 0.28 * cellular * vec4(cells.x, cells.yzw * HC_CELL_SCALE);
  }

  // The stirring's own Jacobian is neglected: it only bends slopes slightly.
  vec3 slope = relief.yzw - n * dot(relief.yzw, n);
  vec3 bumped = normalize(n - HC_RELIEF * slope);

  // Towers shade their neighbours: two taps along the sun's ground track.
  vec3 track = sun - n * sunHeight;
  float run = max(length(track), 0.05);
  track /= run;
  float climb = sunHeight / run;
  float tapGrain = max(grain, 0.004);
  float nearTap = hcRelief(q + track * 0.009, tapGrain, convection, 3).x;
  float farTap = hcRelief(q + track * 0.026, tapGrain, convection, 3).x;
  float shade = max(
    smoothstep(0.0, 0.007, (nearTap - level) * HC_RELIEF - 0.009 * climb),
    smoothstep(0.0, 0.010, (farTap - level) * HC_RELIEF - 0.026 * climb)
  );

  float direct = max(dot(bumped, sun), 0.0)
    * smoothstep(-0.06, 0.14, sunHeight)
    * (1.0 - 0.82 * shade);

  float pigment = 0.08 + 1.1 * belt.x + 0.55 * relief.x;
  vec3 albedo = mix(vec3(0.045, 0.047, 0.052), vec3(0.420, 0.220, 0.070), smoothstep(-0.42, -0.02, pigment));
  albedo = mix(albedo, vec3(0.780, 0.500, 0.170), smoothstep(-0.02, 0.36, pigment));
  albedo = mix(albedo, vec3(0.860, 0.720, 0.460), 0.55 * smoothstep(0.36, 0.72, pigment));

  float openness = mix(0.45, 1.0, smoothstep(-0.50, 0.40, relief.x));
  vec3 skylight = vec3(0.075, 0.180, 0.195) * (0.30 + 0.70 * daylight);
  vec3 lit = albedo * (vec3(2.30, 1.95, 1.45) * direct + skylight * openness);
  lit += vec3(0.002, 0.009, 0.011) * openness;

  float gap = (1.0 - smoothstep(-0.52, -0.22, relief.x + 0.10)) * smoothstep(0.06, 0.28, slant);
  if (gap > 0.0) lit = mix(lit, hcAbyss(ray, approach, impact, daylight), gap);
  return lit;
}

// Smooth shoulder: no channel can ever exceed HC_PEAK.
vec3 hcShoulder(vec3 light) {
  return HC_PEAK * (1.0 - exp(-light / HC_PEAK));
}

// ----------------------------------------------------------- compositing

void main() {
  vec3 ray = normalize(vRay);
  float pixelAngle = max(length(dFdx(ray)), length(dFdy(ray)));
  float approach = dot(uObserver, ray);
  vec3 closest = uObserver - approach * ray;
  float impact = length(closest);
  float rim = impact - 1.0;
  if (approach >= 0.0 || rim >= uCeiling) discard;
  #include <logdepthbuf_fragment>

  float body = clamp(0.5 - rim / max(-pixelAngle * approach, 1e-6), 0.0, 1.0);
  float slant = 0.0;
  vec3 light = vec3(0.0);
  vec3 lightNormal = closest / impact;

  if (body > 0.0) {
    float reach = hcReach(approach, impact, 1.0);
    vec3 surface = normalize(uObserver + ray * reach);
    slant = max(-dot(surface, ray), 0.0);
    lightNormal = surface;
    light = body * hcShoulder(
      hcDeck(surface, ray, approach, impact, slant, hcGrain(pixelAngle, reach, slant))
    );
  }
  float cover = body;
  float day = smoothstep(-0.15, 0.50, dot(lightNormal, uSun));

  // Cirrus floats on its own shell, hence its own parallax and silhouette.
  float iceRadius = 1.0 + 0.30 * uCeiling;
  if (impact < iceRadius) {
    float reach = hcReach(approach, impact, iceRadius);
    vec3 shell = normalize(uObserver + ray * reach);
    float iceSlant = max(-dot(shell, ray), 0.0);
    float density = hcCirrus(uCirrusFrame * shell, hcGrain(pixelAngle, reach, iceSlant));
    // Vanishing chord length softens the shell's own edge.
    float edge = smoothstep(0.0, 0.10 * uCeiling, iceRadius - impact);
    float ice = edge * (1.0 - exp(-0.42 * density / (iceSlant + 0.25)));
    float iceDay = smoothstep(-0.12, 0.55, dot(shell, uSun));
    vec3 iceTone = mix(vec3(0.014, 0.034, 0.040), vec3(0.660, 0.700, 0.710), iceDay);
    light = mix(light, iceTone, ice);
    cover = mix(cover, 1.0, ice);
  }

  // Exponential haze; grazing air mass follows the Chapman approximation.
  float scaleHeight = 0.20 * uCeiling;
  float grazing = sqrt(1.5708 / scaleHeight);
  float altitude = clamp(rim / uCeiling, 0.0, 1.0);
  float window = 1.0 - smoothstep(0.55, 1.0, altitude);
  float above = 1.0 - exp(-2.0 * uVeil * exp(-max(rim, 0.0) / scaleHeight));
  float detached = (altitude - 0.48) / 0.10;
  above = window * mix(above, 1.0, 0.16 * exp(-detached * detached));
  float below = 1.0 - exp(-uVeil / (grazing * slant + 1.0));
  float haze = mix(above, below, body);

  vec3 iceVeil = vec3(0.500, 0.550, 0.580);
  vec3 violetVeil = vec3(0.270, 0.170, 0.420);
  vec3 skyTone = mix(iceVeil, violetVeil, smoothstep(0.05, 0.42, altitude));
  vec3 groundTone = mix(violetVeil, iceVeil, exp(-9.0 * slant));
  vec3 hazeTone = mix(vec3(0.012, 0.034, 0.042), mix(skyTone, groundTone, body), day);
  light = mix(light, hazeTone, haze);
  cover = mix(cover, 1.0, haze);

  // Encode straight colour first; alpha is multiplied in afterwards.
  gl_FragColor = vec4(light / max(cover, 1e-4), cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <premultiplied_alpha_fragment>

  // Static dither, fixed in screen space, against banding in dark gradients.
  float grit = hcScatter(vec3(floor(gl_FragCoord.xy), 7.0)).x * 0.5 / 255.0;
  gl_FragColor.rgb = max(gl_FragColor.rgb + grit * gl_FragColor.a, 0.0);
}
`;

const ignoreRaycast = (): void => undefined;

export function hangingClouds(seed: number): HangingClouds {
  const random = seededRandom(seed);
  const between = (low: number, high: number): number => low + (high - low) * random();

  const span = new THREE.Vector2(1, 1);
  const observer = new THREE.Vector3(0, 1, 1);
  const eddy = new THREE.Vector4(1, 0, 1, 0);
  const abyssFrame = new THREE.Matrix3();
  const deckFrame = new THREE.Matrix3();
  const cirrusFrame = new THREE.Matrix3();
  const ceiling = { value: MAX_CEILING };
  const veil = { value: 1 };

  // Shared by reference: both passes always trace the very same planet.
  const uniforms: Record<string, THREE.IUniform> = {
    uSpan: { value: span },
    uObserver: { value: observer },
    // View space: from the upper left, low enough to bring out the relief.
    uSun: { value: new THREE.Vector3(-0.8, 0.34, 0.22).normalize() },
    uSeedShift: {
      value: new THREE.Vector3(between(-19, 19), between(-19, 19), between(-19, 19)),
    },
    uEddy: { value: eddy },
    uCeiling: ceiling,
    uVeil: veil,
    uAbyssFrame: { value: abyssFrame },
    uDeckFrame: { value: deckFrame },
    uCirrusFrame: { value: cirrusFrame },
  };

  // Mid-latitude orbit: belts stay legible, the poles stay out of sight.
  const scratch = new THREE.Matrix4();
  const site = new THREE.Matrix4()
    .makeRotationY(between(0, TAU))
    .multiply(scratch.makeRotationX(between(0.9, 1.35)))
    .multiply(scratch.makeRotationY(between(0, TAU)));

  const geometry = new THREE.PlaneGeometry(2, 2);
  const occluderMaterial = new THREE.ShaderMaterial({
    name: 'HangingCloudsOccluder',
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: OCCLUDER_SHADER,
    colorWrite: false,
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
  });
  const cloudMaterial = new THREE.ShaderMaterial({
    name: 'HangingClouds',
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: CLOUD_SHADER,
    transparent: true,
    premultipliedAlpha: true,
    depthTest: true,
    depthWrite: false,
  });

  const occluder = new THREE.Mesh(geometry, occluderMaterial);
  occluder.name = 'hanging-clouds-occluder';
  occluder.position.z = -OCCLUDER_DISTANCE;
  const clouds = new THREE.Mesh(geometry, cloudMaterial);
  clouds.name = 'hanging-clouds-surface';
  clouds.position.z = -PLANE_DISTANCE;

  const root = new THREE.Group();
  root.name = 'hanging-clouds';
  for (const mesh of [occluder, clouds]) {
    mesh.frustumCulled = false;
    // First of its render list, so ship glass and plumes blend over the planet.
    mesh.renderOrder = -1000;
    // A backdrop must never intercept picking on the ship.
    mesh.raycast = ignoreRaycast;
    root.add(mesh);
  }

  const view = new THREE.Matrix4();
  const horizon = new THREE.Matrix4();
  const layer = new THREE.Matrix4();
  const leanAxis = new THREE.Vector3();
  let disposed = false;

  const setLayer = (frame: THREE.Matrix3, rate: number, seconds: number): void => {
    layer.makeRotationY(-((seconds * rate) % TAU)).multiply(view);
    frame.setFromMatrix4(layer);
  };

  const sample: HangingClouds['sample'] = (
    timeSeconds,
    progress,
    still,
    aspect,
    fovDegrees,
    headingRadians,
  ) => {
    if (disposed) return;

    const seconds = still ? STILL_SECONDS : finiteOr(timeSeconds, 0);
    const descent = still ? STILL_PROGRESS : finiteOr(progress, 0);
    // Reduced in double precision here, so the GPU never sees a large angle.
    const heading = finiteOr(headingRadians, 0) % TAU;

    const framing = frameLimb(descent, aspect, fovDegrees);
    const [x, y, z] = framing.observer;
    observer.set(x, y, z);
    ceiling.value = framing.ceiling;
    veil.value = THREE.MathUtils.lerp(0.85, 1.1, THREE.MathUtils.smoothstep(descent, 0, 1));
    span.set(framing.halfWidth * OVERSCAN, framing.halfHeight * OVERSCAN);
    clouds.scale.set(span.x * PLANE_DISTANCE, span.y * PLANE_DISTANCE, 1);
    occluder.scale.set(span.x * OCCLUDER_DISTANCE, span.y * OCCLUDER_DISTANCE, 1);

    // View axes to a local frame whose +Y points from the planet to the ship.
    const up = y / ORBIT_RADIUS;
    const back = z / ORBIT_RADIUS;
    horizon.set(1, 0, 0, 0, 0, up, back, 0, 0, -back, up, 0, 0, 0, 0, 1);

    // The yaw looks around; the lean carries the observer around a small circle,
    // which makes near clouds slide against far ones. Both are 2π-periodic.
    leanAxis.set(Math.cos(heading), 0, -Math.sin(heading));
    view
      .copy(site)
      .multiply(scratch.makeRotationAxis(leanAxis, PARALLAX_ARM))
      .multiply(scratch.makeRotationY(heading))
      .multiply(horizon);
    setLayer(abyssFrame, ABYSS_RATE, seconds);
    setLayer(deckFrame, DECK_RATE, seconds);
    setLayer(cirrusFrame, CIRRUS_RATE, seconds);

    const phaseA = ((seconds % EDDY_PERIOD_A) / EDDY_PERIOD_A) * TAU;
    const phaseB = ((seconds % EDDY_PERIOD_B) / EDDY_PERIOD_B) * TAU;
    eddy.set(Math.cos(phaseA), Math.sin(phaseA), Math.cos(phaseB), Math.sin(phaseB));
  };

  sample(STILL_SECONDS, STILL_PROGRESS, true, DEFAULT_ASPECT, DEFAULT_FOV, 0);

  return {
    root,
    sample,
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      root.clear();
      geometry.dispose();
      occluderMaterial.dispose();
      cloudMaterial.dispose();
    },
  };
}
