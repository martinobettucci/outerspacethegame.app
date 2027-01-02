/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * Metal stock skid: cast billets strapped to a low power-assisted sled, under a
 * small gantry whose quality-control probe walks along a rail.
 *
 * LOCAL AXES (units are those of the parent group)
 *   +X  right, the direction of the probe rail
 *   +Y  up, y = 0 is the ground under the runners
 *   +Z  front: load gauge, open ends of the stock, probe indicator
 *   Everything stays inside METAL_SKID_ENVELOPE for every accepted input.
 *
 * INTEGRATION
 *   const skid = metalSkid(seed, 'aluminium');
 *   scene.add(skid.group);
 *   skid.tick(clockSeconds, fill, activity, prefersReducedMotion); // each frame
 *   skid.dispose();                                               // once done
 *   Until the first tick the sled is empty and the probe is parked. The host owns
 *   lights, renderer and environment: the metals need a `scene.environment` (or
 *   several area-like lights) to look like metal.
 *
 * STATUS INPUTS
 *   seconds   absolute time. The pose depends only on the current arguments, so
 *             seeking backwards, skipping and repeating are all safe.
 *   fill      0..1. Number of pieces, last piece sliding home, clamp height, load
 *             gauge and suspension travel.
 *   activity  0..1. Reach of the probe, plunge, focus and pump stroke. It scales
 *             amplitude and never frequency, so changing it cannot cause a jump.
 *   reduced   true freezes every time-driven movement in an inspection pose which
 *             still reads fill and activity.
 *   NaN counts as 0, out-of-range values are clamped, and a non-finite time is 0.
 *
 * ACCESSIBILITY
 *   State is carried by shape and position, never by colour alone. The prop has no
 *   DOM presence: the host must supply the text equivalent.
 *
 * OWNERSHIP
 *   All geometries, materials and instance buffers are created here once and are
 *   released by dispose(), which also detaches the group. Objects the host adds to
 *   the group remain the host's responsibility.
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
  ShapeUtils,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';

export type MetalSkidVariant = 'steel_l' | 'steel_h' | 'aluminium' | 'gold';

export interface MetalSkid {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Local bounds guaranteed for every variant and every pose. */
export const METAL_SKID_ENVELOPE = {
  halfWidth: 0.58,
  halfDepth: 0.47,
  height: 1.29,
} as const;

type Rgb = readonly [number, number, number];
type Point = readonly [number, number];
type Random = () => number;

// ---------------------------------------------------------------------------
// Layout, in local units
// ---------------------------------------------------------------------------

const FRAME_TOP = 0.188;
const DECK_TOP = 0.2;
/** Top of the rubber bearers, where the first course of stock rests. */
const STOCK_BASE = 0.225;
const POST_X = 0.505;
const GANTRY_Z = 0.16;
const BRACE_Z = -0.16;
const STAKE_Z = 0.27;
/** Beam height above a full stack: the gantry is sized for its variant. */
const BEAM_CLEARANCE = 0.31;
const PROBE_Z = 0.075;
const HOME_X = -0.35;
const PACK_X = 0.525;
const PACK_Z = 0.28;
const PACK_TOP = 0.318;

/** How far the piece being loaded still sticks out towards +Z. */
const SLIDE_TRAVEL = 0.09;
const SUSPENSION_TRAVEL = 0.014;
const GAUGE_TRAVEL = 0.24;
const QUILL_REST_Y = -0.16;
const QUILL_STROKE = 0.1;
const PLUNGER_STROKE = 0.018;
const INDICATOR_NARROW = 0.22;
const LOAD_EPSILON = 1e-9;

// ---------------------------------------------------------------------------
// Inspection cycle: the probe visits four stations, out and back
// ---------------------------------------------------------------------------

const STATION_COUNT = 4;
const STATION_ORDER = [0, 1, 2, 3, 2, 1] as const;
const LEG_SECONDS = 2.4;
const CYCLE_SECONDS = LEG_SECONDS * STATION_ORDER.length;
const PUMP_SECONDS = 1.6;
const REDUCED_STATION = 2;

// ---------------------------------------------------------------------------
// Linear albedos
// ---------------------------------------------------------------------------

const WHITE: Rgb = [1, 1, 1];
const HULL: Rgb = [0.075, 0.09, 0.092];
const HULL_LIGHT: Rgb = [0.15, 0.17, 0.17];
const INSTRUMENT: Rgb = [0.5, 0.49, 0.44];
const AMBER: Rgb = [0.8, 0.33, 0.025];
const RED: Rgb = [0.48, 0.035, 0.022];
const SLATE: Rgb = [0.1, 0.19, 0.3];
const BOTTLE_GREEN: Rgb = [0.02, 0.11, 0.07];

const HEAT_STRAW: Rgb = [0.92, 0.74, 0.5];
const HEAT_BURNT: Rgb = [0.26, 0.23, 0.27];

// ---------------------------------------------------------------------------
// Scalar helpers (allocation free, used by tick)
// ---------------------------------------------------------------------------

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/** Clamped quintic ease: zero speed and zero acceleration at both ends. */
function ease(value: number): number {
  const t = clamp01(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function positiveModulo(value: number, period: number): number {
  return ((value % period) + period) % period;
}

function at(values: ArrayLike<number>, index: number): number {
  const value = values[index];
  if (value === undefined) throw new RangeError(`metalSkid: index ${index} is out of range`);
  return value;
}

/** Mulberry32, with fractional seeds kept distinct. */
function createRandom(seed: number): Random {
  const safe = Number.isFinite(seed) ? seed : 0;
  const whole = Math.trunc(safe) >>> 0;
  const fraction = Math.trunc((Math.abs(safe) % 1) * 4294967296) >>> 0;
  let state = (whole ^ Math.imul(fraction, 0x9e3779b1)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function spread(random: Random, amplitude: number): number {
  return (random() * 2 - 1) * amplitude;
}

function shade(color: Rgb, factor: number): Rgb {
  return [color[0] * factor, color[1] * factor, color[2] * factor];
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
}

/** Clean metal, then straw oxide, then burnt oxide, as an albedo multiplier. */
function heatTint(heat: number): Rgb {
  const level = clamp01(heat);
  return level < 0.5
    ? mix(WHITE, HEAT_STRAW, level * 2)
    : mix(HEAT_STRAW, HEAT_BURNT, level * 2 - 1);
}

// ---------------------------------------------------------------------------
// Geometry construction (build time only)
// ---------------------------------------------------------------------------

/** Accumulates solids into one indexed geometry with position, normal, colour. */
class SolidBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    color: Rgb,
  ): number {
    const index = this.positions.length / 3;
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.colors.push(color[0], color[1], color[2]);
    return index;
  }

  /** Winds the triangle to agree with its vertex normals; drops slivers. */
  triangle(a: number, b: number, c: number): void {
    const p = this.positions;
    const n = this.normals;
    const ax = at(p, a * 3);
    const ay = at(p, a * 3 + 1);
    const az = at(p, a * 3 + 2);
    const ux = at(p, b * 3) - ax;
    const uy = at(p, b * 3 + 1) - ay;
    const uz = at(p, b * 3 + 2) - az;
    const vx = at(p, c * 3) - ax;
    const vy = at(p, c * 3 + 1) - ay;
    const vz = at(p, c * 3 + 2) - az;
    const gx = uy * vz - uz * vy;
    const gy = uz * vx - ux * vz;
    const gz = ux * vy - uy * vx;
    if (gx * gx + gy * gy + gz * gz < 1e-20) return;
    const facing =
      gx * (at(n, a * 3) + at(n, b * 3) + at(n, c * 3)) +
      gy * (at(n, a * 3 + 1) + at(n, b * 3 + 1) + at(n, c * 3 + 1)) +
      gz * (at(n, a * 3 + 2) + at(n, b * 3 + 2) + at(n, c * 3 + 2));
    if (facing >= 0) this.indices.push(a, b, c);
    else this.indices.push(a, c, b);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }

  /** Bakes a temporary geometry in place, then releases it. */
  add(source: BufferGeometry, placement: Matrix4, color: Rgb): this {
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const index = source.getIndex();
    const normalMatrix = new Matrix3().getNormalMatrix(placement);
    const point = new Vector3();
    const direction = new Vector3();
    const first = this.positions.length / 3;
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i).applyMatrix4(placement);
      direction.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      this.vertex(point.x, point.y, point.z, direction.x, direction.y, direction.z, color);
    }
    const count = index ? index.count : position.count;
    for (let i = 0; i + 2 < count; i += 3) {
      this.triangle(
        first + (index ? index.getX(i) : i),
        first + (index ? index.getX(i + 1) : i + 1),
        first + (index ? index.getX(i + 2) : i + 2),
      );
    }
    source.dispose();
    return this;
  }

  /** Axis-aligned chamfered box given by its centre and full size. */
  box(center: Rgb, size: Rgb, chamfer: number, color: Rgb): this {
    return this.add(chamferedBox(size, chamfer), place(center[0], center[1], center[2]), color);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

function place(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 {
  return new Matrix4()
    .makeRotationFromEuler(new Euler(rx, ry, rz))
    .setPosition(x, y, z);
}

/**
 * Box whose chamfers blend the normals of the faces they join, so that edges
 * catch a highlight as a machined radius would, for 44 triangles.
 */
function chamferedBox(size: Rgb, chamfer: number): BufferGeometry {
  const solid = new SolidBuilder();
  const cut = Math.min(chamfer, Math.min(size[0], size[1], size[2]) * 0.45);
  const hx = size[0] / 2;
  const hy = size[1] / 2;
  const hz = size[2] / 2;
  // Vertex id = axis * 8 + sign bits (x = 1, y = 2, z = 4).
  for (let axis = 0; axis < 3; axis++) {
    for (let bits = 0; bits < 8; bits++) {
      const sx = bits & 1 ? 1 : -1;
      const sy = bits & 2 ? 1 : -1;
      const sz = bits & 4 ? 1 : -1;
      solid.vertex(
        sx * (axis === 0 ? hx : hx - cut),
        sy * (axis === 1 ? hy : hy - cut),
        sz * (axis === 2 ? hz : hz - cut),
        axis === 0 ? sx : 0,
        axis === 1 ? sy : 0,
        axis === 2 ? sz : 0,
        WHITE,
      );
    }
  }
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3;
    const bitA = 1 << a;
    const bitB = 1 << b;
    const bitC = 1 << ((a + 2) % 3);
    for (let side = 0; side < 2; side++) {
      const face = a * 8 + side * bitA;
      solid.quad(face, face + bitB, face + bitB + bitC, face + bitC);
      for (let other = 0; other < 2; other++) {
        const signs = side * bitA + other * bitB;
        solid.quad(
          a * 8 + signs,
          a * 8 + signs + bitC,
          b * 8 + signs + bitC,
          b * 8 + signs,
        );
      }
    }
  }
  for (let bits = 0; bits < 8; bits++) solid.triangle(bits, 8 + bits, 16 + bits);
  return solid.build();
}

function cylinder(radius: number, height: number, segments: number): BufferGeometry {
  return new CylinderGeometry(radius, radius, height, segments);
}

// ---------------------------------------------------------------------------
// Cast stock: cross-sections lofted along Z
// ---------------------------------------------------------------------------

interface RingPoint {
  readonly x: number;
  readonly y: number;
  readonly nx: number;
  readonly ny: number;
  /** 1 on an arris, 0 on the clean part of a face. */
  readonly edge: number;
}

interface StockShape {
  readonly outer: readonly RingPoint[];
  readonly inner: readonly RingPoint[] | null;
  /** A convex solid section receives a sawn face with a clean centre. */
  readonly convex: boolean;
  readonly endChamfer: number;
}

interface Station {
  readonly z: number;
  readonly inset: number;
  /** ±1 on an end face, 0 along the body. */
  readonly nz: number;
  readonly heat: number;
}

/** Corners are counter-clockwise; `inward` produces the wall of a cavity. */
function polygonRing(
  corners: readonly Point[],
  chamfer: number,
  band: number,
  inward: boolean,
): RingPoint[] {
  const ring: RingPoint[] = [];
  const sign = inward ? -1 : 1;
  corners.forEach((start, index) => {
    const end = corners[(index + 1) % corners.length] ?? start;
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (length === 0) return;
    const dx = (end[0] - start[0]) / length;
    const dy = (end[1] - start[1]) / length;
    const cut = Math.min(chamfer, length * 0.3);
    const clean = Math.min(cut + band, length * 0.46);
    const push = (distance: number, edge: number): void => {
      ring.push({
        x: start[0] + dx * distance,
        y: start[1] + dy * distance,
        nx: dy * sign,
        ny: -dx * sign,
        edge,
      });
    };
    push(cut, 1);
    push(clean, 0);
    push(length - clean, 0);
    push(length - cut, 1);
  });
  return ring;
}

function circleRing(radius: number, segments: number, inward: boolean): RingPoint[] {
  const sign = inward ? -1 : 1;
  return Array.from({ length: segments }, (_, index) => {
    const angle = (index / segments) * Math.PI * 2;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    return { x: x * radius, y: y * radius, nx: x * sign, ny: y * sign, edge: 0 };
  });
}

/** Trapezoid centred on the origin; a rectangle when both widths agree. */
function trapezoid(bottomWidth: number, topWidth: number, height: number): Point[] {
  const b = bottomWidth / 2;
  const t = topWidth / 2;
  const h = height / 2;
  return [
    [-b, -h],
    [b, -h],
    [t, h],
    [-t, h],
  ];
}

function hexagon(apothem: number): Point[] {
  const radius = apothem / Math.cos(Math.PI / 6);
  return Array.from({ length: 6 }, (_, index): Point => {
    const angle = (index * Math.PI) / 3;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

function solidShape(corners: readonly Point[], chamfer: number, convex: boolean): StockShape {
  return {
    outer: polygonRing(corners, chamfer, 0.012, false),
    inner: null,
    convex,
    endChamfer: chamfer * 0.6,
  };
}

function stockStations(length: number, chamfer: number, random: Random): Station[] {
  const half = length / 2;
  // Insets are only ever positive: neighbours must never interpenetrate.
  const wobble = (): number => random() * 0.0014;
  return [
    { z: -half, inset: chamfer, nz: -1, heat: 0.4 },
    { z: -half + chamfer, inset: 0, nz: 0, heat: 1 },
    { z: -half + length * 0.05, inset: 0, nz: 0, heat: 0.55 },
    { z: -half + length * 0.13, inset: wobble(), nz: 0, heat: 0 },
    { z: -half + length * 0.38, inset: wobble(), nz: 0, heat: 0.06 },
    { z: -half + length * 0.64, inset: wobble(), nz: 0, heat: 0 },
    { z: half - length * 0.13, inset: wobble(), nz: 0, heat: 0 },
    { z: half - length * 0.05, inset: 0, nz: 0, heat: 0.55 },
    { z: half - chamfer, inset: 0, nz: 0, heat: 1 },
    { z: half, inset: chamfer, nz: 1, heat: 0.4 },
  ];
}

/** Returns the id of the first vertex; ids then run ring by ring. */
function loftRing(
  solid: SolidBuilder,
  ring: readonly RingPoint[],
  stations: readonly Station[],
  scorch: number,
  exposure: number,
): number {
  let first = -1;
  for (const station of stations) {
    for (const point of ring) {
      const heat = Math.max(station.heat, point.edge * 0.45) * scorch;
      const id = solid.vertex(
        point.x - point.nx * station.inset,
        point.y - point.ny * station.inset,
        station.z,
        station.nz === 0 ? point.nx : 0,
        station.nz === 0 ? point.ny : 0,
        station.nz,
        shade(heatTint(heat), exposure),
      );
      if (first < 0) first = id;
    }
  }
  const size = ring.length;
  for (let s = 0; s + 1 < stations.length; s++) {
    for (let i = 0; i < size; i++) {
      const next = (i + 1) % size;
      const near = first + s * size;
      const far = near + size;
      solid.quad(near + i, near + next, far + next, far + i);
    }
  }
  return first;
}

function capConvex(
  solid: SolidBuilder,
  ring: readonly RingPoint[],
  station: Station,
  rim: number,
  scorch: number,
): void {
  const tint = heatTint(0.1 * scorch);
  const center = solid.vertex(0, 0, station.z, 0, 0, station.nz, tint);
  const face = center + 1;
  for (const point of ring) {
    solid.vertex(point.x * 0.78, point.y * 0.78, station.z, 0, 0, station.nz, tint);
  }
  for (let i = 0; i < ring.length; i++) {
    const next = (i + 1) % ring.length;
    solid.quad(rim + i, rim + next, face + next, face + i);
    solid.triangle(center, face + i, face + next);
  }
}

function capOutline(ring: readonly RingPoint[], inset: number): Vector2[] {
  return ring.map(
    (point) => new Vector2(point.x - point.nx * inset, point.y - point.ny * inset),
  );
}

function loftStock(
  shape: StockShape,
  length: number,
  scorch: number,
  random: Random,
): BufferGeometry {
  const solid = new SolidBuilder();
  const stations = stockStations(length, shape.endChamfer, random);
  const outer = loftRing(solid, shape.outer, stations, scorch, 1);
  // Cavities receive less light than the outside; this stands in for occlusion.
  const inner = shape.inner ? loftRing(solid, shape.inner, stations, scorch, 0.5) : -1;
  stations.forEach((station, index) => {
    if (station.nz === 0) return;
    const outerRim = outer + index * shape.outer.length;
    if (shape.convex && !shape.inner) {
      capConvex(solid, shape.outer, station, outerRim, scorch);
      return;
    }
    const innerRim = shape.inner ? inner + index * shape.inner.length : 0;
    const contour = capOutline(shape.outer, station.inset);
    const holes = shape.inner ? [capOutline(shape.inner, station.inset)] : [];
    const vertexId = (corner: number): number =>
      corner < shape.outer.length ? outerRim + corner : innerRim + corner - shape.outer.length;
    for (const face of ShapeUtils.triangulateShape(contour, holes)) {
      solid.triangle(vertexId(at(face, 0)), vertexId(at(face, 1)), vertexId(at(face, 2)));
    }
  });
  return solid.build();
}

// ---------------------------------------------------------------------------
// Variants
// ---------------------------------------------------------------------------

/** One piece of stock at rest, listed in loading order. */
interface Seat {
  readonly shape: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly flipped: boolean;
  readonly top: number;
}

interface VariantSpec {
  readonly variant: MetalSkidVariant;
  readonly brace: Rgb;
  readonly albedo: Rgb;
  readonly metalness: number;
  readonly roughness: number;
  /** Strength of the heat marks, 0..1. */
  readonly scorch: number;
  readonly length: number;
  readonly shapes: readonly StockShape[];
  readonly seats: readonly Seat[];
  readonly jitterX: number;
  readonly jitterZ: number;
  readonly jitterYaw: number;
  readonly stakeX: number;
  readonly stakeHeight: number;
  readonly stakeDepth: number;
  readonly padHalfWidth: number;
  readonly sweepHalfWidth: number;
}

/** Bright, narrow I-beams in a tall stack between amber stakes. */
function lightSteel(): VariantSpec {
  const height = 0.125;
  const a = 0.0525;
  const b = height / 2;
  const flange = b - 0.021;
  const web = 0.011;
  const section: Point[] = [
    [-a, -b],
    [a, -b],
    [a, -flange],
    [web, -flange],
    [web, flange],
    [a, flange],
    [a, b],
    [-a, b],
    [-a, flange],
    [-web, flange],
    [-web, -flange],
    [-a, -flange],
  ];
  const seats: Seat[] = [];
  for (let layer = 0; layer < 5; layer++) {
    for (let column = 0; column < 4; column++) {
      const y = STOCK_BASE + (layer + 0.5) * height;
      seats.push({
        shape: 0,
        x: (column - 1.5) * 0.122,
        y,
        z: 0,
        flipped: false,
        top: y + height / 2,
      });
    }
  }
  return {
    variant: 'steel_l',
    brace: AMBER,
    albedo: [0.6, 0.625, 0.65],
    metalness: 0.92,
    roughness: 0.34,
    scorch: 0.85,
    length: 0.64,
    shapes: [solidShape(section, 0.003, false)],
    seats,
    jitterX: 0.003,
    jitterZ: 0.006,
    jitterYaw: 0.003,
    stakeX: 0.275,
    stakeHeight: 0.52,
    stakeDepth: 0.045,
    padHalfWidth: 0.22,
    sweepHalfWidth: 0.2,
  };
}

/** Wide, dark, heavy slabs held by short thick red stakes. */
function heavySteel(): VariantSpec {
  const height = 0.115;
  const seats = Array.from({ length: 5 }, (_, layer): Seat => {
    const y = STOCK_BASE + (layer + 0.5) * height;
    return { shape: 0, x: 0, y, z: 0, flipped: false, top: y + height / 2 };
  });
  return {
    variant: 'steel_h',
    brace: RED,
    albedo: [0.17, 0.165, 0.17],
    metalness: 0.72,
    roughness: 0.58,
    scorch: 0.9,
    length: 0.62,
    shapes: [solidShape(trapezoid(0.76, 0.742, height), 0.01, true)],
    seats,
    jitterX: 0.008,
    jitterZ: 0.006,
    jitterYaw: 0.01,
    stakeX: 0.445,
    stakeHeight: 0.32,
    stakeDepth: 0.08,
    padHalfWidth: 0.34,
    sweepHalfWidth: 0.32,
  };
}

/** Two courses of pearl billets carrying a square, a round and a hexagonal tube. */
function aluminium(): VariantSpec {
  const pitch = 0.265;
  const course = 0.1;
  const apothem = 0.118;
  const bore = 0.094;
  const seats: Seat[] = [];
  for (let layer = 0; layer < 2; layer++) {
    for (let column = -1; column <= 1; column++) {
      const y = STOCK_BASE + (layer + 0.5) * course;
      seats.push({
        shape: 0,
        x: column * pitch,
        y,
        z: 0,
        flipped: false,
        top: y + course / 2,
      });
    }
  }
  const tubeY = STOCK_BASE + course * 2 + apothem;
  const tube = (shape: number, x: number): Seat => ({
    shape,
    x,
    y: tubeY,
    z: 0,
    flipped: false,
    top: tubeY + apothem,
  });
  seats.push(tube(1, -pitch), tube(3, pitch), tube(2, 0));
  return {
    variant: 'aluminium',
    brace: SLATE,
    albedo: [0.85, 0.88, 0.92],
    metalness: 0.88,
    roughness: 0.42,
    scorch: 0.5,
    length: 0.62,
    shapes: [
      solidShape(trapezoid(0.24, 0.234, course), 0.009, true),
      {
        outer: polygonRing(trapezoid(apothem * 2, apothem * 2, apothem * 2), 0.008, 0.012, false),
        inner: polygonRing(trapezoid(bore * 2, bore * 2, bore * 2), 0.006, 0.012, true),
        convex: false,
        endChamfer: 0.004,
      },
      {
        outer: circleRing(apothem, 32, false),
        inner: circleRing(bore, 32, true),
        convex: false,
        endChamfer: 0.004,
      },
      {
        outer: polygonRing(hexagon(apothem), 0.006, 0.012, false),
        inner: polygonRing(hexagon(bore), 0.005, 0.012, true),
        convex: false,
        endChamfer: 0.004,
      },
    ],
    seats,
    jitterX: 0.003,
    jitterZ: 0.006,
    jitterYaw: 0.003,
    stakeX: 0.445,
    stakeHeight: 0.36,
    stakeDepth: 0.045,
    padHalfWidth: 0.34,
    sweepHalfWidth: 0.28,
  };
}

/** Stepped stack of polished ingots, every other one inverted so that they nest. */
function gold(): VariantSpec {
  const height = 0.085;
  const rise = 0.088;
  const pitch = 0.152;
  const seats: Seat[] = [];
  [5, 5, 3, 3, 1].forEach((columns, layer) => {
    const y = STOCK_BASE + layer * rise + height / 2;
    // The back row first: a sliding ingot then never meets one in front of it.
    for (const z of [-0.155, 0.155]) {
      for (let column = 0; column < columns; column++) {
        seats.push({
          shape: 0,
          x: (column - (columns - 1) / 2) * pitch,
          y,
          z,
          flipped: column % 2 === 1,
          top: y + height / 2,
        });
      }
    }
  });
  return {
    variant: 'gold',
    brace: BOTTLE_GREEN,
    albedo: [1, 0.74, 0.32],
    metalness: 0.98,
    roughness: 0.2,
    scorch: 0.35,
    length: 0.29,
    shapes: [solidShape(trapezoid(0.17, 0.118, height), 0.009, true)],
    seats,
    jitterX: 0.0015,
    jitterZ: 0.004,
    jitterYaw: 0.004,
    stakeX: 0.445,
    stakeHeight: 0.17,
    stakeDepth: 0.06,
    padHalfWidth: 0.055,
    sweepHalfWidth: 0.3,
  };
}

/** An unknown variant arriving from untyped data falls back to light steel. */
function variantSpec(variant: MetalSkidVariant): VariantSpec {
  switch (variant) {
    case 'steel_h':
      return heavySteel();
    case 'aluminium':
      return aluminium();
    case 'gold':
      return gold();
    case 'steel_l':
    default:
      return lightSteel();
  }
}

// ---------------------------------------------------------------------------
// Sled, brace and probe solids
// ---------------------------------------------------------------------------

function buildRunnerPaint(): SolidBuilder {
  const solid = new SolidBuilder();
  for (const x of [-0.43, 0.43]) {
    solid.box([x, 0.041, 0], [0.085, 0.056, 0.84], 0.008, HULL_LIGHT);
    for (const end of [-1, 1]) {
      // Upturned tips.
      solid.add(
        chamferedBox([0.085, 0.026, 0.06], 0.006),
        place(x, 0.055, end * 0.435, end * -0.6),
        HULL_LIGHT,
      );
      // Suspension guides rising into the frame.
      solid.box([x, 0.1, end * 0.3], [0.05, 0.08, 0.05], 0.004, HULL);
    }
  }
  return solid;
}

function buildRunnerSoles(): SolidBuilder {
  const solid = new SolidBuilder();
  for (const x of [-0.43, 0.43]) {
    solid.box([x, 0.0075, 0], [0.074, 0.015, 0.8], 0.003, WHITE);
  }
  return solid;
}

function buildBodyPaint(spec: VariantSpec, beamY: number, random: Random): SolidBuilder {
  const solid = new SolidBuilder();
  const tone = (color: Rgb): Rgb => shade(color, 0.92 + random() * 0.16);
  // Frame and deck.
  solid.box([0, 0.138, 0], [1.07, 0.1, 0.8], 0.012, HULL);
  solid.box([0, 0.194, 0], [0.94, 0.012, 0.74], 0.003, tone(HULL_LIGHT));
  // Pump unit on the right, battery on the left.
  solid.box([PACK_X, 0.253, PACK_Z], [0.1, 0.13, 0.13], 0.01, tone(HULL_LIGHT));
  solid.box([-PACK_X, 0.239, PACK_Z], [0.1, 0.102, 0.13], 0.01, tone(HULL_LIGHT));
  // Gantry portal.
  const postHeight = beamY - FRAME_TOP;
  for (const side of [-1, 1]) {
    solid.box(
      [side * POST_X, FRAME_TOP + postHeight / 2, GANTRY_Z],
      [0.05, postHeight, 0.05],
      0.006,
      tone(HULL_LIGHT),
    );
    for (const z of [GANTRY_Z, BRACE_Z]) {
      solid.box([side * POST_X, 0.195, z], [0.1, 0.014, 0.1], 0.003, HULL);
    }
  }
  solid.box([0, beamY, GANTRY_Z], [1.07, 0.045, 0.052], 0.006, tone(HULL_LIGHT));
  // Stakes: the coloured verticals which identify the variant at icon size.
  for (const side of [-1, 1]) {
    for (const z of [-STAKE_Z, STAKE_Z]) {
      const x = side * spec.stakeX;
      solid.box(
        [x, DECK_TOP + spec.stakeHeight / 2, z],
        [0.036, spec.stakeHeight, spec.stakeDepth],
        0.005,
        tone(spec.brace),
      );
      solid.box([x, 0.211, z], [0.07, 0.022, spec.stakeDepth + 0.03], 0.004, HULL);
    }
  }
  // Lifting eyes: deck corners and both ends of the gantry beam.
  for (const side of [-1, 1]) {
    for (const z of [-0.365, 0.365]) {
      solid.add(new TorusGeometry(0.036, 0.011, 10, 24), place(side * 0.455, 0.238, z), AMBER);
    }
    solid.add(
      new TorusGeometry(0.032, 0.01, 10, 24),
      place(side * 0.47, beamY + 0.0565, GANTRY_Z),
      AMBER,
    );
  }
  return solid;
}

function buildBodyMetal(beamY: number, bracePostTop: number): SolidBuilder {
  const solid = new SolidBuilder();
  const dull: Rgb = [0.6, 0.6, 0.6];
  // Drive drums between the runners.
  for (const z of [-0.2, 0.2]) {
    solid.add(cylinder(0.03, 0.72, 20), place(0, 0.05, z, 0, 0, Math.PI / 2), dull);
  }
  // Brace columns and foot bolts.
  const columnHeight = bracePostTop - FRAME_TOP;
  for (const side of [-1, 1]) {
    solid.add(
      cylinder(0.022, columnHeight, 20),
      place(side * POST_X, FRAME_TOP + columnHeight / 2, BRACE_Z),
      WHITE,
    );
    for (const z of [GANTRY_Z, BRACE_Z]) {
      for (const dx of [-0.037, 0.037]) {
        for (const dz of [-0.037, 0.037]) {
          solid.add(cylinder(0.008, 0.01, 6), place(side * POST_X + dx, 0.206, z + dz), dull);
        }
      }
    }
  }
  // Probe rails and the rack that drives the carriage.
  for (const face of [-1, 1]) {
    solid.box([0, beamY, GANTRY_Z + face * 0.029], [0.88, 0.016, 0.012], 0.003, WHITE);
  }
  for (let tooth = 0; tooth < 30; tooth++) {
    solid.box(
      [(tooth - 14.5) * 0.029, beamY - 0.026, GANTRY_Z],
      [0.014, 0.011, 0.024],
      0.002,
      dull,
    );
  }
  // Load gauge graduations.
  for (let tick = 0; tick <= 4; tick++) {
    const major = tick % 2 === 0;
    solid.box(
      [(tick / 2 - 1) * GAUGE_TRAVEL, 0.138, 0.411],
      [0.007, major ? 0.048 : 0.028, 0.006],
      0.001,
      WHITE,
    );
  }
  // Pump gland.
  solid.add(cylinder(0.026, 0.016, 20), place(PACK_X, PACK_TOP + 0.006, PACK_Z), dull);
  return solid;
}

function buildBodyRubber(): SolidBuilder {
  const solid = new SolidBuilder();
  for (const z of [-0.155, 0.155]) {
    solid.box([0, 0.2115, z], [0.8, 0.027, 0.1], 0.004, WHITE);
  }
  // Gauge bezel.
  solid.box([0, 0.138, 0.403], [0.58, 0.066, 0.014], 0.004, WHITE);
  // Pump louvres and battery terminals.
  for (let louvre = 0; louvre < 4; louvre++) {
    solid.box([PACK_X, 0.215 + louvre * 0.024, 0.346], [0.07, 0.01, 0.006], 0.002, WHITE);
  }
  for (const dz of [-0.035, 0.035]) {
    solid.add(cylinder(0.014, 0.02, 14), place(-PACK_X, 0.298, PACK_Z + dz), WHITE);
  }
  // Hydraulic hose from the pump to the foot of the brace.
  const hose = new CatmullRomCurve3([
    new Vector3(0.535, 0.25, 0.225),
    new Vector3(0.56, 0.238, 0.15),
    new Vector3(0.56, 0.222, 0),
    new Vector3(0.528, 0.225, -0.12),
  ]);
  solid.add(new TubeGeometry(hose, 20, 0.009, 8, false), new Matrix4(), WHITE);
  return solid;
}

/** Crosshead; its origin is the plane of contact with the stock. */
function buildClampPaint(spec: VariantSpec): SolidBuilder {
  const solid = new SolidBuilder();
  solid.box([0, 0.046, 0], [0.95, 0.056, 0.062], 0.008, spec.brace);
  for (const side of [-1, 1]) {
    solid.box([side * POST_X, 0.046, 0], [0.076, 0.09, 0.08], 0.008, spec.brace);
  }
  return solid;
}

function buildClampMetal(spec: VariantSpec): SolidBuilder {
  const solid = new SolidBuilder();
  solid.box([0, 0.01, 0], [spec.padHalfWidth * 2, 0.02, 0.07], 0.004, WHITE);
  for (const x of [-0.27, 0.27]) {
    solid.add(cylinder(0.012, 0.06, 14), place(x, 0.1, 0), WHITE);
    solid.add(cylinder(0.024, 0.018, 6), place(x, 0.082, 0), WHITE);
  }
  return solid;
}

/** Probe carriage; its origin is the centre of the beam section. */
function buildCarriage(): SolidBuilder {
  const solid = new SolidBuilder();
  solid.box([0, 0, 0], [0.11, 0.1, 0.112], 0.01, INSTRUMENT);
  solid.box([0, -0.0475, PROBE_Z], [0.074, 0.155, 0.072], 0.01, INSTRUMENT);
  for (let rib = 0; rib < 3; rib++) {
    solid.box([0, -0.01 - rib * 0.022, PROBE_Z + 0.037], [0.05, 0.008, 0.006], 0.002, HULL);
  }
  return solid;
}

/** Sliding quill; its origin is the tip of the probe. */
function buildQuill(): SolidBuilder {
  const solid = new SolidBuilder();
  solid.add(cylinder(0.015, 0.14, 18), place(0, 0.08, 0), WHITE);
  solid.add(new CylinderGeometry(0.026, 0.017, 0.026, 20), place(0, 0.013, 0), WHITE);
  return solid;
}

function buildPlunger(): SolidBuilder {
  const solid = new SolidBuilder();
  solid.add(cylinder(0.014, 0.1, 16), place(0, 0, 0), WHITE);
  solid.add(cylinder(0.023, 0.014, 16), place(0, 0.056, 0), WHITE);
  return solid;
}

// ---------------------------------------------------------------------------
// Public factory
// ---------------------------------------------------------------------------

export function metalSkid(seed: number, variant: MetalSkidVariant): MetalSkid {
  const random = createRandom(seed);
  const spec = variantSpec(variant);

  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];

  const makeMaterial = (color: Rgb, metalness: number, roughness: number): MeshStandardMaterial => {
    const material = new MeshStandardMaterial({ metalness, roughness, vertexColors: true });
    material.color.setRGB(color[0], color[1], color[2]);
    materials.push(material);
    return material;
  };

  const enamel = makeMaterial(WHITE, 0.08, 0.46);
  const machined = makeMaterial([0.56, 0.57, 0.58], 0.92, 0.27);
  const rubber = makeMaterial([0.024, 0.025, 0.027], 0, 0.86);
  const stockMaterial = makeMaterial(spec.albedo, spec.metalness, spec.roughness);
  const indicatorMaterial = makeMaterial([0.03, 0.09, 0.08], 0, 0.3);
  indicatorMaterial.emissive.setRGB(0.22, 0.8, 0.68);

  const addMesh = (
    name: string,
    solid: SolidBuilder,
    material: Material,
    parent: Object3D,
  ): Mesh => {
    const geometry = solid.build();
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.name = `metal-skid/${name}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // --- Heights derived from the full stack ---------------------------------
  const pieceCount = spec.seats.length;
  const topAfter = new Float64Array(pieceCount + 1);
  spec.seats.forEach((seat, index) => {
    topAfter[index + 1] = Math.max(at(topAfter, index), seat.top);
  });
  // An empty skid holds its clamp open, ready for the first piece.
  topAfter[0] = at(topAfter, 1);
  const fullTop = at(topAfter, pieceCount);
  const beamY = fullTop + BEAM_CLEARANCE;

  // --- Scene graph ----------------------------------------------------------
  const group = new Group();
  group.name = `metal-skid:${spec.variant}`;
  addMesh('runners', buildRunnerPaint(), enamel, group);
  addMesh('soles', buildRunnerSoles(), rubber, group);

  const body = new Group();
  body.name = 'metal-skid/body';
  group.add(body);
  addMesh('body-paint', buildBodyPaint(spec, beamY, random), enamel, body);
  addMesh('body-metal', buildBodyMetal(beamY, fullTop + 0.14), machined, body);
  addMesh('body-rubber', buildBodyRubber(), rubber, body);

  const clamp = new Group();
  clamp.name = 'metal-skid/clamp';
  clamp.position.set(0, fullTop, BRACE_Z);
  body.add(clamp);
  addMesh('clamp-paint', buildClampPaint(spec), enamel, clamp);
  addMesh('clamp-metal', buildClampMetal(spec), machined, clamp);

  const carriage = addMesh('carriage', buildCarriage(), enamel, body);
  carriage.position.set(HOME_X, beamY, GANTRY_Z);
  const quill = addMesh('quill', buildQuill(), machined, carriage);
  quill.position.set(0, QUILL_REST_Y, PROBE_Z);
  const indicator = addMesh(
    'indicator',
    new SolidBuilder().box([0, 0, 0], [0.09, 0.016, 0.012], 0.003, WHITE),
    indicatorMaterial,
    quill,
  );
  indicator.position.set(0, 0.014, 0.028);
  indicator.castShadow = false;

  const gauge = addMesh(
    'gauge',
    new SolidBuilder().box([0, 0, 0], [0.045, 0.056, 0.018], 0.004, AMBER),
    enamel,
    body,
  );
  gauge.position.set(-GAUGE_TRAVEL, 0.138, 0.424);

  const plungerRestY = PACK_TOP + 0.03;
  const plunger = addMesh('plunger', buildPlunger(), machined, body);
  plunger.position.set(PACK_X, plungerRestY, PACK_Z);

  // --- Stock: one instanced draw per cross-section --------------------------
  const shapeCount = spec.shapes.length;
  const pieceShape = new Uint8Array(pieceCount);
  const pieceSlot = new Uint8Array(pieceCount);
  const pieceRestZ = new Float64Array(pieceCount);
  /** Instances of shape s among the first k pieces, at [k * shapeCount + s]. */
  const visibleAfter = new Uint8Array((pieceCount + 1) * shapeCount);
  spec.seats.forEach((seat, index) => {
    for (let shape = 0; shape < shapeCount; shape++) {
      const before = at(visibleAfter, index * shapeCount + shape);
      visibleAfter[(index + 1) * shapeCount + shape] = before + (shape === seat.shape ? 1 : 0);
    }
    pieceShape[index] = seat.shape;
    pieceSlot[index] = at(visibleAfter, index * shapeCount + seat.shape);
  });

  const stock = spec.shapes.map((shape, index) => {
    const geometry = loftStock(shape, spec.length, spec.scorch, random);
    geometries.push(geometry);
    const capacity = at(visibleAfter, pieceCount * shapeCount + index);
    const mesh = new InstancedMesh(geometry, stockMaterial, capacity);
    mesh.name = `metal-skid/stock-${index}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    body.add(mesh);
    return mesh;
  });

  {
    const matrix = new Matrix4();
    const position = new Vector3();
    const rotation = new Quaternion();
    const euler = new Euler();
    const unit = new Vector3(1, 1, 1);
    const tint = new Color();
    spec.seats.forEach((seat, index) => {
      const mesh = stock[seat.shape];
      if (!mesh) throw new RangeError('metalSkid: a seat refers to a missing shape');
      const restZ = seat.z + spread(random, spec.jitterZ);
      pieceRestZ[index] = restZ;
      position.set(seat.x + spread(random, spec.jitterX), seat.y, restZ);
      euler.set(0, spread(random, spec.jitterYaw), seat.flipped ? Math.PI : 0);
      matrix.compose(position, rotation.setFromEuler(euler), unit);
      const slot = at(pieceSlot, index);
      mesh.setMatrixAt(slot, matrix);
      // Batch-to-batch variation; never above 1 so albedo stays physical.
      const value = 0.88 + random() * 0.12;
      tint.setRGB(value, value * (0.985 + random() * 0.015), value * (0.97 + random() * 0.03));
      mesh.setColorAt(slot, tint);
    });
  }
  for (const mesh of stock) {
    // Cached with every piece present and widened by the slide, so culling and
    // raycasting stay valid without recomputing bounds in tick.
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    if (mesh.boundingBox) mesh.boundingBox.max.z += SLIDE_TRAVEL;
    if (mesh.boundingSphere) mesh.boundingSphere.radius += SLIDE_TRAVEL;
  }

  // --- Seeded motion --------------------------------------------------------
  const phase = random() * CYCLE_SECONDS;
  const stationX = new Float64Array(STATION_COUNT);
  for (let i = 0; i < STATION_COUNT; i++) {
    const ratio = (i / (STATION_COUNT - 1)) * 2 - 1;
    stationX[i] = ratio * spec.sweepHalfWidth + spread(random, 0.012);
  }

  let disposed = false;
  let shownCount = -1;
  let shownPiece = -1;
  let shownSlide = 0;

  const writeSlide = (piece: number, slide: number): void => {
    const mesh = stock[at(pieceShape, piece)];
    if (!mesh) return;
    mesh.instanceMatrix.array[at(pieceSlot, piece) * 16 + 14] = at(pieceRestZ, piece) + slide;
    mesh.instanceMatrix.needsUpdate = true;
  };

  /** Uploads matrices only when the visible stock really changes. */
  const showStock = (count: number, slide: number): void => {
    if (count !== shownCount) {
      for (let shape = 0; shape < shapeCount; shape++) {
        const mesh = stock[shape];
        if (!mesh) continue;
        mesh.count = at(visibleAfter, count * shapeCount + shape);
        mesh.visible = mesh.count > 0;
      }
      shownCount = count;
    }
    const piece = count - 1;
    if (piece === shownPiece && slide === shownSlide) return;
    if (shownPiece >= 0 && shownPiece !== piece) writeSlide(shownPiece, 0);
    if (piece >= 0) writeSlide(piece, slide);
    shownPiece = piece;
    shownSlide = slide;
  };

  const tick = (seconds: number, fill: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const time = Number.isFinite(seconds) ? seconds : 0;
    const level = clamp01(fill);
    const drive = clamp01(activity);

    // Stock: the last piece slides home while its share of the load fills.
    const load = level * pieceCount;
    const count = Math.min(pieceCount, Math.max(0, Math.ceil(load - LOAD_EPSILON)));
    const progress = count > 0 ? clamp01(load - (count - 1)) : 0;
    showStock(count, count > 0 ? SLIDE_TRAVEL * (1 - ease(progress)) : 0);

    // The clamp rests on the stack and lifts just before a new course arrives.
    const rest = at(topAfter, count);
    const next = at(topAfter, Math.min(pieceCount, count + 1));
    clamp.position.y = rest + (next - rest) * ease((progress - 0.6) / 0.4);
    body.position.y = -SUSPENSION_TRAVEL * level;
    gauge.position.x = (level * 2 - 1) * GAUGE_TRAVEL;

    // Probe: travel, plunge, focus, release, retract.
    let target = at(stationX, REDUCED_STATION);
    let plunge = 1;
    let focus = 1;
    let pump = 0;
    if (!reduced) {
      const legs = positiveModulo(time + phase, CYCLE_SECONDS) / LEG_SECONDS;
      const leg = Math.min(STATION_ORDER.length - 1, Math.floor(legs));
      const u = legs - leg;
      const previous = (leg + STATION_ORDER.length - 1) % STATION_ORDER.length;
      const from = at(stationX, at(STATION_ORDER, previous));
      const to = at(stationX, at(STATION_ORDER, leg));
      target = from + (to - from) * ease(u / 0.38);
      plunge = ease((u - 0.38) / 0.14) * (1 - ease((u - 0.8) / 0.14));
      focus = ease((u - 0.52) / 0.1) * (1 - ease((u - 0.72) / 0.08));
      pump = Math.sin((positiveModulo(time, PUMP_SECONDS) / PUMP_SECONDS) * Math.PI * 2);
    }
    carriage.position.x = HOME_X + (target - HOME_X) * drive;
    quill.position.y = QUILL_REST_Y - QUILL_STROKE * plunge * drive;
    const sharpness = focus * drive;
    indicator.scale.x = 1 - (1 - INDICATOR_NARROW) * sharpness;
    indicatorMaterial.emissiveIntensity = 0.25 + 0.65 * sharpness;
    plunger.position.y = plungerRestY + PLUNGER_STROKE * pump * drive;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const mesh of stock) mesh.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  };

  tick(0, 0, 0, true);
  return { group, tick, dispose };
}
