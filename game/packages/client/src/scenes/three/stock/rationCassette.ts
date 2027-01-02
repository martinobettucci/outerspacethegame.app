/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * Field ration cassette: an insulated shock case holding a low stack of
 * vacuum-packed meals. Hero supply prop for the cockpit inventory.
 *
 * LOCAL AXES (units are those of the parent group)
 *   +X right, +Y up, +Z front (towards the viewer). Y = 0 is the ground.
 *   Closed envelope: |x| < 0.51, |z| < 0.40, 0 <= y < 0.79.
 *   Open envelope:   same width and front, y < 1.38, the lid overhangs -Z.
 *
 * STATUS INPUTS, given to `tick` on every frame
 *   seconds   Time elapsed since the previous tick (a delta, not a clock).
 *   fill      Stock, 0 to 1. Whole rations are added or removed, never scaled.
 *             Any stock above zero shows at least one ration.
 *   activity  Requested opening, 0 closed to 1 fully open. The latches rock
 *             free first, then the lid hinges; closing runs the other way.
 *   reduced   Reduced motion: the requested state is shown at once and held.
 *   Out-of-range values are clamped. Non-finite ones keep the last valid value,
 *   and a non-finite or negative `seconds` counts as no elapsed time.
 *
 * OWNERSHIP
 *   The module owns every geometry, material and instance buffer it creates.
 *   The host owns the group's placement, the lights, the renderer and anything
 *   it adds to the group. `dispose` detaches the group and frees owned
 *   resources only; it may be called more than once.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';

export interface RationCassette {
  /** Root object. Place it freely; its own transform is never written. */
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Mechanism
// ---------------------------------------------------------------------------

/** Hinge axis (parallel to X), behind the rear wall and level with the seal. */
const HINGE_Y = 0.536;
const HINGE_Z = -0.345;
const LID_OPEN_ANGLE = 1.8;

/** Rocker latch axis, in front of the corner posts. */
const LATCH_Y = 0.51;
const LATCH_Z = 0.35;
const LATCH_RELEASE_ANGLE = 0.32;
/** First share of the travel, spent releasing the latches. */
const LATCH_SHARE = 0.12;

/** Gas struts: fixed anchor on the case, moving anchor relative to the hinge. */
const STRUT_X = 0.452;
const STRUT_BASE_Y = 0.22;
const STRUT_BASE_Z = -0.05;
const STRUT_LID_Y = 0.05;
const STRUT_LID_Z = 0.16;
const STRUT_SLEEVE_LENGTH = 0.3;
const STRUT_ROD_LENGTH = 0.36;

/** Natural frequency of the critically damped lid, in rad/s. */
const LID_FREQUENCY = 2.2;
const SETTLED = 1e-4;
/** Only keeps the arithmetic finite: the motion is exact for any step. */
const MAX_STEP_SECONDS = 60;

// ---------------------------------------------------------------------------
// Contents
// ---------------------------------------------------------------------------

const COLUMNS = 3;
const LAYERS = 4;
const PACK_COUNT = COLUMNS * LAYERS;
const COLUMN_PITCH = 0.238;
const LAYER_PITCH = 0.085;
const FIRST_LAYER_Y = 0.2125;
const PACK_WIDTH = 0.21;
const PACK_HEIGHT = 0.08;
const PACK_DEPTH = 0.45;
const PACKS_PER_SECOND = 5;
/** A ration being stowed or removed hovers by this much, then settles. */
const PACK_LIFT = 0.03;

// ---------------------------------------------------------------------------
// Ready lamp
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const LAMP_IDLE = 0.05;
const LAMP_READY = 1.3;
const LAMP_BREATH = 0.1;
const LAMP_BREATHS_PER_SECOND = 0.2;

// Shared constants, never mutated.
const GRAPHITE = new Color(0x4a5358);
const GRAPHITE_DARK = new Color(0x30373b);
const PALE_GREEN = new Color(0xa9c7a6);
const RUBBER = new Color(0x1d2022);
const STEEL = new Color(0xcdd4d8);
const FOIL_SILVER = new Color(0xd5dbdf);
const OLIVE_DRAB = new Color(0x6b7040);
const LABEL_CREAM = new Color(0xe6dfc4);
const TAB_OCHRE = new Color(0xc98a3a);

const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const AXIS_Z = new Vector3(0, 0, 1);

/** Box faces as (u, v, outward normal), with u x v = normal. */
const BOX_FACES: readonly (readonly [Vector3, Vector3, Vector3])[] = [
  [AXIS_Y, AXIS_Z, AXIS_X],
  [AXIS_Z, AXIS_Y, new Vector3(-1, 0, 0)],
  [AXIS_Z, AXIS_X, AXIS_Y],
  [AXIS_X, AXIS_Z, new Vector3(0, -1, 0)],
  [AXIS_X, AXIS_Y, AXIS_Z],
  [AXIS_Y, AXIS_X, new Vector3(0, 0, -1)],
];

type Axis = 'x' | 'y' | 'z';
type Random = () => number;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smooth(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

/** Whole rations shown for a stock level. A non-empty stock never looks empty. */
function packsForFill(fill: number): number {
  const stock = clamp01(fill);
  return stock === 0 ? 0 : Math.max(1, Math.round(stock * PACK_COUNT));
}

function seededRandom(seed: number): Random {
  let state = (Number.isFinite(seed) ? Math.trunc(seed) : 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Geometry construction (runs once, at creation)
// ---------------------------------------------------------------------------

function placement(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 {
  return new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z);
}

/** Box with truly rounded edges: flat faces stay flat, corners shade smoothly. */
function roundedBox(
  width: number,
  height: number,
  depth: number,
  radius: number,
  segments: number,
): BufferGeometry {
  const r = Math.min(radius, width / 2, height / 2, depth / 2);
  const inner = new Vector3(width / 2 - r, height / 2 - r, depth / 2 - r);
  const stations = 2 * segments + 2;
  const slope = (k: number): number =>
    k <= segments
      ? -Math.tan((Math.PI / 4) * (1 - k / segments))
      : Math.tan((Math.PI / 4) * ((k - segments - 1) / segments));
  const side = (k: number): number => (k <= segments ? -1 : 1);

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const direction = new Vector3();
  const corner = new Vector3();

  for (const [u, v, n] of BOX_FACES) {
    const base = positions.length / 3;
    for (let j = 0; j < stations; j += 1) {
      for (let i = 0; i < stations; i += 1) {
        direction.copy(n).addScaledVector(u, slope(i)).addScaledVector(v, slope(j)).normalize();
        corner.copy(n).addScaledVector(u, side(i)).addScaledVector(v, side(j)).multiply(inner);
        corner.addScaledVector(direction, r);
        positions.push(corner.x, corner.y, corner.z);
        normals.push(direction.x, direction.y, direction.z);
      }
    }
    for (let j = 0; j < stations - 1; j += 1) {
      for (let i = 0; i < stations - 1; i += 1) {
        const a = base + j * stations + i;
        const b = a + 1;
        const c = a + stations;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * Vacuum-drawn pouch: two membranes pulled over a brick of food and meeting at
 * a mid-height seam. Creases only ever pull the film inwards, so the pouch
 * always stays within the given size.
 */
function vacuumPouch(width: number, height: number, depth: number, random: Random): BufferGeometry {
  const columns = 12;
  const rows = 16;
  const endPhase = random() * TAU;
  const sidePhase = random() * TAU;
  const facePhase = random() * TAU;
  const shoulder = (p: number): number => Math.pow(Math.max(0, 1 - Math.pow(p, 8)), 0.4545);
  const wave = (angle: number): number => 0.5 + 0.5 * Math.sin(angle);

  const positions: number[] = [];
  const indices: number[] = [];
  for (const face of [1, -1]) {
    const base = positions.length / 3;
    for (let j = 0; j <= rows; j += 1) {
      // Sine spacing gathers the stations where the film turns over the brick.
      const pz = Math.sin(((2 * j) / rows - 1) * (Math.PI / 2));
      for (let i = 0; i <= columns; i += 1) {
        const px = Math.sin(((2 * i) / columns - 1) * (Math.PI / 2));
        const drawn =
          1 -
          0.16 * wave(px * 9 + endPhase) * Math.pow(pz, 6) -
          0.1 * wave(pz * 13 + sidePhase) * Math.pow(px, 6) -
          0.035 * wave(px * 4 + pz * 5 + facePhase);
        const rise = (height / 2) * shoulder(px) * shoulder(pz) * drawn;
        positions.push((px * width) / 2, face * rise, (pz * depth) / 2);
      }
    }
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < columns; i += 1) {
        const a = base + j * (columns + 1) + i;
        const b = a + 1;
        const c = a + columns + 1;
        const d = c + 1;
        if (face > 0) indices.push(a, c, b, b, c, d);
        else indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

interface Batch {
  add(source: BufferGeometry, color: Color, matrix?: Matrix4): void;
  box(
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    radius: number,
    color: Color,
    segments?: number,
  ): void;
  cylinder(
    axis: Axis,
    radius: number,
    length: number,
    x: number,
    y: number,
    z: number,
    color: Color,
    sides?: number,
  ): void;
  ring(axis: Axis, radius: number, tube: number, x: number, y: number, z: number, color: Color): void;
  build(): BufferGeometry;
}

/**
 * Merges solids into a single vertex-coloured geometry, hence one draw call.
 * Moving parts are authored in closed-case coordinates, then re-expressed
 * around their own pivot (`pivotY`, `pivotZ`).
 */
function createBatch(random: Random, pivotY = 0, pivotZ = 0): Batch {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const identity = new Matrix4();
  const normalMatrix = new Matrix3();
  const vertex = new Vector3();

  // The sources are never uploaded to a GPU, so they need no disposal.
  const add = (source: BufferGeometry, color: Color, matrix: Matrix4 = identity): void => {
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const index = source.getIndex();
    const base = positions.length / 3;
    // Slight seeded variation between parts, like separately moulded pieces.
    const shade = 1 + (random() - 0.5) * 0.07;
    normalMatrix.getNormalMatrix(matrix);
    for (let i = 0; i < position.count; i += 1) {
      vertex.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(matrix);
      positions.push(vertex.x, vertex.y - pivotY, vertex.z - pivotZ);
      vertex.set(normal.getX(i), normal.getY(i), normal.getZ(i));
      vertex.applyMatrix3(normalMatrix).normalize();
      normals.push(vertex.x, vertex.y, vertex.z);
      colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 1) indices.push(base + (index ? index.getX(i) : i));
  };

  return {
    add,
    box(width, height, depth, x, y, z, radius, color, segments = 1) {
      add(roundedBox(width, height, depth, radius, segments), color, placement(x, y, z));
    },
    cylinder(axis, radius, length, x, y, z, color, sides = 16) {
      const rx = axis === 'z' ? Math.PI / 2 : 0;
      const rz = axis === 'x' ? Math.PI / 2 : 0;
      add(new CylinderGeometry(radius, radius, length, sides), color, placement(x, y, z, rx, 0, rz));
    },
    ring(axis, radius, tube, x, y, z, color) {
      const rx = axis === 'y' ? Math.PI / 2 : 0;
      const ry = axis === 'x' ? Math.PI / 2 : 0;
      add(new TorusGeometry(radius, tube, 8, 20), color, placement(x, y, z, rx, ry, 0));
    },
    build() {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      geometry.setIndex(indices);
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

/** Corrugated stainless hose: a tube with a rib swept along the same path. */
function addHose(batch: Batch, points: Vector3[], radius: number, ribs: number): void {
  const path = new CatmullRomCurve3(points);
  batch.add(new TubeGeometry(path, 40, radius, 10), STEEL);
  const rib = new TorusGeometry(radius * 1.05, radius * 0.27, 5, 12);
  const point = new Vector3();
  const tangent = new Vector3();
  const turn = new Quaternion();
  const matrix = new Matrix4();
  for (let i = 0; i < ribs; i += 1) {
    const along = (i + 0.5) / ribs;
    path.getPointAt(along, point);
    path.getTangentAt(along, tangent);
    turn.setFromUnitVectors(AXIS_Z, tangent);
    batch.add(rib, STEEL, matrix.makeRotationFromQuaternion(turn).setPosition(point));
  }
}

function buildCaseShell(random: Random): BufferGeometry {
  const batch = createBatch(random);
  // Sled under the dampers.
  for (const z of [-0.265, 0.265]) batch.box(0.92, 0.035, 0.11, 0, 0.0175, z, 0.012, GRAPHITE_DARK);
  for (const x of [-0.36, 0.36]) batch.box(0.1, 0.024, 0.46, x, 0.016, 0, 0.006, GRAPHITE_DARK);
  // Tub: floor, sides, rear wall, then a low front sill between two posts so
  // that the stock remains readable while the lid is shut.
  batch.box(0.88, 0.05, 0.64, 0, 0.13, 0, 0.014, GRAPHITE, 2);
  batch.box(0.88, 0.425, 0.05, 0, 0.3175, -0.295, 0.014, GRAPHITE, 2);
  batch.box(0.88, 0.1, 0.05, 0, 0.155, 0.295, 0.014, GRAPHITE, 2);
  for (const side of [-1, 1]) {
    batch.box(0.05, 0.425, 0.64, side * 0.415, 0.3175, 0, 0.014, GRAPHITE, 2);
    batch.box(0.14, 0.425, 0.05, side * 0.37, 0.3175, 0.295, 0.014, GRAPHITE, 2);
  }
  // Clips holding the spork on the sill.
  for (const x of [-0.12, 0]) batch.box(0.018, 0.04, 0.034, x, 0.155, 0.336, 0.004, GRAPHITE_DARK);
  // Vacuum gauge needle.
  batch.box(0.005, 0.024, 0.004, -0.364, 0.306, 0.3395, 0.0015, GRAPHITE_DARK);
  return batch.build();
}

function buildCaseInsulation(random: Random): BufferGeometry {
  const batch = createBatch(random);
  batch.box(0.78, 0.015, 0.54, 0, 0.1625, 0, 0.004, PALE_GREEN);
  batch.box(0.78, 0.35, 0.018, 0, 0.345, -0.261, 0.006, PALE_GREEN);
  batch.box(0.6, 0.03, 0.018, 0, 0.185, 0.261, 0.006, PALE_GREEN);
  // Sill trim framing the front opening.
  batch.box(0.6, 0.014, 0.05, 0, 0.209, 0.295, 0.005, PALE_GREEN);
  for (const side of [-1, 1]) {
    batch.box(0.018, 0.35, 0.54, side * 0.381, 0.345, 0, 0.006, PALE_GREEN);
    batch.box(0.09, 0.35, 0.018, side * 0.345, 0.345, 0.261, 0.006, PALE_GREEN);
    // Corner bumpers stop short of the arc swept by the struts.
    for (const z of [-0.285, 0.285]) {
      batch.box(0.062, 0.305, 0.09, side * 0.441, 0.2775, z, 0.02, PALE_GREEN, 3);
    }
  }
  // Gauge face.
  batch.cylinder('z', 0.025, 0.02, -0.37, 0.3, 0.328, PALE_GREEN, 24);
  return batch.build();
}

function buildCaseRubber(random: Random): BufferGeometry {
  const batch = createBatch(random);
  for (const side of [-1, 1]) {
    // Vibration damper bellows.
    for (const z of [-0.265, 0.265]) {
      for (const y of [0.046, 0.0695, 0.093]) {
        batch.ring('y', 0.034, 0.0125, side * 0.36, y, z, RUBBER);
      }
    }
    // Lid seal, along the rim of the tub.
    batch.box(0.04, 0.013, 0.62, side * 0.415, 0.536, 0, 0.004, RUBBER);
    batch.box(0.12, 0.013, 0.04, side * 0.37, 0.536, 0.295, 0.004, RUBBER);
  }
  batch.box(0.8, 0.013, 0.04, 0, 0.536, -0.295, 0.004, RUBBER);
  return batch.build();
}

function buildCaseSteel(random: Random): BufferGeometry {
  const batch = createBatch(random);
  for (const side of [-1, 1]) {
    // Damper cores.
    for (const z of [-0.265, 0.265]) {
      batch.cylinder('y', 0.024, 0.076, side * 0.36, 0.071, z, STEEL);
    }
    // Vacuum hose looping over each flank, proud of the bumpers.
    const loop: Vector3[] = [];
    for (let i = 0; i <= 12; i += 1) {
      const angle = (i / 12) * Math.PI;
      const rise = Math.sin(angle);
      const reach = 1 - Math.pow(1 - rise, 3);
      loop.push(new Vector3(side * (0.436 + 0.048 * reach), 0.19 + 0.21 * rise, 0.17 * Math.cos(angle)));
    }
    addHose(batch, loop, 0.0135, 24);
    for (const z of [-0.17, 0.17]) {
      batch.cylinder('x', 0.021, 0.03, side * 0.452, 0.19, z, STEEL, 6);
    }
    // Strut anchor, hinge barrel and leaf.
    batch.cylinder('x', 0.014, 0.028, side * 0.452, STRUT_BASE_Y, STRUT_BASE_Z, STEEL);
    batch.cylinder('x', 0.016, 0.09, side * 0.28, HINGE_Y, HINGE_Z, STEEL);
    batch.box(0.09, 0.05, 0.012, side * 0.28, 0.505, -0.326, 0.003, STEEL);
    // Latch pin between its two cheeks.
    batch.cylinder('x', 0.0115, 0.08, side * 0.37, LATCH_Y, LATCH_Z, STEEL);
    for (const cheek of [-0.037, 0.037]) {
      batch.box(0.008, 0.05, 0.04, side * 0.37 + cheek, LATCH_Y, 0.336, 0.003, STEEL);
    }
  }
  // Rod retaining the stack behind the front opening.
  batch.cylinder('x', 0.006, 0.62, 0, 0.34, 0.29, STEEL, 10);
  // Ready lamp bezel, and the vacuum gauge mirroring it on the other post.
  batch.ring('z', 0.026, 0.006, 0.37, 0.3, 0.322, STEEL);
  batch.cylinder('z', 0.032, 0.02, -0.37, 0.3, 0.325, STEEL, 24);
  batch.ring('z', 0.028, 0.004, -0.37, 0.3, 0.336, STEEL);
  const gaugeLine: Vector3[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const angle = (i / 8) * (Math.PI / 2);
    gaugeLine.push(
      new Vector3(
        -0.37 + 0.085 * (1 - Math.cos(angle)),
        0.275 - 0.12 * Math.sin(angle),
        0.332 + 0.014 * Math.sin(2 * angle),
      ),
    );
  }
  addHose(batch, gaugeLine, 0.008, 11);
  batch.cylinder('x', 0.013, 0.022, -0.28, 0.155, 0.331, STEEL, 6);
  // Mess spork on the sill: it says "food" before any label can be read.
  batch.box(0.22, 0.016, 0.008, -0.06, 0.155, 0.343, 0.003, STEEL);
  batch.add(
    new SphereGeometry(1, 20, 12),
    STEEL,
    placement(0.085, 0.155, 0.343).scale(new Vector3(0.052, 0.027, 0.009)),
  );
  for (const y of [0.141, 0.155, 0.169]) {
    batch.box(0.05, 0.007, 0.006, 0.143, y, 0.343, 0.0025, STEEL);
  }
  return batch.build();
}

function buildLidShell(random: Random): BufferGeometry {
  const batch = createBatch(random, HINGE_Y, HINGE_Z);
  batch.box(0.88, 0.05, 0.64, 0, 0.71, 0, 0.02, GRAPHITE, 3);
  for (const z of [-0.295, 0.295]) {
    batch.box(0.88, 0.157, 0.05, 0, 0.6215, z, 0.014, GRAPHITE, 2);
  }
  for (const side of [-1, 1]) {
    batch.box(0.05, 0.157, 0.64, side * 0.415, 0.6215, 0, 0.014, GRAPHITE, 2);
    batch.box(0.05, 0.04, 0.54, side * 0.31, 0.745, 0, 0.012, GRAPHITE_DARK, 2);
  }
  // Seal closing the front opening, carried by the lid.
  batch.box(0.6, 0.013, 0.036, 0, 0.5365, 0.295, 0.004, RUBBER);
  return batch.build();
}

function buildLidInsulation(random: Random): BufferGeometry {
  const batch = createBatch(random, HINGE_Y, HINGE_Z);
  batch.box(0.5, 0.025, 0.5, 0, 0.7425, 0, 0.01, PALE_GREEN, 2);
  batch.box(0.5, 0.075, 0.014, 0, 0.622, 0.322, 0.006, PALE_GREEN, 2);
  // Inner liner and one cushion above each column of rations.
  batch.box(0.78, 0.03, 0.54, 0, 0.67, 0, 0.008, PALE_GREEN);
  for (const column of [-1, 0, 1]) {
    batch.box(0.21, 0.022, 0.46, column * COLUMN_PITCH, 0.646, 0, 0.01, PALE_GREEN, 2);
  }
  for (const side of [-1, 1]) {
    for (const z of [-0.285, 0.285]) {
      batch.box(0.062, 0.1, 0.09, side * 0.441, 0.65, z, 0.02, PALE_GREEN, 3);
    }
  }
  return batch.build();
}

function buildLidSteel(random: Random): BufferGeometry {
  const batch = createBatch(random, HINGE_Y, HINGE_Z);
  // Plate and cutlery, embossed on the top and repeated on the front band.
  batch.ring('y', 0.085, 0.006, 0, 0.757, 0, STEEL);
  batch.ring('y', 0.05, 0.004, 0, 0.756, 0, STEEL);
  batch.ring('z', 0.024, 0.0035, 0, 0.622, 0.3305, STEEL);
  for (const side of [-1, 1]) {
    batch.box(0.014, 0.01, 0.17, side * 0.13, 0.757, 0, 0.004, STEEL);
    batch.box(0.007, 0.046, 0.006, side * 0.042, 0.622, 0.33, 0.0025, STEEL);
    // Latch keeper, hinge barrel and leaf, strut anchor.
    batch.box(0.07, 0.022, 0.026, side * 0.37, 0.6, 0.328, 0.005, STEEL);
    batch.cylinder('x', 0.016, 0.09, side * 0.18, HINGE_Y, HINGE_Z, STEEL);
    batch.box(0.09, 0.05, 0.012, side * 0.18, 0.57, -0.326, 0.003, STEEL);
    batch.cylinder('x', 0.013, 0.028, side * STRUT_X, HINGE_Y + STRUT_LID_Y, HINGE_Z + STRUT_LID_Z, STEEL);
  }
  return batch.build();
}

/** Both rockers share the same X axis, so a single mesh carries the pair. */
function buildLatches(random: Random): BufferGeometry {
  const batch = createBatch(random, LATCH_Y, LATCH_Z);
  for (const side of [-1, 1]) {
    batch.box(0.06, 0.18, 0.014, side * 0.37, 0.53, 0.354, 0.005, STEEL, 2);
    // Hook reaching over the lid keeper.
    batch.box(0.06, 0.014, 0.034, side * 0.37, 0.6205, 0.344, 0.004, STEEL);
    // Grip ridges on the thumb paddle.
    for (const y of [0.453, 0.468, 0.483]) {
      batch.box(0.044, 0.005, 0.006, side * 0.37, y, 0.361, 0.002, STEEL);
    }
  }
  return batch.build();
}

/** Local origin: the case anchor. +Y points at the lid anchor. */
function buildStrutSleeves(random: Random): BufferGeometry {
  const batch = createBatch(random);
  for (const side of [-1, 1]) {
    const x = side * STRUT_X;
    batch.cylinder('y', 0.0095, STRUT_SLEEVE_LENGTH, x, STRUT_SLEEVE_LENGTH / 2, 0, GRAPHITE_DARK);
    batch.cylinder('y', 0.0112, 0.022, x, STRUT_SLEEVE_LENGTH - 0.011, 0, RUBBER);
  }
  return batch.build();
}

/** Local origin: the lid anchor. The rods reach back along -Y into the sleeves. */
function buildStrutRods(random: Random): BufferGeometry {
  const batch = createBatch(random);
  for (const side of [-1, 1]) {
    batch.cylinder('y', 0.0055, STRUT_ROD_LENGTH, side * STRUT_X, -STRUT_ROD_LENGTH / 2, 0, STEEL, 12);
  }
  return batch.build();
}

/** One ration, centred on its own origin, tear tab towards +Z. */
function buildPack(film: Color, tab: Color, random: Random): BufferGeometry {
  const batch = createBatch(random);
  batch.add(vacuumPouch(PACK_WIDTH - 0.01, PACK_HEIGHT, PACK_DEPTH - 0.04, random), film);
  batch.box(PACK_WIDTH, 0.006, PACK_DEPTH, 0, 0, 0, 0.0028, film);
  batch.box(0.06, 0.01, 0.023, 0, 0, 0.2265, 0.004, tab);
  batch.box(0.11, 0.004, 0.2, 0, 0.0395, 0.03, 0.0015, LABEL_CREAM);
  batch.box(0.07, 0.0024, 0.012, 0, 0.0411, 0.09, 0.001, GRAPHITE_DARK);
  batch.box(0.045, 0.0024, 0.012, 0, 0.0411, 0.065, 0.001, GRAPHITE_DARK);
  return batch.build();
}

// ---------------------------------------------------------------------------
// Prop
// ---------------------------------------------------------------------------

interface PackSlot {
  readonly mesh: InstancedMesh;
  /** Index of the instance's Y translation in its matrix buffer. */
  readonly offset: number;
  readonly restY: number;
}

/** Outer modules sit beyond the latches and the moving struts. Preserved
 * meals ship with a copper thermal buffer. Live cultures use paired
 * conditioning flasks and a taller cold foot. Each case retains its own lid. */
function coldChain(random: Random, grade: 2 | 3) {
  const b = createBatch(random);
  const band = new Color(grade === 2 ? 0xffac62 : 0x7ad4c4);
  for (const sign of [-1, 1]) {
    const x = sign * 0.544;
    b.box(0.18, 0.055, 0.601, 0.487 * sign, 0.09, 0, 0.012, GRAPHITE);
    b.box(0.069, 0.039, 0.585, x, 0.12, 0, 0.009, STEEL);
    if (grade === 2) {
      b.box(0.082, 0.204, 0.514, x, 0.239, 0, 0.018, band, 3);
      for (let i = 0; i < 11; i++)
        b.box(0.099, 0.158, 0.018, sign * 0.568, 0.23, (i - 5) * 0.043, 0.004, GRAPHITE_DARK);
      for (const z of [-0.226, 0.226]) b.box(0.12, 0.216, 0.019, x, 0.238, z, 0.005, STEEL);
    } else {
      for (const z of [-0.15, 0.15]) {
        b.cylinder('y', 0.085, 0.048, x, 0.153, z, GRAPHITE);
        b.cylinder('y', 0.072, 0.343, x, 0.34, z, band);
        for (const y of [0.2, 0.425]) b.cylinder('y', 0.079, 0.021, x, y, z, STEEL);
        b.cylinder('y', 0.066, 0.044, x, 0.529, z, GRAPHITE_DARK);
        b.cylinder('y', 0.029, 0.046, x, 0.571, z, STEEL);
      }
    }
  }
  return b.build();
}

export function rationCassette(seed: number, grade: 1 | 2 | 3 = 1): RationCassette {
  const random = seededRandom(seed);
  const group = new Group();
  group.name = 'ration-cassette';

  const materials: MeshStandardMaterial[] = [];
  const surface = (roughness: number, metalness: number): MeshStandardMaterial => {
    const material = new MeshStandardMaterial({ roughness, metalness, vertexColors: true });
    materials.push(material);
    return material;
  };
  // Metalness stays moderate so the metals do not turn black when the host
  // scene has no environment map.
  const shell = surface(0.6, 0.18);
  const insulation = surface(0.78, 0);
  const rubber = surface(0.92, 0);
  const steel = surface(0.3, 0.68);
  const foil = surface(0.34, 0.55);
  const polymer = surface(0.58, 0.04);
  const lampGlass = new MeshStandardMaterial({
    color: 0xcfe8c4,
    emissive: 0x8fe38a,
    emissiveIntensity: LAMP_IDLE,
    roughness: 0.35,
    metalness: 0,
  });
  materials.push(lampGlass);

  const geometries: BufferGeometry[] = [];
  const attach = (
    parent: Group,
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
  ): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    geometries.push(geometry);
    parent.add(mesh);
    return mesh;
  };
  const attachFixed = (
    parent: Group,
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
  ): void => {
    // Authored in place: the local matrix stays the identity.
    attach(parent, name, geometry, material).matrixAutoUpdate = false;
  };

  attachFixed(group, 'ration-case-shell', buildCaseShell(random), shell);
  attachFixed(group, 'ration-case-insulation', buildCaseInsulation(random), insulation);
  attachFixed(group, 'ration-case-rubber', buildCaseRubber(random), rubber);
  attachFixed(group, 'ration-case-steel', buildCaseSteel(random), steel);

  if (grade !== 1) attachFixed(group, 'ration-cold-chain', coldChain(random, grade), steel);
  const lid = new Group();
  lid.name = 'ration-lid';
  lid.position.set(0, HINGE_Y, HINGE_Z);
  group.add(lid);
  attachFixed(lid, 'ration-lid-shell', buildLidShell(random), shell);
  attachFixed(lid, 'ration-lid-insulation', buildLidInsulation(random), insulation);
  attachFixed(lid, 'ration-lid-steel', buildLidSteel(random), steel);

  const latches = attach(group, 'ration-latches', buildLatches(random), steel);
  latches.position.set(0, LATCH_Y, LATCH_Z);
  const sleeves = attach(group, 'ration-strut-sleeves', buildStrutSleeves(random), shell);
  sleeves.position.set(0, STRUT_BASE_Y, STRUT_BASE_Z);
  const rods = attach(group, 'ration-strut-rods', buildStrutRods(random), steel);

  const lampGeometry = new SphereGeometry(0.02, 20, 12);
  lampGeometry.translate(0.37, 0.3, 0.322);
  attachFixed(group, 'ration-lamp', lampGeometry, lampGlass);

  // Contents. Silver and olive alternate, six of each. Within each mesh the
  // instances follow the stowing order, so `count` alone hides removed rations.
  const createPacks = (
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, PACK_COUNT / 2);
    mesh.name = name;
    mesh.matrixAutoUpdate = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    geometries.push(geometry);
    group.add(mesh);
    return mesh;
  };
  const silverPacks = createPacks('ration-packs-silver', buildPack(FOIL_SILVER, TAB_OCHRE, random), foil);
  const olivePacks = createPacks(
    'ration-packs-olive',
    buildPack(
      grade === 1 ? OLIVE_DRAB : new Color(grade === 2 ? 0xcf7733 : 0x359d97),
      LABEL_CREAM,
      random,
    ),
    polymer,
  );

  const packs: PackSlot[] = [];
  const matrix = new Matrix4();
  const tint = new Color();
  const parity = random() < 0.5 ? 0 : 1;
  let silverSlots = 0;
  let oliveSlots = 0;
  for (let index = 0; index < PACK_COUNT; index += 1) {
    const layer = Math.floor(index / COLUMNS);
    const column = index % COLUMNS;
    const isSilver = (layer + column + parity) % 2 === 0;
    const mesh = isSilver ? silverPacks : olivePacks;
    const instance = isSilver ? silverSlots : oliveSlots;
    if (isSilver) silverSlots += 1;
    else oliveSlots += 1;

    const restY = FIRST_LAYER_Y + layer * LAYER_PITCH;
    matrix.makeRotationY((random() - 0.5) * 0.05);
    matrix.setPosition(
      (column - 1) * COLUMN_PITCH + (random() - 0.5) * 0.008,
      restY,
      (random() - 0.5) * 0.01,
    );
    mesh.setMatrixAt(instance, matrix);
    mesh.setColorAt(instance, tint.setScalar(0.92 + random() * 0.08));
    packs.push({ mesh, offset: instance * 16 + 13, restY });
  }
  // Bounds are fixed for the full stack, lift included. Computed lazily on an
  // empty case, they would cull the rations stowed later.
  for (const mesh of [silverPacks, olivePacks]) {
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    if (mesh.boundingBox) mesh.boundingBox.max.y += PACK_LIFT;
    if (mesh.boundingSphere) mesh.boundingSphere.radius += PACK_LIFT;
  }

  let activityTarget = 0;
  let levelTarget = 0;
  /** Lid mechanism position, 0 latched to 1 open, and its velocity per second. */
  let travel = 0;
  let velocity = 0;
  /** Stowed rations. Fractional only while one of them is on the move. */
  let level = 0;
  let stockKnown = false;
  let breath = 0;
  let posedTravel = Number.NaN;
  let stowedLevel = Number.NaN;
  let disposed = false;

  const poseMechanism = (): void => {
    const angle = LID_OPEN_ANGLE * smooth((travel - LATCH_SHARE) / (1 - LATCH_SHARE));
    lid.rotation.x = -angle;
    latches.rotation.x = LATCH_RELEASE_ANGLE * smooth(travel / LATCH_SHARE);

    // Each strut half pivots on its own anchor and aims at the other one.
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const anchorY = HINGE_Y + STRUT_LID_Y * cos + STRUT_LID_Z * sin;
    const anchorZ = HINGE_Z - STRUT_LID_Y * sin + STRUT_LID_Z * cos;
    const aim = Math.atan2(anchorZ - STRUT_BASE_Z, anchorY - STRUT_BASE_Y);
    sleeves.rotation.x = aim;
    rods.position.set(0, anchorY, anchorZ);
    rods.rotation.x = aim;
    posedTravel = travel;
  };

  const stowPacks = (): void => {
    let silverCount = 0;
    let oliveCount = 0;
    for (let index = 0; index < packs.length; index += 1) {
      const pack = packs[index];
      if (!pack) break;
      const stowed = clamp01(level - index);
      const remaining = 1 - stowed;
      pack.mesh.instanceMatrix.array[pack.offset] = pack.restY + PACK_LIFT * remaining * remaining;
      if (stowed > 0) {
        if (pack.mesh === silverPacks) silverCount += 1;
        else oliveCount += 1;
      }
    }
    silverPacks.count = silverCount;
    olivePacks.count = oliveCount;
    silverPacks.instanceMatrix.needsUpdate = true;
    olivePacks.instanceMatrix.needsUpdate = true;
    stowedLevel = level;
  };

  /**
   * Exact solution of a critically damped spring over `dt`. Splitting the same
   * duration into any number of frames leads to the same place.
   */
  const advanceLid = (dt: number): void => {
    const offset = travel - activityTarget;
    if (offset === 0 && velocity === 0) return;
    const drive = velocity + LID_FREQUENCY * offset;
    const decay = Math.exp(-LID_FREQUENCY * dt);
    travel = activityTarget + (offset + drive * dt) * decay;
    velocity = (velocity - LID_FREQUENCY * drive * dt) * decay;
    if (travel < 0) {
      travel = 0;
      velocity = Math.max(0, velocity);
    } else if (travel > 1) {
      travel = 1;
      velocity = Math.min(0, velocity);
    }
    if (Math.abs(travel - activityTarget) < SETTLED && Math.abs(velocity) < SETTLED) {
      travel = activityTarget;
      velocity = 0;
    }
  };

  const advanceStock = (dt: number): void => {
    const reach = PACKS_PER_SECOND * dt;
    level =
      level < levelTarget ? Math.min(levelTarget, level + reach) : Math.max(levelTarget, level - reach);
  };

  poseMechanism();
  stowPacks();

  return {
    group,

    tick(seconds, fill, activity, reduced) {
      if (disposed) return;
      const dt = Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, MAX_STEP_SECONDS) : 0;

      if (Number.isFinite(activity)) activityTarget = clamp01(activity);
      if (Number.isFinite(fill)) {
        levelTarget = packsForFill(fill);
        if (!stockKnown) {
          // Stock already aboard when the prop appears is not a delivery.
          stockKnown = true;
          level = levelTarget;
        }
      }

      if (reduced) {
        travel = activityTarget;
        velocity = 0;
        level = levelTarget;
        breath = 0;
      } else {
        advanceLid(dt);
        advanceStock(dt);
        breath = (breath + dt * LAMP_BREATHS_PER_SECOND * TAU) % TAU;
      }

      if (travel !== posedTravel) poseMechanism();
      if (level !== stowedLevel) stowPacks();
      // Lit as soon as one ration is aboard. The stack itself carries the same
      // information, so nothing depends on telling the lamp apart.
      const ready = LAMP_IDLE + (LAMP_READY - LAMP_IDLE) * clamp01(level);
      lampGlass.emissiveIntensity = ready * (1 + LAMP_BREATH * Math.sin(breath));
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      silverPacks.dispose();
      olivePacks.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
