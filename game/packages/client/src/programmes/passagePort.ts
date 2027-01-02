/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.11 */
/**
 * Passage port: a procedural, instrument-scale orbital drydock and charged
 * transmission gate.
 *
 * Conventions
 * - The gate lies in the XY plane, centred on the origin; traffic runs along +Z.
 * - Every pose is a pure function of (time, progress, state, reduced). Nothing is
 *   integrated between calls, so a host may seek anywhere, in any order.
 * - Consecutive states share their boundary pose:
 *     idle -> approach -> opening -> transit -> cooling -> idle
 *     approach -> denied -> idle
 */
import * as THREE from 'three';

export type PassageState = 'idle' | 'approach' | 'opening' | 'transit' | 'cooling' | 'denied';

export interface PassagePort {
  root: THREE.Group;
  step: (timeSeconds: number, progress: number, state: PassageState, reduced: boolean) => void;
  dispose: () => void;
}

// ---------------------------------------------------------------------------
// Dimensions
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const THROAT_RADIUS = 0.5;

/** Fixed ring gear and the pinions that walk around it (common module). */
const RING_TEETH = 180;
const PINION_TEETH = 12;
const RING_PITCH_RADIUS = 0.645;
const PINION_PITCH_RADIUS = (RING_PITCH_RADIUS * PINION_TEETH) / RING_TEETH;
const GEAR_RATIO = RING_TEETH / PINION_TEETH;
const TOOTH_ADDENDUM = 0.0036;
const TOOTH_DEDENDUM = 0.0045;

/** Drive pinion radius from the gate axis, then the offset idler it meshes with. */
const DRIVE_RADIUS = RING_PITCH_RADIUS + PINION_PITCH_RADIUS;
const IDLER_RADIUS = 0.745;
const IDLER_ANGLE = Math.acos(
  (DRIVE_RADIUS ** 2 + IDLER_RADIUS ** 2 - (2 * PINION_PITCH_RADIUS) ** 2) /
    (2 * DRIVE_RADIUS * IDLER_RADIUS),
);
const IDLER_X = IDLER_RADIUS * Math.cos(IDLER_ANGLE) - DRIVE_RADIUS;
const IDLER_Y = IDLER_RADIUS * Math.sin(IDLER_ANGLE);
const IDLER_DIRECTION = Math.atan2(IDLER_Y, IDLER_X);

const CAGE_COUNT = 6;
const CRAWL_ANGLE = 0.62;
const BALL_COUNT = 48;
const COIL_COUNT = 16;
const PAWL_COUNT = 3;
const PAWL_RADIUS = 0.533;
const RING_LAMPS = 24;
const LEGEND_LAMPS = 4;
const FLAKE_COUNT = 84;

interface BladeStage {
  readonly name: string;
  readonly count: number;
  readonly inner: number;
  readonly outer: number;
  readonly back: number;
  readonly front: number;
  /** Additional outward travel, on top of the travel of the stage carrying it. */
  readonly travel: number;
  readonly from: number;
  readonly to: number;
  readonly twist: number;
  readonly phase: number;
  readonly tint: string;
}

/** Inner to outer. Each stage first nests over the next, then rides along with it. */
const BLADE_STAGES: readonly BladeStage[] = [
  {
    name: 'iris-stage-1',
    count: 6,
    inner: 0.022,
    outer: 0.2,
    back: 0.062,
    front: 0.084,
    travel: 0.155,
    from: 0,
    to: 0.4,
    twist: 1,
    phase: 0,
    tint: '#7f8584',
  },
  {
    name: 'iris-stage-2',
    count: 9,
    inner: 0.175,
    outer: 0.37,
    back: 0.036,
    front: 0.058,
    travel: 0.18,
    from: 0.26,
    to: 0.72,
    twist: 0.78,
    phase: 0.17,
    tint: '#6b7170',
  },
  {
    name: 'iris-stage-3',
    count: 12,
    inner: 0.35,
    outer: 0.565,
    back: 0.01,
    front: 0.032,
    travel: 0.16,
    from: 0.58,
    to: 1,
    twist: 0.56,
    phase: 0.09,
    tint: '#596062',
  },
];

const BERTH = new THREE.Vector3(-0.76, -0.48, 0.88);
const HOLD_Z = -0.95;
const EXIT_Z = 0.72;
const SHOCK_START = -0.62;
const SHOCK_END = 0.62;

const COLOR = {
  steel: '#5b6261',
  darkSteel: '#343b3d',
  gunmetal: '#474e50',
  paint: '#6d776d',
  brass: '#9c7b45',
  copper: '#8f5636',
  ivory: '#d8cdb0',
  ink: '#121618',
  oxide: '#6b4732',
  hull: '#7d827b',
  white: '#ffffff',
} as const;

const CARGO_COLORS = ['#7a3d2c', '#3f6163', '#a07c3a', '#747a78', '#b3a98c', '#3e4d5c'] as const;

// ---------------------------------------------------------------------------
// Small pure helpers
// ---------------------------------------------------------------------------

const clamp01 = (value: number): number => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

const lerp = (from: number, to: number, amount: number): number => from + (to - from) * amount;

/** Smoothstep of x between two edges. */
function ramp(from: number, to: number, x: number): number {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** Bell with zero value and zero slope at both ends of 0..1. */
const bell = (x: number): number => Math.sin(Math.PI * clamp01(x)) ** 2;

const wrap = (value: number, period: number): number => ((value % period) + period) % period;

function itemAt<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`Index ${index} outside 0..${items.length - 1}`);
  return item;
}

/** Mulberry32; deterministic across engines. */
function createRandom(seed: number): () => number {
  let value = (Number.isFinite(seed) ? Math.floor(seed * 1009) : 0) >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Geometry authoring
// ---------------------------------------------------------------------------

/** Radius, height along Z, and wear of the segment that starts at this point. */
type ProfilePoint = readonly [radius: number, z: number, wear: number];

const UNIT_Z = new THREE.Vector3(0, 0, 1);

/**
 * Accumulates coloured, flat-shaded solids into one non-indexed geometry, so that
 * whole assemblies cost one draw call. `aWear` is 1 on chamfers (paint rubbed to
 * ivory primer, broken up by the shader), 2 on solid ivory inlays, 0 elsewhere.
 */
class SolidBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly wears: number[] = [];
  private readonly transform = new THREE.Matrix4();
  private readonly color = new THREE.Color(1, 1, 1);

  paint(color: string): this {
    this.color.set(color);
    return this;
  }

  place(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): this {
    this.transform.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
    return this;
  }

  /** Local +X points away from the gate axis. */
  placePolar(radius: number, angle: number, z = 0): this {
    return this.place(radius * Math.cos(angle), radius * Math.sin(angle), z, 0, 0, angle);
  }

  /** Box with chamfered edges; a zero chamfer yields a plain twelve-triangle box. */
  box(width: number, height: number, depth: number, chamfer = 0, wear = 1, faceWear = 0): this {
    const a = width / 2;
    const b = height / 2;
    const c = depth / 2;
    const k = chamfer;
    const onX = (sx: number, sy: number, sz: number) =>
      new THREE.Vector3(sx * a, sy * (b - k), sz * (c - k));
    const onY = (sx: number, sy: number, sz: number) =>
      new THREE.Vector3(sx * (a - k), sy * b, sz * (c - k));
    const onZ = (sx: number, sy: number, sz: number) =>
      new THREE.Vector3(sx * (a - k), sy * (b - k), sz * c);
    const signs = [-1, 1] as const;

    for (const s of signs) {
      this.convexQuad(onX(s, -1, -1), onX(s, 1, -1), onX(s, 1, 1), onX(s, -1, 1), faceWear);
      this.convexQuad(onY(-1, s, -1), onY(1, s, -1), onY(1, s, 1), onY(-1, s, 1), faceWear);
      this.convexQuad(onZ(-1, -1, s), onZ(1, -1, s), onZ(1, 1, s), onZ(-1, 1, s), faceWear);
    }
    if (k <= 0) return this;
    for (const s of signs) {
      for (const t of signs) {
        this.convexQuad(onX(s, t, -1), onX(s, t, 1), onY(s, t, 1), onY(s, t, -1), wear);
        this.convexQuad(onY(-1, s, t), onY(1, s, t), onZ(1, s, t), onZ(-1, s, t), wear);
        this.convexQuad(onX(s, -1, t), onX(s, 1, t), onZ(s, 1, t), onZ(s, -1, t), wear);
        for (const u of signs) {
          this.convexTriangle(onX(s, t, u), onY(s, t, u), onZ(s, t, u), wear);
        }
      }
    }
    return this;
  }

  /** Chamfered bar between two points of the assembly. */
  beam(from: THREE.Vector3, to: THREE.Vector3, width: number, height: number, chamfer = 0): this {
    const direction = to.clone().sub(from);
    const length = direction.length();
    this.transform.compose(
      from.clone().add(to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(UNIT_Z, direction.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    return this.box(width, height, length, chamfer);
  }

  /** Surface of revolution about local Z. The profile runs counter-clockwise in (r, z). */
  revolve(profile: readonly ProfilePoint[], segments: number, closed = false): this {
    const spans = closed ? profile.length : profile.length - 1;
    for (let i = 0; i < spans; i += 1) {
      const [r0, z0, wear] = itemAt(profile, i);
      const [r1, z1] = itemAt(profile, (i + 1) % profile.length);
      const length = Math.hypot(r1 - r0, z1 - z0);
      if (length < 1e-9) continue;
      const nr = (z1 - z0) / length;
      const nz = -(r1 - r0) / length;
      for (let s = 0; s < segments; s += 1) {
        const c0 = Math.cos((s / segments) * TAU);
        const s0 = Math.sin((s / segments) * TAU);
        const c1 = Math.cos(((s + 1) / segments) * TAU);
        const s1 = Math.sin(((s + 1) / segments) * TAU);
        const a = new THREE.Vector3(r0 * c0, r0 * s0, z0);
        const b = new THREE.Vector3(r0 * c1, r0 * s1, z0);
        const c = new THREE.Vector3(r1 * c1, r1 * s1, z1);
        const d = new THREE.Vector3(r1 * c0, r1 * s0, z1);
        const n0 = new THREE.Vector3(nr * c0, nr * s0, nz);
        const n1 = new THREE.Vector3(nr * c1, nr * s1, nz);
        this.triangle(a, b, c, n0, n1, n1, wear);
        this.triangle(a, c, d, n0, n1, n0, wear);
      }
    }
    return this;
  }

  /** Annular block with worn chamfers. */
  ring(inner: number, outer: number, back: number, front: number, chamfer: number, segments = 80): this {
    const k = chamfer;
    return this.revolve(
      [
        [inner + k, back, 0],
        [outer - k, back, 1],
        [outer, back + k, 0],
        [outer, front - k, 1],
        [outer - k, front, 0],
        [inner + k, front, 1],
        [inner, front - k, 0],
        [inner, back + k, 1],
      ],
      segments,
      true,
    );
  }

  cylinder(radius: number, back: number, front: number, segments: number, chamfer = 0): this {
    const k = chamfer;
    return this.revolve(
      [
        [0, back, 0],
        [radius, back, 0],
        [radius, front - k, 1],
        [radius - k, front, 0],
        [0, front, 0],
      ],
      segments,
    );
  }

  /** Extrusion along Z with a worn chamfer around the front face. */
  prism(outline: readonly THREE.Vector2[], back: number, front: number, chamfer: number): this {
    const contour = outline.map((point) => point.clone());
    if (THREE.ShapeUtils.area(contour) < 0) contour.reverse();
    const inset = insetContour(contour, chamfer);
    const up = UNIT_Z;
    const down = new THREE.Vector3(0, 0, -1);
    const raise = (point: THREE.Vector2, z: number) => new THREE.Vector3(point.x, point.y, z);

    for (const [i, j, k] of triangulate(inset)) {
      this.triangle(
        raise(itemAt(inset, i), front),
        raise(itemAt(inset, j), front),
        raise(itemAt(inset, k), front),
        up,
        up,
        up,
        0,
      );
    }
    for (const [i, j, k] of triangulate(contour)) {
      this.triangle(
        raise(itemAt(contour, i), back),
        raise(itemAt(contour, j), back),
        raise(itemAt(contour, k), back),
        down,
        down,
        down,
        0,
      );
    }
    const shoulder = front - chamfer;
    for (let i = 0; i < contour.length; i += 1) {
      const j = (i + 1) % contour.length;
      const p = itemAt(contour, i);
      const q = itemAt(contour, j);
      const side = new THREE.Vector3(q.y - p.y, p.x - q.x, 0).normalize();
      const slope = side.clone().add(up).normalize();
      const a = raise(p, back);
      const b = raise(q, back);
      const c = raise(q, shoulder);
      const d = raise(p, shoulder);
      this.triangle(a, b, c, side, side, side, 0);
      this.triangle(a, c, d, side, side, side, 0);
      const e = raise(itemAt(inset, j), front);
      const f = raise(itemAt(inset, i), front);
      this.triangle(d, c, e, slope, slope, slope, 1);
      this.triangle(d, e, f, slope, slope, slope, 1);
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('aWear', new THREE.Float32BufferAttribute(this.wears, 1));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private convexQuad(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    wear: number,
  ): void {
    this.convexTriangle(a, b, c, wear);
    this.convexTriangle(a, c, d, wear);
  }

  /** Face of a convex solid enclosing the local origin: outward is away from it. */
  private convexTriangle(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, wear: number): void {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (normal.dot(a) < 0) normal.negate();
    this.triangle(a, b, c, normal, normal, normal, wear);
  }

  /** Emits a triangle wound to agree with its normals; degenerate ones are dropped. */
  private triangle(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    na: THREE.Vector3,
    nb: THREE.Vector3,
    nc: THREE.Vector3,
    wear: number,
  ): void {
    const cross = b.clone().sub(a).cross(c.clone().sub(a));
    if (cross.lengthSq() < 1e-18) return;
    const facing = cross.dot(na) + cross.dot(nb) + cross.dot(nc);
    this.vertex(a, na, wear);
    if (facing >= 0) {
      this.vertex(b, nb, wear);
      this.vertex(c, nc, wear);
    } else {
      this.vertex(c, nc, wear);
      this.vertex(b, nb, wear);
    }
  }

  private vertex(point: THREE.Vector3, normal: THREE.Vector3, wear: number): void {
    const p = point.clone().applyMatrix4(this.transform);
    const n = normal.clone().transformDirection(this.transform);
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.colors.push(this.color.r, this.color.g, this.color.b);
    this.wears.push(wear);
  }
}

function triangulate(contour: readonly THREE.Vector2[]): [number, number, number][] {
  return THREE.ShapeUtils.triangulateShape([...contour], []).map((face) => [
    itemAt(face, 0),
    itemAt(face, 1),
    itemAt(face, 2),
  ]);
}

/** Mitred inward offset of a counter-clockwise contour. */
function insetContour(contour: readonly THREE.Vector2[], distance: number): THREE.Vector2[] {
  return contour.map((point, index) => {
    const previous = itemAt(contour, (index + contour.length - 1) % contour.length);
    const next = itemAt(contour, (index + 1) % contour.length);
    const before = point.clone().sub(previous).normalize();
    const after = next.clone().sub(point).normalize();
    const n0 = new THREE.Vector2(-before.y, before.x);
    const n1 = new THREE.Vector2(-after.y, after.x);
    const scale = distance / Math.max(0.35, 1 + n0.dot(n1));
    return point.clone().add(n0.add(n1).multiplyScalar(scale));
  });
}

/** Annular sector centred on +X, with a constant running clearance on each flank. */
function sectorOutline(
  inner: number,
  outer: number,
  halfAngle: number,
  clearance: number,
): THREE.Vector2[] {
  const points: THREE.Vector2[] = [];
  const arc = (radius: number, direction: 1 | -1, steps: number) => {
    const reach = halfAngle - clearance / radius;
    for (let i = 0; i <= steps; i += 1) {
      const angle = direction * lerp(-reach, reach, i / steps);
      points.push(new THREE.Vector2(radius * Math.cos(angle), radius * Math.sin(angle)));
    }
  };
  arc(outer, 1, 10);
  arc(inner, -1, 5);
  return points;
}

function gearOutline(teeth: number, pitchRadius: number): THREE.Vector2[] {
  const pitch = TAU / teeth;
  const root = pitchRadius - TOOTH_DEDENDUM;
  const tip = pitchRadius + TOOTH_ADDENDUM;
  const flank: readonly (readonly [number, number])[] = [
    [root, -0.3],
    [tip, -0.15],
    [tip, 0.15],
    [root, 0.3],
  ];
  const points: THREE.Vector2[] = [];
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    for (const [radius, offset] of flank) {
      const angle = (tooth + offset) * pitch;
      points.push(new THREE.Vector2(radius * Math.cos(angle), radius * Math.sin(angle)));
    }
  }
  return points;
}

const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------
// Assemblies
// ---------------------------------------------------------------------------

/** Drum, flanges, instrument sled, gauge column and drydock berth. */
function buildStructure(): THREE.BufferGeometry {
  const b = new SolidBuilder();

  // Gate body. The blade slot is the space between z = 0 and z = 0.092.
  b.place(0, 0, 0);
  b.paint(COLOR.darkSteel).ring(0.556, 0.8, -0.262, -0.006, 0.006);
  b.paint(COLOR.gunmetal).ring(THROAT_RADIUS, 0.562, -0.29, 0, 0.007);
  b.paint(COLOR.paint).ring(0.76, 0.885, -0.285, -0.235, 0.009);
  b.paint(COLOR.paint).ring(0.757, 0.885, -0.012, 0.1, 0.009);
  b.paint(COLOR.steel).ring(0.6, 0.8, 0.094, 0.13, 0.005);
  b.paint(COLOR.darkSteel).ring(0.556, 0.604, 0.094, 0.12, 0.002);
  b.paint(COLOR.steel).ring(THROAT_RADIUS, 0.562, 0.092, 0.168, 0.007);

  // Engraved alignment bars: a dark groove with a narrow ivory fill.
  for (let i = 0; i < 72; i += 1) {
    const major = i % 6 === 0;
    const length = major ? 0.032 : 0.018;
    const angle = (i / 72) * TAU;
    b.paint(COLOR.ink)
      .placePolar(0.808 + length / 2, angle, 0.1005)
      .box(length, major ? 0.009 : 0.006, 0.002);
    b.paint(COLOR.ivory)
      .placePolar(0.808 + length / 2, angle, 0.101)
      .box(length * 0.86, major ? 0.004 : 0.0022, 0.0025, 0, 2, 2);
  }

  // Lamp bezels and hexagonal cap screws.
  for (let i = 0; i < RING_LAMPS; i += 1) {
    b.paint(COLOR.darkSteel)
      .placePolar(0.862, ringLampAngle(i))
      .revolve(
        [
          [0.017, 0.098, 0],
          [0.017, 0.106, 1],
          [0.0145, 0.109, 0],
          [0.0105, 0.109, 0],
          [0.0105, 0.1, 0],
        ],
        10,
      );
  }
  for (let i = 0; i < 18; i += 1) {
    b.paint(COLOR.gunmetal)
      .placePolar(0.778, ((i + 0.5) / 18) * TAU)
      .cylinder(0.0085, 0.128, 0.1355, 6, 0.0015);
  }

  // Instrument sled that carries the gate and the gauge column.
  b.paint(COLOR.paint).place(0.27, -0.948, -0.08).box(1.78, 0.054, 0.68, 0.012);
  b.paint(COLOR.steel).place(0.27, -0.916, -0.08).box(1.62, 0.014, 0.54, 0.005);
  for (const x of [-0.34, 0.34]) {
    b.paint(COLOR.gunmetal).place(x, -0.845, -0.13).box(0.13, 0.17, 0.2, 0.012);
    b.paint(COLOR.steel).place(x, -0.845, -0.024).box(0.08, 0.13, 0.014, 0.004);
  }
  for (let i = 0; i < 25; i += 1) {
    const major = i % 4 === 0;
    b.paint(COLOR.ivory)
      .place(-0.5 + i * 0.062, -0.948, 0.2605)
      .box(0.005, major ? 0.03 : 0.016, 0.002, 0, 2, 2);
  }
  for (const x of [-0.58, 1.12]) {
    for (const z of [-0.37, 0.21]) {
      b.paint(COLOR.darkSteel)
        .place(x, -0.921, z, -Math.PI / 2)
        .cylinder(0.017, 0, 0.012, 6, 0.003);
    }
  }

  // Gauge column: the pointer reports the aperture, the legend lamps the state.
  b.paint(COLOR.paint).place(1.08, -0.07, 0).box(0.16, 1.72, 0.14, 0.014);
  b.paint(COLOR.ink).place(1.08, -0.17, 0.0705).box(0.082, 1.0, 0.003);
  for (let i = 0; i <= 20; i += 1) {
    const major = i % 5 === 0;
    const width = major ? 0.034 : 0.018;
    b.paint(COLOR.ivory)
      .place(1.118 - width / 2, -0.62 + i * 0.045, 0.0725)
      .box(width, major ? 0.006 : 0.0032, 0.002, 0, 2, 2);
  }
  b.paint(COLOR.darkSteel).place(1.08, 0.5675, 0.071).box(0.06, 0.345, 0.006, 0.002);
  for (const y of [-0.88, 0.76]) {
    for (const x of [1.03, 1.13]) {
      b.paint(COLOR.steel).place(x, y, 0.069).cylinder(0.01, 0, 0.007, 6, 0.002);
    }
  }

  // Drydock berth, cantilevered off the sled towards the viewer.
  const railY = BERTH.y - 0.18;
  for (const side of [-1, 1]) {
    const x = BERTH.x + side * 0.09;
    b.paint(COLOR.paint).beam(point(x, railY, 0.56), point(x, railY, 1.18), 0.026, 0.03, 0.005);
    b.paint(COLOR.gunmetal).beam(
      point(-0.5 + side * 0.09, -0.93, 0.2),
      point(x, railY, 0.6),
      0.026,
      0.026,
      0.005,
    );
    for (let i = 0; i < 12; i += 1) {
      b.paint(COLOR.ivory)
        .place(x, railY + 0.0155, 0.6 + i * 0.05)
        .box(0.018, 0.002, 0.005, 0, 2, 2);
    }
  }
  b.paint(COLOR.steel).beam(point(-0.59, -0.92, 0.21), point(BERTH.x + 0.09, railY, 0.58), 0.012, 0.012);
  for (const z of [0.6, 0.78, 0.98, 1.15]) {
    b.paint(COLOR.steel)
      .place(BERTH.x, railY - 0.012, z)
      .box(0.3, 0.018, 0.03, 0.004);
  }
  for (const z of [0.76, 1.0]) {
    b.paint(COLOR.darkSteel)
      .place(BERTH.x, BERTH.y - 0.141, z)
      .box(0.2, 0.034, 0.028, 0.006);
  }
  return b.build();
}

/** Fixed ring gear, cooling nozzles and other bare brass. */
function buildBrasswork(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.paint(COLOR.brass)
    .place(0, 0, 0)
    .ring(0.6, RING_PITCH_RADIUS - TOOTH_DEDENDUM, 0.129, 0.15, 0.002, 90);
  const toothWidth = ((TAU * RING_PITCH_RADIUS) / RING_TEETH) * 0.44;
  const toothLength = TOOTH_ADDENDUM + TOOTH_DEDENDUM + 0.002;
  for (let i = 0; i < RING_TEETH; i += 1) {
    b.placePolar(RING_PITCH_RADIUS + TOOTH_ADDENDUM - toothLength / 2, (i / RING_TEETH) * TAU, 0.1395).box(
      toothLength,
      toothWidth,
      0.019,
    );
  }
  for (let i = 0; i < 3; i += 1) {
    const angle = Math.PI / 6 + (i / 3) * TAU;
    b.placePolar(0.531, angle).revolve(
      [
        [0.017, 0.166, 0],
        [0.017, 0.182, 1],
        [0.011, 0.19, 0],
        [0.012, 0.212, 1],
        [0.008, 0.212, 0],
        [0.005, 0.186, 0],
      ],
      12,
    );
  }
  return b.build();
}

function buildBlade(stage: BladeStage): THREE.BufferGeometry {
  const b = new SolidBuilder();
  const half = Math.PI / stage.count;
  const middle = (stage.inner + stage.outer) / 2;
  const span = stage.outer - stage.inner;
  b.paint(stage.tint).place(0, 0, 0);
  b.prism(sectorOutline(stage.inner, stage.outer, half, 0.0015), stage.back, stage.front, 0.0028);

  // Flush engraving only: the stage in front slides 4 mm (scaled) above this face.
  b.paint(COLOR.ink)
    .place(middle + span * 0.06, 0, stage.front)
    .box(span * 0.5, 0.0075, 0.002);
  b.paint(COLOR.ivory)
    .place(middle + span * 0.06, 0, stage.front + 0.0004)
    .box(span * 0.44, 0.003, 0.002, 0, 2, 2);
  const boltRadius = stage.outer - 0.035;
  for (const side of [-1, 1]) {
    b.paint(COLOR.darkSteel)
      .placePolar(boltRadius, side * half * 0.58)
      .cylinder(0.0085, stage.front - 0.002, stage.front + 0.0018, 8, 0.0008);
  }
  return b.build();
}

/** Bobbin wound on a radial axis; local +X is outward. */
function buildCoil(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.paint(COLOR.darkSteel)
    .place(0, 0, 0, 0, Math.PI / 2)
    .cylinder(0.05, -0.004, 0.066, 10);
  b.paint(COLOR.copper);
  for (let turn = 0; turn < 5; turn += 1) {
    const z = 0.004 + turn * 0.0115;
    b.revolve(
      [
        [0.05, z, 0],
        [0.059, z + 0.002, 0],
        [0.059, z + 0.0085, 0],
        [0.05, z + 0.0105, 0],
      ],
      16,
    );
  }
  b.paint(COLOR.steel).revolve(
    [
      [0.05, 0.062, 0],
      [0.063, 0.062, 0],
      [0.063, 0.068, 1],
      [0.06, 0.071, 0],
      [0, 0.071, 0],
    ],
    16,
  );
  return b.build();
}

/** Open crawler cage. Origin on the drive pinion, local +X radial. */
function buildCage(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  const corners: readonly (readonly [number, number])[] = [
    [0, -0.055],
    [0.1, 0.03],
    [0.02, 0.125],
    [-0.02, 0.075],
  ];
  corners.forEach(([x, y], index) => {
    b.paint(COLOR.steel).place(x, y, 0).cylinder(0.0065, 0.1365, 0.182, 8, 0.0015);
    const [nx, ny] = itemAt(corners, (index + 1) % corners.length);
    b.paint(COLOR.gunmetal).beam(point(x, y, 0.17), point(nx, ny, 0.17), 0.011, 0.009, 0.002);
  });
  b.paint(COLOR.gunmetal).beam(point(0, -0.02, 0.17), point(IDLER_X, IDLER_Y, 0.17), 0.016, 0.008, 0.002);
  b.paint(COLOR.brass).place(0, 0, 0).cylinder(0.0075, 0.131, 0.182, 10, 0.0015);
  // Offset traction motor above the idler.
  b.paint(COLOR.paint).place(IDLER_X, IDLER_Y, 0).cylinder(0.024, 0.17, 0.212, 14, 0.004);
  b.paint(COLOR.brass).cylinder(0.009, 0.21, 0.219, 8, 0.002);
  return b.build();
}

function buildPinion(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.paint(COLOR.brass)
    .place(0, 0, 0)
    .prism(gearOutline(PINION_TEETH, PINION_PITCH_RADIUS), 0.132, 0.15, 0.0009);
  b.paint(COLOR.darkSteel).cylinder(0.018, 0.149, 0.154, 12, 0.0015);
  // A single index mark keeps the rotation legible.
  b.paint(COLOR.ivory).place(0.027, 0, 0.1504).box(0.012, 0.005, 0.0016, 0, 2, 2);
  return b.build();
}

function buildPawl(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.paint(COLOR.steel).place(0.1, 0, 0.182).box(0.2, 0.026, 0.018, 0.004);
  b.paint(COLOR.darkSteel).place(0, 0, 0).cylinder(0.0195, 0.168, 0.198, 14, 0.003);
  b.paint(COLOR.ink).place(0.12, 0, 0.1912).box(0.11, 0.009, 0.0016);
  b.paint(COLOR.ivory).place(0.12, 0, 0.1916).box(0.1, 0.0038, 0.0018, 0, 2, 2);
  return b.build();
}

/** Berth clamp hinged at its foot; closes towards local -X. */
function buildClamp(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.paint(COLOR.brass).place(0, 0, 0).cylinder(0.011, -0.022, 0.022, 10, 0.002);
  b.paint(COLOR.paint).place(0, 0.052, 0).box(0.013, 0.1, 0.03, 0.003);
  b.paint(COLOR.darkSteel).place(-0.003, 0.092, 0).box(0.013, 0.022, 0.04, 0.003);
  return b.build();
}

function buildPointer(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.paint(COLOR.brass).place(-0.012, 0, 0).box(0.05, 0.02, 0.012, 0.003);
  b.paint(COLOR.ivory).place(0.008, 0, 0.0062).box(0.03, 0.0045, 0.002, 0, 2, 2);
  return b.build();
}

/** Hauler frame, 0.64 long, bow towards +Z. Cargo is instanced separately. */
function buildHull(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  // Keel spine and bulkheads between container rows.
  b.paint(COLOR.gunmetal).place(0, 0, 0).box(0.012, 0.02, 0.42, 0.002);
  for (const z of [-0.169, -0.051, 0.067, 0.185]) {
    b.paint(COLOR.steel).place(0, 0, z).box(0.246, 0.016, 0.008, 0.002);
    b.place(0, 0, z).box(0.012, 0.19, 0.008, 0.002);
  }
  // Bridge module.
  b.paint(COLOR.hull).place(0, 0.012, 0.248).box(0.138, 0.112, 0.112, 0.024);
  b.paint(COLOR.gunmetal).place(0, -0.056, 0.242).box(0.1, 0.03, 0.09, 0.008);
  b.paint(COLOR.steel).place(0, -0.012, 0).cylinder(0.026, 0.296, 0.318, 14, 0.005);
  b.paint(COLOR.steel).place(-0.04, 0.074, 0.23).box(0.024, 0.014, 0.05, 0.003);
  b.paint(COLOR.steel).beam(point(0.04, 0.06, 0.22), point(0.04, 0.132, 0.2), 0.004, 0.004);
  b.paint(COLOR.steel).beam(point(0.02, 0.118, 0.204), point(0.06, 0.118, 0.204), 0.003, 0.003);
  b.paint(COLOR.ivory).place(0, 0.069, 0.262).box(0.05, 0.002, 0.008, 0, 2, 2);
  // Engine block, tanks and four nozzles.
  b.paint(COLOR.hull).place(0, 0, -0.218).box(0.19, 0.15, 0.086, 0.014);
  b.paint(COLOR.gunmetal).place(0, 0.084, -0.218).box(0.11, 0.022, 0.06, 0.005);
  for (const x of [-0.052, 0.052]) {
    for (const y of [-0.036, 0.036]) {
      b.paint(COLOR.darkSteel)
        .place(x, y, 0)
        .revolve(
          [
            [0.02, -0.316, 0],
            [0.028, -0.316, 1],
            [0.019, -0.256, 0],
            [0.012, -0.27, 0],
            [0.02, -0.316, 0],
          ],
          14,
        );
    }
  }
  // Finned radiators on standoffs and skids.
  for (const side of [-1, 1]) {
    b.paint(COLOR.steel)
      .place(side * 0.136, 0, -0.03)
      .box(0.006, 0.082, 0.24, 0.002);
    for (let fin = 0; fin < 9; fin += 1) {
      b.paint(COLOR.gunmetal)
        .place(side * 0.142, 0, -0.134 + fin * 0.026)
        .box(0.009, 0.074, 0.004);
    }
    b.paint(COLOR.darkSteel)
      .place(side * 0.055, -0.107, 0.01)
      .box(0.014, 0.014, 0.4, 0.003);
    for (const z of [-0.16, 0.176]) {
      b.place(side * 0.055, -0.088, z).box(0.01, 0.03, 0.012, 0.002);
    }
  }
  return b.build();
}

function buildContainer(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.paint(COLOR.white).place(0, 0, 0).box(0.106, 0.08, 0.106, 0.004);
  for (let rib = 0; rib < 6; rib += 1) {
    const z = -0.0375 + rib * 0.015;
    for (const side of [-1, 1]) {
      b.place(side * 0.0535, 0, z).box(0.004, 0.064, 0.006);
      b.place(0, side * 0.0405, z).box(0.088, 0.004, 0.006);
    }
  }
  return b.build();
}

function buildShipLights(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  for (const x of [-0.034, 0, 0.034]) {
    b.paint('#c89a55').place(x, 0.028, 0.3045).box(0.024, 0.014, 0.002);
  }
  b.paint('#a88048').place(0.0695, 0.028, 0.262).box(0.002, 0.012, 0.034);
  b.paint('#4fb7c2').place(0.125, 0.012, 0.187).box(0.008, 0.008, 0.008, 0.002);
  b.paint('#d29a3a').place(-0.125, 0.012, 0.187).box(0.008, 0.008, 0.008, 0.002);
  return b.build();
}

/** Nested exhaust cones; the nozzle plane is z = 0 and the plume points to -Z. */
function buildPlumes(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  for (const x of [-0.052, 0.052]) {
    for (const y of [-0.036, 0.036]) {
      b.place(x, y, 0);
      b.paint('#24404e').revolve(
        [
          [0, -0.15, 0],
          [0.012, -0.07, 0],
          [0.019, 0, 0],
        ],
        10,
      );
      b.paint('#8fb4bd').revolve(
        [
          [0, -0.07, 0],
          [0.01, 0, 0],
        ],
        8,
      );
    }
  }
  return b.build();
}

/** Lamps read clockwise from twelve o'clock. */
function ringLampAngle(index: number): number {
  return Math.PI / 2 - ((index + 0.5) / RING_LAMPS) * TAU;
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------

/**
 * Value noise on a lattice that repeats every 256 cells, so a flow offset wrapped
 * on the CPU at 256 is seamless, including in octaves of doubled frequency.
 */
const NOISE_GLSL = /* glsl */ `
float portHash(vec3 cell) {
  vec3 q = fract(mod(cell, 256.0) * 0.1031);
  q += dot(q, q.zyx + 31.32);
  return fract((q.x + q.y) * q.z);
}
float portNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(0.0, 1.0);
  return mix(
    mix(mix(portHash(i), portHash(i + e.yxx), f.x),
        mix(portHash(i + e.xyx), portHash(i + e.yyx), f.x), f.y),
    mix(mix(portHash(i + e.xxy), portHash(i + e.yxy), f.x),
        mix(portHash(i + e.xyy), portHash(i + e.yyy), f.x), f.y),
    f.z);
}
float portFbm(vec3 p) {
  return portNoise(p) * 0.57 + portNoise(p * 2.0) * 0.29 + portNoise(p * 4.0) * 0.14;
}
`;

interface WornOptions {
  readonly metalness: number;
  readonly roughness: number;
  readonly oxide: number;
  readonly offset: THREE.Vector3;
}

/** Standard PBR metal with object-space oxidation and rubbed ivory edges. */
function createWornMaterial(name: string, options: WornOptions): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: options.metalness,
    roughness: options.roughness,
  });
  material.name = name;
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uPortIvory'] = { value: new THREE.Color(COLOR.ivory) };
    shader.uniforms['uPortOxideColor'] = { value: new THREE.Color(COLOR.oxide) };
    shader.uniforms['uPortOxide'] = { value: options.oxide };
    shader.uniforms['uPortOffset'] = { value: options.offset };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aWear;
varying float vPortWear;
varying vec3 vPortPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vPortWear = aWear;
vPortPos = position;
#ifdef USE_INSTANCING
  vPortPos += vec3(1.73, 2.31, 0.97) * float(gl_InstanceID);
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vPortWear;
varying vec3 vPortPos;
uniform vec3 uPortIvory;
uniform vec3 uPortOxideColor;
uniform vec3 uPortOffset;
uniform float uPortOxide;
${NOISE_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float portGrain = portFbm(vPortPos * 13.0 + uPortOffset);
float portFine = portNoise(vPortPos * 85.0 + uPortOffset);
float portOxide = smoothstep(0.5, 0.76, portGrain + (portFine - 0.5) * 0.16) * uPortOxide;
float portWear = smoothstep(0.4, 0.8, vPortWear * (0.3 + 0.75 * portFine + 0.35 * portGrain));
diffuseColor.rgb *= mix(0.84, 1.1, portGrain);
diffuseColor.rgb = mix(diffuseColor.rgb, uPortOxideColor, portOxide);
diffuseColor.rgb = mix(diffuseColor.rgb, uPortIvory, portWear * 0.86);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + portOxide * 0.5 + portWear * 0.14 + (portFine - 0.5) * 0.1, 0.08, 1.0);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
metalnessFactor *= (1.0 - portWear * 0.8) * (1.0 - portOxide * 0.6);`,
      );
  };
  material.customProgramCacheKey = () => 'passage-port-worn-v1';
  return material;
}

type EffectUniforms = Record<'uStrength' | 'uFlow' | 'uCursor' | 'uAge', { value: number }> &
  Record<string, THREE.IUniform>;

interface EffectMaterial {
  readonly material: THREE.ShaderMaterial;
  readonly uniforms: EffectUniforms;
}

function createEffectMaterial(name: string, vertexShader: string, fragmentShader: string): EffectMaterial {
  const uniforms: EffectUniforms = {
    uStrength: { value: 0 },
    uFlow: { value: 0 },
    uCursor: { value: 0 },
    uAge: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    name,
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return { material, uniforms };
}

const EFFECT_FRAGMENT_HEADER = /* glsl */ `
uniform float uStrength;
uniform float uFlow;
uniform float uCursor;
uniform float uAge;
varying vec3 vPos;
varying vec3 vNormalView;
varying vec3 vView;
varying vec2 vUvPort;
${NOISE_GLSL}
float facing() {
  vec3 view = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vView);
  return abs(dot(normalize(vNormalView), view));
}
`;

const EFFECT_VERTEX_HEADER = /* glsl */ `
uniform float uStrength;
uniform float uCursor;
uniform float uAge;
varying vec3 vPos;
varying vec3 vNormalView;
varying vec3 vView;
varying vec2 vUvPort;
void emit(vec3 local) {
  vPos = local;
  vUvPort = uv;
  vNormalView = normalMatrix * normal;
  vec4 view = modelViewMatrix * vec4(local, 1.0);
  vView = view.xyz;
  gl_Position = projectionMatrix * view;
}
`;

const EFFECT_FRAGMENT_FOOTER = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

/** Discharge membrane: ragged filaments grow inward from the throat wall. */
function createPlasmaMaterial(): EffectMaterial {
  return createEffectMaterial(
    'plasma',
    `${EFFECT_VERTEX_HEADER}
void main() { emit(position); }`,
    `${EFFECT_FRAGMENT_HEADER}
void main() {
  vec2 p = vPos.xy / ${THROAT_RADIUS.toFixed(3)};
  float r = length(p);
  float slow = portFbm(vec3(p * 3.0 + 17.0, uFlow));
  float fast = portFbm(vec3(p * 6.5 + slow * 2.4 + 41.0, uFlow * 2.0));
  float inner = 1.0 - uStrength * 1.12 + (slow - 0.5) * 0.46 * (1.0 - uStrength * 0.5);
  float body = smoothstep(inner, inner + 0.26, r);
  float thread = pow(1.0 - abs(2.0 * fast - 1.0), 5.0);
  float root = smoothstep(0.7, 1.0, r) * smoothstep(0.42, 0.72, slow);
  vec3 color = mix(vec3(0.07, 0.15, 0.21), vec3(0.62, 0.78, 0.8), thread);
  color = mix(color, vec3(0.74, 0.46, 0.2), root * 0.55);
  float alpha = body * (0.1 + 0.5 * thread + 0.2 * root) * smoothstep(0.0, 0.15, uStrength);
  gl_FragColor = vec4(color, alpha);
  ${EFFECT_FRAGMENT_FOOTER}
}`,
  );
}

/** Shock sleeve: streaked noise with a pressure front at z = uCursor. */
function createSleeveMaterial(): EffectMaterial {
  return createEffectMaterial(
    'shock-sleeve',
    `${EFFECT_VERTEX_HEADER}
void main() {
  float d = position.z - uCursor;
  float bulge = 1.0 + 0.07 * uStrength * exp(-d * d * 38.0);
  emit(vec3(position.xy * bulge, position.z));
}`,
    `${EFFECT_FRAGMENT_HEADER}
void main() {
  float d = vPos.z - uCursor;
  float coarse = portFbm(vec3(vPos.xy * 6.0 + 9.0, vPos.z * 2.0 - uFlow));
  float streak = portFbm(vec3(vPos.xy * 21.0 + coarse * 2.0 + 60.0, vPos.z * 3.0 - uFlow * 2.0));
  float thread = smoothstep(0.52, 0.8, streak);
  float front = exp(-d * d * 38.0) * smoothstep(0.32, 0.68, coarse);
  float wake = 1.0 - smoothstep(-0.55, 0.05, d);
  float ends = smoothstep(-0.71, -0.4, vPos.z) * (1.0 - smoothstep(0.3, 0.62, vPos.z));
  float limb = pow(1.0 - facing(), 2.0);
  vec3 color = mix(vec3(0.16, 0.27, 0.33), vec3(0.72, 0.82, 0.82), thread * 0.6 + front * 0.4);
  color = mix(color, vec3(0.7, 0.5, 0.28), wake * thread * 0.3);
  float alpha = uStrength * ends * (0.03 + 0.2 * limb * coarse + 0.26 * thread * (0.3 + wake) + 0.34 * front);
  gl_FragColor = vec4(color, min(alpha, 0.72));
  ${EFFECT_FRAGMENT_FOOTER}
}`,
  );
}

/** Coolant vapour trailing the hull along the arrival curve. */
function createJetMaterial(): EffectMaterial {
  return createEffectMaterial(
    'cooling-jet',
    `${EFFECT_VERTEX_HEADER}
void main() { emit(position + normal * (0.07 * uAge * (1.0 - uv.x))); }`,
    `${EFFECT_FRAGMENT_HEADER}
void main() {
  float cloud = portFbm(vec3(vPos.xy * 9.0 + 23.0, vPos.z * 9.0 - uFlow));
  float along = smoothstep(0.0, 0.12, vUvPort.x) * (1.0 - smoothstep(uCursor - 0.16, uCursor, vUvPort.x));
  float soft = pow(facing(), 1.6);
  float density = smoothstep(0.34, 0.78, cloud);
  vec3 color = mix(vec3(0.42, 0.52, 0.55), vec3(0.8, 0.84, 0.82), density);
  gl_FragColor = vec4(color, uStrength * along * soft * density * 0.46);
  ${EFFECT_FRAGMENT_FOOTER}
}`,
  );
}

// ---------------------------------------------------------------------------
// Choreography
// ---------------------------------------------------------------------------

type Track = 'lane' | 'axis' | 'jet';

interface Pose {
  /** Iris travel, 0 closed to 1 fully retracted. */
  aperture: number;
  plasma: number;
  sleeve: number;
  shock: number;
  track: Track;
  /** Normalised distance along the current track. */
  along: number;
  clamp: number;
  pawl: number;
  thrust: number;
  heat: number;
  jet: number;
  jetAge: number;
  hover: number;
}

/** Ship distance along the cooling curve; shared with the flakes it sheds. */
const jetTravel = (progress: number): number => ramp(0.02, 0.88, progress);

function solvePose(state: PassageState, p: number): Pose {
  const pose: Pose = {
    aperture: 0,
    plasma: 0,
    sleeve: 0,
    shock: SHOCK_START,
    track: 'lane',
    along: 0,
    clamp: 1,
    pawl: 0,
    thrust: 0,
    heat: 0,
    jet: 0,
    jetAge: 0,
    hover: 0,
  };
  switch (state) {
    case 'idle':
      break;
    case 'approach':
      // Clamps release, then the hauler backs round the flank to the holding point.
      pose.clamp = 1 - ramp(0, 0.1, p);
      pose.along = ramp(0.1, 0.96, p);
      break;
    case 'opening':
      pose.clamp = 0;
      pose.along = 1;
      pose.aperture = ramp(0.04, 0.88, p);
      pose.plasma = 0.75 * ramp(0.22, 1, p);
      pose.sleeve = 0.25 * ramp(0.8, 1, p);
      pose.hover = bell(p);
      break;
    case 'transit':
      pose.clamp = 0;
      pose.track = 'axis';
      pose.along = ramp(0.04, 0.98, p);
      pose.aperture = 1;
      pose.plasma = 0.75 + 0.25 * ramp(0, 0.35, p) - 0.65 * ramp(0.6, 1, p);
      pose.sleeve = 0.25 + 0.75 * ramp(0, 0.3, p) - 0.7 * ramp(0.72, 1, p);
      pose.shock = lerp(SHOCK_START, SHOCK_END, ramp(0.04, 0.9, p));
      pose.thrust = bell(p);
      pose.heat = ramp(0.35, 0.75, p);
      break;
    case 'cooling':
      pose.track = 'jet';
      pose.along = jetTravel(p);
      pose.clamp = ramp(0.9, 1, p);
      pose.aperture = 1 - ramp(0.25, 0.88, p);
      pose.plasma = 0.35 * (1 - ramp(0, 0.4, p));
      pose.sleeve = 0.3 * (1 - ramp(0, 0.3, p));
      pose.shock = SHOCK_END;
      pose.thrust = 0.22 * bell(p / 0.6);
      pose.heat = 1 - ramp(0, 0.75, p);
      pose.jet = ramp(0.03, 0.2, p) * (1 - ramp(0.6, 0.96, p));
      pose.jetAge = p;
      break;
    case 'denied':
      // One aborted tug on the blades, pawls drop, the hauler returns to its berth.
      pose.aperture = 0.16 * bell(p / 0.2);
      pose.pawl = ramp(0.08, 0.24, p) * (1 - ramp(0.84, 0.99, p));
      pose.along = 1 - ramp(0.3, 0.9, p);
      pose.clamp = ramp(0.91, 1, p);
      pose.thrust = 0.6 * bell((p - 0.3) / 0.6);
      break;
  }
  return pose;
}

/** Still tableau shown for each state when motion is reduced. */
const REDUCED_PROGRESS: Readonly<Record<PassageState, number>> = {
  idle: 0,
  approach: 0.45,
  opening: 0.8,
  transit: 0.62,
  cooling: 1,
  denied: 0.28,
};

const LEGEND_INDEX: Readonly<Record<PassageState, number>> = {
  idle: -1,
  approach: 0,
  opening: 1,
  transit: 2,
  cooling: 3,
  denied: -1,
};

interface Flake {
  readonly birth: number;
  readonly life: number;
  readonly origin: THREE.Vector3;
  readonly drift: THREE.Vector3;
  readonly axis: THREE.Vector3;
  readonly spin: number;
  readonly size: number;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function makePassagePort(seed: number): PassagePort {
  const random = createRandom(seed);
  const between = (from: number, to: number) => lerp(from, to, random());
  const disposables = new Set<{ dispose: () => void }>();
  const root = new THREE.Group();
  root.name = 'passage-port';

  const noiseOffset = () => new THREE.Vector3(between(8, 90), between(8, 90), between(8, 90));

  const addMesh = (
    parent: THREE.Object3D,
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    solid: boolean,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = solid;
    mesh.receiveShadow = solid;
    mesh.frustumCulled = false;
    disposables.add(geometry).add(material);
    parent.add(mesh);
    return mesh;
  };

  const addInstances = (
    parent: THREE.Object3D,
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
    solid = true,
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.castShadow = solid;
    mesh.receiveShadow = solid;
    // Instances move every frame, so a cached bounding sphere would be stale.
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    disposables.add(geometry).add(material).add(mesh);
    parent.add(mesh);
    return mesh;
  };

  const commit = (mesh: THREE.InstancedMesh) => {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.boundingBox = null;
    mesh.boundingSphere = null;
  };

  // Materials shared by several assemblies.
  const steel = createWornMaterial('worn-steel', {
    metalness: 0.74,
    roughness: 0.5,
    oxide: 0.42,
    offset: noiseOffset(),
  });
  const bladeSteel = createWornMaterial('blade-steel', {
    metalness: 0.88,
    roughness: 0.36,
    oxide: 0.22,
    offset: noiseOffset(),
  });
  const brass = createWornMaterial('brass', {
    metalness: 0.92,
    roughness: 0.38,
    oxide: 0.3,
    offset: noiseOffset(),
  });
  const hullMetal = createWornMaterial('hull', {
    metalness: 0.55,
    roughness: 0.54,
    oxide: 0.36,
    offset: noiseOffset(),
  });
  const cargoPaint = createWornMaterial('cargo', {
    metalness: 0.22,
    roughness: 0.66,
    oxide: 0.4,
    offset: noiseOffset(),
  });
  hullMetal.emissive.set('#6a2c12');

  // Gate.
  const gate = new THREE.Group();
  gate.name = 'gate';
  root.add(gate);
  addMesh(gate, 'structure', buildStructure(), steel, true);
  addMesh(gate, 'brasswork', buildBrasswork(), brass, true);

  const blades = BLADE_STAGES.map((stage) =>
    addInstances(gate, stage.name, buildBlade(stage), bladeSteel, stage.count),
  );
  const cages = addInstances(gate, 'crawler-cages', buildCage(), steel, CAGE_COUNT);
  const pinions = addInstances(gate, 'pinions', buildPinion(), brass, CAGE_COUNT * 2);
  const pawls = addInstances(gate, 'lock-pawls', buildPawl(), steel, PAWL_COUNT);
  const pointer = addMesh(gate, 'aperture-pointer', buildPointer(), brass, true);
  pointer.position.set(1.058, 0, 0.081);

  const ballMaterial = new THREE.MeshStandardMaterial({
    color: '#a4a9a8',
    metalness: 0.95,
    roughness: 0.2,
  });
  ballMaterial.name = 'bearing-steel';
  const balls = addInstances(
    gate,
    'bearings',
    new THREE.SphereGeometry(0.014, 10, 6),
    ballMaterial,
    BALL_COUNT,
  );

  const matrix = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const lampColor = new THREE.Color();

  const coils = addInstances(gate, 'magnet-coils', buildCoil(), brass, COIL_COUNT);
  coils.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  for (let i = 0; i < COIL_COUNT; i += 1) {
    const angle = ((i + 0.5) / COIL_COUNT) * TAU;
    matrix.makeRotationZ(angle).setPosition(0.8 * Math.cos(angle), 0.8 * Math.sin(angle), -0.124);
    coils.setMatrixAt(i, matrix);
  }
  commit(coils);

  const lampGeometry = new THREE.SphereGeometry(0.0108, 10, 4, 0, TAU, 0, Math.PI / 2).rotateX(
    Math.PI / 2,
  );
  const lampMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  lampMaterial.name = 'status-lamps';
  const lamps = addInstances(
    gate,
    'status-lamps',
    lampGeometry,
    lampMaterial,
    RING_LAMPS + LEGEND_LAMPS,
    false,
  );
  lamps.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  for (let i = 0; i < RING_LAMPS; i += 1) {
    const angle = ringLampAngle(i);
    lamps.setMatrixAt(i, matrix.makeTranslation(0.862 * Math.cos(angle), 0.862 * Math.sin(angle), 0.102));
  }
  for (let i = 0; i < LEGEND_LAMPS; i += 1) {
    lamps.setMatrixAt(RING_LAMPS + i, matrix.makeTranslation(1.08, 0.44 + i * 0.085, 0.073));
  }
  for (let i = 0; i < RING_LAMPS + LEGEND_LAMPS; i += 1) lamps.setColorAt(i, lampColor.setRGB(0, 0, 0));
  commit(lamps);

  const clamps = addInstances(root, 'berth-clamps', buildClamp(), steel, 4);

  // Charged media. Render order is explicit because all three share an origin.
  const plasma = createPlasmaMaterial();
  const plasmaMesh = addMesh(
    gate,
    'plasma',
    new THREE.CircleGeometry(THROAT_RADIUS - 0.002, 72),
    plasma.material,
    false,
  );
  plasmaMesh.position.z = -0.012;
  plasmaMesh.renderOrder = 1;

  const sleeve = createSleeveMaterial();
  const sleeveGeometry = new THREE.CylinderGeometry(0.42, 0.42, 1.34, 72, 20, true)
    .rotateX(Math.PI / 2)
    .translate(0, 0, -0.045);
  const sleeveMesh = addMesh(gate, 'shock-sleeve', sleeveGeometry, sleeve.material, false);
  sleeveMesh.renderOrder = 2;

  // Tracks. The lane clears the drum's flank; the jet curve sweeps out to the berth.
  const lane = new THREE.CatmullRomCurve3([
    BERTH.clone(),
    point(-1.17, -0.2, 0.5),
    point(-1.19, 0, 0),
    point(-1.16, 0.04, -0.56),
    point(-0.56, 0.02, -0.94),
    point(0, 0, HOLD_Z),
  ]);
  const jetCurve = new THREE.CubicBezierCurve3(
    point(0, 0, EXIT_Z),
    point(0, 0.02, 1.08),
    point(-0.74, -0.02, 1.12),
    BERTH.clone(),
  );

  const jet = createJetMaterial();
  const jetMesh = addMesh(
    root,
    'cooling-jet',
    new THREE.TubeGeometry(jetCurve, 48, 0.1, 12, false),
    jet.material,
    false,
  );
  jetMesh.renderOrder = 3;

  // Hauler.
  const hauler = new THREE.Group();
  hauler.name = 'hauler';
  root.add(hauler);
  addMesh(hauler, 'hull', buildHull(), hullMetal, true);

  const cargo = addInstances(hauler, 'cargo', buildContainer(), cargoPaint, 12);
  cargo.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  let slot = 0;
  for (const z of [-0.11, 0.008, 0.126]) {
    for (const y of [-0.05, 0.05]) {
      for (const x of [-0.064, 0.064]) {
        cargo.setMatrixAt(slot, matrix.makeTranslation(x, y, z));
        const paint = itemAt(CARGO_COLORS, Math.floor(random() * CARGO_COLORS.length));
        cargo.setColorAt(slot, lampColor.set(paint).multiplyScalar(between(0.82, 1.08)));
        slot += 1;
      }
    }
  }
  commit(cargo);

  const shipLights = new THREE.MeshBasicMaterial({ vertexColors: true });
  shipLights.name = 'ship-lights';
  addMesh(hauler, 'ship-lights', buildShipLights(), shipLights, false);

  const plumeMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  plumeMaterial.name = 'plumes';
  const plumes = addMesh(hauler, 'plumes', buildPlumes(), plumeMaterial, false);
  plumes.position.z = -0.31;
  plumes.renderOrder = 4;

  // Frost shed by the hull: born on the arrival curve, thrown to its outer side.
  const flakeMaterial = new THREE.MeshStandardMaterial({
    color: '#c3cfcf',
    metalness: 0,
    roughness: 0.55,
  });
  flakeMaterial.name = 'frost';
  const flakeMesh = addInstances(
    root,
    'frost',
    new THREE.OctahedronGeometry(1, 0),
    flakeMaterial,
    FLAKE_COUNT,
    false,
  );
  const flakes: Flake[] = Array.from({ length: FLAKE_COUNT }, () => {
    const birth = between(0.03, 0.58);
    const travel = jetTravel(birth);
    const angle = between(-1.25, 1.25);
    const reach = between(0.09, 0.3);
    const tangent = jetCurve.getTangentAt(travel);
    // Ninety degrees from the direction of travel in plan, fanned vertically.
    const lateral = point(-tangent.z, 0, tangent.x).multiplyScalar(random() < 0.68 ? -1 : 1);
    return {
      birth,
      life: between(0.2, 0.38),
      origin: jetCurve
        .getPointAt(travel)
        .add(point(between(-0.09, 0.09), between(-0.07, 0.07), between(-0.12, 0.08))),
      drift: lateral
        .multiplyScalar(Math.cos(angle) * reach)
        .add(point(0, Math.sin(angle) * reach * 0.7, 0))
        .addScaledVector(tangent, reach * 0.35),
      axis: point(between(-1, 1), between(-1, 1), between(0.1, 1)).normalize(),
      spin: between(2, 7),
      size: between(0.0035, 0.0105),
    };
  });

  const poseIris = (aperture: number) => {
    const crawl = CRAWL_ANGLE * aperture;
    // Outer stage first: each inner stage adds its own travel to its carrier's.
    let carried = 0;
    for (let s = BLADE_STAGES.length - 1; s >= 0; s -= 1) {
      const stage = itemAt(BLADE_STAGES, s);
      const mesh = itemAt(blades, s);
      carried += stage.travel * ramp(stage.from, stage.to, aperture);
      for (let i = 0; i < stage.count; i += 1) {
        const angle = (i / stage.count) * TAU + stage.phase + crawl * stage.twist;
        matrix.makeRotationZ(angle).setPosition(carried * Math.cos(angle), carried * Math.sin(angle), 0);
        mesh.setMatrixAt(i, matrix);
      }
      commit(mesh);
    }

    for (let i = 0; i < CAGE_COUNT; i += 1) {
      const angle = (i / CAGE_COUNT) * TAU + 0.2 + crawl;
      matrix
        .makeRotationZ(angle)
        .setPosition(DRIVE_RADIUS * Math.cos(angle), DRIVE_RADIUS * Math.sin(angle), 0);
      cages.setMatrixAt(i, matrix);
      // Tooth meets gap both at the ring gear and between the two pinions.
      const halfTooth = Math.PI / PINION_TEETH;
      const drive = Math.PI - halfTooth + GEAR_RATIO * angle;
      const idler = 2 * IDLER_DIRECTION + Math.PI - halfTooth - drive;
      pinions.setMatrixAt(i * 2, local.makeRotationZ(drive).premultiply(matrix));
      local.makeRotationZ(idler).setPosition(IDLER_X, IDLER_Y, 0).premultiply(matrix);
      pinions.setMatrixAt(i * 2 + 1, local);
    }
    commit(cages);
    commit(pinions);

    for (let i = 0; i < BALL_COUNT; i += 1) {
      const angle = (i / BALL_COUNT) * TAU + crawl * 0.5;
      balls.setMatrixAt(
        i,
        matrix.makeTranslation(0.581 * Math.cos(angle), 0.581 * Math.sin(angle), 0.134),
      );
    }
    commit(balls);
    pointer.position.y = lerp(-0.62, 0.28, aperture);
  };

  const poseLocks = (pawl: number, clamp: number) => {
    for (let i = 0; i < PAWL_COUNT; i += 1) {
      const seat = Math.PI / 2 + (i / PAWL_COUNT) * TAU;
      matrix
        .makeRotationZ(seat + (Math.PI / 2) * (1 + pawl))
        .setPosition(PAWL_RADIUS * Math.cos(seat), PAWL_RADIUS * Math.sin(seat), 0);
      pawls.setMatrixAt(i, matrix);
    }
    commit(pawls);

    const swing = lerp(-1.2, 0.12, clamp);
    for (let i = 0; i < 4; i += 1) {
      const side = i % 2 === 0 ? 1 : -1;
      matrix
        .makeRotationY(side > 0 ? 0 : Math.PI)
        .multiply(local.makeRotationZ(swing))
        .setPosition(BERTH.x + side * 0.14, BERTH.y - 0.16, BERTH.z + (i < 2 ? -0.1 : 0.1));
      clamps.setMatrixAt(i, matrix);
    }
    commit(clamps);
  };

  const poseHauler = (pose: Pose, time: number) => {
    const swing = Math.sin(Math.PI * pose.along);
    hauler.rotation.set(0, 0, 0);
    if (pose.track === 'axis') {
      hauler.position.set(0, 0, lerp(HOLD_Z, EXIT_Z, pose.along));
    } else if (pose.track === 'lane') {
      lane.getPointAt(pose.along, hauler.position);
      hauler.rotation.set(0, 0.08 * swing, 0.1 * swing);
    } else {
      jetCurve.getPointAt(pose.along, hauler.position);
      hauler.rotation.set(0.05 * swing, -0.42 * swing, 0.2 * swing);
    }
    hauler.position.y += 0.006 * pose.hover * Math.sin(time * 0.9);
    hullMetal.emissiveIntensity = 0.4 * pose.heat;

    plumes.visible = pose.thrust > 0.001;
    plumes.scale.z = 0.35 + pose.thrust * (0.8 + 0.05 * Math.sin(time * 7.3));
    plumeMaterial.opacity = 0.75 * pose.thrust;
  };

  const poseMedia = (pose: Pose, time: number) => {
    plasma.uniforms.uStrength.value = pose.plasma;
    plasma.uniforms.uFlow.value = wrap(time * 0.55, 256);
    plasmaMesh.visible = pose.plasma > 0.001;

    sleeve.uniforms.uStrength.value = pose.sleeve;
    sleeve.uniforms.uFlow.value = wrap(time * 0.9, 256);
    sleeve.uniforms.uCursor.value = pose.shock;
    sleeveMesh.visible = pose.sleeve > 0.001;

    jet.uniforms.uStrength.value = pose.jet;
    jet.uniforms.uFlow.value = wrap(time * 0.4, 256);
    jet.uniforms.uCursor.value = pose.along;
    jet.uniforms.uAge.value = pose.jetAge;
    jetMesh.visible = pose.jet > 0.001;

    let alive = 0;
    flakes.forEach((flake, index) => {
      const age = pose.track === 'jet' ? (pose.jetAge - flake.birth) / flake.life : -1;
      if (age <= 0 || age >= 1) {
        matrix.makeScale(0, 0, 0);
      } else {
        alive += 1;
        position.copy(flake.origin).addScaledVector(flake.drift, 1 - Math.exp(-2.6 * age));
        quaternion.setFromAxisAngle(flake.axis, flake.spin * age);
        scale.setScalar(flake.size * Math.sin(Math.PI * age));
        matrix.compose(position, quaternion, scale);
      }
      flakeMesh.setMatrixAt(index, matrix);
    });
    commit(flakeMesh);
    flakeMesh.visible = alive > 0;
  };

  const setLamp = (index: number, hue: 'cyan' | 'gold', level: number) => {
    if (hue === 'cyan') lampColor.setRGB(0.09, 0.62, 0.7);
    else lampColor.setRGB(0.86, 0.5, 0.11);
    lamps.setColorAt(index, lampColor.multiplyScalar(0.07 + 0.93 * clamp01(level)));
  };

  /**
   * Progress is carried by the number of lit lamps and state by the legend position
   * and lamp pattern, never by hue alone. Pulses stay below 0.6 Hz.
   */
  const poseLamps = (state: PassageState, progress: number, time: number) => {
    const breath = 0.5 + 0.5 * Math.sin(time * 1.1);
    for (let i = 0; i < RING_LAMPS; i += 1) {
      const filled = clamp01(progress * RING_LAMPS - i);
      switch (state) {
        case 'idle':
          setLamp(i, 'cyan', i % 6 === 0 ? 0.3 + 0.15 * breath : 0);
          break;
        case 'approach':
          setLamp(i, 'cyan', filled * 0.8);
          break;
        case 'opening':
          setLamp(i, filled > 0 ? 'gold' : 'cyan', filled > 0 ? 0.2 + 0.7 * filled : 0.2);
          break;
        case 'transit':
          setLamp(i, 'cyan', 0.78 + 0.18 * Math.sin(time * 1.6 - (i / RING_LAMPS) * TAU));
          break;
        case 'cooling':
          setLamp(i, 'gold', (1 - filled) * 0.75);
          break;
        case 'denied': {
          const firstPair = i % 4 < 2;
          setLamp(i, 'gold', firstPair ? 0.55 + 0.4 * breath : 0.12);
          break;
        }
      }
    }
    for (let i = 0; i < LEGEND_LAMPS; i += 1) {
      const lit = state === 'denied' ? i === 0 || i === LEGEND_LAMPS - 1 : i === LEGEND_INDEX[state];
      const hue = state === 'approach' || state === 'transit' || state === 'idle' ? 'cyan' : 'gold';
      setLamp(RING_LAMPS + i, hue, lit ? 0.9 : 0);
    }
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };

  let disposed = false;

  const step: PassagePort['step'] = (timeSeconds, progress, state, reduced) => {
    if (disposed) return;
    const time = reduced || !Number.isFinite(timeSeconds) ? 0 : timeSeconds;
    const reported = clamp01(progress);
    const pose = solvePose(state, reduced ? REDUCED_PROGRESS[state] : reported);
    poseIris(pose.aperture);
    poseLocks(pose.pawl, pose.clamp);
    poseHauler(pose, time);
    poseMedia(pose, time);
    poseLamps(state, reported, time);
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    for (const resource of disposables) resource.dispose();
    disposables.clear();
    root.clear();
  };

  step(0, 0, 'idle', false);
  return { root, step, dispose };
}
