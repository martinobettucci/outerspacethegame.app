/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O4-1 | docs/OVERHAUL.md §O4.1 | docs/COMBAT.md §10 | docs/ANIMATION.md §6 | docs/DESIGN_SYSTEM_APP.md §14.51 | docs/MANUAL_PLAN.md §10.29 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Quaternion,
  ShaderMaterial,
  Sphere,
  TorusGeometry,
  Vector3,
  Vector4,
} from 'three';

/*
 * Pressure venting from a ruptured pipe, on a one-metre tile. Y is up, units are metres.
 *
 * Every particle is a pure function of (seed, index, absolute time, severity). Nothing is
 * integrated from frame to frame, so seeking, pausing and frame drops cannot change the result.
 * The samplers are exported to make that contract testable without a renderer.
 */

// ---------------------------------------------------------------------------------------------
// Public contract
// ---------------------------------------------------------------------------------------------

export interface SteamRupture {
  /** Add to the scene. The outlet is the local origin; the deck lies at `RUPTURE_DECK_Y`. */
  readonly root: Group;
  /**
   * @param seconds absolute simulation time
   * @param severity 0 (entirely hidden) to 1 (full breach); clamped, NaN counts as 0
   * @param reducedMotion shows a fixed pose that ignores `seconds` and has no sparks
   */
  update(seconds: number, severity: number, reducedMotion: boolean, wind?: Vector3): void;
  /** Releases GPU resources and detaches `root`. Idempotent; later updates are ignored. */
  dispose(): void;
}

/** Height of the supporting surface relative to the outlet. */
export const RUPTURE_DECK_Y = -0.11;

/** Local volume that contains everything visible. */
export const RUPTURE_BOUNDS = {
  halfTile: 0.5,
  minY: RUPTURE_DECK_Y,
  maxY: 0.9,
} as const;

/** Absolute time sampled for the reduced-motion pose. */
export const RUPTURE_POSE_SECONDS = 7.3;

export const JET_PUFFS = 26;
export const TAIL_PUFFS = 20;
export const DROPLET_COUNT = 12;
export const SPARK_COUNT = 10;

export const JET_PUFF_LIFE = 2;
export const TAIL_PUFF_LIFE = 4.2;
export const DROPLET_PERIOD = 2.4;
export const SPARK_WINDOW = 1.9;
export const SPARK_BURST = 0.26;

// ---------------------------------------------------------------------------------------------
// Internal tuning
// ---------------------------------------------------------------------------------------------

const MAX_JETS = 3;
const TAU = Math.PI * 2;
/** Low-gravity world: falls stay readable at strategy-camera distance. */
const GRAVITY = 3.4;
const JET_DRAG = 3.6;
const MIN_OPACITY = 0.002;
const MIN_DROPLET_SIZE = 1e-4;
/** Fraction of a spark window in which a burst may start; the rest guarantees a dark gap. */
const SPARK_START_RANGE = 0.55;
const PIPE_RADIUS = 0.055;

/** End of the severed conduit, where the sparks originate. */
const SPARK_ORIGIN = new Vector3(-0.05, -0.085, 0.11);
/** Direction towards the key light, in the local frame of the root. */
const LIGHT = new Vector3(-0.42, 0.82, 0.36).normalize();

/** Salts keep the random streams independent from one another. */
const SALT = {
  jetCount: 1,
  jetAzimuth: 2,
  jetElevation: 3,
  jetReach: 4,
  jetPulse: 5,
  windSide: 6,
  windAngle: 7,
  puffPhase: 8,
  puffSide: 9,
  puffLift: 10,
  puffGrain: 11,
  puffSize: 12,
  dropPhase: 13,
  dropLane: 14,
  dropRadius: 15,
  dropHeight: 16,
  dropSpeed: 17,
  dropRise: 18,
  dropSize: 19,
  burstStart: 20,
  burstGate: 21,
  sparkDelay: 22,
  sparkLife: 23,
  sparkAzimuth: 24,
  sparkElevation: 25,
  sparkSpeed: 26,
  tear: 27,
  flare: 28,
  film: 29,
} as const;

// ---------------------------------------------------------------------------------------------
// Deterministic helpers
// ---------------------------------------------------------------------------------------------

function clamp01(value: number): number {
  return value > 0 ? Math.min(value, 1) : 0;
}

/** Folds any number, including fractional seeds, into 32 bits. */
function normaliseSeed(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  const whole = Math.floor(seed);
  const fraction = Math.floor((seed - whole) * 4294967296);
  return (Math.imul(whole, 0x9e3779b1) ^ fraction) | 0;
}

function hash01(seed: number, salt: number, index: number, cycle = 0): number {
  let h = Math.imul((seed ^ salt) + 0x6d2b79f5, 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul((h ^ index) + 0x3c6ef372, 0x85ebca77);
  h ^= h >>> 13;
  h = Math.imul((h ^ cycle) + 0x1b873593, 0xc2b2ae3d);
  h ^= h >>> 16;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

function between(min: number, max: number, unit: number): number {
  return min + (max - min) * unit;
}

/** Leaves small values almost untouched and never exceeds `limit`. */
function confine(value: number, limit: number): number {
  return limit * Math.tanh(value / limit);
}

/** Particles join one after another as severity rises, each fading in continuously. */
function activation(index: number, severity: number): number {
  const threshold = ((index * 0.618034) % 1) * 0.7;
  return clamp01((severity - threshold) / 0.15);
}

// ---------------------------------------------------------------------------------------------
// Layout and samplers
// ---------------------------------------------------------------------------------------------

export interface JetLayout {
  readonly azimuth: number;
  readonly origin: Vector3;
  readonly direction: Vector3;
  readonly side: Vector3;
  readonly lift: Vector3;
  /** Distance at which drag stops the jet, at full severity. */
  readonly reach: number;
  readonly pulseRate: number;
  readonly pulsePhase: number;
}

export interface RuptureLayout {
  readonly seed: number;
  /** Two or three jets, ordered by azimuth. */
  readonly jets: readonly JetLayout[];
  readonly wind: Vector3;
  /** Jet puffs come first, followed by the drift tail. */
  readonly jetPuffCount: number;
  readonly vapourCount: number;
}

export function describeRupture(seed: number): RuptureLayout {
  const key = normaliseSeed(seed);
  const jetCount = hash01(key, SALT.jetCount, 0) < 0.4 ? 2 : MAX_JETS;
  const jets: JetLayout[] = [];

  for (let index = 0; index < jetCount; index += 1) {
    const slot = (index / (jetCount - 1)) * 2 - 1;
    const azimuth = slot * 0.85 + between(-0.08, 0.08, hash01(key, SALT.jetAzimuth, index));
    const elevation =
      0.95 - 0.12 * Math.abs(slot) + between(-0.08, 0.08, hash01(key, SALT.jetElevation, index));
    const ca = Math.cos(azimuth);
    const sa = Math.sin(azimuth);
    const ce = Math.cos(elevation);
    const se = Math.sin(elevation);
    const pulse = hash01(key, SALT.jetPulse, index);
    jets.push({
      azimuth,
      origin: new Vector3(0, 0.01, slot * 0.022),
      direction: new Vector3(ce * ca, se, ce * sa),
      side: new Vector3(-sa, 0, ca),
      lift: new Vector3(-se * ca, ce, -se * sa),
      reach: between(0.34, 0.42, hash01(key, SALT.jetReach, index)),
      pulseRate: 2.1 + index * 0.55 + pulse * 0.4,
      pulsePhase: pulse * TAU,
    });
  }

  // A crosswind keeps the tail clear of the pipe and gives it the most room on the tile.
  const windSide = hash01(key, SALT.windSide, 0) < 0.5 ? -1 : 1;
  const windAngle = between(0.15, 0.55, hash01(key, SALT.windAngle, 0));
  const jetPuffCount = jetCount * JET_PUFFS;

  return {
    seed: key,
    jets,
    wind: new Vector3(Math.sin(windAngle), 0, windSide * Math.cos(windAngle)),
    jetPuffCount,
    vapourCount: jetPuffCount + TAIL_PUFFS,
  };
}

export interface VapourSample {
  jet: number;
  tail: boolean;
  cycle: number;
  /** Fraction of the lifetime already elapsed, in [0, 1). */
  age: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  /** Extra length along the flow, as a fraction of the radius. */
  stretch: number;
  flowX: number;
  flowY: number;
  flowZ: number;
  opacity: number;
  /** 1 at the outlet, tending to 0 as the vapour cools. */
  heat: number;
  /** Shadow cast on the vapour by the pipe mouth. */
  occlusion: number;
  grain: number;
}

export function createVapourSample(): VapourSample {
  return {
    jet: 0,
    tail: false,
    cycle: 0,
    age: 0,
    x: 0,
    y: 0,
    z: 0,
    radius: 0,
    stretch: 0,
    flowX: 0,
    flowY: 0,
    flowZ: 0,
    opacity: 0,
    heat: 0,
    occlusion: 0,
    grain: 0,
  };
}

/** Writes the state of one vapour puff into `out` and returns it. */
export function sampleVapour(
  layout: RuptureLayout,
  index: number,
  seconds: number,
  severity: number,
  out: VapourSample,
  breeze?: Vector3,
): VapourSample {
  const { seed, jets, jetPuffCount } = layout;
  const wind = breeze ?? layout.wind;
  const tail = index >= jetPuffCount;
  const local = tail ? index - jetPuffCount : index;
  const jetIndex = local % jets.length;
  const jet = jets[jetIndex];
  if (jet === undefined) throw new RangeError(`No vapour puff at index ${index}`);

  const slots = tail ? TAIL_PUFFS : JET_PUFFS;
  const slot = tail ? local : Math.floor(local / jets.length);
  const life = tail ? TAIL_PUFF_LIFE : JET_PUFF_LIFE;
  const phase = (slot + 0.6 * hash01(seed, SALT.puffPhase, index)) / slots;
  const turn = seconds / life + phase;
  const cycle = Math.floor(turn);
  const age = turn - cycle;
  const elapsed = age * life;

  const sideways = hash01(seed, SALT.puffSide, index, cycle) * 2 - 1;
  const upwards = hash01(seed, SALT.puffLift, index, cycle) * 2 - 1;
  const grain = hash01(seed, SALT.puffGrain, index, cycle);
  const sizeJitter = between(0.9, 1.1, hash01(seed, SALT.puffSize, index, cycle));
  // Pressure at the moment of emission: a puff keeps the strength it was born with.
  const pulse =
    0.82 + 0.18 * Math.sin((seconds - elapsed) * jet.pulseRate + jet.pulsePhase);
  const reach = jet.reach * (0.55 + 0.45 * severity) * (0.9 + 0.1 * pulse);
  const swirl = 0.018 * age * Math.sin(elapsed * 2.4 + grain * TAU);

  let distance: number;
  let rise: number;
  let drift: number;
  let radius: number;
  let stretch: number;
  let opacity: number;
  let heat: number;

  if (tail) {
    distance = reach * 0.75;
    rise = 0.04 + 0.035 * elapsed;
    drift = 0.085 * elapsed;
    radius = (0.07 + 0.022 * elapsed) * sizeJitter;
    stretch = 0.25 * (1 - age);
    opacity =
      0.2 * MathUtils.smoothstep(age, 0, 0.25) * (1 - MathUtils.smoothstep(age, 0.45, 1));
    heat = 0.25 * Math.exp(-0.6 * elapsed);
  } else {
    distance = reach * (1 - Math.exp(-JET_DRAG * elapsed));
    rise = (0.06 * elapsed * elapsed) / (1 + 0.8 * elapsed);
    // The puff gradually takes on the wind speed as its own momentum is lost.
    drift = 0.11 * (elapsed - (1 - Math.exp(-2 * elapsed)) / 2);
    radius = (0.016 + 0.17 * distance + 0.025 * elapsed) * sizeJitter;
    stretch = 1.6 * Math.exp(-5 * elapsed);
    opacity =
      0.42 *
      MathUtils.smoothstep(age, 0, 0.06) *
      (1 - MathUtils.smoothstep(age, 0.45, 1)) *
      (1 - 0.35 * age);
    heat = Math.exp(-1.8 * elapsed);
  }

  if (breeze) {
    // At the mouth the pressurised jet still points along the pipe.
    // Once it slows, the crosswind takes its buoyant, spreading tail.
    rise *= 1 - .78 * Math.min(1, breeze.length()) * (tail ? 1 : age);
    drift *= tail ? 2.45 : 1.65;
  }
  const sideOffset = distance * 0.15 * sideways + swirl;
  const liftOffset = distance * 0.15 * upwards;
  const limit = RUPTURE_BOUNDS.halfTile - radius * (1 + stretch);
  const { origin, direction, side, lift } = jet;
  const flow = tail ? wind : direction;

  out.jet = jetIndex;
  out.tail = tail;
  out.cycle = cycle;
  out.age = age;
  out.x = confine(
    origin.x + direction.x * distance + side.x * sideOffset + lift.x * liftOffset + wind.x * drift,
    limit,
  );
  out.y = origin.y + direction.y * distance + lift.y * liftOffset + rise;
  out.z = confine(
    origin.z + direction.z * distance + side.z * sideOffset + lift.z * liftOffset + wind.z * drift,
    limit,
  );
  out.radius = radius;
  out.stretch = stretch;
  out.flowX = flow.x * stretch;
  out.flowY = flow.y * stretch;
  out.flowZ = flow.z * stretch;
  out.opacity = opacity * pulse * (0.6 + 0.4 * severity) * activation(index, severity);
  out.heat = heat;
  out.occlusion = tail ? 0 : 0.65 * Math.exp(-9 * elapsed);
  out.grain = grain;
  return out;
}

export interface DropletSample {
  x: number;
  y: number;
  z: number;
  /** Zero while the droplet does not exist. */
  size: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  /** 0 in flight, 1 once flattened on the deck. */
  settled: number;
}

export function createDropletSample(): DropletSample {
  return { x: 0, y: 0, z: 0, size: 0, velocityX: 0, velocityY: 0, velocityZ: 0, settled: 0 };
}

/**
 * Condensation beads. Each one owns an angular lane on one side of the pipe, wide enough that
 * two beads can never touch.
 */
export function sampleDroplet(
  layout: RuptureLayout,
  index: number,
  seconds: number,
  severity: number,
  out: DropletSample,
): DropletSample {
  const { seed } = layout;
  const phase =
    (((index * 5) % DROPLET_COUNT) + 0.5 * hash01(seed, SALT.dropPhase, index)) / DROPLET_COUNT;
  const turn = seconds / DROPLET_PERIOD + phase;
  const cycle = Math.floor(turn);
  const elapsed = (turn - cycle) * DROPLET_PERIOD;

  const lanes = DROPLET_COUNT / 2;
  const sign = index < lanes ? 1 : -1;
  const jitter = 0.15 * (hash01(seed, SALT.dropLane, index, cycle) * 2 - 1);
  const azimuth = sign * (0.32 + (((index % lanes) + 0.5 + jitter) * 1.1) / lanes);
  const startRadius = between(0.14, 0.18, hash01(seed, SALT.dropRadius, index, cycle));
  const startY = between(0.16, 0.24, hash01(seed, SALT.dropHeight, index, cycle));
  const outward = between(0.2, 0.3, hash01(seed, SALT.dropSpeed, index, cycle));
  const upward = between(0.1, 0.3, hash01(seed, SALT.dropRise, index, cycle));
  const fullSize =
    between(0.005, 0.0085, hash01(seed, SALT.dropSize, index, cycle)) *
    activation(index, severity);

  const fall = startY - (RUPTURE_DECK_Y + fullSize);
  const landing = (upward + Math.sqrt(upward * upward + 2 * GRAVITY * fall)) / GRAVITY;
  const flight = Math.min(elapsed, landing);
  const settled = MathUtils.smoothstep(elapsed, landing, landing + 0.06);
  const size =
    fullSize *
    MathUtils.smoothstep(elapsed, 0, 0.1) *
    (1 - MathUtils.smoothstep(elapsed, landing + 0.15, landing + 0.9));
  const distance = startRadius + outward * flight;

  out.x = Math.cos(azimuth) * distance;
  out.z = Math.sin(azimuth) * distance;
  out.y =
    elapsed < landing
      ? startY + upward * flight - 0.5 * GRAVITY * flight * flight
      : RUPTURE_DECK_Y + size * (1 - 0.6 * settled);
  out.size = size;
  out.velocityX = Math.cos(azimuth) * outward;
  out.velocityY = upward - GRAVITY * flight;
  out.velocityZ = Math.sin(azimuth) * outward;
  out.settled = settled;
  return out;
}

interface SparkBurst {
  window: number;
  elapsed: number;
  strength: number;
}

/** At most one burst per window, separated by a dark gap, hence far below three flashes a second. */
function locateBurst(seed: number, seconds: number, severity: number, out: SparkBurst): SparkBurst {
  const window = Math.floor(seconds / SPARK_WINDOW);
  const start = hash01(seed, SALT.burstStart, 0, window) * SPARK_START_RANGE * SPARK_WINDOW;
  const elapsed = seconds - window * SPARK_WINDOW - start;
  const gate = hash01(seed, SALT.burstGate, 0, window);
  const active = elapsed >= 0 && elapsed < SPARK_BURST;
  out.window = window;
  out.elapsed = elapsed;
  out.strength = active
    ? clamp01((severity * 1.2 + 0.25 - gate) / 0.1) * clamp01(severity / 0.1)
    : 0;
  return out;
}

/** Light emitted by the current burst, from 0 (dark) to 1. */
export function sampleSparkFlash(layout: RuptureLayout, seconds: number, severity: number): number {
  const burst = locateBurst(layout.seed, seconds, severity, { window: 0, elapsed: 0, strength: 0 });
  if (burst.strength === 0) return 0;
  const remaining = 1 - burst.elapsed / SPARK_BURST;
  return burst.strength * remaining * remaining;
}

export interface SparkSample extends SparkBurst {
  x: number;
  y: number;
  z: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  /** Zero while the spark is dark. */
  brightness: number;
}

export function createSparkSample(): SparkSample {
  return {
    window: 0,
    elapsed: 0,
    strength: 0,
    x: 0,
    y: 0,
    z: 0,
    velocityX: 0,
    velocityY: 0,
    velocityZ: 0,
    brightness: 0,
  };
}

export function sampleSpark(
  layout: RuptureLayout,
  index: number,
  seconds: number,
  severity: number,
  out: SparkSample,
): SparkSample {
  const { seed } = layout;
  const { window, elapsed, strength } = locateBurst(seed, seconds, severity, out);
  out.brightness = 0;
  if (strength === 0) return out;

  const delay = 0.06 * hash01(seed, SALT.sparkDelay, index, window);
  const life = between(0.12, 0.2, hash01(seed, SALT.sparkLife, index, window));
  const time = elapsed - delay;
  if (time < 0 || time >= life) return out;

  const azimuth = between(-0.6, 2, hash01(seed, SALT.sparkAzimuth, index, window));
  const elevation = between(0.4, 1.25, hash01(seed, SALT.sparkElevation, index, window));
  const speed = between(1, 1.5, hash01(seed, SALT.sparkSpeed, index, window));
  const horizontal = Math.cos(elevation) * speed;
  const vertical = Math.sin(elevation) * speed;
  const remaining = 1 - time / life;

  out.velocityX = Math.cos(azimuth) * horizontal;
  out.velocityY = vertical - GRAVITY * time;
  out.velocityZ = Math.sin(azimuth) * horizontal;
  out.x = SPARK_ORIGIN.x + out.velocityX * time;
  out.y = SPARK_ORIGIN.y + vertical * time - 0.5 * GRAVITY * time * time;
  out.z = SPARK_ORIGIN.z + out.velocityZ * time;
  out.brightness = strength * remaining * remaining;
  return out;
}

// ---------------------------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------------------------

const NOISE_GLSL = /* glsl */ `
float ruptureHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float ruptureNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(ruptureHash(cell), ruptureHash(cell + vec2(1.0, 0.0)), f.x),
    mix(ruptureHash(cell + vec2(0.0, 1.0)), ruptureHash(cell + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
`;

const VAPOUR_VERTEX = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>

attribute vec4 aPlacement; // centre, radius
attribute vec4 aFlow;      // elongation vector, occlusion
attribute vec4 aLook;      // opacity, heat, grain, age

uniform vec3 uLight;
uniform float uDeckY;

varying vec2 vDisc;
varying vec4 vLook;
varying vec3 vLight;
varying float vOcclusion;
varying float vClearance;

void main() {
  float worldScale = length(modelMatrix[0].xyz);
  mat3 toView = mat3(modelViewMatrix);
  vec4 mvPosition = modelViewMatrix * vec4(aPlacement.xyz, 1.0);

  // The disc faces the camera and lengthens along the flow as seen on screen.
  vec2 flow = (toView * aFlow.xyz).xy / worldScale;
  float stretch = length(flow);
  vec2 axis = stretch > 0.0001 ? flow / stretch : vec2(1.0, 0.0);
  vec2 across = vec2(-axis.y, axis.x);
  vec2 offset = axis * position.x * (1.0 + stretch) + across * position.y;
  offset *= aPlacement.w * worldScale;
  mvPosition.xy += offset;

  vec3 light = normalize(toView * uLight);
  vec3 deckNormal = normalize(toView * vec3(0.0, 1.0, 0.0));
  vDisc = position.xy;
  vLook = aLook;
  vLight = vec3(dot(light.xy, axis), dot(light.xy, across), light.z);
  vOcclusion = aFlow.w;
  vClearance = aPlacement.y - uDeckY + dot(vec3(offset, 0.0), deckNormal) / worldScale;

  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

const VAPOUR_FRAGMENT = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>

uniform vec3 uHot;
uniform vec3 uCool;
uniform vec3 uShade;

varying vec2 vDisc;
varying vec4 vLook;
varying vec3 vLight;
varying float vOcclusion;
varying float vClearance;

${NOISE_GLSL}

void main() {
  float body = 1.0 - dot(vDisc, vDisc);
  if (body <= 0.0) discard;
  #include <logdepthbuf_fragment>

  vec2 cell = vDisc * 1.7 + vec2(vLook.z * 37.0 - vLook.w * 1.3, vLook.z * 91.0);
  float curl = ruptureNoise(cell) * 0.55
    + ruptureNoise(cell * 2.1 + 7.3) * 0.3
    + ruptureNoise(cell * 4.3 + 19.1) * 0.15;
  float density = smoothstep(0.18, 0.85, body * (0.55 + 0.9 * curl));

  vec3 normal = normalize(vec3(vDisc + (curl - 0.5) * 0.5, sqrt(body)));
  float lit = smoothstep(0.15, 0.85, 0.5 + 0.5 * dot(normal, vLight)) * (1.0 - vOcclusion);
  vec3 colour = mix(uCool, uHot, vLook.y);

  float alpha = density * vLook.x * smoothstep(0.0, 0.05, vClearance);
  gl_FragColor = vec4(mix(colour * uShade, colour, lit), alpha);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

const FILM_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>

varying vec3 vPoint;
varying vec3 vToViewer;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 toViewer = isOrthographic
    ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])
    : cameraPosition - world.xyz;
  vToViewer = transpose(mat3(modelMatrix)) * toViewer;
  vPoint = position;
  gl_Position = projectionMatrix * viewMatrix * world;
  #include <logdepthbuf_vertex>
}
`;

/** Output is premultiplied: rgb adds reflected light, alpha removes light in the plume shadow. */
const FILM_FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>

uniform vec4 uShadows[${MAX_JETS}]; // end x, end z, width, strength
uniform vec4 uPlumes[${MAX_JETS}];  // centre, intensity
uniform vec2 uShadowStart;
uniform vec3 uSparkAt;
uniform float uFlash;
uniform float uGrain;
uniform vec3 uPlumeTint;
uniform vec3 uSparkTint;

varying vec3 vPoint;
varying vec3 vToViewer;

${NOISE_GLSL}

float mirrored(vec3 target, vec3 ray, float width) {
  vec3 relative = target - vPoint;
  float along = max(dot(relative, ray), 0.0);
  float miss = length(relative - ray * along) / width;
  return exp(-miss * miss);
}

void main() {
  #include <logdepthbuf_fragment>
  vec2 deck = vPoint.xz;
  vec2 border = 1.0 - smoothstep(vec2(0.38), vec2(0.5), abs(deck));
  float edge = border.x * border.y;

  float open = 1.0;
  for (int i = 0; i < ${MAX_JETS}; i++) {
    vec2 span = uShadows[i].xy - uShadowStart;
    vec2 from = deck - uShadowStart;
    float along = clamp(dot(from, span) / max(dot(span, span), 0.00001), 0.0, 1.0);
    float width = mix(0.035, uShadows[i].z, along);
    float miss = length(from - span * along) / width;
    open *= 1.0 - uShadows[i].w * exp(-miss * miss);
  }
  float grain = ruptureNoise(deck * 9.0 + uGrain);
  float shadow = (1.0 - open) * edge * (0.85 + 0.3 * grain);

  float wet = smoothstep(0.35, 0.7, grain)
    * (1.0 - smoothstep(0.18, 0.46, length(deck - vec2(0.1, 0.0))));
  vec3 viewer = normalize(vToViewer);
  vec2 ripple = vec2(grain, ruptureNoise(deck * 23.0 - uGrain)) - 0.5;
  vec3 ray = normalize(vec3(-viewer.x + ripple.x * 0.12, abs(viewer.y), -viewer.z + ripple.y * 0.12));
  float fresnel = mix(0.16, 0.7, pow(1.0 - clamp(viewer.y, 0.0, 1.0), 5.0));

  float plume = 0.0;
  for (int i = 0; i < ${MAX_JETS}; i++) {
    plume += uPlumes[i].w * mirrored(uPlumes[i].xyz, ray, 0.11);
  }
  float plumeLight = min(plume, 1.0) * wet * fresnel * edge;
  float sparkLight = uFlash * mirrored(uSparkAt, ray, 0.07) * (0.25 + 0.75 * wet) * edge * 0.45;
  float light = plumeLight + sparkLight;

  gl_FragColor = vec4(mix(uPlumeTint, uSparkTint, sparkLight / max(light, 0.0001)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * light, shadow);
}
`;

// ---------------------------------------------------------------------------------------------
// Pipe prop
// ---------------------------------------------------------------------------------------------

const STEEL = new Color(0x8c939a);
const PAINTED = new Color(0xa9824a);
const SCORCHED = new Color(0x2e2a29);
const BRACKET = new Color(0x555c64);

interface TubeVertex {
  readonly position: Vector3;
  readonly normal: Vector3;
  readonly colour: Color;
}

/** Accumulates opaque parts so that the whole prop costs a single draw call. */
class PropBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];

  triangle(a: TubeVertex, b: TubeVertex, c: TubeVertex): void {
    for (const { position, normal, colour } of [a, b, c]) {
      this.positions.push(position.x, position.y, position.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colours.push(colour.r, colour.g, colour.b);
    }
  }

  /** Consumes an indexed primitive. */
  part(source: BufferGeometry, transform: Matrix4, colour: Color): void {
    const flat = source.toNonIndexed().applyMatrix4(transform);
    const position = flat.getAttribute('position');
    const normal = flat.getAttribute('normal');
    for (let i = 0; i < position.count; i += 1) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.colours.push(colour.r, colour.g, colour.b);
    }
    flat.dispose();
    source.dispose();
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colours), 3));
    return geometry;
  }
}

interface TubeOptions {
  readonly radius: number;
  readonly wall: number;
  readonly length: number;
  /** Depth of the ragged edge. */
  readonly tear: number;
  readonly segments: number;
  readonly colour: Color;
  readonly transform: Matrix4;
  readonly seed: number;
  /** Distinguishes the random profile of each tube. */
  readonly id: number;
}

/** Hollow pipe along local X, from `-length` to a torn mouth that never passes x = 0. */
function addTornTube(builder: PropBuilder, options: TubeOptions): void {
  const { radius, wall, length, tear, segments, colour, transform, seed, id } = options;
  const innerScale = (radius - wall) / radius;

  /** Ring 0 is the intact end, 1 the start of the damage, 2 the torn edge. */
  const point = (segment: number, ring: 0 | 1 | 2, inner: boolean, axial: number): TubeVertex => {
    const wrapped = segment % segments;
    const angle = (wrapped / segments) * TAU;
    const up = Math.cos(angle);
    const across = Math.sin(angle);
    let x = -length;
    let flare = 1;
    if (ring === 1) x = -tear * 2.4;
    if (ring === 2) {
      const key = id * 64 + wrapped;
      // The upper lip is torn further back, which is where the jets escape.
      x = -tear * (0.6 * hash01(seed, SALT.tear, key) + 0.4 * Math.max(up, 0));
      flare = 1 + 0.22 * hash01(seed, SALT.flare, key);
    }
    const r = radius * flare * (inner ? innerScale : 1);
    const facing = inner ? -1 : 1;
    const normal =
      axial === 0 ? new Vector3(0, up * facing, across * facing) : new Vector3(axial, 0, 0);
    return {
      position: new Vector3(x, up * r, across * r).applyMatrix4(transform),
      normal: normal.transformDirection(transform),
      colour: ring === 2 || inner ? SCORCHED : colour,
    };
  };

  const quad = (a: TubeVertex, b: TubeVertex, c: TubeVertex, d: TubeVertex): void => {
    builder.triangle(a, b, d);
    builder.triangle(b, c, d);
  };

  for (let s = 0; s < segments; s += 1) {
    const n = s + 1;
    for (const ring of [0, 1] as const) {
      const next = ring === 0 ? 1 : 2;
      quad(
        point(s, ring, false, 0),
        point(n, ring, false, 0),
        point(n, next, false, 0),
        point(s, next, false, 0),
      );
      quad(
        point(n, ring, true, 0),
        point(s, ring, true, 0),
        point(s, next, true, 0),
        point(n, next, true, 0),
      );
    }
    quad(point(s, 2, false, 1), point(n, 2, false, 1), point(n, 2, true, 1), point(s, 2, true, 1));
    quad(
      point(n, 0, false, -1),
      point(s, 0, false, -1),
      point(s, 0, true, -1),
      point(n, 0, true, -1),
    );
  }
}

const BRACKET_X = -0.33;

function buildPipes(seed: number): BufferGeometry {
  const builder = new PropBuilder();
  const at = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);

  // Pressurised side, its mouth on the anchor.
  addTornTube(builder, {
    radius: PIPE_RADIUS,
    wall: 0.007,
    length: 0.48,
    tear: 0.045,
    segments: 24,
    colour: PAINTED,
    transform: new Matrix4(),
    seed,
    id: 0,
  });
  // Downstream section, knocked out of line and resting almost on the deck.
  addTornTube(builder, {
    radius: PIPE_RADIUS,
    wall: 0.007,
    length: 0.2,
    tear: 0.05,
    segments: 24,
    colour: PAINTED,
    transform: at(0.24, -0.03, 0.02)
      .multiply(new Matrix4().makeRotationY(Math.PI + 0.14))
      .multiply(new Matrix4().makeRotationZ(0.1)),
    seed,
    id: 1,
  });
  // Severed electrical conduit, the source of the sparks.
  addTornTube(builder, {
    radius: 0.018,
    wall: 0.004,
    length: 0.42,
    tear: 0.018,
    segments: 12,
    colour: STEEL,
    transform: at(SPARK_ORIGIN.x, SPARK_ORIGIN.y, SPARK_ORIGIN.z),
    seed,
    id: 2,
  });

  for (const x of [-0.212, -0.193]) {
    builder.part(
      new CylinderGeometry(0.082, 0.082, 0.016, 24),
      at(x, 0, 0).multiply(new Matrix4().makeRotationZ(Math.PI / 2)),
      STEEL,
    );
  }
  builder.part(new BoxGeometry(0.2, 0.012, 0.16), at(BRACKET_X, -0.104, 0), BRACKET);
  builder.part(new BoxGeometry(0.05, 0.06, 0.1), at(BRACKET_X, -0.072, 0), BRACKET);
  builder.part(
    new TorusGeometry(0.058, 0.007, 6, 20, Math.PI),
    at(BRACKET_X, 0, 0).multiply(new Matrix4().makeRotationY(Math.PI / 2)),
    BRACKET,
  );
  for (const z of [-0.058, 0.058]) {
    builder.part(new BoxGeometry(0.014, 0.1, 0.014), at(BRACKET_X, -0.049, z), BRACKET);
  }
  return builder.build();
}

function boltTransforms(): Matrix4[] {
  const transforms: Matrix4[] = [];
  const flangeBolts = 8;
  for (let i = 0; i < flangeBolts; i += 1) {
    const angle = ((i + 0.5) / flangeBolts) * TAU;
    // One bolt has been pushed part-way out by the blast.
    const pushed = i === 1 ? 0.007 : 0;
    transforms.push(
      new Matrix4()
        .makeTranslation(-0.181 + pushed, Math.cos(angle) * 0.069, Math.sin(angle) * 0.069)
        .multiply(new Matrix4().makeRotationZ(-Math.PI / 2 + pushed * 25)),
    );
  }
  for (const x of [-0.08, 0.08]) {
    for (const z of [-0.065, 0.065]) {
      transforms.push(new Matrix4().makeTranslation(BRACKET_X + x, -0.094, z));
    }
  }
  // Two bolts sheared off and lying on the deck.
  transforms.push(
    new Matrix4()
      .makeTranslation(0.08, RUPTURE_DECK_Y + 0.008, -0.13)
      .multiply(new Matrix4().makeRotationZ(1.45)),
    new Matrix4()
      .makeTranslation(0.13, RUPTURE_DECK_Y + 0.008, 0.17)
      .multiply(new Matrix4().makeRotationX(1.5)),
  );
  return transforms;
}

// ---------------------------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------------------------

/** Fixed, since instance data moves while three.js caches the first sphere it computes. */
function effectSphere(): Sphere {
  return new Sphere(new Vector3(0, 0.35, 0), 0.95);
}

function dynamicAttribute(count: number, itemSize: number): InstancedBufferAttribute {
  const attribute = new InstancedBufferAttribute(new Float32Array(count * itemSize), itemSize);
  attribute.setUsage(DynamicDrawUsage);
  return attribute;
}

function quadGeometry<T extends BufferGeometry>(geometry: T, corners: readonly number[]): T {
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  return geometry;
}

interface PlumeSummary {
  x: number;
  y: number;
  z: number;
  radius: number;
  weight: number;
}

export function createSteamRupture(seed: number): SteamRupture {
  const layout = describeRupture(seed);
  const root = new Group();
  root.name = 'steam-rupture';
  root.visible = false;

  // Opaque prop ---------------------------------------------------------------------------------
  const pipeMaterial = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.55,
    roughness: 0.48,
  });
  const pipes = new Mesh(buildPipes(layout.seed), pipeMaterial);
  pipes.name = 'rupture-pipes';
  pipes.castShadow = true;
  pipes.receiveShadow = true;

  const boltMatrices = boltTransforms();
  const bolts = new InstancedMesh(
    new CylinderGeometry(0.0085, 0.0085, 0.009, 6),
    new MeshStandardMaterial({ color: 0xb4bac0, metalness: 0.65, roughness: 0.36 }),
    boltMatrices.length,
  );
  bolts.name = 'rupture-bolts';
  bolts.castShadow = true;
  bolts.receiveShadow = true;
  boltMatrices.forEach((matrix, index) => bolts.setMatrixAt(index, matrix));

  // Deck film: plume shadows and wet reflections ------------------------------------------------
  const shadows = Array.from({ length: MAX_JETS }, () => new Vector4(0, 0, 0.1, 0));
  const plumes = Array.from({ length: MAX_JETS }, () => new Vector4());
  const flash = { value: 0 };
  const shadowSlopeX = -LIGHT.x / LIGHT.y;
  const shadowSlopeZ = -LIGHT.z / LIGHT.y;
  const filmY = RUPTURE_DECK_Y + 0.003;
  const film = new Mesh(
    quadGeometry(new BufferGeometry(), [
      -0.5, filmY, 0.5, 0.5, filmY, 0.5, 0.5, filmY, -0.5, -0.5, filmY, -0.5,
    ]),
    new ShaderMaterial({
      vertexShader: FILM_VERTEX,
      fragmentShader: FILM_FRAGMENT,
      uniforms: {
        uShadows: { value: shadows },
        uPlumes: { value: plumes },
        uShadowStart: {
          value: [-RUPTURE_DECK_Y * shadowSlopeX, -RUPTURE_DECK_Y * shadowSlopeZ],
        },
        uSparkAt: { value: SPARK_ORIGIN.clone().setY(SPARK_ORIGIN.y + 0.04) },
        uFlash: flash,
        uGrain: { value: hash01(layout.seed, SALT.film, 0) * 50 },
        uPlumeTint: { value: new Color(0xfff6dc) },
        uSparkTint: { value: new Color(0xb9d6ff) },
      },
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  film.name = 'rupture-deck-film';

  // Vapour --------------------------------------------------------------------------------------
  const vapourGeometry = quadGeometry(
    new InstancedBufferGeometry(),
    [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
  );
  const placement = dynamicAttribute(layout.vapourCount, 4);
  const flow = dynamicAttribute(layout.vapourCount, 4);
  const look = dynamicAttribute(layout.vapourCount, 4);
  vapourGeometry.setAttribute('aPlacement', placement);
  vapourGeometry.setAttribute('aFlow', flow);
  vapourGeometry.setAttribute('aLook', look);
  vapourGeometry.instanceCount = 0;
  vapourGeometry.boundingSphere = effectSphere();
  const vapour = new Mesh(
    vapourGeometry,
    new ShaderMaterial({
      vertexShader: VAPOUR_VERTEX,
      fragmentShader: VAPOUR_FRAGMENT,
      uniforms: {
        uLight: { value: LIGHT.clone() },
        uDeckY: { value: RUPTURE_DECK_Y },
        uHot: { value: new Color(0xfff3c4) },
        uCool: { value: new Color(0xd3dde4) },
        uShade: { value: new Color(0x8f97a6) },
        fogColor: { value: new Color() },
        fogNear: { value: 1 },
        fogFar: { value: 2000 },
        fogDensity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      fog: true,
    }),
  );
  vapour.name = 'rupture-vapour';
  vapour.renderOrder = 1;

  // Droplets and sparks -------------------------------------------------------------------------
  const droplets = new InstancedMesh(
    new IcosahedronGeometry(1, 1),
    new MeshStandardMaterial({
      color: 0xdfeaf0,
      emissive: 0x1a2226,
      metalness: 0,
      roughness: 0.14,
    }),
    DROPLET_COUNT,
  );
  droplets.name = 'rupture-droplets';
  droplets.instanceMatrix.setUsage(DynamicDrawUsage);
  droplets.boundingSphere = effectSphere();

  const sparks = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
      fog: false,
    }),
    SPARK_COUNT,
  );
  const sparkColours = dynamicAttribute(SPARK_COUNT, 3);
  sparks.name = 'rupture-sparks';
  sparks.instanceMatrix.setUsage(DynamicDrawUsage);
  sparks.instanceColor = sparkColours;
  sparks.boundingSphere = effectSphere();
  sparks.renderOrder = 2;

  // Decorative layers must not swallow tile or unit picking.
  for (const layer of [film, vapour, droplets, sparks]) layer.raycast = () => undefined;
  root.add(pipes, bolts, film, vapour, droplets, sparks);

  // Scratch objects, reused so that an update allocates nothing per particle ---------------------
  const vapourSample = createVapourSample();
  const dropletSample = createDropletSample();
  const sparkSample = createSparkSample();
  const summaries: PlumeSummary[] = Array.from({ length: MAX_JETS }, () => ({
    x: 0,
    y: 0,
    z: 0,
    radius: 0,
    weight: 0,
  }));
  const matrix = new Matrix4();
  const position = new Vector3();
  const heading = new Vector3();
  const scale = new Vector3();
  const rotation = new Quaternion();
  const upright = new Quaternion();
  const axisX = new Vector3(1, 0, 0);
  const axisY = new Vector3(0, 1, 0);
  const sparkTint = new Color(0xcfe4ff);

  const writeVapour = (time: number, severity: number, wind?: Vector3): void => {
    for (const summary of summaries) {
      summary.x = 0;
      summary.y = 0;
      summary.z = 0;
      summary.radius = 0;
      summary.weight = 0;
    }
    let count = 0;
    for (let index = 0; index < layout.vapourCount; index += 1) {
      const s = sampleVapour(layout, index, time, severity, vapourSample, wind);
      if (s.opacity < MIN_OPACITY) continue;
      placement.setXYZW(count, s.x, s.y, s.z, s.radius);
      flow.setXYZW(count, s.flowX, s.flowY, s.flowZ, s.occlusion);
      look.setXYZW(count, s.opacity, s.heat, s.grain, s.age);
      count += 1;

      const summary = s.tail ? undefined : summaries[s.jet];
      if (summary === undefined) continue;
      summary.x += s.x * s.opacity;
      summary.y += s.y * s.opacity;
      summary.z += s.z * s.opacity;
      summary.radius += s.radius * s.opacity;
      summary.weight += s.opacity;
    }
    vapourGeometry.instanceCount = count;
    vapour.visible = count > 0;
    placement.needsUpdate = true;
    flow.needsUpdate = true;
    look.needsUpdate = true;
  };

  /** Shadows and reflections follow the actual centre of mass of each jet. */
  const writeFilm = (): void => {
    summaries.forEach((summary, index) => {
      const shadow = shadows[index];
      const plume = plumes[index];
      if (shadow === undefined || plume === undefined) return;
      if (summary.weight === 0) {
        shadow.set(0, 0, 0.1, 0);
        plume.set(0, 0, 0, 0);
        return;
      }
      const x = summary.x / summary.weight;
      const y = summary.y / summary.weight;
      const z = summary.z / summary.weight;
      const height = y - RUPTURE_DECK_Y;
      const strength = clamp01(summary.weight / 5);
      shadow.set(
        x + shadowSlopeX * height,
        z + shadowSlopeZ * height,
        0.04 + (1.2 * summary.radius) / summary.weight,
        0.42 * strength,
      );
      plume.set(x, y, z, 0.8 * strength);
    });
  };

  const writeDroplets = (time: number, severity: number): void => {
    let count = 0;
    for (let index = 0; index < DROPLET_COUNT; index += 1) {
      const s = sampleDroplet(layout, index, time, severity, dropletSample);
      if (s.size < MIN_DROPLET_SIZE) continue;
      heading.set(s.velocityX, s.velocityY, s.velocityZ);
      const elongation = 1 + Math.min(heading.length() * 0.25, 0.5);
      rotation.setFromUnitVectors(axisY, heading.normalize()).slerp(upright, s.settled);
      const width = s.size * (1 + 0.3 * s.settled);
      scale.set(width, s.size * between(elongation, 0.4, s.settled), width);
      droplets.setMatrixAt(count, matrix.compose(position.set(s.x, s.y, s.z), rotation, scale));
      count += 1;
    }
    droplets.count = count;
    droplets.visible = count > 0;
    droplets.instanceMatrix.needsUpdate = true;
  };

  const writeSparks = (time: number, severity: number): void => {
    let count = 0;
    for (let index = 0; index < SPARK_COUNT; index += 1) {
      const s = sampleSpark(layout, index, time, severity, sparkSample);
      if (s.brightness <= 0) continue;
      heading.set(s.velocityX, s.velocityY, s.velocityZ).normalize();
      rotation.setFromUnitVectors(axisX, heading);
      scale.set(0.014 + 0.026 * s.brightness, 0.0035, 0.0035);
      sparks.setMatrixAt(count, matrix.compose(position.set(s.x, s.y, s.z), rotation, scale));
      sparkColours.setXYZ(
        count,
        sparkTint.r * s.brightness,
        sparkTint.g * s.brightness,
        sparkTint.b * s.brightness,
      );
      count += 1;
    }
    flash.value = sampleSparkFlash(layout, time, severity);
    sparks.count = count;
    sparks.visible = count > 0;
    sparks.instanceMatrix.needsUpdate = true;
    sparkColours.needsUpdate = true;
  };

  const hideSparks = (): void => {
    flash.value = 0;
    sparks.count = 0;
    sparks.visible = false;
  };

  let disposed = false;
  let shownTime = Number.NaN;
  let shownSeverity = Number.NaN;
  let shownReduced = false;
  const shownWind = new Vector3();
  let outdoors = false;

  return {
    root,

    update(seconds, severity, reducedMotion, wind) {
      if (disposed) return;
      const level = clamp01(severity);
      root.visible = level > 0;
      if (level === 0) return;

      const animatedTime = Number.isFinite(seconds) ? seconds : 0;
      const time = reducedMotion ? RUPTURE_POSE_SECONDS : animatedTime;
      if (time === shownTime && level === shownSeverity && reducedMotion === shownReduced &&
          outdoors === !!wind && (!wind || shownWind.equals(wind))) return;
      outdoors = !!wind;
      if (wind) shownWind.copy(wind);
      shownTime = time;
      shownSeverity = level;
      shownReduced = reducedMotion;

      writeVapour(time, level, wind);
      writeFilm();
      writeDroplets(time, level);
      if (reducedMotion) hideSparks();
      else writeSparks(time, level);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      root.visible = false;
      root.removeFromParent();
      for (const mesh of [pipes, bolts, film, vapour, droplets, sparks]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      for (const mesh of [bolts, droplets, sparks]) mesh.dispose();
    },
  };
}
