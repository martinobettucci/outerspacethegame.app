/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
/**
 * Coastal water detail: miniature industrial boats and their Kelvin wakes.
 *
 * Every frame is a pure function of (seed, lanes, seconds, activity, reduced, sea):
 * nothing is integrated, so seeking, pausing and frame rate cannot change it.
 * Five draw calls in total, whatever the number of lanes. See Kelvin.md.
 */
import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Sphere,
  TorusGeometry,
  Vector3, Vector4,
} from 'three';
import { swellShader, type SeaSurface } from './sky/swell';
import type { Material } from 'three';

/** A straight lane, in tiles. (x, z) is its seaward start, not its centre. */
export interface KelvinLane {
  readonly x: number;
  readonly z: number;
  /** Radians clockwise from -Z, seen from above: 0 is -Z, PI / 2 is +X. */
  readonly heading: number;
  /** Lane length in tiles, clamped to KELVIN_WASH_MAX_SPAN. */
  readonly span: number;
}

export interface KelvinWash {
  readonly root: Group;
  readonly tick: (seconds: number, activity: number, reduced: boolean, sea?: SeaSurface) => void;
  readonly dispose: () => void;
}

/** Longer lanes are clamped to this length. */
export const KELVIN_WASH_MAX_SPAN = 6;
/** Shorter lanes leave no room to feather a boat in and out; they are skipped. */
export const KELVIN_WASH_MIN_SPAN = 0.8;
/** No boat, crest or foam ever lies further than this from its lane axis. */
export const KELVIN_WASH_HALF_WIDTH = 0.5;

const TAU = Math.PI * 2;

// --- Boat and traffic -------------------------------------------------------

const BOAT_LENGTH = 0.24;
const HALF_LENGTH = BOAT_LENGTH / 2;
const TILES_PER_BOAT = 2;
const MAX_BOATS_PER_LANE = 3;
/** Beyond this, lanes lose their extra boats but always keep one. */
const BOAT_BUDGET = 48;
const MIN_SPEED = 0.18;
const MAX_SPEED = 0.21;
/** Share of the activity range over which one boat eases in. */
const PRESENCE_RAMP = 0.12;
const MIN_DRAWN_SCALE = 0.001;
const PROPELLER_Y = -0.006;
const PROPELLER_Z = 0.11;
const PROPELLER_RATE = 9;

// --- Kelvin crests ----------------------------------------------------------

/** Wavelength at REFERENCE_SPEED; it scales with speed squared, as in deep water. */
const REFERENCE_WAVELENGTH = 0.15;
const REFERENCE_SPEED = 0.2;
const WAKE_LENGTH = 1.2;
const CREST_COUNT = 7;
const CREST_PHASE = 0.6;
/** Propagation angle of the cusp, where transverse and divergent waves meet. */
const CUSP_ANGLE = Math.asin(1 / Math.sqrt(3));
const MAX_ANGLE = (75 * Math.PI) / 180;
const DIVERGENT_SEGMENTS = 5;
const TRANSVERSE_SEGMENTS = 8;
const CREST_ROWS = 2 * DIVERGENT_SEGMENTS + TRANSVERSE_SEGMENTS + 1;
/** The wave system starts just behind the stem, ahead of the boat centre. */
const APEX_OFFSET = 0.085;
const CREST_HEIGHT = 0.009;

// --- Foam -------------------------------------------------------------------

const STERN_OFFSET = -0.11;
const BOW_OFFSET = 0.1;
const SLICK_LENGTH = 0.7;
const SLICK_ROWS = 13;
const WASH_SPACING = 0.048;
const WASH_LIFE = 5;
const WASH_SLOTS = Math.ceil((MAX_SPEED * WASH_LIFE) / WASH_SPACING) + 1;
const FLECK_SPACING = 0.085;
const FLECK_LIFE = 3.6;
const FLECK_SLOTS = Math.ceil((MAX_SPEED * FLECK_LIFE) / FLECK_SPACING) + 1;
const CURRENT_SPEED = 0.012;
const PUFF_RIM = 6;
const PUFF_VERTICES = PUFF_RIM + 1;

/** Extra virtual travel after a lane ends, so the last foam can evaporate. */
const CYCLE_TAIL = Math.max(WAKE_LENGTH, MAX_SPEED * WASH_LIFE) + 0.15;

// Stacked heights: they prevent z-fighting and give the layers real parallax.
const SLICK_Y = 0.0015;
const CREST_Y = 0.0025;
const FOAM_Y = 0.004;

const SLICK_VERTICES = SLICK_ROWS * 3;
const CREST_VERTICES = CREST_COUNT * CREST_ROWS * 3;
const PUFF_COUNT = WASH_SLOTS + 2 * FLECK_SLOTS;
const VERTICES_PER_BOAT = SLICK_VERTICES + CREST_VERTICES + PUFF_COUNT * PUFF_VERTICES;

const SLICK_TINT = new Color(0x9fd8d6);
const CREST_TINT = new Color(0xd3eef0);
const FOAM_TINT = new Color(0xffffff);
const LIVERIES: readonly Color[] = [
  new Color(1, 1, 1),
  new Color(1, 0.9, 0.82),
  new Color(0.84, 0.94, 1),
  new Color(0.88, 1, 0.88),
];

// --- Maths ------------------------------------------------------------------

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function smoothstep(low: number, high: number, value: number): number {
  const t = clamp((value - low) / (high - low), 0, 1);
  return t * t * (3 - 2 * t);
}

function positiveModulo(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function hash32(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ b, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16) ^ c, 0x27d4eb2f);
  return h ^ (h >>> 15);
}

function hash01(a: number, b: number, c: number): number {
  return (hash32(a, b, c) >>> 0) / 0x100000000;
}

function seedToInteger(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  const whole = Math.floor(seed);
  return hash32(whole | 0, Math.floor((seed - whole) * 0x100000000) | 0, 0);
}

/**
 * Point on the unit Kelvin crest for a wave travelling at `theta` from the
 * boat's axis. `trail` is measured aft of the apex, `side` across the lane.
 * The envelope of all such points is the classic wedge of half-angle asin(1/3).
 */
export function kelvinCrestPoint(theta: number): { trail: number; side: number } {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  return { trail: cos * (1 + sin * sin), side: cos * cos * sin };
}

interface CrestRow {
  readonly cos: number;
  readonly sin: number;
  readonly trail: number;
  readonly side: number;
  readonly weight: number;
}

/** Samples hit the cusp exactly, so no quad straddles the fold in the crest. */
function createCrestRows(): readonly CrestRow[] {
  const angles: number[] = [];
  const divergentStep = (MAX_ANGLE - CUSP_ANGLE) / DIVERGENT_SEGMENTS;
  for (let i = 0; i < DIVERGENT_SEGMENTS; i += 1) angles.push(-MAX_ANGLE + i * divergentStep);
  for (let i = 0; i <= TRANSVERSE_SEGMENTS; i += 1) {
    angles.push(CUSP_ANGLE * ((2 * i) / TRANSVERSE_SEGMENTS - 1));
  }
  for (let i = 1; i <= DIVERGENT_SEGMENTS; i += 1) angles.push(CUSP_ANGLE + i * divergentStep);

  return angles.map((theta) => {
    const fromCusp = (Math.abs(theta) - CUSP_ANGLE) / 0.28;
    const taper = smoothstep(0, 0.35, MAX_ANGLE - Math.abs(theta));
    return {
      cos: Math.cos(theta),
      sin: Math.sin(theta),
      ...kelvinCrestPoint(theta),
      weight: (0.4 + 0.6 * Math.exp(-fromCusp * fromCusp)) * taper,
    };
  });
}

const CREST_ROW_TABLE = createCrestRows();

// --- Traffic plan -----------------------------------------------------------

interface Boat {
  readonly x: number;
  readonly z: number;
  readonly heading: number;
  readonly forwardX: number;
  readonly forwardZ: number;
  readonly span: number;
  /** Distance travelled by the boat centre while it is afloat. */
  readonly path: number;
  readonly feather: number;
  readonly cycle: number;
  readonly speed: number;
  readonly wavelength: number;
  readonly phase: number;
  /** Travelled distance used for the frozen, reduced-motion pose. */
  readonly stillDistance: number;
  readonly berth: number;
  readonly approach: number;
  /** Activity at which this boat starts to ease in. */
  readonly threshold: number;
  readonly salt: number;
  readonly swayPhase: number;
  readonly livery: Color;
  readonly currentForward: number;
  readonly currentSide: number;
  readonly firstVertex: number;
}

function isUsableLane(lane: KelvinLane): boolean {
  return (
    Number.isFinite(lane.x) &&
    Number.isFinite(lane.z) &&
    Number.isFinite(lane.heading) &&
    Number.isFinite(lane.span) &&
    lane.span >= KELVIN_WASH_MIN_SPAN
  );
}

function planBoats(seed: number, lanes: readonly KelvinLane[]): readonly Boat[] {
  const perLaneBudget = Math.max(1, Math.floor(BOAT_BUDGET / Math.max(1, lanes.length)));
  const slots: { lane: KelvinLane; laneIndex: number; slot: number; slotCount: number }[] = [];
  lanes.forEach((lane, laneIndex) => {
    const span = Math.min(lane.span, KELVIN_WASH_MAX_SPAN);
    const wanted = clamp(Math.floor(span / TILES_PER_BOAT), 1, MAX_BOATS_PER_LANE);
    const slotCount = Math.min(wanted, perLaneBudget);
    for (let slot = 0; slot < slotCount; slot += 1) slots.push({ lane, laneIndex, slot, slotCount });
  });

  // Each lane receives its first boat before any lane receives a second one.
  const order = slots
    .map((entry, index) => ({
      index,
      slot: entry.slot,
      key: hash01(seed, entry.laneIndex, 100 + entry.slot),
    }))
    .sort((a, b) => a.slot - b.slot || a.key - b.key || a.index - b.index);
  const rankByIndex = new Map(order.map((entry, rank) => [entry.index, rank] as const));

  // One water current for the whole coast keeps foam drift coherent.
  const currentAngle = hash01(seed, 7, 11) * TAU;
  const currentX = Math.sin(currentAngle) * CURRENT_SPEED;
  const currentZ = -Math.cos(currentAngle) * CURRENT_SPEED;

  return slots.map(({ lane, laneIndex, slot, slotCount }, index) => {
    const span = Math.min(lane.span, KELVIN_WASH_MAX_SPAN);
    const path = span - BOAT_LENGTH;
    const speed = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * hash01(seed, laneIndex, 1);
    const speedRatio = speed / REFERENCE_SPEED;
    const salt = hash32(seed, laneIndex + 1, slot + 1);
    const forwardX = Math.sin(lane.heading);
    const forwardZ = -Math.cos(lane.heading);
    const rank = rankByIndex.get(index) ?? 0;
    return {
      x: lane.x,
      z: lane.z,
      heading: lane.heading,
      forwardX,
      forwardZ,
      span,
      path,
      feather: Math.min(0.5, path * 0.3),
      cycle: span + CYCLE_TAIL,
      speed,
      wavelength: REFERENCE_WAVELENGTH * speedRatio * speedRatio,
      phase: hash01(seed, laneIndex, 2) + slot / slotCount,
      stillDistance: (path * (slot + 0.62)) / slotCount,
      berth: span - .19 - slot * .34,
      approach: -.12 * slot,
      threshold: (rank / slots.length) * (1 - PRESENCE_RAMP),
      salt,
      swayPhase: hash01(salt, 3, 0) * TAU,
      livery: LIVERIES[Math.floor(hash01(salt, 4, 0) * LIVERIES.length)] ?? FOAM_TINT,
      currentForward: currentX * forwardX + currentZ * forwardZ,
      // Starboard is (-forwardZ, forwardX) in (x, z).
      currentSide: currentX * -forwardZ + currentZ * forwardX,
      firstVertex: index * VERTICES_PER_BOAT,
    };
  });
}

// --- Water batch ------------------------------------------------------------

interface WaterBuffers {
  readonly positions: Float32Array;
  readonly colors: Float32Array;
}

/** Zero at both lane ends and outside, one in the open part of the lane. */
function laneWindow(boat: Boat, along: number): number {
  return smoothstep(0, boat.feather, along) * smoothstep(0, boat.feather, boat.span - along);
}

/** `along` is clamped, so even transparent vertices stay inside the lane. */
function putVertex(
  water: WaterBuffers,
  index: number,
  boat: Boat,
  along: number,
  side: number,
  y: number,
  tint: Color,
  alpha: number,
): void {
  const s = clamp(along, 0, boat.span);
  const p = index * 3;
  water.positions[p] = boat.x + boat.forwardX * s - boat.forwardZ * side;
  water.positions[p + 1] = y;
  water.positions[p + 2] = boat.z + boat.forwardZ * s + boat.forwardX * side;
  const c = index * 4;
  water.colors[c] = tint.r;
  water.colors[c + 1] = tint.g;
  water.colors[c + 2] = tint.b;
  water.colors[c + 3] = alpha;
}

/** Pale aerated ribbon left by the screw. */
function writeSlick(water: WaterBuffers, boat: Boat, stern: number, gain: number): void {
  let vertex = boat.firstVertex;
  for (let row = 0; row < SLICK_ROWS; row += 1) {
    const t = row / (SLICK_ROWS - 1);
    const along = stern - t * SLICK_LENGTH;
    const half = 0.018 + 0.03 * Math.sqrt(t);
    // The mottling is fixed to the water, so the boat visibly moves past it.
    const mottle = 0.8 + 0.2 * Math.sin(along * 43 + boat.swayPhase);
    const alpha =
      0.34 * smoothstep(0, 0.08, t) * (1 - t) * (1 - t) * mottle * laneWindow(boat, along) * gain;
    putVertex(water, vertex, boat, along, -half, SLICK_Y, SLICK_TINT, 0);
    putVertex(water, vertex + 1, boat, along, 0, SLICK_Y, SLICK_TINT, alpha);
    putVertex(water, vertex + 2, boat, along, half, SLICK_Y, SLICK_TINT, 0);
    vertex += 3;
  }
}

/** Crests are stationary relative to the boat; their sparkle belongs to the water. */
function writeCrests(water: WaterBuffers, boat: Boat, centre: number, gain: number): void {
  const apex = centre + APEX_OFFSET;
  const half = boat.wavelength * 0.13;
  let vertex = boat.firstVertex + SLICK_VERTICES;
  for (let crest = 0; crest < CREST_COUNT; crest += 1) {
    const size = boat.wavelength * (crest + CREST_PHASE);
    for (const row of CREST_ROW_TABLE) {
      const trail = size * row.trail;
      const side = size * row.side;
      const along = apex - trail;
      const envelope =
        smoothstep(0.04, 0.16, trail) * (1 - smoothstep(0.3, WAKE_LENGTH, trail));
      const sparkle =
        0.72 +
        0.28 * Math.sin(along * 37 + boat.swayPhase) * Math.sin(side * 41 + along * 11);
      const strength = row.weight * envelope * sparkle * laneWindow(boat, along) * gain;
      putVertex(water, vertex, boat, along + half, side, CREST_Y, CREST_TINT, 0);
      putVertex(
        water,
        vertex + 1,
        boat,
        along,
        side,
        CREST_Y + CREST_HEIGHT * strength,
        CREST_TINT,
        0.62 * strength,
      );
      putVertex(water, vertex + 2, boat, along - half, side, CREST_Y, CREST_TINT, 0);
      vertex += 3;
    }
  }
}

/** Soft, irregular foam patch: opaque heart, fully transparent rim. */
function writePuff(
  water: WaterBuffers,
  boat: Boat,
  vertex: number,
  along: number,
  side: number,
  radius: number,
  lift: number,
  alpha: number,
  salt: number,
): void {
  putVertex(water, vertex, boat, along, side, FOAM_Y + lift, FOAM_TINT, alpha);
  for (let k = 0; k < PUFF_RIM; k += 1) {
    const angle = (k / PUFF_RIM) * TAU;
    const reach = alpha > 0 ? radius * (0.72 + 0.5 * hash01(salt, k, 5)) : 0;
    putVertex(
      water,
      vertex + 1 + k,
      boat,
      along + Math.cos(angle) * reach,
      side + Math.sin(angle) * reach,
      FOAM_Y,
      FOAM_TINT,
      0,
    );
  }
}

/** Quick to whiten, slow to evaporate; exactly zero at birth and at the end. */
function foamFade(age: number): number {
  if (age <= 0 || age >= 1) return 0;
  return smoothstep(0, 0.12, age) * (1 - age) * (1 - age);
}

/**
 * Foam is born on a lattice fixed to the lane. A patch depends only on its own
 * lattice index and age, so buffer slots can be reassigned without any jump.
 */
function writeFoam(
  water: WaterBuffers,
  boat: Boat,
  centre: number,
  lap: number,
  gain: number,
): void {
  let vertex = boat.firstVertex + SLICK_VERTICES + CREST_VERTICES;

  const stern = centre + STERN_OFFSET;
  const newestWash = Math.floor(stern / WASH_SPACING);
  for (let slot = 0; slot < WASH_SLOTS; slot += 1) {
    const cell = newestWash - slot;
    const born = cell * WASH_SPACING;
    const seconds = (stern - born) / boat.speed;
    const age = seconds / WASH_LIFE;
    const salt = hash32(boat.salt, cell, lap);
    // The screw pushes water aft, then drag stops it and the current takes over.
    const slip = 0.05 * (1 - Math.exp(-seconds / 0.6));
    const along = born - slip + boat.currentForward * seconds;
    const swirl = Math.sin(born * 28 + boat.swayPhase) * (0.006 + 0.012 * clamp(age, 0, 1));
    const side = swirl + (hash01(salt, 1, 0) - 0.5) * 0.016 + boat.currentSide * seconds;
    const radius = (0.014 + 0.026 * Math.sqrt(clamp(age, 0, 1))) * (0.8 + 0.4 * hash01(salt, 2, 0));
    const alpha =
      0.85 * foamFade(age) * laneWindow(boat, along) * (0.65 + 0.35 * hash01(salt, 3, 0)) * gain;
    writePuff(water, boat, vertex, along, side, radius, 0.004 * hash01(salt, 4, 0), alpha, salt);
    vertex += PUFF_VERTICES;
  }

  const bow = centre + BOW_OFFSET;
  const newestFleck = Math.floor(bow / FLECK_SPACING);
  for (let direction = -1; direction <= 1; direction += 2) {
    for (let slot = 0; slot < FLECK_SLOTS; slot += 1) {
      const cell = newestFleck - slot;
      const born = cell * FLECK_SPACING;
      const seconds = (bow - born) / boat.speed;
      const age = seconds / FLECK_LIFE;
      const salt = hash32(boat.salt ^ (direction * 7919), cell, lap);
      const spread = 0.022 + 0.11 * (1 - Math.exp(-seconds / 1.3));
      const along = born + 0.02 * (hash01(salt, 1, 0) - 0.5) + boat.currentForward * seconds;
      const side =
        direction * spread * (0.85 + 0.3 * hash01(salt, 2, 0)) + boat.currentSide * seconds;
      const radius = 0.009 + 0.014 * Math.sqrt(clamp(age, 0, 1));
      const alpha =
        0.6 * foamFade(age) * laneWindow(boat, along) * (0.5 + 0.5 * hash01(salt, 3, 0)) * gain;
      writePuff(water, boat, vertex, along, side, radius, 0.003, alpha, salt);
      vertex += PUFF_VERTICES;
    }
  }
}

function collapseWater(water: WaterBuffers, boat: Boat): void {
  for (let i = 0; i < VERTICES_PER_BOAT; i += 1) {
    putVertex(water, boat.firstVertex + i, boat, 0, 0, 0, FOAM_TINT, 0);
  }
}

/** Triangles wind counter-clockwise seen from above, whatever the heading. */
function createWaterIndex(boats: readonly Boat[]): Uint32Array {
  const indices: number[] = [];
  for (const boat of boats) {
    let first = boat.firstVertex;
    for (let row = 0; row < SLICK_ROWS - 1; row += 1) {
      for (let column = 0; column < 2; column += 1) {
        const a = first + row * 3 + column;
        indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
      }
    }
    first += SLICK_VERTICES;
    for (let crest = 0; crest < CREST_COUNT; crest += 1) {
      for (let row = 0; row < CREST_ROWS - 1; row += 1) {
        // A crest folds back on itself at each cusp, which reverses its winding.
        const transverse =
          row >= DIVERGENT_SEGMENTS && row < DIVERGENT_SEGMENTS + TRANSVERSE_SEGMENTS;
        for (let column = 0; column < 2; column += 1) {
          const a = first + row * 3 + column;
          if (transverse) indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
          else indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
      }
      first += CREST_ROWS * 3;
    }
    for (let puff = 0; puff < PUFF_COUNT; puff += 1) {
      for (let k = 0; k < PUFF_RIM; k += 1) {
        indices.push(first, first + 1 + ((k + 1) % PUFF_RIM), first + 1 + k);
      }
      first += PUFF_VERTICES;
    }
  }
  return new Uint32Array(indices);
}

/** Crest shape is constant in the boat frame, so normals are written once. */
function createWaterNormals(boats: readonly Boat[]): Float32Array {
  const normals = new Float32Array(boats.length * VERTICES_PER_BOAT * 3);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  const normal = new Vector3();
  for (const boat of boats) {
    let vertex = boat.firstVertex + SLICK_VERTICES;
    for (let crest = 0; crest < CREST_COUNT; crest += 1) {
      for (const row of CREST_ROW_TABLE) {
        for (let column = -1; column <= 1; column += 1) {
          const tilt = column * 0.55;
          const forward = -row.cos * tilt;
          const side = -row.sin * tilt;
          normal
            .set(
              boat.forwardX * forward - boat.forwardZ * side,
              1,
              boat.forwardZ * forward + boat.forwardX * side,
            )
            .normalize();
          normals[vertex * 3] = normal.x;
          normals[vertex * 3 + 1] = normal.y;
          normals[vertex * 3 + 2] = normal.z;
          vertex += 1;
        }
      }
    }
  }
  return normals;
}

// --- Boat model -------------------------------------------------------------
// Local frame: -Z is the bow, +X is starboard, y = 0 is the waterline.

type Point2 = readonly [number, number];
type Point3 = readonly [number, number, number];

interface Station {
  readonly z: number;
  /** Convex cross-section, in order around the ring. */
  readonly ring: readonly Point2[];
}

/** Merges coloured primitives into one non-indexed geometry. */
class PartBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];

  box(size: Point3, at: Point3, color: number): this {
    return this.add(new BoxGeometry(...size), new Matrix4().makeTranslation(...at), color);
  }

  cylinder(
    radius: number,
    length: number,
    at: Point3,
    axis: 'x' | 'y' | 'z',
    color: number,
    topRadius = radius,
  ): this {
    const matrix = new Matrix4();
    if (axis === 'x') matrix.makeRotationZ(Math.PI / 2);
    if (axis === 'z') matrix.makeRotationX(Math.PI / 2);
    matrix.setPosition(...at);
    return this.add(new CylinderGeometry(topRadius, radius, length, 8), matrix, color);
  }

  bar(from: Point3, to: Point3, thickness: number, color: number): this {
    const start = new Vector3(...from);
    const end = new Vector3(...to);
    const direction = end.clone().sub(start);
    const length = direction.length();
    const turn = new Quaternion().setFromUnitVectors(
      new Vector3(0, 0, 1),
      direction.divideScalar(length),
    );
    const matrix = new Matrix4().compose(
      start.add(end).multiplyScalar(0.5),
      turn,
      new Vector3(1, 1, 1),
    );
    return this.add(new BoxGeometry(thickness, thickness, length), matrix, color);
  }

  /** Consumes `source`: it is only a CPU-side stamp. */
  add(source: BufferGeometry, matrix: Matrix4, color: number): this {
    const flat = source.index ? source.toNonIndexed() : source;
    const position = flat.getAttribute('position');
    const normal = flat.getAttribute('normal');
    const normalMatrix = new Matrix3().getNormalMatrix(matrix);
    const tint = new Color(color);
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      this.push(p, n, tint);
    }
    if (flat !== source) flat.dispose();
    source.dispose();
    return this;
  }

  /** Flat-shaded skin over consecutive convex sections, capped at both ends. */
  loft(stations: readonly Station[], color: number): this {
    const tint = new Color(color);
    for (let i = 0; i + 1 < stations.length; i += 1) {
      const near = stations[i];
      const far = stations[i + 1];
      if (!near || !far) continue;
      const nearCentre = ringCentre(near.ring);
      const farCentre = ringCentre(far.ring);
      for (let k = 0; k < near.ring.length; k += 1) {
        const next = (k + 1) % near.ring.length;
        const a = stationPoint(near, k);
        const b = stationPoint(near, next);
        const c = stationPoint(far, k);
        const d = stationPoint(far, next);
        const outward = new Vector3(
          (a.x + b.x + c.x + d.x) / 4 - (nearCentre[0] + farCentre[0]) / 2,
          (a.y + b.y + c.y + d.y) / 4 - (nearCentre[1] + farCentre[1]) / 2,
          0,
        );
        this.triangle(a, b, c, outward, tint);
        this.triangle(b, d, c, outward, tint);
      }
    }
    const first = stations[0];
    const last = stations[stations.length - 1];
    if (first && last) {
      const direction = Math.sign(first.z - last.z);
      this.cap(first, new Vector3(0, 0, direction), tint);
      this.cap(last, new Vector3(0, 0, -direction), tint);
    }
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    return geometry;
  }

  private cap(station: Station, outward: Vector3, tint: Color): void {
    const origin = stationPoint(station, 0);
    for (let k = 1; k + 1 < station.ring.length; k += 1) {
      this.triangle(
        origin,
        stationPoint(station, k),
        stationPoint(station, k + 1),
        outward,
        tint,
      );
    }
  }

  /** The hint orients the face, so sections may be listed either way round. */
  private triangle(a: Vector3, b: Vector3, c: Vector3, outward: Vector3, tint: Color): void {
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    if (normal.lengthSq() < 1e-20) return;
    normal.normalize();
    const flipped = normal.dot(outward) < 0;
    if (flipped) normal.negate();
    this.push(a, normal, tint);
    this.push(flipped ? c : b, normal, tint);
    this.push(flipped ? b : c, normal, tint);
  }

  private push(position: Vector3, normal: Vector3, tint: Color): void {
    this.positions.push(position.x, position.y, position.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.colors.push(tint.r, tint.g, tint.b);
  }
}

function stationPoint(station: Station, index: number): Vector3 {
  const point = station.ring[index];
  if (!point) throw new RangeError('Loft stations must share the same ring size');
  return new Vector3(point[0], point[1], station.z);
}

function ringCentre(ring: readonly Point2[]): Point2 {
  let x = 0;
  let y = 0;
  for (const point of ring) {
    x += point[0];
    y += point[1];
  }
  return [x / ring.length, y / ring.length];
}

const PAINT = {
  hull: 0x2f4a55,
  bulwark: 0x3f606b,
  deck: 0x8a7458,
  cabin: 0xd9d2bd,
  glass: 0x17303c,
  steel: 0x5d6569,
  dark: 0x24282b,
  signal: 0xa8452f,
  brass: 0xc99a45,
  brassLight: 0xdcb364,
  brassDark: 0x94692c,
} as const;

interface HullStation {
  readonly z: number;
  readonly deckHalf: number;
  readonly deckY: number;
  readonly chineHalf: number;
  readonly chineY: number;
  readonly keelY: number;
}

const HULL: readonly HullStation[] = [
  { z: -0.12, deckHalf: 0.003, deckY: 0.034, chineHalf: 0.002, chineY: 0.012, keelY: -0.004 },
  { z: -0.095, deckHalf: 0.02, deckY: 0.031, chineHalf: 0.012, chineY: 0.004, keelY: -0.012 },
  { z: -0.055, deckHalf: 0.036, deckY: 0.027, chineHalf: 0.028, chineY: -0.002, keelY: -0.016 },
  { z: 0, deckHalf: 0.04, deckY: 0.023, chineHalf: 0.034, chineY: -0.004, keelY: -0.018 },
  { z: 0.098, deckHalf: 0.037, deckY: 0.024, chineHalf: 0.03, chineY: -0.001, keelY: -0.012 },
  { z: 0.1, deckHalf: 0.037, deckY: 0.024, chineHalf: 0.03, chineY: 0.007, keelY: 0.004 },
  { z: 0.12, deckHalf: 0.033, deckY: 0.025, chineHalf: 0.027, chineY: 0.011, keelY: 0.008 },
];

function createHullGeometry(): BufferGeometry {
  const parts = new PartBuilder();
  parts.loft(
    HULL.map((s) => ({
      z: s.z,
      ring: [
        [-s.deckHalf, s.deckY],
        [-s.chineHalf, s.chineY],
        [0, s.keelY],
        [s.chineHalf, s.chineY],
        [s.deckHalf, s.deckY],
      ] as const,
    })),
    PAINT.hull,
  );
  parts.loft(
    HULL.slice(1).map((s) => slab(s.z, s.deckHalf * 0.9, s.deckY - 0.0005, s.deckY + 0.0012)),
    PAINT.deck,
  );
  // Rubbing strake along both deck edges.
  for (let i = 1; i + 1 < HULL.length; i += 1) {
    const from = HULL[i];
    const to = HULL[i + 1];
    if (!from || !to) continue;
    for (const side of [-1, 1]) {
      parts.bar(
        [side * from.deckHalf, from.deckY - 0.002, from.z],
        [side * to.deckHalf, to.deckY - 0.002, to.z],
        0.003,
        PAINT.dark,
      );
    }
  }

  // Forecastle: raised deck, windlass, bollards and anchors.
  parts.loft(
    [
      slab(-0.114, 0.006, 0.033, 0.043),
      slab(-0.092, 0.02, 0.03, 0.041),
      slab(-0.062, 0.032, 0.026, 0.038),
    ],
    PAINT.bulwark,
  );
  parts.cylinder(0.0045, 0.018, [0, 0.0455, -0.08], 'x', PAINT.steel);
  parts.cylinder(0.006, 0.002, [-0.009, 0.0455, -0.08], 'x', PAINT.dark);
  parts.cylinder(0.006, 0.002, [0.009, 0.0455, -0.08], 'x', PAINT.dark);
  for (const side of [-1, 1]) {
    parts.cylinder(0.0018, 0.007, [side * 0.017, 0.043, -0.07], 'y', PAINT.steel, 0.0024);
    parts.box([0.002, 0.009, 0.003], [side * 0.0165, 0.025, -0.1], PAINT.steel);
    parts.box([0.002, 0.003, 0.008], [side * 0.0165, 0.021, -0.1], PAINT.steel);
  }

  // Wheelhouse with framed windows, and the lower engine casing behind it.
  parts.box([0.046, 0.028, 0.05], [0, 0.036, -0.015], PAINT.cabin);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      parts.box([0.001, 0.01, 0.011], [side * 0.0234, 0.0415, -0.03 + i * 0.015], PAINT.glass);
    }
    // Screens keep each navigation lamp visible from its own side only.
    parts.box([0.004, 0.007, 0.011], [side * 0.0245, 0.0465, -0.0385], PAINT.dark);
    parts.cylinder(0.0032, 0.001, [side * 0.0182, 0.031, 0.026], 'x', PAINT.glass);
    parts.cylinder(0.0032, 0.001, [side * 0.0182, 0.031, 0.038], 'x', PAINT.glass);
  }
  for (let i = -1; i <= 1; i += 1) {
    parts.box([0.0115, 0.01, 0.001], [i * 0.0138, 0.0415, -0.0404], PAINT.glass);
  }
  parts.box([0.036, 0.016, 0.034], [0, 0.03, 0.031], PAINT.cabin);
  parts.cylinder(0.008, 0.028, [0, 0.054, 0.032], 'y', PAINT.signal, 0.007);
  parts.cylinder(0.0062, 0.003, [0, 0.0705, 0.032], 'y', PAINT.dark);

  // Stern gear: towing winch, H-bitt, davit, crates and hose reel.
  parts.cylinder(0.0055, 0.02, [0, 0.0325, 0.065], 'x', PAINT.steel);
  for (const side of [-1, 1]) {
    parts.cylinder(0.0085, 0.002, [side * 0.011, 0.0325, 0.065], 'x', PAINT.dark);
    parts.box([0.003, 0.014, 0.003], [side * 0.008, 0.032, 0.088], PAINT.dark);
  }
  parts.box([0.024, 0.0028, 0.0028], [0, 0.0355, 0.088], PAINT.dark);
  parts.bar([0.026, 0.024, 0.078], [0.026, 0.056, 0.078], 0.0032, PAINT.signal);
  parts.bar([0.026, 0.055, 0.078], [0.012, 0.062, 0.108], 0.0024, PAINT.signal);
  parts.bar([0.012, 0.062, 0.108], [0.012, 0.043, 0.108], 0.0009, PAINT.dark);
  parts.box([0.004, 0.003, 0.004], [0.012, 0.0425, 0.108], PAINT.steel);
  parts.box([0.011, 0.009, 0.012], [-0.024, 0.0295, 0.075], PAINT.signal);
  parts.box([0.009, 0.007, 0.009], [-0.024, 0.0285, 0.089], PAINT.steel);
  parts.add(
    new TorusGeometry(0.0055, 0.0018, 4, 10),
    new Matrix4().makeRotationX(Math.PI / 2).setPosition(-0.017, 0.0275, 0.106),
    PAINT.dark,
  );
  parts.box([0.002, 0.018, 0.005], [0, -0.004, 0.1165], PAINT.steel);

  // Tyre fenders.
  for (const side of [-1, 1]) {
    for (const z of [-0.025, 0.045]) {
      parts.add(
        new TorusGeometry(0.0055, 0.002, 4, 8),
        new Matrix4().makeRotationY(Math.PI / 2).setPosition(side * 0.0405, 0.015, z),
        PAINT.dark,
      );
    }
  }
  return parts.build();
}

function slab(z: number, half: number, bottom: number, top: number): Station {
  return {
    z,
    ring: [
      [-half, bottom],
      [half, bottom],
      [half, top],
      [-half, top],
    ],
  };
}

function arch(z: number, half: number, base: number, rise: number): Station {
  const ring: Point2[] = [];
  for (let i = 0; i <= 6; i += 1) {
    const angle = (i / 6) * Math.PI;
    ring.push([Math.cos(angle) * half, base + Math.sin(angle) * rise]);
  }
  return { z, ring };
}

/** Vaulted roof of alternating brass plates joined by raised standing seams. */
function addSegmentedRoof(
  parts: PartBuilder,
  from: number,
  to: number,
  half: number,
  base: number,
  rise: number,
  segments: number,
): void {
  const pitch = (to - from) / segments;
  const seam = 0.0006;
  for (let i = 0; i < segments; i += 1) {
    const start = from + i * pitch;
    parts.loft(
      [arch(start + seam, half, base, rise), arch(start + pitch - seam, half, base, rise)],
      i % 2 === 0 ? PAINT.brass : PAINT.brassLight,
    );
  }
  for (let i = 0; i <= segments; i += 1) {
    const z = clamp(from + i * pitch, from + seam, to - seam);
    parts.loft(
      [
        arch(z - seam, half + 0.001, base, rise + 0.0012),
        arch(z + seam, half + 0.001, base, rise + 0.0012),
      ],
      PAINT.brassDark,
    );
  }
}

function createBrassGeometry(): BufferGeometry {
  const parts = new PartBuilder();
  addSegmentedRoof(parts, -0.043, 0.013, 0.027, 0.05, 0.012, 6);
  addSegmentedRoof(parts, 0.0145, 0.05, 0.02, 0.038, 0.006, 4);

  // Funnel bands, mast, spreader and whistle.
  parts.cylinder(0.0086, 0.002, [0, 0.0685, 0.032], 'y', PAINT.brassLight);
  parts.cylinder(0.0086, 0.0015, [0, 0.056, 0.032], 'y', PAINT.brassDark);
  parts.cylinder(0.0012, 0.032, [0, 0.077, -0.008], 'y', PAINT.brass, 0.0008);
  parts.box([0.018, 0.0012, 0.0012], [0, 0.081, -0.008], PAINT.brassDark);
  parts.cylinder(0.0014, 0.007, [0.0095, 0.06, 0.028], 'y', PAINT.brassLight);

  // Forecastle rail, tapering with the bow.
  for (const side of [-1, 1]) {
    const feet: readonly Point3[] = [
      [side * 0.005, 0.043, -0.111],
      [side * 0.018, 0.041, -0.092],
      [side * 0.029, 0.038, -0.066],
    ];
    feet.forEach((foot, i) => {
      const head: Point3 = [foot[0], foot[1] + 0.01, foot[2]];
      parts.bar(foot, head, 0.0012, PAINT.brass);
      const next = feet[i + 1];
      if (next) parts.bar(head, [next[0], next[1] + 0.01, next[2]], 0.0012, PAINT.brassLight);
    });
    // Handrail along the wheelhouse.
    parts.bar([side * 0.0245, 0.032, -0.03], [side * 0.0245, 0.032, 0.008], 0.0012, PAINT.brass);
  }
  return parts.build();
}

function createPropellerGeometry(): BufferGeometry {
  const parts = new PartBuilder();
  parts.cylinder(0.0025, 0.005, [0, 0, 0], 'z', PAINT.brassDark);
  for (let blade = 0; blade < 4; blade += 1) {
    const matrix = new Matrix4()
      .makeRotationZ((blade / 4) * TAU)
      .multiply(new Matrix4().makeTranslation(0, 0.006, 0))
      .multiply(new Matrix4().makeRotationY(0.6));
    parts.add(
      new BoxGeometry(0.0044, 0.009, 0.0009),
      matrix,
      blade % 2 === 0 ? PAINT.brass : PAINT.brassLight,
    );
  }
  return parts.build();
}

/**
 * Red to port, green to starboard. The lamps also differ by shape (can and
 * cone, like channel buoys), so the pair does not rely on hue alone.
 */
function createLampGeometry(): BufferGeometry {
  const parts = new PartBuilder();
  parts.cylinder(0.0028, 0.0052, [-0.0285, 0.0465, -0.0385], 'y', 0xff3a2e);
  parts.add(
    new ConeGeometry(0.0034, 0.0066, 8),
    new Matrix4().makeTranslation(0.0285, 0.0468, -0.0385),
    0x35f08a,
  );
  parts.add(
    new IcosahedronGeometry(0.0026, 0),
    new Matrix4().makeTranslation(0, 0.0945, -0.008),
    0xfff1cf,
  );
  parts.add(
    new IcosahedronGeometry(0.0022, 0),
    new Matrix4().makeTranslation(0, 0.0295, 0.117),
    0xfff1cf,
  );
  return parts.build();
}

// --- Emitter ----------------------------------------------------------------

/** Scenery must never intercept clicks meant for ports or tiles. */
function ignoreRaycast(): void {
  // Intentionally empty.
}

function boundingSphereOf(boats: readonly Boat[]): Sphere {
  const box = new Box3();
  const point = new Vector3();
  for (const boat of boats) {
    box.expandByPoint(point.set(boat.x, 0, boat.z));
    box.expandByPoint(
      point.set(boat.x + boat.forwardX * boat.span, 0, boat.z + boat.forwardZ * boat.span),
    );
  }
  const sphere = box.getBoundingSphere(new Sphere());
  sphere.radius += KELVIN_WASH_HALF_WIDTH + 0.1;
  return sphere;
}

export function kelvinWash(seed: number, lanes: readonly KelvinLane[]): KelvinWash {
  const root = new Group();
  root.name = 'kelvin-wash';
  const usable = lanes.filter(isUsableLane);
  const boats = planBoats(seedToInteger(seed), usable);
  root.userData['kelvinWash'] = {
    decorative: true,
    lanes: usable.length,
    skippedLanes: lanes.length - usable.length,
    boats: boats.length,
  };
  if (boats.length === 0) {
    return { root, tick: () => undefined, dispose: () => void root.removeFromParent() };
  }

  const sphere = boundingSphereOf(boats);
  // Toggled instead of root.visible, which belongs to the host.
  const content = new Group();
  content.name = 'kelvin-wash-content';
  content.visible = false;
  root.add(content);

  const vertexCount = boats.length * VERTICES_PER_BOAT;
  const water: WaterBuffers = {
    positions: new Float32Array(vertexCount * 3),
    colors: new Float32Array(vertexCount * 4),
  };
  const positionAttribute = new BufferAttribute(water.positions, 3).setUsage(DynamicDrawUsage);
  // Four components: Three.js then honours vertex alpha without a custom shader.
  const colorAttribute = new BufferAttribute(water.colors, 4).setUsage(DynamicDrawUsage);
  const waterGeometry = new BufferGeometry();
  waterGeometry.setAttribute('position', positionAttribute);
  waterGeometry.setAttribute('normal', new BufferAttribute(createWaterNormals(boats), 3));
  waterGeometry.setAttribute('color', colorAttribute);
  waterGeometry.setIndex(new BufferAttribute(createWaterIndex(boats), 1));
  waterGeometry.boundingSphere = sphere.clone();

  const waterMaterial = new MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness: 0.62,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const wave = new Vector4(1, 0, 0, 0);
  waterMaterial.onBeforeCompile = shader => {
    shader.uniforms.swell = { value: wave };
    shader.vertexShader = swellShader + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed.y+=seaRise(position.xz);');
  };
  const paintMaterial = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.08,
  });
  const brassMaterial = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.55,
  });
  const lampMaterial = new MeshBasicMaterial({ vertexColors: true });

  const waterMesh = new Mesh(waterGeometry, waterMaterial);
  waterMesh.name = 'kelvin-wash-water';
  waterMesh.renderOrder = 2;
  waterMesh.raycast = ignoreRaycast;
  content.add(waterMesh);

  const createFleet = (name: string, geometry: BufferGeometry, material: Material) => {
    const mesh = new InstancedMesh(geometry, material, boats.length);
    mesh.name = `kelvin-wash-${name}`;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    mesh.boundingSphere = sphere.clone();
    mesh.raycast = ignoreRaycast;
    content.add(mesh);
    return mesh;
  };
  const hulls = createFleet('hull', createHullGeometry(), paintMaterial);
  const brass = createFleet('brass', createBrassGeometry(), brassMaterial);
  const propellers = createFleet('propeller', createPropellerGeometry(), brassMaterial);
  const lamps = createFleet('lamps', createLampGeometry(), lampMaterial);
  const fleets = [hulls, brass, propellers, lamps] as const;
  // Allocated up front so the material compiles with instance colours.
  boats.forEach((boat, index) => hulls.setColorAt(index, boat.livery));

  const collapsed = new Set<Boat>();
  const boatMatrix = new Matrix4();
  const propellerMatrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const euler = new Euler(0, 0, 0, 'YXZ');
  const scale = new Vector3();

  let disposed = false;
  let lastTime = Number.NaN;
  let lastDensity = Number.NaN;
  let lastReduced = false;

  let lastPort = 0;
  const placeBoat = (boat: Boat, slot: number, centre: number, side: number, size: number, time: number, sea?: SeaSurface) => {
    euler.set(
      0.02 * Math.sin(time * 1.3 + boat.swayPhase),
      -boat.heading,
      0.03 * Math.sin(time * 0.9 + boat.swayPhase * 1.7),
    );
    position.set(
      boat.x + boat.forwardX * centre - boat.forwardZ * side,
      0.0015 * Math.sin(time * 1.1 + boat.swayPhase),
      boat.z + boat.forwardZ * centre + boat.forwardX * side,
    );
    if (sea) {
      const { x, z } = position;
      position.y = sea.height(x, z);
      const dx = .09 * boat.forwardX, dz = .09 * boat.forwardZ;
      euler.x = Math.atan((sea.height(x + dx, z + dz) - sea.height(x - dx, z - dz)) / .18);
      euler.z = Math.atan((sea.height(x - dz, z + dx) - sea.height(x + dz, z - dx)) / .18);
    }
    boatMatrix.compose(position, rotation.setFromEuler(euler), scale.setScalar(size));
    hulls.setMatrixAt(slot, boatMatrix);
    hulls.setColorAt(slot, boat.livery);
    brass.setMatrixAt(slot, boatMatrix);
    lamps.setMatrixAt(slot, boatMatrix);
    propellerMatrix
      .makeRotationZ((lastPort === 1 ? 0 : time * PROPELLER_RATE + boat.swayPhase) % TAU)
      .setPosition(0, PROPELLER_Y, PROPELLER_Z)
      .premultiply(boatMatrix);
    propellers.setMatrixAt(slot, propellerMatrix);
  };

  const tick = (seconds: number, activity: number, reduced: boolean, sea?: SeaSurface): void => {
    if (disposed) return;
    const density = Number.isFinite(activity) ? clamp(activity, 0, 1) : 0;
    const time = reduced || !Number.isFinite(seconds) ? 0 : seconds;
    const port = sea?.inPort ?? 0;
    if (time === lastTime && density === lastDensity && reduced === lastReduced && port === lastPort &&
        (sea ? wave.equals(sea.swell) : wave.z === 0)) return;
    if (sea) wave.copy(sea.swell);
    else wave.set(1, 0, 0, 0);
    lastPort = port;
    const docking = smoothstep(0, .84, port), tied = smoothstep(.84, 1, port);
    // Idle the screws before leaving the axis of the wake. Each launch
    // passes to port of the next, then closes the last gap to its fender
    // only after every bow has reached its own longitudinal slot.
    const thrust = 1 - smoothstep(0, .35, docking);
    const passing = smoothstep(.35, .63, docking) * (1 - tied);
    waterMesh.visible = thrust > 0;
    lastTime = time;
    lastDensity = density;
    lastReduced = reduced;

    content.visible = density > 0;
    let drawn = 0;
    for (const boat of boats) {
      const presence = smoothstep(boat.threshold, boat.threshold + PRESENCE_RAMP, density);
      if (presence <= 0) {
        if (!collapsed.has(boat)) {
          collapseWater(water, boat);
          collapsed.add(boat);
        }
        continue;
      }
      collapsed.delete(boat);

      const total = time * boat.speed + boat.phase * boat.cycle;
      const travelled = reduced ? boat.stillDistance : positiveModulo(total, boat.cycle);
      const lap = reduced ? 0 : Math.floor(total / boat.cycle);
      // Shrink the trip towards a separate mooring in the surveyed
      // channel. Stop all travel before bringing back off-lane boats.
      const centre = (1 - docking) * (travelled + HALF_LENGTH) + docking * boat.berth;
      const arrival = smoothstep(0, boat.feather, travelled);
      const departure = smoothstep(0, boat.feather, boat.path - travelled);
      const afterglow = 1 - smoothstep(0, WAKE_LENGTH, travelled - boat.path);

      const gain = presence * arrival * thrust;
      if (waterMesh.visible) {
        writeSlick(water, boat, centre + STERN_OFFSET, gain);
        writeCrests(water, boat, centre, gain * afterglow);
        writeFoam(water, boat, centre, lap, gain);
      }

      const size = presence * (tied + (1 - tied) * arrival * departure);
      if (size > MIN_DRAWN_SCALE) {
        placeBoat(boat, drawn, centre, passing * boat.approach, size, time, sea);
        drawn += 1;
      }
    }

    if (waterMesh.visible) {
      positionAttribute.needsUpdate = true;
      colorAttribute.needsUpdate = true;
    }
    for (const fleet of fleets) {
      fleet.count = drawn;
      fleet.instanceMatrix.needsUpdate = true;
    }
    if (hulls.instanceColor) hulls.instanceColor.needsUpdate = true;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    root.clear();
    content.clear();
    waterGeometry.dispose();
    for (const fleet of fleets) {
      fleet.geometry.dispose();
      fleet.dispose();
    }
    for (const material of [waterMaterial, paintMaterial, brassMaterial, lampMaterial]) {
      material.dispose();
    }
  };

  return { root, tick, dispose };
}
