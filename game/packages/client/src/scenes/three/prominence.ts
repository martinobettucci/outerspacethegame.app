/** @spec docs/BACKLOG.md#O2-19 | docs/FLIGHT.md §17 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §2 | docs/DESIGN_SYSTEM_APP.md §14.34 | docs/DAT.md §14.16 | docs/MANUAL_PLAN.md §10.13 */
import * as T from 'three';

/**
 * Stellar prominences: braided magnetic flux ropes anchored in the photosphere
 * of an opaque unit sphere (origin, Y up) that the caller draws separately.
 *
 * Every rope axis is a cubic Bézier whose four control points are baked once.
 * The GPU does the rest: strands coil around the axis, plasma is advected along
 * it, and droplets ride exactly the same curve. A frame therefore only writes
 * four numbers, and any instant can be shown in any order.
 *
 * Two draw calls: instanced camera-facing ribbons, then points.
 */

export type ProminenceTint = 'hot' | 'cold' | 'gas';

export interface Prominence {
  /** Purely decorative: ignores raycasts. Scale it uniformly, rotate it freely. */
  readonly root: T.Group;
  /**
   * @param seconds any finite time, in any order; the motion loops seamlessly
   * @param still reduced motion: holds the steady pose of time 0
   * @param pixelRadius on-screen star radius, in drawing-buffer pixels
   */
  tick(seconds: number, still: boolean, pixelRadius: number): void;
  /** Frees GPU resources and detaches the root. Safe to call repeatedly. */
  dispose(): void;
}

type Random = () => number;
type Controls = readonly [T.Vector3, T.Vector3, T.Vector3, T.Vector3];

interface Rope {
  readonly controls: Controls;
  readonly radius: number;
  readonly twist: number;
  /** Whole journeys along the loop per PERIOD; an integer keeps time seamless. */
  readonly cycles: number;
}

/** Per-strand or per-droplet columns, consumed by the PATH shader chunk. */
interface Columns {
  readonly p0: number[];
  readonly p1: number[];
  readonly p2: number[];
  readonly p3: number[];
  /** Coil radius, coil angle, twist. */
  readonly rope: number[];
  /** Phase, cycles, half-size, then luminosity (strands) or kind (droplets). */
  readonly trait: number[];
}

const TAU = Math.PI * 2;
/** Seconds before the whole choreography returns to its first pose. */
const PERIOD = 360;
const SEGMENTS = 36;
const STRANDS_PER_ROPE = 7;
const DROPS_PER_CLUMP = 5;
const MIN_PIXELS = 8;
const MAX_PIXELS = 4096;
const FALLBACK_PIXELS = 64;
/** Covers coil, turbulence, breathing and pixel-floored sprite sizes. */
const MOTION_MARGIN = 0.3;

/** [size, ropes] by longitude: large and small regions alternate; 24 ropes. */
const REGIONS: readonly (readonly [number, number])[] = [
  [1, 6],
  [0.46, 3],
  [0.78, 4],
  [0.58, 4],
  [0.86, 5],
  [0.4, 2],
];

/** [cool plasma, body, crest]. "gas" is read as rose hydrogen-alpha emission. */
const PALETTES: Readonly<Record<ProminenceTint, readonly [number, number, number]>> = {
  hot: [0x9a3f18, 0xff7a22, 0xfff1dc],
  cold: [0x35536e, 0x86aecf, 0xeef6ff],
  gas: [0x82303a, 0xf0705a, 0xffe9e2],
};

/** Shared trajectory: Bézier axis, coil around it, then travelling turbulence. */
const PATH = /* glsl */ `
#define TAU 6.28318530718
uniform float uTurn;
attribute vec3 p0;
attribute vec3 p1;
attribute vec3 p2;
attribute vec3 p3;
attribute vec3 rope;
attribute vec4 trait;

vec3 path(float s) {
  float r = 1.0 - s;
  vec3 axis = r * r * r * p0 + 3.0 * r * r * s * p1 + 3.0 * r * s * s * p2 + s * s * s * p3;
  vec3 slope = r * r * (p1 - p0) + 2.0 * r * s * (p2 - p1) + s * s * (p3 - p2);
  vec3 plane = normalize(cross(p3 - p0, p1 + p2 - p0 - p3));
  vec3 n = normalize(cross(slope, plane));
  vec3 b = normalize(cross(n, slope));
  // Zero at both feet: field lines stay anchored while their crowns drift.
  float lift = 4.0 * r * s;
  // Integer multiples of uTurn only, so that the period has no seam.
  float slow = TAU * (uTurn * 9.0 + trait.x);
  float angle = rope.y + rope.z * s + 0.45 * sin(slow + 5.0 * s);
  vec2 coil = rope.x * mix(0.4, 1.0, lift) * vec2(cos(angle), sin(angle));
  vec2 drift = vec2(
    sin(13.0 * s - TAU * uTurn * 24.0 + trait.x * 40.0),
    sin(8.3 * s - TAU * uTurn * 17.0 + trait.x * 71.0));
  drift += 0.4 * sin(23.0 * s - TAU * uTurn * 31.0 + trait.x * vec2(97.0, 53.0));
  coil += 0.010 * lift * drift;
  return (axis + n * coil.x + b * coil.y) * (1.0 + 0.012 * lift * sin(slow));
}
`;

/** Analytic occlusion by the unit sphere; works with any star tessellation. */
const SIGHT = /* glsl */ `
uniform float uPx;

// p: position in star radii from the centre; eye: unit vector to the observer.
float visibility(vec3 p, vec3 eye) {
  float ahead = dot(p, eye);
  float gap = sqrt(max(dot(p, p) - ahead * ahead, 0.0));
  // Behind the star the sight line must clear the limb; in front only altitude
  // matters. The two measures agree where they meet, so nothing pops.
  float feather = max(0.03, 1.5 * uPx);
  float clearance = smoothstep(1.0, 1.0 + feather, ahead < 0.0 ? gap : length(p));
  // Additive light over the bright disc is held back to preserve the surface.
  float disc = ahead > 0.0 ? 1.0 - smoothstep(0.82, 1.0, gap) : 0.0;
  return clearance * mix(1.0, 0.45, disc);
}
`;

const PIXEL_SPAN = /* glsl */ `
// Star radii covered by one pixel at view depth z.
float pixelSpan(float z) {
  float nearer = z / min(modelViewMatrix[3].z, -0.0001);
  return uPx * (isOrthographic ? 1.0 : clamp(nearer, 0.25, 4.0));
}
`;

const STRAND_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
${PATH}
${SIGHT}
${PIXEL_SPAN}
varying vec3 vRel;
varying vec3 vRay;
varying vec2 vStrand;
varying float vGain;
flat varying vec3 vKnit;

void main() {
  float s = position.x;
  float lift = 4.0 * s * (1.0 - s);
  vec3 here = path(s);
  vec4 view = modelViewMatrix * vec4(here, 1.0);
  vec3 tangent = normalize(mat3(modelViewMatrix) * (path(s + 0.004) - here));
  vec3 eye = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-view.xyz);
  vec3 side = cross(tangent, eye);
  float facing = length(side);
  float unit = length(modelViewMatrix[0].xyz);

  // Never thinner than a pixel: a wider ribbon is dimmed in proportion, so the
  // overall brightness is the same at 16 px as in close-up, without shimmer.
  float wide = trait.z * mix(0.5, 1.0, lift);
  float drawn = max(wide, 0.7 * pixelSpan(view.z));
  view.xyz += side / max(facing, 0.0001) * position.y * drawn * unit;

  // Strands seen end-on or converging at the feet would otherwise pile up.
  vGain = trait.w * wide / drawn * mix(0.35, 1.0, facing) * mix(0.5, 1.0, lift);
  vRel = (view.xyz - modelViewMatrix[3].xyz) / unit;
  vRay = isOrthographic ? vec3(0.0, 0.0, 1.0) : -view.xyz;
  vStrand = position.xy;
  vKnit = vec3(trait.x * 97.0, fract(trait.x + trait.y * uTurn), trait.w);
  gl_Position = projectionMatrix * view;
  #include <logdepthbuf_vertex>
}
`;

const STRAND_FRAGMENT = /* glsl */ `
#include <logdepthbuf_pars_fragment>
#define TAU 6.28318530718
${SIGHT}
uniform float uDetail;
uniform float uGain;
uniform vec3 uDeep;
uniform vec3 uBody;
uniform vec3 uCrest;
varying vec3 vRel;
varying vec3 vRay;
varying vec2 vStrand;
varying float vGain;
flat varying vec3 vKnit;

float lattice(float cell, float salt) {
  vec3 q = fract(vec3(cell, salt, cell) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Value noise with period 1 in x, so advected plasma wraps without a seam.
float ripple(float x, float cells, float salt) {
  float cell = floor(x * cells);
  float f = x * cells - cell;
  f = f * f * (3.0 - 2.0 * f);
  return mix(lattice(mod(cell, cells), salt), lattice(mod(cell + 1.0, cells), salt), f);
}

void main() {
  #include <logdepthbuf_fragment>
  float s = vStrand.x;
  float x = vStrand.y;
  float salt = vKnit.x;
  // Time of flight: plasma climbs, lingers at the crown, then falls back.
  float travel = s - 0.35 * sin(TAU * s) / TAU - vKnit.y;
  float broad = ripple(travel, 5.0, salt);
  float knots = ripple(travel, 17.0, salt + 3.0);

  // Filaments inside the ribbon, meandering between a few lanes.
  float lane = 2.0 * x + 1.6 * (broad - 0.5) + 8.0;
  float row = floor(lane);
  float grain = mix(
    ripple(travel, 41.0, salt + row * 5.0),
    ripple(travel, 41.0, salt + row * 5.0 + 5.0),
    smoothstep(0.0, 1.0, lane - row));
  grain = mix(0.5, grain, uDetail);

  // Real gaps between condensations: threads, never a continuous outline.
  float density = smoothstep(0.28, 0.82, 0.5 * broad + 0.3 * knots + 0.2 * grain);
  float body = (1.0 - x * x) * (1.0 - x * x);
  float offset = x - 0.5 * (knots - 0.5);
  float ridge = body * exp(-12.0 * offset * offset);
  // Diffuse veils (low luminosity) carry no white-hot crest.
  float crest = ridge * smoothstep(0.5, 0.95, density) * smoothstep(0.2, 0.5, vKnit.z);

  float light = vGain * (0.34 * body * (0.1 + 0.9 * density) + 0.42 * crest);
  float alpha = min(light * uGain * visibility(vRel, normalize(vRay)), 0.55);
  if (alpha < 0.002) discard;
  vec3 colour = mix(uDeep, uBody, smoothstep(0.1, 0.8, 0.75 * density + 0.25 * ridge));
  colour = mix(colour, uCrest, 0.85 * crest);
  gl_FragColor = vec4(colour, alpha);
  #include <colorspace_fragment>
}
`;

const DROP_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
${PATH}
${SIGHT}
${PIXEL_SPAN}
uniform float uGain;
varying vec2 vAxis;
varying float vLight;
varying float vStretch;
varying float vHeat;

void main() {
  float turn = fract(trait.x + trait.y * uTurn);
  float s = turn + 0.45 * sin(TAU * turn) / TAU;
  vec3 here = path(s);
  vec4 view = modelViewMatrix * vec4(here, 1.0);
  vec3 heading = mat3(modelViewMatrix) * (path(s + 0.004) - here);
  vec3 ray = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-view.xyz);
  vec3 rel = (view.xyz - modelViewMatrix[3].xyz) / length(modelViewMatrix[0].xyz);

  // Rain condenses near the crown and falls; ejecta rise and thin out. Both are
  // dark when their journey restarts.
  float rain = smoothstep(0.3, 0.55, s) * (1.0 - smoothstep(0.93, 1.0, s));
  float ejecta = smoothstep(0.02, 0.12, s) * (1.0 - smoothstep(0.45, 0.85, s));
  float extent = trait.z / pixelSpan(view.z);
  float drawn = clamp(extent, 0.8, 14.0);

  vLight = mix(rain, 0.7 * ejecta, trait.w) * min(extent / 0.8, 1.0)
    * uGain * visibility(rel, ray);
  vHeat = mix(0.75 - 0.5 * s, 1.0 - s, trait.w);
  vStretch = smoothstep(1.5, 4.0, drawn);
  // Screen direction of travel, including the perspective term.
  vec2 aim = isOrthographic ? heading.xy : heading.xy * -view.z + view.xy * heading.z;
  vAxis = aim / max(length(aim), 0.0000001);

  gl_PointSize = 2.0 * drawn;
  gl_Position = vLight < 0.004 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * view;
  #include <logdepthbuf_vertex>
}
`;

const DROP_FRAGMENT = /* glsl */ `
#include <logdepthbuf_pars_fragment>
uniform vec3 uBody;
uniform vec3 uCrest;
varying vec2 vAxis;
varying float vLight;
varying float vStretch;
varying float vHeat;

void main() {
  #include <logdepthbuf_fragment>
  vec2 q = vec2(2.0 * gl_PointCoord.x - 1.0, 1.0 - 2.0 * gl_PointCoord.y);
  float along = dot(q, vAxis);
  float across = dot(q, vec2(-vAxis.y, vAxis.x)) * mix(1.0, 2.8, vStretch);
  float body = max(0.0, 1.0 - along * along - across * across);
  // A compact head leads the streak once there are enough pixels to show it.
  float lead = along - 0.35 * vStretch;
  float head = body * exp(-9.0 * (lead * lead + across * across));
  float alpha = min(vLight * (0.4 * body * body + 0.35 * head), 0.5);
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(mix(uBody, uCrest, clamp(head * vHeat, 0.0, 1.0)), alpha);
  #include <colorspace_fragment>
}
`;

/** Mulberry32: tiny, well distributed, identical on every engine. */
function createRandom(seed: number): Random {
  const unit = Number.isFinite(seed) ? T.MathUtils.euclideanModulo(seed, 1) : 0;
  let state = Math.floor(unit * 0x1_0000_0000) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

/** Symmetric deviation in [-amount, amount). */
const jitter = (random: Random, amount: number): number => (random() * 2 - 1) * amount;

/** Lays arcades of sheared loops across the neutral line of each active region. */
function buildRopes(random: Random): Rope[] {
  const ropes: Rope[] = [];
  const origin = random() * TAU;
  REGIONS.forEach(([baseSize, count], region) => {
    const size = baseSize * (1 + jitter(random, 0.08));
    const longitude = origin + ((region + jitter(random, 0.22)) * TAU) / REGIONS.length;
    const latitude = (region % 2 === 0 ? 1 : -1) * (0.2 + random() * 0.5);
    const centre = new T.Vector3().setFromSphericalCoords(1, Math.PI / 2 - latitude, longitude);
    const east = new T.Vector3(0, 1, 0).cross(centre).normalize();
    const along = east.applyAxisAngle(centre, jitter(random, 0.75));
    const across = centre.clone().cross(along);

    for (let index = 0; index < count; index += 1) {
      const slot = (index / (count - 1)) * 2 - 1;
      // Taller in the middle of the arcade, with uneven crowns.
      const shell = 0.95 - 0.65 * slot * slot - random() * 0.25;
      const spread = size * (0.14 + 0.13 * shell);
      const height = size * (0.28 + 0.44 * shell);
      const shear = size * 0.07 * (0.5 + random());
      const foot = (sign: number): T.Vector3 =>
        centre
          .clone()
          .addScaledVector(along, slot * size * 0.22 + sign * shear + jitter(random, size * 0.02))
          .addScaledVector(across, sign * spread)
          .normalize();
      // Guides leave radially, splay outwards and lean independently, which
      // gives each loop torsion instead of a flat semicircle.
      const guide = (base: T.Vector3, sign: number): T.Vector3 =>
        base
          .clone()
          .multiplyScalar(1 + height)
          .addScaledVector(along, height * jitter(random, 0.25))
          .addScaledVector(across, sign * height * 0.2);
      const a = foot(-1);
      const b = foot(1);
      const guideA = guide(a, -1);
      const guideB = guide(b, 1);
      ropes.push({
        controls: random() < 0.5 ? [a, guideA, guideB, b] : [b, guideB, guideA, a],
        radius: size * (0.022 + 0.022 * random()),
        twist: (random() < 0.5 ? -1 : 1) * (2.5 + 3 * random()),
        cycles: 12 + Math.floor(random() * 8),
      });
    }
  });
  return ropes;
}

const createColumns = (): Columns => ({ p0: [], p1: [], p2: [], p3: [], rope: [], trait: [] });

function append(
  columns: Columns,
  [p0, p1, p2, p3]: Controls,
  rope: readonly [number, number, number],
  trait: readonly [number, number, number, number],
): void {
  columns.p0.push(p0.x, p0.y, p0.z);
  columns.p1.push(p1.x, p1.y, p1.z);
  columns.p2.push(p2.x, p2.y, p2.z);
  columns.p3.push(p3.x, p3.y, p3.z);
  columns.rope.push(...rope);
  columns.trait.push(...trait);
}

/** One soft veil plus six fine strands coiled around each rope axis. */
function buildStrands(ropes: readonly Rope[], random: Random): Columns {
  const columns = createColumns();
  for (const { controls, radius, twist, cycles } of ropes) {
    append(columns, controls, [0, 0, 0], [random(), cycles, radius * 1.3, 0.16]);
    for (let index = 1; index < STRANDS_PER_ROPE; index += 1) {
      const angle = (index / (STRANDS_PER_ROPE - 1)) * TAU + jitter(random, 0.4);
      append(
        columns,
        controls,
        [radius * (0.35 + 0.65 * Math.sqrt(random())), angle, twist + jitter(random, 0.6)],
        [random(), cycles + Math.floor(random() * 3), 0.0045 + 0.005 * random(), 0.55 + 0.45 * random()],
      );
    }
  }
  return columns;
}

/**
 * Droplets travel in small cohesive clumps, whose shifting silhouettes invite
 * pareidolia. Every other rope also throws a clump of ejecta on a taller arc.
 */
function buildDrops(ropes: readonly Rope[], random: Random): Columns {
  const columns = createColumns();
  ropes.forEach(({ controls, radius, twist, cycles }, index) => {
    const [p0, p1, p2, p3] = controls;
    const raised: Controls = [
      p0,
      new T.Vector3().lerpVectors(p0, p1, 1.18),
      new T.Vector3().lerpVectors(p3, p2, 1.18),
      p3,
    ];
    const clumps = index % 2 === 0 ? 3 : 2;
    for (let clump = 0; clump < clumps; clump += 1) {
      const ejecta = clump === 2;
      const phase = random();
      const angle = random() * TAU;
      const pace = cycles + 2 + Math.floor(random() * 4);
      for (let drop = 0; drop < DROPS_PER_CLUMP; drop += 1) {
        append(
          columns,
          ejecta ? raised : controls,
          [radius * (ejecta ? 1.2 + random() : 0.5 + 0.9 * random()), angle + jitter(random, 1.3), twist],
          [
            phase + jitter(random, 0.045),
            pace,
            ejecta ? 0.008 + 0.007 * random() : 0.011 + 0.008 * random(),
            ejecta ? 1 : 0,
          ],
        );
      }
    }
  });
  return columns;
}

/** Radius that contains the curves (convex hull property) and all their motion. */
function reachOf(columns: Columns): number {
  let furthest = 1;
  for (const points of [columns.p0, columns.p1, columns.p2, columns.p3]) {
    const point = new T.Vector3();
    for (let offset = 0; offset < points.length; offset += 3) {
      furthest = Math.max(furthest, point.fromArray(points, offset).length());
    }
  }
  return furthest + MOTION_MARGIN;
}

function createStrandGeometry(columns: Columns): T.InstancedBufferGeometry {
  const geometry = new T.InstancedBufferGeometry();
  // Template vertices hold (position along the loop, side, 0), not coordinates.
  const template: number[] = [];
  const indices: number[] = [];
  for (let step = 0; step <= SEGMENTS; step += 1) {
    template.push(step / SEGMENTS, -1, 0, step / SEGMENTS, 1, 0);
    if (step < SEGMENTS) {
      const base = step * 2;
      indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  }
  const column = (data: readonly number[], size: number): T.InstancedBufferAttribute =>
    new T.InstancedBufferAttribute(new Float32Array(data), size);
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(template), 3));
  geometry.setAttribute('p0', column(columns.p0, 3));
  geometry.setAttribute('p1', column(columns.p1, 3));
  geometry.setAttribute('p2', column(columns.p2, 3));
  geometry.setAttribute('p3', column(columns.p3, 3));
  geometry.setAttribute('rope', column(columns.rope, 3));
  geometry.setAttribute('trait', column(columns.trait, 4));
  geometry.instanceCount = columns.trait.length / 4;
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), reachOf(columns));
  return geometry;
}

function createDropGeometry(columns: Columns): T.BufferGeometry {
  const geometry = new T.BufferGeometry();
  const column = (data: readonly number[], size: number): T.BufferAttribute =>
    new T.BufferAttribute(new Float32Array(data), size);
  const feet = column(columns.p0, 3);
  // Three derives the number of points using the position attribute; both names share a buffer.
  geometry.setAttribute('position', feet);
  geometry.setAttribute('p0', feet);
  geometry.setAttribute('p1', column(columns.p1, 3));
  geometry.setAttribute('p2', column(columns.p2, 3));
  geometry.setAttribute('p3', column(columns.p3, 3));
  geometry.setAttribute('rope', column(columns.rope, 3));
  geometry.setAttribute('trait', column(columns.trait, 4));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), reachOf(columns));
  return geometry;
}

/**
 * Creates the prominences of one star.
 *
 * @param seed in [0, 1); other finite values wrap, non-finite ones mean 0
 */
export function prominence(seed: number, tint: ProminenceTint): Prominence {
  const random = createRandom(seed);
  const ropes = buildRopes(random);
  const strandGeometry = createStrandGeometry(buildStrands(ropes, random));
  const dropGeometry = createDropGeometry(buildDrops(ropes, random));

  const [deep, body, crest] = PALETTES[tint];
  // Both materials reference these same holders: one write updates both.
  const uniforms = {
    uTurn: { value: 0 },
    uPx: { value: 1 / FALLBACK_PIXELS },
    uDetail: { value: 0 },
    uGain: { value: 1 },
    uDeep: { value: new T.Color(deep) },
    uBody: { value: new T.Color(body) },
    uCrest: { value: new T.Color(crest) },
  };
  const createMaterial = (vertexShader: string, fragmentShader: string): T.ShaderMaterial =>
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      blending: T.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    });
  const strandMaterial = createMaterial(STRAND_VERTEX, STRAND_FRAGMENT);
  const dropMaterial = createMaterial(DROP_VERTEX, DROP_FRAGMENT);

  const strands = new T.Mesh(strandGeometry, strandMaterial);
  strands.name = 'prominence-strands';
  const drops = new T.Points(dropGeometry, dropMaterial);
  drops.name = 'prominence-drops';
  // Template vertices are not coordinates, and decoration must not steal picks.
  strands.raycast = () => {};
  drops.raycast = () => {};

  const root = new T.Group();
  root.name = 'prominence';
  root.add(strands, drops);

  let disposed = false;

  const tick = (seconds: number, still: boolean, pixelRadius: number): void => {
    const time = still || !Number.isFinite(seconds) ? 0 : seconds;
    const pixels = T.MathUtils.clamp(
      Number.isNaN(pixelRadius) ? FALLBACK_PIXELS : pixelRadius,
      MIN_PIXELS,
      MAX_PIXELS,
    );
    // Wrapped in double precision here: shaders only ever see [0, 1].
    uniforms.uTurn.value = T.MathUtils.euclideanModulo(time, PERIOD) / PERIOD;
    uniforms.uPx.value = 1 / pixels;
    uniforms.uDetail.value = T.MathUtils.smoothstep(pixels, 24, 140);
    uniforms.uGain.value = T.MathUtils.lerp(1.4, 1, uniforms.uDetail.value);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    root.clear();
    strandGeometry.dispose();
    dropGeometry.dispose();
    strandMaterial.dispose();
    dropMaterial.dispose();
  };

  tick(0, true, FALLBACK_PIXELS);
  return { root, tick, dispose };
}
