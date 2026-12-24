/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/**
 * Aerosol curtain: a low, wind-driven bank of signal haze that hides the ground
 * from a reconnaissance camera.
 *
 * LOCAL AXES (units are those of the parent group)
 *   X  -4 .. +4   the wind blows toward +X
 *   Y  .15 .. 1.2 up; the bank floats just above the ground plane y = 0
 *   Z  -3 .. +3
 * The outer ~0.9 unit is a torn rim that fades to nothing, so a site that must be
 * fully covered belongs inside the central 6.2 x 4.2 area (or scale the group).
 *
 * COMPOSITION, back to front, 4 draw calls and 3 materials
 *   1. four dense lower strata (one merged mesh, drawn bottom to top)
 *   2. rolling billows (instanced closed bodies)
 *   3. two thin, ragged upper strata
 *   4. torn wisps (instanced twisted ribbons)
 * Every surface is displaced 3D geometry lit by MeshStandardMaterial. Opacity
 * follows Beer-Lambert: each surface adds optical depth, never a flat alpha.
 *
 * INTEGRATION
 *   const curtain = aerosolCurtain(siteSeed);
 *   parent.add(curtain.group);
 *   // each frame
 *   curtain.tick(clock.elapsedTime, obscuration, prefersReducedMotion);
 *   // teardown
 *   parent.remove(curtain.group);
 *   curtain.dispose();
 * The scene supplies the lights; a faint emissive term keeps the haze legible in
 * shadow. Requires WebGLRenderer (WebGL2), because the materials are specialised
 * through `onBeforeCompile`. Surfaces test depth but do not write it, so anything
 * taller than the bank shows through its top.
 *
 * STATUS INPUTS: see `AerosolCurtain.tick`.
 *
 * OWNERSHIP
 *   The curtain owns the geometries, materials and instance buffers it creates.
 *   The host owns `group`'s place in the scene, its transform, its `visible` flag
 *   and anything else it adds to it; none of these is touched here.
 *
 * This is a visual effect, not an access control: data the player may not see has
 * to be withheld by the server, not merely covered.
 */
import * as THREE from 'three';

export interface AerosolCurtain {
  /** Add this to the scene. Its transform and `visible` flag belong to the host. */
  readonly group: THREE.Group;
  /**
   * Sets the curtain's state. The result depends only on the arguments, never on
   * how often it is called, so any frame rate yields the same picture.
   *
   * @param seconds ABSOLUTE elapsed time, not a frame delta. A non-finite value
   *   keeps the last valid time.
   * @param obscuration 0 (nothing drawn) to 1 (near-opaque), clamped. A non-finite
   *   value keeps the last valid one. Applied immediately: ease it in the host.
   * @param reduced true shows one fixed pose whatever the time; obscuration still
   *   applies.
   */
  tick(seconds: number, obscuration: number, reduced: boolean): void;
  /** Releases owned GPU resources. Safe to call repeatedly; `tick` is then inert. */
  dispose(): void;
}

const HALF_X = 4;
const HALF_Z = 3;
const FLOOR_Y = 0.15;
const CEILING_Y = 1.2;

/** Total vertical optical depth at full obscuration. */
const FULL_COLUMN = 4.8;
/** Below this the haze is imperceptible, so it is not drawn at all. */
const MIN_OBSCURATION = 0.002;
const REDUCED_POSE_SECONDS = 37;
/** Keeps time arithmetic well inside double precision. */
const MAX_SECONDS = 1e12;

/** The shader noise repeats every 256 cells, which lets drift wrap seamlessly. */
const NOISE_PERIOD = 256;
/** Noise cells per unit; X is lower so that features stretch along the wind. */
const FREQUENCY_X = 0.55;
const FREQUENCY_Z = 0.95;
const CHURN_PER_SECOND = 0.03;

const TAU = Math.PI * 2;

interface LayerSpec {
  /** Mean height. */
  readonly mid: number;
  /** Largest displacement above or below `mid`. */
  readonly relief: number;
  /** Share of the total optical depth; all shares add up to 1. */
  readonly weight: number;
  /** Density kept in the thinnest spots at full obscuration. */
  readonly floor: number;
  /** Units per second toward +X. */
  readonly speed: number;
}

/** Bottom to top: dense and slow near the ground, thin and quick above. */
const LAYERS: readonly LayerSpec[] = [
  { mid: 0.27, relief: 0.11, weight: 0.26, floor: 0.82, speed: 0.05 },
  { mid: 0.4, relief: 0.16, weight: 0.22, floor: 0.82, speed: 0.07 },
  { mid: 0.54, relief: 0.19, weight: 0.18, floor: 0.82, speed: 0.09 },
  { mid: 0.68, relief: 0.21, weight: 0.14, floor: 0.82, speed: 0.115 },
  { mid: 0.84, relief: 0.22, weight: 0.11, floor: 0.35, speed: 0.145 },
  { mid: 0.97, relief: 0.22, weight: 0.09, floor: 0.35, speed: 0.18 },
];
/** Layers below this index are drawn before the billows, the others after. */
const UPPER_LAYER_START = 4;
const STRATA_SEGMENTS_X = 48;
const STRATA_SEGMENTS_Z = 36;

const WISP_SEGMENTS_U = 28;
const WISP_SEGMENTS_V = 4;

type Range = readonly [min: number, max: number];

interface FlockSpec {
  readonly count: number;
  readonly halfLength: Range;
  readonly halfHeight: Range;
  readonly halfWidth: Range;
  readonly altitude: Range;
  readonly bob: Range;
  readonly speed: Range;
  readonly maxYaw: number;
  /** Radians per second of the shape's own phase (rolling or undulating). */
  phaseRate(speed: number, halfLength: number, halfHeight: number): number;
}

const BILLOWS: FlockSpec = {
  count: 14,
  halfLength: [0.55, 0.95],
  halfHeight: [0.12, 0.2],
  halfWidth: [0.4, 0.8],
  altitude: [0.28, 0.5],
  bob: [0.008, 0.02],
  speed: [0.07, 0.13],
  maxYaw: 0.35,
  // Rolls without slipping, taking the mean half-axis as the radius.
  phaseRate: (speed, halfLength, halfHeight) => (2 * speed) / (halfLength + halfHeight),
};

const WISPS: FlockSpec = {
  count: 18,
  halfLength: [0.7, 1.25],
  halfHeight: [0.07, 0.13],
  halfWidth: [0.16, 0.34],
  altitude: [0.62, 1.1],
  bob: [0.015, 0.035],
  speed: [0.16, 0.3],
  maxYaw: 0.3,
  phaseRate: (speed) => speed * 1.8,
};

/** Motion of one instance; every field is fixed at construction. */
interface Drifter {
  readonly laneHalf: number;
  readonly lanePhase: number;
  readonly lapsPerSecond: number;
  readonly y: number;
  readonly z: number;
  readonly bob: number;
  readonly bobPhase: number;
  readonly bobRate: number;
  readonly shapePhase: number;
  readonly shapeRate: number;
}

interface Flock {
  readonly mesh: THREE.InstancedMesh;
  readonly drifters: readonly Drifter[];
  readonly matrices: Float32Array;
  /** Per instance: shape phase, fade, noise salt. */
  readonly body: THREE.InstancedBufferAttribute;
  readonly bodyValues: Float32Array;
}

// ---------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------

const float = (value: number): string => value.toFixed(5);

/** Seeded, periodic value noise shared by both stages of all three materials. */
const COMMON_GLSL = /* glsl */ `
uniform vec3 uSeed;
uniform float uChurn;

float curtainHash(ivec3 cell) {
  uvec3 q = uvec3(cell & 255) * uvec3(1597334677u, 3812015801u, 2798796415u);
  uint h = (q.x ^ q.y ^ q.z) * 1597334677u;
  h ^= h >> 16;
  return float(h >> 8) / 16777215.0;
}

float curtainNoise(vec3 p) {
  vec3 base = floor(p);
  vec3 f = p - base;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec3 i = ivec3(base);
  float x00 = mix(curtainHash(i), curtainHash(i + ivec3(1, 0, 0)), u.x);
  float x10 = mix(curtainHash(i + ivec3(0, 1, 0)), curtainHash(i + ivec3(1, 1, 0)), u.x);
  float x01 = mix(curtainHash(i + ivec3(0, 0, 1)), curtainHash(i + ivec3(1, 0, 1)), u.x);
  float x11 = mix(curtainHash(i + ivec3(0, 1, 1)), curtainHash(i + ivec3(1, 1, 1)), u.x);
  return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z);
}

// Whole-number octave ratios keep the sum periodic. Range 0..1.
float curtainFbm(vec3 p) {
  return 0.57 * curtainNoise(p)
    + 0.29 * curtainNoise(p * 2.0 + 19.0)
    + 0.14 * curtainNoise(p * 4.0 + 47.0);
}

// 1 inside the footprint, 0 on its border.
float curtainRim(vec2 ground, float width) {
  vec2 inset = vec2(${float(HALF_X)}, ${float(HALF_Z)}) - abs(ground);
  vec2 ramp = smoothstep(vec2(0.0), vec2(width), inset);
  return ramp.x * ramp.y;
}
`;

const FRAGMENT_UNIFORMS_GLSL = /* glsl */ `
uniform float uObscuration;
uniform float uColumn;
uniform vec3 uShade;
uniform vec3 uCrest;
`;

/** Every surface shader sets curtainTau and curtainTone; this turns them to colour. */
const FRAGMENT_RESOLVE_GLSL = /* glsl */ `
float curtainAlpha = 1.0 - exp(-max(curtainTau, 0.0));
if (curtainAlpha < 0.003) discard;
diffuseColor.rgb *= mix(uShade, uCrest, clamp(curtainTone, 0.0, 1.0));
diffuseColor.a *= curtainAlpha;
`;

/** Tints the emissive floor like the haze, standing in for multiple scattering. */
const FRAGMENT_EMISSIVE_GLSL = /* glsl */ `
totalEmissiveRadiance *= diffuseColor.rgb;
`;

interface SurfaceShader {
  readonly key: string;
  readonly vertexDeclarations: string;
  /** Runs before the normal transform; must set objectNormal. */
  readonly vertexNormal: string;
  /** Runs once `transformed` exists; must displace it. */
  readonly vertexPosition: string;
  readonly fragmentDeclarations: string;
  readonly fragmentSurface: string;
}

const STRATA_SHADER: SurfaceShader = {
  key: 'strata',
  vertexDeclarations: /* glsl */ `
attribute float aLayer;
uniform float uDrift[${LAYERS.length}];
uniform vec4 uLayer[${LAYERS.length}]; // relief, weight, floor, salt
varying vec3 vMedium;
varying vec4 vField; // local x, local z, relief 0..1, altitude 0..1
varying vec2 vTraits; // weight, floor

vec3 curtainMedium(vec2 ground, int layer) {
  return uSeed + vec3(
    ground.x * ${float(FREQUENCY_X)} - uDrift[layer],
    uLayer[layer].w + uChurn,
    ground.y * ${float(FREQUENCY_Z)}
  );
}

float curtainAltitude(vec2 ground, int layer, float mid, out float relief) {
  vec3 q = curtainMedium(ground, layer);
  relief = 0.7 * curtainNoise(q) + 0.3 * curtainNoise(q * 2.0 + 19.0);
  float crest = mid + uLayer[layer].x * (2.0 * relief - 1.0);
  // The bank slopes down toward its rim instead of ending as a slab.
  float shoulder = mix(0.5, 1.0, curtainRim(ground, 1.1));
  return ${float(FLOOR_Y)} + (crest - ${float(FLOOR_Y)}) * shoulder;
}
`,
  vertexNormal: /* glsl */ `
const float curtainStep = 0.08;
int curtainLayer = int(aLayer + 0.5);
float curtainReliefHere;
float curtainReliefAside;
float curtainY = curtainAltitude(position.xz, curtainLayer, position.y, curtainReliefHere);
float curtainYx = curtainAltitude(
  position.xz + vec2(curtainStep, 0.0), curtainLayer, position.y, curtainReliefAside);
float curtainYz = curtainAltitude(
  position.xz + vec2(0.0, curtainStep), curtainLayer, position.y, curtainReliefAside);
objectNormal = normalize(vec3(curtainY - curtainYx, curtainStep, curtainY - curtainYz));
`,
  vertexPosition: /* glsl */ `
transformed.y = curtainY;
vec3 curtainQ = curtainMedium(position.xz, curtainLayer);
vec3 curtainWarp = vec3(
  curtainNoise(curtainQ + vec3(41.0, 7.0, 13.0)) - 0.5,
  0.0,
  curtainNoise(curtainQ + vec3(5.0, 29.0, 61.0)) - 0.5
);
vMedium = curtainQ + 0.9 * curtainWarp;
vField = vec4(
  position.xz,
  curtainReliefHere,
  (curtainY - ${float(FLOOR_Y)}) / ${float(CEILING_Y - FLOOR_Y)}
);
vTraits = uLayer[curtainLayer].yz;
`,
  fragmentDeclarations: /* glsl */ `
varying vec3 vMedium;
varying vec4 vField;
varying vec2 vTraits;
`,
  fragmentSurface: /* glsl */ `
vec3 curtainFootprint = fwidth(vMedium * 16.0);
// Soft radial dropoff with two scales of wind erosion. The site has no
// surveyed perimeter. A square haze edge would imply a known parcel count.
vec2 curtainView = vField.xy / vec2(4.,3.);
float curtainErosion = .49*(curtainNoise(vMedium*.84)-.5)
                     + .21*(curtainNoise(vMedium*2.7+17.)-.5);
float curtainInside = curtainRim(vField.xy,1.42)
 * (1.-smoothstep(.41,1.03,length(curtainView)+curtainErosion));
if (curtainInside <= 0.0) discard;
float curtainBody = smoothstep(0.24, 0.76, curtainFbm(vMedium));
// The grain rides the medium and dissolves before it could alias or flicker.
float curtainGrain = mix(
  curtainNoise(vMedium * 16.0 + 11.0),
  0.5,
  smoothstep(0.35, 1.0, max(curtainFootprint.x, curtainFootprint.z))
) - 0.5;
float curtainMask = smoothstep(
  0.01, 0.97, curtainInside - (1.0 - curtainInside) * curtainBody * 0.25);
float curtainEdge = mix(0.66, 0.12, uObscuration);
float curtainTorn = smoothstep(
  curtainEdge, curtainEdge + 0.36, curtainBody + curtainGrain * 0.18);
float curtainDensity = mix(curtainTorn, 1.0, vTraits.y * uObscuration * uObscuration);
// Oblique rays cross more haze; the cap keeps single sheets from showing edge-on.
float curtainFacing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
float curtainPath = 1.0 / max(curtainFacing, 0.5);
float curtainTau = uColumn * vTraits.x * curtainDensity * curtainMask * curtainPath;
float curtainTone = 0.045
  + 0.54 * curtainBody
  + 0.30 * smoothstep(0.40, 0.72, vField.z)
  + 0.16 * vField.w
  + 0.35 * curtainGrain + 0.08 * sin(gl_FragCoord.y * 1.57);
`,
};

const BILLOW_SHADER: SurfaceShader = {
  key: 'billow',
  vertexDeclarations: /* glsl */ `
attribute vec3 aBody; // roll angle, fade, salt
varying vec3 vMedium;
varying vec2 vBillow; // fade, upward facing 0..1

// The envelope stays put while its substance turns, the top moving toward +X.
vec3 curtainRolled(vec3 p) {
  float c = cos(aBody.x);
  float s = sin(aBody.x);
  return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}

float curtainHollow(vec3 p) {
  vec3 q = curtainRolled(p) * 1.7 + uSeed + aBody.z;
  return 0.65 * curtainNoise(q) + 0.35 * curtainNoise(q * 2.0 + 19.0);
}
`,
  vertexNormal: /* glsl */ `
const float curtainStep = 0.05;
float curtainDent = curtainHollow(position);
vec3 curtainSlope = vec3(
  curtainHollow(position + vec3(curtainStep, 0.0, 0.0)),
  curtainHollow(position + vec3(0.0, curtainStep, 0.0)),
  curtainHollow(position + vec3(0.0, 0.0, curtainStep))
);
curtainSlope = (curtainSlope - curtainDent) / curtainStep;
// The radius never exceeds 1, so a billow cannot leave its instance bounds.
float curtainRadius = 1.0 - 0.3 * curtainDent;
objectNormal = normalize(
  position + (0.3 / curtainRadius) * (curtainSlope - dot(curtainSlope, position) * position));
`,
  vertexPosition: /* glsl */ `
transformed = position * curtainRadius;
vMedium = curtainRolled(transformed) * 1.7 + uSeed + aBody.z;
vBillow = vec2(aBody.y, objectNormal.y * 0.5 + 0.5);
`,
  fragmentDeclarations: /* glsl */ `
varying vec3 vMedium;
varying vec2 vBillow;
`,
  fragmentSurface: /* glsl */ `
float curtainBody = smoothstep(0.24, 0.76, curtainFbm(vMedium));
float curtainFacing = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
// The chord through a rounded body shrinks to nothing at its silhouette.
float curtainChord = curtainFacing * curtainFacing;
float curtainEdge = mix(0.5, 0.1, uObscuration);
float curtainTorn = smoothstep(
  curtainEdge, curtainEdge + 0.5, curtainBody + 0.25 * curtainChord);
float curtainTau = uColumn * 0.24 * vBillow.x * curtainChord * curtainTorn;
float curtainTone = 0.26 + 0.30 * curtainBody + 0.34 * vBillow.y;
`,
};

const WISP_SHADER: SurfaceShader = {
  key: 'wisp',
  vertexDeclarations: /* glsl */ `
attribute vec3 aBody; // undulation phase, fade, salt
attribute vec2 aRibbon; // along -1..1, across -1..1
varying vec3 vMedium;
varying vec3 vRibbon; // along, across, fade
`,
  vertexNormal: /* glsl */ `
float curtainWave = 2.6 * position.x - aBody.x;
objectNormal = normalize(normal - vec3(1.17 * cos(curtainWave) * normal.y, 0.0, 0.0));
`,
  vertexPosition: /* glsl */ `
transformed.y += 0.45 * sin(curtainWave);
vMedium = vec3(aRibbon.x * 2.2, aRibbon.y * 1.6 + uChurn, 0.0) + uSeed + aBody.z;
vRibbon = vec3(aRibbon, aBody.y);
`,
  fragmentDeclarations: /* glsl */ `
varying vec3 vMedium;
varying vec3 vRibbon;
`,
  fragmentSurface: /* glsl */ `
float curtainTaper = (1.0 - vRibbon.x * vRibbon.x) * (1.0 - vRibbon.y * vRibbon.y);
float curtainStrands = smoothstep(0.24, 0.76, curtainFbm(vMedium));
float curtainTorn = smoothstep(0.34, 0.80, curtainStrands * 0.75 + curtainTaper * 0.5)
  * smoothstep(0.0, 0.35, curtainTaper);
float curtainFacing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
float curtainPath = 1.0 / max(curtainFacing, 0.6);
float curtainTau = uColumn * 0.2 * vRibbon.z * curtainTorn * curtainPath
  * (0.45 + 0.55 * uObscuration);
float curtainTone = 0.40 + 0.34 * curtainStrands;
`,
};

/**
 * Appends code after a Three.js shader chunk. Failing here is deliberate: a
 * silently skipped patch would draw the bank as solid opaque sheets.
 */
function appendAfter(source: string, chunk: string, code: string): string {
  const marker = `#include <${chunk}>`;
  if (!source.includes(marker)) {
    throw new Error(`aerosolCurtain: this Three.js version has no shader chunk "${chunk}"`);
  }
  return source.replace(marker, () => `${marker}\n${code}`);
}

function createMaterial(
  shader: SurfaceShader,
  side: THREE.Side,
  uniforms: Readonly<Record<string, THREE.IUniform>>,
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.14,
    roughness: 0.94,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    side,
    // Two-sided transparent surfaces would otherwise cost two draw calls each.
    forceSinglePass: true,
    dithering: true,
  });
  material.name = `aerosol-curtain-${shader.key}`;
  material.onBeforeCompile = (program) => {
    Object.assign(program.uniforms, uniforms);

    let vertex = program.vertexShader;
    vertex = appendAfter(vertex, 'common', COMMON_GLSL + shader.vertexDeclarations);
    vertex = appendAfter(vertex, 'beginnormal_vertex', shader.vertexNormal);
    vertex = appendAfter(vertex, 'begin_vertex', shader.vertexPosition);
    program.vertexShader = vertex;

    let fragment = program.fragmentShader;
    fragment = appendAfter(
      fragment,
      'common',
      COMMON_GLSL + FRAGMENT_UNIFORMS_GLSL + shader.fragmentDeclarations,
    );
    fragment = appendAfter(
      fragment,
      'color_fragment',
      shader.fragmentSurface + FRAGMENT_RESOLVE_GLSL,
    );
    fragment = appendAfter(fragment, 'emissivemap_fragment', FRAGMENT_EMISSIVE_GLSL);
    program.fragmentShader = fragment;
  };
  // The default key is the hook's source text, identical for all three materials.
  material.customProgramCacheKey = () => `aerosol-curtain/${shader.key}`;
  return material;
}

// ---------------------------------------------------------------------------
// Seeded construction
// ---------------------------------------------------------------------------

type Random = () => number;

/** Folds all 64 bits, so fractional seeds such as 0.1 and 0.2 stay distinct. */
function hashSeed(seed: number): number {
  // Adding 0 turns -0 into 0.
  const words = new Uint32Array(new Float64Array([Number.isFinite(seed) ? seed + 0 : 0]).buffer);
  let hash = 0x9e3779b9;
  for (const word of words) {
    hash = Math.imul(hash ^ word, 0x85ebca6b);
    hash ^= hash >>> 13;
    hash = Math.imul(hash, 0xc2b2ae35);
    hash ^= hash >>> 16;
  }
  return hash >>> 0;
}

/** mulberry32, uniform over [0, 1). */
function createRandom(seed: number): Random {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function within(random: Random, range: Range): number {
  return range[0] + (range[1] - range[0]) * random();
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function fract(value: number): number {
  return value - Math.floor(value);
}

function wrap(value: number, period: number): number {
  return ((value % period) + period) % period;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * The full bank, used as the bounds of every mesh. Displacement happens on the
 * GPU, so computed bounds would be wrong. Identical centres also give all meshes
 * the same sort depth: Three.js then falls back to creation order, which yields
 * the intended back-to-front order without claiming any `renderOrder`.
 */
function bankBox(): THREE.Box3 {
  return new THREE.Box3(
    new THREE.Vector3(-HALF_X, FLOOR_Y, -HALF_Z),
    new THREE.Vector3(HALF_X, CEILING_Y, HALF_Z),
  );
}

function bankSphere(): THREE.Sphere {
  return bankBox().getBoundingSphere(new THREE.Sphere());
}

/** Pushes the two triangles of a grid cell, facing the grid's (row x column) side. */
function pushCell(indices: number[], corner: number, rowLength: number): void {
  const right = corner + 1;
  const below = corner + rowLength;
  indices.push(corner, below, right, below, below + 1, right);
}

/** Merges consecutive layers; index order makes them blend from bottom to top. */
function createStrataGeometry(firstLayer: number, endLayer: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const layerIds: number[] = [];
  const indices: number[] = [];
  const rowLength = STRATA_SEGMENTS_X + 1;

  LAYERS.slice(firstLayer, endLayer).forEach((layer, offset) => {
    const firstVertex = offset * rowLength * (STRATA_SEGMENTS_Z + 1);
    for (let row = 0; row <= STRATA_SEGMENTS_Z; row += 1) {
      for (let column = 0; column <= STRATA_SEGMENTS_X; column += 1) {
        positions.push(
          HALF_X * ((2 * column) / STRATA_SEGMENTS_X - 1),
          layer.mid,
          HALF_Z * ((2 * row) / STRATA_SEGMENTS_Z - 1),
        );
        normals.push(0, 1, 0);
        layerIds.push(firstLayer + offset);
        if (row < STRATA_SEGMENTS_Z && column < STRATA_SEGMENTS_X) {
          pushCell(indices, firstVertex + row * rowLength + column, rowLength);
        }
      }
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aLayer', new THREE.Float32BufferAttribute(layerIds, 1));
  geometry.setIndex(indices);
  return geometry;
}

function createBillowGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 4);
  geometry.deleteAttribute('uv');
  return geometry;
}

/**
 * A tapered, twisted, crescent-shaped ribbon inside the unit cube. Its height
 * stays within 0.55, leaving 0.45 for the undulation added by the shader.
 */
function createWispGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const ribbon: number[] = [];
  const indices: number[] = [];
  const rowLength = WISP_SEGMENTS_U + 1;
  const normal = new THREE.Vector3();

  for (let row = 0; row <= WISP_SEGMENTS_V; row += 1) {
    const across = (2 * row) / WISP_SEGMENTS_V - 1;
    for (let column = 0; column <= WISP_SEGMENTS_U; column += 1) {
      const along = (2 * column) / WISP_SEGMENTS_U - 1;
      const reach = across * Math.pow(Math.max(0, 1 - along * along), 0.6);
      const twist = 0.3 + 0.9 * along;
      const rise = 0.55 * Math.sin(twist);
      const spread = 0.75 * Math.cos(twist);
      positions.push(along, reach * rise, reach * spread + 0.25 * (1 - 2 * along * along));
      // Across direction (0, rise, spread) x centre-line tangent (1, 0, -along).
      normal.set(-rise * along, spread, -rise).normalize();
      normals.push(normal.x, normal.y, normal.z);
      ribbon.push(along, across);
      if (row < WISP_SEGMENTS_V && column < WISP_SEGMENTS_U) {
        pushCell(indices, row * rowLength + column, rowLength);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aRibbon', new THREE.Float32BufferAttribute(ribbon, 2));
  geometry.setIndex(indices);
  return geometry;
}

/** The haze is not a pointer target: picking reaches whatever lies beneath. */
function ignoreRaycast(): void {}

function configureMesh(mesh: THREE.Mesh, name: string): void {
  mesh.name = name;
  mesh.geometry.boundingBox = bankBox();
  mesh.geometry.boundingSphere = bankSphere();
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.raycast = ignoreRaycast;
}

function createFlock(
  spec: FlockSpec,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  random: Random,
  name: string,
): Flock {
  const mesh = new THREE.InstancedMesh(geometry, material, spec.count);
  configureMesh(mesh, name);
  mesh.boundingBox = bankBox();
  mesh.boundingSphere = bankSphere();
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const matrices = mesh.instanceMatrix.array as Float32Array;

  const bodyValues = new Float32Array(spec.count * 3);
  const body = new THREE.InstancedBufferAttribute(bodyValues, 3);
  body.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aBody', body);

  const drifters: Drifter[] = [];
  for (let index = 0; index < spec.count; index += 1) {
    const halfLength = within(random, spec.halfLength);
    const halfHeight = within(random, spec.halfHeight);
    const halfWidth = within(random, spec.halfWidth);
    const bob = within(random, spec.bob);
    const speed = within(random, spec.speed);
    const yaw = spec.maxYaw * (2 * random() - 1);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);

    // Extents after yaw, so lanes keep every instance inside the footprint.
    const reachX = halfLength * cos + halfWidth * Math.abs(sin);
    const reachZ = halfLength * Math.abs(sin) + halfWidth * cos;
    const laneHalf = HALF_X - reachX;
    const lowest = Math.max(spec.altitude[0], FLOOR_Y + halfHeight + bob);
    const highest = Math.min(spec.altitude[1], CEILING_Y - halfHeight - bob);

    // Orientation and scale never change; `advance` only writes the translation.
    matrices.set(
      [
        cos * halfLength, 0, -sin * halfLength, 0,
        0, halfHeight, 0, 0,
        sin * halfWidth, 0, cos * halfWidth, 0,
        0, 0, 0, 1,
      ],
      index * 16,
    );
    bodyValues[index * 3 + 2] = 64 * random();

    drifters.push({
      laneHalf,
      // Golden-ratio spacing spreads instances evenly along the wind.
      lanePhase: fract(index * 0.61803398875 + 0.15 * random()),
      lapsPerSecond: speed / (2 * laneHalf),
      y: within(random, [lowest, highest]),
      z: (HALF_Z - reachZ) * ((2 * (index + random())) / spec.count - 1),
      bob,
      bobPhase: TAU * random(),
      bobRate: TAU / within(random, [14, 26]),
      shapePhase: TAU * random(),
      shapeRate: spec.phaseRate(speed, halfLength, halfHeight),
    });
  }
  return { mesh, drifters, matrices, body, bodyValues };
}

/** Poses a flock for an absolute time by rewriting its pooled buffers in place. */
function advance(flock: Flock, seconds: number): void {
  const { drifters, matrices, bodyValues } = flock;
  for (let index = 0; index < drifters.length; index += 1) {
    const drifter = drifters[index];
    if (drifter === undefined) continue;
    const lap = fract(drifter.lanePhase + drifter.lapsPerSecond * seconds);
    const matrix = index * 16;
    matrices[matrix + 12] = drifter.laneHalf * (2 * lap - 1);
    matrices[matrix + 13] =
      drifter.y + drifter.bob * Math.sin(drifter.bobPhase + drifter.bobRate * seconds);
    matrices[matrix + 14] = drifter.z;
    bodyValues[index * 3] = wrap(drifter.shapePhase + drifter.shapeRate * seconds, TAU);
    // Fully faded at both ends of the lane, which hides the return upwind.
    bodyValues[index * 3 + 1] = smoothstep(0, 0.2, lap) * smoothstep(0, 0.2, 1 - lap);
  }
  flock.mesh.instanceMatrix.needsUpdate = true;
  flock.body.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Creates a curtain, hidden until the first `tick` with a positive obscuration.
 *
 * @param seed any number; equal seeds give identical curtains. Non-finite seeds
 *   behave like 0.
 */
export function aerosolCurtain(seed: number): AerosolCurtain {
  const random = createRandom(seed);

  const drift = new Float32Array(LAYERS.length);
  const layerTraits = new Float32Array(LAYERS.length * 4);
  LAYERS.forEach((layer, index) => {
    layerTraits.set([layer.relief, layer.weight, layer.floor, 64 * random()], index * 4);
  });

  // Shared by reference with all three materials: one write updates them all.
  const uniforms = {
    uSeed: {
      value: new THREE.Vector3(
        NOISE_PERIOD * random(),
        NOISE_PERIOD * random(),
        NOISE_PERIOD * random(),
      ),
    },
    uChurn: { value: 0 },
    uDrift: { value: drift },
    uLayer: { value: layerTraits },
    uObscuration: { value: 0 },
    uColumn: { value: 0 },
    uShade: { value: new THREE.Color(0x102034) },
    uCrest: { value: new THREE.Color(0x71898e) },
  };

  const strataMaterial = createMaterial(STRATA_SHADER, THREE.DoubleSide, uniforms);
  const billowMaterial = createMaterial(BILLOW_SHADER, THREE.FrontSide, uniforms);
  const wispMaterial = createMaterial(WISP_SHADER, THREE.DoubleSide, uniforms);

  // Creation order is drawing order; see bankBox.
  const lowerStrata = new THREE.Mesh(createStrataGeometry(0, UPPER_LAYER_START), strataMaterial);
  configureMesh(lowerStrata, 'aerosol-curtain-lower-strata');
  const billows = createFlock(
    BILLOWS,
    createBillowGeometry(),
    billowMaterial,
    random,
    'aerosol-curtain-billows',
  );
  const upperStrata = new THREE.Mesh(
    createStrataGeometry(UPPER_LAYER_START, LAYERS.length),
    strataMaterial,
  );
  configureMesh(upperStrata, 'aerosol-curtain-upper-strata');
  const wisps = createFlock(
    WISPS,
    createWispGeometry(),
    wispMaterial,
    random,
    'aerosol-curtain-wisps',
  );

  const group = new THREE.Group();
  group.name = 'aerosol-curtain';
  // Visibility is toggled on this inner node so that `group.visible` stays the host's.
  const bank = new THREE.Group();
  bank.name = 'aerosol-curtain-bank';
  bank.visible = false;
  bank.add(lowerStrata, billows.mesh, upperStrata, wisps.mesh);
  group.add(bank);

  let clock = 0;
  let veil = 0;
  let posedAt = Number.NaN;
  let disposed = false;

  function pose(seconds: number): void {
    if (seconds === posedAt) return;
    posedAt = seconds;
    for (let index = 0; index < LAYERS.length; index += 1) {
      const layer = LAYERS[index];
      if (layer === undefined) continue;
      drift[index] = wrap(layer.speed * FREQUENCY_X * seconds, NOISE_PERIOD);
    }
    uniforms.uChurn.value = wrap(CHURN_PER_SECOND * seconds, NOISE_PERIOD);
    advance(billows, seconds);
    advance(wisps, seconds);
  }

  function tick(seconds: number, obscuration: number, reduced: boolean): void {
    if (disposed) return;
    if (Number.isFinite(seconds)) clock = clamp(seconds, -MAX_SECONDS, MAX_SECONDS);
    if (Number.isFinite(obscuration)) veil = clamp(obscuration, 0, 1);

    const shown = veil >= MIN_OBSCURATION;
    bank.visible = shown;
    uniforms.uObscuration.value = shown ? veil : 0;
    uniforms.uColumn.value = shown ? FULL_COLUMN * veil * Math.sqrt(veil) : 0;
    if (shown) pose(reduced ? REDUCED_POSE_SECONDS : clock);
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    group.remove(bank);
    billows.mesh.dispose();
    wisps.mesh.dispose();
    lowerStrata.geometry.dispose();
    billows.mesh.geometry.dispose();
    upperStrata.geometry.dispose();
    wisps.mesh.geometry.dispose();
    strataMaterial.dispose();
    billowMaterial.dispose();
    wispMaterial.dispose();
  }

  pose(REDUCED_POSE_SECONDS);
  return { group, tick, dispose };
}
