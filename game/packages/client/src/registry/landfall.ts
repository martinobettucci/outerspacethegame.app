/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Landfall: the orbital survey of a terrestrial world.
 *
 * The module owns a THREE.Group and nothing else: no renderer, canvas, clock,
 * light or DOM access. The host calls `sample` before rendering and `dispose`
 * once when it is finished. Every image is a pure function of
 * (seed, climate, grade, seconds, settled, reduced).
 *
 * All shading happens in the object space of each mesh, so the host may move,
 * rotate or uniformly scale `root`. The sun is fixed relative to `root`.
 */
import * as THREE from 'three';

export type LandfallClimate = 'temperate' | 'hot' | 'cold' | 'poison';
export type LandfallGrade = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface Landfall {
  readonly root: THREE.Group;
  /** Poses the world at an absolute time. Allocation-free and order-independent. */
  sample(seconds: number, settled: boolean, reduced: boolean): void;
  /** Releases GPU resources and detaches `root`. Safe to call more than once. */
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Pure frame and orbit math
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;

/** Seconds taken by each cyclic motion. */
export const LANDFALL_PERIODS = {
  spin: 260,
  cloudDrift: 940,
  orbit: 72,
  flow: 1300,
  scan: 17,
} as const;

/** Radius enclosing everything that is drawn, with the planet at radius 1. */
export const LANDFALL_BOUNDS_RADIUS = 1.14;

const CLOUD_RADIUS = 1.014;
const AIR_RADIUS = 1.1;
const FLOW_RADIUS = 0.5;

export interface LandfallFrame {
  /** Planet rotation around its own axis, radians. */
  spin: number;
  /** Cloud deck rotation around the same axis, radians. */
  cloudSpin: number;
  /** Position of the orbital haze along its orbit, radians. */
  orbit: number;
  /** Bounded displacement of the cloud noise domain. */
  flowX: number;
  flowY: number;
  flowZ: number;
  /** Height of the survey band along the planet axis. */
  scan: number;
  /** Survey band strength, 0 to 1. */
  survey: number;
}

export function createLandfallFrame(): LandfallFrame {
  return { spin: 0, cloudSpin: 0, orbit: 0, flowX: 0, flowY: 0, flowZ: 0, scan: 0, survey: 0 };
}

/** Fraction of a cycle in [0, 1), for any finite time including negatives. */
export function cyclePhase(seconds: number, period: number): number {
  if (!Number.isFinite(seconds) || !Number.isFinite(period) || period <= 0) return 0;
  const phase = (seconds % period) / period;
  const wrapped = phase < 0 ? phase + 1 : phase;
  // A tiny negative phase can round up to exactly 1; `+ 0` also clears -0.
  return wrapped >= 1 ? 0 : wrapped + 0;
}

function ease(value: number): number {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}

/**
 * Computes the motion state. Non-finite times fall back to zero, and reduced
 * motion always yields the same still pose without the survey band.
 */
export function landfallFrame(
  seconds: number,
  settled: boolean,
  reduced: boolean,
  target: LandfallFrame = createLandfallFrame(),
): LandfallFrame {
  const time = reduced || !Number.isFinite(seconds) ? 0 : seconds;
  const flow = cyclePhase(time, LANDFALL_PERIODS.flow) * TAU;
  const scan = cyclePhase(time, LANDFALL_PERIODS.scan);

  target.spin = cyclePhase(time, LANDFALL_PERIODS.spin) * TAU;
  target.cloudSpin = target.spin + cyclePhase(time, LANDFALL_PERIODS.cloudDrift) * TAU;
  target.orbit = cyclePhase(time, LANDFALL_PERIODS.orbit) * TAU;
  target.flowX = FLOW_RADIUS * Math.cos(flow);
  target.flowY = FLOW_RADIUS * 0.25 * Math.sin(flow);
  target.flowZ = FLOW_RADIUS * Math.sin(flow);
  target.scan = -1.3 + 2.6 * scan;
  // The band is invisible at both ends of its travel, so the wrap never pops.
  target.survey = reduced || settled ? 0 : ease(scan / 0.12) * ease((1 - scan) / 0.12);
  return target;
}

/**
 * Orientation of a body moving in an inclined plane:
 * Ry(node) * Rx(inclination) * Ry(angle), in closed form.
 */
export function orbitOrientation(
  node: number,
  inclination: number,
  angle: number,
  target: THREE.Quaternion = new THREE.Quaternion(),
): THREE.Quaternion {
  const n = Number.isFinite(node) ? node / 2 : 0;
  const i = Number.isFinite(inclination) ? inclination / 2 : 0;
  const a = Number.isFinite(angle) ? angle / 2 : 0;
  const si = Math.sin(i);
  const ci = Math.cos(i);
  return target.set(
    si * Math.cos(n - a),
    ci * Math.sin(n + a),
    si * Math.sin(a - n),
    ci * Math.cos(n + a),
  );
}

/**
 * Smallest vertical field of view, in degrees, that shows the whole subject
 * for a camera looking at the origin.
 */
export function landfallFieldOfView(distance: number, aspect: number): number {
  const safeDistance = Number.isFinite(distance)
    ? Math.max(distance, LANDFALL_BOUNDS_RADIUS * 1.05)
    : LANDFALL_BOUNDS_RADIUS * 3;
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const half = Math.asin(LANDFALL_BOUNDS_RADIUS / safeDistance);
  return (Math.atan(Math.tan(half) / Math.min(1, safeAspect)) * 360) / Math.PI;
}

// ---------------------------------------------------------------------------
// World traits
// ---------------------------------------------------------------------------

interface ClimateProfile {
  /** Compile-time shader variant. */
  readonly variant: number;
  readonly deep: number;
  readonly shallow: number;
  readonly low: number;
  readonly mid: number;
  readonly high: number;
  readonly peak: number;
  readonly haze: number;
  readonly cloud: number;
  /** Elevation of the shoreline; the relief is roughly centred on zero. */
  readonly sea: number;
  /** Ridge height. Negative values carve canyons. */
  readonly relief: number;
  /** Sine of the latitude where ice begins; above 1.2 means no ice. */
  readonly cap: number;
  readonly barren: number;
  readonly cover: number;
  readonly cloudAlpha: number;
  readonly air: number;
  readonly scaleHeight: number;
  readonly shear: number;
  readonly storm: number;
  readonly stormTight: number;
  /** Strength of the specular reflection on liquids. */
  readonly liquid: number;
}

const CLIMATES: Readonly<Record<LandfallClimate, ClimateProfile>> = {
  temperate: {
    variant: 0,
    deep: 0x0d2a3b,
    shallow: 0x346d72,
    low: 0x4d5f39,
    mid: 0x8b7f5a,
    high: 0x6f675c,
    peak: 0xdde2e1,
    haze: 0x8db2cc,
    cloud: 0xecefee,
    sea: 0.055,
    relief: 0.52,
    cap: 0.86,
    barren: 0,
    cover: -0.1,
    cloudAlpha: 0.9,
    air: 0.72,
    scaleHeight: 0.019,
    shear: 0.35,
    storm: 2.8,
    stormTight: 11,
    liquid: 1,
  },
  hot: {
    variant: 1,
    deep: 0x33302b,
    shallow: 0x7d6a50,
    low: 0xa67c55,
    mid: 0x8f5a3d,
    high: 0x694534,
    peak: 0xcaa885,
    haze: 0xd3ae8c,
    cloud: 0xe3d3c0,
    sea: -0.22,
    relief: -0.5,
    cap: 2,
    barren: 0.35,
    cover: -0.3,
    cloudAlpha: 0.6,
    air: 0.58,
    scaleHeight: 0.016,
    shear: 0.5,
    storm: 1.6,
    stormTight: 9,
    liquid: 0.55,
  },
  cold: {
    variant: 2,
    deep: 0x182c3c,
    shallow: 0x527486,
    low: 0x8c9ca2,
    mid: 0xaab7bb,
    high: 0x7d8991,
    peak: 0xe6edf0,
    haze: 0xa6c3d6,
    cloud: 0xe9eff2,
    sea: 0.02,
    relief: 0.58,
    cap: 0.36,
    barren: 0.2,
    cover: -0.17,
    cloudAlpha: 0.72,
    air: 0.6,
    scaleHeight: 0.015,
    shear: 0.3,
    storm: 2.2,
    stormTight: 10,
    liquid: 0.9,
  },
  poison: {
    variant: 3,
    deep: 0x2e2c17,
    shallow: 0x6d6830,
    low: 0x6c633d,
    mid: 0x8a7b44,
    high: 0x4e4835,
    peak: 0xb7ac72,
    haze: 0xbfb164,
    cloud: 0xcbbf80,
    sea: -0.03,
    relief: 0.44,
    cap: 2,
    barren: 0.25,
    cover: 0.04,
    cloudAlpha: 0.86,
    air: 0.88,
    scaleHeight: 0.024,
    shear: 0.9,
    storm: 4.4,
    stormTight: 5,
    liquid: 0.5,
  },
};

const GRADES: Readonly<Record<LandfallGrade, number>> = { A: 0, B: 1, C: 2, D: 3, E: 4, F: 5 };

/** Must match the `uStorms` array length in the weather shader chunk. */
export const LANDFALL_STORMS = 3;

export interface LandfallStorm {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Winding at the eye, radians. The sign follows the hemisphere. */
  readonly twist: number;
}

export interface LandfallTraits {
  readonly climate: LandfallClimate;
  readonly grade: LandfallGrade;
  readonly offset: readonly [number, number, number];
  readonly axisNode: number;
  readonly axisTilt: number;
  readonly orbitNode: number;
  readonly orbitInclination: number;
  readonly sea: number;
  readonly relief: number;
  readonly barren: number;
  readonly cover: number;
  readonly air: number;
  readonly storms: readonly LandfallStorm[];
}

/** Folds any number, including fractions, into 32 bits. */
function seedBits(seed: number): number {
  const value = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(value);
  const fraction = Math.floor((value - whole) * 0x100000000);
  return ((whole | 0) ^ Math.imul(fraction | 0, 0x9e3779b1)) >>> 0;
}

function mulberry32(bits: number): () => number {
  let state = bits;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x100000000;
  };
}

/**
 * Derives the numeric identity of a world. The grade runs from A, moist and
 * gentle, to F, drier, barer and more rugged. Invalid inputs arriving from
 * untyped data fall back to seed 0, temperate and C.
 */
export function landfallTraits(
  seed: number,
  climate: LandfallClimate,
  grade: LandfallGrade,
): LandfallTraits {
  const safeClimate = Object.hasOwn(CLIMATES, climate) ? climate : 'temperate';
  const safeGrade = Object.hasOwn(GRADES, grade) ? grade : 'C';
  const profile = CLIMATES[safeClimate];
  const harshness = GRADES[safeGrade] / 5;
  const random = mulberry32(seedBits(seed));

  // Small offsets keep the GLSL hash well inside float precision.
  const offset: [number, number, number] = [random() * 16, random() * 16, random() * 16];
  const axisNode = (random() - 0.5) * 0.9;
  const axisTilt = 0.2 + random() * 0.24;
  const orbitNode = (random() - 0.5) * 0.6;
  const orbitInclination = 0.34 + random() * 0.24;

  const storms: LandfallStorm[] = [];
  for (let index = 0; index < LANDFALL_STORMS; index += 1) {
    const hemisphere = index % 2 === 0 ? 1 : -1;
    const latitude = hemisphere * (0.28 + random() * 0.5);
    const longitude = random() * TAU;
    storms.push({
      x: Math.cos(latitude) * Math.cos(longitude),
      y: Math.sin(latitude),
      z: Math.cos(latitude) * Math.sin(longitude),
      twist: -hemisphere * profile.storm * (0.7 + random() * 0.5),
    });
  }

  return {
    climate: safeClimate,
    grade: safeGrade,
    offset,
    axisNode,
    axisTilt,
    orbitNode,
    orbitInclination,
    sea: profile.sea - 0.13 * harshness,
    relief: profile.relief * (1 + 0.3 * harshness),
    barren: profile.barren + 0.5 * harshness,
    cover: profile.cover - (safeClimate === 'poison' ? -0.06 : 0.09) * harshness,
    air: Math.min(0.95, profile.air * (safeClimate === 'poison' ? 1 : 1 - 0.25 * harshness)),
    storms,
  };
}

// ---------------------------------------------------------------------------
// Shaders (GLSL1 syntax; three translates them for WebGL2)
// ---------------------------------------------------------------------------

/** Camera is expressed in object space, assuming rotation and uniform scale. */
const VERTEX = /* glsl */ `
varying vec3 vPos;
varying vec3 vCam;
varying vec2 vSheet;

void main() {
  vec3 toCamera = cameraPosition - modelMatrix[3].xyz;
  vec3 axisX = modelMatrix[0].xyz;
  vCam = vec3(
    dot(toCamera, axisX),
    dot(toCamera, modelMatrix[1].xyz),
    dot(toCamera, modelMatrix[2].xyz)
  ) / max(dot(axisX, axisX), 1e-8);
  vPos = position;
  vSheet = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_HEAD = /* glsl */ `
#include <common>
#include <dithering_pars_fragment>

varying vec3 vPos;
varying vec3 vCam;
varying vec2 vSheet;
`;

const FRAGMENT_OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <dithering_fragment>
`;

/** Gradient noise with analytic derivatives, and its triplanar projection. */
const NOISE = /* glsl */ `
uniform vec3 uSeed;

// Size of one pixel on the unit sphere. Set first in main().
float lfPx;

// Rotation by 36.87 degrees scaled by 2.02, applied between octaves.
const mat2 LF_ROT = mat2(1.616, 1.212, -1.212, 1.616);

// Removes octaves that a pixel can no longer resolve.
float lfFade(float frequency) {
  return 1.0 - smoothstep(0.3, 0.8, frequency * lfPx);
}

// x: value, about -1 to 1. yz: exact derivative.
vec3 lfNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);

  vec4 cx = i.x + vec4(0.0, 1.0, 0.0, 1.0);
  vec4 cy = i.y + vec4(0.0, 0.0, 1.0, 1.0);
  vec4 a = fract(cx * 0.1031);
  vec4 b = fract(cy * 0.1030);
  vec4 c = fract(cx * 0.0973);
  vec4 d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d;
  b += d;
  c += d;
  vec4 gx = fract((a + b) * c) * 2.0 - 1.0;
  vec4 gy = fract((a + c) * b) * 2.0 - 1.0;

  vec4 corner = gx * vec4(f.x, f.x - 1.0, f.x, f.x - 1.0)
              + gy * vec4(f.y, f.y, f.y - 1.0, f.y - 1.0);
  vec4 blend = vec4((1.0 - u.x) * (1.0 - u.y), u.x * (1.0 - u.y), (1.0 - u.x) * u.y, u.x * u.y);
  vec2 slope = vec2(dot(blend, gx), dot(blend, gy));
  slope.x += du.x * mix(corner.y - corner.x, corner.w - corner.z, u.y);
  slope.y += du.y * mix(corner.z - corner.x, corner.w - corner.y, u.x);
  return 1.6 * vec3(dot(blend, corner), slope);
}

// Planes seen edge-on get exactly zero weight and are skipped. The largest
// component of a unit vector is at least 0.577, so the sum cannot vanish.
vec3 lfWeights(vec3 n) {
  vec3 w = max(abs(n) - 0.2, 0.0);
  w *= w;
  return w / max(w.x + w.y + w.z, 1e-4);
}

// The side offset stops opposite hemispheres from mirroring each other. It
// only changes sign where the matching weight is zero.
vec2 lfUvX(vec3 p, vec3 side) { return p.yz + uSeed.xy + side.x * vec2(3.71, 1.93); }
vec2 lfUvY(vec3 p, vec3 side) { return p.zx + uSeed.yz + side.y * vec2(2.17, 4.39) + 5.3; }
vec2 lfUvZ(vec3 p, vec3 side) { return p.xy + uSeed.zx + side.z * vec2(4.87, 2.71) + 9.1; }

// One octave. x: value, yzw: gradient. Dividing by the weight length keeps
// contrast constant across the blend regions.
vec4 lfTri(vec3 p, vec3 w, vec3 side) {
  vec4 sum = vec4(0.0);
  if (w.x > 0.0) { vec3 n = lfNoise(lfUvX(p, side)); sum += w.x * vec4(n.x, 0.0, n.y, n.z); }
  if (w.y > 0.0) { vec3 n = lfNoise(lfUvY(p, side)); sum += w.y * vec4(n.x, n.z, 0.0, n.y); }
  if (w.z > 0.0) { vec3 n = lfNoise(lfUvZ(p, side)); sum += w.z * vec4(n.x, n.y, n.z, 0.0); }
  return sum / max(length(w), 0.5);
}
`;

/** Air colour shared by the ground, clouds and limb so that they meet. */
const AIR = /* glsl */ `
uniform vec3 uSun;
uniform vec3 uHaze;
uniform float uAir;

const float LF_LIMB = 0.83;

// rgb: scattered light. a: how much of the air column is lit.
vec4 lfAir(vec3 up, vec3 toEye) {
  float height = dot(up, uSun);
  float lit = smoothstep(-0.26, 0.38, height);
  float dusk = exp(-height * height * 34.0);
  float forward = max(dot(-toEye, uSun), 0.0);
  forward *= forward;
  vec3 tone = mix(uHaze, vec3(0.86, 0.43, 0.25), 0.42 * dusk);
  return vec4(tone * (0.6 + 0.3 * forward * forward), lit);
}

float lfAirAmount(float facing) {
  float graze = 1.0 - facing;
  return uAir * (0.07 + (LF_LIMB - 0.07) * graze * graze * graze);
}

vec3 lfSunlight(float height) {
  return mix(vec3(1.0, 0.56, 0.34), vec3(1.0, 0.965, 0.915), smoothstep(-0.03, 0.34, height));
}

// Hue-preserving highlight rolloff: identity below 0.65, always under 1.
vec3 lfShoulder(vec3 color) {
  color = max(color, 0.0);
  float top = max(color.r, max(color.g, color.b));
  if (top <= 0.65) return color;
  return color * ((0.65 + 0.35 * (1.0 - exp((0.65 - top) / 0.35))) / top);
}

// Breaks up quantisation in very thin layers, without touching empty pixels.
float lfThinAlpha(float alpha) {
  float grain = (rand(gl_FragCoord.xy) - 0.5) * (2.0 / 255.0);
  return clamp(alpha + grain * clamp(alpha * 40.0, 0.0, 1.0), 0.0, 1.0);
}
`;

/** Cloud density, shared by the cloud deck and its shadow on the ground. */
const WEATHER = /* glsl */ `
uniform vec4 uStorms[3];
uniform float uStormTight;
uniform float uShear;
uniform float uCover;
uniform vec3 uFlow;

// Winds the domain around each storm eye, then shears it by latitude. Only
// rotations are used, so the result stays on the unit sphere.
vec3 lfWeather(vec3 p) {
  for (int k = 0; k < 3; k++) {
    vec3 eye = uStorms[k].xyz;
    float along = dot(p, eye);
    float angle = uStorms[k].w * exp(-2.0 * max(1.0 - along, 0.0) * uStormTight);
    float ca = cos(angle);
    float sa = sin(angle);
    p = p * ca + cross(eye, p) * sa + eye * (along * (1.0 - ca));
  }
  float turn = uShear * sin(p.y * 5.0 + uSeed.z);
  float ct = cos(turn);
  float st = sin(turn);
  return vec3(ct * p.x + st * p.z, p.y, ct * p.z - st * p.x);
}

// Wet equator and storm tracks, dry subtropics.
float lfCover(float y) {
  float equator = y / 0.16;
  float dry = (abs(y) - 0.34) / 0.13;
  float track = (abs(y) - 0.68) / 0.2;
  float belts = 0.9 * exp(-equator * equator) + exp(-track * track) - 0.6 * exp(-dry * dry);
  return uCover + 0.16 * belts;
}

float lfCloudLowPlane(vec2 p) {
  p *= 2.1;
  float sum = 0.6 * lfNoise(p).x;
  p = LF_ROT * p + vec2(7.3, 2.9);
  sum += 0.312 * lfNoise(p).x;
  p = LF_ROT * p + vec2(1.7, 8.3);
  return sum + 0.162 * lfNoise(p).x;
}

// Creased octaves read as torn filaments rather than round puffs.
float lfCloudHighPlane(vec2 p) {
  float frequency = 15.0;
  float amplitude = 0.17;
  float sum = 0.0;
  p *= frequency;
  for (int k = 0; k < 3; k++) {
    sum += amplitude * lfFade(frequency) * (0.36 - 1.7 * abs(lfNoise(p).x));
    p = LF_ROT * p + vec2(4.1, 6.7);
    frequency *= 2.02;
    amplitude *= 0.56;
  }
  return sum;
}

vec3 lfStretch(vec3 p) { return vec3(p.x, p.y * 1.7, p.z); }

float lfCloudLow(vec3 p) {
  vec3 side = sign(p);
  vec3 w = lfWeights(p);
  vec3 q = lfStretch(p) + uFlow;
  float sum = 0.0;
  if (w.x > 0.0) sum += w.x * lfCloudLowPlane(lfUvX(q, side));
  if (w.y > 0.0) sum += w.y * lfCloudLowPlane(lfUvY(q, side));
  if (w.z > 0.0) sum += w.z * lfCloudLowPlane(lfUvZ(q, side));
  return sum / max(length(w), 0.5);
}

// Drifts against the large shapes, so the clouds evolve instead of sliding.
float lfCloudHigh(vec3 p) {
  vec3 side = sign(p);
  vec3 w = lfWeights(p);
  vec3 q = lfStretch(p) - 0.4 * uFlow;
  float sum = 0.0;
  if (w.x > 0.0) sum += w.x * lfCloudHighPlane(lfUvX(q, side));
  if (w.y > 0.0) sum += w.y * lfCloudHighPlane(lfUvY(q, side));
  if (w.z > 0.0) sum += w.z * lfCloudHighPlane(lfUvZ(q, side));
  return sum;
}

float lfDensity(float field) { return smoothstep(0.0, 0.42, field); }
`;

const SURFACE_FRAGMENT = /* glsl */ `
${FRAGMENT_HEAD}
${NOISE}
${AIR}
${WEATHER}

uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uLow;
uniform vec3 uMid;
uniform vec3 uHigh;
uniform vec3 uPeak;
uniform float uSea;
uniform float uRelief;
uniform float uCap;
uniform float uBarren;
uniform float uLiquid;
uniform float uCloudAlpha;
uniform vec2 uCloudTurn;
uniform float uSettled;
uniform float uScan;
uniform float uSurvey;

// Exaggerated height of the relief relative to the radius.
const float LF_HEIGHT = 0.055;

// Smooth bend of the coordinates. Cheap, seamless, and below 0.15 in length
// per axis so that it never crosses a triplanar seam.
vec3 lfBend(vec3 n) {
  return 0.095 * sin(n.yzx * 2.9 + uSeed) + 0.04 * sin(n.zxy * 6.1 + uSeed.yzx);
}

vec3 lfContinentPlane(vec2 p) {
  float frequency = 1.35;
  float amplitude = 0.62;
  mat2 turn = mat2(frequency, 0.0, 0.0, frequency);
  vec3 sum = vec3(0.0);
  p *= frequency;
  for (int k = 0; k < 5; k++) {
    vec3 n = lfNoise(p);
    float gain = amplitude * lfFade(frequency);
    sum += gain * vec3(n.x, n.yz * turn);
    p = LF_ROT * p + vec2(11.7, 5.3);
    turn = LF_ROT * turn;
    frequency *= 2.02;
    amplitude *= 0.5;
  }
  return sum;
}

vec4 lfContinent(vec3 p, vec3 w, vec3 side) {
  vec4 sum = vec4(0.0);
  if (w.x > 0.0) { vec3 n = lfContinentPlane(lfUvX(p, side)); sum += w.x * vec4(n.x, 0.0, n.y, n.z); }
  if (w.y > 0.0) { vec3 n = lfContinentPlane(lfUvY(p, side)); sum += w.y * vec4(n.x, n.z, 0.0, n.y); }
  if (w.z > 0.0) { vec3 n = lfContinentPlane(lfUvZ(p, side)); sum += w.z * vec4(n.x, n.y, n.z, 0.0); }
  return sum / max(length(w), 0.5);
}

// Ridged multifractal. x: height, yz: slope, w: height after two octaves,
// which is what the shadow march compares against.
vec4 lfRidgePlane(vec2 p) {
  float frequency = 4.6;
  float amplitude = 0.5;
  float gate = 1.0;
  float broad = 0.0;
  mat2 turn = mat2(frequency, 0.0, 0.0, frequency);
  vec3 sum = vec3(0.0);
  p *= frequency;
  for (int k = 0; k < 5; k++) {
    vec3 n = lfNoise(p);
    float fold = sqrt(n.x * n.x + 0.0025);
    float crest = max(1.0 - 1.7 * fold, 0.0);
    float gain = amplitude * gate * lfFade(frequency);
    sum.x += gain * crest * crest;
    sum.yz -= gain * 3.4 * crest * (n.x / fold) * (n.yz * turn);
    if (k == 1) broad = sum.x;
    gate = clamp(crest * crest * 1.4, 0.0, 1.0);
    p = LF_ROT * p + vec2(3.9, 8.7);
    turn = LF_ROT * turn;
    frequency *= 2.02;
    amplitude *= 0.5;
  }
  return vec4(sum, broad);
}

vec4 lfRidge(vec3 p, vec3 w, vec3 side, out float broad) {
  vec4 sum = vec4(0.0);
  broad = 0.0;
  if (w.x > 0.0) { vec4 n = lfRidgePlane(lfUvX(p, side)); sum += w.x * vec4(n.x, 0.0, n.y, n.z); broad += w.x * n.w; }
  if (w.y > 0.0) { vec4 n = lfRidgePlane(lfUvY(p, side)); sum += w.y * vec4(n.x, n.z, 0.0, n.y); broad += w.y * n.w; }
  if (w.z > 0.0) { vec4 n = lfRidgePlane(lfUvZ(p, side)); sum += w.z * vec4(n.x, n.y, n.z, 0.0); broad += w.z * n.w; }
  return sum;
}

// First two octaves of lfRidgePlane, value only.
float lfRidgeBroadPlane(vec2 p) {
  p *= 4.6;
  float n = lfNoise(p).x;
  float crest = max(1.0 - 1.7 * sqrt(n * n + 0.0025), 0.0);
  crest *= crest;
  float sum = 0.5 * lfFade(4.6) * crest;
  float gate = clamp(crest * 1.4, 0.0, 1.0);
  p = LF_ROT * p + vec2(3.9, 8.7);
  n = lfNoise(p).x;
  crest = max(1.0 - 1.7 * sqrt(n * n + 0.0025), 0.0);
  return sum + 0.25 * gate * lfFade(4.6 * 2.02) * crest * crest;
}

float lfRidgeBroad(vec3 p, vec3 w, vec3 side) {
  float sum = 0.0;
  if (w.x > 0.0) sum += w.x * lfRidgeBroadPlane(lfUvX(p, side));
  if (w.y > 0.0) sum += w.y * lfRidgeBroadPlane(lfUvY(p, side));
  if (w.z > 0.0) sum += w.z * lfRidgeBroadPlane(lfUvZ(p, side));
  return sum;
}

// Short march toward the sun over the broad ridges.
float lfReliefShadow(vec3 q, vec3 n, vec3 w, vec3 side, float broad, float gain, float sunUp) {
  vec3 along = uSun - n * sunUp;
  float level = max(length(along), 0.05);
  along /= level;
  float rise = max(sunUp, 0.0) / level;
  float reach = 0.010;
  float blocked = 0.0;
  for (int k = 0; k < 4; k++) {
    float other = lfRidgeBroad(q + along * reach, w, side);
    float lift = (other - broad) * gain * LF_HEIGHT - reach * rise;
    blocked = max(blocked, lift / (reach * 0.4 + 0.003));
    reach *= 1.85;
  }
  return 1.0 - 0.62 * smoothstep(0.0, 1.0, blocked);
}

// Broad, capped GGX lobe: the sun glitter of a wind-roughened sea.
float lfGlint(vec3 n, vec3 v, float facing, float sunUp, float roughness) {
  vec3 bisector = v + uSun;
  bisector /= max(length(bisector), 1e-3);
  float ndh = clamp(dot(n, bisector), 0.0, 1.0);
  float vdh = clamp(dot(v, bisector), 0.0, 1.0);
  float ndl = max(sunUp, 0.0);
  float a2 = roughness * roughness;
  a2 *= a2;
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  float k = 1.0 - vdh;
  float fresnel = 0.02 + 0.98 * k * k * k * k * k;
  return min(a2 / (PI * d * d) * 0.5 / (facing + ndl + 0.1) * fresnel * ndl, 0.9);
}

#if LF_CLIMATE == 2
// Fractures of constant width, from the distance to a noise zero crossing.
float lfCrack(vec3 q, vec3 w, vec3 side, float frequency, float width) {
  vec4 n = lfTri(q * frequency, w, side);
  float away = abs(n.x) / (frequency * max(length(n.yzw), 0.15));
  float soft = max(width, lfPx);
  return (1.0 - smoothstep(soft * 0.4, soft * 1.5, away)) * min(width / soft, 1.0);
}
#endif

// One settlement at most per cell, kept clear of the cell border.
float lfTownPlane(vec2 p, float frequency) {
  p *= frequency;
  vec2 i = floor(p);
  vec3 h = fract(i.xyx * vec3(0.1031, 0.1030, 0.0973));
  h += dot(h, h.yxz + 33.33);
  h = fract((h.xxy + h.yzz) * h.zyx);
  vec2 away = p - i - (0.3 + 0.4 * h.xy);
  float radius = mix(0.11, 0.28, h.z * h.z);
  float glow = max(1.0 - dot(away, away) / (radius * radius), 0.0);
  return glow * glow * h.z * lfFade(frequency);
}

float lfTowns(vec3 p, vec3 w, vec3 side, float frequency) {
  float sum = 0.0;
  if (w.x > 0.0) sum += w.x * lfTownPlane(lfUvX(p, side), frequency);
  if (w.y > 0.0) sum += w.y * lfTownPlane(lfUvY(p, side), frequency);
  if (w.z > 0.0) sum += w.z * lfTownPlane(lfUvZ(p, side), frequency);
  return sum;
}

void main() {
  vec3 n = normalize(vPos);
  vec3 v = normalize(vCam - n);
  float facing = clamp(dot(n, v), 0.0, 1.0);
  float sunUp = dot(n, uSun);
  float latitude = abs(n.y);
  lfPx = clamp(length(fwidth(n)) * 0.7, 1e-4, 0.25);

  // Relief ------------------------------------------------------------------
  vec3 w = lfWeights(n);
  vec3 side = sign(n);
  vec3 q = n + lfBend(n);
  vec4 land = lfContinent(q, w, side);
  vec4 mottle = lfTri(q * 3.1, w, side);
  float level = land.x - uSea;
  vec3 climb = land.yzw;
  float edge = 0.003 + 0.5 * lfPx * length(climb);
  float shore = smoothstep(-edge, edge, level);
  float inland = smoothstep(0.02, 0.28, level);

  vec4 ridge = vec4(0.0);
  float broad = 0.0;
  if (inland > 0.0) ridge = lfRidge(q, w, side, broad);

#if LF_CLIMATE == 1
  // Terraces: flat mesa tops separated by scarps. Monotonic, so shorelines
  // and drainage stay consistent.
  float steps = 9.0 * PI2;
  float bite = 0.85 * (1.0 - smoothstep(0.25, 0.9, lfPx * length(climb) * 9.0));
  float cycle = level * steps;
  level += bite * sin(cycle) / steps;
  climb *= 1.6 * (1.0 + bite * cos(cycle));
#endif

  float gain = inland * uRelief;
  float height = level + ridge.x * gain;
  climb += ridge.yzw * gain;
  climb -= n * dot(climb, n);
  vec3 tilt = climb * LF_HEIGHT * shore;
  float steep = length(tilt);
  vec3 bumped = normalize(n - tilt / (1.0 + 0.6 * steep));

  // Materials ---------------------------------------------------------------
  float dryBelt = (latitude - 0.40) / 0.17;
  float arid = clamp(0.75 * exp(-dryBelt * dryBelt) + 0.8 * mottle.x + uBarren, 0.0, 1.0);
  vec3 ground = mix(uLow, uMid, arid);
  ground = mix(ground, uHigh, smoothstep(0.24, 0.55, abs(height)));
  ground = mix(ground, uHigh * 0.85, 0.4 * smoothstep(0.12, 0.5, steep));
  ground *= clamp(1.0 + 0.3 * mottle.x + 0.25 * (ridge.x - 0.3) * inland, 0.5, 1.5);

  float depth = 1.0 - exp(-max(-level, 0.0) * 12.0);
  vec3 water = mix(uShallow, uDeep, depth);
  float ice = 0.0;

#if LF_CLIMATE == 1
  float strata = sin(height * 64.0 + mottle.x * 2.0);
  strata *= 1.0 - smoothstep(0.4, 1.6, lfPx * length(climb) * 64.0);
  ground = mix(ground, uPeak, 0.2 + 0.16 * strata);
  ground *= 1.0 - 0.38 * smoothstep(0.35, 0.8, ridge.x) * inland;
#endif

#if LF_CLIMATE == 3
  float deposit = smoothstep(-0.05, 0.42, mottle.x + 0.3 * ridge.x - 0.08);
  ground = mix(ground, uPeak, 0.34 * deposit);
  float eddy = lfTri(q * 1.9 + mottle.yzw * 0.11, w, side).x;
  water = mix(water, uMid * 0.62, 0.5 * smoothstep(-0.12, 0.42, eddy));
#endif

#if LF_CLIMATE == 0 || LF_CLIMATE == 2
  float snowLine = mix(0.60, 0.14, smoothstep(0.3, 0.9, latitude));
  float snow = smoothstep(0.0, 0.12, height - snowLine) * (1.0 - 0.5 * smoothstep(0.2, 0.7, steep));
  ground = mix(ground, uPeak, 0.9 * snow);
  ice = smoothstep(uCap, uCap + 0.1, latitude + 0.13 * mottle.x + 0.1 * level);
#endif

  vec3 albedo = mix(water, ground, shore);
  albedo = mix(albedo, uPeak * (0.88 + 0.12 * shore + 0.12 * mottle.x), 0.93 * ice);

#if LF_CLIMATE == 2
  if (ice > 0.0) {
    float cracks = lfCrack(q, w, side, 2.7, 0.0075);
    cracks = max(cracks, 0.75 * lfCrack(q + 0.31, w, side, 6.3, 0.0045));
    cracks *= ice * (1.0 - 0.75 * inland);
    albedo = mix(albedo, mix(uDeep, uShallow, 0.35), 0.78 * cracks);
  }
#endif

  // Light -------------------------------------------------------------------
  float day = smoothstep(-0.09, 0.15, sunUp);
  float shade = 1.0;
  if (inland > 0.01 && sunUp > -0.09) {
    shade = lfReliefShadow(q, n, w, side, broad, gain, sunUp);
  }
  float overcast = 0.0;
  if (sunUp > -0.09) {
    vec3 deck = normalize(n + uSun * (0.014 / max(sunUp, 0.2)));
    deck = vec3(
      uCloudTurn.x * deck.x + uCloudTurn.y * deck.z,
      deck.y,
      uCloudTurn.x * deck.z - uCloudTurn.y * deck.x
    );
    overcast = uCloudAlpha * lfDensity(lfCloudLow(lfWeather(deck)) + lfCover(deck.y));
  }
  float direct = max(dot(bumped, uSun), 0.0) * day * shade * (1.0 - 0.5 * overcast);
  vec3 sunlight = lfSunlight(sunUp);
  vec3 color = albedo * sunlight * (1.9 * direct);
  color += albedo * uHaze * (0.16 * smoothstep(-0.2, 0.35, sunUp));
  color += albedo * vec3(0.010, 0.014, 0.021);

  float open = (1.0 - shore) * (1.0 - ice) * uLiquid;
  if (open > 0.0) {
    float roughness = clamp(0.40 + 0.12 * mottle.x, 0.32, 0.5);
    float glint = lfGlint(n, v, facing, sunUp, roughness);
    color += sunlight * (2.6 * open * day * (1.0 - 0.8 * overcast) * glint);
  }

  float night = 1.0 - smoothstep(-0.17, 0.03, sunUp);
  if (uSettled > 0.5 && night > 0.0 && shore > 0.0) {
    float region = smoothstep(-0.12, 0.34, mottle.x) * exp(-max(level, 0.0) * 6.0);
    region *= shore * (1.0 - ice) * (1.0 - smoothstep(0.2, 0.55, ridge.x * inland));
    float towns = lfTowns(q, w, side, 21.0) + 0.7 * lfTowns(q, w, side, 47.0);
    color += vec3(1.0, 0.60, 0.24) * (night * region * (1.1 * towns + 0.035));
  }

  // Air and survey ----------------------------------------------------------
  vec4 air = lfAir(n, v);
  color = mix(color, air.rgb, lfAirAmount(facing) * air.a);

  if (uSurvey > 0.0) {
    float behind = uScan - n.y;
    float band = behind > 0.0 ? exp(-behind / 0.2) : exp(-behind * behind * 900.0);
    float rung = height * 14.0;
    float grain = max(lfPx * length(climb) * 14.0, 1e-3);
    float away = abs(fract(rung) - 0.5);
    float contour = 1.0 - smoothstep(grain * 0.5, grain * 1.5, away);
    contour *= (1.0 - smoothstep(0.12, 0.34, grain)) * shore;
    float reveal = uSurvey * band * smoothstep(0.12, 0.5, facing);
    color += vec3(0.36, 0.60, 0.62) * (reveal * (0.045 + 0.17 * contour));
  }

  gl_FragColor = vec4(lfShoulder(color), 1.0);
${FRAGMENT_OUTPUT}
}
`;

const CLOUD_FRAGMENT = /* glsl */ `
${FRAGMENT_HEAD}
${NOISE}
${AIR}
${WEATHER}

uniform vec3 uCloudColor;
uniform vec3 uMid;
uniform float uCloudAlpha;

void main() {
  vec3 n = normalize(vPos);
  vec3 v = normalize(vCam - n);
  float facing = clamp(dot(n, v), 0.0, 1.0);
  float sunUp = dot(n, uSun);
  lfPx = clamp(length(fwidth(n)) * 0.7, 1e-4, 0.25);

  vec3 p = lfWeather(n);
  float low = lfCloudLow(p);
  float high = lfCloudHigh(p);
  float density = lfDensity(low + high + lfCover(n.y));

  // The deck dissolves before the silhouette, leaving the limb to the air.
  float alpha = density * uCloudAlpha * smoothstep(0.03, 0.36, facing);
  if (alpha < 0.002) discard;

  // Sunward difference of density gives the clouds a lit and a shaded flank.
  float sunward = lfCloudLow(lfWeather(normalize(n + uSun * 0.04)));
  float flank = clamp(0.55 + 1.7 * (low - sunward) + 0.6 * high, 0.0, 1.0);
  float day = smoothstep(-0.12, 0.2, sunUp);

  vec3 body = uCloudColor;
#if LF_CLIMATE == 3
  body = mix(body, uMid, 0.55 * smoothstep(-0.05, 0.4, 0.2 - low));
#endif
  vec3 color = body * lfSunlight(sunUp) * (day * (0.3 + 0.75 * max(sunUp, 0.0)) * mix(0.62, 1.08, flank));
  color += body * uHaze * (0.12 * day);
  color += body * vec3(0.006, 0.008, 0.012);

  vec4 air = lfAir(n, v);
  color = mix(color, air.rgb, lfAirAmount(facing) * air.a);

  gl_FragColor = vec4(lfShoulder(color), lfThinAlpha(alpha * mix(0.55, 1.0, day)));
${FRAGMENT_OUTPUT}
}
`;

/** Limb glow from the closest approach of the view ray, not from the mesh. */
const AIR_FRAGMENT = /* glsl */ `
${FRAGMENT_HEAD}
${AIR}

uniform float uScaleHeight;
uniform float uShell;

void main() {
  vec3 ray = normalize(vPos - vCam);
  float ahead = -dot(vCam, ray);
  vec3 nearest = vCam + ray * ahead;
  float miss = length(nearest);
  float altitude = max(miss * uShell - 1.0, 0.0);
  float thin = 1.0 - smoothstep(0.0, 1.0, altitude / (uShell - 1.0));
  vec4 air = lfAir(nearest / max(miss, 1e-3), -ray);
  float alpha = LF_LIMB * uAir * exp(-altitude / uScaleHeight) * thin * air.a * step(0.0, ahead);

  gl_FragColor = vec4(lfShoulder(air.rgb), lfThinAlpha(alpha));
${FRAGMENT_OUTPUT}
}
`;

/** Curved veil trailing along the survey orbit. Every edge fades to zero. */
const VEIL_FRAGMENT = /* glsl */ `
${FRAGMENT_HEAD}
${NOISE}
${AIR}

uniform vec3 uFlow;

void main() {
  vec3 up = normalize(vPos);
  vec3 v = normalize(vCam - vPos);
  float across = vSheet.y * 2.0 - 1.0;
  float body = 1.0 - across * across;
  body *= body * smoothstep(0.0, 0.4, vSheet.x) * (1.0 - smoothstep(0.5, 1.0, vSheet.x));

  vec2 thread = vec2(vSheet.x * 4.0, across * 2.6) + uSeed.xy + 3.0 * uFlow.xz;
  float wisps = lfNoise(thread).x + 0.5 * lfNoise(LF_ROT * thread + 3.7).x;
  wisps = smoothstep(-0.45, 0.6, wisps);

  // Fading edge-on views prevents a bright line where the sheet folds over.
  float open = smoothstep(0.06, 0.55, abs(dot(up, v)));

  // Soft cylindrical shadow of the planet.
  float along = dot(vPos, uSun);
  float offAxis = length(vPos - uSun * along);
  float eclipse = (1.0 - smoothstep(-0.25, 0.1, along)) * (1.0 - smoothstep(0.88, 1.06, offAxis));

  float alpha = 0.24 * uAir * body * wisps * open * (1.0 - 0.92 * eclipse);
  vec3 color = mix(uHaze, vec3(0.42, 0.62, 0.64), 0.4) * 0.8;

  gl_FragColor = vec4(lfShoulder(color), lfThinAlpha(alpha));
${FRAGMENT_OUTPUT}
}
`;

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

/** From upper left and slightly behind the viewer: about two thirds lit. */
const SUN_DIRECTION = new THREE.Vector3(-0.72, 0.42, 0.55).normalize();

function uniform<T>(value: T): { value: T } {
  return { value };
}

/** Builds the survey of one world, posed at time zero and unsettled. */
export function makeLandfall(seed: number, climate: LandfallClimate, grade: LandfallGrade): Landfall {
  const traits = landfallTraits(seed, climate, grade);
  const profile = CLIMATES[traits.climate];
  const defines = { LF_CLIMATE: profile.variant };

  // Uniform holders that appear in several materials are shared on purpose:
  // one write updates every layer.
  const uSeed = uniform(new THREE.Vector3(...traits.offset));
  const uHaze = uniform(new THREE.Color(profile.haze));
  const uAir = uniform(traits.air);
  const uMid = uniform(new THREE.Color(profile.mid));
  const uCloudAlpha = uniform(profile.cloudAlpha);
  const uFlow = uniform(new THREE.Vector3());
  const weather = {
    uStorms: uniform(
      traits.storms.map((storm) => new THREE.Vector4(storm.x, storm.y, storm.z, storm.twist)),
    ),
    uStormTight: uniform(profile.stormTight),
    uShear: uniform(profile.shear),
    uCover: uniform(traits.cover),
    uFlow,
  };

  // The sun lives in the space of each mesh, so it is never shared.
  const surfaceSun = uniform(new THREE.Vector3());
  const cloudSun = uniform(new THREE.Vector3());
  const veilSun = uniform(new THREE.Vector3());
  const airSun = uniform(SUN_DIRECTION.clone());

  const uCloudTurn = uniform(new THREE.Vector2(1, 0));
  const uSettled = uniform(0);
  const uScan = uniform(0);
  const uSurvey = uniform(0);

  const surfaceMaterial = new THREE.ShaderMaterial({
    name: 'landfall-surface',
    defines: { ...defines },
    uniforms: {
      ...weather,
      uSeed,
      uHaze,
      uAir,
      uMid,
      uCloudAlpha,
      uCloudTurn,
      uSettled,
      uScan,
      uSurvey,
      uSun: surfaceSun,
      uDeep: uniform(new THREE.Color(profile.deep)),
      uShallow: uniform(new THREE.Color(profile.shallow)),
      uLow: uniform(new THREE.Color(profile.low)),
      uHigh: uniform(new THREE.Color(profile.high)),
      uPeak: uniform(new THREE.Color(profile.peak)),
      uSea: uniform(traits.sea),
      uRelief: uniform(traits.relief),
      uCap: uniform(profile.cap),
      uBarren: uniform(traits.barren),
      uLiquid: uniform(profile.liquid),
    },
    vertexShader: VERTEX,
    fragmentShader: SURFACE_FRAGMENT,
    dithering: true,
  });

  const airMaterial = new THREE.ShaderMaterial({
    name: 'landfall-air',
    uniforms: {
      uSun: airSun,
      uHaze,
      uAir,
      uScaleHeight: uniform(profile.scaleHeight),
      uShell: uniform(AIR_RADIUS),
    },
    vertexShader: VERTEX,
    fragmentShader: AIR_FRAGMENT,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    dithering: true,
  });

  const cloudMaterial = new THREE.ShaderMaterial({
    name: 'landfall-clouds',
    defines: { ...defines },
    uniforms: {
      ...weather,
      uSeed,
      uHaze,
      uAir,
      uMid,
      uCloudAlpha,
      uSun: cloudSun,
      uCloudColor: uniform(new THREE.Color(profile.cloud)),
    },
    vertexShader: VERTEX,
    fragmentShader: CLOUD_FRAGMENT,
    transparent: true,
    depthWrite: false,
    dithering: true,
  });

  const veilMaterial = new THREE.ShaderMaterial({
    name: 'landfall-veil',
    uniforms: { uSeed, uHaze, uAir, uFlow, uSun: veilSun },
    vertexShader: VERTEX,
    fragmentShader: VEIL_FRAGMENT,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    dithering: true,
  });
  // Both faces share one soft layer, so a second pass would only add cost.
  veilMaterial.forceSinglePass = true;

  // One sphere serves three layers through uniform scaling.
  const globeGeometry = new THREE.SphereGeometry(1, 128, 80);
  const veilGeometry = new THREE.SphereGeometry(
    LANDFALL_BOUNDS_RADIUS,
    72,
    10,
    0,
    2.5,
    Math.PI / 2 - 0.2,
    0.4,
  );

  const surface = new THREE.Mesh(globeGeometry, surfaceMaterial);
  surface.name = 'landfall-surface';

  const air = new THREE.Mesh(globeGeometry, airMaterial);
  air.name = 'landfall-air';
  air.scale.setScalar(AIR_RADIUS);
  air.renderOrder = 1;

  const clouds = new THREE.Mesh(globeGeometry, cloudMaterial);
  clouds.name = 'landfall-clouds';
  clouds.scale.setScalar(CLOUD_RADIUS);
  clouds.renderOrder = 2;

  const veil = new THREE.Mesh(veilGeometry, veilMaterial);
  veil.name = 'landfall-veil';
  veil.renderOrder = 3;

  const root = new THREE.Group();
  root.name = 'landfall';
  root.add(surface, air, clouds, veil);

  const frame = createLandfallFrame();
  const inverse = new THREE.Quaternion();
  let disposed = false;

  const aimSun = (mesh: THREE.Object3D, target: THREE.Vector3): void => {
    target.copy(SUN_DIRECTION).applyQuaternion(inverse.copy(mesh.quaternion).conjugate());
  };

  const sample = (seconds: number, settled: boolean, reduced: boolean): void => {
    if (disposed) return;
    landfallFrame(seconds, settled, reduced, frame);

    orbitOrientation(traits.axisNode, traits.axisTilt, frame.spin, surface.quaternion);
    orbitOrientation(traits.axisNode, traits.axisTilt, frame.cloudSpin, clouds.quaternion);
    orbitOrientation(traits.orbitNode, traits.orbitInclination, frame.orbit, veil.quaternion);
    aimSun(surface, surfaceSun.value);
    aimSun(clouds, cloudSun.value);
    aimSun(veil, veilSun.value);

    const turn = frame.spin - frame.cloudSpin;
    uCloudTurn.value.set(Math.cos(turn), Math.sin(turn));
    uFlow.value.set(frame.flowX, frame.flowY, frame.flowZ);
    uSettled.value = settled ? 1 : 0;
    uScan.value = frame.scan;
    uSurvey.value = frame.survey;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    // Detach first: rendering a disposed mesh would silently upload it again.
    root.removeFromParent();
    root.clear();
    globeGeometry.dispose();
    veilGeometry.dispose();
    surfaceMaterial.dispose();
    airMaterial.dispose();
    cloudMaterial.dispose();
    veilMaterial.dispose();
  };

  sample(0, false, false);
  return { root, sample, dispose };
}
