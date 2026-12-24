/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Assembler line: a self-contained, animated factory diorama.
 *
 * AXES     Local units, Z up, ground z = 0, patch x/y in [-.5, .5], height < 1.05.
 *          Carts travel towards +X. The open, low side is -Y: aim the camera from there.
 * PROCESS  A lift-and-place arm (A), a welding arm (B), then a cowl press. Every cart advances one
 *          station per cycle; the wrap from exit to entry happens inside the two closed housings.
 * INPUTS   tick(seconds, activity, reduced): `seconds` is absolute elapsed time, `activity` in
 *          0..1 scales the line speed. At 0 the line finishes its current cycle, then parks with
 *          both arms clear. `reduced` freezes fan, lamp pulse and arc shimmer while the process
 *          itself goes on; with activity 0 it parks at once. Invalid activity counts as 0;
 *          invalid or decreasing seconds advance nothing.
 * OWNER    The caller places, scales and lights `group`, and supplies an environment map for the
 *          metals. The module owns every resource below `group` that it created, nothing else.
 *          dispose() is idempotent, detaches `group` and turns tick() into a no-op.
 */
import {
  Bone,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DataTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';

export interface AssemblerLine {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}
/** Duration of one station-to-station cycle at activity 1. */
export const ASSEMBLER_CYCLE_SECONDS = 9;
/** Process events, as fractions of a cycle. Useful to synchronise sound or status. */
export const ASSEMBLER_BEATS = {
  transferEnd: 0.22,
  grip: 0.14,
  release: 0.56,
  weldStart: 0.42,
  weldEnd: 0.62,
  cowlSeated: 0.57,
} as const;

const SIDES = [-1, 1] as const;
const CARTS = 4,
  WHEELS = 4,
  WHEEL_RADIUS = 0.011;
const PARK_RATE = 0.8,
  MAX_STEP = 1e6;
const AMBIENT_LOOP = 60; // Seconds; a whole number of turns for every secondary frequency.
const LINE_Y = -0.2,
  RAIL_Z = 0.2,
  DECK_Z = 0.245,
  FEED_Z = 0.2;
const ENTRY_X = -0.43,
  PITCH = 0.215;
const ARM_A_X = ENTRY_X + PITCH,
  ARM_B_X = ENTRY_X + 2 * PITCH,
  PRESS_X = ENTRY_X + 3 * PITCH;
const ARM_Y = 0.09,
  TURRET_Z = 0.2,
  SHOULDER_Z = 0.3,
  UPPER = 0.28,
  FOREARM = 0.25;
const GRIP_TOOL = 0.11,
  HOVER_Z = 0.43,
  JAW_CLOSED = 0.028,
  JAW_OPEN = 0.042;
const GRASP = 0.03; // Jaw centre above the component's underside.
const PICK_YAW = -1.25 * Math.PI,
  PLACE_YAW = -0.5 * Math.PI,
  PICK_RADIUS = 0.2546,
  PLACE_RADIUS = ARM_Y - LINE_Y;
const PICK_X = ARM_A_X + Math.cos(PICK_YAW) * PICK_RADIUS,
  PICK_Y = ARM_Y + Math.sin(PICK_YAW) * PICK_RADIUS;
const FEED_SLIDE = 0.11;
const TORCH_TOOL = 0.12,
  TORCH_PITCH = (-55 * Math.PI) / 180,
  STANDOFF = 0.05;
const SEAM_HALF = 0.02,
  SEAM_Y = LINE_Y + 0.031,
  SEAM_Z = DECK_Z + 0.003;
const HEAD_UP = 0.49;

/** Status lamps, lit during the [from, to) part of the cycle in which their station works. */
interface Beacon {
  x: number;
  y: number;
  z: number;
  from: number;
  to: number;
}
const BEACONS: readonly Beacon[] = [
  { x: PICK_X + 0.0806, y: PICK_Y + 0.0806, z: 0.487, from: 0, to: 0.96 },
  { x: 0.02, y: 0.43, z: 0.517, from: 0.24, to: 0.82 },
  { x: PRESS_X, y: -0.06, z: 0.633, from: 0.3, to: 0.82 },
  { x: -0.4325, y: LINE_Y + 0.065, z: 0.388, from: 0, to: 0.22 },
  { x: 0.4325, y: LINE_Y + 0.065, z: 0.388, from: 0, to: 0.22 },
];
const GLOW_BEADS = 1,
  GLOW_BEACONS = GLOW_BEADS + CARTS; // Slot 0 is the arc, then beads, then beacons.

const PALETTE_SIZE = 8;
const FINISHES = {
  shell: { slot: 0, color: 0xd9d7ce, roughness: 0.4, metalness: 0.35 },
  steel: { slot: 1, color: 0x8f9498, roughness: 0.36, metalness: 0.78 },
  graphite: { slot: 2, color: 0x2d3136, roughness: 0.58, metalness: 0.5 },
  amber: { slot: 3, color: 0xe0920c, roughness: 0.46, metalness: 0.15 },
  rubber: { slot: 4, color: 0x17191c, roughness: 0.86, metalness: 0.04 },
  copper: { slot: 5, color: 0xb4733f, roughness: 0.32, metalness: 0.82 },
  glass: { slot: 6, color: 0x0c171c, roughness: 0.12, metalness: 0.4 },
} as const;
type Finish = keyof typeof FINISHES;
type Point = readonly [number, number, number];
type BoxSpec = readonly [w: number, d: number, h: number, x: number, y: number, z: number, bevel?: number];
/** `tip` is the radius at the positive end of the axis. */
type CylSpec = readonly [
  axis: 'x' | 'y' | 'z',
  radius: number,
  length: number,
  x: number,
  y: number,
  z: number,
  segments?: number,
  tip?: number,
];

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;
/** Minimum-jerk ramp: zero speed and acceleration at both ends, as a real servo axis is driven. */
function ramp(u: number, from: number, to: number): number {
  const t = clamp((u - from) / (to - from), 0, 1);
  return t * t * t * (t * (6 * t - 15) + 10);
}
function seededRandom(seed: number): () => number {
  const safe = Number.isFinite(seed) ? seed : 1;
  let state = (Math.trunc(safe) ^ Math.trunc((safe % 1) * 0x7fffffff)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Box with 45 degree edges (44 triangles), so that edges catch light as machined parts do. */
function bevelBox(w: number, d: number, h: number, c: number): BufferGeometry {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  /** Vertex of the face normal to `axis`, in the octant given by the three signs. */
  const at = (axis: number, sx: number, sy: number, sz: number): Vector3 =>
    new Vector3(
      sx * (w / 2 - (axis === 0 ? 0 : c)),
      sy * (d / 2 - (axis === 1 ? 0 : c)),
      sz * (h / 2 - (axis === 2 ? 0 : c)),
    );
  const face = (a: Vector3, b: Vector3, ...rest: Vector3[]): void => {
    const normal = b
      .clone()
      .sub(a)
      .cross((rest[rest.length - 1] ?? b).clone().sub(a))
      .normalize();
    const ring = [a, b, ...rest];
    if (normal.dot(a) < 0) {
      // Convex around its origin, so the outward side is unambiguous.
      ring.reverse();
      normal.negate();
    }
    const base = positions.length / 3;
    for (const point of ring) {
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
    }
    for (let i = 1; i < ring.length - 1; i++) indices.push(base, base + i, base + i + 1);
  };
  for (const s of SIDES) {
    face(at(0, s, 1, 1), at(0, s, 1, -1), at(0, s, -1, -1), at(0, s, -1, 1));
    face(at(1, 1, s, 1), at(1, 1, s, -1), at(1, -1, s, -1), at(1, -1, s, 1));
    face(at(2, 1, 1, s), at(2, 1, -1, s), at(2, -1, -1, s), at(2, -1, 1, s));
    for (const t of SIDES) {
      face(at(1, 1, s, t), at(1, -1, s, t), at(2, -1, s, t), at(2, 1, s, t));
      face(at(0, s, 1, t), at(0, s, -1, t), at(2, s, -1, t), at(2, s, 1, t));
      face(at(0, s, t, 1), at(0, s, t, -1), at(1, s, t, -1), at(1, s, t, 1));
      for (const k of SIDES) face(at(0, s, t, k), at(1, s, t, k), at(2, s, t, k));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** Merges primitives into one buffer; finish, wear and driving bone become vertex attributes. */
class Kit {
  bone = 0;
  readonly frame = new Matrix4();
  private readonly random: () => number;
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly uvs: number[] = [];
  private readonly bones: number[] = [];
  private readonly weights: number[] = [];
  private readonly indices: number[] = [];

  constructor(random: () => number) {
    this.random = random;
  }
  add(finish: Finish, source: BufferGeometry): void {
    source.applyMatrix4(this.frame);
    const position = source.getAttribute('position'),
      normal = source.getAttribute('normal'),
      index = source.getIndex();
    const { slot, color } = FINISHES[finish];
    const { min, max } = new Box3().setFromBufferAttribute(position as Float32BufferAttribute);
    const base = this.positions.length / 3;
    const tint = new Color(color).multiplyScalar(0.94 + 0.1 * this.random());
    for (let i = 0; i < position.count; i++) {
      // Slightly dirtier towards the foot of each part.
      const shade =
        0.84 + 0.16 * Math.sqrt(clamp((position.getZ(i) - min.z) / Math.max(1e-6, max.z - min.z), 0, 1));
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
      this.uvs.push((slot + 0.5) / PALETTE_SIZE, 0.5);
      this.bones.push(this.bone, 0, 0, 0);
      this.weights.push(1, 0, 0, 0);
    }
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i++) this.indices.push(base + (index ? index.getX(i) : i));
  }
  box(finish: Finish, ...specs: BoxSpec[]): void {
    for (const [w, d, h, x, y, z, bevel = 0.003] of specs) {
      const c = Math.min(bevel, Math.min(w, d, h) * 0.3);
      this.add(finish, (c > 0 ? bevelBox(w, d, h, c) : new BoxGeometry(w, d, h)).translate(x, y, z));
    }
  }
  cyl(finish: Finish, ...specs: CylSpec[]): void {
    for (const [axis, radius, length, x, y, z, segments = 12, tip = radius] of specs) {
      const geometry = new CylinderGeometry(tip, radius, length, segments);
      if (axis === 'z') geometry.rotateX(Math.PI / 2);
      if (axis === 'x') geometry.rotateZ(-Math.PI / 2);
      this.add(finish, geometry.translate(x, y, z));
    }
  }
  tube(finish: Finish, radius: number, steps: number, ...points: Point[]): void {
    const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
    this.add(finish, new TubeGeometry(curve, steps, radius, 7));
  }
  build(skinned: boolean): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    if (skinned) {
      geometry.setAttribute('skinIndex', new Uint16BufferAttribute(this.bones, 4));
      geometry.setAttribute('skinWeight', new Float32BufferAttribute(this.weights, 4));
    }
    geometry.setIndex(this.indices);
    return geometry;
  }
}

function buildConveyor(k: Kit): void {
  k.box('graphite', [0.97, 0.108, 0.02, 0, LINE_Y, 0.176, 0]);
  k.box('rubber', [0.97, 0.05, 0.003, 0, LINE_Y, 0.1875, 0]);
  for (let i = 0; i < 24; i++) k.box('steel', [0.022, 0.044, 0.003, -0.46 + i * 0.04, LINE_Y, 0.1905, 0]);
  for (let i = 0; i < 10; i++)
    k.cyl('steel', ['y', 0.006, 0.004, -0.324 + i * 0.072, LINE_Y - 0.0715, 0.16, 8]);
  for (const s of SIDES) {
    const y = LINE_Y + s * 0.062;
    k.box('shell', [0.97, 0.016, 0.04, 0, y, 0.165]);
    k.box('steel', [0.97, 0.008, 0.014, 0, LINE_Y + s * 0.034, 0.193, 0]);
    k.box('amber', [0.71, 0.002, 0.004, 0, y + s * 0.0085, 0.178, 0]);
    for (const x of [-0.3, -0.1, 0.1, 0.3]) {
      k.box('graphite', [0.022, 0.014, 0.145, x, y, 0.0725]);
      k.box(
        'steel',
        [0.04, 0.03, 0.008, x, y, 0.004, 0],
        [0.012, 0.055, 0.012, x, LINE_Y + s * 0.0275, 0.06, 0],
      );
    }
    for (const x of [ARM_A_X, ARM_B_X, PRESS_X])
      k.box('steel', [0.03, 0.01, 0.014, x, LINE_Y + s * 0.05, 0.193, 0]);
    // Closed end housing: hides the cart while it wraps from the exit back to the entry.
    const x = s * 0.4325;
    k.box(
      'shell',
      [0.135, 0.17, 0.03, x, LINE_Y, 0.36, 0.008],
      [0.015, 0.142, 0.2, s * 0.4925, LINE_Y, 0.245],
    );
    k.box(
      'graphite',
      [0.11, 0.12, 0.145, x, LINE_Y, 0.0725],
      [0.008, 0.174, 0.022, s * 0.362, LINE_Y, 0.356, 0],
    );
    k.box('graphite', [0.07, 0.003, 0.06, x, LINE_Y - 0.0855, 0.25, 0]);
    k.box('amber', [0.003, 0.15, 0.004, s * 0.3575, LINE_Y, 0.349, 0]);
    for (let i = 0; i < 5; i++)
      k.box('graphite', [0.006, 0.1, 0.006, x - 0.04 + i * 0.02, LINE_Y, 0.378, 0]);
    for (const t of SIDES) {
      k.box('shell', [0.135, 0.014, 0.2, x, LINE_Y + t * 0.078, 0.245, 0.004]);
      k.box(
        'graphite',
        [0.1, 0.002, 0.15, x, LINE_Y + t * 0.07, 0.265, 0],
        [0.008, 0.018, 0.2, s * 0.362, LINE_Y + t * 0.078, 0.245, 0],
      );
    }
  }
}

function buildStations(k: Kit): void {
  for (const x of [ARM_A_X, ARM_B_X]) {
    k.box('steel', [0.15, 0.15, 0.018, x, ARM_Y, 0.009, 0.004]);
    k.box('graphite', [0.045, 0.03, 0.05, x, ARM_Y + 0.068, 0.06]);
    k.cyl('shell', ['z', 0.062, 0.15, x, ARM_Y, 0.093, 20, 0.052]);
    k.cyl('graphite', ['z', 0.058, 0.012, x, ARM_Y, 0.174, 20]);
    k.cyl('amber', ['z', 0.059, 0.003, x, ARM_Y, 0.174, 20]);
    k.cyl('steel', ['z', 0.054, 0.02, x, ARM_Y, 0.19, 20]);
    for (const s of SIDES)
      for (const t of SIDES)
        k.cyl('graphite', ['z', 0.007, 0.008, x + s * 0.062, ARM_Y + t * 0.062, 0.022, 6]);
  }
  // Feeder, authored in the pick frame: +x away from arm A, hopper on the -y side.
  k.frame.makeRotationZ(PICK_YAW).setPosition(PICK_X, PICK_Y, 0);
  k.box('steel', [0.1, 0.23, 0.012, 0, -0.06, 0.006], [0.1, 0.23, 0.018, 0, -0.06, 0.186]);
  k.box(
    'shell',
    [0.08, 0.2, 0.165, 0, -0.06, 0.0945, 0.005],
    [0.074, 0.008, 0.265, 0, -0.164, 0.3275],
    [0.074, 0.006, 0.195, 0, -0.063, 0.3625],
  );
  k.box('graphite', [0.104, 0.112, 0.014, 0, -0.114, 0.467]);
  k.box('glass', [0.03, 0.002, 0.12, 0, -0.0595, 0.37, 0]);
  k.box('amber', [0.074, 0.002, 0.004, 0, -0.0595, 0.268, 0]);
  for (let i = 0; i < 3; i++) k.box('graphite', [0.003, 0.09, 0.006, 0.0485, -0.114, 0.3 + i * 0.05, 0]);
  for (const s of SIDES) {
    k.box('graphite', [0.008, 0.22, 0.005, s * 0.02, -0.06, 0.1975, 0]);
    k.box('shell', [0.01, 0.108, 0.265, s * 0.042, -0.114, 0.3275]);
  }
  k.frame.identity();
  // Cowl press: a rear C-frame whose hollow hood conceals the next cowl.
  k.box('steel', [0.11, 0.09, 0.018, PRESS_X, -0.06, 0.009]);
  k.box(
    'shell',
    [0.07, 0.06, 0.6, PRESS_X, -0.06, 0.318, 0.006],
    [0.12, 0.11, 0.014, PRESS_X, LINE_Y, 0.655],
  );
  k.box('graphite', [0.06, 0.12, 0.06, PRESS_X, -0.09, 0.59]);
  k.box('amber', [0.118, 0.002, 0.005, PRESS_X, LINE_Y - 0.0535, 0.476, 0]);
  for (const s of SIDES) {
    k.box('steel', [0.006, 0.004, 0.4, PRESS_X + s * 0.02, -0.0915, 0.34, 0]);
    k.box(
      'shell',
      [0.008, 0.106, 0.18, PRESS_X + s * 0.054, LINE_Y, 0.56],
      [0.1, 0.008, 0.18, PRESS_X, LINE_Y + s * 0.049, 0.56],
    );
  }
  k.cyl('shell', ['z', 0.028, 0.25, PRESS_X, LINE_Y, 0.787, 16]);
  k.cyl(
    'steel',
    ['z', 0.031, 0.012, PRESS_X, LINE_Y, 0.68, 16],
    ['z', 0.031, 0.012, PRESS_X, LINE_Y, 0.905, 16],
  );
  k.cyl('graphite', ['z', 0.02, 0.03, PRESS_X, LINE_Y, 0.93, 16]);
}

function buildUtilities(k: Kit, random: () => number): void {
  // Fume extractor: tower, scrubber, stack, and the duct drawing from above the weld.
  k.box('graphite', [0.21, 0.23, 0.02, 0.38, 0.34, 0.01], [0.09, 0.003, 0.06, 0.38, 0.229, 0.1, 0]);
  k.box('shell', [0.2, 0.22, 0.46, 0.38, 0.34, 0.25, 0.008]);
  k.cyl('shell', ['z', 0.08, 0.26, 0.38, 0.34, 0.61, 20], ['z', 0.08, 0.05, 0.38, 0.34, 0.765, 20, 0.045]);
  k.cyl(
    'steel',
    ['z', 0.083, 0.012, 0.38, 0.34, 0.52, 20],
    ['z', 0.083, 0.012, 0.38, 0.34, 0.72, 20],
    ['z', 0.045, 0.19, 0.38, 0.34, 0.885, 20],
  );
  k.cyl('graphite', ['z', 0.052, 0.02, 0.38, 0.34, 0.985, 20], ['y', 0.066, 0.004, 0.38, 0.228, 0.27, 20]);
  k.cyl('rubber', ['z', 0.04, 0.004, 0.38, 0.34, 0.996, 16]);
  k.add('steel', new TorusGeometry(0.07, 0.008, 6, 20).rotateX(Math.PI / 2).translate(0.38, 0.226, 0.27));
  for (let i = 0; i < 3; i++) k.box('steel', [0.14, 0.002, 0.003, 0.38, 0.207, 0.24 + i * 0.03, 0]);
  for (let i = 0; i < 5; i++) k.box('graphite', [0.003, 0.14, 0.008, 0.4805, 0.34, 0.16 + i * 0.05, 0]);
  k.cyl('graphite', ['z', 0.062, 0.008, ARM_B_X, LINE_Y, 0.68, 16]);
  k.cyl('shell', ['z', 0.06, 0.05, ARM_B_X, LINE_Y, 0.705, 16, 0.026]);
  k.tube(
    'steel',
    0.024,
    22,
    [0, -0.2, 0.725],
    [0, -0.19, 0.8],
    [0.03, -0.08, 0.85],
    [0.2, 0.18, 0.85],
    [0.3, 0.29, 0.78],
    [0.36, 0.33, 0.66],
  );
  // Switchgear with seeded heights, joined by one cable tray and feeding both arms.
  for (let i = 0; i < 3; i++) {
    const x = -0.1 + i * 0.12,
      h = 0.3 + 0.1 * random();
    k.box('graphite', [0.11, 0.11, 0.02, x, 0.42, 0.01]);
    k.box(
      'shell',
      [0.11, 0.12, h, x, 0.42, 0.02 + h / 2, 0.005],
      [0.09, 0.004, h - 0.06, x, 0.359, 0.02 + h / 2],
    );
    k.box('steel', [0.006, 0.006, 0.05, x + 0.036, 0.354, 0.17, 0]);
    k.box('glass', [0.04, 0.003, 0.014, x - 0.015, 0.3565, 0.22, 0]);
    for (let j = 0; j < 4; j++) k.box('graphite', [0.066, 0.003, 0.006, x, 0.3565, 0.07 + j * 0.014, 0]);
    k.cyl('steel', ['z', 0.012, 0.476 - h, x, 0.43, 0.258 + h / 2, 8]);
  }
  k.box('steel', [0.46, 0.04, 0.008, 0.055, 0.43, 0.5, 0]);
  k.tube(
    'rubber',
    0.007,
    14,
    [-0.1, 0.36, 0.05],
    [-0.13, 0.28, 0.02],
    [-0.2, 0.22, 0.02],
    [ARM_A_X, 0.172, 0.05],
  );
  k.tube(
    'rubber',
    0.007,
    14,
    [0.02, 0.36, 0.05],
    [0.03, 0.28, 0.02],
    [0, 0.22, 0.02],
    [ARM_B_X, 0.172, 0.05],
  );
  // Low service side: grated walkway and handrail, air receiver, console, compressor.
  for (let i = 0; i < 16; i++) k.box('graphite', [0.008, 0.12, 0.008, -0.3 + i * 0.04, -0.4, 0.048, 0]);
  for (let i = 0; i < 5; i++) k.box('steel', [0.007, 0.007, 0.12, -0.3 + i * 0.15, -0.47, 0.11, 0]);
  k.cyl('amber', ['x', 0.004, 0.62, 0, -0.47, 0.17, 6]);
  k.cyl('steel', ['x', 0.003, 0.62, 0, -0.47, 0.115, 6], ['z', 0.008, 0.02, -0.42, -0.4, 0.19, 8]);
  for (const s of SIDES) {
    k.box(
      'graphite',
      [0.46, 0.004, 0.016, 0.055, 0.43 + s * 0.021, 0.504, 0],
      [0.014, 0.6, 0.012, s * 0.1085, 0.1, 0.006, 0],
    );
    k.cyl('rubber', ['x', 0.006, 0.44, 0.055, 0.43 + s * 0.0125, 0.51, 6]);
    k.box('steel', [0.64, 0.01, 0.014, 0, -0.4 + s * 0.065, 0.047, 0]);
    for (const t of SIDES) k.box('graphite', [0.012, 0.012, 0.04, t * 0.28, -0.4 + s * 0.065, 0.02, 0]);
  }
  k.cyl('graphite', ['z', 0.05, 0.03, -0.42, -0.4, 0.015, 16]);
  k.cyl('shell', ['z', 0.045, 0.11, -0.42, -0.4, 0.085, 16], ['x', 0.04, 0.1, 0.4, 0.04, 0.085, 16]);
  k.add('shell', new SphereGeometry(0.045, 12, 6).rotateX(Math.PI / 2).translate(-0.42, -0.4, 0.14));
  k.box('graphite', [0.05, 0.04, 0.11, 0.42, -0.4, 0.055], [0.1, 0.06, 0.05, 0.4, 0.04, 0.025]);
  for (let i = 0; i < 4; i++) k.cyl('steel', ['x', 0.045, 0.005, 0.37 + i * 0.02, 0.04, 0.085, 16]);
  k.tube(
    'steel',
    0.008,
    14,
    [0.435, 0.04, 0.12],
    [0.435, 0.07, 0.15],
    [0.435, 0.17, 0.13],
    [0.435, 0.235, 0.13],
  );
  for (const { x, y, z } of BEACONS) k.cyl('steel', ['z', 0.009, 0.008, x, y, z - 0.009, 10]);
  k.frame.makeRotationX(0.6).setPosition(0.42, -0.41, 0.12);
  k.box('shell', [0.08, 0.055, 0.014, 0, 0, 0]);
  k.box('glass', [0.066, 0.04, 0.002, 0, 0, 0.0075, 0]);
  k.frame.identity();
}

/** Moving parts, each authored around its own pivot. Links extend along +x and pitch about y. */
function buildMechanism(k: Kit): void {
  for (const first of [0, 4]) {
    k.bone = first; // Turret: yaws about z, and carries the shoulder pivot at z = .1.
    k.cyl('graphite', ['z', 0.057, 0.008, 0, 0, 0.004, 20]);
    k.cyl('shell', ['z', 0.055, 0.028, 0, 0, 0.022, 20, 0.05]);
    k.box('graphite', [0.045, 0.06, 0.05, -0.06, 0, 0.05]);
    for (const s of SIDES) {
      k.box('shell', [0.074, 0.013, 0.1, 0, s * 0.0435, 0.07, 0.004]);
      k.cyl('steel', ['y', 0.028, 0.01, 0, s * 0.055, 0.1, 16]);
      k.cyl('amber', ['y', 0.014, 0.003, 0, s * 0.061, 0.1, 12]);
    }
    k.bone = first + 1; // Upper arm: runs between the turret cheeks.
    k.cyl('steel', ['y', 0.033, 0.06, 0, 0, 0, 16]);
    k.box('shell', [0.225, 0.04, 0.046, 0.145, 0, 0, 0.007]);
    k.box('graphite', [0.14, 0.043, 0.016, 0.15, 0, -0.002, 0]);
    k.box('amber', [0.005, 0.0415, 0.0475, 0.055, 0, 0, 0]);
    k.cyl('rubber', ['x', 0.005, 0.2, 0.145, 0, 0.027, 6]);
    k.cyl('shell', ['y', 0.03, 0.05, UPPER, 0, 0, 16]);
    k.cyl('graphite', ['y', 0.016, 0.053, UPPER, 0, 0, 12]);
    k.bone = first + 2; // Forearm: its fork straddles the elbow, the beam starts beyond the fold.
    k.box('graphite', [0.02, 0.056, 0.04, 0.075, 0, 0]);
    k.box('shell', [0.115, 0.038, 0.036, 0.1375, 0, 0, 0.006]);
    k.box('steel', [0.05, 0.026, 0.026, 0.215, 0, 0]);
    k.box('amber', [0.004, 0.039, 0.037, 0.185, 0, 0, 0]);
    k.cyl('rubber', ['x', 0.004, 0.13, 0.14, 0, 0.021, 6]);
    k.cyl('steel', ['y', 0.018, 0.032, FOREARM, 0, 0, 12]);
    for (const s of SIDES) {
      k.box('shell', [0.1, 0.0095, 0.044, 0.03, s * 0.0325, 0]);
      k.cyl('steel', ['y', 0.02, 0.008, 0, s * 0.041, 0, 12]);
    }
    k.bone = first + 3; // Wrist fork and flange, then the tool itself.
    k.cyl('steel', ['x', 0.024, 0.012, 0.038, 0, 0, 16]);
    for (const s of SIDES) {
      k.box('graphite', [0.046, 0.008, 0.03, 0.009, s * 0.021, 0, 0.002]);
      k.cyl('steel', ['y', 0.01, 0.004, 0, s * 0.027, 0, 10]);
    }
    if (first === 0) {
      k.box('shell', [0.02, 0.09, 0.042, 0.054, 0, 0, 0.004]);
      k.box('graphite', [0.004, 0.086, 0.014, 0.066, 0, 0, 0]);
      k.box('amber', [0.003, 0.091, 0.0425, 0.054, 0, 0, 0]);
    } else {
      k.cyl('shell', ['x', 0.017, 0.036, 0.062, 0, 0, 14]);
      k.cyl('amber', ['x', 0.0175, 0.003, 0.052, 0, 0, 14]);
      k.cyl('graphite', ['x', 0.012, 0.03, 0.093, 0, 0, 12, 0.0065]);
      k.cyl('copper', ['x', 0.0022, 0.014, 0.113, 0, 0, 6]);
      k.box('graphite', [0.03, 0.02, 0.018, 0.062, 0, -0.022]);
    }
  }
  SIDES.forEach((s, i) => {
    // Jaws: the inner face is the bone's y = 0 plane.
    k.bone = 8 + i;
    k.box('steel', [0.05, 0.008, 0.024, 0.095, s * 0.004, 0, 0.0015]);
    k.box('graphite', [0.012, 0.011, 0.03, 0.072, s * 0.0055, 0, 0.002]);
  });
  k.bone = 10; // Press head: its origin is the underside of the cowl it holds.
  k.box('graphite', [0.06, 0.05, 0.012, 0, 0, 0.081]);
  k.cyl('steel', ['z', 0.008, 0.34, 0, 0, 0.257, 10]);
  for (const s of SIDES)
    for (const t of SIDES) k.cyl('rubber', ['z', 0.007, 0.003, s * 0.02, t * 0.015, 0.0735, 8]);
  k.bone = 11; // Extractor fan, turning about y.
  k.cyl('graphite', ['y', 0.016, 0.014, 0, 0, 0, 12]);
  for (let i = 0; i < 6; i++) {
    k.frame.makeRotationY((i * Math.PI) / 3).multiply(new Matrix4().makeRotationX(0.5));
    k.box('steel', [0.046, 0.003, 0.022, 0.038, 0, 0, 0]);
  }
}
function buildCart(k: Kit): void {
  // Origin: rail head, cart centre.
  k.box('graphite', [0.092, 0.052, 0.014, 0, 0, 0.02]);
  k.box('steel', [0.05, 0.04, 0.008, 0, 0, 0.03, 0]);
  k.box('shell', [0.1, 0.09, 0.012, 0, 0, 0.039]);
  k.box('glass', [0.002, 0.02, 0.006, 0.0465, 0, 0.02, 0]);
  for (const s of SIDES) {
    k.box('amber', [0.003, 0.05, 0.005, s * 0.0505, 0, 0.038, 0]);
    k.box('graphite', [0.06, 0.002, 0.008, 0, s * 0.0455, 0.039, 0]);
    k.cyl('steel', ['y', 0.003, 0.06, s * 0.032, 0, WHEEL_RADIUS, 6]);
  }
}
function buildWheel(k: Kit): void {
  k.cyl('rubber', ['y', WHEEL_RADIUS, 0.01, 0, 0, 0, 12]);
  k.cyl('steel', ['y', 0.006, 0.011, 0, 0, 0, 6]);
  k.box('graphite', [0.015, 0.0116, 0.003, 0, 0, 0, 0]);
}
function buildComponent(k: Kit): void {
  // Origin: centre of the underside.
  k.box('steel', [0.066, 0.056, 0.012, 0, 0, 0.006, 0.002]);
  k.box('graphite', [0.056, 0.044, 0.03, 0, 0, 0.027]);
  k.cyl('copper', ['z', 0.014, 0.01, 0, 0, 0.047, 12]);
  for (const s of SIDES)
    for (let i = 0; i < 4; i++)
      k.box('steel', [0.004, 0.003, 0.022, -0.018 + i * 0.012, s * 0.0235, 0.027, 0]);
}
function buildCowl(k: Kit): void {
  // Hollow, so that it slides over the component without crossing it.
  k.box('shell', [0.084, 0.074, 0.012, 0, 0, 0.066, 0.004]);
  for (const s of SIDES) {
    k.box(
      'shell',
      [0.084, 0.004, 0.062, 0, s * 0.035, 0.031, 0.001],
      [0.004, 0.066, 0.062, s * 0.04, 0, 0.031, 0.001],
    );
    k.box('graphite', [0.05, 0.0015, 0.01, 0, s * 0.0375, 0.04, 0]);
    k.box('amber', [0.002, 0.05, 0.003, s * 0.0425, 0, 0.05, 0]);
  }
}

interface Arm {
  turret: Bone;
  upper: Bone;
  forearm: Bone;
  tool: Bone;
  length: number;
}
/** Elbow-up inverse kinematics; (radius, height) is the tool tip in the turret's vertical plane. */
function poseArm(arm: Arm, yaw: number, radius: number, height: number, pitch: number): void {
  const x = radius - arm.length * Math.cos(pitch),
    z = height - arm.length * Math.sin(pitch) - SHOULDER_Z;
  const reach = clamp(Math.sqrt(x * x + z * z), UPPER - FOREARM + 1e-4, UPPER + FOREARM - 1e-4);
  const rise =
    Math.atan2(z, x) +
    Math.acos((UPPER * UPPER + reach * reach - FOREARM * FOREARM) / (2 * UPPER * reach));
  const fall = Math.atan2(z - UPPER * Math.sin(rise), x - UPPER * Math.cos(rise));
  arm.turret.rotation.z = yaw;
  arm.upper.rotation.y = -rise;
  arm.forearm.rotation.y = rise - fall;
  arm.tool.rotation.y = fall - pitch;
}

export function createAssemblerLine(seed: number): AssemblerLine {
  const random = seededRandom(seed);
  const group = new Group();
  group.name = 'assembler-line';

  // One texel per finish: green is roughness, blue is metalness, as three.js samples them.
  const texels = new Uint8Array(PALETTE_SIZE * 4).fill(255);
  for (const { slot, roughness, metalness } of Object.values(FINISHES)) {
    texels[slot * 4 + 1] = Math.round(roughness * 255);
    texels[slot * 4 + 2] = Math.round(metalness * 255);
  }
  const palette = new DataTexture(texels, PALETTE_SIZE, 1);
  palette.needsUpdate = true;
  // Static, skinned and instanced meshes need distinct shader programs. Separate materials spare
  // the renderer a program switch, and its allocations, on every frame.
  const surface = (name: string): MeshStandardMaterial =>
    new MeshStandardMaterial({
      name,
      vertexColors: true,
      roughness: 1,
      metalness: 1,
      roughnessMap: palette,
      metalnessMap: palette,
    });
  const fixedMaterial = surface('assembler-fixed'),
    riggedMaterial = surface('assembler-rigged'),
    pooledMaterial = surface('assembler-pooled');
  const glowMaterial = new MeshBasicMaterial({ name: 'assembler-glow' });

  const author = (build: (k: Kit) => void, skinned = false): BufferGeometry => {
    const kit = new Kit(random);
    build(kit);
    return kit.build(skinned);
  };
  const adopt = (mesh: Mesh, name: string): void => {
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = mesh.material !== glowMaterial;
    group.add(mesh);
  };
  // Fixed motion envelope: culling stays right without recomputing bounds as parts move.
  const envelope = new Box3(new Vector3(-0.5, -0.5, 0), new Vector3(0.5, 0.5, 1.05));
  const enclose = (mesh: InstancedMesh | SkinnedMesh): void => {
    mesh.boundingBox = envelope.clone();
    mesh.boundingSphere = envelope.getBoundingSphere(new Sphere());
  };
  const pool = (
    name: string,
    geometry: BufferGeometry,
    material: Material,
    count: number,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    enclose(mesh);
    adopt(mesh, name);
    return mesh;
  };
  const structure = new Mesh(
    author((k) => {
      buildConveyor(k);
      buildStations(k);
      buildUtilities(k, random);
    }),
    fixedMaterial,
  );
  adopt(structure, 'structure');
  const carts = pool('carts', author(buildCart), pooledMaterial, CARTS);
  const wheels = pool('wheels', author(buildWheel), pooledMaterial, CARTS * WHEELS);
  const components = pool('components', author(buildComponent), pooledMaterial, CARTS);
  const cowls = pool('cowls', author(buildCowl), pooledMaterial, CARTS);
  const glow = pool('glow', new IcosahedronGeometry(1, 1), glowMaterial, GLOW_BEACONS + BEACONS.length);
  const pools = [carts, wheels, components, cowls, glow];

  // Creation order matches the bone numbers used in buildMechanism.
  const bones: Bone[] = [];
  const bone = (name: string, parent: Object3D, x: number, y: number, z: number): Bone => {
    const joint = new Bone();
    joint.name = name;
    joint.position.set(x, y, z);
    parent.add(joint);
    bones.push(joint);
    return joint;
  };
  const makeArm = (tag: string, x: number, length: number): Arm => {
    const turret = bone(`turret-${tag}`, group, x, ARM_Y, TURRET_Z);
    const upper = bone(`upper-${tag}`, turret, 0, 0, SHOULDER_Z - TURRET_Z);
    const forearm = bone(`forearm-${tag}`, upper, UPPER, 0, 0);
    return { turret, upper, forearm, tool: bone(`tool-${tag}`, forearm, FOREARM, 0, 0), length };
  };
  const armA = makeArm('a', ARM_A_X, GRIP_TOOL),
    armB = makeArm('b', ARM_B_X, TORCH_TOOL);
  const jawLeft = bone('jaw-left', armA.tool, 0, -JAW_OPEN, 0),
    jawRight = bone('jaw-right', armA.tool, 0, JAW_OPEN, 0);
  const press = bone('press-head', group, PRESS_X, LINE_Y, HEAD_UP);
  const fan = bone('fan', group, 0.38, 0.217, 0.27);
  const mechanism = new SkinnedMesh(author(buildMechanism, true), riggedMaterial);
  // Identity inverses: every rigid part is authored directly in the space of its bone.
  const skeleton = new Skeleton(
    bones,
    bones.map(() => new Matrix4()),
  );
  mechanism.bind(skeleton, new Matrix4());
  enclose(mechanism);
  adopt(mechanism, 'mechanism');

  const matrix = new Matrix4(),
    color = new Color(); // Scratch objects: posing allocates nothing.
  const setPart = (mesh: InstancedMesh, index: number, x: number, y: number, z: number, yaw = 0): void => {
    mesh.setMatrixAt(index, matrix.makeRotationZ(yaw).setPosition(x, y, z));
  };
  const setGlow = (index: number, x: number, y: number, z: number, long: number, thick: number): void => {
    glow.setMatrixAt(index, matrix.makeScale(long, thick, thick).setPosition(x, y, z));
  };
  glow.setColorAt(0, color.setRGB(0.82, 0.92, 1));
  BEACONS.forEach(({ x, y, z }, i) => setGlow(GLOW_BEACONS + i, x, y, z, 0.007, 0.007));

  let line = 0; // In cycles, modulo one full lap of the carts. Whole numbers are park positions.
  let ambient = 0; // Clock of the secondary motion, in seconds.
  let last: number | null = null;
  let wasRunning = false,
    wasReduced = false,
    disposed = false;

  /** The whole pose is a pure function of line, ambient and its arguments: frame rate is irrelevant. */
  const pose = (running: boolean, reduced: boolean): void => {
    const cycle = Math.floor(line),
      u = line - cycle;
    // Arm A: dip to pick, swing around its base, dip to place, return.
    const swing = ramp(u, 0.22, 0.46) - ramp(u, 0.7, 0.96);
    const pickDip = ramp(u, 0, 0.1) - ramp(u, 0.14, 0.22),
      placeDip = ramp(u, 0.46, 0.55) - ramp(u, 0.6, 0.69);
    const yaw = lerp(PICK_YAW, PLACE_YAW, swing);
    const radius = lerp(PICK_RADIUS, PLACE_RADIUS, swing) - 0.055 * Math.sin(Math.PI * swing);
    const gripZ = HOVER_Z - pickDip * (HOVER_Z - FEED_Z - GRASP) - placeDip * (HOVER_Z - DECK_Z - GRASP);
    poseArm(armA, yaw, radius, gripZ, -Math.PI / 2);
    jawRight.position.y = lerp(JAW_OPEN, JAW_CLOSED, ramp(u, 0.1, 0.135) - ramp(u, 0.56, 0.6));
    jawLeft.position.y = -jawRight.position.y;

    // Arm B: approach, slide along the torch axis to contact, run the seam, withdraw the same way.
    const near = ramp(u, 0.24, 0.36) - ramp(u, 0.68, 0.8),
      seam = ramp(u, 0.43, 0.61);
    const back = STANDOFF * (1 - ramp(u, 0.36, 0.42) + ramp(u, 0.62, 0.68));
    const tipX = SEAM_HALF * (2 * (seam - ramp(u, 0.7, 0.82)) - 1);
    const tipY = lerp(-0.13, SEAM_Y + back * Math.cos(TORCH_PITCH), near),
      depth = tipY - ARM_Y;
    const tipZ = lerp(0.4, SEAM_Z - back * Math.sin(TORCH_PITCH), near);
    poseArm(armB, Math.atan2(depth, tipX), Math.sqrt(tipX * tipX + depth * depth), tipZ, TORCH_PITCH);
    // The shimmer only varies size, at 2.5 Hz: it stays under the three-flashes-per-second limit.
    const shimmer = reduced ? 1 : 1 + 0.12 * Math.sin(ambient * 5 * Math.PI);
    const arc = u >= ASSEMBLER_BEATS.weldStart && u < ASSEMBLER_BEATS.weldEnd ? 0.006 * shimmer : 0;
    setGlow(0, ARM_B_X + tipX, tipY, tipZ, arc, arc);

    const headZ = lerp(HEAD_UP, DECK_Z, ramp(u, 0.3, 0.54) - ramp(u, 0.6, 0.82));
    press.position.z = headZ;
    fan.rotation.y = (ambient * 0.7 * 2 * Math.PI) % (2 * Math.PI);
    const travel = ramp(u, 0, ASSEMBLER_BEATS.transferEnd);
    for (let i = 0; i < CARTS; i++) {
      const leg = (cycle + i) % CARTS; // 0 to arm A, 1 to arm B, 2 to the press, 3 to the exit.
      const x = ENTRY_X + PITCH * (leg + travel);
      setPart(carts, i, x, LINE_Y, RAIL_Z);
      for (let w = 0; w < WHEELS; w++) {
        matrix.makeRotationY(x / WHEEL_RADIUS); // Rolling without slipping.
        matrix.setPosition(
          x + (w < 2 ? -0.032 : 0.032),
          LINE_Y + (w % 2 === 0 ? -0.034 : 0.034),
          RAIL_Z + WHEEL_RADIUS,
        );
        wheels.setMatrixAt(i * WHEELS + w, matrix);
      }
      if (leg === 0 && u < ASSEMBLER_BEATS.grip) {
        setPart(components, i, PICK_X, PICK_Y, FEED_Z, PICK_YAW + Math.PI / 2);
      } else if (leg === 0 && u < ASSEMBLER_BEATS.release) {
        setPart(
          components,
          i,
          ARM_A_X + radius * Math.cos(yaw),
          ARM_Y + radius * Math.sin(yaw),
          gripZ - GRASP,
          yaw + Math.PI / 2,
        );
      } else if (leg === 3 && u >= 0.3) {
        // Its cart is concealed in the exit: reuse it as the next part sliding out of the hopper.
        const slide = FEED_SLIDE * (1 - ramp(u, 0.5, 0.7));
        setPart(
          components,
          i,
          PICK_X + slide * Math.sin(PICK_YAW),
          PICK_Y - slide * Math.cos(PICK_YAW),
          FEED_Z,
          PICK_YAW + Math.PI / 2,
        );
      } else setPart(components, i, x, LINE_Y, DECK_Z);

      if (leg === 3 || (leg === 2 && u >= ASSEMBLER_BEATS.cowlSeated))
        setPart(cowls, i, x, LINE_Y, DECK_Z);
      else if (leg === 2 || (leg === 1 && u >= 0.85)) setPart(cowls, i, PRESS_X, LINE_Y, headZ);
      else cowls.setMatrixAt(i, matrix.makeScale(0, 0, 0).setPosition(PRESS_X, LINE_Y, HEAD_UP)); // Not loaded yet.

      const bead = leg === 2 ? 1 : leg === 1 ? seam : 0,
        heat = leg === 1 ? 1 - ramp(u, ASSEMBLER_BEATS.weldEnd, 0.98) : 0;
      setGlow(
        GLOW_BEADS + i,
        x + SEAM_HALF * (bead - 1),
        LINE_Y + 0.0295,
        DECK_Z + 0.0015,
        SEAM_HALF * bead,
        bead > 0 ? 0.0025 : 0,
      );
      glow.setColorAt(
        GLOW_BEADS + i,
        color.setRGB(lerp(0.16, 1, heat), lerp(0.16, 0.5, heat), lerp(0.17, 0.14, heat)),
      );
    }
    const pulse = reduced ? 1 : 0.82 + 0.18 * Math.cos(ambient * Math.PI);
    for (let i = 0; i < BEACONS.length; i++) {
      const beacon = BEACONS[i];
      const level = beacon && running && u >= beacon.from && u < beacon.to ? pulse : 0.3;
      glow.setColorAt(GLOW_BEACONS + i, color.setRGB(level, 0.42 * level, 0.04 * level));
    }
    for (let i = 0; i < pools.length; i++) {
      const mesh = pools[i];
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
    if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
  };
  pose(false, false);

  const owned: readonly { dispose(): unknown }[] = [
    structure.geometry,
    mechanism.geometry,
    ...pools.map((mesh) => mesh.geometry),
    ...pools,
    fixedMaterial,
    riggedMaterial,
    pooledMaterial,
    glowMaterial,
    palette,
    skeleton,
  ];
  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const drive = Number.isFinite(activity) ? clamp(activity, 0, 1) : 0;
      const oldLine = line,
        oldAmbient = ambient;
      let elapsed = 0;
      if (Number.isFinite(seconds)) {
        if (last !== null) elapsed = clamp(seconds - last, 0, MAX_STEP);
        last = seconds;
      }
      const stop = Math.ceil(line - 1e-9);
      if (drive > 0) line += (elapsed * drive) / ASSEMBLER_CYCLE_SECONDS;
      else line = reduced ? stop : Math.min(stop, line + (elapsed * PARK_RATE) / ASSEMBLER_CYCLE_SECONDS);
      const running = drive > 0 || line !== stop;
      if (!reduced && running) ambient = (ambient + elapsed * (drive || PARK_RATE)) % AMBIENT_LOOP;
      line %= CARTS;
      // A parked line costs neither matrix work nor buffer uploads.
      if (line === oldLine && ambient === oldAmbient && running === wasRunning && reduced === wasReduced)
        return;
      wasRunning = running;
      wasReduced = reduced;
      pose(running, reduced);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      for (const resource of owned) resource.dispose();
    },
  };
}
