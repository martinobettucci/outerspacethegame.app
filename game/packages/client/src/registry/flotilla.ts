/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Civilian landing convoy orbiting a unit-radius planet centred on the origin.
 *
 * Every pose is computed from the requested time, never integrated from the
 * previous frame. The only memory is the instant `ready` was raised and the
 * crew aboard at that instant, so the result does not depend on frame rate.
 *
 * The module owns no scene, renderer, light, texture, timer or DOM node. The
 * host adds `root` to its own lit scene and calls `sample` before rendering.
 */
import * as THREE from 'three';

export interface CrewCohorts {
  children: number;
  actives: number;
  seniors: number;
}

export type CohortKey = keyof CrewCohorts;

export interface ConvoyPlan {
  /** Ships in formation, from 1 to MAX_SHIPS. */
  readonly ships: number;
  /** One entry per lifeboat, in release order. Empty when nobody is aboard. */
  readonly boats: readonly CohortKey[];
}

export interface Flotilla {
  root: THREE.Group;
  sample(seconds: number, cohorts: CrewCohorts, ready: boolean, reduced: boolean): void;
  dispose(): void;
}

/** Ship length, relative to the planet radius. */
export const SHIP_LENGTH = 0.16;
export const MAX_SHIPS = 3;
const BOATS_PER_SHIP = 3;
export const MAX_LIFEBOATS = MAX_SHIPS * BOATS_PER_SHIP;
/** Radius at which a heat shield rests: just proud of the unit sphere. */
export const TOUCHDOWN_RADIUS = 1.0015;

// Timeline, in seconds after `ready` is raised.
const RELEASE_LEAD = 1.2;
const RELEASE_STAGGER = 1.3;
const SEPARATION_SECONDS = 3;
const FOLD_SECONDS = 4;
const ENTRY_SECONDS = 8.5;
const MIN_ARC = 1.1;
const MIN_FLIGHT_SECONDS = 9;
const FLIGHT_SECONDS_PER_RADIAN = 2.1;

/** Upper bound, after `ready` is raised, for every lifeboat to be at rest. */
export const LANDING_SETTLED_SECONDS =
  RELEASE_LEAD +
  (MAX_LIFEBOATS - 1) * RELEASE_STAGGER +
  SEPARATION_SECONDS +
  MIN_FLIGHT_SECONDS +
  FLIGHT_SECONDS_PER_RADIAN * Math.PI * 2;

// The still composition used by reduced motion.
const STILL_SECONDS = 4.7;
const STILL_RELEASE_SECONDS = STILL_SECONDS - 16 - SEPARATION_SECONDS;

const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;
/** Period of a circular orbit of radius 1; Kepler's third law gives the rest. */
const SURFACE_PERIOD = 34;
const FORMATION_SPACING = 0.36;
const CAMERA_DIRECTION = new THREE.Vector3(1.25, 0.6, 3).normalize();
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// Ship layout in ship units: length 1, +Z forward, +Y away from the planet.
const RINGS_PER_SHIP = 2;
const RING_STATIONS = [0.06, 0.135] as const;
const RING_SPIN = 0.5;
const WING_SEGMENTS = 5;
const WING_ROOT = 0.13;
const WING_STATION = -0.255;
const PANEL_LENGTH = 0.075;
const PANELS_PER_SHIP = WING_SEGMENTS * 2;
const DEPLOYED_ANGLE = 0.16;
const STOWED_ANGLE = 1.35;
const NOZZLES_PER_SHIP = 3;
const NOZZLE_RADIUS = 0.035;
const NOZZLE_OFFSET = 0.052;
const BEACONS_PER_SHIP = 4;
const BEACON_PERIOD = 2.4;
const DOCK_RADIUS = 0.12;
const DOCK_STATION = -0.07;
const SEPARATION_TRAVEL = 0.28;
const BOAT_RADIUS = 0.05;
const DOCK_DIRECTIONS = [
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, -1, 0),
] as const;

const HULL = 0xa9a79c;
const HULL_DARK = 0x4b4d4d;
const STRUCTURE = 0x75746d;
const TANK = 0xb8ae98;
const RADIATOR = 0x34383b;
const SOLAR_CELL = 0x1b2c4d;
const SAFETY_ORANGE = 0x9c5a2c;
const WINDOW = 0xffd9a0;

const COHORT_COLORS: Readonly<Record<CohortKey, THREE.Color>> = {
  actives: new THREE.Color(0xe39a6b),
  children: new THREE.Color(0xf0d084),
  seniors: new THREE.Color(0x9fc4de),
};
const PORT_RED = new THREE.Color(0xff3b2e);
const STARBOARD_GREEN = new THREE.Color(0x35e07a);
const MAST_WHITE = new THREE.Color(0xf4f7ff);
const DOCK_AMBER = new THREE.Color(0xffa726);

// ---------------------------------------------------------------------------
// Numeric helpers
// ---------------------------------------------------------------------------

function pick<T>(list: readonly T[], index: number): T {
  const value = list[index];
  if (value === undefined) throw new RangeError(`flotilla: no element at index ${index}`);
  return value;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Smoothstep over [0, 1], clamped outside. */
function smooth01(value: number): number {
  const x = clamp01(value);
  return x * x * (3 - 2 * x);
}

function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function positiveModulo(value: number, period: number): number {
  return ((value % period) + period) % period;
}

/** Mulberry32: small, seedable and identical on every platform. */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let word = state;
    word = Math.imul(word ^ (word >>> 15), word | 1);
    word ^= word + Math.imul(word ^ (word >>> 7), word | 61);
    return ((word ^ (word >>> 14)) >>> 0) / 4294967296;
  };
}

/** Eccentric anomaly for a mean anomaly, for the low eccentricities used here. */
export function solveKepler(meanAnomaly: number, eccentricity: number): number {
  const mean = meanAnomaly - TAU * Math.round(meanAnomaly / TAU);
  let anomaly = mean + eccentricity * Math.sin(mean);
  for (let step = 0; step < 6; step += 1) {
    const error = anomaly - eccentricity * Math.sin(anomaly) - mean;
    anomaly -= error / (1 - eccentricity * Math.cos(anomaly));
  }
  return anomaly;
}

// ---------------------------------------------------------------------------
// Crew
// ---------------------------------------------------------------------------

function headcount(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.min(Math.floor(value), Number.MAX_SAFE_INTEGER) : 0;
}

/**
 * Turns a crew into a convoy. The number of lifeboats follows the order of
 * magnitude of the crew, and every cohort with someone aboard gets at least one.
 */
export function planConvoy(cohorts: CrewCohorts): ConvoyPlan {
  // Release order: working adults secure the site before anyone else lands.
  const groups = (['actives', 'children', 'seniors'] as const)
    .map((key) => ({ key, people: headcount(cohorts[key]), boats: 1 }))
    .filter((group) => group.people > 0);
  if (groups.length === 0) return { ships: 1, boats: [] };

  const total = groups.reduce((sum, group) => sum + group.people, 0);
  const wanted = Math.ceil(2.4 * Math.log10(1 + total));
  const count = Math.min(MAX_LIFEBOATS, Math.max(groups.length, wanted));
  for (let assigned = groups.length; assigned < count; assigned += 1) {
    const neediest = groups.reduce((best, group) =>
      group.people / group.boats > best.people / best.boats ? group : best,
    );
    neediest.boats += 1;
  }
  const boats = groups.flatMap((group) => Array.from({ length: group.boats }, (): CohortKey => group.key));
  return { ships: Math.ceil(boats.length / BOATS_PER_SHIP), boats };
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

interface Part {
  readonly geometry: THREE.BufferGeometry;
  readonly color: number;
}

type Triple = readonly [number, number, number];

function part(
  geometry: THREE.BufferGeometry,
  color: number,
  position: Triple = [0, 0, 0],
  rotation: Triple = [0, 0, 0],
): Part {
  const matrix = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(rotation[0], rotation[1], rotation[2]))
    .setPosition(position[0], position[1], position[2]);
  geometry.applyMatrix4(matrix);
  return { geometry, color };
}

/** Merges parts into one indexed geometry, with slightly worn vertex colours. */
function bake(parts: readonly Part[], random: () => number, wear: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new THREE.Color();

  for (const { geometry, color: hex } of parts) {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const index = geometry.getIndex();
    const base = positions.length / 3;
    color.set(hex);
    for (let vertex = 0; vertex < position.count; vertex += 1) {
      const tone = 1 + (random() - 0.5) * wear;
      positions.push(position.getX(vertex), position.getY(vertex), position.getZ(vertex));
      normals.push(normal.getX(vertex), normal.getY(vertex), normal.getZ(vertex));
      colors.push(color.r * tone, color.g * tone, color.b * tone);
    }
    const length = index === null ? position.count : index.count;
    for (let cursor = 0; cursor < length; cursor += 1) {
      indices.push(base + (index === null ? cursor : index.getX(cursor)));
    }
    geometry.dispose();
  }

  const baked = new THREE.BufferGeometry();
  baked.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  baked.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  baked.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  baked.setIndex(indices);
  return baked;
}

function box(x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x, y, z);
}

/** Cylinder along Y. */
function tube(top: number, bottom: number, height: number, sides: number): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(top, bottom, height, sides, 1);
}

/** Capsule along Y, with a triangle count that does not vary with the THREE release. */
function capsule(radius: number, length: number, capRows: number, sides: number): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [];
  for (const end of [-1, 1]) {
    for (let row = 0; row <= capRows; row += 1) {
      const angle = HALF_PI * (row / capRows - (end < 0 ? 1 : 0));
      profile.push(
        new THREE.Vector2(
          Math.max(0, radius * Math.cos(angle)),
          (end * length) / 2 + radius * Math.sin(angle),
        ),
      );
    }
  }
  return new THREE.LatheGeometry(profile, sides);
}

function nozzlePosition(index: number, target: THREE.Vector3): THREE.Vector3 {
  const angle = HALF_PI + (index * TAU) / NOZZLES_PER_SHIP;
  return target.set(Math.cos(angle) * NOZZLE_OFFSET, Math.sin(angle) * NOZZLE_OFFSET, -0.5);
}

function buildHull(random: () => number): THREE.BufferGeometry {
  const alongZ: Triple = [HALF_PI, 0, 0];
  const parts: Part[] = [];

  // Propulsion: bells, thrust block and propellant tanks.
  const nozzle = new THREE.Vector3();
  for (let index = 0; index < NOZZLES_PER_SHIP; index += 1) {
    nozzlePosition(index, nozzle);
    parts.push(part(tube(0.018, NOZZLE_RADIUS, 0.08, 10), HULL_DARK, [nozzle.x, nozzle.y, -0.46], alongZ));
  }
  parts.push(part(tube(0.07, 0.085, 0.07, 12), HULL_DARK, [0, 0, -0.385], alongZ));
  parts.push(part(tube(0.09, 0.09, 0.012, 12), STRUCTURE, [0, 0, -0.35], alongZ));
  for (const x of [-0.055, 0.055]) {
    for (const y of [-0.055, 0.055]) {
      parts.push(part(capsule(0.042, 0.126, 2, 8), TANK, [x, y, WING_STATION], alongZ));
      parts.push(part(box(0.006, 0.006, 0.54), STRUCTURE, [x * 0.47, y * 0.47, -0.07]));
    }
  }

  // Spine: pressurised core, ribs and diagonal bracing.
  parts.push(part(tube(0.02, 0.02, 0.56, 8), HULL, [0, 0, -0.07], alongZ));
  for (let rib = 0; rib < 9; rib += 1) {
    parts.push(part(tube(0.036, 0.036, 0.008, 8), STRUCTURE, [0, 0, -0.33 + rib * 0.06], alongZ));
  }
  for (let brace = 0; brace < 4; brace += 1) {
    for (const side of [-1, 1]) {
      const lean = brace % 2 === 0 ? 0.7 : -0.7;
      parts.push(
        part(box(0.004, 0.004, 0.078), STRUCTURE, [side * 0.026, 0, -0.18 + brace * 0.06], [lean, 0, 0]),
      );
    }
  }

  // Lifeboat cradles.
  for (const direction of DOCK_DIRECTIONS) {
    parts.push(
      part(
        tube(0.018, 0.016, 0.03, 8),
        SAFETY_ORANGE,
        [direction.x * 0.033, direction.y * 0.033, DOCK_STATION],
        direction.x === 0 ? [0, 0, 0] : [0, 0, HALF_PI],
      ),
    );
  }

  // Radiators and solar booms.
  for (const side of [-1, 1]) {
    parts.push(part(box(0.008, 0.1, 0.008), STRUCTURE, [0, side * 0.06, WING_STATION]));
    parts.push(part(box(0.005, 0.1, 0.12), RADIATOR, [0, side * 0.155, WING_STATION]));
    for (let fin = 0; fin < 4; fin += 1) {
      parts.push(
        part(box(0.009, 0.1, 0.004), STRUCTURE, [0, side * 0.155, WING_STATION - 0.045 + fin * 0.03]),
      );
    }
    parts.push(
      part(tube(0.005, 0.005, 0.11, 6), STRUCTURE, [side * 0.075, 0, WING_STATION], [0, 0, HALF_PI]),
    );
  }

  // Command module, its ribs and two cargo capsules.
  parts.push(part(capsule(0.055, 0.12, 3, 12), HULL, [0, 0, 0.3], alongZ));
  for (const station of [0.247, 0.279, 0.325, 0.357]) {
    parts.push(part(tube(0.058, 0.058, 0.007, 12), STRUCTURE, [0, 0, station], alongZ));
  }
  for (const side of [-1, 1]) {
    parts.push(part(capsule(0.02, 0.07, 2, 6), TANK, [0, side * 0.07, 0.28], alongZ));
  }

  // Androgynous docking port at the bow.
  parts.push(part(tube(0.022, 0.026, 0.06, 10), HULL, [0, 0, 0.43], alongZ));
  parts.push(part(new THREE.TorusGeometry(0.026, 0.006, 5, 12), SAFETY_ORANGE, [0, 0, 0.468]));
  parts.push(part(tube(0.02, 0.02, 0.034, 10), HULL_DARK, [0, 0, 0.483], alongZ));
  for (let petal = 0; petal < 3; petal += 1) {
    const angle = (petal * TAU) / 3;
    parts.push(
      part(
        box(0.004, 0.01, 0.02),
        HULL,
        [Math.cos(angle) * 0.022, Math.sin(angle) * 0.022, 0.49],
        [0, 0, angle],
      ),
    );
  }

  // Communications dish, then seeded surface equipment.
  parts.push(part(box(0.005, 0.045, 0.005), STRUCTURE, [0, 0.06, 0.2]));
  parts.push(part(tube(0.03, 0.006, 0.014, 10), HULL, [0, 0.088, 0.2], [0.35, 0, 0]));
  for (let item = 0; item < 14; item += 1) {
    const angle = random() * TAU;
    parts.push(
      part(
        box(0.008, 0.006 + random() * 0.01, 0.006 + random() * 0.012),
        random() < 0.5 ? STRUCTURE : HULL_DARK,
        [Math.cos(angle) * 0.055, Math.sin(angle) * 0.055, 0.25 + random() * 0.1],
        [0, 0, angle],
      ),
    );
  }
  return bake(parts, random, 0.22);
}

function buildHullLights(random: () => number): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (let index = 0; index < 12; index += 1) {
    const angle = ((index + 0.5) * TAU) / 12;
    parts.push(
      part(
        box(0.004, 0.012, 0.01),
        WINDOW,
        [Math.cos(angle) * 0.053, Math.sin(angle) * 0.053, 0.302],
        [0, 0, angle],
      ),
    );
  }
  for (const side of [-1, 1]) {
    parts.push(part(box(0.006, 0.006, 0.006), WINDOW, [side * 0.03, 0, 0.45]));
  }
  return bake(parts, random, 0.6);
}

function buildRing(random: () => number): THREE.BufferGeometry {
  const parts: Part[] = [
    part(new THREE.TorusGeometry(0.15, 0.021, 6, 24), HULL),
    part(tube(0.04, 0.04, 0.03, 10), HULL_DARK, [0, 0, 0], [HALF_PI, 0, 0]),
  ];
  for (let rib = 0; rib < 8; rib += 1) {
    const angle = (rib * TAU) / 8;
    parts.push(
      part(
        box(0.05, 0.014, 0.05),
        STRUCTURE,
        [Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, 0],
        [0, 0, angle],
      ),
    );
  }
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const angle = (spoke * TAU) / 4;
    parts.push(
      part(
        tube(0.006, 0.006, 0.1, 5),
        STRUCTURE,
        [Math.cos(angle) * 0.085, Math.sin(angle) * 0.085, 0],
        [0, 0, angle - HALF_PI],
      ),
    );
  }
  return bake(parts, random, 0.2);
}

function buildRingLights(random: () => number): THREE.BufferGeometry {
  const parts: Part[] = [];
  for (let index = 0; index < 8; index += 1) {
    const angle = ((index + 0.5) * TAU) / 8;
    parts.push(
      part(
        box(0.01, 0.034, 0.004),
        WINDOW,
        [Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, index % 2 === 0 ? 0.0185 : -0.0185],
        [0, 0, angle],
      ),
    );
  }
  return bake(parts, random, 0.6);
}

function buildPanel(random: () => number): THREE.BufferGeometry {
  const parts: Part[] = [part(box(PANEL_LENGTH * 0.96, 0.004, 0.13), SOLAR_CELL)];
  for (const side of [-1, 1]) {
    parts.push(part(box(PANEL_LENGTH, 0.006, 0.005), STRUCTURE, [0, 0, side * 0.0675]));
  }
  return bake(parts, random, 0.35);
}

/** Blunt capsule: heat shield at y = 0, docking nose towards +Y. */
function buildLifeboat(random: () => number): THREE.BufferGeometry {
  const profile = [
    [0, 0],
    [0.046, 0.004],
    [BOAT_RADIUS, 0.012],
    [0.016, 0.068],
    [0.014, 0.075],
    [0, 0.075],
  ] as const;
  const parts: Part[] = [
    part(
      new THREE.LatheGeometry(
        profile.map(([radius, y]) => new THREE.Vector2(radius, y)),
        10,
      ),
      0xd8d4c8,
    ),
  ];
  for (let index = 0; index < 3; index += 1) {
    const angle = (index * TAU) / 3;
    parts.push(
      part(
        box(0.006, 0.02, 0.016),
        HULL_DARK,
        [Math.cos(angle) * 0.036, 0.035, -Math.sin(angle) * 0.036],
        [0, angle, 0.545],
      ),
    );
  }
  return bake(parts, random, 0.2);
}

interface Shell {
  readonly layer: number;
  /** [radius, y] pairs with y increasing downstream. */
  readonly profile: readonly (readonly [number, number])[];
}

/** Surfaces of revolution about Y carrying flow coordinates (along, layer, angle). */
function buildFlow(shells: readonly Shell[], sides: number, capacity: number) {
  const positions: number[] = [];
  const normals: number[] = [];
  const flow: number[] = [];
  const indices: number[] = [];
  for (const { layer, profile } of shells) {
    const base = positions.length / 3;
    const last = profile.length - 1;
    for (let row = 0; row <= last; row += 1) {
      const [radius, y] = pick(profile, row);
      const before = pick(profile, Math.max(0, row - 1));
      const after = pick(profile, Math.min(last, row + 1));
      const slopeRadius = after[0] - before[0];
      const slopeY = after[1] - before[1];
      const length = Math.hypot(slopeRadius, slopeY);
      for (let side = 0; side <= sides; side += 1) {
        const angle = (side / sides) * TAU;
        const x = Math.cos(angle);
        const z = Math.sin(angle);
        positions.push(x * radius, y, z * radius);
        normals.push((x * slopeY) / length, -slopeRadius / length, (z * slopeY) / length);
        flow.push(row / last, layer, angle);
      }
    }
    const stride = sides + 1;
    for (let row = 0; row < last; row += 1) {
      for (let side = 0; side < sides; side += 1) {
        const a = base + row * stride + side;
        const c = a + stride;
        indices.push(a, c, a + 1, a + 1, c, c + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 3));
  geometry.setIndex(indices);
  // x: intensity, y: phase.
  const pulse = instanced(capacity, 2);
  geometry.setAttribute('aPulse', pulse);
  return { geometry, pulse };
}

function instanced(capacity: number, itemSize: number): THREE.InstancedBufferAttribute {
  const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * itemSize), itemSize);
  attribute.setUsage(THREE.DynamicDrawUsage);
  return attribute;
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

const FLOW_VERTEX = /* glsl */ `
attribute vec3 aFlow;
attribute vec2 aPulse;
varying vec3 vFlow;
varying vec2 vPulse;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  mat3 basis = mat3(instanceMatrix);
  vec3 squared = vec3(dot(basis[0], basis[0]), dot(basis[1], basis[1]), dot(basis[2], basis[2]));
  vec4 viewPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vNormalView = normalMatrix * (basis * (normal / max(squared, vec3(1e-10))));
  vToEye = -viewPosition.xyz;
  vFlow = aFlow;
  vPulse = aPulse;
  gl_Position = projectionMatrix * viewPosition;
}
`;

const JET_FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec3 vFlow;
varying vec2 vPulse;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  float facing = abs(dot(normalize(vNormalView), normalize(vToEye)));
  float along = vFlow.x;
  float diamonds = 0.5 + 0.5 * cos(along * 27.0);
  float drift = 0.94 + 0.06 * sin(along * 21.0 - uTime * 9.0 + vPulse.y);
  float core = pow(facing, 1.3) * exp(-2.0 * along) * (0.8 + 0.5 * diamonds * (1.0 - along));
  float plume = 0.42 * pow(facing, 2.2) * exp(-1.4 * along) * pow(1.0 - along, 1.5);
  vec3 hot = mix(vec3(1.0, 0.97, 0.92), vec3(0.62, 0.78, 1.0), smoothstep(0.15, 0.9, along));
  vec3 color = mix(hot * 1.6, vec3(0.38, 0.58, 1.0), vFlow.y);
  float strength = mix(core * (1.0 - smoothstep(0.7, 1.0, along)), plume, vFlow.y);
  gl_FragColor = vec4(color, clamp(strength * drift * vPulse.x, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SHEATH_FRAGMENT = /* glsl */ `
uniform float uTime;
varying vec3 vFlow;
varying vec2 vPulse;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  float facing = abs(dot(normalize(vNormalView), normalize(vToEye)));
  float along = vFlow.x;
  float streaks = 0.8 + 0.2 * sin(vFlow.z * 5.0 + along * 7.0 - uTime * 6.0 + vPulse.y);
  float shock = (0.45 + 0.55 * pow(1.0 - facing, 1.5)) * pow(1.0 - along, 1.2);
  float wake = 0.6 * pow(facing, 1.4) * pow(1.0 - along, 1.8) * streaks;
  vec3 shockColor = mix(vec3(1.7, 1.62, 1.5), vec3(1.4, 0.72, 0.3), smoothstep(0.1, 0.9, along));
  vec3 wakeColor = mix(vec3(1.5, 0.86, 0.42), vec3(0.72, 0.2, 0.26), smoothstep(0.0, 0.75, along));
  float strength = mix(shock, wake, vFlow.y);
  gl_FragColor = vec4(mix(shockColor, wakeColor, vFlow.y), clamp(strength * vPulse.x, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const BEACON_VERTEX = /* glsl */ `
attribute vec3 aTint;
attribute float aGlow;
varying vec3 vTint;
varying float vGlow;
varying vec2 vCorner;
void main() {
  mat4 toView = modelViewMatrix * instanceMatrix;
  float radius = length(toView[0].xyz);
  vec3 centre = toView[3].xyz;
  // Stand the halo off its mount so the hull does not slice through it.
  centre -= normalize(centre) * radius;
  centre.xy += position.xy * radius;
  vTint = aTint;
  vGlow = aGlow;
  vCorner = position.xy;
  gl_Position = projectionMatrix * vec4(centre, 1.0);
}
`;

const BEACON_FRAGMENT = /* glsl */ `
varying vec3 vTint;
varying float vGlow;
varying vec2 vCorner;
void main() {
  float reach = length(vCorner);
  float core = 1.0 - smoothstep(0.08, 0.28, reach);
  float halo = 0.5 * pow(max(0.0, 1.0 - reach), 3.0);
  gl_FragColor = vec4(mix(vTint, vec3(1.0), core * 0.55), (core + halo) * vGlow);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function additiveMaterial(
  name: string,
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, THREE.IUniform>,
): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    name,
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  material.forceSinglePass = true;
  return material;
}

// ---------------------------------------------------------------------------
// Orbits and descents
// ---------------------------------------------------------------------------

interface Orbit {
  readonly semiMajor: number;
  readonly semiMinor: number;
  readonly eccentricity: number;
  readonly meanMotion: number;
  readonly meanAnomaly: number;
  /** Perifocal basis: periapsis, direction of motion there, orbit normal. */
  readonly p: THREE.Vector3;
  readonly q: THREE.Vector3;
  readonly w: THREE.Vector3;
  /** In-plane angle of the point of the orbit closest to the camera. */
  readonly faceAngle: number;
}

function buildOrbits(random: () => number): readonly Orbit[] {
  // One semi-major axis means one period, so the formation never drifts apart.
  const semiMajor = 1.32 + random() * 0.04;
  const eccentricity = 0.02 + random() * 0.03;
  const inclination = 0.45 + random() * 0.15;
  const node = 1 + random() * 0.4;
  const periapsis = random() * TAU;
  return Array.from({ length: MAX_SHIPS }, (_, index) => {
    const tilt = inclination + (index - 1) * 0.03;
    const rotation = new THREE.Quaternion()
      .setFromAxisAngle(Y_AXIS, node)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt))
      .multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, periapsis));
    const p = new THREE.Vector3(1, 0, 0).applyQuaternion(rotation);
    const q = new THREE.Vector3(0, 0, -1).applyQuaternion(rotation);
    const w = new THREE.Vector3().crossVectors(p, q);
    const faceAngle = Math.atan2(CAMERA_DIRECTION.dot(q), CAMERA_DIRECTION.dot(p));
    return {
      semiMajor,
      semiMinor: semiMajor * Math.sqrt(1 - eccentricity * eccentricity),
      eccentricity,
      meanMotion: TAU / (SURFACE_PERIOD * semiMajor ** 1.5),
      meanAnomaly: faceAngle - 0.2 - index * FORMATION_SPACING,
      p,
      q,
      w,
      faceAngle,
    };
  });
}

interface ShipPose {
  readonly position: THREE.Vector3;
  readonly right: THREE.Vector3;
  readonly up: THREE.Vector3;
  readonly forward: THREE.Vector3;
  readonly quaternion: THREE.Quaternion;
  /** Ship units to root space. */
  readonly matrix: THREE.Matrix4;
}

function makeShipPose(): ShipPose {
  return {
    position: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    forward: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    matrix: new THREE.Matrix4(),
  };
}

const SHIP_SCALE = new THREE.Vector3(SHIP_LENGTH, SHIP_LENGTH, SHIP_LENGTH);

function poseShip(orbit: Orbit, seconds: number, pose: ShipPose): void {
  const anomaly = solveKepler(orbit.meanAnomaly + orbit.meanMotion * seconds, orbit.eccentricity);
  const cos = Math.cos(anomaly);
  const sin = Math.sin(anomaly);
  pose.position
    .copy(orbit.p)
    .multiplyScalar(orbit.semiMajor * (cos - orbit.eccentricity))
    .addScaledVector(orbit.q, orbit.semiMinor * sin);
  pose.forward
    .copy(orbit.p)
    .multiplyScalar(-orbit.semiMajor * sin)
    .addScaledVector(orbit.q, orbit.semiMinor * cos)
    .normalize();
  pose.up.copy(pose.position).normalize();
  pose.right.crossVectors(pose.up, pose.forward).normalize();
  pose.up.crossVectors(pose.forward, pose.right);
  pose.matrix.makeBasis(pose.right, pose.up, pose.forward);
  pose.quaternion.setFromRotationMatrix(pose.matrix);
  pose.matrix.scale(SHIP_SCALE).setPosition(pose.position);
}

interface Flight {
  startAngle: number;
  arc: number;
  startCross: number;
  endCross: number;
  startRadius: number;
  duration: number;
  /** Flight progress at which the final descent begins. */
  entry: number;
  /** Initial slope of the angular profile, matched to the ship's own motion. */
  slope: number;
  readonly nose: THREE.Vector3;
}

/** Position along a descent, for a progress in [0, 1]. Never below touchdown. */
function flightPoint(
  orbit: Orbit,
  flight: Flight,
  progress: number,
  target: THREE.Vector3,
): THREE.Vector3 {
  const u = progress;
  const travelled = flight.slope * (u * u * u - 2 * u * u + u) + u * u * (3 - 2 * u);
  const angle = flight.startAngle + flight.arc * travelled;
  const cross = mix(flight.startCross, flight.endCross, smooth01(u));
  // A quick drop clears the convoy lane, then the entry proper.
  const drop = 0.42 * smooth01((u * flight.duration) / 3.5);
  const entry = smooth01((u - flight.entry) / (1 - flight.entry));
  const altitude = (flight.startRadius - TOUCHDOWN_RADIUS) * (1 - drop) * (1 - entry);
  return target
    .copy(orbit.p)
    .multiplyScalar(Math.cos(cross) * Math.cos(angle))
    .addScaledVector(orbit.q, Math.cos(cross) * Math.sin(angle))
    .addScaledVector(orbit.w, Math.sin(cross))
    .multiplyScalar(TOUCHDOWN_RADIUS + altitude);
}

function dockPosition(
  direction: THREE.Vector3,
  travel: number,
  ship: ShipPose,
  target: THREE.Vector3,
): THREE.Vector3 {
  target.copy(direction).multiplyScalar(DOCK_RADIUS + travel);
  target.z += DOCK_STATION;
  return target.applyMatrix4(ship.matrix);
}

// ---------------------------------------------------------------------------
// Flotilla
// ---------------------------------------------------------------------------

export function makeFlotilla(seed: number): Flotilla {
  const random = makeRandom(seed);
  const orbits = buildOrbits(random);
  const sites = Array.from({ length: MAX_LIFEBOATS }, () => ({
    along: (random() - 0.5) * 0.1,
    cross: (random() - 0.5) * 0.06,
    phase: random() * TAU,
  }));

  const root = new THREE.Group();
  root.name = 'landing-flotilla';

  const time: THREE.IUniform<number> = { value: 0 };
  const plating = new THREE.MeshStandardMaterial({
    name: 'flotilla-plating',
    vertexColors: true,
    flatShading: true,
    roughness: 0.72,
    metalness: 0.22,
    emissive: 0x07090c,
  });
  const lamps = new THREE.MeshBasicMaterial({ name: 'flotilla-lamps', vertexColors: true });
  const jetMaterial = additiveMaterial('flotilla-jet', FLOW_VERTEX, JET_FRAGMENT, { uTime: time });
  const sheathMaterial = additiveMaterial('flotilla-sheath', FLOW_VERTEX, SHEATH_FRAGMENT, {
    uTime: time,
  });
  const beaconMaterial = additiveMaterial('flotilla-beacon', BEACON_VERTEX, BEACON_FRAGMENT, {});
  const materials: readonly THREE.Material[] = [
    plating,
    lamps,
    jetMaterial,
    sheathMaterial,
    beaconMaterial,
  ];

  const jetCapacity = MAX_SHIPS * NOZZLES_PER_SHIP + MAX_LIFEBOATS;
  const jetFlow = buildFlow(
    [
      {
        layer: 0,
        profile: [
          [0.55, 0],
          [0.6, 0.15],
          [0.42, 0.45],
          [0.2, 0.75],
          [0.02, 1],
        ],
      },
      {
        layer: 1,
        profile: [
          [0.9, 0],
          [1.35, 0.2],
          [1.5, 0.45],
          [1.2, 0.75],
          [0.5, 1],
        ],
      },
    ],
    8,
    jetCapacity,
  );
  // In lifeboat radii: a bow shock ahead of the shield, then a long wake.
  const sheathFlow = buildFlow(
    [
      {
        layer: 0,
        profile: [
          [0.05, -0.35],
          [0.6, -0.25],
          [1, 0],
          [1.3, 0.5],
          [1.35, 1],
        ],
      },
      {
        layer: 1,
        profile: [
          [1, 0],
          [1.25, 1.5],
          [1, 4],
          [0.6, 8],
          [0.15, 13],
        ],
      },
    ],
    10,
    MAX_LIFEBOATS,
  );
  const beaconCapacity = MAX_SHIPS * BEACONS_PER_SHIP + MAX_LIFEBOATS;
  const beaconGeometry = new THREE.PlaneGeometry(2, 2);
  const beaconTint = instanced(beaconCapacity, 3);
  const beaconGlow = instanced(beaconCapacity, 1);
  beaconGeometry.setAttribute('aTint', beaconTint);
  beaconGeometry.setAttribute('aGlow', beaconGlow);

  const meshes: THREE.InstancedMesh[] = [];
  const batch = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    capacity: number,
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instances roam all around the planet, so a cached bound would be wrong.
    mesh.frustumCulled = false;
    // Decorative: must never intercept picking aimed at the planet.
    mesh.raycast = () => undefined;
    meshes.push(mesh);
    root.add(mesh);
    return mesh;
  };

  const hulls = batch('hulls', buildHull(random), plating, MAX_SHIPS);
  const hullLights = batch('hull-lights', buildHullLights(random), lamps, MAX_SHIPS);
  const rings = batch('rings', buildRing(random), plating, MAX_SHIPS * RINGS_PER_SHIP);
  const ringLights = batch('ring-lights', buildRingLights(random), lamps, MAX_SHIPS * RINGS_PER_SHIP);
  const panels = batch('solar-panels', buildPanel(random), plating, MAX_SHIPS * PANELS_PER_SHIP);
  const boats = batch('lifeboats', buildLifeboat(random), plating, MAX_LIFEBOATS);
  const jets = batch('jets', jetFlow.geometry, jetMaterial, jetCapacity);
  const sheaths = batch('sheaths', sheathFlow.geometry, sheathMaterial, MAX_LIFEBOATS);
  const beacons = batch('beacons', beaconGeometry, beaconMaterial, beaconCapacity);

  // Scratch objects: sampling allocates nothing unless the crew changes.
  const ships = Array.from({ length: MAX_SHIPS }, makeShipPose);
  const releaseShip = makeShipPose();
  const flight: Flight = {
    startAngle: 0,
    arc: 0,
    startCross: 0,
    endCross: 0,
    startRadius: 1,
    duration: 1,
    entry: 0,
    slope: 1,
    nose: new THREE.Vector3(),
  };
  const boat = {
    position: new THREE.Vector3(),
    nose: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    sheath: 0,
    retro: 0,
  };
  const local = new THREE.Matrix4();
  const world = new THREE.Matrix4();
  const point = new THREE.Vector3();
  const before = new THREE.Vector3();
  const after = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const identity = new THREE.Quaternion();
  const sternward = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -HALF_PI);
  const downward = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);

  // Crew plan, recomputed only when a head count changes.
  const crew: CrewCohorts = { children: 0, actives: 0, seniors: 0 };
  let plan = planConvoy(crew);
  const resolvePlan = (cohorts: CrewCohorts): ConvoyPlan => {
    if (
      !Object.is(crew.children, cohorts.children) ||
      !Object.is(crew.actives, cohorts.actives) ||
      !Object.is(crew.seniors, cohorts.seniors)
    ) {
      crew.children = cohorts.children;
      crew.actives = cohorts.actives;
      crew.seniors = cohorts.seniors;
      plan = planConvoy(crew);
    }
    return plan;
  };

  // Landing latch.
  let landing = false;
  let since = Number.NEGATIVE_INFINITY;
  let foldFrom = 0;
  let manifest = plan;
  let disposed = false;

  const foldAt = (seconds: number): number =>
    mix(foldFrom, landing ? 1 : 0, smooth01((seconds - since) / FOLD_SECONDS));

  const updateLatch = (seconds: number, ready: boolean, current: ConvoyPlan): void => {
    // Once under way the landing keeps the crew it started with: the host may
    // legitimately empty the ships as people reach the ground.
    const next = ready && (landing || current.boats.length > 0);
    if (next !== landing) {
      foldFrom = foldAt(seconds);
      landing = next;
      since = seconds;
      manifest = current;
    } else if (seconds < since) {
      // The clock was rewound: restart the current phase from its beginning.
      foldFrom = 0;
      since = landing ? seconds : Number.NEGATIVE_INFINITY;
      manifest = current;
    }
  };

  const placeShip = (index: number, seconds: number, fold: number, still: boolean): void => {
    const ship = pick(ships, index);
    poseShip(pick(orbits, index), seconds, ship);
    hulls.setMatrixAt(index, ship.matrix);
    hullLights.setMatrixAt(index, ship.matrix);

    for (let ring = 0; ring < RINGS_PER_SHIP; ring += 1) {
      // Contra-rotating, so the pair carries no net angular momentum.
      const spin = (ring === 0 ? 1 : -1) * positiveModulo(seconds * RING_SPIN + index, TAU);
      local.makeRotationZ(spin).setPosition(0, 0, pick(RING_STATIONS, ring));
      world.multiplyMatrices(ship.matrix, local);
      rings.setMatrixAt(index * RINGS_PER_SHIP + ring, world);
      ringLights.setMatrixAt(index * RINGS_PER_SHIP + ring, world);
    }

    const crease = mix(DEPLOYED_ANGLE, STOWED_ANGLE, fold);
    const pitch = PANEL_LENGTH * Math.cos(crease);
    for (let panel = 0; panel < PANELS_PER_SHIP; panel += 1) {
      const side = panel < WING_SEGMENTS ? -1 : 1;
      const segment = panel % WING_SEGMENTS;
      const alternate = segment % 2 === 0 ? 1 : -1;
      local
        .makeRotationZ(side * alternate * crease)
        .setPosition(side * (WING_ROOT + (segment + 0.5) * pitch), 0, WING_STATION);
      world.multiplyMatrices(ship.matrix, local);
      panels.setMatrixAt(index * PANELS_PER_SHIP + panel, world);
    }

    const throttle = still ? 0.75 : 0.62 + 0.06 * Math.sin(seconds * 0.9 + index * 1.7) + 0.3 * fold;
    for (let nozzle = 0; nozzle < NOZZLES_PER_SHIP; nozzle += 1) {
      const slot = index * NOZZLES_PER_SHIP + nozzle;
      nozzlePosition(nozzle, point);
      scale.set(NOZZLE_RADIUS, 0.3 + 0.12 * throttle, NOZZLE_RADIUS);
      local.compose(point, sternward, scale);
      jets.setMatrixAt(slot, world.multiplyMatrices(ship.matrix, local));
      jetFlow.pulse.setXY(slot, throttle, slot * 1.9);
    }

    const tip = WING_ROOT + WING_SEGMENTS * pitch + 0.01;
    const first = index * BEACONS_PER_SHIP;
    placeShipBeacon(first, ship, -tip, 0, WING_STATION, PORT_RED, blink(seconds, index, 0, still));
    placeShipBeacon(
      first + 1,
      ship,
      tip,
      0,
      WING_STATION,
      STARBOARD_GREEN,
      blink(seconds, index, 0, still),
    );
    placeShipBeacon(
      first + 2,
      ship,
      0,
      0.215,
      WING_STATION,
      MAST_WHITE,
      blink(seconds, index, 0.5, still),
    );
    placeShipBeacon(first + 3, ship, 0, 0.036, 0.468, DOCK_AMBER, 0.6);
  };

  /** A slow swell at about 0.4 Hz that never goes dark: far from any flash threshold. */
  const blink = (seconds: number, ship: number, offset: number, still: boolean): number => {
    if (still) return 0.8;
    const cycle = positiveModulo(seconds / BEACON_PERIOD + offset + ship * 0.21, 1);
    const swell = 0.5 + 0.5 * Math.cos(cycle * TAU);
    return 0.35 + 0.65 * swell * swell;
  };

  const placeShipBeacon = (
    slot: number,
    ship: ShipPose,
    x: number,
    y: number,
    z: number,
    tint: THREE.Color,
    glow: number,
  ): void => {
    point.set(x, y, z).applyMatrix4(ship.matrix);
    placeBeacon(slot, tint, glow, 0.045);
  };

  /** Places a halo at `point`, which must be in root space. */
  const placeBeacon = (slot: number, tint: THREE.Color, glow: number, radius: number): void => {
    scale.setScalar(radius * SHIP_LENGTH);
    beacons.setMatrixAt(slot, world.compose(point, identity, scale));
    beaconTint.setXYZ(slot, tint.r, tint.g, tint.b);
    beaconGlow.setX(slot, glow);
  };

  const prepareFlight = (index: number, shipIndex: number, dock: number, releasedAt: number): void => {
    const orbit = pick(orbits, shipIndex);
    const direction = pick(DOCK_DIRECTIONS, dock);
    const site = pick(sites, index);
    poseShip(orbit, releasedAt + SEPARATION_SECONDS, releaseShip);
    dockPosition(direction, SEPARATION_TRAVEL, releaseShip, point);

    const radius = point.length();
    flight.startRadius = radius;
    flight.startAngle = Math.atan2(point.dot(orbit.q), point.dot(orbit.p));
    flight.startCross = Math.asin(Math.min(1, Math.max(-1, point.dot(orbit.w) / radius)));
    // Sites cluster on the ground track, on the hemisphere facing the camera.
    flight.endCross = 0.06 + shipIndex * 0.13 + site.cross;
    const siteAngle = orbit.faceAngle + (dock - 1) * 0.2 + site.along;
    const ahead = positiveModulo(siteAngle - flight.startAngle, TAU);
    flight.arc = ahead < MIN_ARC ? ahead + TAU : ahead;
    flight.duration = MIN_FLIGHT_SECONDS + FLIGHT_SECONDS_PER_RADIAN * (flight.arc - MIN_ARC);
    flight.entry = 1 - ENTRY_SECONDS / flight.duration;
    const angularRate =
      (orbit.meanMotion * orbit.semiMajor * orbit.semiMinor) / releaseShip.position.lengthSq();
    flight.slope = (angularRate * flight.duration) / flight.arc;
    flight.nose.copy(direction).negate().applyQuaternion(releaseShip.quaternion);
  };

  /**
   * Fills `boat`. `stillEntry` places the boat directly at a fraction of its
   * entry, for the reduced-motion composition; otherwise time decides.
   */
  const poseBoat = (
    index: number,
    shipIndex: number,
    dock: number,
    seconds: number,
    releasedAt: number,
    stillEntry: number | null,
  ): void => {
    const elapsed = seconds - releasedAt;
    boat.sheath = 0;
    boat.retro = 0;
    if (stillEntry === null && elapsed < SEPARATION_SECONDS) {
      const ship = pick(ships, shipIndex);
      const direction = pick(DOCK_DIRECTIONS, dock);
      const travel = SEPARATION_TRAVEL * smooth01(elapsed / SEPARATION_SECONDS);
      dockPosition(direction, travel, ship, boat.position);
      boat.nose.copy(direction).negate().applyQuaternion(ship.quaternion);
    } else {
      const orbit = pick(orbits, shipIndex);
      prepareFlight(index, shipIndex, dock, releasedAt);
      const progress =
        stillEntry === null
          ? Math.min(1, (elapsed - SEPARATION_SECONDS) / flight.duration)
          : mix(flight.entry, 1, stillEntry);
      const entry = clamp01((progress - flight.entry) / (1 - flight.entry));
      flightPoint(orbit, flight, progress, boat.position);
      flightPoint(orbit, flight, Math.max(0, progress - 0.002), before);
      flightPoint(orbit, flight, Math.min(1, progress + 0.002), after);
      const retrograde = before.sub(after).normalize();
      const radial = after.copy(boat.position).normalize();
      // Shield first through the entry, then upright well above the ground.
      boat.nose
        .copy(flight.nose)
        .lerp(retrograde, smooth01((progress * flight.duration) / 2.5))
        .lerp(radial, smooth01((entry - 0.6) / 0.16))
        .normalize();
      boat.sheath = smooth01((entry - 0.12) / 0.18) * (1 - smooth01((entry - 0.6) / 0.18));
      boat.retro = smooth01((entry - 0.76) / 0.08) * (1 - smooth01((entry - 0.965) / 0.03));
    }
    boat.quaternion.setFromUnitVectors(Y_AXIS, boat.nose);
  };

  const finish = (mesh: THREE.InstancedMesh, count: number): void => {
    mesh.count = count;
    mesh.visible = count > 0;
    mesh.instanceMatrix.needsUpdate = true;
  };

  const compose = (
    seconds: number,
    convoy: ConvoyPlan,
    fold: number,
    startedAt: number | null,
    still: boolean,
  ): void => {
    time.value = still ? 0 : positiveModulo(seconds, TAU * 100);
    for (let index = 0; index < convoy.ships; index += 1) placeShip(index, seconds, fold, still);

    let jetCount = convoy.ships * NOZZLES_PER_SHIP;
    let sheathCount = 0;
    const firstBeacon = convoy.ships * BEACONS_PER_SHIP;
    const boatCount = convoy.boats.length;
    for (let index = 0; index < boatCount; index += 1) {
      const color = COHORT_COLORS[pick(convoy.boats, index)];
      const phase = pick(sites, index).phase;
      const shipIndex = index % convoy.ships;
      const dock = Math.floor(index / convoy.ships);
      const underWay = startedAt !== null;
      const releasedAt = !underWay
        ? Number.POSITIVE_INFINITY
        : still
          ? STILL_RELEASE_SECONDS
          : startedAt + RELEASE_LEAD + index * RELEASE_STAGGER;
      const stillEntry =
        still && underWay ? (boatCount === 1 ? 0.5 : 0.92 - (0.7 * index) / (boatCount - 1)) : null;
      poseBoat(index, shipIndex, dock, seconds, releasedAt, stillEntry);

      scale.setScalar(SHIP_LENGTH);
      boats.setMatrixAt(index, world.compose(boat.position, boat.quaternion, scale));
      boats.setColorAt(index, color);

      if (boat.sheath > 0.002) {
        scale.setScalar(BOAT_RADIUS * SHIP_LENGTH);
        sheaths.setMatrixAt(sheathCount, world.compose(boat.position, boat.quaternion, scale));
        sheathFlow.pulse.setXY(sheathCount, boat.sheath, phase);
        sheathCount += 1;
      }
      if (boat.retro > 0.002) {
        // The plume stops at the ground instead of passing through it.
        const reach = Math.max(1e-4, Math.min(0.035, boat.position.length() - 1));
        scale.set(0.02 * SHIP_LENGTH, reach, 0.02 * SHIP_LENGTH);
        turn.copy(boat.quaternion).multiply(downward);
        jets.setMatrixAt(jetCount, world.compose(boat.position, turn, scale));
        jetFlow.pulse.setXY(jetCount, boat.retro, phase);
        jetCount += 1;
      }
      point.copy(boat.position).addScaledVector(boat.nose, 0.085 * SHIP_LENGTH);
      placeBeacon(firstBeacon + index, color, underWay ? 0.75 : 0.35, 0.04);
    }

    finish(hulls, convoy.ships);
    finish(hullLights, convoy.ships);
    finish(rings, convoy.ships * RINGS_PER_SHIP);
    finish(ringLights, convoy.ships * RINGS_PER_SHIP);
    finish(panels, convoy.ships * PANELS_PER_SHIP);
    finish(boats, boatCount);
    finish(jets, jetCount);
    finish(sheaths, sheathCount);
    finish(beacons, firstBeacon + boatCount);
    if (boats.instanceColor !== null) boats.instanceColor.needsUpdate = true;
    jetFlow.pulse.needsUpdate = true;
    sheathFlow.pulse.needsUpdate = true;
    beaconTint.needsUpdate = true;
    beaconGlow.needsUpdate = true;
  };

  const sample = (seconds: number, cohorts: CrewCohorts, ready: boolean, reduced: boolean): void => {
    if (disposed) return;
    const now = Number.isFinite(seconds) ? seconds : 0;
    const current = resolvePlan(cohorts);
    updateLatch(now, ready, current);
    if (reduced) {
      // A function of crew and readiness alone: neither clock nor history.
      const under = ready && current.boats.length > 0;
      compose(STILL_SECONDS, current, under ? 1 : 0, under ? STILL_RELEASE_SECONDS : null, true);
    } else {
      compose(now, landing ? manifest : current, foldAt(now), landing ? since : null, false);
    }
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    root.clear();
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    for (const material of materials) material.dispose();
  };

  // Valid picture even if the host renders before its first sample.
  sample(0, { children: 0, actives: 0, seniors: 0 }, false, true);

  return { root, sample, dispose };
}
