/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Survey frame: a transparent scan layer and a brass sextant laid over a
 * painted planet (origin, radius 1, Y up) seen from one fixed camera.
 *
 * Conventions
 * - A *bearing* is an angle in radians, clockwise on screen from the top.
 * - The *instrument* space faces the camera: +X right, +Y up, +Z to the viewer.
 * - `rho` is the distance to the instrument's Z axis, `z` the height along it.
 *
 * The module adds no light, reads no DOM and owns no renderer. Its materials
 * carry their own bounded shading, so the host lighting is left untouched.
 */
import * as THREE from 'three';

const TURN = Math.PI * 2;
const DEGREE = Math.PI / 180;

/** Fixed inspection camera for which the frame is composed. */
export const SURVEY_CAMERA = {
  position: [1.25, 0.6, 3],
  verticalFov: 49,
} as const;

/** Radius of the scan layer above the unit planet. */
export const HOVER_RADIUS = 1.014;
/** Largest number of filed positions the instrument can tell apart. */
export const MAX_STATIONS = 5;
/** Hard ceiling on draw calls; the frame uses fewer. */
export const DRAW_BUDGET = 24;

/** Slow periods and small amplitudes; every motion is continuous. */
export const SURVEY_MOTION = {
  sweepPeriod: 18,
  pitchPeriod: 13,
  yawPeriod: 17,
  glintPeriod: 11,
  settleSeconds: 1.6,
  swayAmplitude: 0.024,
} as const;

/** Peak opacities of the scan layer. Blending is never additive. */
export const SCAN_OPACITY = {
  line: 0.5,
  fan: 0.12,
  rung: 0.14,
  veil: 0.045,
  aim: 0.1,
} as const;

/** Angular length and decay of the phosphor fan, in radians. */
export const PHOSPHOR = {
  span: 24 * DEGREE,
  decay: 0.12,
} as const;

const GLINT_REST = 0.42;
const GLINT_SWING = 0.1;

const CAMERA_DISTANCE = Math.hypot(...SURVEY_CAMERA.position);
const CAMERA_LONGITUDE = Math.atan2(SURVEY_CAMERA.position[0], SURVEY_CAMERA.position[2]);
const REST_SWEEP = CAMERA_LONGITUDE + 38 * DEGREE;

/** Station 0 sits off the cardinals, so no station ever covers one. */
const FIRST_STATION = 24 * DEGREE;
const READING_STEP = 10 * DEGREE;

const LIMB_HALF_SPAN = 32.5 * DEGREE;
const LIMB_FACE_Z = 0.114;
const CARRIAGE_HALF_SPAN = 3.5 * DEGREE;
const CARRIAGE_FACE_Z = 0.126;
const MARK_LIFT = 0.0012;
const TICK_LAYER_Z = -0.12;
const STATION_RHO = 1.235;

const SIGHT_POLAR = 30 * DEGREE;
const SIGHT_DISTANCE = 1.1;
const LENS_RADIUS = 0.061;
const LENS_SAGITTA = 0.012;

type ProfilePoint = readonly [rho: number, z: number];

const LIMB_PROFILE: readonly ProfilePoint[] = [
  [1.219, 0.084],
  [1.281, 0.084],
  [1.285, 0.088],
  [1.285, 0.11],
  [1.281, LIMB_FACE_Z],
  [1.276, LIMB_FACE_Z],
  [1.274, 0.11],
  [1.27, 0.11],
  [1.268, LIMB_FACE_Z],
  [1.219, LIMB_FACE_Z],
  [1.215, 0.11],
  [1.215, 0.088],
];

const CARRIAGE_PROFILE: readonly ProfilePoint[] = [
  [1.207, 0.078],
  [1.289, 0.078],
  [1.293, 0.082],
  [1.293, 0.122],
  [1.289, CARRIAGE_FACE_Z],
  [1.207, CARRIAGE_FACE_Z],
  [1.203, 0.122],
  [1.203, 0.082],
];

const BARREL_PROFILE: readonly ProfilePoint[] = [
  [0.063, -0.014],
  [0.07, -0.014],
  [0.073, -0.011],
  [0.073, 0.004],
  [0.07, 0.007],
  [0.07, 0.017],
  [0.067, 0.021],
  [0.064, 0.021],
  [0.062, 0.018],
  [0.062, -0.013],
];

// ---------------------------------------------------------------------------
// Pure sampling
// ---------------------------------------------------------------------------

function positiveModulo(value: number, period: number): number {
  return ((value % period) + period) % period;
}

/** Signed shortest rotation from one bearing to another, in [-PI, PI). */
export function shortestTurn(from: number, to: number): number {
  return positiveModulo(to - from + Math.PI, TURN) - Math.PI;
}

/** Whole number of filed positions, limited to what the frame can show. */
export function normaliseTotal(total: number): number {
  if (!Number.isFinite(total)) return 0;
  return Math.min(MAX_STATIONS, Math.max(0, Math.trunc(total)));
}

/**
 * Bearing of a filed position, or `null` when the index designates none.
 * An invalid index is never redirected to a neighbour: that would point the
 * sight at the wrong result.
 */
export function sampleStationBearing(selected: number, total: number): number | null {
  const count = normaliseTotal(total);
  if (!Number.isInteger(selected) || selected < 0 || selected >= count) return null;
  return FIRST_STATION + (selected * TURN) / count;
}

/** Position of the index arm along the graduated limb: -20° to +20°. */
export function sampleLimbReading(selected: number): number {
  return (selected - (MAX_STATIONS - 1) / 2) * READING_STEP;
}

/** Eased bearing between two stations, always along the shorter way round. */
export function sampleBearingTransition(from: number, to: number, progress: number): number {
  return from + shortestTurn(from, to) * THREE.MathUtils.smootherstep(progress, 0, 1);
}

/** Longitude of the cut line around Y, in [0, 2PI), measured from +Z to +X. */
export function sampleSweepAngle(seconds: number, start: number, reduced: boolean): number {
  if (reduced) return positiveModulo(REST_SWEEP, TURN);
  const { sweepPeriod } = SURVEY_MOTION;
  const travelled = (positiveModulo(seconds, sweepPeriod) / sweepPeriod) * TURN;
  return positiveModulo(start + travelled, TURN);
}

/** Slow tilt of the instrument, in radians. Zero in reduced mode. */
export function sampleSway(seconds: number, period: number, phase: number, reduced: boolean): number {
  if (reduced) return 0;
  const angle = (positiveModulo(seconds, period) / period) * TURN;
  return SURVEY_MOTION.swayAmplitude * Math.sin(angle + phase);
}

/** Opacity of the lens glint. It breathes slowly and never pulses. */
export function sampleGlint(seconds: number, phase: number, reduced: boolean): number {
  if (reduced) return GLINT_REST;
  const { glintPeriod } = SURVEY_MOTION;
  const angle = (positiveModulo(seconds, glintPeriod) / glintPeriod) * TURN;
  return GLINT_REST + GLINT_SWING * Math.sin(angle + phase);
}

/**
 * Relative phosphor intensity behind the line; `lag` is the longitude already
 * swept, in radians. The scan shader evaluates the same curve.
 */
export function samplePhosphor(lag: number): number {
  if (!(lag > 0) || lag >= PHOSPHOR.span) return 0;
  const tail = 1 - THREE.MathUtils.smoothstep(lag, PHOSPHOR.span * 0.6, PHOSPHOR.span);
  return Math.exp(-lag / PHOSPHOR.decay) * tail;
}

const SIGHT_REST = {
  y: SIGHT_DISTANCE * Math.sin(SIGHT_POLAR),
  z: SIGHT_DISTANCE * Math.cos(SIGHT_POLAR),
} as const;

/** Where the camera ray through the sight centre meets the hover sphere. */
function solveAimRest(): { readonly y: number; readonly z: number } {
  const dy = SIGHT_REST.y;
  const dz = SIGHT_REST.z - CAMERA_DISTANCE;
  const length = Math.hypot(dy, dz);
  const along = (CAMERA_DISTANCE * dz) / length;
  const reach = -along - Math.sqrt(along ** 2 - CAMERA_DISTANCE ** 2 + HOVER_RADIUS ** 2);
  return { y: (dy / length) * reach, z: CAMERA_DISTANCE + (dz / length) * reach };
}

const AIM_REST = solveAimRest();

function makeFacing(): THREE.Quaternion {
  const [x, y, z] = SURVEY_CAMERA.position;
  const basis = new THREE.Matrix4().lookAt(
    new THREE.Vector3(x, y, z),
    new THREE.Vector3(),
    new THREE.Vector3(0, 1, 0),
  );
  return new THREE.Quaternion().setFromRotationMatrix(basis);
}

const FACING = makeFacing();

/** Point of the hover sphere seen through the sight, in root coordinates. */
export function sampleAimPoint(bearing: number, target = new THREE.Vector3()): THREE.Vector3 {
  return target
    .set(AIM_REST.y * Math.sin(bearing), AIM_REST.y * Math.cos(bearing), AIM_REST.z)
    .applyQuaternion(FACING);
}

/** Small deterministic generator (mulberry32); a non-finite seed counts as 0. */
export function makeSeededRandom(seed: number): () => number {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`No item at index ${index}`);
  return item;
}

/**
 * Sweeps a closed profile around Z, centred on +Y, with hard machined edges.
 * The profile runs counter-clockwise in the (rho, z) plane. Partial arcs are
 * capped; a half span of PI produces a closed ring.
 */
export function buildArcSweep(
  profile: readonly ProfilePoint[],
  halfSpan: number,
  segments: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const pushVertex = (point: ProfilePoint, angle: number): void => {
    positions.push(point[0] * Math.sin(angle), point[0] * Math.cos(angle), point[1]);
  };

  profile.forEach((start, edge) => {
    const end = at(profile, (edge + 1) % profile.length);
    const dRho = end[0] - start[0];
    const dZ = end[1] - start[1];
    const length = Math.hypot(dRho, dZ);
    const base = positions.length / 3;
    for (let step = 0; step <= segments; step += 1) {
      const angle = -halfSpan + (2 * halfSpan * step) / segments;
      pushVertex(start, angle);
      pushVertex(end, angle);
      const nx = (dZ / length) * Math.sin(angle);
      const ny = (dZ / length) * Math.cos(angle);
      const nz = -dRho / length;
      normals.push(nx, ny, nz, nx, ny, nz);
      if (step < segments) {
        const a = base + step * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  });

  if (halfSpan < Math.PI - 1e-9) {
    const contour = profile.map(([rho, z]) => new THREE.Vector2(rho, z));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const side of [-1, 1] as const) {
      const angle = side * halfSpan;
      const base = positions.length / 3;
      for (const point of profile) {
        pushVertex(point, angle);
        normals.push(side * Math.cos(angle), -side * Math.sin(angle), 0);
      }
      for (const face of faces) {
        const a = at(face, 0);
        const b = at(face, 1);
        const c = at(face, 2);
        const pa = at(profile, a);
        const pb = at(profile, b);
        const pc = at(profile, c);
        const area = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]);
        // Orient each triangle explicitly, whatever the triangulator returned.
        if (area * side > 0) indices.push(base + a, base + b, base + c);
        else indices.push(base + a, base + c, base + b);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

function roundProfile(rho: number, z: number, radius: number, sides: number): ProfilePoint[] {
  return Array.from({ length: sides }, (_, side): ProfilePoint => {
    const angle = (side / sides) * TURN;
    return [rho + radius * Math.cos(angle), z + radius * Math.sin(angle)];
  });
}

/** One wire of the index arm, arching over the planet from limb to sight. */
function buildArmWire(): THREE.BufferGeometry {
  const slope = Math.hypot(SIGHT_REST.y, CAMERA_DISTANCE - SIGHT_REST.z);
  const endY = SIGHT_REST.y + (0.066 * (CAMERA_DISTANCE - SIGHT_REST.z)) / slope;
  const endZ = SIGHT_REST.z + (0.066 * SIGHT_REST.y) / slope;
  const startY = 1.225;
  const startZ = 0.115;
  const startPolar = Math.atan2(startY, startZ);
  const endPolar = Math.atan2(endY, endZ);
  const startDistance = Math.hypot(startY, startZ);
  const endDistance = Math.hypot(endY, endZ);
  const points = Array.from({ length: 13 }, (_, index) => {
    const t = index / 12;
    const polar = THREE.MathUtils.lerp(startPolar, endPolar, t);
    const distance = THREE.MathUtils.lerp(startDistance, endDistance, t);
    return new THREE.Vector3(0, distance * Math.sin(polar), distance * Math.cos(polar));
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, 0.0042, 8, false);
}

/** Shallow spherical cap, base at z = 0, bulging towards the viewer. */
function buildLens(): THREE.BufferGeometry {
  const curvature = (LENS_RADIUS ** 2 + LENS_SAGITTA ** 2) / (2 * LENS_SAGITTA);
  const halfAngle = Math.asin(LENS_RADIUS / curvature);
  return new THREE.SphereGeometry(curvature, 32, 8, 0, TURN, 0, halfAngle)
    .rotateX(Math.PI / 2)
    .translate(0, 0, -curvature * Math.cos(halfAngle));
}

interface Mark {
  readonly bearing: number;
  readonly inner: number;
  readonly outer: number;
  readonly width: number;
  readonly tone: number;
}

/** Ticks every 5°, longer every 15°, bold at the cardinals, doubled at north. */
function orbitalMarks(): Mark[] {
  const marks: Mark[] = [];
  for (let degrees = 0; degrees < 360; degrees += 5) {
    const bearing = degrees * DEGREE;
    if (degrees % 90 === 0) {
      const cardinal = { inner: 1.145, outer: 1.2, width: 0.0065, tone: 0.78 };
      if (degrees === 0) {
        marks.push({ ...cardinal, bearing: -0.007 }, { ...cardinal, bearing: 0.007 });
      } else {
        marks.push({ ...cardinal, bearing });
      }
    } else if (degrees % 15 === 0) {
      marks.push({ bearing, inner: 1.145, outer: 1.178, width: 0.0048, tone: 0.44 });
    } else {
      marks.push({ bearing, inner: 1.145, outer: 1.165, width: 0.0042, tone: 0.3 });
    }
  }
  return marks;
}

/** Limb graduation: 2° divisions with long marks every 10°. */
function limbMarks(): Mark[] {
  return Array.from({ length: 31 }, (_, index) => {
    const degrees = index * 2 - 30;
    const major = degrees % 10 === 0;
    return {
      bearing: degrees * DEGREE,
      inner: major ? 1.224 : 1.244,
      outer: 1.262,
      width: major ? 0.0075 : 0.0045,
      tone: major ? 0.92 : 0.66,
    };
  });
}

// ---------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------

const SURFACE_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vLocal;
varying vec3 vNormalView;
varying vec3 vToEye;

void main() {
  vec3 localNormal = normal;
  vec4 placed = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    mat3 turn = mat3(instanceMatrix);
    localNormal /= vec3(dot(turn[0], turn[0]), dot(turn[1], turn[1]), dot(turn[2], turn[2]));
    localNormal = turn * localNormal;
    placed = instanceMatrix * placed;
  #endif
  vec4 eye = modelViewMatrix * placed;
  vLocal = position;
  vNormalView = normalMatrix * localNormal;
  vToEye = -eye.xyz;
  gl_Position = projectionMatrix * eye;
  #include <logdepthbuf_vertex>
}
`;

const SCAN_FRAGMENT = /* glsl */ `
#include <logdepthbuf_pars_fragment>
uniform vec2 uSweep;
uniform vec3 uAim;
uniform float uAimShown;
uniform float uGrainPhase;
uniform float uFanSpan;
uniform float uFanDecay;
uniform float uLineOpacity;
uniform float uFanOpacity;
uniform float uRungOpacity;
uniform float uVeilOpacity;
uniform float uAimOpacity;
uniform vec3 uCyan;
uniform vec3 uPhosphor;
uniform vec3 uWarm;
varying vec3 vLocal;
varying vec3 vNormalView;
varying vec3 vToEye;

void lay(inout vec3 premultiplied, inout float alpha, vec3 tint, float cover) {
  premultiplied = tint * cover + premultiplied * (1.0 - cover);
  alpha = cover + alpha * (1.0 - cover);
}

void main() {
  #include <logdepthbuf_fragment>
  vec3 p = normalize(vLocal);
  vec3 heading = vec3(uSweep.x, 0.0, uSweep.y);
  vec3 advance = vec3(uSweep.y, 0.0, -uSweep.x);
  float ahead = dot(p, advance);
  float along = dot(p, heading);
  float axis = length(p.xz);

  // Derivatives are taken on continuous quantities only: no seam, no sparkle.
  float linePixel = max(fwidth(ahead), 1e-5);
  float latitude = asin(clamp(p.y, -1.0, 1.0)) * 3.8197186;
  float rungPixel = max(fwidth(latitude), 1e-4);

  float facing = max(dot(normalize(vNormalView), normalize(vToEye)), 0.0);
  float pole = smoothstep(0.06, 0.30, axis);
  float limb = smoothstep(0.02, 0.20, facing);

  float line = 1.0 - smoothstep(0.35, 1.1, abs(ahead) / linePixel);
  line *= smoothstep(0.0, 0.02, along) * pole * limb;

  float lag = atan(-ahead, axis < 1e-4 ? 1.0 : along);
  float fan = 0.0;
  if (lag > 0.0 && lag < uFanSpan) {
    fan = exp(-lag / uFanDecay) * (1.0 - smoothstep(uFanSpan * 0.6, uFanSpan, lag));
    fan *= pole * limb;
  }
  float grain = 0.93 + 0.07 * sin(p.y * 61.0 + uGrainPhase) * sin(p.x * 47.0 - p.z * 53.0);

  float rung = abs(fract(latitude + 0.5) - 0.5) / rungPixel;
  rung = (1.0 - smoothstep(0.4, 1.2, rung)) * (1.0 - smoothstep(0.2, 0.5, rungPixel));

  float veil = pow(1.0 - facing, 3.0) * smoothstep(0.0, 0.16, facing);
  float reach = distance(p, uAim) / 0.085;
  float pool = exp(-reach * reach) * uAimShown;

  vec3 premultiplied = vec3(0.0);
  float alpha = 0.0;
  lay(premultiplied, alpha, uPhosphor, veil * uVeilOpacity);
  lay(premultiplied, alpha, uWarm, pool * uAimOpacity);
  lay(premultiplied, alpha, uPhosphor, fan * grain * uFanOpacity);
  lay(premultiplied, alpha, uCyan, rung * fan * uRungOpacity);
  lay(premultiplied, alpha, uCyan, line * uLineOpacity);
  if (alpha < 0.002) discard;

  gl_FragColor = vec4(premultiplied / alpha, alpha);
  #include <colorspace_fragment>
}
`;

const BRASS_FRAGMENT = /* glsl */ `
#include <logdepthbuf_pars_fragment>
uniform vec3 uBrass;
uniform vec3 uSheen;
varying vec3 vLocal;
varying vec3 vNormalView;
varying vec3 vToEye;

void main() {
  #include <logdepthbuf_fragment>
  vec3 n = normalize(vNormalView);
  vec3 toEye = normalize(vToEye);
  vec3 toKey = normalize(vec3(-0.42, 0.68, 0.60));
  float diffuse = max(dot(n, toKey), 0.0);
  float sky = smoothstep(-0.5, 0.95, reflect(-toEye, n).y);
  float highlight = pow(max(dot(n, normalize(toKey + toEye)), 0.0), 48.0);
  float edge = pow(1.0 - max(dot(n, toEye), 0.0), 5.0);

  // Lathe marks follow the arc and vanish before they can alias.
  float turning = length(vLocal.xy) * 420.0;
  float cut = 1.0 + 0.07 * sin(turning) * (1.0 - smoothstep(0.8, 2.2, fwidth(turning)));

  vec3 color = uBrass * (0.34 + 0.52 * diffuse + 0.55 * sky) * cut;
  color += uSheen * (0.34 * highlight + 0.10 * edge);
  gl_FragColor = vec4(min(color, vec3(0.55)), 1.0);
  #include <colorspace_fragment>
}
`;

const MARK_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aTone;
varying vec2 vMarkUv;
varying float vTone;

void main() {
  vMarkUv = uv;
  vTone = aTone;
  vec4 placed = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    placed = instanceMatrix * placed;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * placed;
  #include <logdepthbuf_vertex>
}
`;

const MARK_FRAGMENT = /* glsl */ `
#include <logdepthbuf_pars_fragment>
uniform vec3 uInk;
uniform vec3 uRecess;
uniform float uEngraved;
varying vec2 vMarkUv;
varying float vTone;

void main() {
  #include <logdepthbuf_fragment>
  vec2 pixel = max(fwidth(vMarkUv), vec2(1e-5));
  vec2 inset = clamp(min(vMarkUv, 1.0 - vMarkUv) / pixel, 0.0, 1.0);
  // The shaded wall of the cut appears only where a mark is wide enough.
  float wall = (1.0 - smoothstep(0.0, 0.3, vMarkUv.x)) * (1.0 - smoothstep(0.2, 0.5, pixel.x));
  vec3 color = mix(uInk, uRecess, wall * uEngraved);
  gl_FragColor = vec4(color, vTone * inset.x * inset.y);
  #include <colorspace_fragment>
}
`;

const LENS_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec3 uLamp;
uniform float uLensRadius;
varying vec2 vDisc;
varying vec3 vNormalView;
varying vec3 vToEye;
varying vec3 vToLamp;

void main() {
  vec4 eye = modelViewMatrix * vec4(position, 1.0);
  vDisc = position.xy / uLensRadius;
  vNormalView = normalMatrix * normal;
  vToEye = -eye.xyz;
  vToLamp = normalMatrix * uLamp;
  gl_Position = projectionMatrix * eye;
  #include <logdepthbuf_vertex>
}
`;

const LENS_FRAGMENT = /* glsl */ `
#include <logdepthbuf_pars_fragment>
uniform float uGlint;
uniform vec3 uGlass;
uniform vec3 uWarm;
uniform vec3 uSpark;
varying vec2 vDisc;
varying vec3 vNormalView;
varying vec3 vToEye;
varying vec3 vToLamp;

void lay(inout vec3 premultiplied, inout float alpha, vec3 tint, float cover) {
  premultiplied = tint * cover + premultiplied * (1.0 - cover);
  alpha = cover + alpha * (1.0 - cover);
}

void main() {
  #include <logdepthbuf_fragment>
  vec3 n = normalize(vNormalView);
  vec3 toEye = normalize(vToEye);
  float r = length(vDisc);
  float fresnel = pow(1.0 - max(dot(n, toEye), 0.0), 4.0);
  float mirror = max(dot(n, normalize(normalize(vToLamp) + toEye)), 0.0);
  float spark = min(1.0, pow(mirror, 1200.0) + 0.10 * pow(mirror, 90.0));

  vec2 pixel = max(fwidth(vDisc), vec2(1e-4));
  vec2 hair = 1.0 - smoothstep(vec2(0.3), vec2(1.0), abs(vDisc) / pixel);
  float open = smoothstep(0.34, 0.40, r) * (1.0 - smoothstep(0.90, 0.96, r));

  vec3 premultiplied = vec3(0.0);
  float alpha = 0.0;
  lay(premultiplied, alpha, uGlass, 0.05 + 0.10 * fresnel);
  lay(premultiplied, alpha, uWarm, 0.24 * smoothstep(0.45, 1.0, r));
  lay(premultiplied, alpha, uWarm, 0.62 * max(hair.x, hair.y) * open);
  lay(premultiplied, alpha, uSpark, spark * uGlint);

  gl_FragColor = vec4(premultiplied / alpha, alpha);
  #include <colorspace_fragment>
}
`;

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

export interface SurveyFrame {
  /** Add to the scene at the planet's origin, without rotation or scale. */
  readonly root: THREE.Group;
  /**
   * Poses the frame. An index outside the filed set hides the sight. With
   * `reduced`, the result depends only on `selected` and `total`.
   */
  sample(seconds: number, selected: number, total: number, reduced: boolean): void;
  /** Frees every GPU resource and detaches the root. Safe to call twice. */
  dispose(): void;
}

/** Linear working-space colour, independent of the host exposure. */
function linear(r: number, g: number, b: number): THREE.Color {
  return new THREE.Color().setRGB(r, g, b);
}

function overlayMaterial(
  name: string,
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, THREE.IUniform>,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name,
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.FrontSide,
    toneMapped: false,
  });
}

/** Lamp fixed to the sight, placed so its reflection falls inside the lens. */
function lensLamp(): THREE.Vector3 {
  const facet = new THREE.Vector3(-0.16, 0.2, 1).normalize();
  return facet
    .multiplyScalar(2 * facet.z)
    .sub(new THREE.Vector3(0, 0, 1))
    .normalize();
}

/** Builds the frame. The seed varies only phases, never the reading. */
export function makeSurveyFrame(seed: number): SurveyFrame {
  const random = makeSeededRandom(seed);
  const sweepStart = CAMERA_LONGITUDE + (-65 + random() * 30) * DEGREE;
  const pitchPhase = random() * TURN;
  const yawPhase = random() * TURN;
  const glintPhase = random() * TURN;
  const grainPhase = random() * TURN;

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const instanced = new Set<THREE.InstancedMesh>();

  const register = <T extends THREE.Mesh>(mesh: T, name: string, parent: THREE.Object3D): T => {
    mesh.name = name;
    // The frame always fills the view, and instance counts change over time.
    mesh.frustumCulled = false;
    // Decoration must not intercept picking aimed at the planet.
    mesh.raycast = () => undefined;
    geometries.add(mesh.geometry);
    for (const material of [mesh.material].flat()) materials.add(material);
    if (mesh instanceof THREE.InstancedMesh) instanced.add(mesh);
    parent.add(mesh);
    return mesh;
  };

  const root = new THREE.Group();
  root.name = 'survey-frame';
  const instrument = new THREE.Group();
  instrument.name = 'survey-instrument';
  instrument.quaternion.copy(FACING);
  const sextant = new THREE.Group();
  sextant.name = 'survey-sextant';
  const indexArm = new THREE.Group();
  indexArm.name = 'survey-index-arm';
  const sight = new THREE.Group();
  sight.name = 'survey-sight';
  root.add(instrument);
  instrument.add(sextant);
  sextant.add(indexArm);
  indexArm.add(sight);

  // Scan layer ---------------------------------------------------------------
  const sweepUniform = { value: new THREE.Vector2(0, 1) };
  const aimUniform = { value: new THREE.Vector3(0, 0, 1) };
  const aimShownUniform = { value: 0 };
  const glintUniform = { value: GLINT_REST };

  const scanMaterial = overlayMaterial('survey-scan', SURFACE_VERTEX, SCAN_FRAGMENT, {
    uSweep: sweepUniform,
    uAim: aimUniform,
    uAimShown: aimShownUniform,
    uGrainPhase: { value: grainPhase },
    uFanSpan: { value: PHOSPHOR.span },
    uFanDecay: { value: PHOSPHOR.decay },
    uLineOpacity: { value: SCAN_OPACITY.line },
    uFanOpacity: { value: SCAN_OPACITY.fan },
    uRungOpacity: { value: SCAN_OPACITY.rung },
    uVeilOpacity: { value: SCAN_OPACITY.veil },
    uAimOpacity: { value: SCAN_OPACITY.aim },
    uCyan: { value: linear(0.2, 0.72, 0.78) },
    uPhosphor: { value: linear(0.09, 0.46, 0.5) },
    uWarm: { value: linear(0.86, 0.62, 0.32) },
  });
  const scan = register(
    new THREE.Mesh(new THREE.SphereGeometry(HOVER_RADIUS, 96, 64), scanMaterial),
    'survey-scan',
    root,
  );
  scan.renderOrder = 1;

  // Brass --------------------------------------------------------------------
  const brass = new THREE.ShaderMaterial({
    name: 'survey-brass',
    vertexShader: SURFACE_VERTEX,
    fragmentShader: BRASS_FRAGMENT,
    uniforms: {
      uBrass: { value: linear(0.2, 0.125, 0.05) },
      uSheen: { value: linear(0.95, 0.74, 0.42) },
    },
    toneMapped: false,
  });

  register(new THREE.Mesh(buildArcSweep(LIMB_PROFILE, LIMB_HALF_SPAN, 72), brass), 'survey-limb', sextant);
  register(
    new THREE.Mesh(buildArcSweep(roundProfile(1.365, -0.03, 0.0038, 8), 31 * DEGREE, 48), brass),
    'survey-rail',
    sextant,
  );

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const upward = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3(0, 0, 1);

  const braceCount = 12;
  const braces = register(
    new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), brass, braceCount),
    'survey-braces',
    sextant,
  );
  for (let index = 0; index < braceCount; index += 1) {
    const near = (-30 + index * 5) * DEGREE;
    const far = near + 5 * DEGREE;
    const limbAngle = index % 2 === 0 ? near : far;
    const railAngle = index % 2 === 0 ? far : near;
    const foot = new THREE.Vector3(1.275 * Math.sin(limbAngle), 1.275 * Math.cos(limbAngle), 0.09);
    const head = new THREE.Vector3(1.365 * Math.sin(railAngle), 1.365 * Math.cos(railAngle), -0.03);
    const span = head.clone().sub(foot);
    const length = span.length();
    rotation.setFromUnitVectors(upward, span.divideScalar(length));
    position.addVectors(foot, head).multiplyScalar(0.5);
    braces.setMatrixAt(index, matrix.compose(position, rotation, scale.set(0.0024, length, 0.0024)));
  }

  const stops = register(
    new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.007, 0.008, 0.008, 16).rotateX(Math.PI / 2),
      brass,
      2,
    ),
    'survey-stops',
    sextant,
  );
  [-1, 1].forEach((side, index) => {
    const angle = side * 31.6 * DEGREE;
    matrix.makeTranslation(1.243 * Math.sin(angle), 1.243 * Math.cos(angle), LIMB_FACE_Z + 0.003);
    stops.setMatrixAt(index, matrix);
  });

  register(
    new THREE.Mesh(buildArcSweep(CARRIAGE_PROFILE, CARRIAGE_HALF_SPAN, 10), brass),
    'survey-carriage',
    indexArm,
  );
  const wires = register(new THREE.InstancedMesh(buildArmWire(), brass, 2), 'survey-arm-wires', indexArm);
  wires.setMatrixAt(0, matrix.makeTranslation(-0.022, 0, 0));
  wires.setMatrixAt(1, matrix.makeTranslation(0.022, 0, 0));

  const stations = register(
    new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.012), brass, MAX_STATIONS),
    'survey-stations',
    instrument,
  );

  // Marks --------------------------------------------------------------------
  const markMaterial = (name: string, ink: THREE.Color, engraved: number): THREE.ShaderMaterial =>
    overlayMaterial(name, MARK_VERTEX, MARK_FRAGMENT, {
      uInk: { value: ink },
      uRecess: { value: linear(0.03, 0.02, 0.01) },
      uEngraved: { value: engraved },
    });
  const tickMaterial = markMaterial('survey-tick-ink', linear(0.55, 0.63, 0.64), 0);
  const engravedMaterial = markMaterial('survey-engraved-ink', linear(0.78, 0.72, 0.58), 1);

  const addMarks = (
    marks: readonly Mark[],
    z: number,
    material: THREE.ShaderMaterial,
    name: string,
    parent: THREE.Object3D,
  ): THREE.InstancedMesh => {
    const geometry = new THREE.PlaneGeometry(1, 1);
    const tones = Float32Array.from(marks, (mark) => mark.tone);
    geometry.setAttribute('aTone', new THREE.InstancedBufferAttribute(tones, 1));
    const mesh = register(new THREE.InstancedMesh(geometry, material, marks.length), name, parent);
    marks.forEach((mark, index) => {
      const rho = (mark.inner + mark.outer) / 2;
      position.set(rho * Math.sin(mark.bearing), rho * Math.cos(mark.bearing), z);
      rotation.setFromAxisAngle(forward, -mark.bearing);
      scale.set(mark.width, mark.outer - mark.inner, 1);
      mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
    });
    return mesh;
  };

  addMarks(orbitalMarks(), TICK_LAYER_Z, tickMaterial, 'survey-orbital-ticks', instrument).renderOrder = 2;
  addMarks(
    limbMarks(),
    LIMB_FACE_Z + MARK_LIFT,
    engravedMaterial,
    'survey-limb-marks',
    sextant,
  ).renderOrder = 3;
  const tally = addMarks(
    Array.from({ length: MAX_STATIONS }, () => ({
      bearing: 0,
      inner: 1.227,
      outer: 1.269,
      width: 0.0085,
      tone: 0.95,
    })),
    CARRIAGE_FACE_Z + MARK_LIFT,
    engravedMaterial,
    'survey-tally',
    indexArm,
  );
  tally.renderOrder = 4;

  // Sight --------------------------------------------------------------------
  sight.position.set(0, SIGHT_REST.y, SIGHT_REST.z);
  sight.quaternion.setFromRotationMatrix(
    matrix.lookAt(new THREE.Vector3(0, 0, CAMERA_DISTANCE), sight.position, upward),
  );
  register(new THREE.Mesh(buildArcSweep(BARREL_PROFILE, Math.PI, 48), brass), 'survey-barrel', sight);
  const lensMaterial = overlayMaterial('survey-lens', LENS_VERTEX, LENS_FRAGMENT, {
    uLamp: { value: lensLamp() },
    uLensRadius: { value: LENS_RADIUS },
    uGlint: glintUniform,
    uGlass: { value: linear(0.32, 0.44, 0.46) },
    uWarm: { value: linear(0.86, 0.66, 0.36) },
    uSpark: { value: linear(0.92, 0.9, 0.84) },
  });
  register(new THREE.Mesh(buildLens(), lensMaterial), 'survey-lens', sight).renderOrder = 5;

  // State --------------------------------------------------------------------
  const swayEuler = new THREE.Euler();
  const swayRotation = new THREE.Quaternion();
  let disposed = false;
  let lastSeconds = 0;
  let shownTotal = -1;
  let shownTally = -1;
  let settleStart = Number.NEGATIVE_INFINITY;
  let fromBearing = FIRST_STATION;
  let toBearing = FIRST_STATION;
  let bearing = FIRST_STATION;
  let fromReading = 0;
  let toReading = 0;
  let reading = 0;
  indexArm.visible = false;

  const showStations = (count: number): void => {
    if (count === shownTotal) return;
    shownTotal = count;
    stations.count = count;
    stations.visible = count > 0;
    for (let index = 0; index < count; index += 1) {
      const angle = sampleStationBearing(index, count) ?? FIRST_STATION;
      matrix.makeTranslation(STATION_RHO * Math.sin(angle), STATION_RHO * Math.cos(angle), TICK_LAYER_Z);
      stations.setMatrixAt(index, matrix);
    }
    stations.instanceMatrix.needsUpdate = true;
  };

  /** One stroke for the first result, two for the second, and so on. */
  const showTally = (strokes: number): void => {
    if (strokes === shownTally) return;
    shownTally = strokes;
    tally.count = strokes;
    rotation.identity();
    scale.set(0.0085, 0.042, 1);
    for (let index = 0; index < strokes; index += 1) {
      position.set((index - (strokes - 1) / 2) * 0.02, 1.248, CARRIAGE_FACE_Z + MARK_LIFT);
      tally.setMatrixAt(index, matrix.compose(position, rotation, scale));
    }
    tally.instanceMatrix.needsUpdate = true;
  };

  const aimArm = (seconds: number, selected: number, total: number, snap: boolean): void => {
    const station = sampleStationBearing(selected, total);
    const wasShown = indexArm.visible;
    indexArm.visible = station !== null;
    aimShownUniform.value = station === null ? 0 : 1;
    const nextBearing = station ?? FIRST_STATION;
    const nextReading = station === null ? 0 : sampleLimbReading(selected);
    if (station !== null) showTally(selected + 1);

    if (snap || !wasShown || station === null) {
      settleStart = Number.NEGATIVE_INFINITY;
      fromBearing = nextBearing;
      fromReading = nextReading;
    } else if (nextBearing !== toBearing || nextReading !== toReading) {
      settleStart = seconds;
      fromBearing = bearing;
      fromReading = reading;
    }
    toBearing = nextBearing;
    toReading = nextReading;

    const progress = Math.min(1, (seconds - settleStart) / SURVEY_MOTION.settleSeconds);
    if (progress >= 1) {
      bearing = toBearing;
      reading = toReading;
    } else {
      bearing = sampleBearingTransition(fromBearing, toBearing, progress);
      reading = THREE.MathUtils.lerp(fromReading, toReading, THREE.MathUtils.smootherstep(progress, 0, 1));
    }
  };

  const sample = (seconds: number, selected: number, total: number, reduced: boolean): void => {
    if (disposed) return;
    const now = Number.isFinite(seconds) ? seconds : lastSeconds;
    const rewound = now < lastSeconds;
    lastSeconds = now;

    showStations(normaliseTotal(total));
    aimArm(now, selected, total, reduced || rewound);
    sextant.rotation.z = reading - bearing;
    indexArm.rotation.z = -reading;
    sampleAimPoint(bearing, aimUniform.value).normalize();

    swayEuler.set(
      sampleSway(now, SURVEY_MOTION.pitchPeriod, pitchPhase, reduced),
      sampleSway(now, SURVEY_MOTION.yawPeriod, yawPhase, reduced),
      0,
    );
    instrument.quaternion.copy(FACING).multiply(swayRotation.setFromEuler(swayEuler));

    const sweep = sampleSweepAngle(now, sweepStart, reduced);
    sweepUniform.value.set(Math.sin(sweep), Math.cos(sweep));
    glintUniform.value = sampleGlint(now, glintPhase, reduced);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    for (const mesh of instanced) mesh.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    root.clear();
  };

  // A still, complete pose before the host's first sample.
  sample(0, -1, 0, true);
  return { root, sample, dispose };
}
