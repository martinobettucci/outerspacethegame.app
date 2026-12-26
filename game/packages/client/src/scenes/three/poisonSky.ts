/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import * as THREE from 'three';

/**
 * Procedural sky of a toxic exoplanet: two transparent shells around a globe
 * of radius 1, centred on the origin, Y being the spin axis.
 *
 * - Inner shell (1.01): dust belts, their long shadows, thunderheads, and the
 *   faint sheet lightning buried inside those thunderheads.
 * - Outer shell (1.045): thin sulphurous limb and torn high-altitude streaks.
 *
 * Integration
 * - Add `group` as a child of the globe's node. Position, rotation and UNIFORM
 *   scale are supported; non-uniform scale is not.
 * - `sun` is a WORLD-space vector from the planet's centre towards its star.
 *   Any non-zero length is accepted. Weather follows the group's rotation while
 *   the lighting stays fixed to the star.
 * - Draw an opaque, depth-writing globe of radius <= 1 first. The shells test
 *   depth but never write it: the globe hides their far side, and foreground
 *   ships or moons hide the sky. Relief above 1.01 pierces the inner shell.
 * - The camera must stay outside radius 1.045.
 *
 * `sample` is a pure function of its arguments and of the seed: no clock, no
 * randomness, no dependence on call order.
 */
export interface PoisonSky {
  readonly group: THREE.Group;
  /**
   * @param seconds Presentation time in real seconds. Do not pass accelerated
   *   game time: the lightning rate limit is expressed on this scale.
   * @param work Industrial activity, clamped to 0..1. Ease it upstream.
   * @param reduced Freezes the weather and removes every flash.
   * @param sun World-space vector from planet to star; never modified.
   */
  sample(seconds: number, work: number, reduced: boolean, sun: THREE.Vector3): void;
  dispose(): void;
}

const TAU = Math.PI * 2;

const INNER_RADIUS = 1.01;
const OUTER_RADIUS = 1.045;

/** 72 * (34 - 1) * 2 = 4752 triangles per shell, 9504 in total. */
const WIDTH_SEGMENTS = 72;
const HEIGHT_SEGMENTS = 34;

const CELL_COUNT = 7;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Angular speeds in rad/s. Differing rates make the layers tear and re-form. */
const JET_RATE = 0.012;
const EDDY_RATE = 0.0085;
const DUST_RATE = 0.005;
const STORM_RATE = 0.0035;

/** Weather pose shown under reduced motion. */
const STILL_SECONDS = 0;

/**
 * At most one flash per slot. Two onsets are at least
 * FLASH_SLOT - FLASH_JITTER = 6.5 s apart, and each flash ends in its own slot.
 */
const FLASH_SLOT = 9;
const FLASH_LEAD = 1;
const FLASH_JITTER = 2.5;
const FLASH_RISE = 0.5;
const FLASH_FALL = 1.5;
const FLASH_SILENT_RATIO = 0.25;
/** Chord radius on the unit sphere: 0.3^2 / 4 = 2.25 % of its area at most. */
const FLASH_REACH = 0.3;

/** Independent random lanes derived from a single seed. */
const LANE_OFFSET = 1;
const LANE_PHASE = 2;
const LANE_CELL_LONGITUDE = 3;
const LANE_CELL_LATITUDE = 4;
const LANE_CELL_RADIUS = 5;
const LANE_FLASH_SILENT = 6;
const LANE_FLASH_START = 7;
const LANE_FLASH_CELL = 8;
const LANE_FLASH_X = 9;
const LANE_FLASH_Y = 10;
const LANE_FLASH_Z = 11;

const VERTEX_SHADER = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>

uniform vec3 uSun;

varying vec3 vDir;
varying vec3 vView;
varying vec3 vSun;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vec3 toEye = isOrthographic ? vec3(0.0, 0.0, 1.0) : -mvPosition.xyz;

  // "v * mat3(M)" multiplies by the transpose of M, which brings a direction
  // back to object space for any rotation with uniform scale. Starting from
  // view space keeps precision when the planet is far from the world origin.
  vDir = position;
  vView = toEye * mat3(modelViewMatrix);
  vSun = uSun * mat3(modelMatrix);

  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}
`;

/** Helpers shared by both fragment shaders. Colours are linear. */
const FRAGMENT_COMMON = /* glsl */ `
#include <common>
#include <dithering_pars_fragment>
#include <logdepthbuf_pars_fragment>

uniform float uShell;
uniform vec3 uSeedA;
uniform vec3 uSeedB;
uniform vec3 uSeedC;

varying vec3 vDir;
varying vec3 vView;
varying vec3 vSun;

const vec3 VIOLET_SHADE = vec3(0.050, 0.044, 0.076);
const vec3 NIGHT_FLOOR = vec3(0.0034, 0.0031, 0.0058);

// Integer hashing gives the same lattice on every WebGL 2 GPU.
vec3 latticeGradient(ivec3 cell) {
  uvec3 q = uvec3(cell);
  uint h = (q.x * 1597334677u) ^ (q.y * 3812015801u) ^ (q.z * 2798796415u);
  h = (h ^ (h >> 15u)) * 2246822519u;
  h = h ^ (h >> 13u);
  return vec3(uvec3(h, h >> 10u, h >> 20u) & 1023u) * (2.0 / 1023.0) - 1.0;
}

float gradientNoise(vec3 p) {
  vec3 base = floor(p);
  vec3 f = p - base;
  ivec3 i = ivec3(base);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

  float n000 = dot(latticeGradient(i), f);
  float n100 = dot(latticeGradient(i + ivec3(1, 0, 0)), f - vec3(1.0, 0.0, 0.0));
  float n010 = dot(latticeGradient(i + ivec3(0, 1, 0)), f - vec3(0.0, 1.0, 0.0));
  float n110 = dot(latticeGradient(i + ivec3(1, 1, 0)), f - vec3(1.0, 1.0, 0.0));
  float n001 = dot(latticeGradient(i + ivec3(0, 0, 1)), f - vec3(0.0, 0.0, 1.0));
  float n101 = dot(latticeGradient(i + ivec3(1, 0, 1)), f - vec3(1.0, 0.0, 1.0));
  float n011 = dot(latticeGradient(i + ivec3(0, 1, 1)), f - vec3(0.0, 1.0, 1.0));
  float n111 = dot(latticeGradient(i + ivec3(1, 1, 1)), f - vec3(1.0));

  return mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z
  );
}

// One noise band in the 3D domain of the sphere, hence without seam or pole
// pinch. scale.x applies around the axis, scale.y along it: a larger scale.y
// stretches features lengthwise with the wind. Bands finer than the pixel
// footprint dissolve into their mean instead of shimmering on small globes.
float layer(vec3 p, vec2 scale, vec3 footprint, vec3 offset) {
  float density = max(scale.x * length(footprint.xz), scale.y * footprint.y);
  float keep = 1.0 - smoothstep(0.35, 0.9, density);
  if (keep <= 0.0) return 0.0;
  return keep * gradientNoise(p * scale.xyx + offset);
}

vec3 spinY(vec3 p, vec2 turn) {
  return vec3(turn.x * p.x + turn.y * p.z, p.y, turn.x * p.z - turn.y * p.x);
}

// Sunlight after crossing the sulphur haze: pale overhead, burnt at grazing
// incidence, then gone past the terminator.
vec3 filteredSun(float elevation) {
  vec3 extinction = vec3(0.050, 0.100, 0.215);
  return exp(-extinction / (max(elevation, 0.0) + 0.09))
    * smoothstep(-0.10, 0.16, elevation);
}

vec3 skyShade(float elevation) {
  return NIGHT_FLOOR + VIOLET_SHADE * smoothstep(-0.32, 0.30, elevation);
}

// Accumulator is premultiplied; the shaders convert back to straight alpha
// before tone mapping and colour-space encoding.
vec4 coverWith(vec4 under, vec3 color, float alpha) {
  return vec4(color * alpha, alpha) + under * (1.0 - alpha);
}
`;

const FRAGMENT_OUTPUT = /* glsl */ `
  gl_FragColor = vec4(acc.rgb / max(acc.a, 0.0001), clamp(acc.a * edge, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <dithering_fragment>
`;

const INNER_FRAGMENT_SHADER = /* glsl */ `
${FRAGMENT_COMMON}

uniform vec2 uDustSpin;
uniform vec2 uStormSpin;
uniform float uStorm;
uniform vec4 uCells[CELL_COUNT];
uniform vec4 uFlash;
uniform float uFlashReach;

// Linear luminance of about 0.084 at the very peak, before tone mapping.
const vec3 FLASH_TINT = vec3(0.085, 0.080, 0.125);

float dustBelts(vec3 dir, vec3 footprint, bool refined) {
  vec3 p = spinY(dir, uDustSpin);
  p.y += 0.15 * layer(p, vec2(1.7, 2.3), footprint, uSeedA);
  float mass = 1.55 * layer(p, vec2(1.2, 6.5), footprint, uSeedB);
  mass += 0.55 * layer(p, vec2(4.5, 15.0), footprint, uSeedC);
  if (refined) mass += 0.28 * layer(p, vec2(13.0, 36.0), footprint, uSeedA);
  float tropics = 1.0 - smoothstep(0.45, 0.95, abs(dir.y));
  return smoothstep(0.0, 0.62, mass + 0.16 * tropics - 0.06);
}

void main() {
  #include <logdepthbuf_fragment>

  vec3 dir = normalize(vDir);
  vec3 footprint = fwidth(dir);
  vec3 view = normalize(vView);
  vec3 sun = normalize(vSun);
  float mu = clamp(dot(dir, view), 0.0, 1.0);
  float impact = uShell * sqrt(1.0 - mu * mu);
  float elevation = dot(dir, sun);
  float day = smoothstep(-0.10, 0.22, elevation);

  // Closest approach of the view ray to the centre: fade before the polygonal
  // silhouette of the shell can show.
  float edge = 1.0 - smoothstep(0.998, 1.0075, impact);

  float dust = dustBelts(dir, footprint, true);

  // Single offset lookup towards the star; the reach lengthens as it sets.
  vec3 towardsSun = sun - dir * elevation;
  float reach = 0.020 / (max(elevation, 0.0) + 0.12);
  float upwind = dustBelts(normalize(dir + towardsSun * reach), footprint, false);
  float lowSun = smoothstep(-0.08, 0.06, elevation)
    * (1.0 - smoothstep(0.15, 0.75, elevation));
  float shadow = clamp(upwind - 0.30 * dust, 0.0, 1.0) * mix(0.22 * day, 1.0, lowSun);

  vec4 acc = coverWith(vec4(0.0), skyShade(elevation) * 0.55, 0.46 * shadow);

  // Oblique views cross more dust, yet relief stays readable near the centre.
  float dustAlpha = 1.0 - exp(-0.55 * dust / (mu + 0.35));
  vec3 dustLight = filteredSun(elevation) * (0.30 + 0.70 * max(elevation, 0.0));
  vec3 dustColor = vec3(0.400, 0.292, 0.158) * dustLight * (1.0 - 0.55 * shadow)
    + skyShade(elevation) * 0.75;
  acc = coverWith(acc, dustColor, dustAlpha);

  if (uStorm > 0.0) {
    vec3 q = spinY(dir, uStormSpin);
    float grow = mix(0.6, 1.0, uStorm);
    float core = 0.0;
    vec3 lean = vec3(0.0);
    for (int i = 0; i < CELL_COUNT; i++) {
      vec3 away = (q - uCells[i].xyz) / (uCells[i].w * grow);
      float inside = 1.0 - length(away);
      if (inside > core) {
        core = inside;
        lean = away;
      }
    }

    if (core > 0.0) {
      // Folded noise: rounded heads separated by narrow creases.
      float heap = 0.62 * abs(layer(q, vec2(10.0), footprint, uSeedB))
        + 0.32 * abs(layer(q, vec2(23.0), footprint, uSeedC))
        + 0.16 * abs(layer(q, vec2(51.0), footprint, uSeedA));
      float crown = smoothstep(0.0, 0.24, heap);
      float tower = smoothstep(0.06, 0.42, core + 0.9 * heap - 0.10)
        * smoothstep(0.0, 0.12, core)
        * smoothstep(0.0, 0.25, uStorm);

      // Tilting the normal away from the cell axis gives the mass a lit flank
      // and a violet one without any volume marching.
      float facing = dot(normalize(q + 1.1 * lean), spinY(sun, uStormSpin));
      facing = min(facing, elevation + 0.25);
      vec3 stormColor = vec3(0.460, 0.385, 0.275) * filteredSun(facing)
        * (0.22 + 0.78 * max(facing, 0.0)) * mix(0.50, 1.0, crown)
        + skyShade(elevation) * mix(0.55, 0.95, crown);

      float near = 1.0 - smoothstep(0.0, uFlashReach, distance(q, uFlash.xyz));
      stormColor += FLASH_TINT * uFlash.w * near * near
        * mix(0.45, 1.0, crown) * mix(1.0, 0.2, day);

      acc = coverWith(acc, stormColor, 0.88 * tower);
    }
  }

${FRAGMENT_OUTPUT}
}
`;

const OUTER_FRAGMENT_SHADER = /* glsl */ `
${FRAGMENT_COMMON}

uniform vec2 uJetSpin;
uniform vec2 uEddySpin;

void main() {
  #include <logdepthbuf_fragment>

  vec3 dir = normalize(vDir);
  vec3 footprint = fwidth(dir);
  vec3 view = normalize(vView);
  vec3 sun = normalize(vSun);
  float mu = clamp(dot(dir, view), 0.0, 1.0);
  float impact = uShell * sqrt(1.0 - mu * mu);
  float elevation = dot(dir, sun);
  float edge = 1.0 - smoothstep(1.028, 1.042, impact);

  float along = max(-dot(view, sun), 0.0);
  float forward = along * along * along * along;

  // Analytic air mass along the view ray: slant path above the ground, then an
  // exponential fall-off with altitude beyond the horizon.
  float groundMu = sqrt(max(1.0 - impact * impact, 0.0));
  float airMass = exp(-max(impact - 1.0, 0.0) / 0.0105) / (groundMu + 0.11);
  float lit = smoothstep(-0.28, 0.10, elevation);
  float hazeAlpha = (1.0 - exp(-0.055 * airMass)) * mix(0.12, 1.0, lit);

  float dusk = (elevation - 0.02) / 0.16;
  float sunset = exp(-dusk * dusk) * (1.0 - smoothstep(0.05, 0.75, groundMu));
  vec3 hazeColor = vec3(0.560, 0.455, 0.305) * filteredSun(elevation + 0.05)
    * (0.55 + 0.45 * max(elevation, 0.0) + 0.50 * forward)
    + vec3(0.430, 0.185, 0.050) * sunset * (0.65 + 0.60 * forward)
    + skyShade(elevation);
  vec4 acc = coverWith(vec4(0.0), hazeColor, hazeAlpha);

  // The eddies turn slower than the jet, so they keep shearing the streaks.
  // Every rotation is periodic: nothing drifts or winds up over long sessions.
  vec3 eddyFrame = spinY(dir, uEddySpin);
  float eddy = layer(eddyFrame, vec2(2.2, 3.1), footprint, uSeedA);
  float rip = layer(eddyFrame, vec2(4.6, 9.0), footprint, uSeedB);
  vec3 jet = spinY(dir, uJetSpin);
  jet.y += 0.11 * eddy + 0.035 * rip;

  float strand = 1.50 * layer(jet, vec2(2.1, 15.0), footprint, uSeedC);
  float fibre = layer(jet, vec2(6.5, 44.0), footprint, uSeedB);
  float wisp = layer(jet, vec2(16.0, 92.0), footprint, uSeedA);
  float veil = smoothstep(0.02, 0.62, strand + 0.60 * fibre + 0.32 * wisp + 0.30 * eddy);
  veil *= smoothstep(-0.26, 0.20, rip + 0.35 * fibre);
  veil *= 1.0 - smoothstep(0.985, 1.012, impact);

  // High clouds still catch the star slightly beyond the ground terminator.
  float high = elevation + 0.06;
  vec3 cloudColor = vec3(0.520, 0.440, 0.310) * filteredSun(high)
    * (0.32 + 0.68 * max(high, 0.0) + 0.45 * forward)
    + skyShade(high) * 0.90;
  acc = coverWith(acc, cloudColor, 0.54 * veil);

${FRAGMENT_OUTPUT}
}
`;

function smooth01(value: number): number {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}

/** Folds every bit of a number seed, so 0.1 and 0.2 give different skies. */
function seedKey(seed: number): number {
  const bits = new DataView(new ArrayBuffer(8));
  bits.setFloat64(0, Number.isFinite(seed) ? seed + 0 : 0);
  return bits.getInt32(0) ^ Math.imul(bits.getInt32(4), 0x9e3779b1);
}

/** Stateless uniform value in [0, 1). */
function hash01(key: number, lane: number, index: number): number {
  let h = key ^ Math.imul(lane, 0x9e3779b1) ^ Math.imul(index | 0, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

function seedOffset(key: number, block: number): THREE.Vector3 {
  const at = (axis: number): number => hash01(key, LANE_OFFSET, block * 3 + axis) * 128 - 64;
  return new THREE.Vector3(at(0), at(1), at(2));
}

/** Storm centres (xyz, unit length) and chord radii (w), spread around the axis. */
function makeCells(key: number): THREE.Vector4[] {
  return Array.from({ length: CELL_COUNT }, (_, i) => {
    const longitude = i * GOLDEN_ANGLE + (hash01(key, LANE_CELL_LONGITUDE, i) - 0.5) * 0.4;
    const y = (hash01(key, LANE_CELL_LATITUDE, i) - 0.5) * 1.3;
    const ring = Math.sqrt(1 - y * y);
    const radius = 0.16 + 0.09 * hash01(key, LANE_CELL_RADIUS, i);
    return new THREE.Vector4(Math.cos(longitude) * ring, y, Math.sin(longitude) * ring, radius);
  });
}

function writeSpin(target: THREE.Vector2, seconds: number, rate: number, phase: number): void {
  const angle = ((seconds * rate) % TAU) + phase;
  target.set(Math.cos(angle), Math.sin(angle));
}

/** Accepts any finite non-zero vector, whatever its magnitude. */
function writeSun(target: THREE.Vector3, sun: THREE.Vector3): void {
  const largest = Math.max(Math.abs(sun.x), Math.abs(sun.y), Math.abs(sun.z));
  if (Number.isFinite(largest) && largest > 0) {
    target.set(sun.x / largest, sun.y / largest, sun.z / largest).normalize();
  } else {
    target.set(1, 0, 0);
  }
}

/** Writes the flash centre (xyz) and its soft envelope scaled by strength (w). */
function writeFlash(
  target: THREE.Vector4,
  key: number,
  cells: readonly THREE.Vector4[],
  seconds: number,
  strength: number,
): void {
  target.set(0, 1, 0, 0);
  if (strength <= 0) return;

  const slot = Math.floor(seconds / FLASH_SLOT);
  if (hash01(key, LANE_FLASH_SILENT, slot) < FLASH_SILENT_RATIO) return;

  const start = FLASH_LEAD + FLASH_JITTER * hash01(key, LANE_FLASH_START, slot);
  const age = seconds - slot * FLASH_SLOT - start;
  const envelope = smooth01(age / FLASH_RISE) * (1 - smooth01((age - FLASH_RISE) / FLASH_FALL));
  if (envelope <= 0) return;

  const cell = cells[Math.floor(hash01(key, LANE_FLASH_CELL, slot) * cells.length)];
  if (cell === undefined) return;

  const wander = 0.6 * cell.w;
  const x = cell.x + (hash01(key, LANE_FLASH_X, slot) - 0.5) * wander;
  const y = cell.y + (hash01(key, LANE_FLASH_Y, slot) - 0.5) * wander;
  const z = cell.z + (hash01(key, LANE_FLASH_Z, slot) - 0.5) * wander;
  const length = Math.hypot(x, y, z);
  target.set(x / length, y / length, z / length, envelope * strength);
}

function makeShell(
  name: string,
  radius: number,
  renderOrder: number,
  geometry: THREE.SphereGeometry,
  material: THREE.ShaderMaterial,
): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.scale.setScalar(radius);
  // Both shells share a centre, so distance sorting cannot order them.
  mesh.renderOrder = renderOrder;
  // The sky is decorative: pointer picking must reach the globe underneath.
  mesh.raycast = () => {};
  return mesh;
}

export function makePoisonSky(seed: number): PoisonSky {
  const key = seedKey(seed);
  const cells = makeCells(key);

  const phase = (index: number): number => hash01(key, LANE_PHASE, index) * TAU;
  const jetPhase = phase(0);
  const eddyPhase = phase(1);
  const dustPhase = phase(2);
  const stormPhase = phase(3);

  const shared = {
    uSun: { value: new THREE.Vector3(1, 0, 0) },
    uSeedA: { value: seedOffset(key, 0) },
    uSeedB: { value: seedOffset(key, 1) },
    uSeedC: { value: seedOffset(key, 2) },
  };
  const innerUniforms = {
    ...shared,
    uShell: { value: INNER_RADIUS },
    uDustSpin: { value: new THREE.Vector2(1, 0) },
    uStormSpin: { value: new THREE.Vector2(1, 0) },
    uStorm: { value: 0 },
    uCells: { value: cells },
    uFlash: { value: new THREE.Vector4(0, 1, 0, 0) },
    uFlashReach: { value: FLASH_REACH },
  };
  const outerUniforms = {
    ...shared,
    uShell: { value: OUTER_RADIUS },
    uJetSpin: { value: new THREE.Vector2(1, 0) },
    uEddySpin: { value: new THREE.Vector2(1, 0) },
  };

  const surface = {
    vertexShader: VERTEX_SHADER,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    dithering: true,
  };
  const innerMaterial = new THREE.ShaderMaterial({
    ...surface,
    name: 'PoisonSkyDust',
    defines: { CELL_COUNT },
    uniforms: innerUniforms,
    fragmentShader: INNER_FRAGMENT_SHADER,
  });
  const outerMaterial = new THREE.ShaderMaterial({
    ...surface,
    name: 'PoisonSkyWind',
    uniforms: outerUniforms,
    fragmentShader: OUTER_FRAGMENT_SHADER,
  });

  const geometry = new THREE.SphereGeometry(1, WIDTH_SEGMENTS, HEIGHT_SEGMENTS);
  const group = new THREE.Group();
  group.name = 'poison-sky';
  group.add(
    makeShell('poison-sky-dust', INNER_RADIUS, 1, geometry, innerMaterial),
    makeShell('poison-sky-wind', OUTER_RADIUS, 2, geometry, outerMaterial),
  );

  let disposed = false;

  function sample(seconds: number, work: number, reduced: boolean, sun: THREE.Vector3): void {
    if (disposed) return;

    const time = reduced || !Number.isFinite(seconds) ? STILL_SECONDS : seconds;
    const activity = Number.isFinite(work) ? Math.min(1, Math.max(0, work)) : 0;

    writeSun(shared.uSun.value, sun);
    writeSpin(outerUniforms.uJetSpin.value, time, JET_RATE, jetPhase);
    writeSpin(outerUniforms.uEddySpin.value, time, EDDY_RATE, eddyPhase);
    writeSpin(innerUniforms.uDustSpin.value, time, DUST_RATE, dustPhase);
    writeSpin(innerUniforms.uStormSpin.value, time, STORM_RATE, stormPhase);

    // Storm cover conveys activity by itself, so nothing is lost without flashes.
    innerUniforms.uStorm.value = smooth01((activity - 0.45) / 0.45);
    const strength = reduced ? 0 : smooth01((activity - 0.6) / 0.3);
    writeFlash(innerUniforms.uFlash.value, key, cells, time, strength);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    // Emptying our own group prevents a later render from re-uploading the
    // released buffers. Detaching the group from its parent is the owner's job.
    group.clear();
    geometry.dispose();
    innerMaterial.dispose();
    outerMaterial.dispose();
  }

  sample(STILL_SECONDS, 0, false, shared.uSun.value);

  return { group, sample, dispose };
}
