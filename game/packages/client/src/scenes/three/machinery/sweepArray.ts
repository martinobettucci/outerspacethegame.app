/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Sweep array: a steerable receiving dish annex, built entirely from real geometry.
 *
 * Axes (local units, Z up): ground is z = 0, the footprint stays inside [-.5, .5] on X and Y and nothing
 * rises above 1.05 in any pose. Azimuth turns about +Z at the origin. Elevation turns about the trunnion,
 * the Y axis of the azimuth frame at z = .58. At azimuth 0 the dish faces +X.
 * Integration: add `group` to a scene, place it through `group` or a parent, call `tick` before rendering.
 * Metals need a `scene.environment` to read as metal.
 * Inputs: `seconds` is absolute elapsed time; `activity` runs from 0 (parked, motors stopped) to 1;
 * `reduced` holds a fixed pose that depends on `activity` only, with every secondary motion stopped.
 * Ownership: `dispose` frees the geometries, materials, atlas and instance buffers created here and
 * detaches `group`. Objects the host adds to `group` are never disposed.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  Quaternion,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';

export interface SweepArray {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Point = readonly [number, number];
type Vec = readonly [number, number, number];
type Random = () => number;
type Add = (surface: Finish, part: BufferGeometry, placement?: Matrix4) => void;
interface Finish {
  tile: number;
  color: Color;
  roughness: number;
  metalness: number;
  wear: number;
}
interface Soup {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  index: number[];
}
interface Spring {
  value: number;
  speed: number;
}
interface Aim {
  azimuth: number;
  elevation: number;
}

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
// Mechanics. Both drives share their tooth counts, so a single ratio describes them.
const TRUNNION_Z = 0.58;
const GEAR_TEETH = 60;
const PINION_TEETH = 12;
const GEAR_RATIO = GEAR_TEETH / PINION_TEETH;
const AZIMUTH_PITCH = 0.12;
const ELEVATION_PITCH = 0.11;
const TILT_MID = 36 * DEG; // Tilt from zenith that centres the sector gear on its pinion.
const ELEVATION_MESH = Math.PI / 2 + TILT_MID; // Angle about +Y from trunnion to pinion.
const PINION_X = Math.cos(ELEVATION_MESH) * ELEVATION_PITCH * (1 + 1 / GEAR_RATIO);
const PINION_Z = TRUNNION_Z - Math.sin(ELEVATION_MESH) * ELEVATION_PITCH * (1 + 1 / GEAR_RATIO);
// Motion, in seconds and radians.
const PARK_ELEVATION = 80 * DEG;
const HOLD: Aim = { azimuth: 0.55, elevation: 48 * DEG };
const STATIONS = 64; // Even, so that targets keep alternating sides when the list wraps.
const DWELL = 18;
const SLEW = 7;
const DRIFT = 0.006;
const RESPONSE = 0.9;
const DEPLOY_AT = 0.3; // Activity from which the dish is fully deployed.
const FAN_SPEED = 9;
const RIPPLE = 0.0022;
// Dish surface: z = .06 + .8224 r², measured from the trunnion along the boresight.
const dish = (radius: number) => 0.06 + 0.8224 * radius * radius;
const PETAL_GAP = 0.006;
const PETAL_DEPTH = 0.007;
const PETAL_RINGS: readonly Vec[] = [
  [0.06, 0.165, 12],
  [0.165, 0.28, 18],
  [0.28, 0.392, 24],
]; // inner, outer, count
const FANS: readonly Vec[] = [
  [-0.385, -0.065, 0.211],
  [-0.385, 0.065, 0.211],
  [0.06, -0.39, 0.097],
];
const SLIP_RINGS = [0.213, 0.2235, 0.234, 0.2445, 0.255];

const TILE = 32;
const finish = (
  tile: number,
  hex: number,
  roughness: number,
  metalness: number,
  wear: number,
): Finish => ({ tile, color: new Color(hex), roughness, metalness, wear });
const SHELL = finish(0, 0xdadcd4, 0.4, 0.3, 0.12);
const STEEL = finish(1, 0x92979a, 0.36, 0.9, 0.22);
const GRAPHITE = finish(2, 0x2c3034, 0.58, 0.4, 0.14);
const COPPER = finish(3, 0xc6784c, 0.28, 0.95, 0.16);
const BRASS = finish(4, 0xcaa65e, 0.3, 0.95, 0.16);
const AMBER = finish(5, 0xd9891b, 0.5, 0.05, 0.12);
const FINISHES = [SHELL, STEEL, GRAPHITE, COPPER, BRASS, AMBER];

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const smooth = (x: number) => x * x * (3 - 2 * x);
const smoother = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);

function createRandom(seed: number): Random {
  let state = seed >>> 0; // Also maps NaN and infinities to 0.
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rotates about X, then Z, then translates. */
const at = (x: number, y: number, z: number, rx = 0, rz = 0) =>
  new Matrix4().makeRotationFromEuler(new Euler(rx, 0, rz, 'ZYX')).setPosition(x, y, z);
const around = (angle: number, radius: number, z: number, rx = 0) =>
  at(Math.cos(angle) * radius, Math.sin(angle) * radius, z, rx, angle);
const polar = (angle: number, radius: number, z: number): Vec => [
  Math.cos(angle) * radius,
  Math.sin(angle) * radius,
  z,
];
const between = (a: Vec, b: Vec, t: number): Vec => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

const soup = (): Soup => ({ position: [], normal: [], uv: [], color: [], index: [] });
function solid(from: Soup): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setIndex(from.index);
  geometry.setAttribute('position', new Float32BufferAttribute(from.position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(from.normal, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(from.uv, 2));
  if (from.color.length > 0) geometry.setAttribute('color', new Float32BufferAttribute(from.color, 3));
  return geometry;
}

/**
 * Solid of revolution about +Z from (radius, z) points. Each segment keeps its own normals, so machined
 * edges stay crisp. A profile that climbs faces outward; one that descends faces the axis.
 */
function turned(profile: readonly Point[], sides: number): BufferGeometry {
  const out = soup();
  profile.slice(1).forEach(([r1, z1], k) => {
    const [r0, z0]: Point = profile[k] ?? [r1, z1];
    const length = Math.hypot(r1 - r0, z1 - z0) || 1;
    const side = (z1 - z0) / length;
    const up = (r0 - r1) / length;
    const base = out.position.length / 3;
    for (let i = 0; i <= sides; i++) {
      const c = Math.cos((i / sides) * TAU);
      const s = Math.sin((i / sides) * TAU);
      const a = base + i * 2;
      out.position.push(r0 * c, r0 * s, z0, r1 * c, r1 * s, z1);
      out.normal.push(side * c, side * s, up, side * c, side * s, up);
      out.uv.push(i / sides, 0, i / sides, 1);
      if (i < sides && r0 > 0) out.index.push(a, a + 2, a + 3);
      if (i < sides && r1 > 0) out.index.push(a, a + 3, a + 1);
    }
  });
  return solid(out);
}

/** Outline in XY extruded from z = 0 to `thickness`, with optional chamfers and one opening. */
function plate(outline: readonly Point[], thickness: number, chamfer = 0, opening?: readonly Point[]) {
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  if (opening) shape.holes.push(new Path(opening.map(([x, y]) => new Vector2(x, y))));
  return new ExtrudeGeometry(shape, {
    depth: thickness - 2 * chamfer,
    steps: 1,
    curveSegments: 1,
    bevelEnabled: chamfer > 0,
    bevelThickness: chamfer,
    bevelSize: chamfer,
    bevelSegments: 1,
  }).translate(0, 0, chamfer);
}

function box(x: number, y: number, z: number, chamfer = 0) {
  const w = x / 2 - chamfer;
  const d = y / 2 - chamfer;
  return plate(
    [
      [-w, -d],
      [w, -d],
      [w, d],
      [-w, d],
    ],
    z,
    chamfer,
  );
}

const collar = (inner: number, outer: number, low: number, high: number, sides: number) =>
  turned(
    [
      [inner, low],
      [outer, low],
      [outer, high],
      [inner, high],
    ],
    sides,
  );
const bolt = (size: number) =>
  turned(
    [
      [size, 0],
      [size, size * 0.8],
      [0, size * 0.8],
    ],
    6,
  );
const cable = (points: readonly Vec[], radius: number) =>
  new TubeGeometry(new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z))), 8, radius, 5);
const arc = (radius: number, from: number, to: number, count: number, lift = 0) =>
  Array.from({ length: count }, (_, i): Point => {
    const angle = mix(from, to, i / (count - 1));
    return [Math.cos(angle) * radius, Math.sin(angle) * radius + lift];
  });

function strut(add: Add, surface: Finish, a: Vec, b: Vec, radius: number, sides = 4) {
  const start = new Vector3(a[0], a[1], a[2]);
  const span = new Vector3(b[0], b[1], b[2]).sub(start);
  const part = turned(
    [
      [radius, 0],
      [radius, span.length()],
    ],
    sides,
  );
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), span.normalize());
  add(surface, part, new Matrix4().compose(start, turn, new Vector3(1, 1, 1)));
}

/** Tooth k is centred on angle k · step, which is what the meshing phases in `pose` rely on. */
function gearTeeth(teeth: number, pitch: number, first = 0, count = teeth): Point[] {
  const flank: readonly Point[] = [
    [-1.15, -0.29],
    [0.9, -0.13],
    [0.9, 0.13],
    [-1.15, 0.29],
  ];
  return Array.from({ length: count }, (_, k) =>
    flank.map(([height, offset]): Point => {
      const radius = pitch * (1 + (2 * height) / teeth);
      const angle = ((first + k + offset) * TAU) / teeth;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    }),
  ).flat();
}

/** Reflector petal centred on angle 0: a flat chamfered sector sheared, normals included, onto the dish. */
function petal(inner: number, outer: number, sector: number): BufferGeometry {
  const edge = (radius: number, side: number) => {
    const half = side * (sector / 2 - PETAL_GAP / (2 * radius));
    return arc(radius, -half, half, 4);
  };
  const part = plate(
    [...edge(outer - PETAL_GAP / 2, 1), ...edge(inner + PETAL_GAP / 2, -1)],
    PETAL_DEPTH,
    0.0014,
  );
  const points = part.getAttribute('position');
  const normals = part.getAttribute('normal');
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = points.getY(i);
    const slope = 2 * 0.8224 * normals.getZ(i);
    points.setZ(i, points.getZ(i) - PETAL_DEPTH + dish(Math.hypot(x, y)));
    normals.setXYZ(i, normals.getX(i) - slope * x, normals.getY(i) - slope * y, normals.getZ(i));
  }
  return part;
}

/** Bakes parts into one buffer. Colour is per vertex; UVs select the finish tile in the atlas. */
function merge(random: Random, fill: (add: Add) => void): BufferGeometry {
  const out = soup();
  const point = new Vector3();
  const turn = new Matrix3();
  const inset = (shift: number, value: number) => 0.04 + 0.46 * (shift + Math.min(1, Math.abs(value)));
  fill((surface, part, placement = new Matrix4()) => {
    const points = part.getAttribute('position');
    const normals = part.getAttribute('normal');
    const coordinates = part.getAttribute('uv');
    const order = part.getIndex();
    const base = out.position.length / 3;
    const tone = 0.95 + random() * 0.07;
    const shiftU = random();
    const shiftV = random();
    turn.getNormalMatrix(placement);
    for (let i = 0; i < points.count; i++) {
      point.fromBufferAttribute(points, i).applyMatrix4(placement);
      out.position.push(point.x, point.y, point.z);
      point.fromBufferAttribute(normals, i).applyMatrix3(turn).normalize();
      out.normal.push(point.x, point.y, point.z);
      const u = (surface.tile + inset(shiftU, coordinates.getX(i))) / FINISHES.length;
      out.uv.push(u, inset(shiftV, coordinates.getY(i)));
      out.color.push(surface.color.r * tone, surface.color.g * tone, surface.color.b * tone);
    }
    const count = order ? order.count : points.count;
    for (let i = 0; i < count; i++) out.index.push(base + (order ? order.getX(i) : i));
  });
  return solid(out);
}

/** Roughness in G and metalness in B, one tile per finish: brushed streaks, mottling and grain. */
function createFinishAtlas(random: Random): DataTexture {
  const width = TILE * FINISHES.length;
  const data = new Uint8Array(width * TILE * 4).fill(255);
  for (const { tile, roughness, metalness, wear } of FINISHES) {
    const phase = random() * TAU;
    for (let y = 0; y < TILE; y++) {
      const streak = random() - 0.5;
      for (let x = 0; x < TILE; x++) {
        const mottle = Math.sin(x * 0.42 + phase + 0.8 * Math.sin(y * 0.31 + phase));
        const rough = roughness + wear * (0.45 * mottle + 0.35 * streak + 0.2 * (random() - 0.5));
        const offset = (y * width + tile * TILE + x) * 4;
        data[offset + 1] = Math.round(clamp(rough, 0.05, 1) * 255);
        data[offset + 2] = Math.round(metalness * 255);
      }
    }
  }
  const atlas = new DataTexture(data, width, TILE);
  atlas.minFilter = LinearFilter;
  atlas.magFilter = LinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}

/** Finned drive motor: the shaft starts at the placement origin and the body extends along +Z. */
function addMotor(add: Add, placement: Matrix4) {
  add(
    GRAPHITE,
    turned(
      [
        [0.006, 0],
        [0.006, 0.008],
        [0.022, 0.008],
        [0.024, 0.011],
        [0.024, 0.078],
        [0.019, 0.086],
        [0, 0.086],
      ],
      14,
    ),
    placement,
  );
  for (const z of [0.024, 0.04, 0.056]) add(STEEL, collar(0.024, 0.028, z, z + 0.005, 14), placement);
}

function addPedestal(add: Add) {
  add(
    STEEL,
    turned(
      [
        [0.155, 0],
        [0.155, 0.018],
        [0.15, 0.023],
        [0.12, 0.023],
      ],
      36,
    ),
  );
  add(
    SHELL,
    turned(
      [
        [0.128, 0.023],
        [0.124, 0.03],
        [0.098, 0.165],
        [0.098, 0.178],
        [0.112, 0.186],
        [0.112, 0.198],
        [0.106, 0.203],
        [0.04, 0.203],
      ],
      36,
    ),
  );
  add(AMBER, collar(0.097, 0.1, 0.168, 0.173, 36));
  const gusset: Point[] = [
    [0.1, 0.023],
    [0.146, 0.023],
    [0.146, 0.032],
    [0.104, 0.11],
  ];
  for (let i = 0; i < 8; i++)
    add(SHELL, plate(gusset, 0.006), around((i + 0.5) * (TAU / 8), 0, 0, Math.PI / 2));
  for (let i = 0; i < 12; i++) add(STEEL, bolt(0.006), around((i + 0.5) * (TAU / 12), 0.14, 0.023));
  for (let i = 0; i < 4; i++) {
    const angle = (i + 0.5) * (TAU / 4);
    add(SHELL, box(0.43, 0.036, 0.036, 0.004), around(angle, 0.335, 0.03));
    add(AMBER, box(0.012, 0.04, 0.04, 0.002), around(angle, 0.5, 0.028));
    strut(add, STEEL, polar(angle, 0.11, 0.13), polar(angle, 0.45, 0.064), 0.007, 6);
    add(
      STEEL,
      turned(
        [
          [0.048, 0],
          [0.048, 0.01],
          [0.042, 0.016],
          [0.016, 0.016],
          [0.016, 0.074],
          [0, 0.074],
        ],
        14,
      ),
      around(angle, 0.5657, 0),
    );
  }
  // Open lantern: six posts carry the bearing race and leave the slip rings in view.
  for (let i = 0; i < 6; i++)
    strut(
      add,
      STEEL,
      polar((i + 0.5) * (TAU / 6), 0.094, 0.2),
      polar((i + 0.5) * (TAU / 6), 0.094, 0.265),
      0.006,
      6,
    );
  add(
    STEEL,
    turned(
      [
        [0.08, 0.262],
        [0.112, 0.262],
        [0.115, 0.265],
        [0.115, 0.276],
        [0.112, 0.279],
        [0.08, 0.279],
      ],
      36,
    ),
  );
  for (const angle of [0, TAU / 3]) {
    add(GRAPHITE, box(0.012, 0.016, 0.052), around(angle, 0.094, 0.207));
    for (const z of SLIP_RINGS) add(COPPER, box(0.018, 0.006, 0.004), around(angle, 0.08, z - 0.002));
  }
  addMotor(add, at(-AZIMUTH_PITCH * (1 + 1 / GEAR_RATIO), 0, 0.283, Math.PI));
  add(STEEL, box(0.04, 0.03, 0.01, 0.002), at(-0.118, 0, 0.2));
}

function addServices(add: Add) {
  // Control cabinet, on the -X side.
  add(GRAPHITE, box(0.14, 0.24, 0.014), at(-0.385, 0, 0));
  add(SHELL, box(0.15, 0.25, 0.185, 0.005), at(-0.385, 0, 0.014));
  add(SHELL, box(0.162, 0.262, 0.012, 0.004), at(-0.385, 0, 0.199));
  add(AMBER, box(0.003, 0.236, 0.004), at(-0.461, 0, 0.188));
  for (const side of [-1, 1]) {
    add(SHELL, box(0.005, 0.112, 0.15, 0.002), at(-0.4615, side * 0.06, 0.03));
    add(GRAPHITE, box(0.006, 0.006, 0.03), at(-0.466, side * 0.013, 0.095));
    for (let k = 0; k < 5; k++)
      add(GRAPHITE, box(0.1, 0.005, 0.006), at(-0.385, side * 0.1265, 0.06 + k * 0.018));
  }
  for (const y of [-0.045, 0, 0.045]) {
    add(
      y ? GRAPHITE : COPPER,
      cable(
        [
          [-0.312, y, 0.05],
          [-0.265, y, 0.02],
          [-0.2, y * 0.7, 0.016],
          [-0.118, y * 0.4, 0.045],
        ],
        0.007,
      ),
    );
  }
  for (const [x, y, z] of FANS) {
    add(
      GRAPHITE,
      turned(
        [
          [0.04, 0],
          [0.04, 0.014],
          [0.037, 0.017],
          [0.034, 0.014],
          [0.034, 0.0015],
          [0, 0.0015],
        ],
        20,
      ),
      at(x, y, z),
    );
    for (const turn of [0, Math.PI / 2])
      add(STEEL, box(0.072, 0.0025, 0.002), at(x, y, z + 0.0145, 0, turn));
    add(STEEL, new TorusGeometry(0.018, 0.0012, 3, 16), at(x, y, z + 0.0155));
  }
  // Receiver cooling skid, on the -Y side.
  add(GRAPHITE, box(0.22, 0.11, 0.012, 0.003), at(0.02, -0.39, 0));
  add(
    SHELL,
    turned(
      [
        [0.036, 0],
        [0.036, 0.1],
        [0.03, 0.113],
        [0.016, 0.121],
        [0, 0.123],
      ],
      18,
    ),
    at(-0.05, -0.39, 0.012),
  );
  add(STEEL, collar(0.035, 0.0385, 0.03, 0.036, 18), at(-0.05, -0.39, 0.012));
  add(SHELL, box(0.084, 0.084, 0.085, 0.002), at(0.06, -0.39, 0.012));
  add(
    COPPER,
    cable(
      [
        [-0.05, -0.39, 0.13],
        [-0.035, -0.37, 0.15],
        [-0.005, -0.365, 0.12],
        [0.025, -0.37, 0.07],
      ],
      0.004,
    ),
  );
  add(
    COPPER,
    cable(
      [
        [0.02, -0.34, 0.03],
        [0.02, -0.28, 0.018],
        [0.012, -0.2, 0.018],
        [0.006, -0.118, 0.045],
      ],
      0.006,
    ),
  );
  // Supply transformer, on the +Y side.
  add(GRAPHITE, box(0.13, 0.08, 0.075, 0.003), at(0, 0.39, 0));
  for (let k = -3; k <= 3; k++) add(STEEL, box(0.005, 0.1, 0.055), at(k * 0.018, 0.39, 0.01));
  const bushing: Point[] = [
    [0.008, 0],
    [0.008, 0.005],
    [0.004, 0.009],
    [0.007, 0.014],
    [0.003, 0.03],
    [0, 0.03],
  ];
  for (const x of [-0.04, 0, 0.04]) add(BRASS, turned(bushing, 10), at(x, 0.39, 0.075));
  add(
    GRAPHITE,
    cable(
      [
        [0, 0.345, 0.03],
        [0, 0.28, 0.018],
        [0, 0.2, 0.018],
        [0, 0.118, 0.045],
      ],
      0.007,
    ),
  );
}

function addYoke(add: Add) {
  add(
    GRAPHITE,
    turned(
      [
        [0.064, 0.204],
        [0.064, 0.296],
      ],
      24,
    ),
  );
  SLIP_RINGS.forEach((z, k) =>
    add(k % 2 ? BRASS : COPPER, collar(0.064, 0.071, z - 0.003, z + 0.003, 24)),
  );
  for (let i = 0; i < 3; i++) add(BRASS, box(0.004, 0.006, 0.05), around(i * (TAU / 3), 0.065, 0.21));
  add(
    STEEL,
    plate(gearTeeth(GEAR_TEETH, AZIMUTH_PITCH), 0.011, 0, arc(0.085, 0, TAU * (27 / 28), 28)),
    at(0, 0, 0.2835),
  );
  add(
    SHELL,
    turned(
      [
        [0.085, 0.2955],
        [0.128, 0.2955],
        [0.134, 0.301],
        [0.134, 0.322],
        [0.128, 0.328],
        [0.06, 0.328],
      ],
      36,
    ),
  );
  add(SHELL, box(0.2, 0.33, 0.03, 0.006), at(0, 0, 0.328));
  const cheek: Point[] = [
    [-0.082, 0.35],
    [0.082, 0.35],
    [0.074, 0.4],
    ...arc(0.033, 10 * DEG, 170 * DEG, 7, TRUNNION_Z),
    [-0.074, 0.4],
  ];
  const opening: Point[] = [
    [-0.042, 0.385],
    [0.042, 0.385],
    [0.014, 0.51],
    [-0.014, 0.51],
  ];
  for (const side of [-1, 1]) {
    const outward = (-side * Math.PI) / 2;
    add(AMBER, box(0.003, 0.29, 0.006), at(side * 0.1005, 0, 0.34));
    add(SHELL, plate(cheek, 0.032, 0.003, opening), at(0, side > 0 ? 0.164 : -0.132, 0, Math.PI / 2));
    add(
      STEEL,
      turned(
        [
          [0.031, 0],
          [0.031, 0.01],
          [0.026, 0.015],
          [0.014, 0.015],
        ],
        20,
      ),
      at(0, side * 0.164, TRUNNION_Z, outward),
    );
    for (const [x, z] of arc(0.021, 0, TAU * 0.8, 5, TRUNNION_Z))
      add(GRAPHITE, bolt(0.003), at(x, side * 0.179, z, outward));
  }
  addMotor(add, at(PINION_X, 0.098, PINION_Z, -Math.PI / 2));
  add(GRAPHITE, box(0.022, 0.03, 0.012), at(0, -0.197, 0.547));
  add(
    GRAPHITE,
    cable(
      [
        [0.05, -0.15, 0.35],
        [0.07, -0.195, 0.41],
        [0.035, -0.205, 0.5],
        [0, -0.197, 0.55],
      ],
      0.005,
    ),
  );
}

/** Everything that tilts, in the elevation frame: origin on the trunnion, boresight along +Z. */
function addDishFrame(add: Add) {
  strut(add, STEEL, [0, -0.21, 0], [0, 0.172, 0], 0.014, 10);
  for (let k = 0; k < 4; k++)
    add(
      k % 2 ? BRASS : COPPER,
      collar(0.013, 0.02, 0, 0.004, 14),
      at(0, -0.186 - k * 0.007, 0, Math.PI / 2),
    );
  add(
    SHELL,
    turned(
      [
        [0, -0.062],
        [0.05, -0.062],
        [0.066, -0.048],
        [0.066, 0.036],
        [0.084, 0.044],
        [0.084, 0.052],
        [0, 0.052],
      ],
      28,
    ),
  );
  for (const y of [-0.045, 0.045]) add(STEEL, box(0.024, 0.012, 0.065), at(0, y, -0.115));
  add(GRAPHITE, box(0.1, 0.13, 0.04, 0.006), at(0, 0, -0.152));
  add(STEEL, box(0.09, 0.12, 0.006, 0.002), at(0, 0, -0.158));
  add(AMBER, box(0.102, 0.012, 0.005), at(0, 0, -0.135));
  // Elevation sector: 15 teeth centred on the direction opposite the boresight.
  const sector = [...gearTeeth(GEAR_TEETH, ELEVATION_PITCH, 8, 15), ...arc(0.09, 133 * DEG, 47 * DEG, 8)];
  add(STEEL, plate(sector, 0.012), at(0, 0.086, 0, -Math.PI / 2));
  for (const x of [-1, 0, 1])
    strut(add, STEEL, [x * 0.06, 0.092, x ? -0.072 : -0.094], [x * 0.035, 0.055, x ? 0 : -0.03], 0.005);
  // Radial trusses: alternating upper and lower [radius, depth] nodes, each tied to the next two.
  const nodes: Point[] = [
    [0.085, 0.015],
    [0.135, 0.03],
    [0.185, 0.015],
    [0.235, 0.03],
    [0.285, 0.015],
    [0.33, 0.034],
    [0.385, 0.015],
    [0.375, 0.0377],
  ];
  for (let i = 0; i < 12; i++) {
    const chain = nodes.map(([radius, depth]) => polar(i * (TAU / 12), radius, dish(radius) - depth));
    chain.forEach((node, k) =>
      chain.slice(k + 1, k + 3).forEach((next) => strut(add, SHELL, node, next, 0.0028)),
    );
  }
  for (let i = 0; i < 24; i++) {
    const angle = i * (TAU / 24);
    const crown = polar(angle + TAU / 48, 0.401, 0.19);
    strut(add, SHELL, polar(angle, 0.375, 0.138), crown, 0.003);
    strut(add, SHELL, crown, polar(angle + TAU / 24, 0.375, 0.138), 0.003);
    strut(
      add,
      STEEL,
      polar(angle, 0.336, dish(0.336) - 0.017),
      polar(angle, 0.336, dish(0.336) - 0.006),
      0.003,
    );
  }
  add(STEEL, new TorusGeometry(0.375, 0.0045, 5, 60), at(0, 0, 0.138));
  add(SHELL, new TorusGeometry(0.401, 0.0055, 5, 60), at(0, 0, 0.19));
  add(STEEL, new TorusGeometry(0.235, 0.003, 4, 36), at(0, 0, dish(0.235) - 0.03));
  // Feed horn, subreflector and its three bipods.
  add(
    SHELL,
    turned(
      [
        [0.058, 0.054],
        [0.058, 0.066],
        [0.054, 0.068],
        [0.012, 0.068],
      ],
      24,
    ),
  );
  add(
    SHELL,
    turned(
      [
        [0.012, 0.068],
        [0.012, 0.1],
        [0.026, 0.142],
        [0.024, 0.142],
      ],
      20,
    ),
  );
  add(
    BRASS,
    turned(
      [
        [0.024, 0.142],
        [0.008, 0.1],
        [0, 0.1],
      ],
      20,
    ),
  );
  for (const z of [0.076, 0.088]) add(COPPER, collar(0.011, 0.017, z, z + 0.005, 16));
  add(
    STEEL,
    turned(
      [
        [0, 0.318],
        [0.022, 0.32],
        [0.038, 0.325],
        [0.047, 0.331],
      ],
      24,
    ),
  );
  add(
    SHELL,
    turned(
      [
        [0.047, 0.331],
        [0.048, 0.337],
        [0.04, 0.345],
        [0.026, 0.351],
        [0.026, 0.37],
        [0.02, 0.376],
        [0, 0.376],
      ],
      24,
    ),
  );
  add(AMBER, collar(0.025, 0.0275, 0.357, 0.361, 24));
  for (let i = 0; i < 3; i++) {
    const angle = (i + 0.5) * (TAU / 3);
    const apex = polar(angle, 0.042, 0.341);
    const left = polar(angle - 0.16, 0.399, 0.19);
    const right = polar(angle + 0.16, 0.399, 0.19);
    strut(add, SHELL, left, apex, 0.005, 6);
    strut(add, SHELL, right, apex, 0.005, 6);
    strut(add, STEEL, between(left, apex, 0.45), between(right, apex, 0.45), 0.003);
  }
}

function snap(spring: Spring, value: number) {
  spring.value = value;
  spring.speed = 0;
}

/** Exact critically damped step, so every frame rate follows the same curve. Returns ∫ value dt. */
function settle(spring: Spring, target: number, dt: number): number {
  const offset = spring.value - target;
  const drive = spring.speed + RESPONSE * offset;
  const decay = Math.exp(-RESPONSE * dt);
  const ramp = (drive * (1 - decay * (1 + RESPONSE * dt))) / (RESPONSE * RESPONSE);
  spring.value = target + (offset + drive * dt) * decay;
  spring.speed = (spring.speed - RESPONSE * drive * dt) * decay;
  if (Math.abs(spring.value - target) < 1e-5 && Math.abs(spring.speed) < 1e-5) snap(spring, target);
  return target * dt + (offset * (1 - decay)) / RESPONSE + ramp;
}

/** Step-and-stare schedule: slew to a station, follow it slowly, repeat. Pure in time, no velocity jumps. */
function sight(stations: readonly Aim[], now: number, aim: Aim) {
  const local = ((now % DWELL) + DWELL) % DWELL;
  const index = ((Math.round((now - local) / DWELL) % STATIONS) + STATIONS) % STATIONS;
  const from = stations[(index + STATIONS - 1) % STATIONS] ?? HOLD;
  const to = stations[index] ?? HOLD;
  const blend = local < SLEW ? smoother(local / SLEW) : 1;
  aim.azimuth = mix(from.azimuth + DRIFT * DWELL, to.azimuth, blend) + DRIFT * (local - DWELL / 2);
  aim.elevation = mix(from.elevation, to.elevation, blend);
}

export function createSweepArray(seed: number): SweepArray {
  const random = createRandom(seed);
  const stations = Array.from(
    { length: STATIONS },
    (_, i): Aim => ({
      azimuth: (i % 2 ? -1 : 1) * mix(0.15, 1.1, random()),
      elevation: mix(37, 60, random()) * DEG,
    }),
  );
  const atlas = createFinishAtlas(random);
  const surface = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
    roughnessMap: atlas,
    metalnessMap: atlas,
  });
  const lens = new MeshStandardMaterial({
    color: 0x5a3206,
    emissive: 0xffa030,
    emissiveIntensity: 0.12,
    roughness: 0.3,
  });
  const owned: { dispose(): void }[] = [atlas, surface, lens];

  const frame = (name: string, parent?: Group) => {
    const node = new Group();
    node.name = name;
    parent?.add(node);
    return node;
  };
  const group = frame('sweep-array');
  const azimuthFrame = frame('sweep-array:azimuth', group);
  const elevationFrame = frame('sweep-array:elevation', azimuthFrame);
  elevationFrame.position.z = TRUNNION_Z;

  const mount = <T extends Mesh>(parent: Group, name: string, mesh: T): T => {
    mesh.name = `sweep-array:${name}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const forge = (fill: (add: Add) => void) => {
    const geometry = merge(random, fill);
    owned.push(geometry);
    return geometry;
  };
  const pool = (parent: Group, name: string, count: number, fill: (add: Add) => void) => {
    const mesh = new InstancedMesh(forge(fill), surface, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    owned.push(mesh);
    return mount(parent, name, mesh);
  };

  mount(
    group,
    'pedestal',
    new Mesh(
      forge((add) => {
        addPedestal(add);
        addServices(add);
      }),
      surface,
    ),
  );
  mount(azimuthFrame, 'yoke', new Mesh(forge(addYoke), surface));
  mount(elevationFrame, 'dish-frame', new Mesh(forge(addDishFrame), surface));
  const petals = PETAL_RINGS.map(([inner, outer, count], ring) => {
    const mesh = pool(elevationFrame, `petals-${ring}`, count, (add) =>
      add(SHELL, petal(inner, outer, TAU / count)),
    );
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, around(i * (TAU / count), 0, 0));
      mesh.setColorAt(i, new Color().setScalar(0.93 + random() * 0.07));
    }
    return mesh;
  });
  const fans = pool(group, 'fans', FANS.length, (add) => {
    add(
      GRAPHITE,
      turned(
        [
          [0.008, 0],
          [0.008, 0.006],
          [0, 0.006],
        ],
        10,
      ),
    );
    for (let i = 0; i < 5; i++)
      add(STEEL, box(0.024, 0.012, 0.0015), around(i * (TAU / 5), 0.019, 0.003, 0.5));
  });
  FANS.forEach(([x, y, z], i) => fans.setMatrixAt(i, at(x, y, z + 0.005)));
  const pinion = (pitch: number, depth: number) =>
    plate(gearTeeth(PINION_TEETH, pitch / GEAR_RATIO), depth);
  const azimuthPinion = mount(
    group,
    'azimuth-pinion',
    new Mesh(
      forge((add) => add(STEEL, pinion(AZIMUTH_PITCH, 0.011))),
      surface,
    ),
  );
  azimuthPinion.position.set(-AZIMUTH_PITCH * (1 + 1 / GEAR_RATIO), 0, 0.2835);
  const elevationPinion = mount(
    azimuthFrame,
    'elevation-pinion',
    new Mesh(
      forge((add) => add(STEEL, pinion(ELEVATION_PITCH, 0.012), at(0, 0, 0, -Math.PI / 2))),
      surface,
    ),
  );
  elevationPinion.position.set(PINION_X, 0.086, PINION_Z);
  mount(
    group,
    'status-lamp',
    new Mesh(
      forge((add) => {
        add(
          AMBER,
          turned(
            [
              [0.009, 0],
              [0.009, 0.016],
              [0.005, 0.022],
              [0, 0.022],
            ],
            12,
          ),
          at(-0.385, 0, 0.211),
        );
        add(AMBER, box(0.003, 0.05, 0.005), at(-0.3095, 0, 0.17));
      }),
      lens,
    ),
  );

  const duty: Spring = { value: 0, speed: 0 }; // Motor effort, follows `activity`.
  const deploy: Spring = { value: 0, speed: 0 }; // 0 = parked, 1 = on schedule.
  const live: Spring = { value: 1, speed: 0 }; // 0 = reduced-motion pose, 1 = scheduled tracking.
  const aim: Aim = { ...HOLD };
  let clock = Number.NaN;
  let fanAngle = 0;
  let wasMoving = false;
  let disposed = false;

  const pose = (azimuth: number, elevation: number) => {
    const tilt = Math.PI / 2 - elevation;
    azimuthFrame.rotation.z = azimuth;
    elevationFrame.rotation.y = tilt;
    // Half a pinion pitch puts a gap in front of the gear tooth on the line of centres.
    azimuthPinion.rotation.z = Math.PI / PINION_TEETH - azimuth * GEAR_RATIO;
    elevationPinion.rotation.y =
      ELEVATION_MESH + Math.PI + Math.PI / PINION_TEETH - (tilt - TILT_MID) * GEAR_RATIO;
  };
  /** Writes petal lift (a slow two-lobed wave, as in real sag correction) and fan rotation in place. */
  const stir = (now: number, lift: number) => {
    for (let ring = 0; ring < petals.length; ring++) {
      const mesh = petals[ring];
      if (!mesh) continue;
      const matrices = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count; i++)
        matrices[i * 16 + 14] = lift * Math.sin(now * 0.8 + (2 * TAU * i) / mesh.count - ring);
      mesh.instanceMatrix.needsUpdate = true;
    }
    const matrices = fans.instanceMatrix.array;
    for (let i = 0; i < fans.count; i++) {
      matrices[i * 16] = matrices[i * 16 + 5] = Math.cos(fanAngle);
      matrices[i * 16 + 1] = Math.sin(fanAngle);
      matrices[i * 16 + 4] = -Math.sin(fanAngle);
    }
    fans.instanceMatrix.needsUpdate = true;
  };
  pose(0, PARK_ELEVATION);

  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const level = Number.isFinite(activity) ? clamp(activity, 0, 1) : 0;
      const posture = smooth(clamp(level / DEPLOY_AT, 0, 1));
      const first = Number.isNaN(clock);
      const now = Number.isFinite(seconds) ? clamp(seconds, -1e12, 1e12) : first ? 0 : clock;
      const dt = first ? 0 : clamp(now - clock, 0, 3600); // Everything has settled long before an hour.
      clock = now;
      if (first || reduced) {
        snap(duty, level);
        snap(deploy, posture);
        snap(live, reduced ? 0 : 1);
      } else {
        fanAngle = (fanAngle + FAN_SPEED * settle(duty, level, dt)) % TAU;
        settle(deploy, posture, dt);
        settle(live, 1, dt);
      }
      const effort = clamp(duty.value, 0, 1);
      const deployed = clamp(deploy.value, 0, 1);
      const tracking = clamp(live.value, 0, 1);
      sight(stations, now, aim);
      const elevation = mix(HOLD.elevation, aim.elevation, tracking);
      pose(deployed * mix(HOLD.azimuth, aim.azimuth, tracking), mix(PARK_ELEVATION, elevation, deployed));
      const moving = !reduced && (effort > 0 || deployed > 0);
      if (moving || wasMoving) stir(now, RIPPLE * deployed * tracking * (0.4 + 0.6 * effort));
      wasMoving = moving;
      lens.emissiveIntensity = 0.12 + 0.75 * effort + 0.2 * deployed * tracking * Math.sin(now * 1.6);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      for (const resource of owned) resource.dispose();
    },
  };
}
