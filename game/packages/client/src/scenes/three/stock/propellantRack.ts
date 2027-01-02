/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * Propellant rack: an inventory hero prop for launch propellant stock.
 *
 * AXES (local to `group`): X right, Y up, +Z toward the viewer. The skid rests on
 * Y = 0. Everything, moving parts included, stays inside X ±.58, Z ±.47, Y 0..1.29.
 *
 * VARIANTS differ by silhouette first, by colour second:
 *   cold  one tall hexagonal silo, frost blue
 *   hot   two octagonal silos joined by a bridge pipe, burnt terracotta
 *   gas   four round-shouldered bottles, violet
 * The key plate on the skid repeats the code in relief (1 hexagon, 2 octagons, 4 discs).
 *
 * INPUTS of `tick(seconds, fill, activity, reduced)`:
 *   seconds   absolute time. The pose is a pure function of the arguments, so any
 *             seek, replay or frame rate gives the same picture.
 *   fill      0..1, stock level: magnetic flag column, follower, base line pressure.
 *   activity  0..1, transfer demand. It scales valve stroke, never tempo, so changing
 *             it cannot make the cycle jump. Below INTERLOCK_DEMAND only the interlock
 *             moves. An empty rack locks itself, whatever the demand.
 *   reduced   true freezes the cycle on a steady "feed open" pose that still reports
 *             fill and activity.
 * Numbers outside 0..1 are clamped; non-finite numbers count as 0.
 *
 * MECHANISM, one cycle: the shuttle bar leaves the feed cam and enters the vent cam;
 * the feed coupling clamps; the feed valve opens and line pressure rises; it closes;
 * the coupling lets go; the shuttle crosses back and the vent side does the same while
 * pressure falls. A lever can only turn when the bar is out of its cam notch.
 *
 * OWNERSHIP: each call creates and owns its geometries and materials; nothing is
 * shared between racks. The caller owns the group's place in the scene, the lights and
 * the environment map (the metal parts need one to look like metal). `dispose()` frees
 * the owned resources and detaches the rack's own meshes. It leaves the group's parent
 * and any child added by the caller untouched, and may be called more than once.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DynamicDrawUsage,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Shape,
  TubeGeometry,
  Vector3,
} from 'three';

export type PropellantVariant = 'cold' | 'hot' | 'gas';

export interface PropellantRack {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;

/* ------------------------------------------------------------------ timing */

/** Seconds for one feed + vent cycle. */
const PERIOD = 12;
/** Middle of the feed hold: the pose shown when motion is reduced. */
const REDUCED_PHASE = 0.285;
/** Demand needed to throw the interlock fully; valves only move above it. */
const INTERLOCK_DEMAND = 0.1;
/** Below this fill the rack progressively locks out: there is nothing to move. */
const DRY_FILL = 0.04;
/** Needle flutter while fluid moves: whole cycles per period, so it loops cleanly. */
const FLUTTER_CYCLES = 48;
const FLUTTER_ANGLE = 0.02;

/* ------------------------------------------------------------------ layout */

const DECK_TOP = 0.115;
const LINE_Y = 0.27;
const LINE_Z = 0.315;
const VALVE_X = 0.2;
const CAM_Z = 0.388;
const CAM_RADIUS = 0.07;
const NOTCH_DEPTH = 0.036;
const NOTCH_HALF = 0.014;
/** Longer than the gap between the cams, so one lever is always blocked. */
const SHUTTLE_HALF = 0.145;
const SHUTTLE_TRAVEL = 0.02;
const COLLAR_X = 0.288;
const COLLAR_TRAVEL = 0.019;
const FLAG_COUNT = 22;
const FLAG_PITCH = 0.0245;
const FLAG_BASE = 0.455;
const FLAG_SPAN = FLAG_COUNT * FLAG_PITCH;
const GAUGE_Y = 0.4;
const NEEDLE_LIMIT = Math.PI * 0.75;
const ROD_X = 0.4;
const ROD_Y = 0.475;
const ROD_TRAVEL = 0.07;
const RAIL_Y = 0.6;
const RAIL_X = 0.535;
const REAR_Z = -0.42;
const FRONT_POST_Z = 0.14;

/* ----------------------------------------------------------------- palette */

const STEEL = 0x9a9d9e;
const NICKEL = 0xb4b1a8;
const POWDER = 0x35393c;
const RUBBER = 0x1d1f21;
const OCHRE = 0xb98632;
const IVORY = 0xd0c9b4;
const OXIDE = 0x7d3328;

interface Palette {
  readonly shell: number;
  readonly shellDeep: number;
  readonly blanket: number;
  readonly strap: number;
  readonly cord: number;
}

const PALETTES: Readonly<Record<PropellantVariant, Palette>> = {
  cold: { shell: 0x86a9bf, shellDeep: 0x6c8fa6, blanket: 0xc9ccc6, strap: 0x4a5963, cord: 0x5d6c76 },
  hot: { shell: 0x9c5136, shellDeep: 0x7f402b, blanket: 0x8f8471, strap: 0x3f3a35, cord: 0x5c544b },
  gas: { shell: 0x6a5590, shellDeep: 0x544373, blanket: 0xaaa5a8, strap: 0x39363f, cord: 0x5b5862 },
};

/* ---------------------------------------------------------- scalar helpers */

function unit(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function smooth01(value: number): number {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

function ramp(value: number, from: number, to: number): number {
  return smooth01((value - from) / (to - from));
}

/** Valve opening over its half of the cycle; exactly 0 outside the stroke. */
function valveStroke(phase: number): number {
  return ramp(phase, 0.13, 0.21) - ramp(phase, 0.36, 0.44);
}

/** Coupling closure: clamps before its valve opens, releases after it has closed. */
function couplingStroke(phase: number): number {
  return ramp(phase, 0.08, 0.13) - ramp(phase, 0.44, 0.49);
}

/** -1: feed blocked, vent free. +1: vent blocked, feed free. */
function shuttleStroke(phase: number): number {
  return 2 * (ramp(phase, 0, 0.08) - ramp(phase, 0.5, 0.58)) - 1;
}

/** Changes only while one of the two valves is open. */
function pressureStroke(phase: number): number {
  return ramp(phase, 0.13, 0.44) - ramp(phase, 0.63, 0.94);
}

/** Hashes every bit of the seed, so fractional seeds are as distinct as integers. */
function hashSeed(seed: number): number {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Number.isFinite(seed) ? seed + 0 : 0);
  let hash = Math.imul(view.getUint32(0) ^ 0x9e3779b9, 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 15) ^ view.getUint32(4), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

function createRandom(seed: number): () => number {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/* -------------------------------------------- geometry (construction only) */

interface Point {
  readonly x: number;
  readonly z: number;
}

interface Ring {
  readonly y: number;
  readonly outline: readonly Point[];
}

type Pair = readonly [number, number];
type Triple = readonly [number, number, number];

function cyclic<T>(items: readonly T[], index: number): T {
  const item = items[((index % items.length) + items.length) % items.length];
  if (item === undefined) throw new RangeError('propellantRack: empty outline or profile');
  return item;
}

function place(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 {
  return new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z);
}

/** Flat-shaded polygon soup. Corners are given counter-clockwise seen from outside. */
class Facets {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly normal = new Vector3();
  private readonly edge = new Vector3();

  triangle(a: Vector3, b: Vector3, c: Vector3): void {
    this.normal.subVectors(b, a).cross(this.edge.subVectors(c, a));
    this.push(a, b, c);
  }

  quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3): void {
    this.normal.subVectors(c, a).cross(this.edge.subVectors(d, b));
    this.push(a, b, c);
    this.push(a, c, d);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    return geometry;
  }

  private push(a: Vector3, b: Vector3, c: Vector3): void {
    if (this.normal.lengthSq() < 1e-18) return;
    this.normal.normalize();
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i += 1) this.normals.push(this.normal.x, this.normal.y, this.normal.z);
  }
}

/** Replaces each corner by a narrow facet that catches light like a real edge. */
function cutCorners(corners: readonly Point[], cut: number): readonly Point[] {
  if (cut <= 0) return corners;
  const outline: Point[] = [];
  for (let i = 0; i < corners.length; i += 1) {
    const corner = cyclic(corners, i);
    for (const other of [cyclic(corners, i - 1), cyclic(corners, i + 1)]) {
      const t = cut / Math.hypot(other.x - corner.x, other.z - corner.z);
      outline.push({ x: corner.x + (other.x - corner.x) * t, z: corner.z + (other.z - corner.z) * t });
    }
  }
  return outline;
}

/** Regular polygon with a flat side facing +Z. Outlines run from +Z toward +X. */
function polygon(sides: number, apothem: number, cut: number): readonly Point[] {
  const radius = apothem / Math.cos(Math.PI / sides);
  const corners: Point[] = [];
  for (let i = 0; i < sides; i += 1) {
    const angle = ((i + 0.5) * TAU) / sides;
    corners.push({ x: Math.sin(angle) * radius, z: Math.cos(angle) * radius });
  }
  return cutCorners(corners, cut);
}

function rectangle(width: number, depth: number, cut: number): readonly Point[] {
  const x = width / 2;
  const z = depth / 2;
  return cutCorners([{ x, z }, { x, z: -z }, { x: -x, z: -z }, { x: -x, z }], cut);
}

/** Closed convex solid through rings listed from bottom to top. */
function loft(rings: readonly Ring[]): BufferGeometry {
  const facets = new Facets();
  const corner = (ring: Ring, index: number): Vector3 => {
    const point = cyclic(ring.outline, index);
    return new Vector3(point.x, ring.y, point.z);
  };
  const bottom = cyclic(rings, 0);
  const top = cyclic(rings, -1);
  const sides = bottom.outline.length;
  const bottomCentre = new Vector3(0, bottom.y, 0);
  const topCentre = new Vector3(0, top.y, 0);
  for (let i = 0; i < sides; i += 1) {
    facets.triangle(bottomCentre, corner(bottom, i + 1), corner(bottom, i));
    facets.triangle(topCentre, corner(top, i), corner(top, i + 1));
    for (let k = 0; k + 1 < rings.length; k += 1) {
      const low = cyclic(rings, k);
      const high = cyclic(rings, k + 1);
      facets.quad(corner(low, i), corner(low, i + 1), corner(high, i + 1), corner(high, i));
    }
  }
  return facets.build();
}

function prism(outline: readonly Point[], bottom: number, top: number): BufferGeometry {
  return loft([{ y: bottom, outline }, { y: top, outline }]);
}

/** Polygonal vessel from [apothem, y] pairs. */
function vessel(sides: number, cut: number, profile: readonly Pair[]): BufferGeometry {
  return loft(profile.map(([apothem, y]) => ({ y, outline: polygon(sides, apothem, cut) })));
}

function chamferBox(width: number, height: number, depth: number, chamfer = 0.004): BufferGeometry {
  const c = Math.min(chamfer, Math.min(width, height, depth) * 0.24);
  const full = rectangle(width, depth, c);
  const inset = rectangle(width - 2 * c, depth - 2 * c, c);
  const h = height / 2;
  return loft([
    { y: -h, outline: inset },
    { y: -h + c, outline: full },
    { y: h - c, outline: full },
    { y: h, outline: inset },
  ]);
}

interface Span {
  readonly from: Pair;
  readonly to: Pair;
  readonly nr: number;
  readonly ny: number;
}

/** Shares a normal across gentle bends of the profile and keeps sharp ones crisp. */
function creasedNormal(span: Span, neighbour: Span | undefined): Pair {
  if (neighbour === undefined || span.nr * neighbour.nr + span.ny * neighbour.ny < 0.8) {
    return [span.nr, span.ny];
  }
  const nr = span.nr + neighbour.nr;
  const ny = span.ny + neighbour.ny;
  const length = Math.hypot(nr, ny);
  return [nr / length, ny / length];
}

/** Lathe-turned part about Y from [radius, y] pairs, listed bottom to top outside. */
function turn(profile: readonly Pair[], segments = 28): BufferGeometry {
  const spans: Span[] = [];
  for (let i = 0; i + 1 < profile.length; i += 1) {
    const from = cyclic(profile, i);
    const to = cyclic(profile, i + 1);
    const dr = to[0] - from[0];
    const dy = to[1] - from[1];
    const length = Math.hypot(dr, dy);
    if (length > 1e-9) spans.push({ from, to, nr: dy / length, ny: -dr / length });
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  spans.forEach((span, index) => {
    const base = positions.length / 3;
    const start = creasedNormal(span, spans[index - 1]);
    const end = creasedNormal(span, spans[index + 1]);
    for (let i = 0; i <= segments; i += 1) {
      const angle = (i / segments) * TAU;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      positions.push(sin * span.from[0], span.from[1], cos * span.from[0]);
      positions.push(sin * span.to[0], span.to[1], cos * span.to[0]);
      normals.push(sin * start[0], start[1], cos * start[0]);
      normals.push(sin * end[0], end[1], cos * end[0]);
    }
    for (let i = 0; i < segments; i += 1) {
      const a = base + i * 2;
      // On the axis one of the two triangles collapses, so it is not emitted.
      if (span.from[0] > 0) indices.push(a, a + 2, a + 1);
      if (span.to[0] > 0) indices.push(a + 2, a + 3, a + 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

function rod(radius: number, length: number, segments = 20): BufferGeometry {
  const h = length / 2;
  const c = Math.min(0.003, radius * 0.25, length * 0.2);
  return turn(
    [[0, -h], [radius - c, -h], [radius, -h + c], [radius, h - c], [radius - c, h], [0, h]],
    segments,
  );
}

/** Bent pipe. Keep every bend wider than `radius`, or the inside of the bend folds. */
function tube(points: readonly Triple[], radius: number, segments = 40): BufferGeometry {
  const curve = new CatmullRomCurve3(
    points.map(([x, y, z]) => new Vector3(x, y, z)),
    false,
    'centripetal',
  );
  return new TubeGeometry(curve, segments, radius, 12, false);
}

interface PillowOptions {
  readonly bottom: number;
  readonly height: number;
  readonly rows: number;
  readonly cell: number;
  readonly relief: number;
  /** Alternate lying and standing cords (basket weave) instead of plain quilting. */
  readonly woven: boolean;
}

/** Raised cells laid on an outline. Cells never straddle an edge of the outline. */
function pillows(outline: readonly Point[], options: PillowOptions): BufferGeometry {
  const { bottom, height, rows, cell, relief, woven } = options;
  const facets = new Facets();
  const rowHeight = height / rows;
  let column = 0;
  for (let edge = 0; edge < outline.length; edge += 1) {
    const from = cyclic(outline, edge);
    const to = cyclic(outline, edge + 1);
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    if (length < 1e-6) continue;
    const tx = (to.x - from.x) / length;
    const tz = (to.z - from.z) / length;
    const cells = Math.max(1, Math.round(length / cell));
    const width = length / cells;
    for (let i = 0; i < cells; i += 1) {
      const along = (i + 0.5) * width;
      for (let row = 0; row < rows; row += 1) {
        const standing = woven && (column + row) % 2 === 1;
        const halfWidth = width * (woven ? (standing ? 0.3 : 0.5) : 0.48);
        const halfHeight = rowHeight * (woven ? (standing ? 0.5 : 0.32) : 0.48);
        const lift = standing ? relief * 0.7 : relief;
        const bevel = Math.min(halfWidth, halfHeight) * 0.45;
        const y = bottom + (row + 0.5) * rowHeight;
        // The outward direction of an edge (tx, tz) is (-tz, tx).
        const at = (u: number, v: number, out: number): Vector3 =>
          new Vector3(
            from.x + tx * (along + u) - tz * out,
            y + v,
            from.z + tz * (along + u) + tx * out,
          );
        const a = at(-halfWidth, -halfHeight, 0);
        const b = at(halfWidth, -halfHeight, 0);
        const c = at(halfWidth, halfHeight, 0);
        const d = at(-halfWidth, halfHeight, 0);
        const raisedA = at(-halfWidth + bevel, -halfHeight + bevel, lift);
        const raisedB = at(halfWidth - bevel, -halfHeight + bevel, lift);
        const raisedC = at(halfWidth - bevel, halfHeight - bevel, lift);
        const raisedD = at(-halfWidth + bevel, halfHeight - bevel, lift);
        facets.quad(raisedA, raisedB, raisedC, raisedD);
        facets.quad(a, b, raisedB, raisedA);
        facets.quad(b, c, raisedC, raisedB);
        facets.quad(c, d, raisedD, raisedC);
        facets.quad(d, a, raisedA, raisedD);
      }
      column += 1;
    }
  }
  return facets.build();
}

type Shade = (x: number, y: number, z: number) => number;

const EVEN: Shade = () => 1;

/** Collects coloured solids that share one finish into a single draw call. */
class SolidBatch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly indices: number[] = [];
  private readonly shade: Shade;

  constructor(shade: Shade) {
    this.shade = shade;
  }

  /** Copies `source` in and disposes it: the batch is its only consumer. */
  add(source: BufferGeometry, albedo: Color, placement: Matrix4 = new Matrix4()): this {
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const index = source.getIndex();
    const base = this.positions.length / 3;
    const normalMatrix = new Matrix3().getNormalMatrix(placement);
    const vector = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      vector.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(placement);
      this.positions.push(vector.x, vector.y, vector.z);
      const tone = this.shade(vector.x, vector.y, vector.z);
      this.colours.push(albedo.r * tone, albedo.g * tone, albedo.b * tone);
      vector.set(normal.getX(i), normal.getY(i), normal.getZ(i)).applyMatrix3(normalMatrix).normalize();
      this.normals.push(vector.x, vector.y, vector.z);
    }
    if (index === null) {
      for (let i = 0; i < position.count; i += 1) this.indices.push(base + i);
    } else {
      for (let i = 0; i < index.count; i += 1) this.indices.push(base + index.getX(i));
    }
    source.dispose();
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colours, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/* ------------------------------------------------------------- static parts */

/** One batch per surface finish, plus the seeded paint-lot variation. */
interface Kit {
  readonly composite: SolidBatch;
  readonly fabric: SolidBatch;
  readonly coated: SolidBatch;
  readonly metal: SolidBatch;
  tone(hex: number): Color;
}

/** Grime near the ground and faint broad mottling; both vary with the seed. */
function createWeathering(random: () => number): Shade {
  const phaseX = random() * TAU;
  const phaseY = random() * TAU;
  const phaseZ = random() * TAU;
  const grime = 0.14 + random() * 0.08;
  return (x, y, z) => {
    const mottle = Math.sin(x * 9 + phaseX) * Math.sin(y * 7 + phaseY) * Math.sin(z * 11 + phaseZ);
    return 1 - grime * (1 - smooth01(y / 0.42)) - 0.035 * (1 + mottle);
  };
}

function createKit(random: () => number): Kit {
  const shade = createWeathering(random);
  return {
    composite: new SolidBatch(shade),
    fabric: new SolidBatch(shade),
    coated: new SolidBatch(shade),
    metal: new SolidBatch(shade),
    tone: (hex) => new Color(hex).multiplyScalar(0.96 + random() * 0.08),
  };
}

/** Polygonal body that straps and blankets are fitted to. */
interface Body {
  readonly sides: number;
  readonly apothem: number;
  readonly cut: number;
  readonly x: number;
  readonly z: number;
}

/** Woven restraint strap with a metal buckle at `buckleX` on its front face. */
function addBand(kit: Kit, palette: Palette, body: Body, y: number, buckleX: number): void {
  const height = 0.072;
  const outline = polygon(body.sides, body.apothem + 0.005, body.cut);
  const placement = place(body.x, 0, body.z);
  kit.fabric.add(prism(outline, y - height / 2, y + height / 2), kit.tone(palette.strap), placement);
  kit.fabric.add(
    pillows(outline, {
      bottom: y - height / 2 + 0.003,
      height: height - 0.006,
      rows: 3,
      cell: 0.026,
      relief: 0.008,
      woven: true,
    }),
    kit.tone(palette.cord),
    placement,
  );
  kit.metal.add(
    chamferBox(0.046, height + 0.012, 0.016),
    kit.tone(NICKEL),
    place(body.x + buckleX, y, body.z + body.apothem + 0.013),
  );
}

/** Exposed quilted insulation between two hard parts of a vessel. */
function addBlanket(
  kit: Kit,
  palette: Palette,
  body: Body,
  bottom: number,
  top: number,
  cell: number,
): void {
  const outline = polygon(body.sides, body.apothem, body.cut);
  const placement = place(body.x, 0, body.z);
  const colour = kit.tone(palette.blanket);
  kit.fabric.add(prism(outline, bottom, top), colour, placement);
  kit.fabric.add(
    pillows(outline, { bottom, height: top - bottom, rows: 2, cell, relief: 0.011, woven: false }),
    colour,
    placement,
  );
}

function addFoundation(kit: Kit, palette: Palette, variant: PropellantVariant): void {
  for (const x of [-0.46, 0, 0.46]) {
    kit.coated.add(chamferBox(0.12, 0.062, 0.88, 0.008), kit.tone(RUBBER), place(x, 0.031, 0));
  }
  kit.coated.add(chamferBox(1.12, 0.055, 0.9, 0.008), kit.tone(POWDER), place(0, 0.0875, 0));

  for (const side of [-1, 1]) {
    for (const z of [REAR_Z, FRONT_POST_Z]) {
      kit.coated.add(chamferBox(0.032, 0.53, 0.032), kit.tone(POWDER), place(side * RAIL_X, 0.38, z));
      kit.metal.add(chamferBox(0.05, 0.012, 0.05), kit.tone(STEEL), place(side * RAIL_X, 0.12, z));
    }
    kit.coated.add(
      chamferBox(0.026, 0.03, FRONT_POST_Z - REAR_Z),
      kit.tone(POWDER),
      place(side * RAIL_X, RAIL_Y, (FRONT_POST_Z + REAR_Z) / 2),
    );
  }
  kit.coated.add(chamferBox(RAIL_X * 2, 0.03, 0.026), kit.tone(POWDER), place(0, RAIL_Y, REAR_Z));

  // Key plate: the variant can be read from relief alone, without colour.
  kit.composite.add(chamferBox(0.42, 0.036, 0.01), kit.tone(palette.shell), place(0, 0.0875, 0.453));
  const key = {
    cold: { sides: 6, stations: [0] },
    hot: { sides: 8, stations: [-0.05, 0.05] },
    gas: { sides: 20, stations: [-0.09, -0.03, 0.03, 0.09] },
  }[variant];
  for (const x of key.stations) {
    kit.composite.add(
      prism(polygon(key.sides, 0.013, 0), 0, 0.007),
      kit.tone(IVORY),
      place(x, 0.0875, 0.457, QUARTER),
    );
  }
}

function addManifold(kit: Kit, palette: Palette): void {
  const alongX = -QUARTER;
  const flange = (x: number, radius: number, width: number): void => {
    kit.metal.add(rod(radius, width, 28), kit.tone(STEEL), place(x, LINE_Y, LINE_Z, 0, 0, alongX));
  };

  kit.metal.add(rod(0.04, 0.92, 28), kit.tone(STEEL), place(0, LINE_Y, LINE_Z, 0, 0, alongX));
  kit.coated.add(chamferBox(0.2, 0.1, 0.085, 0.008), kit.tone(POWDER), place(0, LINE_Y, LINE_Z));

  // Guide for the interlock shuttle: back plate plus upper and lower lips.
  kit.metal.add(chamferBox(0.17, 0.062, 0.022), kit.tone(STEEL), place(0, LINE_Y, 0.369));
  for (const side of [-1, 1]) {
    for (const lip of [-1, 1]) {
      kit.coated.add(
        chamferBox(0.03, 0.014, 0.022),
        kit.tone(RUBBER),
        place(side * 0.07, LINE_Y + lip * 0.0235, 0.387),
      );
    }

    flange(side * 0.462, 0.056, 0.016);
    kit.metal.add(
      turn([[0, -0.05], [0.042, -0.05], [0.053, -0.034], [0.053, 0.034], [0.042, 0.05], [0, 0.05]]),
      kit.tone(NICKEL),
      place(side * VALVE_X, LINE_Y, LINE_Z, 0, 0, alongX),
    );
    kit.metal.add(rod(0.02, 0.05), kit.tone(STEEL), place(side * VALVE_X, LINE_Y, 0.36, QUARTER));
    for (const end of [-1, 1]) {
      const x = side * VALVE_X + end * 0.055;
      flange(x, 0.058, 0.012);
      for (let i = 0; i < 6; i += 1) {
        const angle = ((i + 0.5) / 6) * TAU;
        kit.metal.add(
          prism(polygon(6, 0.0055, 0), 0, 0.006),
          kit.tone(NICKEL),
          place(x, LINE_Y, LINE_Z, angle).multiply(place(end * 0.006, 0.048, 0, 0, 0, -end * QUARTER)),
        );
      }
    }

    // Fixed half of the magnetic coupling; its poles face the sliding collar.
    flange(side * 0.335, 0.06, 0.02);
    for (let i = 0; i < 8; i += 1) {
      kit.coated.add(
        chamferBox(0.006, 0.012, 0.018, 0.001),
        kit.tone(i % 2 === 0 ? RUBBER : OXIDE),
        place(side * 0.325, LINE_Y, LINE_Z, (i / 8) * TAU).multiply(place(0, 0.05, 0)),
      );
    }

    kit.coated.add(chamferBox(0.05, 0.135, 0.06), kit.tone(POWDER), place(side * 0.4, 0.1775, LINE_Z));
    kit.coated.add(rod(0.046, 0.03, 24), kit.tone(RUBBER), place(side * 0.4, LINE_Y, LINE_Z, 0, 0, alongX));
  }

  // Right: accumulator, whose rod shows line pressure. Left: strainer pot.
  kit.metal.add(rod(0.02, 0.05), kit.tone(STEEL), place(ROD_X, 0.32, LINE_Z));
  kit.composite.add(
    turn([[0, 0.332], [0.028, 0.332], [0.034, 0.34], [0.034, 0.452], [0.03, 0.46], [0, 0.46]]),
    kit.tone(palette.shellDeep),
    place(ROD_X, 0, LINE_Z),
  );
  kit.metal.add(rod(0.02, 0.018), kit.tone(NICKEL), place(ROD_X, 0.466, LINE_Z));
  kit.metal.add(rod(0.02, 0.05), kit.tone(STEEL), place(-ROD_X, 0.32, LINE_Z));
  kit.coated.add(
    turn([[0, 0.332], [0.03, 0.332], [0.036, 0.34], [0.036, 0.4], [0.031, 0.418], [0.018, 0.43], [0, 0.434]]),
    kit.tone(POWDER),
    place(-ROD_X, 0, LINE_Z),
  );

  // Open-faced pressure gauge: no glass, so nothing needs transparency.
  kit.metal.add(rod(0.014, 0.05), kit.tone(NICKEL), place(0, 0.33, 0.333));
  kit.coated.add(
    turn([
      [0, 0], [0.05, 0], [0.054, 0.004], [0.054, 0.036], [0.051, 0.04], [0.047, 0.04], [0.047, 0.032], [0, 0.032],
    ]),
    kit.tone(POWDER),
    place(0, GAUGE_Y, LINE_Z, QUARTER),
  );
  kit.composite.add(
    turn([[0.0468, 0.033], [0, 0.033]]),
    kit.tone(IVORY),
    place(0, GAUGE_Y, LINE_Z, QUARTER),
  );
  for (let i = 0; i <= 10; i += 1) {
    const angle = NEEDLE_LIMIT * (1 - i / 5);
    kit.coated.add(
      chamferBox(i % 5 === 0 ? 0.004 : 0.0024, 0.009, 0.0012, 0.0002),
      kit.tone(i >= 9 ? OXIDE : RUBBER),
      place(0, GAUGE_Y, LINE_Z + 0.0336, 0, 0, angle).multiply(place(0, 0.039, 0)),
    );
  }
}

/** Housing of the magnetic level column; flags and follower are moving parts. */
function addLevelColumn(kit: Kit, z: number, footed: boolean): void {
  const middle = FLAG_BASE + FLAG_SPAN / 2;
  kit.coated.add(chamferBox(0.13, 0.6, 0.012), kit.tone(RUBBER), place(0, middle, z - 0.02));
  for (const side of [-1, 1]) {
    kit.metal.add(chamferBox(0.012, 0.59, 0.03), kit.tone(STEEL), place(side * 0.055, middle, z - 0.002));
    kit.coated.add(
      chamferBox(0.13, 0.022, 0.036),
      kit.tone(POWDER),
      place(0, middle + side * 0.2965, z - 0.004),
    );
    if (footed) {
      kit.metal.add(
        rod(0.011, 0.43 - DECK_TOP, 14),
        kit.tone(STEEL),
        place(side * 0.045, (0.43 + DECK_TOP) / 2, z - 0.02),
      );
    } else {
      for (const y of [0.56, 0.94]) {
        kit.coated.add(chamferBox(0.026, 0.04, 0.034), kit.tone(POWDER), place(side * 0.045, y, z - 0.038));
      }
    }
  }
}

function addCold(kit: Kit, palette: Palette): void {
  const z = -0.085;
  const body: Body = { sides: 6, apothem: 0.3, cut: 0.02, x: 0, z };
  const wrap: Body = { ...body, apothem: 0.285 };
  const centre = place(0, 0, z);
  kit.coated.add(vessel(6, 0.02, [[0.255, DECK_TOP], [0.27, 0.13], [0.27, 0.2]]), kit.tone(POWDER), centre);
  addBlanket(kit, palette, wrap, 0.195, 0.305, 0.07);
  kit.composite.add(
    vessel(6, 0.02, [
      [0.284, 0.3], [0.3, 0.314], [0.3, 0.5], [0.289, 0.506], [0.289, 0.514], [0.3, 0.52], [0.3, 0.744],
      [0.289, 0.75], [0.289, 0.758], [0.3, 0.764], [0.3, 0.966], [0.284, 0.98],
    ]),
    kit.tone(palette.shell),
    centre,
  );
  addBlanket(kit, palette, wrap, 0.975, 1.06, 0.07);
  kit.composite.add(
    vessel(6, 0.02, [[0.29, 1.055], [0.3, 1.065], [0.3, 1.085], [0.175, 1.168], [0.158, 1.175]]),
    kit.tone(palette.shellDeep),
    centre,
  );
  kit.metal.add(
    turn([
      [0, 1.165], [0.1, 1.165], [0.1, 1.185], [0.075, 1.19], [0.075, 1.225], [0.062, 1.232], [0.062, 1.255],
      [0.054, 1.262], [0, 1.262],
    ]),
    kit.tone(STEEL),
    centre,
  );
  addBand(kit, palette, body, 0.41, 0.13);
  addBand(kit, palette, body, 0.86, 0.13);

  // Boil-off line: leaves the neck and runs down the right side to the skid.
  kit.metal.add(
    tube([
      [0.06, 1.206, z], [0.22, 1.2, z], [0.36, 1.1, -0.12], [0.42, 0.92, -0.16], [0.43, 0.6, -0.16],
      [0.43, 0.3, -0.16], [0.43, 0.11, -0.16],
    ], 0.016, 56),
    kit.tone(STEEL),
  );
  for (const side of [-1, 1]) {
    kit.metal.add(rod(0.011, 0.2, 14), kit.tone(STEEL), place(side * 0.43, RAIL_Y, z, 0, 0, QUARTER));
    kit.coated.add(rod(0.02, 0.07, 6), kit.tone(OCHRE), place(side * 0.435, RAIL_Y, z, 0, 0, QUARTER));
    kit.metal.add(rod(0.026, 0.09), kit.tone(STEEL), place(side * 0.065, 0.25, 0.245, QUARTER));
    kit.metal.add(rod(0.037, 0.014), kit.tone(NICKEL), place(side * 0.065, 0.25, 0.236, QUARTER));
    kit.coated.add(chamferBox(0.1, 0.06, 0.034), kit.tone(RUBBER), place(side * 0.1, RAIL_Y, -0.394));
  }
}

function addHot(kit: Kit, palette: Palette): void {
  const z = -0.1;
  for (const side of [-1, 1]) {
    const x = side * 0.255;
    const centre = place(x, 0, z);
    const body: Body = { sides: 8, apothem: 0.215, cut: 0.012, x, z };
    kit.coated.add(vessel(8, 0.012, [[0.18, DECK_TOP], [0.192, 0.128], [0.192, 0.19]]), kit.tone(POWDER), centre);
    addBlanket(kit, palette, { ...body, apothem: 0.202 }, 0.185, 0.272, 0.06);
    kit.composite.add(
      vessel(8, 0.012, [
        [0.201, 0.266], [0.215, 0.278], [0.215, 0.536], [0.205, 0.541], [0.205, 0.549], [0.215, 0.554],
        [0.215, 0.79], [0.2, 0.802],
      ]),
      kit.tone(palette.shell),
      centre,
    );
    // Heat-standoff collar: spaced plates keep the hot head away from the jacket.
    kit.coated.add(prism(polygon(8, 0.165, 0.012), 0.8, 0.94), kit.tone(RUBBER), centre);
    for (const y of [0.822, 0.852, 0.882, 0.912]) {
      kit.metal.add(
        vessel(8, 0.012, [[0.222, y - 0.006], [0.226, y - 0.003], [0.226, y + 0.003], [0.222, y + 0.006]]),
        kit.tone(STEEL),
        centre,
      );
    }
    kit.composite.add(
      vessel(8, 0.012, [[0.206, 0.934], [0.215, 0.942], [0.215, 0.964], [0.132, 1.03], [0.12, 1.036]]),
      kit.tone(palette.shellDeep),
      centre,
    );
    kit.metal.add(
      turn([[0, 1.03], [0.068, 1.03], [0.068, 1.046], [0.046, 1.05], [0.046, 1.078], [0, 1.078]]),
      kit.tone(NICKEL),
      centre,
    );
    addBand(kit, palette, body, 0.4, 0);
    addBand(kit, palette, body, 0.7, 0);

    kit.metal.add(
      tube([
        [side * 0.085, LINE_Y, 0.285], [side * 0.11, LINE_Y, 0.225], [side * 0.2, 0.25, 0.16],
        [side * 0.255, 0.235, 0.08],
      ], 0.022, 24),
      kit.tone(STEEL),
    );
    kit.coated.add(chamferBox(0.056, 0.06, 0.1), kit.tone(RUBBER), place(side * 0.496, RAIL_Y, z));
    kit.coated.add(chamferBox(0.12, 0.06, 0.1), kit.tone(RUBBER), place(x, RAIL_Y, -0.36));
  }

  // Bridge pipe: quarter bends of radius 0.07 sampled every 30 degrees.
  kit.metal.add(
    tube([
      [-0.255, 1.04, z], [-0.255, 1.067, z], [-0.2456, 1.102, z], [-0.22, 1.1276, z], [-0.185, 1.137, z],
      [-0.06, 1.137, z], [0.06, 1.137, z],
      [0.185, 1.137, z], [0.22, 1.1276, z], [0.2456, 1.102, z], [0.255, 1.067, z], [0.255, 1.04, z],
    ], 0.028, 64),
    kit.tone(STEEL),
  );
  const bellows: Pair[] = [[0, -0.055], [0.034, -0.055]];
  for (let i = 0; i < 6; i += 1) {
    const y = -0.045 + i * 0.018;
    bellows.push([0.044, y - 0.003], [0.044, y + 0.003], [0.035, y + 0.009]);
  }
  bellows.push([0, 0.0555]);
  kit.coated.add(turn(bellows, 24), kit.tone(POWDER), place(0, 1.137, z, 0, 0, -QUARTER));
}

function addGas(kit: Kit, palette: Palette): void {
  const radius = 0.124;
  const headerY = 1.1;
  const bottles: readonly Pair[] = [[-0.384, -0.05], [-0.128, -0.15], [0.128, -0.15], [0.384, -0.05]];
  const profile: Pair[] = [
    [0, 0.125], [0.09, 0.125], [0.112, 0.134], [radius, 0.158], [radius, 0.52], [0.118, 0.525], [0.118, 0.535],
    [radius, 0.54], [radius, 0.86],
  ];
  for (let i = 1; i <= 8; i += 1) {
    const angle = (i / 8) * QUARTER;
    profile.push([0.03 + (radius - 0.03) * Math.cos(angle), 0.86 + 0.125 * Math.sin(angle)]);
  }
  profile.push([0, 0.985]);

  for (const [x, z] of bottles) {
    const centre = place(x, 0, z);
    // 28 flats read as round; their apothem clears the cylinder everywhere.
    const body: Body = { sides: 28, apothem: radius, cut: 0, x, z };
    kit.coated.add(rod(0.112, 0.024, 28), kit.tone(RUBBER), place(x, DECK_TOP + 0.01, z));
    kit.composite.add(turn(profile, 32), kit.tone(palette.shell), centre);
    addBlanket(kit, palette, { ...body, apothem: radius + 0.002 }, 0.19, 0.31, 0.05);
    addBand(kit, palette, body, 0.4, 0);
    addBand(kit, palette, body, 0.74, 0);
    kit.metal.add(
      turn([[0, 0.975], [0.044, 0.975], [0.044, 1.015], [0.036, 1.022], [0.026, 1.026], [0.026, 1.09], [0, 1.09]]),
      kit.tone(STEEL),
      centre,
    );
    kit.composite.add(
      turn([[0, 1.074], [0.034, 1.074], [0.038, 1.08], [0.038, 1.13], [0.03, 1.142], [0, 1.142]], 8),
      kit.tone(palette.shellDeep),
      centre,
    );
    kit.metal.add(rod(0.018, 0.036, 6), kit.tone(NICKEL), place(x, 1.155, z));

    const front = z + radius - 0.004;
    const back = z - radius + 0.004;
    const barRear = 0.125;
    const railFront = REAR_Z + 0.011;
    kit.coated.add(
      chamferBox(0.09, 0.05, barRear - front),
      kit.tone(RUBBER),
      place(x, RAIL_Y, (barRear + front) / 2),
    );
    kit.coated.add(
      chamferBox(0.09, 0.05, back - railFront),
      kit.tone(RUBBER),
      place(x, RAIL_Y, (back + railFront) / 2),
    );
  }

  kit.coated.add(chamferBox(RAIL_X * 2, 0.036, 0.024), kit.tone(POWDER), place(0, RAIL_Y, 0.135));
  kit.metal.add(tube(bottles.map(([x, z]) => [x, headerY, z] as const), 0.02, 48), kit.tone(STEEL));
  kit.metal.add(chamferBox(0.062, 0.056, 0.075), kit.tone(NICKEL), place(0, headerY, -0.155));
  kit.metal.add(
    tube([
      [0, headerY, -0.15], [0, 1.09, -0.04], [0, 1.02, 0.045], [0, 0.9, 0.06], [0, 0.45, 0.06], [0, 0.33, 0.09],
      [0, 0.28, 0.19], [0, LINE_Y, 0.285],
    ], 0.02, 64),
    kit.tone(STEEL),
  );
}

/* ------------------------------------------------------------- moving parts */

/** Quarter-turn lever and its notched cam. Closed is upright, open lies along the pipe. */
function leverGeometry(side: -1 | 1, grip: number): BufferGeometry {
  // The outline closes itself: repeating its first point would add an empty side wall.
  const shape = new Shape();
  const opening = Math.asin(NOTCH_HALF / CAM_RADIUS);
  shape.absarc(0, 0, CAM_RADIUS, opening, TAU - opening, false);
  shape.lineTo(CAM_RADIUS - NOTCH_DEPTH, -NOTCH_HALF);
  shape.lineTo(CAM_RADIUS - NOTCH_DEPTH, NOTCH_HALF);
  const cam = new ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false, curveSegments: 30 });
  // The notch faces the shuttle, which sits between the two valves.
  return new SolidBatch(EVEN)
    .add(cam, new Color(STEEL), place(0, 0, -0.006, 0, 0, side < 0 ? 0 : Math.PI))
    .add(rod(0.022, 0.034), new Color(RUBBER), place(0, 0, 0.023, QUARTER))
    .add(chamferBox(0.026, 0.135, 0.01), new Color(POWDER), place(0, 0.085, 0.02))
    .add(chamferBox(0.036, 0.066, 0.017, 0.005), new Color(grip), place(0, 0.132, 0.021))
    .build();
}

function shuttleGeometry(): BufferGeometry {
  return new SolidBatch(EVEN)
    .add(chamferBox(SHUTTLE_HALF * 2, 0.018, 0.01, 0.002), new Color(NICKEL))
    .add(chamferBox(0.04, 0.034, 0.016), new Color(OCHRE), place(0, 0, 0.005))
    .build();
}

/** Sliding half of a magnetic coupling, with alternating poles around its rim. */
function collarGeometry(): BufferGeometry {
  const batch = new SolidBatch(EVEN).add(
    turn([[0.041, -0.014], [0.057, -0.014], [0.061, -0.01], [0.061, 0.01], [0.057, 0.014], [0.041, 0.014]]),
    new Color(STEEL),
    place(0, 0, 0, 0, 0, -QUARTER),
  );
  for (let i = 0; i < 8; i += 1) {
    batch.add(
      chamferBox(0.018, 0.01, 0.014, 0.0015),
      new Color(i % 2 === 0 ? RUBBER : NICKEL),
      place(0, 0, 0, (i / 8) * TAU).multiply(place(0, 0.059, 0)),
    );
  }
  return batch.build();
}

function followerGeometry(): BufferGeometry {
  const batch = new SolidBatch(EVEN).add(
    chamferBox(0.158, 0.012, 0.006, 0.0015),
    new Color(OCHRE),
    place(0, 0, 0.018),
  );
  for (const side of [-1, 1]) {
    batch.add(chamferBox(0.016, 0.03, 0.034), new Color(OCHRE), place(side * 0.071, 0, 0.002));
    batch.add(chamferBox(0.005, 0.018, 0.02, 0.001), new Color(RUBBER), place(side * 0.08, 0, 0.002));
  }
  return batch.build();
}

/** Two-faced roller: dark when empty, ivory once the level has passed it. */
function flagGeometry(): BufferGeometry {
  return new SolidBatch(EVEN)
    .add(chamferBox(0.088, 0.021, 0.006, 0.0015), new Color(POWDER), place(0, 0, 0.003))
    .add(chamferBox(0.088, 0.021, 0.006, 0.0015), new Color(IVORY), place(0, 0, -0.003))
    .build();
}

function needleGeometry(): BufferGeometry {
  return new SolidBatch(EVEN)
    .add(chamferBox(0.0036, 0.048, 0.0016, 0.0003), new Color(RUBBER), place(0, 0.015, 0))
    .add(rod(0.0065, 0.004, 14), new Color(OXIDE), place(0, 0, 0.001, QUARTER))
    .build();
}

function pressureRodGeometry(): BufferGeometry {
  return new SolidBatch(EVEN)
    .add(
      turn([[0, -0.06], [0.009, -0.06], [0.009, 0.012], [0.016, 0.014], [0.016, 0.024], [0.012, 0.028], [0, 0.028]], 18),
      new Color(NICKEL),
    )
    .build();
}

/* ------------------------------------------------------------------ factory */

/** A value arriving from untyped data may be unknown; it is shown as `cold`. */
function knownVariant(variant: PropellantVariant): PropellantVariant {
  return variant === 'hot' || variant === 'gas' ? variant : 'cold';
}

export function propellantRack(seed: number, variant: PropellantVariant): PropellantRack {
  const kind = knownVariant(variant);
  const palette = PALETTES[kind];
  const random = createRandom(seed);
  const phaseOffset = random();
  const kit = createKit(random);
  const columnZ = { cold: 0.262, hot: 0.15, gas: 0.175 }[kind];

  addFoundation(kit, palette, kind);
  addManifold(kit, palette);
  addLevelColumn(kit, columnZ, kind !== 'cold');
  if (kind === 'cold') addCold(kit, palette);
  else if (kind === 'hot') addHot(kit, palette);
  else addGas(kit, palette);

  const finish = (name: string, roughness: number, metalness: number): MeshStandardMaterial => {
    const material = new MeshStandardMaterial({ vertexColors: true, roughness, metalness });
    material.name = `propellant-rack/${name}`;
    return material;
  };
  const composite = finish('composite', 0.54, 0);
  const fabric = finish('fabric', 0.93, 0);
  const coated = finish('coated', 0.64, 0.12);
  const metal = finish('metal', 0.36, 0.82);
  // Kept separate: sharing a material between instanced and plain meshes makes the
  // renderer switch shader programs on it every frame.
  const flagPaint = finish('flag', 0.6, 0);
  const materials = [composite, fabric, coated, metal, flagPaint];

  const group = new Group();
  group.name = 'propellant-rack';
  const meshes: Mesh[] = [];
  const mount = (mesh: Mesh, name: string): void => {
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    meshes.push(mesh);
    group.add(mesh);
  };
  const fixed = (name: string, batch: SolidBatch, material: MeshStandardMaterial): void => {
    const mesh = new Mesh(batch.build(), material);
    mesh.matrixAutoUpdate = false;
    mount(mesh, name);
  };
  const moving = (
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
  ): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mount(mesh, name);
    return mesh;
  };

  fixed('static-composite', kit.composite, composite);
  fixed('static-fabric', kit.fabric, fabric);
  fixed('static-coated', kit.coated, coated);
  fixed('static-metal', kit.metal, metal);

  const feedLever = moving('feed-lever', leverGeometry(-1, IVORY), coated, -VALVE_X, LINE_Y, CAM_Z);
  const ventLever = moving('vent-lever', leverGeometry(1, OXIDE), coated, VALVE_X, LINE_Y, CAM_Z);
  const shuttle = moving('interlock-shuttle', shuttleGeometry(), metal, 0, LINE_Y, CAM_Z);
  const feedCollar = moving('feed-coupling', collarGeometry(), metal, -COLLAR_X, LINE_Y, LINE_Z);
  const ventCollar = moving('vent-coupling', collarGeometry(), metal, COLLAR_X, LINE_Y, LINE_Z);
  const follower = moving('level-follower', followerGeometry(), coated, 0, FLAG_BASE, columnZ);
  const needle = moving('gauge-needle', needleGeometry(), coated, 0, GAUGE_Y, LINE_Z + 0.036);
  const pressureRod = moving('pressure-rod', pressureRodGeometry(), metal, ROD_X, ROD_Y, LINE_Z);

  const flags = new InstancedMesh(flagGeometry(), flagPaint, FLAG_COUNT);
  flags.instanceMatrix.setUsage(DynamicDrawUsage);
  const flagMatrices = flags.instanceMatrix.array;
  const flagPlacement = new Matrix4();
  for (let i = 0; i < FLAG_COUNT; i += 1) {
    flags.setMatrixAt(i, flagPlacement.makeTranslation(0, FLAG_BASE + (i + 0.5) * FLAG_PITCH, columnZ));
  }
  flags.computeBoundingSphere();
  mount(flags, 'level-flags');

  let shownLevel = -1;
  let disposed = false;

  /** Rotates each roller about X as the level crosses it; writes in place. */
  const showLevel = (level: number): void => {
    if (level === shownLevel) return;
    shownLevel = level;
    follower.position.y = FLAG_BASE + level * FLAG_SPAN;
    for (let i = 0; i < FLAG_COUNT; i += 1) {
      const angle = Math.PI * smooth01(level * FLAG_COUNT - i);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const base = i * 16;
      flagMatrices[base + 5] = cos;
      flagMatrices[base + 6] = sin;
      flagMatrices[base + 9] = -sin;
      flagMatrices[base + 10] = cos;
    }
    flags.instanceMatrix.needsUpdate = true;
  };

  const tick = (seconds: number, fill: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const level = unit(fill);
    const demand = unit(activity) * smooth01(level / DRY_FILL);
    const engage = smooth01(demand / INTERLOCK_DEMAND);
    const throttle = unit((demand - INTERLOCK_DEMAND) / (1 - INTERLOCK_DEMAND));

    let phase = REDUCED_PHASE;
    if (!reduced) {
      const turns = (Number.isFinite(seconds) ? seconds / PERIOD : 0) + phaseOffset;
      phase = turns - Math.floor(turns);
    }
    const ventPhase = phase >= 0.5 ? phase - 0.5 : phase + 0.5;
    const feedOpen = valveStroke(phase) * throttle;
    const ventOpen = valveStroke(ventPhase) * throttle;
    const pressure = level * (0.6 + 0.3 * throttle * pressureStroke(phase));
    const flutter = reduced
      ? 0
      : FLUTTER_ANGLE * (feedOpen + ventOpen) * Math.sin(phase * TAU * FLUTTER_CYCLES);

    shuttle.position.x = SHUTTLE_TRAVEL * engage * shuttleStroke(phase);
    feedCollar.position.x = -COLLAR_X - COLLAR_TRAVEL * engage * couplingStroke(phase);
    ventCollar.position.x = COLLAR_X + COLLAR_TRAVEL * engage * couplingStroke(ventPhase);
    feedLever.rotation.z = QUARTER * feedOpen;
    ventLever.rotation.z = -QUARTER * ventOpen;
    needle.rotation.z = NEEDLE_LIMIT * (1 - 2 * pressure) + flutter;
    pressureRod.position.y = ROD_Y + ROD_TRAVEL * pressure;
    showLevel(level);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (const mesh of meshes) {
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    flags.dispose();
    for (const material of materials) material.dispose();
  };

  tick(0, 0, 0, true);
  return { group, tick, dispose };
}
