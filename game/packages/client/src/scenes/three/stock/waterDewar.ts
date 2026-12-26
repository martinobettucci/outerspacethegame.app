/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * Drinking-water stock: a caged, insulated dewar with a sight column.
 *
 * LOCAL AXES (units are those of the parent group)
 *   +Y up, ground at y = 0, top of the stacking hooks at y = 1.07.
 *   +Z front: the inspection column. Width (X) and depth (Z) are 0.90, centred.
 *   Units stack vertically every WATER_DEWAR_STACK_PITCH: the hooks of the lower
 *   one enter the hollow feet of the upper one.
 *
 * INTEGRATION
 *   const dewar = waterDewar(colonySeed);
 *   parent.add(dewar.group);                         // place/scale/rotate the group freely
 *   dewar.tick(clockSeconds, stock / capacity, flow, prefersReducedMotion);
 *   parent.remove(dewar.group); dewar.dispose();
 *
 * STATUS INPUTS of tick()
 *   seconds   ABSOLUTE scene clock in seconds, not a frame delta. The first call only
 *             sets the origin. A clock running backwards re-bases without moving anything.
 *   fill      0..1, share of the capacity. Out of range is clamped; a non-finite value
 *             keeps the last valid level instead of announcing an empty tank.
 *   activity  0..1, water being drawn or delivered. Non-finite counts as 0.
 *   reduced   true gives a still pose that depends on fill and activity only.
 *
 * OWNERSHIP
 *   Every geometry, material and buffer is created here, once, and belongs to this
 *   instance. dispose() frees exactly those and takes the meshes out of `group`. The
 *   group's transform, its parent and anything the host added to it stay untouched.
 *
 * RENDERING
 *   Nine draws, bubbles included. Everything is opaque except the front half of the
 *   sight tube: one convex, front-facing layer that does not write depth. Nothing
 *   transparent ever has to be sorted inside the prop. Bubbles are opaque too; they
 *   ride at the surface of the water, against the tube.
 *
 * ACCESSIBILITY
 *   The level reads by position against raised marks at every quarter, not by hue
 *   alone. The canvas is silent to assistive technology: the host must also provide
 *   the stock as text.
 */
import {
  Box3,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Sphere,
  SphereGeometry,
  Vector3,
} from 'three';

export interface WaterDewar {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Vertical distance between two stacked units, in local units. */
export const WATER_DEWAR_STACK_PITCH = 0.95;

type Vec3 = readonly [number, number, number];
/** One point of a swept section: height, then distance from the path. */
type SectionPoint = readonly [y: number, reach: number];
interface PathPoint {
  readonly x: number;
  readonly z: number;
  readonly nx: number;
  readonly nz: number;
}
interface Paint {
  readonly base: Color;
  readonly worn: Color;
  /** Brightness variation from one face to the next. */
  readonly jitter: number;
  /** Probability that a piece of chamfered edge is worn. */
  readonly chips: number;
  /** Probability that a piece of swept flat is scuffed. */
  readonly scuffs: number;
}

const QUARTER = Math.PI / 2;
const SIGNS = [-1, 1] as const;

// --- Sight column -----------------------------------------------------------
const COLUMN_Z = 0.36;
const GLASS_RADIUS = 0.0815;
const GLASS_CLEARANCE = 0.079;
const WATER_RADIUS = 0.07;
const LEVEL_EMPTY = 0.18;
const LEVEL_SPAN = 0.6;
/** The water body starts inside the lower collar and stops just under the meniscus. */
const BODY_FOOT = 0.178;
const BODY_GAP = 0.008;
const WET = 1e-4;

// --- Motion -----------------------------------------------------------------
const LEVEL_TIME = 0.9;
const FLOW_TIME = 0.6;
const SETTLED = 1e-4;
const MAX_ELAPSED = 3600;
const MAX_TILT = 0.045;
const MAX_BOB = 0.0015;
const BUBBLE_COUNT = 18;
const INLET = LEVEL_EMPTY + 0.012;
const MIN_DEPTH = 0.02;
const LAUNCH_TIME = 0.12;
const SWELL_TIME = 0.2;

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

/** Exact exponential easing: splitting the elapsed time changes nothing. */
function approach(from: number, to: number, ratio: number): number {
  if (ratio <= 0) return from;
  const next = to + (from - to) * Math.exp(-ratio);
  return Math.abs(to - next) < SETTLED ? to : next;
}

/** mulberry32. Fractional seeds stay distinct; non-finite ones fall back to zero. */
function seededRandom(seed: number): () => number {
  const safe = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(safe);
  let state = (Math.imul(whole >>> 0, 0x9e3779b1) ^ Math.floor((safe - whole) * 4294967296)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Solid construction (runs once, in the factory) --------------------------

/** Accumulates convex faces into a single indexed geometry. */
class SolidBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly scratch = new Vector3();
  private readonly random: () => number;
  private matrix = new Matrix4();
  paint: Paint;

  constructor(random: () => number, paint: Paint) {
    this.random = random;
    this.paint = paint;
  }

  /** Rigid transform applied to the parts that follow. */
  at(matrix: Matrix4): this {
    this.matrix = matrix;
    return this;
  }

  flatTint(): Color {
    return this.paint.base.clone().multiplyScalar(1 + (this.random() - 0.5) * this.paint.jitter);
  }

  edgeTint(): Color {
    return this.random() < this.paint.chips ? this.wornTint() : this.flatTint();
  }

  /** A swept cell keeps the tint of its strip unless it is scuffed. */
  cellTint(strip: Color): Color {
    return this.paint.scuffs > 0 && this.random() < this.paint.scuffs ? this.wornTint() : strip;
  }

  private wornTint(): Color {
    return this.flatTint().lerp(this.paint.worn, 0.35 + 0.65 * this.random());
  }

  /**
   * Adds a convex polygon. The winding follows the normals supplied, so callers do not
   * have to care about the order of the points. Zero-area polygons are dropped.
   */
  polygon(points: readonly Vec3[], normals: readonly Vec3[], tint: Color): void {
    let ax = 0;
    let ay = 0;
    let az = 0;
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length] ?? p;
      ax += (p[1] - q[1]) * (p[2] + q[2]);
      ay += (p[2] - q[2]) * (p[0] + q[0]);
      az += (p[0] - q[0]) * (p[1] + q[1]);
    });
    if (Math.hypot(ax, ay, az) < 1e-12) return;

    let facing = 0;
    const first = this.positions.length / 3;
    const fallback: Vec3 = normals[0] ?? [0, 1, 0];
    points.forEach((p, i) => {
      const n = normals[i] ?? fallback;
      facing += n[0] * ax + n[1] * ay + n[2] * az;
      this.scratch.set(p[0], p[1], p[2]).applyMatrix4(this.matrix);
      this.positions.push(this.scratch.x, this.scratch.y, this.scratch.z);
      this.scratch.set(n[0], n[1], n[2]).transformDirection(this.matrix);
      this.normals.push(this.scratch.x, this.scratch.y, this.scratch.z);
      this.colors.push(tint.r, tint.g, tint.b);
    });
    for (let i = 1; i < points.length - 1; i += 1) {
      if (facing >= 0) this.indices.push(first, first + i, first + i + 1);
      else this.indices.push(first, first + i + 1, first + i);
    }
  }

  build(coloured: boolean): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    if (coloured) geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Box centred on the origin with all twelve edges and eight corners cut. */
function addBlock(solid: SolidBuilder, w: number, h: number, d: number, cut: number): void {
  /** Corner of the face perpendicular to `axis`, in the octant given by `s`. */
  const corner = (axis: number, s: Vec3): Vec3 => [
    s[0] * (w / 2 - (axis === 0 ? 0 : cut)),
    s[1] * (h / 2 - (axis === 1 ? 0 : cut)),
    s[2] * (d / 2 - (axis === 2 ? 0 : cut)),
  ];
  const octant = (a: number, sa: number, b: number, sb: number, c: number, sc: number): Vec3 => {
    const s: [number, number, number] = [0, 0, 0];
    s[a] = sa;
    s[b] = sb;
    s[c] = sc;
    return s;
  };

  for (let a = 0; a < 3; a += 1) {
    const b = (a + 1) % 3;
    const c = (a + 2) % 3;
    for (const sa of SIGNS) {
      solid.polygon(
        [
          corner(a, octant(a, sa, b, -1, c, -1)),
          corner(a, octant(a, sa, b, 1, c, -1)),
          corner(a, octant(a, sa, b, 1, c, 1)),
          corner(a, octant(a, sa, b, -1, c, 1)),
        ],
        [octant(a, sa, b, 0, c, 0)],
        solid.flatTint(),
      );
      for (const sb of SIGNS) {
        const low = octant(a, sa, b, sb, c, -1);
        const high = octant(a, sa, b, sb, c, 1);
        solid.polygon(
          [corner(a, low), corner(a, high), corner(b, high), corner(b, low)],
          [octant(a, sa * Math.SQRT1_2, b, sb * Math.SQRT1_2, c, 0)],
          solid.edgeTint(),
        );
      }
    }
  }
  const diagonal = 1 / Math.sqrt(3);
  for (const sx of SIGNS) {
    for (const sy of SIGNS) {
      for (const sz of SIGNS) {
        const s: Vec3 = [sx, sy, sz];
        solid.polygon(
          [corner(0, s), corner(1, s), corner(2, s)],
          [[sx * diagonal, sy * diagonal, sz * diagonal]],
          solid.edgeTint(),
        );
      }
    }
  }
}

/** Points turning from +X towards +Z around (x, z), carrying their outward normals. */
function arc(x: number, z: number, from: number, to: number, segments: number): PathPoint[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / segments;
    return { x, z, nx: Math.cos(angle), nz: Math.sin(angle) };
  });
}

function squareCorner(core: number, quadrant: number, segments: number): PathPoint[] {
  const q = quadrant % 4;
  const x = q === 0 || q === 3 ? core : -core;
  const z = q < 2 ? core : -core;
  return arc(x, z, q * QUARTER, (q + 1) * QUARTER, segments);
}

/** Closed path: a square of half-size `core` that sections round off by their reach. */
function squarePath(core: number, segments: number): PathPoint[] {
  return [0, 1, 2, 3].flatMap((q) => squareCorner(core, q, segments));
}

/** The same square, left open at the front between x = -gap and x = +gap. */
function openSquarePath(core: number, gap: number, segments: number): PathPoint[] {
  return [
    { x: -gap, z: core, nx: 0, nz: 1 },
    ...[1, 2, 3, 4].flatMap((q) => squareCorner(core, q, segments)),
    { x: gap, z: core, nx: 0, nz: 1 },
  ];
}

/** Handle outline in the XZ plane, Z being "up"; straight runs are cut so scuffs stay local. */
function archPath(core: number, foot: number, shoulder: number): PathPoint[] {
  const path: PathPoint[] = [];
  for (const t of [0, 0.4, 0.7]) {
    path.push({ x: core, z: foot + (shoulder - foot) * t, nx: 1, nz: 0 });
  }
  path.push(...arc(core, shoulder, 0, QUARTER, 5));
  for (const t of [0.15, 0.28, 0.42, 0.5, 0.63, 0.74, 0.9]) {
    path.push({ x: core * (1 - 2 * t), z: shoulder, nx: 0, nz: 1 });
  }
  path.push(...arc(-core, shoulder, QUARTER, Math.PI, 5));
  for (const t of [0.7, 0.4, 0]) {
    path.push({ x: -core, z: foot + (shoulder - foot) * t, nx: -1, nz: 0 });
  }
  return path;
}

/** Rectangular section with cut corners, in the order addSweep() expects. */
function barSection(
  inner: number,
  outer: number,
  bottom: number,
  top: number,
  cut: number,
): SectionPoint[] {
  return [
    [bottom + cut, outer],
    [top - cut, outer],
    [top, outer - cut],
    [top, inner + cut],
    [top - cut, inner],
    [bottom + cut, inner],
    [bottom, inner + cut],
    [bottom, outer - cut],
  ];
}

/**
 * Sweeps a section along a path. The section is read with its outside going up; steps
 * and recesses follow from the sign of each segment. Shading is smooth along the path
 * and crisp across the section.
 *   'loft'  closed path, open section, both ends capped (tanks, caps, bolts)
 *   'shell' any path, open section, nothing capped (tube walls)
 *   'ring'  closed path, closed section (hollow feet)
 *   'bar'   open path, closed convex section, both ends capped (bands, handles)
 */
function addSweep(
  solid: SolidBuilder,
  path: readonly PathPoint[],
  section: readonly SectionPoint[],
  kind: 'loft' | 'shell' | 'ring' | 'bar',
  closedPath = kind === 'loft' || kind === 'ring',
): void {
  const place = (p: PathPoint, s: SectionPoint): Vec3 => [p.x + p.nx * s[1], s[0], p.z + p.nz * s[1]];
  const closedSection = kind === 'ring' || kind === 'bar';

  section.forEach((from, j) => {
    const to = section[j + 1] ?? (closedSection ? section[0] : undefined);
    if (to === undefined) return;
    const rise = to[0] - from[0];
    const spread = to[1] - from[1];
    const length = Math.hypot(rise, spread);
    if (length === 0) return;
    const out = rise / length;
    const up = -spread / length;
    const isEdge = Math.abs(rise) > 1e-9 && Math.abs(spread) > 1e-9;
    const strip = solid.flatTint();
    path.forEach((a, i) => {
      const b = path[i + 1] ?? (closedPath ? path[0] : undefined);
      if (b === undefined) return;
      const na: Vec3 = [a.nx * out, up, a.nz * out];
      const nb: Vec3 = [b.nx * out, up, b.nz * out];
      solid.polygon(
        [place(a, from), place(b, from), place(b, to), place(a, to)],
        [na, nb, nb, na],
        isEdge ? solid.edgeTint() : solid.cellTint(strip),
      );
    });
  });

  const start = path[0];
  const end = path[path.length - 1];
  const bottom = section[0];
  const top = section[section.length - 1];
  if (start === undefined || end === undefined || bottom === undefined || top === undefined) return;
  if (kind === 'loft') {
    solid.polygon(path.map((p) => place(p, bottom)), [[0, -1, 0]], solid.flatTint());
    solid.polygon(path.map((p) => place(p, top)), [[0, 1, 0]], solid.flatTint());
  } else if (kind === 'bar') {
    solid.polygon(section.map((s) => place(start, s)), [[start.nz, 0, -start.nx]], solid.flatTint());
    solid.polygon(section.map((s) => place(end, s)), [[-end.nz, 0, end.nx]], solid.flatTint());
  }
}

function pose(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 {
  return new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z);
}

/** The same placement, repeated on another side of the cube. */
function turned(quarter: number, local: Matrix4): Matrix4 {
  return new Matrix4().makeRotationY(quarter * QUARTER).multiply(local);
}

function paint(base: number, worn: number, jitter: number, chips: number, scuffs = 0): Paint {
  return { base: new Color(base), worn: new Color(worn), jitter, chips, scuffs };
}

interface StaticSolids {
  readonly cage: BufferGeometry;
  readonly insulation: BufferGeometry;
  readonly steel: BufferGeometry;
  readonly ceramic: BufferGeometry;
  readonly seals: BufferGeometry;
}

function buildStaticSolids(random: () => number): StaticSolids {
  const cage = new SolidBuilder(random, paint(0x8c8f93, 0xd0d2d2, 0.1, 0.45));
  const insulation = new SolidBuilder(random, paint(0x142c57, 0x142c57, 0.04, 0));
  const steel = new SolidBuilder(random, paint(0xaab3bb, 0xe9edf0, 0.08, 0.35));
  const ceramic = new SolidBuilder(random, paint(0xf0ede4, 0x8f887c, 0.05, 0.4, 0.14));
  const seals = new SolidBuilder(random, paint(0x12161b, 0x2a3036, 0.1, 0.2));
  const round = squarePath(0, 7);

  // Titanium cage: hollow feet, posts, corner nodes, ring beams and corner gussets.
  const foot = squarePath(0.045, 3);
  const footSection = barSection(0, 0.025, 0, 0.13, 0.006);
  for (let k = 0; k < 4; k += 1) {
    cage.at(turned(k, pose(0.38, 0, 0.38)));
    addSweep(cage, foot, footSection, 'ring');
    cage.at(turned(k, pose(0.38, 0.4875, 0.38)));
    addBlock(cage, 0.1, 0.725, 0.1, 0.02);
    cage.at(turned(k, pose(0.38, 0.885, 0.38)));
    addBlock(cage, 0.14, 0.13, 0.14, 0.018);
    for (const y of [0.09, 0.88]) {
      cage.at(turned(k, pose(0, y, 0.395)));
      addBlock(cage, 0.66, 0.08, 0.07, 0.014);
    }
    for (const side of SIGNS) {
      cage.at(turned(k, pose(side * 0.295, 0.805, 0.395, 0, 0, (-side * Math.PI) / 4)));
      addBlock(cage, 0.15, 0.045, 0.06, 0.01);
      cage.at(turned(k, pose(side * 0.295, 0.165, 0.395, 0, 0, (side * Math.PI) / 4)));
      addBlock(cage, 0.15, 0.045, 0.06, 0.01);
    }
  }

  // Reservoir: a dark core, then three quilted jackets parted by the bands and the column.
  insulation.at(new Matrix4());
  addSweep(insulation, squarePath(0.14, 7), [[0.1, 0.14], [0.13, 0.2], [0.83, 0.2], [0.86, 0.17]], 'loft');
  insulation.paint = paint(0x1f56ab, 0x86a9da, 0.07, 0.12);
  const wrap = openSquarePath(0.16, 0.11, 7);
  for (const [bottom, top] of [[0.16, 0.343], [0.393, 0.577], [0.627, 0.81]] as const) {
    addSweep(insulation, wrap, barSection(0.175, 0.235, bottom, top, 0.022), 'bar');
  }

  // Steel retention bands, clamped on either side of the column.
  for (const y of [0.368, 0.602]) {
    steel.at(new Matrix4());
    addSweep(steel, wrap, barSection(0.22, 0.25, y - 0.02, y + 0.02, 0.005), 'bar');
    for (const side of SIGNS) {
      steel.at(pose(side * 0.145, y, 0.412));
      addBlock(steel, 0.05, 0.052, 0.02, 0.005);
      steel.at(pose(side * 0.145, y, 0.418, QUARTER));
      addSweep(steel, squarePath(0, 3), [[0, 0.013], [0.01, 0.013], [0.014, 0.009]], 'loft');
    }
  }

  // Column: rails, dark liner, end collars and quarter marks.
  for (const side of SIGNS) {
    steel.at(pose(side * 0.104, 0.485, 0.375));
    addBlock(steel, 0.022, 0.65, 0.09, 0.005);
    for (const mark of [0, 0.25, 0.5, 0.75, 1]) {
      ceramic.at(pose(side * 0.104, LEVEL_EMPTY + LEVEL_SPAN * mark, 0.421));
      addBlock(ceramic, 0.018, mark === 0.5 ? 0.018 : 0.01, 0.008, 0.002);
    }
  }
  seals.at(pose(0, 0.485, 0.343));
  addBlock(seals, 0.19, 0.65, 0.014, 0.002);
  steel.at(pose(0, 0, COLUMN_Z));
  addSweep(steel, round, [[0.125, 0.088], [0.17, 0.088], [0.178, 0.08]], 'loft');
  addSweep(steel, round, [[0.792, 0.08], [0.8, 0.088], [0.85, 0.088]], 'loft');

  // Main cap: two steps up, then a recess holding a grip bar.
  steel.at(new Matrix4());
  addSweep(
    steel,
    round,
    [
      [0.85, 0.23], [0.892, 0.23], [0.9, 0.222], [0.9, 0.195], [0.928, 0.195], [0.935, 0.188],
      [0.935, 0.16], [0.959, 0.16], [0.965, 0.154], [0.965, 0.125], [0.925, 0.125],
    ],
    'loft',
  );
  seals.at(new Matrix4());
  addSweep(seals, round, [[0.92, 0.124], [0.931, 0.124]], 'loft');
  cage.at(pose(0, 0.944, 0));
  addBlock(cage, 0.2, 0.03, 0.045, 0.007);

  // Smaller caps on the same principle: right, rear and left.
  for (const k of [0, 1, 2]) {
    const outward = turned(k, pose(0.395, 0.485, 0, 0, 0, -QUARTER));
    steel.at(outward);
    addSweep(
      steel,
      round,
      [
        [-0.03, 0.088], [0.014, 0.088], [0.018, 0.084], [0.018, 0.072], [0.034, 0.072],
        [0.04, 0.066], [0.04, 0.05], [0.01, 0.05],
      ],
      'loft',
    );
    seals.at(outward);
    addSweep(seals, round, [[0.006, 0.049], [0.014, 0.049]], 'loft');
    cage.at(turned(k, pose(0.419, 0.485, 0, 0, 0, -QUARTER)));
    addBlock(cage, 0.084, 0.024, 0.022, 0.005);
  }

  // Ceramic handles, standing on titanium shoes on the tank's shoulders.
  const arch = archPath(0.13, 0.845, 0.98);
  const grip = barSection(0.018, 0.06, -0.026, 0.026, 0.011);
  for (const side of SIGNS) {
    ceramic.at(
      new Matrix4()
        .makeBasis(new Vector3(0, 0, 1), new Vector3(1, 0, 0), new Vector3(0, 1, 0))
        .setPosition(side * 0.285, 0, 0),
    );
    addSweep(ceramic, arch, grip, 'bar');
    for (const end of SIGNS) {
      cage.at(pose(side * 0.285, 0.865, end * 0.169));
      addBlock(cage, 0.07, 0.04, 0.07, 0.008);
    }
  }

  // Stacking hooks, all turning the same way: shank, beak and downturned tip.
  for (let k = 0; k < 4; k += 1) {
    steel.at(turned(k, pose(0.357, 1, 0.38)));
    addBlock(steel, 0.03, 0.12, 0.05, 0.005);
    steel.at(turned(k, pose(0.38, 1.0525, 0.38)));
    addBlock(steel, 0.08, 0.035, 0.056, 0.008);
    steel.at(turned(k, pose(0.405, 1.03, 0.38)));
    addBlock(steel, 0.026, 0.036, 0.05, 0.005);
  }

  return {
    cage: cage.build(true),
    insulation: insulation.build(true),
    steel: steel.build(true),
    ceramic: ceramic.build(true),
    seals: seals.build(true),
  };
}

function buildPlain(
  path: readonly PathPoint[],
  section: readonly SectionPoint[],
  kind: 'loft' | 'shell',
  closedPath: boolean,
): BufferGeometry {
  // These parts take their colour from the material: the paint and its randomness are unused.
  const solid = new SolidBuilder(() => 0.5, paint(0xffffff, 0xffffff, 0, 0));
  addSweep(solid, path, section, kind, closedPath);
  return solid.build(false);
}

// --- Bubbles ------------------------------------------------------------------

interface Bubble {
  readonly radius: number;
  readonly speed: number;
  /** Longer than the climb through a full column, so a bubble never vanishes midway. */
  readonly period: number;
  /** Released only while activity exceeds this value. */
  readonly threshold: number;
  readonly angle: number;
  readonly sway: number;
  readonly swayRate: number;
  readonly swayPhase: number;
  /** Relative height in the reduced-motion pose. */
  readonly rest: number;
  /** Initial age; spread evenly so the first release always comes quickly. */
  readonly start: number;
  age: number;
  live: boolean;
}

function createBubbles(random: () => number): Bubble[] {
  const offset = random();
  return Array.from({ length: BUBBLE_COUNT }, (_, i) => {
    const size = random();
    const speed = 0.15 + 0.11 * size + 0.02 * random(); // larger bubbles climb faster
    const period = LEVEL_SPAN / speed + LAUNCH_TIME + 0.15 + 0.75 * random();
    const start = (period * (i + random())) / BUBBLE_COUNT;
    return {
      radius: 0.007 + 0.007 * size,
      speed,
      period,
      threshold: 0.04 + 0.92 * ((offset + i * 0.618033988749895) % 1),
      angle: (random() - 0.5) * 1.5,
      sway: 0.06 + 0.1 * random(),
      swayRate: 4 + 3 * random(),
      swayPhase: random() * Math.PI * 2,
      rest: 0.06 + (0.84 * (i + random())) / BUBBLE_COUNT,
      start,
      age: start,
      live: false,
    };
  });
}

// --- Prop -----------------------------------------------------------------------

export function waterDewar(seed: number): WaterDewar {
  const random = seededRandom(seed);
  const solids = buildStaticSolids(random);

  // Metalness is held back on purpose: the metals must read without an environment map.
  const cageMaterial = new MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.48 });
  const insulationMaterial = new MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.78 });
  const steelMaterial = new MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.32 });
  const ceramicMaterial = new MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.36 });
  const sealMaterial = new MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.9 });
  const waterMaterial = new MeshStandardMaterial({
    color: 0x16c3de,
    emissive: 0x06424e,
    emissiveIntensity: 0.5,
    metalness: 0,
    roughness: 0.16,
  });
  const meniscusMaterial = new MeshStandardMaterial({
    color: 0x7de6f2,
    emissive: 0x06424e,
    emissiveIntensity: 0.5,
    metalness: 0,
    roughness: 0.12,
  });
  const bubbleMaterial = new MeshStandardMaterial({ color: 0xc4eef4, metalness: 0, roughness: 0.2 });
  const glassMaterial = new MeshStandardMaterial({
    color: 0xd5f1f6,
    metalness: 0,
    roughness: 0.08,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });

  const fullRound = squarePath(0, 8);
  const water = new Mesh(
    buildPlain(fullRound, [[0, WATER_RADIUS], [1, WATER_RADIUS]], 'shell', true),
    waterMaterial,
  );
  water.position.set(0, BODY_FOOT, COLUMN_Z);
  const meniscus = new Mesh(
    buildPlain(
      fullRound,
      [[-0.016, 0.06], [-0.016, 0.0725], [0.003, 0.0725], [0.003, 0.067], [-0.001, 0.058]],
      'loft',
      true,
    ),
    meniscusMaterial,
  );
  meniscus.position.set(0, LEVEL_EMPTY, COLUMN_Z);
  const glass = new Mesh(
    buildPlain(
      arc(0, COLUMN_Z, 0, Math.PI, 20),
      [[0.175, GLASS_RADIUS], [0.796, GLASS_RADIUS]],
      'shell',
      false,
    ),
    glassMaterial,
  );
  const bubbleMesh = new InstancedMesh(new SphereGeometry(1, 12, 8), bubbleMaterial, BUBBLE_COUNT);
  bubbleMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // Fixed bounds: three would otherwise cache those of the first frame and cull wrongly.
  bubbleMesh.boundingBox = new Box3(
    new Vector3(-GLASS_RADIUS, LEVEL_EMPTY, COLUMN_Z - GLASS_RADIUS),
    new Vector3(GLASS_RADIUS, LEVEL_EMPTY + LEVEL_SPAN, COLUMN_Z + GLASS_RADIUS),
  );
  bubbleMesh.boundingSphere = bubbleMesh.boundingBox.getBoundingSphere(new Sphere());

  const cage = new Mesh(solids.cage, cageMaterial);
  const insulation = new Mesh(solids.insulation, insulationMaterial);
  const steel = new Mesh(solids.steel, steelMaterial);
  const ceramic = new Mesh(solids.ceramic, ceramicMaterial);
  const seals = new Mesh(solids.seals, sealMaterial);

  cage.name = 'water-dewar:cage';
  insulation.name = 'water-dewar:insulation';
  steel.name = 'water-dewar:steel';
  ceramic.name = 'water-dewar:ceramic';
  seals.name = 'water-dewar:seals';
  water.name = 'water-dewar:water';
  meniscus.name = 'water-dewar:meniscus';
  bubbleMesh.name = 'water-dewar:bubbles';
  glass.name = 'water-dewar:glass';

  for (const mesh of [cage, insulation, steel, ceramic]) mesh.castShadow = true;
  for (const mesh of [cage, insulation, steel, ceramic, seals]) mesh.receiveShadow = true;
  for (const mesh of [cage, insulation, steel, ceramic, seals, bubbleMesh, glass]) {
    mesh.matrixAutoUpdate = false; // these stay at the group's origin
  }

  const meshes = [cage, insulation, steel, ceramic, seals, water, meniscus, bubbleMesh, glass];
  const group = new Group();
  group.name = 'water-dewar';
  group.add(...meshes);

  const bubbles = createBubbles(random);
  const tiltPhase = random() * Math.PI * 2;
  const rollPhase = random() * Math.PI * 2;
  const poses = bubbleMesh.instanceMatrix.array as Float32Array;
  poses.fill(0);
  for (let i = 0; i < BUBBLE_COUNT; i += 1) poses[i * 16 + 15] = 1;

  let clock = Number.NaN;
  let target = 0;
  let primed = false;
  let level = 0;
  let flow = 0;
  let swell = 0;
  let stillLevel = Number.NaN;
  let stillDemand = Number.NaN;
  let disposed = false;

  const poseWater = (surface: number): void => {
    const wet = level > WET;
    const height = surface - BODY_GAP - BODY_FOOT;
    water.visible = wet && height > 0;
    water.scale.y = Math.max(height, 1e-4);
    meniscus.visible = wet;
    if (flow > 0) {
      meniscus.position.y = surface + flow * MAX_BOB * Math.sin(swell * 3.7 + tiltPhase);
      meniscus.rotation.set(
        flow * MAX_TILT * Math.sin(swell * 5.1 + tiltPhase),
        0,
        flow * MAX_TILT * Math.sin(swell * 4.3 + rollPhase),
      );
    } else {
      meniscus.position.y = surface;
      meniscus.rotation.set(0, 0, 0);
    }
  };

  const poseBubbles = (elapsed: number, surface: number, demand: number, reduced: boolean): void => {
    const depth = surface - INLET;
    let drawn = 0;
    for (let i = 0; i < BUBBLE_COUNT; i += 1) {
      const bubble = bubbles[i];
      if (bubble === undefined) continue;
      let y = INLET;
      let angle = bubble.angle;
      let size = bubble.radius;
      if (reduced) {
        // Leaving reduced motion restarts from the inlet, never from a stale bubble.
        bubble.live = false;
        bubble.age = bubble.start;
        if (demand <= bubble.threshold) continue;
        y += depth * bubble.rest;
      } else {
        bubble.age += elapsed;
        if (bubble.age >= bubble.period) {
          bubble.age %= bubble.period;
          bubble.live = demand > bubble.threshold;
        }
        if (!bubble.live) continue;
        const age = bubble.age;
        y += bubble.speed * (age - LAUNCH_TIME * (1 - Math.exp(-age / LAUNCH_TIME)));
        angle += bubble.sway * Math.sin(age * bubble.swayRate + bubble.swayPhase);
        size *= Math.min(1, age / SWELL_TIME);
      }
      const headroom = surface - y;
      if (headroom <= 0 || depth < MIN_DEPTH) {
        bubble.live = false; // burst: it must not come back if the level rises
        continue;
      }
      size *= Math.min(1, headroom / (1.5 * bubble.radius)) * (1 + (0.18 * (y - INLET)) / LEVEL_SPAN);
      if (size < 1e-4) continue;
      const orbit = Math.min(WATER_RADIUS, GLASS_CLEARANCE - size);
      const at = drawn * 16;
      poses[at] = size;
      poses[at + 5] = size * 0.86;
      poses[at + 10] = size;
      poses[at + 12] = orbit * Math.sin(angle);
      poses[at + 13] = y;
      poses[at + 14] = COLUMN_Z + orbit * Math.cos(angle);
      drawn += 1;
    }
    bubbleMesh.count = drawn;
    bubbleMesh.visible = drawn > 0;
    if (drawn > 0) bubbleMesh.instanceMatrix.needsUpdate = true;
  };

  const tick = (seconds: number, fill: number, activity: number, reduced: boolean): void => {
    if (disposed) return;

    // Every law of motion below is closed-form in the elapsed time: one slow frame and
    // many fast ones reach the same state, at the same constant cost per call.
    let elapsed = 0;
    if (Number.isFinite(seconds)) {
      if (seconds > clock) elapsed = Math.min(seconds - clock, MAX_ELAPSED);
      clock = seconds;
    }
    const demand = Number.isFinite(activity) ? clamp01(activity) : 0;
    let snap = reduced;
    if (Number.isFinite(fill)) {
      target = clamp01(fill);
      snap = snap || !primed; // the first known level is shown at once
      primed = true;
    }
    level = snap ? target : approach(level, target, elapsed / LEVEL_TIME);

    if (reduced) {
      if (level === stillLevel && demand === stillDemand) return;
      stillLevel = level;
      stillDemand = demand;
      flow = 0;
    } else {
      stillLevel = Number.NaN;
      flow = approach(flow, demand, elapsed / FLOW_TIME);
      swell += elapsed;
    }

    const surface = LEVEL_EMPTY + LEVEL_SPAN * level;
    poseWater(surface);
    poseBubbles(elapsed, surface, demand, reduced);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.remove(...meshes); // a later render cannot upload freed buffers again
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    bubbleMesh.dispose();
  };

  // Valid before the first tick: an empty, still column.
  poseWater(LEVEL_EMPTY);
  bubbleMesh.count = 0;
  bubbleMesh.visible = false;

  return { group, tick, dispose };
}
