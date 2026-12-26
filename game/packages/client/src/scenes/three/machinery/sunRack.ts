/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Sun rack: an animated high-efficiency power annex (photovoltaic wings + thermal trough).
 *
 * Local axes   +Z up, ground at z = 0, footprint [-.5, .5] x [-.5, .5], height below 1.05.
 *              Hinge shafts run along X; collectors lean toward -Y, the "sunward" side.
 * Integration  Add `group` to a parent, then place, rotate or scale it freely. Lights, environment
 *              map, shadows and tone mapping stay with the host renderer.
 * Status       `seconds`  absolute elapsed time; a non-finite value holds the last valid time.
 *              `activity` 0 parked .. 1 in service; clamped, and a non-finite value parks.
 *              `reduced`  keeps the pose dictated by activity, stops sun tracking, docks the cleaner.
 *              The pose is a pure function of these inputs, hence independent of frame rate. An
 *              abrupt activity change is an abrupt pose change: ease activity in the host.
 * Sequence     Trackers rise, wings unfold, trough petals open; only then does the cleaner depart.
 * Ownership    The rack owns the geometries, materials and instance buffers it creates, nothing else.
 *              `dispose` leaves the parent and any foreign child alone: the host detaches `group`.
 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineCurve3,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  Sphere,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';

export interface SunRack {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}
type Vec = readonly [number, number, number];
interface Tone {
  readonly color: Color;
  readonly wear: number;
}

const TAU = Math.PI * 2;
/** Photovoltaic trackers: shaft position, then hinge offset from the shaft. */
const PV = { y: -0.235, z: 0.34, pitch: 0.325, hingeX: 0.014, hingeZ: 0.036 } as const;
/** Trough mirror z = y² / 4f, measured from the petal hinge located `vertex` above the shaft. */
const TROUGH = { y: 0.27, z: 0.75, vertex: 0.036, focal: 0.11, centreX: -0.06, half: 0.34 } as const;
const CLEANER = { dock: 0.36, travel: 0.72, period: 28, gearRadius: 0.012 } as const;
/** Joint amplitudes in radians (32°, 5°, 84°, 58°) and the sun-tracking period in seconds. */
const MOTION = {
  tilt: (32 * TAU) / 360,
  sway: (5 * TAU) / 360,
  fold: (84 * TAU) / 360,
  lift: (58 * TAU) / 360,
  period: 90,
} as const;
/** Tracker abscissa, and where its conduits enter the inverter. */
const TRACKERS = [
  { x: -PV.pitch, entry: -0.27 },
  { x: 0, entry: -0.05 },
  { x: PV.pitch, entry: 0.08 },
] as const;
const DISC_STATIONS = [-0.17, -0.115, -0.06, 0.06, 0.115, 0.17] as const;

const tone = (hex: number, wear: number): Tone => ({ color: new Color(hex), wear });
const SHELL = tone(0xe4e2da, 0.05),
  GRAPHITE = tone(0x2b2f33, 0.14),
  ALLOY = tone(0x9aa0a3, 0.1);
const AMBER = tone(0xe39a1c, 0.08),
  STEEL = tone(0xa9adb0, 0.16);
const CELL = tone(0x0b1a2c, 0.3),
  MIRROR = tone(0xd5dcdf, 0.03);

const SIDES = [-1, 1] as const;
const LOOP = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;
const UP = new Vector3(0, 0, 1),
  UNIT = new Vector3(1, 1, 1);
const HALF_TURN = new Matrix4().makeRotationZ(Math.PI);

/** Height of the mirror above its hinge, and its slope angle, at a given distance from the vertex line. */
const parabola = (y: number): number => (y * y) / (4 * TROUGH.focal);
const lean = (y: number): number => Math.atan(y / (2 * TROUGH.focal));

/** Mulberry32: small, fast and reproducible everywhere. */
function seeded(seed: number): () => number {
  let state = (Number.isFinite(seed) ? Math.trunc(seed) : 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smootherstep between two activity levels: zero velocity and acceleration at both ends. */
function ramp(level: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (level - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function place(x: number, y: number, z: number, rx = 0, rz = 0): Matrix4 {
  return new Matrix4().makeRotationFromEuler(new Euler(rx, 0, rz)).setPosition(x, y, z);
}

// Primitives. All carry UVs, from which the brushed materials derive their glint direction.

function assemble(position: number[], normal: number[], uv: number[], index: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

function attribute(geometry: BufferGeometry, name: string): BufferAttribute {
  const value: unknown = geometry.getAttribute(name);
  if (!(value instanceof BufferAttribute)) throw new Error(`sunRack: primitive without ${name}`);
  return value;
}

/** Flat-shaded convex solid containing the origin; each facet is oriented away from it. */
function convexSolid(facets: readonly (readonly Vector3[])[]): BufferGeometry {
  const position: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const edge = new Vector3(),
    other = new Vector3(),
    n = new Vector3();
  for (const facet of facets) {
    const [p0, p1, p2] = facet;
    if (!p0 || !p1 || !p2) continue;
    n.crossVectors(edge.subVectors(p1, p0), other.subVectors(p2, p0)).normalize();
    const outward = n.dot(p0) >= 0;
    if (!outward) n.negate();
    const sideways = Math.abs(n.x) > 0.8,
      first = position.length / 3;
    for (const p of facet) {
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      uv.push(sideways ? p.y : p.x, sideways ? p.z : p.y + p.z / 2);
    }
    for (let i = 2; i < facet.length; i += 1) {
      if (outward) index.push(first, first + i - 1, first + i);
      else index.push(first, first + i, first + i - 1);
    }
  }
  return assemble(position, normal, uv, index);
}

/** Box with chamfered edges, so that every silhouette edge catches a thin highlight. */
function bevelBox(width: number, depth: number, height: number, bevel = 0.002): BufferGeometry {
  const half = [width / 2, depth / 2, height / 2];
  const corner = (face: number, signs: Vec): Vector3 =>
    new Vector3().fromArray(
      half.map((extent, axis) => (signs[axis] ?? 1) * (axis === face ? extent : extent - bevel)),
    );
  // Signs given relative to `axis`, returned in x, y, z order.
  const cycle = (axis: number, a: number, b: number, c: number): Vec =>
    axis === 0 ? [a, b, c] : axis === 1 ? [c, a, b] : [b, c, a];
  const facets: Vector3[][] = [];
  for (const a of SIDES) {
    for (const [b, c] of LOOP) facets.push([0, 1, 2].map((face) => corner(face, [a, b, c])));
    for (const axis of [0, 1, 2]) {
      const next = (axis + 1) % 3;
      facets.push(LOOP.map(([b, c]) => corner(axis, cycle(axis, a, b, c))));
      for (const b of SIDES) {
        const low = cycle(axis, a, b, -1),
          high = cycle(axis, a, b, 1);
        facets.push([corner(axis, low), corner(next, low), corner(next, high), corner(axis, high)]);
      }
    }
  }
  return convexSolid(facets);
}

/** Pseudo-square silicon cell: octagonal tile with sloped flanks and no hidden underside. */
function cellTile(
  width: number,
  depth: number,
  height: number,
  cut: number,
  inset: number,
): BufferGeometry {
  const outline = (shrink: number, z: number): Vector3[] => {
    const x = width / 2 - shrink,
      y = depth / 2 - shrink;
    return [
      new Vector3(x - cut, -y, z),
      new Vector3(x, cut - y, z),
      new Vector3(x, y - cut, z),
      new Vector3(x - cut, y, z),
      new Vector3(cut - x, y, z),
      new Vector3(-x, y - cut, z),
      new Vector3(-x, cut - y, z),
      new Vector3(cut - x, -y, z),
    ];
  };
  const top = outline(inset, height / 2),
    base = outline(0, -height / 2);
  const flanks = base.map((start, i) => {
    const next = (i + 1) % base.length;
    return [start, base[next], top[next], top[i]].filter((p): p is Vector3 => p !== undefined);
  });
  return convexSolid([top, ...flanks]);
}

/** Plate bent along the parabola between y0 and y1; `top` and `bottom` are offsets along its normal. */
function bentPlate(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  top: number,
  bottom: number,
): BufferGeometry {
  const plate = new BoxGeometry(x1 - x0, y1 - y0, top - bottom, 1, 10, 1);
  plate.translate((x0 + x1) / 2, (y0 + y1) / 2, (top + bottom) / 2);
  const points = attribute(plate, 'position'),
    normals = attribute(plate, 'normal');
  for (let i = 0; i < points.count; i += 1) {
    const y = points.getY(i),
      offset = points.getZ(i),
      ny = normals.getY(i),
      nz = normals.getZ(i);
    const sin = Math.sin(lean(y)),
      cos = Math.cos(lean(y));
    points.setXYZ(i, points.getX(i), y - sin * offset, parabola(y) + cos * offset);
    normals.setXYZ(i, normals.getX(i), ny * cos - nz * sin, ny * sin + nz * cos);
  }
  return plate;
}

function rod(
  axis: 'x' | 'y' | 'z',
  radius: number,
  length: number,
  segments: number,
  tip = radius,
): BufferGeometry {
  const geometry = new CylinderGeometry(tip, radius, length, segments);
  if (axis === 'x') geometry.rotateZ(-Math.PI / 2);
  if (axis === 'z') geometry.rotateX(Math.PI / 2);
  return geometry;
}

/** Straight runs joined by rounded elbows; tube rings are spent on the elbows only. */
function pipe(route: readonly Vec[], radius: number, sides = 8): BufferGeometry {
  const points = route.map((p) => new Vector3(...p));
  const stations = points.flatMap((point, i) => {
    const before = points[i - 1],
      after = points[i + 1];
    if (!before || !after) return [point];
    const start = point.clone().lerp(before, Math.min(0.5, 0.022 / before.distanceTo(point)));
    const end = point.clone().lerp(after, Math.min(0.5, 0.022 / after.distanceTo(point)));
    return [0, 0.25, 0.5, 0.75, 1].map((t) =>
      start.clone().lerp(point, t).lerp(point.clone().lerp(end, t), t),
    );
  });
  const last = stations.length - 1;
  const station = (i: number): Vector3 => stations[Math.min(last, Math.max(0, i))] ?? UP;
  // TubeGeometry samples a curve uniformly: map each uniform sample onto one station.
  const path = new LineCurve3();
  path.getPointAt = (u, target = new Vector3()) => target.copy(station(Math.round(u * last)));
  path.getTangentAt = (u, target = new Vector3()) =>
    target.subVectors(station(Math.round(u * last) + 1), station(Math.round(u * last) - 1)).normalize();
  return new TubeGeometry(path, last, radius, sides, false);
}

/** Merges rigidly placed primitives sharing one material; tone and seeded wear become vertex colour. */
class SurfaceBatch {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];
  private readonly random: () => number;

  constructor(random: () => number) {
    this.random = random;
  }

  add(source: BufferGeometry, { color, wear }: Tone, at: Matrix4 = new Matrix4()): void {
    const points = attribute(source, 'position'),
      normals = attribute(source, 'normal'),
      uvs = attribute(source, 'uv');
    const first = this.position.length / 3,
      order = source.getIndex(),
      v = new Vector3();
    const partShade = 1 + (this.random() - 0.5) * wear;
    for (let i = 0; i < points.count; i += 1) {
      v.fromBufferAttribute(points, i).applyMatrix4(at);
      this.position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normals, i).transformDirection(at);
      this.normal.push(v.x, v.y, v.z);
      this.uv.push(uvs.getX(i), uvs.getY(i));
      const shade = partShade * (1 + (this.random() - 0.5) * wear);
      this.color.push(color.r * shade, color.g * shade, color.b * shade);
    }
    for (let i = 0; i < (order?.count ?? points.count); i += 1)
      this.index.push(first + (order?.getX(i) ?? i));
    source.dispose();
  }

  beam(surface: Tone, from: Vec, to: Vec, width: number, depth: number): void {
    const start = new Vector3(...from),
      end = new Vector3(...to),
      axis = end.clone().sub(start),
      length = axis.length();
    const turn = new Quaternion().setFromUnitVectors(UP, axis.normalize());
    this.add(
      bevelBox(width, depth, length),
      surface,
      new Matrix4().compose(start.lerp(end, 0.5), turn, UNIT),
    );
  }

  build(): BufferGeometry {
    const geometry = assemble(this.position, this.normal, this.uv, this.index);
    geometry.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    return geometry;
  }
}

function buildPedestals(paint: SurfaceBatch, steel: SurfaceBatch): void {
  const y = PV.y,
    drive = PV.pitch / 2;
  for (const { x, entry } of TRACKERS) {
    paint.add(bevelBox(0.11, 0.13, 0.016, 0.003), GRAPHITE, place(x, y, 0.008));
    paint.add(bevelBox(0.05, 0.06, 0.25, 0.008), SHELL, place(x, y, 0.141));
    paint.add(bevelBox(0.086, 0.05, 0.02, 0.004), SHELL, place(x, y, 0.274));
    paint.add(bevelBox(0.052, 0.062, 0.006, 0.001), AMBER, place(x, y, 0.235));
    paint.add(new BoxGeometry(0.028, 0.003, 0.09), GRAPHITE, place(x, y - 0.0305, 0.13));
    paint.add(bevelBox(0.042, 0.014, 0.04), GRAPHITE, place(x, -0.1, 0.02));
    for (const side of SIDES) {
      paint.add(bevelBox(0.008, 0.036, 0.06), SHELL, place(x + side * 0.034, y, 0.312));
      paint.add(rod('x', 0.021, 0.012, 14), GRAPHITE, place(x + side * 0.034, y, PV.z));
      for (const end of SIDES)
        steel.add(rod('z', 0.005, 0.006, 6), STEEL, place(x + side * 0.043, y + end * 0.052, 0.018));
      // Paired conduits keep their left/right order through both elbows, hence the signed lane.
      const lane = side * 0.009,
        turn = 0.05 + (entry < x ? lane : -lane);
      steel.add(
        pipe(
          [
            [x + lane, -0.21, 0.03],
            [x + lane, turn, 0.03],
            [entry + lane, turn, 0.03],
            [entry + lane, 0.15, 0.03],
          ],
          0.0055,
          6,
        ),
        STEEL,
      );
    }
  }
  // One common shaft and slew drive: the mechanical reason why the bank moves as one.
  steel.add(rod('x', 0.01, 0.94, 16), STEEL, place(0, y, PV.z));
  paint.add(bevelBox(0.03, 0.03, 0.296), GRAPHITE, place(drive, y, 0.148));
  paint.add(bevelBox(0.06, 0.05, 0.05, 0.005), SHELL, place(drive, y, 0.32));
  paint.add(rod('y', 0.014, 0.05, 12), GRAPHITE, place(drive, y - 0.035, 0.285));
  paint.add(new BoxGeometry(0.061, 0.051, 0.004), AMBER, place(drive, y, 0.305));
}

function buildInverter(paint: SurfaceBatch): void {
  const x = -0.1,
    y = 0.28;
  paint.add(bevelBox(0.49, 0.31, 0.03, 0.004), GRAPHITE, place(x, y, 0.015));
  paint.add(bevelBox(0.46, 0.28, 0.32, 0.004), GRAPHITE, place(x, y, 0.19));
  for (const fin of [-0.234, -0.078, 0.078, 0.234])
    paint.add(bevelBox(0.012, 0.3, 0.33, 0.003), SHELL, place(x + fin, y, 0.195));
  for (const bay of [x - 0.156, x, x + 0.156]) {
    paint.add(bevelBox(0.142, 0.296, 0.016, 0.004), SHELL, place(bay, y, 0.352));
    paint.add(new BoxGeometry(0.138, 0.003, 0.004), AMBER, place(bay, 0.1315, 0.352));
    for (let slat = 0; slat < 7; slat += 1)
      paint.add(new BoxGeometry(0.142, 0.022, 0.004), ALLOY, place(bay, 0.14, 0.065 + slat * 0.04, 0.6));
    paint.add(bevelBox(0.138, 0.013, 0.28, 0.003), SHELL, place(bay, 0.4235, 0.19));
    paint.add(new BoxGeometry(0.006, 0.004, 0.05), GRAPHITE, place(bay + 0.052, 0.431, 0.2));
    paint.add(rod('z', 0.046, 0.01, 18), GRAPHITE, place(bay, y, 0.364));
    paint.add(rod('z', 0.012, 0.014, 10), SHELL, place(bay, y, 0.366));
    for (const turn of [0, TAU / 6, TAU / 3])
      paint.add(new BoxGeometry(0.088, 0.004, 0.003), ALLOY, place(bay, y, 0.37, 0, turn));
  }
}

function buildThermalLoop(paint: SurfaceBatch, steel: SurfaceBatch): void {
  const { y, z } = TROUGH;
  for (const side of SIDES) {
    const x = side * 0.455;
    paint.add(bevelBox(0.05, 0.3, 0.012, 0.003), GRAPHITE, place(x, y, 0.006));
    for (const leg of SIDES)
      paint.beam(SHELL, [x, y + leg * 0.11, 0.01], [x, y + leg * 0.012, 0.72], 0.026, 0.03);
    paint.add(bevelBox(0.016, 0.15, 0.016, 0.003), GRAPHITE, place(x, y, 0.3));
    paint.add(rod('x', 0.04, 0.036, 20), SHELL, place(x, y, z));
    paint.add(rod('x', 0.0405, 0.004, 20), AMBER, place(x, y, z));
    paint.add(rod('x', 0.026, 0.044, 16), GRAPHITE, place(x, y, z));
    steel.add(rod('x', 0.014, 0.006, 12), STEEL, place(side * 0.48, y, z));
  }
  paint.add(bevelBox(0.22, 0.14, 0.03, 0.004), GRAPHITE, place(0.295, 0.28, 0.015));
  for (const x of [0.24, 0.35]) {
    steel.add(rod('z', 0.045, 0.32, 24), STEEL, place(x, 0.28, 0.19));
    steel.add(rod('z', 0.045, 0.022, 24, 0.022), STEEL, place(x, 0.28, 0.361));
    steel.add(rod('z', 0.014, 0.01, 12), STEEL, place(x, 0.28, 0.377));
    for (const band of [0.1, 0.28]) paint.add(rod('z', 0.0465, 0.01, 18), GRAPHITE, place(x, 0.28, band));
  }
  steel.add(rod('y', 0.014, 0.008, 12), STEEL, place(0.24, 0.232, 0.2));
  // Hot outlet, cold return, then the crossover between both exchanger vessels.
  steel.add(
    pipe(
      [
        [0.47, y, z],
        [0.488, y, z],
        [0.488, y, 0.44],
        [0.35, 0.28, 0.44],
        [0.35, 0.28, 0.365],
      ],
      0.008,
    ),
    STEEL,
  );
  steel.add(
    pipe(
      [
        [-0.47, y, z],
        [-0.488, y, z],
        [-0.488, y, 0.06],
        [-0.488, 0.1, 0.06],
        [0.24, 0.1, 0.06],
        [0.24, 0.1, 0.2],
        [0.24, 0.245, 0.2],
      ],
      0.008,
    ),
    STEEL,
  );
  steel.add(
    pipe(
      [
        [0.24, 0.315, 0.14],
        [0.24, 0.365, 0.14],
        [0.35, 0.365, 0.14],
        [0.35, 0.315, 0.14],
      ],
      0.007,
    ),
    STEEL,
  );
  for (const x of [-0.38, -0.16, 0.17])
    paint.add(bevelBox(0.014, 0.024, 0.056), GRAPHITE, place(x, 0.1, 0.028));
}

/** Tracker head: origin on the shaft axis. */
function buildHead(steel: SurfaceBatch): void {
  steel.add(rod('x', 0.02, 0.048, 14), STEEL);
  steel.add(bevelBox(0.022, 0.46, 0.018, 0.003), STEEL, place(0, 0, 0.019));
  for (const side of SIDES)
    steel.add(rod('y', 0.005, 0.47, 8), STEEL, place(side * PV.hingeX, 0, PV.hingeZ));
  for (const y of [-0.16, 0, 0.16]) steel.add(bevelBox(0.04, 0.02, 0.008), STEEL, place(0, y, 0.031));
}

/** Photovoltaic wing: origin on its hinge, spreading along +X, glass facing +Z. */
function buildWing(frame: SurfaceBatch, glass: SurfaceBatch): void {
  const middle = 0.0735;
  for (const x of [0.0105, 0.1365])
    frame.add(bevelBox(0.007, 0.474, 0.014, 0.0015), SHELL, place(x, 0, 0));
  frame.add(new BoxGeometry(0.121, 0.468, 0.004), GRAPHITE, place(middle, 0, -0.004));
  for (const end of SIDES) {
    frame.add(bevelBox(0.126, 0.007, 0.014, 0.0015), SHELL, place(middle, end * 0.2365, 0));
    frame.add(new BoxGeometry(0.0025, 0.03, 0.006), AMBER, place(0.1403, end * 0.21, 0));
  }
  for (const y of [-0.16, 0, 0.16])
    frame.add(new BoxGeometry(0.122, 0.008, 0.007), ALLOY, place(middle, y, -0.0085));
  for (const y of [-0.2, -0.06, 0.06, 0.2]) frame.add(rod('y', 0.0075, 0.03, 8), GRAPHITE, place(0, y, 0));
  frame.add(new BoxGeometry(0.03, 0.04, 0.006), GRAPHITE, place(0.05, 0.08, -0.009));
  for (const x of [middle - 0.0395, middle, middle + 0.0395]) {
    for (const side of SIDES)
      frame.add(new BoxGeometry(0.0012, 0.462, 0.0035), ALLOY, place(x + side * 0.009, 0, 0.00125));
    for (let row = 0; row < 8; row += 1)
      glass.add(cellTile(0.0375, 0.0557, 0.004, 0.006, 0.0008), CELL, place(x, (row - 3.5) * 0.0577, 0));
  }
}

/** Trough petal: origin on its hinge, spreading along +Y, mirror facing the focal line. */
function buildPetal(frame: SurfaceBatch, mirror: SurfaceBatch): void {
  const { half } = TROUGH,
    rim = place(0, 0.2035, parabola(0.2));
  for (const x of [-half, -half / 2, 0, half / 2])
    mirror.add(bentPlate(x + 0.002, x + half / 2 - 0.002, 0.014, 0.196, 0.002, -0.001), MIRROR);
  frame.add(bentPlate(-half, half, 0.012, 0.2, -0.0005, -0.0045), SHELL);
  for (const x of [-0.3, -0.15, 0, 0.15, 0.3])
    frame.add(bentPlate(x - 0.004, x + 0.004, 0.012, 0.198, -0.004, -0.015), GRAPHITE);
  frame.add(rod('x', 0.005, half * 2, 8), SHELL, rim);
  for (const side of SIDES)
    frame.add(rod('x', 0.0056, 0.03, 8), AMBER, place(side * 0.32, 0, 0).premultiply(rim));
  // Asymmetric on purpose: the opposite petal is turned half a turn, so the knuckles interleave.
  for (const x of [-0.24, -0.09, 0.06, 0.21]) {
    frame.add(rod('x', 0.008, 0.028, 8), GRAPHITE, place(x, 0, 0));
    frame.add(new BoxGeometry(0.024, 0.01, 0.006), GRAPHITE, place(x, 0.01, -0.002));
  }
}

/** Torque tube, focal receiver and cleaner rail: origin on the trough shaft axis. */
function buildCarrier(steel: SurfaceBatch): void {
  const { centreX, vertex, focal, half } = TROUGH,
    focus = vertex + focal;
  steel.add(rod('x', 0.018, 0.9, 18), STEEL);
  steel.add(rod('x', 0.005, half * 2, 8), STEEL, place(centreX, 0, vertex));
  steel.add(rod('x', 0.0075, 0.82, 14), STEEL, place(0, 0, focus));
  steel.add(bevelBox(0.84, 0.01, 0.01), STEEL, place(0, 0, 0.178));
  for (const x of [-0.36, -0.21, -0.06, 0.09, 0.24, 0.405])
    steel.add(bevelBox(0.007, 0.008, 0.165), STEEL, place(x, 0, 0.0955));
  for (const x of [-0.285, -0.135, 0.015, 0.165])
    steel.add(rod('x', 0.0105, 0.014, 8), STEEL, place(x, 0, focus));
  for (const s of SIDES)
    steel.add(
      pipe(
        [
          [s * 0.4, 0, focus],
          [s * 0.425, 0, focus],
          [s * 0.425, 0, 0],
        ],
        0.006,
      ),
      STEEL,
    );
}

/** Cleaner carriage in trough coordinates; it straddles rail, receiver and struts without contact. */
function buildCleaner(paint: SurfaceBatch): void {
  paint.add(bevelBox(0.066, 0.036, 0.014, 0.003), SHELL, place(0, 0, 0.192));
  paint.add(new BoxGeometry(0.0675, 0.0375, 0.003), AMBER, place(0, 0, 0.192));
  for (const side of SIDES) {
    const arm = place(0, 0, TROUGH.vertex, 0, side > 0 ? 0 : Math.PI);
    paint.add(bevelBox(0.06, 0.006, 0.03), GRAPHITE, place(0, side * 0.0145, 0.176));
    paint.beam(SHELL, [0, side * 0.016, 0.17], [0, side * 0.2, 0.148], 0.02, 0.01);
    // Curved spindle holder, then the squeegee blade and its two brackets.
    paint.add(bentPlate(-0.005, 0.005, 0.028, 0.196, 0.015, 0.011), GRAPHITE, arm);
    paint.add(bentPlate(0.028, 0.031, 0.028, 0.196, 0.014, 0.004), GRAPHITE, arm);
    for (const y of [0.0875, 0.1425])
      paint.add(
        new BoxGeometry(0.03, 0.006, 0.003),
        ALLOY,
        place(0.015, y, parabola(y) + 0.0135).premultiply(arm),
      );
    for (const y of [0.06, 0.115, 0.17]) {
      const low = TROUGH.vertex + parabola(y) + 0.013,
        high = 0.172 - 0.12 * y;
      paint.add(rod('z', 0.004, high - low, 8), GRAPHITE, place(0, side * y, (high + low) / 2));
    }
    // Reflectance sensor: a dark passive lens, never a light source.
    paint.add(bevelBox(0.03, 0.018, 0.02), SHELL, place(0, side * 0.19, 0.152));
    paint.add(rod('x', 0.006, 0.036, 10), GRAPHITE, place(0, side * 0.19, 0.152));
  }
}

/** Polishing disc spinning about +Z; the single amber tuft makes its rotation legible. */
function buildDisc(paint: SurfaceBatch): void {
  paint.add(rod('z', 0.019, 0.004, 10), ALLOY, place(0, 0, 0.003));
  for (let tuft = 0; tuft < 6; tuft += 1) {
    const angle = (tuft * TAU) / 6,
      at = place(0.017 * Math.cos(angle), 0.017 * Math.sin(angle), -0.001, 0, angle);
    paint.add(new BoxGeometry(0.01, 0.005, 0.004), tuft === 0 ? AMBER : GRAPHITE, at);
  }
}

/** Builds a parked rack. An integer `seed` varies surface wear and glass tint, never the layout. */
export function createSunRack(seed: number): SunRack {
  const random = seeded(seed);
  const paint = new MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.46 });
  const steel = new MeshPhysicalMaterial({
    vertexColors: true,
    metalness: 1,
    roughness: 0.34,
    anisotropy: 0.55,
  });
  const glass = new MeshPhysicalMaterial({
    vertexColors: true,
    metalness: 0.2,
    roughness: 0.32,
    anisotropy: 0.3,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
  });
  const mirror = new MeshPhysicalMaterial({
    vertexColors: true,
    metalness: 1,
    roughness: 0.17,
    anisotropy: 0.35,
  });
  const owned: Mesh[] = [];
  const group = new Group(),
    trough = new Group(),
    cleaner = new Group();
  group.name = 'sun-rack';
  // Centre the swept envelope, including the moving panels at maximum tilt.
  group.position.y = 0.027;
  trough.name = 'trough';
  cleaner.name = 'cleaner';
  trough.position.set(0, TROUGH.y, TROUGH.z);
  group.add(trough);
  trough.add(cleaner);

  const mount = <T extends Mesh>(mesh: T, name: string, parent: Group, castShadow = true): T => {
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    owned.push(mesh);
    return mesh;
  };
  const pool = (batch: SurfaceBatch, material: Material, count: number): InstancedMesh => {
    const mesh = new InstancedMesh(batch.build(), material, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Fixed and conservative: valid for every pose, so culling never needs a recomputation.
    mesh.boundingSphere = new Sphere(new Vector3(), 1.3);
    return mesh;
  };
  const batch = (): SurfaceBatch => new SurfaceBatch(random);

  const fixedPaint = batch(),
    fixedSteel = batch(),
    carrierSteel = batch(),
    cleanerPaint = batch(),
    headSteel = batch();
  const wingPaint = batch(),
    wingGlass = batch(),
    petalPaint = batch(),
    petalMirror = batch(),
    discPaint = batch();
  buildPedestals(fixedPaint, fixedSteel);
  buildInverter(fixedPaint);
  buildThermalLoop(fixedPaint, fixedSteel);
  buildHead(headSteel);
  buildWing(wingPaint, wingGlass);
  buildPetal(petalPaint, petalMirror);
  buildCarrier(carrierSteel);
  buildCleaner(cleanerPaint);
  buildDisc(discPaint);

  mount(new Mesh(fixedPaint.build(), paint), 'static-paint', group);
  mount(new Mesh(fixedSteel.build(), steel), 'static-steel', group);
  mount(new Mesh(carrierSteel.build(), steel), 'trough-carrier', trough);
  mount(new Mesh(cleanerPaint.build(), paint), 'cleaner-body', cleaner);
  const heads = mount(pool(headSteel, steel, TRACKERS.length), 'tracker-heads', group);
  const wings = mount(pool(wingPaint, paint, TRACKERS.length * 2), 'wing-frames', group);
  const cells = mount(pool(wingGlass, glass, TRACKERS.length * 2), 'wing-glass', group, false);
  const petals = mount(pool(petalPaint, paint, 2), 'petal-frames', trough);
  const mirrors = mount(pool(petalMirror, mirror, 2), 'petal-mirrors', trough, false);
  const discs = mount(pool(discPaint, paint, DISC_STATIONS.length), 'cleaner-discs', cleaner, false);
  // Each glazing follows its frame exactly: one shared transform buffer, one upload.
  cells.instanceMatrix = wings.instanceMatrix;
  mirrors.instanceMatrix = petals.instanceMatrix;
  const tint = new Color();
  for (let i = 0; i < cells.count; i += 1) cells.setColorAt(i, tint.setScalar(0.88 + random() * 0.24));

  /** Disc seats: 7 thousandths above the mirror, facing along its normal. */
  const seats = DISC_STATIONS.map((y) =>
    place(
      0,
      y - Math.sin(lean(y)) * 0.007,
      TROUGH.vertex + parabola(y) + Math.cos(lean(y)) * 0.007,
      lean(y),
    ),
  );
  const frame = new Matrix4(),
    joint = new Matrix4(),
    result = new Matrix4();
  let clock = 0,
    disposed = false;
  let lastTilt = Number.NaN,
    lastFold = Number.NaN,
    lastLift = Number.NaN,
    lastX = Number.NaN;

  const poseTrackers = (tilt: number, fold: number): void => {
    for (let i = 0; i < TRACKERS.length; i += 1) {
      frame.makeRotationX(tilt).setPosition(TRACKERS[i]?.x ?? 0, PV.y, PV.z);
      heads.setMatrixAt(i, frame);
      joint.makeRotationY(-fold).setPosition(PV.hingeX, 0, PV.hingeZ);
      wings.setMatrixAt(i * 2, result.multiplyMatrices(frame, joint));
      joint.makeRotationY(fold).multiply(HALF_TURN).setPosition(-PV.hingeX, 0, PV.hingeZ);
      wings.setMatrixAt(i * 2 + 1, result.multiplyMatrices(frame, joint));
    }
    trough.rotation.x = tilt;
    heads.instanceMatrix.needsUpdate = true;
    wings.instanceMatrix.needsUpdate = true;
  };
  const posePetals = (lift: number): void => {
    petals.setMatrixAt(0, joint.makeRotationX(lift).setPosition(TROUGH.centreX, 0, TROUGH.vertex));
    petals.setMatrixAt(
      1,
      joint.makeRotationX(-lift).multiply(HALF_TURN).setPosition(TROUGH.centreX, 0, TROUGH.vertex),
    );
    petals.instanceMatrix.needsUpdate = true;
  };
  const poseCleaner = (x: number): void => {
    cleaner.position.x = x;
    // The discs are geared to the rail: they turn with distance, hence stop with the carriage.
    const spin = (CLEANER.dock - x) / CLEANER.gearRadius;
    for (let i = 0; i < seats.length; i += 1) {
      const seat = seats[i];
      if (seat)
        discs.setMatrixAt(
          i,
          result.multiplyMatrices(seat, joint.makeRotationZ(i % 2 === 0 ? spin : -spin)),
        );
    }
    discs.instanceMatrix.needsUpdate = true;
  };

  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    if (Number.isFinite(seconds)) clock = seconds;
    const level = Number.isFinite(activity) ? Math.min(1, Math.max(0, activity)) : 0;
    const rise = ramp(level, 0, 0.35);
    const sway = reduced ? 0 : MOTION.sway * rise * Math.sin(TAU * ((clock / MOTION.period) % 1));
    const tilt = MOTION.tilt * rise + sway;
    const fold = MOTION.fold * (1 - ramp(level, 0.1, 0.6));
    const lift = MOTION.lift * (1 - ramp(level, 0.25, 0.65));
    // Interlock: the carriage may leave its dock only once the petals are fully open.
    const engaged = reduced ? 0 : ramp(level, 0.7, 1);
    const stroke = 0.5 - 0.5 * Math.cos(TAU * ((clock / CLEANER.period) % 1));
    const x = CLEANER.dock - CLEANER.travel * engaged * stroke;
    // A steady pose uploads nothing to the GPU.
    if (tilt !== lastTilt || fold !== lastFold) poseTrackers(tilt, fold);
    if (lift !== lastLift) posePetals(lift);
    if (x !== lastX) poseCleaner(x);
    lastTilt = tilt;
    lastFold = fold;
    lastLift = lift;
    lastX = x;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (const mesh of owned) {
      mesh.geometry.dispose();
      if (mesh instanceof InstancedMesh) mesh.dispose();
    }
    for (const material of [paint, steel, glass, mirror]) material.dispose();
  };

  tick(0, 0, true);
  return { group, tick, dispose };
}
