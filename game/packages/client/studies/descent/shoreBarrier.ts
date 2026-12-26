/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * Shore barrier: the coastal security line that edges a runway at Mira.
 *
 * LOCAL AXES (units are those of the parent group)
 *   X  along the barrier, centred, [-1.9, 1.9]
 *   Y  up, ground at 0; the body stops at 0.115, the signal masts below 0.24
 *   Z  depth, centred, [-0.0725, 0.0725]; the near side (cables, hazard plates) faces +Z
 *   The crew gap X [-0.24, 0.24] holds no geometry at all, at any height, in any pose.
 *
 * INTEGRATION
 *   const barrier = shoreBarrier(seed);
 *   parent.add(barrier.group);                       // place, rotate or scale the group freely
 *   barrier.tick(clock.elapsedTime, alarm, reduced); // once per rendered frame
 *   parent.remove(barrier.group);
 *   barrier.dispose();
 *
 * STATUS INPUTS
 *   seconds  ABSOLUTE scene clock in seconds, not a frame delta. A clock that steps back or
 *            is not finite adds no time.
 *   alarm    0 clear, 1 full alert, clamped. A non-finite value keeps the last valid one.
 *            Lamps turn amber from the gap outwards, so the level also reads as a length.
 *   reduced  true gives a still pose that depends on `alarm` alone: steady lamps, upright
 *            masts, settled capstans. One tick is enough, which suits on-demand rendering.
 *            The alarm is applied at once here, so the host must not feed it a noisy signal.
 *   The first tick adopts its alarm without a transition. Later changes are eased.
 *
 * OWNERSHIP
 *   The barrier owns its ten meshes, their geometries and its five materials, and shares none
 *   of them between instances. dispose() releases exactly those and takes the ten meshes out
 *   of the group. It leaves the group's parent and any child added by the host alone.
 *
 * COST
 *   Ten draws in the main pass. castShadow is left off because each caster would add a draw to
 *   every shadow pass. The seed is the only source of variation; Math.random is never used.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { Material } from 'three';

export interface ShoreBarrier {
  /** Root to attach to the scene. Its transform belongs to the host. */
  readonly group: Group;
  /** Advances to the absolute time `seconds`. Allocation-free; does nothing once disposed. */
  tick(seconds: number, alarm: number, reduced: boolean): void;
  /** Releases the owned GPU resources. Safe to call repeatedly. */
  dispose(): void;
}

/** Nominal envelope, for placement and clearance checks by the host. */
export const SHORE_BARRIER_BOUNDS = {
  width: 3.8,
  depth: 0.145,
  bodyHeight: 0.115,
  mastHeight: 0.24,
  gapHalfWidth: 0.24,
} as const;

type Vec3 = readonly [number, number, number];
type Rgb = Vec3;
type Vec2 = readonly [number, number];
type Span = readonly [number, number];
type Sign = -1 | 1;
/** Maps local construction coordinates to group space. Must be rigid; mirroring is fine. */
type Place = (a: number, b: number, c: number) => Vec3;
type Random = () => number;

const TAU = Math.PI * 2;
const SIGNS: readonly Sign[] = [-1, 1];

// ---------------------------------------------------------------------------------------------
// Layout. Distances along X are measured from the centre and mirrored onto both wings.
// ---------------------------------------------------------------------------------------------

interface ModuleLayout {
  readonly foot: Span;
  /** Raised wall. Shorter than the foot at wing ends, which leaves a deck for the capstan. */
  readonly core: Span;
  /** Stretch available to the bolted plates, clear of the pilings. */
  readonly bays: Span;
}

const MODULES: readonly ModuleLayout[] = [
  { foot: [0.252, 0.658], core: [0.324, 0.658], bays: [0.349, 0.649] },
  { foot: [0.666, 1.072], core: [0.666, 1.072], bays: [0.675, 1.063] },
  { foot: [1.08, 1.486], core: [1.08, 1.486], bays: [1.089, 1.477] },
  { foot: [1.494, 1.9], core: [1.494, 1.828], bays: [1.503, 1.803] },
];

const FOOT_HEIGHT = 0.024;
const FOOT_BOLT_Z = 0.064;

/** Flared wall section as (z, y), listed around the outline. */
const CORE_PROFILE: readonly Vec2[] = [
  [0.056, 0.02],
  [0.041, 0.052],
  [0.027, 0.1],
  [-0.027, 0.1],
  [-0.041, 0.052],
  [-0.056, 0.02],
];

// The upper wall face runs from (z .041, y .052) to (z .027, y .100): a 0.05 long 7-24-25 slope.
const SLOPE_Z = 0.041;
const SLOPE_Y = 0.052;
const SLOPE_COS = 0.96;
const SLOPE_SIN = 0.28;

const PLATE_V: Span = [0.006, 0.044];
const PLATE_THICKNESS = 0.006;
const PLATE_BEVEL = 0.002;
const PLATE_GAP = 0.008;
const MAX_DENT = 0.0035;
/** Near-side bays, counted from the gap, that carry a hazard plate instead of armour. */
const HAZARD_BAYS: ReadonlySet<number> = new Set([0, 3, 7]);

const RAIL_BOTTOM = 0.098;
const RAIL_TOP = 0.108;
const RAIL_DEPTH = 0.06;

const FRONT_PILES: readonly number[] = [0.336, 0.662, 1.076, 1.49, 1.816];
const REAR_PILES: readonly number[] = [0.268, 0.662, 1.076, 1.49, 1.884];
const PILE_Z = 0.052;

const CAPSTAN_X: Span = [0.288, 1.864];
const CAPSTAN_Z = 0.0405;
const CAPSTAN_Y = 0.022;
const GEARBOX_X: Span = [0.3, 1.852];

/** Cables rest on the front face of the pilings and share a tangent with the capstan coils. */
const CABLE_Z = 0.066;
const CABLE_RADIUS = 0.0035;
const CABLE_HEIGHTS: Span = [0.036, 0.052];
const CLAMP_X: readonly number[] = [0.336, 0.499, 0.662, 0.869, 1.076, 1.283, 1.49, 1.653, 1.816];
const CABLE_STATIONS: readonly number[] = [CAPSTAN_X[0], ...CLAMP_X, CAPSTAN_X[1]];
const CABLE_SEGMENTS = 6;
const CABLE_SIDES = 6;
/** Deepest sag, which still clears the bolts on the foot. */
const MAX_SAG = 0.006;
const LONGEST_SPAN = 0.207;

const LAMPS_PER_MODULE = 3;
const LAMP_Z = 0.012;

const MASTS: readonly { readonly x: number; readonly height: number }[] = [
  { x: 0.45, height: 1 },
  { x: 0.95, height: 0.82 },
  { x: 1.62, height: 0.92 },
];
const MAST_Y = 0.106;
const MAST_Z = -0.018;

// ---------------------------------------------------------------------------------------------
// Motion
// ---------------------------------------------------------------------------------------------

/** Rate of each of the two cascaded lags that follow the alarm; 95 % settled in about 2.2 s. */
const RESPONSE = 2.2;
/** Below this distance the response is considered settled, so buffers stop uploading. */
const SETTLED = 1e-5;
/** Longest time accounted for in one tick. Every transient has long died out by then. */
const MAX_STEP = 3600;
/** How far the outermost lamp trails the innermost one while the alarm builds up. */
const ONSET_SPREAD = 1.6;
/** 3.6 s per wave is 0.28 Hz, an order of magnitude below the 3 Hz flash threshold. */
const RIPPLE_HZ = 1 / 3.6;
const RIPPLE_WAVES = 0.85;
/** Share of brightness lost in a trough. Lamps never go dark. */
const RIPPLE_DEPTH = 0.5;
/** Capstan travel at full alarm, exaggerated against the real cable take-up to stay legible. */
const CAPSTAN_TRAVEL = 0.35 * TAU;
const SLACK_TAKEN = 0.7;
const BREEZE_HZ: Span = [0.21, 0.34];
const SWAY = 0.045;

// ---------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(low: number, high: number, value: number): number {
  const t = clamp01((value - low) / (high - low));
  return t * t * (3 - 2 * t);
}

function middle(span: Span): number {
  return (span[0] + span[1]) / 2;
}

function lengthOf(span: Span): number {
  return span[1] - span[0];
}

function scaled(tint: Rgb, factor: number): Rgb {
  return [tint[0] * factor, tint[1] * factor, tint[2] * factor];
}

function at<T>(list: readonly T[], index: number): T {
  const value = list[index];
  if (value === undefined) throw new RangeError(`No element at index ${index}`);
  return value;
}

/** Any number becomes a 32-bit seed. Fractions count, so seeds drawn from [0, 1) stay distinct. */
function normaliseSeed(seed: number): number {
  const finite = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(finite);
  const fraction = Math.floor((finite - whole) * 4294967296);
  return (whole ^ Math.imul(fraction, 0x9e3779b1)) >>> 0;
}

/** mulberry32: small, fast and identical on every engine. */
function createRandom(seed: number): Random {
  let state = normaliseSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random: Random, low: number, high: number): number {
  return low + (high - low) * random();
}

// ---------------------------------------------------------------------------------------------
// Geometry construction
// ---------------------------------------------------------------------------------------------

const upright: Place = (x, y, z) => [x, y, z];
const evenShade = (): number => 1;
/** Salt and grime darken the lowest part of anything standing on the shore. */
const tideShade = (y: number): number => 0.62 + 0.38 * smoothstep(0, 0.06, y);

/**
 * Accumulates solid pieces into one non-indexed geometry with normals and vertex colours.
 * Winding is derived from each face's outward direction, so mirrored pieces stay front-facing.
 */
class SolidBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly shade: (y: number) => number;

  constructor(shade: (y: number) => number) {
    this.shade = shade;
  }

  private vertex(point: Vec3, normal: Vec3, tint: Rgb): void {
    const shade = this.shade(point[1]);
    this.positions.push(point[0], point[1], point[2]);
    this.normals.push(normal[0], normal[1], normal[2]);
    this.colors.push(tint[0] * shade, tint[1] * shade, tint[2] * shade);
  }

  triangle(
    a: Vec3,
    b: Vec3,
    c: Vec3,
    normalA: Vec3,
    normalB: Vec3,
    normalC: Vec3,
    tintA: Rgb,
    tintB: Rgb = tintA,
    tintC: Rgb = tintA,
  ): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    // Lathe poles collapse one edge; such slivers cover nothing.
    if (Math.hypot(nx, ny, nz) < 1e-12) return;
    const facing =
      nx * (normalA[0] + normalB[0] + normalC[0]) +
      ny * (normalA[1] + normalB[1] + normalC[1]) +
      nz * (normalA[2] + normalB[2] + normalC[2]);
    this.vertex(a, normalA, tintA);
    if (facing >= 0) {
      this.vertex(b, normalB, tintB);
      this.vertex(c, normalC, tintC);
    } else {
      this.vertex(c, normalC, tintC);
      this.vertex(b, normalB, tintB);
    }
  }

  /** Flat convex polygon facing away from `interior`. */
  facet(points: readonly Vec3[], interior: Vec3, tint: Rgb): void {
    const origin = at(points, 0);
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let i = 1; i < points.length - 1; i += 1) {
      const p = at(points, i);
      const q = at(points, i + 1);
      const ux = p[0] - origin[0];
      const uy = p[1] - origin[1];
      const uz = p[2] - origin[2];
      const vx = q[0] - origin[0];
      const vy = q[1] - origin[1];
      const vz = q[2] - origin[2];
      nx += uy * vz - uz * vy;
      ny += uz * vx - ux * vz;
      nz += ux * vy - uy * vx;
    }
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-12) return;
    const outward =
      nx * (origin[0] - interior[0]) + ny * (origin[1] - interior[1]) + nz * (origin[2] - interior[2]);
    const scale = (outward < 0 ? -1 : 1) / length;
    const normal: Vec3 = [nx * scale, ny * scale, nz * scale];
    for (let i = 1; i < points.length - 1; i += 1) {
      this.triangle(origin, at(points, i), at(points, i + 1), normal, normal, normal, tint);
    }
  }

  /** Box with real chamfers; the chamfers carry the brighter, rubbed-down metal. */
  box(place: Place, centre: Vec3, size: Vec3, bevel: number, tint: Rgb, edge: Rgb = scaled(tint, 1.3)): void {
    const hx = size[0] / 2;
    const hy = size[1] / 2;
    const hz = size[2] / 2;
    const b = Math.min(bevel, hx * 0.9, hy * 0.9, hz * 0.9);
    const interior = place(centre[0], centre[1], centre[2]);
    const corner = (axis: 0 | 1 | 2, x: Sign, y: Sign, z: Sign): Vec3 =>
      place(
        centre[0] + x * (axis === 0 ? hx : hx - b),
        centre[1] + y * (axis === 1 ? hy : hy - b),
        centre[2] + z * (axis === 2 ? hz : hz - b),
      );

    for (const s of SIGNS) {
      this.facet([corner(0, s, -1, -1), corner(0, s, 1, -1), corner(0, s, 1, 1), corner(0, s, -1, 1)], interior, tint);
      this.facet([corner(1, -1, s, -1), corner(1, 1, s, -1), corner(1, 1, s, 1), corner(1, -1, s, 1)], interior, tint);
      this.facet([corner(2, -1, -1, s), corner(2, 1, -1, s), corner(2, 1, 1, s), corner(2, -1, 1, s)], interior, tint);
    }
    for (const s of SIGNS) {
      for (const t of SIGNS) {
        this.facet([corner(0, s, t, -1), corner(0, s, t, 1), corner(1, s, t, 1), corner(1, s, t, -1)], interior, edge);
        this.facet([corner(1, -1, s, t), corner(1, 1, s, t), corner(2, 1, s, t), corner(2, -1, s, t)], interior, edge);
        this.facet([corner(0, s, -1, t), corner(0, s, 1, t), corner(2, s, 1, t), corner(2, s, -1, t)], interior, edge);
        for (const u of SIGNS) {
          this.facet([corner(0, s, t, u), corner(1, s, t, u), corner(2, s, t, u)], interior, edge);
        }
      }
    }
  }

  /** Extrudes an outline that is star-shaped about its centroid, from `low` to `high`. */
  prism(place: Place, outline: readonly Vec2[], low: number, high: number, tint: Rgb): void {
    let ca = 0;
    let cb = 0;
    for (const [a, b] of outline) {
      ca += a / outline.length;
      cb += b / outline.length;
    }
    const interior = place(ca, cb, (low + high) / 2);
    outline.forEach(([a0, b0], index) => {
      const [a1, b1] = at(outline, (index + 1) % outline.length);
      this.facet([place(a0, b0, low), place(a1, b1, low), place(a1, b1, high), place(a0, b0, high)], interior, tint);
      this.facet([place(ca, cb, low), place(a0, b0, low), place(a1, b1, low)], interior, tint);
      this.facet([place(ca, cb, high), place(a0, b0, high), place(a1, b1, high)], interior, tint);
    });
  }

  /** Turns a (radius, y) profile, listed bottom to top, around Y. */
  lathe(profile: readonly Vec2[], sides: number, tintAt: (segment: number) => Rgb): void {
    for (let j = 0; j < profile.length - 1; j += 1) {
      const [r0, y0] = at(profile, j);
      const [r1, y1] = at(profile, j + 1);
      const length = Math.hypot(r1 - r0, y1 - y0);
      if (length === 0) continue;
      const radial = (y1 - y0) / length;
      const vertical = (r0 - r1) / length;
      const tint = tintAt(j);
      for (let k = 0; k < sides; k += 1) {
        const c0 = Math.cos((k / sides) * TAU);
        const s0 = Math.sin((k / sides) * TAU);
        const c1 = Math.cos(((k + 1) / sides) * TAU);
        const s1 = Math.sin(((k + 1) / sides) * TAU);
        const n0: Vec3 = [c0 * radial, vertical, s0 * radial];
        const n1: Vec3 = [c1 * radial, vertical, s1 * radial];
        const a: Vec3 = [c0 * r0, y0, s0 * r0];
        const b: Vec3 = [c1 * r0, y0, s1 * r0];
        const c: Vec3 = [c1 * r1, y1, s1 * r1];
        const d: Vec3 = [c0 * r1, y1, s0 * r1];
        this.triangle(a, b, c, n0, n1, n1, tint);
        this.triangle(a, c, d, n0, n1, n0, tint);
      }
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** Frame of an upper wall face: u along the barrier, v up the slope, n outwards. */
function slopeFace(side: Sign, face: Sign): Place {
  return (u, v, n) => [
    side * u,
    SLOPE_Y + v * SLOPE_COS + n * SLOPE_SIN,
    face * (SLOPE_Z - v * SLOPE_SIN + n * SLOPE_COS),
  ];
}

interface Dent {
  readonly u: number;
  readonly v: number;
  readonly radius: number;
  readonly depth: number;
}

interface PlateSample {
  readonly point: Vec3;
  readonly normal: Vec3;
  readonly tint: Rgb;
}

/** Armour plate with hammered-in impacts, scorched around each hit, sometimes patched. */
function addArmourPlate(builder: SolidBuilder, place: Place, u: Span, tint: Rgb, random: Random): void {
  const columns = 14;
  const rows = 5;
  const width = lengthOf(u);
  const height = lengthOf(PLATE_V);
  const dents: Dent[] = [];
  const count = 1 + Math.floor(random() * 3);
  for (let i = 0; i < count; i += 1) {
    dents.push({
      u: u[0] + width * between(random, 0.15, 0.85),
      v: PLATE_V[0] + height * between(random, 0.25, 0.75),
      radius: between(random, 0.012, 0.026),
      depth: between(random, 0.0014, 0.0032),
    });
  }

  // Dents fade out at the rim, which keeps the outline straight and the chamfers closed.
  const rim = (t: number): number => smoothstep(0, 0.15, t) * smoothstep(0, 0.15, 1 - t);
  const innerU: Span = [u[0] + PLATE_BEVEL, u[1] - PLATE_BEVEL];
  const innerV: Span = [PLATE_V[0] + PLATE_BEVEL, PLATE_V[1] - PLATE_BEVEL];
  const surface = (pu: number, pv: number): number => {
    let depth = 0;
    for (const dent of dents) {
      const distance = ((pu - dent.u) ** 2 + (pv - dent.v) ** 2) / dent.radius ** 2;
      depth += dent.depth * Math.exp(-distance);
    }
    const window = rim((pu - innerU[0]) / lengthOf(innerU)) * rim((pv - innerV[0]) / lengthOf(innerV));
    return PLATE_THICKNESS - Math.min(MAX_DENT, depth) * window;
  };

  const step = 1e-4;
  const samples: PlateSample[] = [];
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const pu = innerU[0] + (lengthOf(innerU) * column) / columns;
      const pv = innerV[0] + (lengthOf(innerV) * row) / rows;
      const n = surface(pu, pv);
      const slopeU = (surface(pu + step, pv) - surface(pu - step, pv)) / (2 * step);
      const slopeV = (surface(pu, pv + step) - surface(pu, pv - step)) / (2 * step);
      const length = Math.hypot(slopeU, slopeV, 1);
      const point = place(pu, pv, n);
      const tip = place(pu - slopeU / length, pv - slopeV / length, n + 1 / length);
      const scorch = (PLATE_THICKNESS - n) / MAX_DENT;
      samples.push({
        point,
        normal: [tip[0] - point[0], tip[1] - point[1], tip[2] - point[2]],
        tint: scaled(tint, 1 - 0.55 * scorch),
      });
    }
  }
  const stride = columns + 1;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = at(samples, row * stride + column);
      const b = at(samples, row * stride + column + 1);
      const c = at(samples, (row + 1) * stride + column + 1);
      const d = at(samples, (row + 1) * stride + column);
      builder.triangle(a.point, b.point, c.point, a.normal, b.normal, c.normal, a.tint, b.tint, c.tint);
      builder.triangle(a.point, c.point, d.point, a.normal, c.normal, d.normal, a.tint, c.tint, d.tint);
    }
  }

  // Chamfer ring, then the plate's own thickness, sunk slightly into the wall.
  const interior = place(middle(u), middle(PLATE_V), 0);
  const ring = (inset: number, n: number): readonly Vec3[] => [
    place(u[0] + inset, PLATE_V[0] + inset, n),
    place(u[1] - inset, PLATE_V[0] + inset, n),
    place(u[1] - inset, PLATE_V[1] - inset, n),
    place(u[0] + inset, PLATE_V[1] - inset, n),
  ];
  const top = ring(PLATE_BEVEL, PLATE_THICKNESS);
  const shoulder = ring(0, PLATE_THICKNESS - PLATE_BEVEL);
  const base = ring(0, -0.001);
  const worn = scaled(tint, 1.35);
  for (let i = 0; i < 4; i += 1) {
    const next = (i + 1) % 4;
    builder.facet([at(top, i), at(top, next), at(shoulder, next), at(shoulder, i)], interior, worn);
    builder.facet([at(shoulder, i), at(shoulder, next), at(base, next), at(base, i)], interior, tint);
  }

  // Every draw happens whether or not the patch exists, so plates stay independent of it.
  const patched = random() < 0.4;
  const angle = between(random, -0.25, 0.25);
  const patchU = middle(u) + between(random, -1, 1) * (width / 2 - 0.032);
  const patchTone = between(random, 0.8, 1.25);
  if (patched) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const patch: Place = (a, b, n) => place(patchU + a * cos - b * sin, middle(PLATE_V) + a * sin + b * cos, n);
    builder.box(patch, [0, 0, 0.005], [0.04, 0.022, 0.006], 0.0012, scaled(tint, patchTone));
  }
}

/** Hazard plate: charcoal slab with raised diagonal bars, all solid metal. */
function addHazardPlate(builder: SolidBuilder, place: Place, u: Span, slab: Rgb, paint: Rgb, random: Random): void {
  const barWidth = 0.014;
  const pitch = 0.026;
  const low = PLATE_V[0] + 0.004;
  const high = PLATE_V[1] - 0.004;
  const lean = high - low;
  const thickness = PLATE_THICKNESS + 0.001;
  builder.box(
    place,
    [middle(u), middle(PLATE_V), thickness / 2 - 0.001],
    [lengthOf(u), lengthOf(PLATE_V), thickness],
    PLATE_BEVEL,
    slab,
  );
  const count = Math.floor((lengthOf(u) - 0.02 - lean - barWidth) / pitch) + 1;
  const first = middle(u) - ((count - 1) * pitch + barWidth + lean) / 2;
  for (let i = 0; i < count; i += 1) {
    const a = first + i * pitch;
    const outline: readonly Vec2[] = [
      [a, low],
      [a + barWidth, low],
      [a + barWidth + lean, high],
      [a + lean, high],
    ];
    const chipped = scaled(paint, between(random, 0.72, 1.05));
    builder.prism(place, outline, PLATE_THICKNESS - 0.0005, PLATE_THICKNESS + 0.0015, chipped);
  }
}

interface CableSet {
  readonly geometry: BufferGeometry;
  readonly position: BufferAttribute;
  readonly values: Float32Array;
  /** Height of each vertex with the cable dead straight. */
  readonly straight: Float32Array;
  /** Signed drop of each vertex at full slack. */
  readonly drop: Float32Array;
}

/** Four continuous runs, two per wing, sagging between clamps. Only Y ever changes. */
function buildCables(tints: readonly Rgb[], random: Random): CableSet {
  const spans = CABLE_STATIONS.length - 1;
  const rings = spans * CABLE_SEGMENTS + 1;
  const runs = SIGNS.length * CABLE_HEIGHTS.length;
  const vertices = runs * (rings * CABLE_SIDES + 2 * (CABLE_SIDES + 1));
  const values = new Float32Array(vertices * 3);
  const normals = new Float32Array(vertices * 3);
  const colors = new Float32Array(vertices * 3);
  const straight = new Float32Array(vertices);
  const drop = new Float32Array(vertices);
  const indices: number[] = [];
  let cursor = 0;

  const push = (x: number, y: number, z: number, sag: number, normal: Vec3, tint: Rgb): number => {
    const index = cursor;
    cursor += 1;
    values.set([x, y - sag, z], index * 3);
    normals.set(normal, index * 3);
    colors.set(tint, index * 3);
    straight[index] = y;
    drop[index] = -sag;
    return index;
  };

  for (const side of SIGNS) {
    // Ascending X on both wings, so one winding rule holds for every run.
    const stations = CABLE_STATIONS.map((x) => side * x).sort((a, b) => a - b);
    CABLE_HEIGHTS.forEach((height, run) => {
      const tint = at(tints, run);
      const looseness = Array.from({ length: spans }, () => between(random, 0.65, 1));
      const firstRing = cursor;
      for (let ring = 0; ring < rings; ring += 1) {
        // The last ring closes the last span instead of opening a new one.
        const span = Math.min(spans - 1, Math.floor(ring / CABLE_SEGMENTS));
        const t = (ring - span * CABLE_SEGMENTS) / CABLE_SEGMENTS;
        const from = at(stations, span);
        const to = at(stations, span + 1);
        const deepest = MAX_SAG * at(looseness, span) * Math.min(1, (to - from) / LONGEST_SPAN);
        const sag = deepest * 4 * t * (1 - t);
        for (let k = 0; k < CABLE_SIDES; k += 1) {
          const angle = (k / CABLE_SIDES) * TAU;
          const sin = Math.sin(angle);
          const cos = Math.cos(angle);
          push(
            from + (to - from) * t,
            height + sin * CABLE_RADIUS,
            CABLE_Z + cos * CABLE_RADIUS,
            sag,
            [0, sin, cos],
            tint,
          );
        }
      }
      for (let ring = 0; ring < rings - 1; ring += 1) {
        for (let k = 0; k < CABLE_SIDES; k += 1) {
          const a = firstRing + ring * CABLE_SIDES + k;
          const b = a + CABLE_SIDES;
          const c = firstRing + ring * CABLE_SIDES + ((k + 1) % CABLE_SIDES);
          const d = c + CABLE_SIDES;
          indices.push(a, b, c, b, d, c);
        }
      }
      for (const end of SIGNS) {
        const x = at(stations, end === -1 ? 0 : spans);
        const normal: Vec3 = [end, 0, 0];
        const hub = push(x, height, CABLE_Z, 0, normal, tint);
        for (let k = 0; k < CABLE_SIDES; k += 1) {
          const angle = (k / CABLE_SIDES) * TAU;
          push(x, height + Math.sin(angle) * CABLE_RADIUS, CABLE_Z + Math.cos(angle) * CABLE_RADIUS, 0, normal, tint);
        }
        for (let k = 0; k < CABLE_SIDES; k += 1) {
          const current = hub + 1 + k;
          const next = hub + 1 + ((k + 1) % CABLE_SIDES);
          if (end === -1) indices.push(hub, current, next);
          else indices.push(hub, next, current);
        }
      }
    });
  }

  const geometry = new BufferGeometry();
  const position = new BufferAttribute(values, 3);
  position.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setIndex(new BufferAttribute(new Uint16Array(indices), 1));
  // Measured on the slackest pose. Taut poses lie between it and the clamp heights, which it
  // already contains, so these bounds hold for the whole motion.
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return { geometry, position, values, straight, drop };
}

function buildPile(steel: Rgb): BufferGeometry {
  const builder = new SolidBuilder(tideShade);
  const profile: readonly Vec2[] = [
    [0, 0],
    [0.0105, 0],
    [0.0105, 0.068],
    [0.0095, 0.069],
    [0.0095, 0.071],
    [0.0112, 0.072],
    [0.0112, 0.076],
    [0.0085, 0.078],
    [0, 0.078],
  ];
  // Hammered head: the top chamfer and crown are the brightest metal.
  builder.lathe(profile, 12, (segment) => scaled(steel, segment >= 6 ? 1.35 : 1));
  return builder.build();
}

function buildClamp(steel: Rgb): BufferGeometry {
  const builder = new SolidBuilder(evenShade);
  builder.box(upright, [0, 0, -0.0003], [0.012, 0.0115, 0.0115], 0.0018, steel);
  builder.box(upright, [0, 0, -0.004], [0.008, 0.015, 0.003], 0.0008, scaled(steel, 0.8));
  return builder.build();
}

function buildCapstan(steel: Rgb, cable: Rgb, paint: Rgb): BufferGeometry {
  const builder = new SolidBuilder(evenShade);
  const waist = 0.0215;
  const profile: Vec2[] = [
    [0, 0],
    [0.03, 0],
    [0.031, 0.002],
    [0.031, 0.007],
    [waist, 0.01],
  ];
  const coilStart = profile.length - 1;
  for (const y of [0.014, 0.022, 0.03]) {
    profile.push(
      [waist, y - 0.0038],
      [0.0265, y - 0.0033],
      [0.029, y - 0.0014],
      [0.029, y + 0.0014],
      [0.0265, y + 0.0033],
      [waist, y + 0.0038],
    );
  }
  const coilEnd = profile.length - 1;
  profile.push([waist, 0.035], [0.029, 0.038], [0.029, 0.043], [0.024, 0.046], [0.024, 0.056], [0.02, 0.06], [0, 0.06]);
  builder.lathe(profile, 18, (segment) => (segment >= coilStart && segment < coilEnd ? cable : steel));

  // Bar sockets make the rotation readable; one painted socket breaks the six-fold symmetry.
  for (let i = 0; i < 6; i += 1) {
    const cos = Math.cos((i / 6) * TAU);
    const sin = Math.sin((i / 6) * TAU);
    const socket: Place = (a, b, c) => [a * cos + c * sin, b, c * cos - a * sin];
    builder.box(socket, [0.02425, 0.051, 0], [0.0125, 0.007, 0.007], 0.0012, i === 0 ? paint : scaled(steel, 1.15));
  }
  return builder.build();
}

function buildBolt(steel: Rgb): BufferGeometry {
  const builder = new SolidBuilder(evenShade);
  const profile: readonly Vec2[] = [
    [0, 0],
    [0.0028, 0],
    [0.0028, 0.0021],
    [0.0019, 0.0028],
    [0, 0.0028],
  ];
  builder.lathe(profile, 8, () => steel);
  return builder.build();
}

/** Signal mast on a ribbed spring base, with a flat paddle that keeps it visible from afar. */
function buildMast(steel: Rgb, dark: Rgb): BufferGeometry {
  const builder = new SolidBuilder(evenShade);
  const profile: readonly Vec2[] = [
    [0, 0],
    [0.0065, 0],
    [0.0065, 0.004],
    [0.005, 0.0055],
    [0.0062, 0.007],
    [0.005, 0.0085],
    [0.0062, 0.01],
    [0.0035, 0.013],
    [0.0028, 0.122],
    [0.0036, 0.123],
    [0.0036, 0.127],
    [0.002, 0.13],
    [0, 0.13],
  ];
  builder.lathe(profile, 10, (segment) => (segment < 7 ? dark : steel));
  builder.box(upright, [0, 0.108, 0], [0.026, 0.022, 0.004], 0.001, steel);
  builder.box(upright, [0, 0.08, 0], [0.02, 0.004, 0.005], 0.001, scaled(steel, 0.85));
  return builder.build();
}

function buildLampHousing(steel: Rgb): BufferGeometry {
  const builder = new SolidBuilder(evenShade);
  builder.box(upright, [0, 0.001, 0], [0.058, 0.003, 0.018], 0.0008, scaled(steel, 0.8));
  for (const s of SIGNS) builder.box(upright, [s * 0.0265, 0.0035, 0], [0.005, 0.007, 0.018], 0.0012, steel);
  return builder.build();
}

function buildLampLens(): BufferGeometry {
  // The baked falloff towards the base gives the unlit lens its volume.
  const builder = new SolidBuilder((y) => 0.7 + 0.3 * smoothstep(0.002, 0.0065, y));
  builder.box(upright, [0, 0.0045, 0], [0.046, 0.0045, 0.012], 0.0015, [1, 1, 1], [0.92, 0.92, 0.92]);
  return builder.build();
}

function createInstanced(
  name: string,
  geometry: BufferGeometry,
  material: Material,
  matrices: readonly Matrix4[],
  tints?: readonly Rgb[],
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, matrices.length);
  mesh.name = name;
  matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
  if (tints) mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(tints.flat()), 3);
  // Computed once from the rest pose. The margin covers every pose tick() can reach, which
  // keeps frustum culling and raycasting right without recomputing bounds each frame.
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.012;
  return mesh;
}

// ---------------------------------------------------------------------------------------------
// Barrier
// ---------------------------------------------------------------------------------------------

export function shoreBarrier(seed: number): ShoreBarrier {
  const random = createRandom(seed);
  const linear = (hex: number): Rgb => {
    const color = new Color(hex);
    return [color.r, color.g, color.b];
  };
  const alloy = linear(0x737e80);
  const footing = linear(0x545b5c);
  const steel = linear(0x666c6e);
  const darkSteel = linear(0x3b4042);
  const charcoal = linear(0x303436);
  const ochre = linear(0x9a7a36);
  const rubber = linear(0x2b3032);
  const greyRubber = linear(0x434a4c);
  const clear = linear(0x4c929c);
  const amber = linear(0xd8892f);

  const armour = new SolidBuilder(tideShade);
  const hazard = new SolidBuilder(tideShade);
  const boltMatrices: Matrix4[] = [];
  const pileMatrices: Matrix4[] = [];
  const pileTints: Rgb[] = [];
  const clampMatrices: Matrix4[] = [];
  const clampTints: Rgb[] = [];
  const lampMatrices: Matrix4[] = [];
  const lampDistances: number[] = [];

  for (const side of SIGNS) {
    const wing: Place = (x, y, z) => [side * x, y, z];
    const section: Place = (z, y, x) => [side * x, y, z];

    MODULES.forEach((module, moduleIndex) => {
      const tone = between(random, 0.88, 1.12);
      armour.box(
        wing,
        [middle(module.foot), FOOT_HEIGHT / 2, 0],
        [lengthOf(module.foot), FOOT_HEIGHT, SHORE_BARRIER_BOUNDS.depth],
        0.004,
        scaled(footing, tone),
      );
      armour.prism(section, CORE_PROFILE, module.core[0], module.core[1], scaled(alloy, 0.7 * tone));
      armour.box(
        wing,
        [middle(module.core), (RAIL_BOTTOM + RAIL_TOP) / 2, 0],
        [lengthOf(module.core), RAIL_TOP - RAIL_BOTTOM, RAIL_DEPTH],
        0.0025,
        scaled(alloy, between(random, 0.9, 1.1)),
      );

      for (const face of SIGNS) {
        // Buttress at mid-module; on the near side it also carries the mid-span clamps.
        armour.box(
          wing,
          [middle(module.bays), 0.04275, face * 0.04975],
          [0.014, 0.0295, 0.0235],
          0.002,
          scaled(steel, between(random, 0.85, 1.1)),
        );

        const place = slopeFace(side, face);
        const lean = Math.atan2(face * SLOPE_COS, SLOPE_SIN);
        const bayWidth = (lengthOf(module.bays) - PLATE_GAP) / 2;
        for (let bay = 0; bay < 2; bay += 1) {
          const start = module.bays[0] + bay * (bayWidth + PLATE_GAP);
          const u: Span = [start, start + bayWidth];
          if (face === 1 && HAZARD_BAYS.has(moduleIndex * 2 + bay)) {
            addHazardPlate(hazard, place, u, charcoal, ochre, random);
          } else {
            addArmourPlate(armour, place, u, scaled(alloy, between(random, 0.82, 1.16)), random);
          }
          for (const bu of [u[0] + 0.006, u[1] - 0.006]) {
            for (const bv of [PLATE_V[0] + 0.005, PLATE_V[1] - 0.005]) {
              const [x, y, z] = place(bu, bv, PLATE_THICKNESS - 0.001);
              boltMatrices.push(new Matrix4().makeRotationX(lean).setPosition(x, y, z));
            }
          }
        }
        for (const t of [0.15, 0.5, 0.85]) {
          const x = side * (module.bays[0] + lengthOf(module.bays) * t);
          boltMatrices.push(new Matrix4().makeTranslation(x, FOOT_HEIGHT - 0.0005, face * FOOT_BOLT_Z));
        }
      }

      for (let lamp = 0; lamp < LAMPS_PER_MODULE; lamp += 1) {
        const x = module.core[0] + (lengthOf(module.core) * (lamp + 0.5)) / LAMPS_PER_MODULE;
        lampDistances.push(x);
        lampMatrices.push(new Matrix4().makeTranslation(side * x, RAIL_TOP, LAMP_Z));
      }
    });

    // Capstan gear housings, on the decks at both ends of the wing.
    for (const x of GEARBOX_X) {
      armour.box(wing, [x, 0.045, -0.02], [0.03, 0.044, 0.036], 0.004, scaled(alloy, between(random, 0.7, 0.95)));
    }

    const addPile = (x: number, z: number, height: number): void => {
      const matrix = new Matrix4().makeRotationY(random() * TAU);
      matrix.scale(new Vector3(1, height, 1)).setPosition(side * x, 0, z);
      pileMatrices.push(matrix);
      const tone = between(random, 0.8, 1.1);
      const rust = between(random, 0, 0.18);
      pileTints.push([tone * (1 + rust), tone, tone * (1 - rust)]);
    };
    for (const x of FRONT_PILES) addPile(x, PILE_Z, between(random, 0.92, 1));
    REAR_PILES.forEach((x, index) => {
      // The two end piles stand taller: they mark the wing ends and the edges of the gap.
      const isEnd = index === 0 || index === REAR_PILES.length - 1;
      addPile(x, -PILE_Z, isEnd ? 1.25 : between(random, 0.92, 1));
    });

    for (const x of CLAMP_X) {
      for (const y of CABLE_HEIGHTS) {
        clampMatrices.push(new Matrix4().makeTranslation(side * x, y, CABLE_Z));
        const tone = between(random, 0.8, 1.15);
        clampTints.push([tone, tone, tone]);
      }
    }
  }

  const capstanMatrices: Matrix4[] = [];
  const capstanX: number[] = [];
  const capstanTurn: number[] = [];
  const capstanRest: number[] = [];
  const mastMatrices: Matrix4[] = [];
  const mastX: number[] = [];
  const mastHeight: number[] = [];
  const mastPhase: number[] = [];
  for (const side of SIGNS) {
    CAPSTAN_X.forEach((x, end) => {
      const rest = random() * TAU;
      capstanX.push(side * x);
      // Reeling in pulls the cable towards the drum, hence opposite turns at the two ends.
      capstanTurn.push(side * (end === 0 ? -1 : 1) * CAPSTAN_TRAVEL);
      capstanRest.push(rest);
      capstanMatrices.push(new Matrix4().makeRotationY(rest).setPosition(side * x, CAPSTAN_Y, CAPSTAN_Z));
    });
    for (const mast of MASTS) {
      const height = mast.height * between(random, 0.94, 1);
      mastX.push(side * mast.x);
      mastHeight.push(height);
      mastPhase.push(random() * TAU);
      mastMatrices.push(new Matrix4().makeScale(1, height, 1).setPosition(side * mast.x, MAST_Y, MAST_Z));
    }
  }

  const alloyMaterial = new MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.64 });
  const steelMaterial = new MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.48 });
  const paintMaterial = new MeshStandardMaterial({ vertexColors: true, metalness: 0.15, roughness: 0.78 });
  const cableMaterial = new MeshStandardMaterial({ vertexColors: true, metalness: 0.05, roughness: 0.86 });
  // Emissive is one uniform per material in MeshStandardMaterial, so it cannot differ per lamp
  // without patching shaders. A stock unlit lens gives each lamp its own light in one draw.
  const lensMaterial = new MeshBasicMaterial({ vertexColors: true });
  const materials: readonly Material[] = [alloyMaterial, steelMaterial, paintMaterial, cableMaterial, lensMaterial];

  const armourMesh = new Mesh(armour.build(), alloyMaterial);
  armourMesh.name = 'shore-barrier-armour';
  const hazardMesh = new Mesh(hazard.build(), paintMaterial);
  hazardMesh.name = 'shore-barrier-hazard-plates';
  const cables = buildCables([rubber, greyRubber], random);
  const cableMesh = new Mesh(cables.geometry, cableMaterial);
  cableMesh.name = 'shore-barrier-cables';
  const pileMesh = createInstanced('shore-barrier-pilings', buildPile(steel), steelMaterial, pileMatrices, pileTints);
  const clampMesh = createInstanced('shore-barrier-clamps', buildClamp(steel), steelMaterial, clampMatrices, clampTints);
  const boltMesh = createInstanced('shore-barrier-bolts', buildBolt(scaled(steel, 1.2)), steelMaterial, boltMatrices);
  const capstanMesh = createInstanced(
    'shore-barrier-capstans',
    buildCapstan(steel, rubber, ochre),
    steelMaterial,
    capstanMatrices,
  );
  const mastMesh = createInstanced('shore-barrier-masts', buildMast(steel, darkSteel), steelMaterial, mastMatrices);
  const housingMesh = createInstanced(
    'shore-barrier-lamp-housings',
    buildLampHousing(darkSteel),
    steelMaterial,
    lampMatrices,
  );
  const lensMesh = createInstanced('shore-barrier-lamp-lenses', buildLampLens(), lensMaterial, lampMatrices);

  const lampColors = new Float32Array(lampMatrices.length * 3);
  const lampColorAttribute = new InstancedBufferAttribute(lampColors, 3);
  lampColorAttribute.setUsage(DynamicDrawUsage);
  lensMesh.instanceColor = lampColorAttribute;
  capstanMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mastMesh.instanceMatrix.setUsage(DynamicDrawUsage);

  const nearest = Math.min(...lampDistances);
  const reach = Math.max(...lampDistances) - nearest;
  /** 0 beside the gap, 1 at the outer end of the wing. */
  const lampOrder = new Float32Array(lampDistances.map((x) => (x - nearest) / reach));

  const instancedMeshes: readonly InstancedMesh[] = [
    pileMesh,
    clampMesh,
    boltMesh,
    capstanMesh,
    mastMesh,
    housingMesh,
    lensMesh,
  ];
  const meshes: readonly Mesh[] = [armourMesh, hazardMesh, cableMesh, ...instancedMeshes];
  const group = new Group();
  group.name = 'shore-barrier';
  for (const mesh of meshes) {
    mesh.receiveShadow = mesh !== lensMesh;
    group.add(mesh);
  }

  // Scratch objects reused by every tick.
  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3(1, 1, 1);
  const quaternion = new Quaternion();
  const euler = new Euler();

  let disposed = false;
  let started = false;
  let clock: number | null = null;
  let target = 0;
  /** First lag of the alarm response; `level` lags behind it and drives everything visible. */
  let lead = 0;
  let level = 0;
  /** Eases idle motion in, so leaving reduced mode never makes the lamps or masts jump. */
  let liveliness = 0;
  let ripple = 0;
  let breezeSlow = 0;
  let breezeFast = 0;
  let shownLevel = Number.NaN;
  let shownLiveliness = 0;

  function advance(elapsed: number): void {
    // Exact solution of the two lags for a constant target. It gives the same result however
    // the interval is cut into frames, never overshoots, and cannot become unstable.
    const x = RESPONSE * elapsed;
    const decay = Math.exp(-x);
    const leadError = lead - target;
    level = clamp01(target + (level - target + leadError * x) * decay);
    lead = clamp01(target + leadError * decay);
    if (Math.abs(level - target) < SETTLED && Math.abs(lead - target) < SETTLED) {
      level = target;
      lead = target;
    }
    liveliness = 1 + (liveliness - 1) * decay;
    // Phases wrap separately, so they stay precise through sessions of any length.
    ripple = (ripple + elapsed * RIPPLE_HZ) % 1;
    breezeSlow = (breezeSlow + elapsed * BREEZE_HZ[0]) % 1;
    breezeFast = (breezeFast + elapsed * BREEZE_HZ[1]) % 1;
  }

  function showLamps(): void {
    let changed = false;
    for (let i = 0; i < lampOrder.length; i += 1) {
      const order = lampOrder[i] ?? 0;
      const warmth = smoothstep(0, 1, level * (1 + ONSET_SPREAD) - ONSET_SPREAD * order);
      const trough = 0.5 - 0.5 * Math.cos(TAU * (ripple - order * RIPPLE_WAVES));
      const strength = 1 - RIPPLE_DEPTH * warmth * liveliness * trough;
      const r = Math.fround((clear[0] + (amber[0] - clear[0]) * warmth) * strength);
      const g = Math.fround((clear[1] + (amber[1] - clear[1]) * warmth) * strength);
      const b = Math.fround((clear[2] + (amber[2] - clear[2]) * warmth) * strength);
      const offset = i * 3;
      if (lampColors[offset] !== r || lampColors[offset + 1] !== g || lampColors[offset + 2] !== b) {
        lampColors[offset] = r;
        lampColors[offset + 1] = g;
        lampColors[offset + 2] = b;
        changed = true;
      }
    }
    if (changed) lampColorAttribute.needsUpdate = true;
  }

  function showTension(): void {
    if (level === shownLevel) return;
    shownLevel = level;
    for (let i = 0; i < capstanX.length; i += 1) {
      matrix.makeRotationY((capstanRest[i] ?? 0) + (capstanTurn[i] ?? 0) * level);
      matrix.setPosition(capstanX[i] ?? 0, CAPSTAN_Y, CAPSTAN_Z);
      capstanMesh.setMatrixAt(i, matrix);
    }
    capstanMesh.instanceMatrix.needsUpdate = true;

    const slack = 1 - SLACK_TAKEN * level;
    for (let i = 0; i < cables.straight.length; i += 1) {
      cables.values[i * 3 + 1] = (cables.straight[i] ?? 0) + (cables.drop[i] ?? 0) * slack;
    }
    cables.position.needsUpdate = true;
  }

  function showSway(): void {
    // Masts that are already upright and still need no rewrite.
    if (liveliness === 0 && shownLiveliness === 0) return;
    shownLiveliness = liveliness;
    const amplitude = SWAY * liveliness;
    const slow = TAU * breezeSlow;
    const fast = TAU * breezeFast;
    for (let i = 0; i < mastX.length; i += 1) {
      const phase = mastPhase[i] ?? 0;
      const pitch = amplitude * (0.7 * Math.sin(slow + phase) + 0.3 * Math.sin(fast + 1.9 * phase));
      const roll = 0.6 * amplitude * (0.7 * Math.sin(fast + 0.7 * phase) + 0.3 * Math.cos(slow + phase));
      quaternion.setFromEuler(euler.set(pitch, 0, roll));
      position.set(mastX[i] ?? 0, MAST_Y, MAST_Z);
      scale.set(1, mastHeight[i] ?? 1, 1);
      mastMesh.setMatrixAt(i, matrix.compose(position, quaternion, scale));
    }
    mastMesh.instanceMatrix.needsUpdate = true;
  }

  function show(): void {
    showLamps();
    showTension();
    showSway();
  }

  function tick(seconds: number, alarm: number, reduced: boolean): void {
    if (disposed) return;
    if (Number.isFinite(alarm)) target = clamp01(alarm);
    let elapsed = 0;
    if (Number.isFinite(seconds)) {
      if (clock !== null) elapsed = Math.min(MAX_STEP, Math.max(0, seconds - clock));
      clock = seconds;
    }
    if (reduced || !started) {
      lead = target;
      level = target;
      liveliness = 0;
      started = true;
    } else {
      advance(elapsed);
    }
    show();
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    // Taking the meshes out prevents a group left in the scene from uploading them again.
    for (const mesh of meshes) {
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    for (const mesh of instancedMeshes) mesh.dispose();
    for (const material of materials) material.dispose();
  }

  // The barrier is presentable, in its clear state, even before the first tick.
  show();

  return { group, tick, dispose };
}
