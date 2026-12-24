/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Medical transfer bay: a hovering ambulance cycling on a clamp pad.
 *
 * Axes (parent-local units): +Z up, ground z = 0, footprint inside [-.5, .5] on X and Y, height < 1.05.
 * The docked ambulance points to +X. The tall service spine stands on the +Y edge, so the clearest
 * view is from the -Y side; rotate `group` about Z to suit the site.
 *
 * Integration: add `group` to the scene, then call `tick(seconds, activity, reduced)` once per frame.
 *  - seconds: absolute elapsed time. The pose is a pure function of the inputs, so any frame rate,
 *    pause or seek gives the same picture. A non-finite value holds the last valid time.
 *  - activity: 0 parks the craft, 1 flies the full circuit. In between, clamps open first (0-.1), then
 *    height grows (.1-.6), then the turn (.4-1). Ramp it over 2-3 s to recall the craft gracefully;
 *    a hard step to 0 parks it at once.
 *  - reduced: docked, motionless scene; the lamp holds a steady level that still reflects activity.
 * Metal needs something to reflect: the host should provide `scene.environment` or several lights.
 *
 * Ownership: this module owns every geometry, material, texture and instance buffer it creates.
 * `dispose()` frees those and detaches its own children; `group` itself stays where the host put it.
 */
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RGBAFormat,
  RepeatWrapping,
  Sphere,
  TorusGeometry,
  UnsignedByteType,
  Vector2,
  Vector3,
} from 'three';

export interface MedTransfer {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Start time of each phase, in seconds within one cycle. Seed 0 starts at cycle time 0. */
export const MED_TRANSFER_CYCLE = {
  period: 20,
  heat: 2.6,
  release: 3.4,
  lift: 4.8,
  turn: 7.2,
  approach: 10.4,
  sink: 13,
  touchdown: 16,
  clamp: 17,
} as const;

const C = MED_TRANSFER_CYCLE;
const TAU = Math.PI * 2;
const SIDES = [-1, 1] as const;

// Docked craft origin, pad contact height, and landing gear.
const BASE_X = 0.06;
const BASE_Y = -0.07;
const PAD_Y = -0.08;
const DECK = 0.078;
const RIDE = 0.105;
const HOVER = 0.27;
const GEAR_REAR = -0.15;
const GEAR_FRONT = 0.14;
const GEAR_Y = 0.09;
const PODS = [-0.2, 0.17] as const;
const POD_Y = 0.195;
const CLAMP_X = 0.07;
const CLAMP_Y = 0.205;
const HINGE_Z = 0.097;
const ARM = [0.03, 0.298, 0.363] as const;

// Gear spring: static sag, decay and frequency. The sine term matches the sink speed at contact.
const SAG = 0.02;
const DECAY = 2.5;
const OMEGA = 5.4;
const SINK_SLOPE = 0.6;
const TOUCH_SPEED = (HOVER * SINK_SLOPE) / (C.touchdown - C.sink);
const SWING = (TOUCH_SPEED - DECAY * SAG) / OMEGA;

/** Surface finishes. `row` selects the band of the shared roughness/metalness texture. */
const FINISH = {
  shell: { row: 0, hex: 0xe4e7e3, rough: 0.34, metal: 0.3, wear: 0.08 },
  teal: { row: 1, hex: 0x0d8a88, rough: 0.32, metal: 0.28, wear: 0.09 },
  steel: { row: 2, hex: 0x949a9d, rough: 0.42, metal: 0.86, wear: 0.24 },
  graphite: { row: 3, hex: 0x272c30, rough: 0.58, metal: 0.45, wear: 0.18 },
  amber: { row: 4, hex: 0xdf981f, rough: 0.48, metal: 0.18, wear: 0.2 },
  glass: { row: 5, hex: 0x0b1b21, rough: 0.08, metal: 0.5, wear: 0.03 },
  pearl: { row: 6, hex: 0xf3faf8, rough: 0.18, metal: 0.08, wear: 0.04 },
} as const;
const ROWS = 8;
const GRAIN = 64;

type Finish = keyof typeof FINISH;
type Triple = readonly [number, number, number];
type Station = readonly [x: number, halfWidth: number, bottom: number, top: number];
type Pair = readonly [number, number];
type Grime = (x: number, y: number, z: number) => number;
type Surface = ReturnType<typeof createSurface>;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const progress = (x: number, from: number, to: number): number => clamp01((x - from) / (to - from));
/** Quintic ease: zero speed and acceleration at both ends. */
const ramp = (x: number, from: number, to: number): number => {
  const s = progress(x, from, to);
  return s * s * s * (s * (s * 6 - 15) + 10);
};
const hold = (x: number, a: number, b: number, c: number, d: number): number =>
  ramp(x, a, b) * (1 - ramp(x, c, d));
const bell = (x: number, from: number, to: number): number => {
  const s = progress(x, from, to);
  return 16 * s * s * (1 - s) * (1 - s);
};
/** Descent fraction: starts at rest and reaches the pad with a small remaining speed. */
const sinkCurve = (p: number): number => {
  const s = progress(p, C.sink, C.touchdown);
  return s * s * (3 - 2 * s) + SINK_SLOPE * s * s * (s - 1);
};
/** Gear compression: unloads before lift, then answers contact as a damped spring. */
const gearSag = (p: number): number => {
  if (p < C.touchdown) return SAG * (1 - ramp(p, 4.3, 5.2));
  const t = p - C.touchdown;
  return SAG + Math.exp(-DECAY * t) * (SWING * Math.sin(OMEGA * t) - SAG * Math.cos(OMEGA * t));
};

function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One small texture gives every finish its roughness (G) and metalness (B), with a fine brushed grain. */
function createFinishMap(random: () => number): DataTexture {
  const data = new Uint8Array(GRAIN * ROWS * 4).fill(255);
  for (const finish of Object.values(FINISH)) {
    for (let x = 0; x < GRAIN; x++) {
      const at = (finish.row * GRAIN + x) * 4;
      data[at + 1] = Math.round(255 * clamp01(finish.rough * (1 + finish.wear * (random() * 3 - 1.5))));
      data[at + 2] = Math.round(255 * finish.metal);
    }
  }
  const map = new DataTexture(data, GRAIN, ROWS, RGBAFormat, UnsignedByteType);
  map.wrapS = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** Collects many solid parts into one indexed geometry, so each rigid body costs one draw call. */
function createSurface(grime: Grime) {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const p = new Vector3();
  const n = new Vector3();
  const q = new Vector3();
  const r = new Vector3();
  const edge = new Vector3();
  const offset = new Vector3();
  const unit = new Vector3(1, 1, 1);
  const up = new Vector3(0, 0, 1);
  const spin = new Quaternion();
  const euler = new Euler(0, 0, 0, 'ZYX');
  const matrix = new Matrix4();
  const tint = new Color();

  const frame = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    matrix.compose(offset.set(x, y, z), spin.setFromEuler(euler.set(rx, ry, rz, 'ZYX')), unit);
  };
  /** Stores the vertex currently held in `p` and `n`. */
  const vertex = (finish: Finish): number => {
    const { hex, row, wear } = FINISH[finish];
    tint.setHex(hex).multiplyScalar(1 - wear * grime(p.x, p.y, p.z));
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    color.push(tint.r, tint.g, tint.b);
    uv.push((p.x * 1.7 + p.y * 2.3 + p.z * 3.1) * 1.5, (row + 0.5) / ROWS);
    return position.length / 3 - 1;
  };
  const append = (finish: Finish, source: BufferGeometry): void => {
    const points = source.getAttribute('position');
    const normals = source.getAttribute('normal');
    const order = source.getIndex();
    const base = position.length / 3;
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(points, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normals, i).transformDirection(matrix);
      vertex(finish);
    }
    const count = order ? order.count : points.count;
    for (let i = 0; i < count; i++) index.push(base + (order ? order.getX(i) : i));
    source.dispose();
  };
  /** Flat convex face of a solid that contains the local origin; winding is corrected outward. */
  const face = (finish: Finish, corners: readonly Vector3[]): void => {
    const [a, b, c] = corners;
    if (!a || !b || !c) return;
    n.crossVectors(edge.subVectors(b, a), q.subVectors(c, a)).normalize();
    const flip = n.dot(a) < 0;
    if (flip) n.negate();
    n.transformDirection(matrix);
    const base = position.length / 3;
    for (const corner of corners) {
      p.copy(corner).applyMatrix4(matrix);
      vertex(finish);
    }
    for (let i = 2; i < corners.length; i++)
      index.push(base, base + (flip ? i : i - 1), base + (flip ? i - 1 : i));
  };

  return {
    /** Box with real chamfers; slivers thinner than .008 stay plain to save triangles. */
    box(
      finish: Finish,
      w: number,
      d: number,
      h: number,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ): void {
      frame(x, y, z, rx, ry, rz);
      const thin = Math.min(w, d, h);
      const bevel = thin < 0.008 ? 0 : Math.min(thin * 0.2, 0.006);
      const at = (axis: number, sx: number, sy: number, sz: number): Vector3 =>
        new Vector3(
          sx * (w / 2 - (axis === 0 ? 0 : bevel)),
          sy * (d / 2 - (axis === 1 ? 0 : bevel)),
          sz * (h / 2 - (axis === 2 ? 0 : bevel)),
        );
      for (const s of SIDES) {
        face(finish, [at(0, s, -1, -1), at(0, s, 1, -1), at(0, s, 1, 1), at(0, s, -1, 1)]);
        face(finish, [at(1, -1, s, -1), at(1, 1, s, -1), at(1, 1, s, 1), at(1, -1, s, 1)]);
        face(finish, [at(2, -1, -1, s), at(2, 1, -1, s), at(2, 1, 1, s), at(2, -1, 1, s)]);
        if (bevel === 0) continue;
        for (const t of SIDES) {
          face(finish, [at(0, s, t, -1), at(0, s, t, 1), at(1, s, t, 1), at(1, s, t, -1)]);
          face(finish, [at(1, -1, s, t), at(1, 1, s, t), at(2, 1, s, t), at(2, -1, s, t)]);
          face(finish, [at(0, s, -1, t), at(0, s, 1, t), at(2, s, 1, t), at(2, s, -1, t)]);
          for (const u of SIDES) face(finish, [at(0, s, t, u), at(1, s, t, u), at(2, s, t, u)]);
        }
      }
    },
    /** Capped round bar between two points, optionally tapered. */
    rod(finish: Finish, radius: number, from: Triple, to: Triple, tip = radius, segments = 10): void {
      edge.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
      const length = edge.length();
      offset.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
      matrix.compose(offset, spin.setFromUnitVectors(up, edge.normalize()), unit);
      append(finish, new CylinderGeometry(tip, radius, length, segments).rotateX(Math.PI / 2));
    },
    ring(finish: Finish, radius: number, tube: number, x: number, y: number, z: number): void {
      frame(x, y, z);
      append(finish, new TorusGeometry(radius, tube, 5, 18));
    },
    /** Solid of revolution about +Z; list [radius, z] pairs with the outside surface going up. */
    turn(finish: Finish, profile: readonly Pair[], x: number, y: number, z: number): void {
      frame(x, y, z);
      append(
        finish,
        new LatheGeometry(
          profile.map(([a, b]) => new Vector2(a, b)),
          20,
        ).rotateX(Math.PI / 2),
      );
    },
    /** Smooth hull through cross-sections along X. `profile` runs from keel to roof and is mirrored. */
    loft(
      stations: readonly Station[],
      profile: readonly Pair[],
      finishOf: (station: number, band: number) => Finish,
    ): void {
      const half = profile.length - 1;
      const around = half * 2;
      const last = stations.length - 1;
      const point = (i: number, j: number, target: Vector3): Vector3 => {
        const [x, width, bottom, top] = stations[Math.min(last, Math.max(0, i))] ?? [0, 0, 0, 0];
        const k = (j + around) % around;
        const [u, v] = profile[k <= half ? k : around - k] ?? [0, 0];
        return target.set(x, k <= half ? u * width : -u * width, bottom + v * (top - bottom));
      };
      const emit = (i: number, j: number, finish: Finish): number => {
        edge.subVectors(point(i, j + 1, q), point(i, j - 1, r));
        q.subVectors(point(i + 1, j, q), point(i - 1, j, r));
        n.crossVectors(edge, q).normalize();
        point(i, j, p);
        return vertex(finish);
      };
      for (let i = 0; i < last; i++) {
        for (let j = 0; j < around; j++) {
          const finish = finishOf(i, j < half ? j : around - 1 - j);
          const a = emit(i, j, finish);
          const b = emit(i + 1, j, finish);
          const c = emit(i + 1, j + 1, finish);
          const d = emit(i, j + 1, finish);
          index.push(a, d, c, a, c, b);
        }
      }
      frame(0, 0, 0);
      for (const end of [0, last]) {
        face(
          'shell',
          Array.from({ length: around }, (_, j) => point(end, j, new Vector3())),
        );
      }
    },
    build(): BufferGeometry {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
      geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
      geometry.setIndex(index);
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

const HULL_STATIONS: readonly Station[] = [
  [-0.325, 0.112, 0.062, 0.216],
  [-0.316, 0.132, 0.038, 0.25],
  [-0.296, 0.145, 0.02, 0.27],
  [-0.262, 0.151, 0.01, 0.279],
  [-0.205, 0.153, 0.006, 0.283],
  [-0.08, 0.154, 0.005, 0.284],
  [0.02, 0.154, 0.005, 0.284],
  [0.085, 0.153, 0.005, 0.281],
  [0.125, 0.15, 0.006, 0.264],
  [0.178, 0.145, 0.01, 0.222],
  [0.228, 0.137, 0.016, 0.176],
  [0.268, 0.125, 0.023, 0.146],
  [0.298, 0.107, 0.033, 0.123],
  [0.316, 0.084, 0.045, 0.104],
  [0.324, 0.055, 0.056, 0.092],
];
const HULL_PROFILE: readonly Pair[] = [
  [0, 0],
  [0.55, 0],
  [0.8, 0.03],
  [0.94, 0.12],
  [1, 0.24],
  [1, 0.36],
  [0.995, 0.47],
  [0.975, 0.56],
  [0.93, 0.74],
  [0.885, 0.86],
  [0.8, 0.945],
  [0.66, 0.99],
  [0.36, 1],
  [0, 1],
];
/** Paint plan: graphite keel, teal waist and roof edges, glazed cab, one long cabin window. */
function hullFinish(station: number, band: number): Finish {
  if (band <= 2) return 'graphite';
  if (band === 5) return 'teal';
  if (band >= 10 && (station === 8 || station === 9)) return 'glass';
  if ((band === 7 || band === 8) && (station === 7 || station === 8)) return 'glass';
  if (band === 7 && station === 4) return 'glass';
  return band === 10 && station >= 2 && station <= 6 ? 'teal' : 'shell';
}

function buildCraft(s: Surface): void {
  s.loft(HULL_STATIONS, HULL_PROFILE, hullFinish);
  for (const side of SIDES) {
    s.box('steel', 0.3, 0.012, 0.014, -0.03, side * 0.158, 0.046); // sill rail gripped by the clamps
    for (const x of [-0.072, 0.03]) s.box('graphite', 0.003, 0.0105, 0.085, x, side * 0.15, 0.1075);
    s.box('steel', 0.022, 0.006, 0.006, 0.012, side * 0.157, 0.13);
    s.box('amber', 0.05, 0.004, 0.005, -0.235, side * 0.1525, 0.09);
    s.rod('graphite', 0.003, [0.14, side * 0.14, 0.165], [0.15, side * 0.168, 0.172], 0.003, 6);
    s.box('shell', 0.014, 0.008, 0.022, 0.15, side * 0.17, 0.174);
    s.box('pearl', 0.02, 0.034, 0.014, 0.302, side * 0.078, 0.088, 0, 0, side * 0.55);
    s.box('glass', 0.004, 0.05, 0.036, -0.3262, side * 0.045, 0.178);
    s.box('steel', 0.008, 0.006, 0.03, -0.329, side * 0.012, 0.13);
    s.box('amber', 0.006, 0.014, 0.03, -0.3262, side * 0.09, 0.125);
    s.box('steel', 0.034, 0.008, 0.02, 0.04, side * 0.085, 0.304);
    s.rod('graphite', 0.0016, [0.222, side * 0.012, 0.184], [0.165, side * 0.055, 0.234], 0.0016, 5);
    for (const x of [GEAR_REAR, GEAR_FRONT]) {
      s.rod('graphite', 0.012, [x, side * GEAR_Y, -0.03], [x, side * GEAR_Y, 0.03]);
    }
    for (const x of PODS) {
      const y = side * POD_Y;
      s.box('graphite', 0.05, 0.05, 0.022, x, side * 0.15, 0.07);
      s.turn(
        'shell',
        [
          [0.036, 0.036],
          [0.043, 0.034],
          [0.046, 0.05],
          [0.046, 0.086],
          [0.042, 0.098],
          [0.036, 0.1],
        ],
        x,
        y,
        0,
      );
      s.turn(
        'graphite',
        [
          [0.036, 0.1],
          [0.033, 0.07],
          [0.036, 0.036],
        ],
        x,
        y,
        0,
      );
      s.turn(
        'teal',
        [
          [0.0459, 0.06],
          [0.0472, 0.066],
          [0.0459, 0.072],
        ],
        x,
        y,
        0,
      );
      s.rod('steel', 0.011, [x, y, 0.05], [x, y, 0.078], 0.007);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        s.box(
          'graphite',
          0.026,
          0.003,
          0.02,
          x + Math.cos(a) * 0.021,
          y + Math.sin(a) * 0.021,
          0.062,
          0,
          0,
          a,
        );
      }
    }
  }
  s.box('graphite', 0.044, 0.18, 0.016, 0.04, 0, 0.289); // lamp bar
  s.box('steel', 0.03, 0.028, 0.018, 0.04, 0, 0.304);
  s.box('shell', 0.11, 0.13, 0.02, -0.12, 0, 0.29); // cabin air unit
  for (let i = 0; i < 5; i++) {
    s.box('graphite', 0.008, 0.1, 0.004, -0.16 + i * 0.02, 0, 0.301);
    s.box('amber', 0.003, 0.02, 0.008, -0.3345, -0.08 + i * 0.04, 0.05, 0.5);
  }
  s.rod('graphite', 0.0018, [-0.2, 0.07, 0.278], [-0.215, 0.07, 0.345], 0.001, 6);
  s.rod('graphite', 0.0025, [0.125, 0, 0.265], [0.228, 0, 0.177], 0.0025, 6); // windscreen divider
  s.box('graphite', 0.004, 0.003, 0.13, -0.326, 0, 0.139);
  s.box('steel', 0.022, 0.2, 0.014, -0.322, 0, 0.05);
  s.box('graphite', 0.01, 0.09, 0.018, 0.322, 0, 0.066);
  s.box('steel', 0.016, 0.15, 0.012, 0.308, 0, 0.042);
  s.rod('steel', 0.016, [-0.03, 0.135, 0.2], [-0.03, 0.156, 0.2], 0.013, 14); // service port
}

function buildPad(s: Surface): void {
  s.box('graphite', 0.88, 0.64, 0.036, 0, PAD_Y, 0.032);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 3; row++) {
      const worn = row === 1 && (col === 1 || col === 2);
      s.box(
        worn ? 'steel' : 'shell',
        0.21,
        0.204,
        0.03,
        -0.324 + col * 0.216,
        PAD_Y - 0.212 + row * 0.212,
        0.06,
      );
    }
  }
  for (const side of SIDES) {
    for (const x of [-0.36, 0, 0.36]) s.box('steel', 0.07, 0.07, 0.016, x, PAD_Y + side * 0.25, 0.008);
    s.box('amber', 0.84, 0.005, 0.005, 0, PAD_Y + side * 0.311, 0.076);
    s.box('graphite', 0.024, 0.58, 0.003, side * 0.414, PAD_Y, 0.0755);
    for (let i = 0; i < 7; i++)
      s.box('amber', 0.007, 0.03, 0.003, side * 0.414, PAD_Y - 0.24 + i * 0.08, 0.0768, 0, 0, 0.6);
    for (const x of [GEAR_REAR, GEAR_FRONT])
      s.box('graphite', 0.056, 0.056, 0.006, BASE_X + x, BASE_Y + side * GEAR_Y, DECK - 0.003);
    for (const pod of PODS) {
      const x = BASE_X + pod;
      const y = BASE_Y + side * POD_Y;
      s.box('graphite', 0.11, 0.11, 0.005, x, y, 0.0755);
      for (let i = 0; i < 5; i++) s.box('steel', 0.1, 0.006, 0.004, x, y - 0.04 + i * 0.02, 0.079, 0.4);
    }
    for (const end of SIDES) {
      const x = BASE_X + end * CLAMP_X;
      const y = BASE_Y + side * CLAMP_Y;
      s.box('graphite', 0.07, 0.044, 0.006, x, y, 0.077);
      for (const lug of SIDES) s.box('steel', 0.008, 0.026, 0.034, x + lug * 0.023, y, 0.092);
      s.rod('steel', 0.005, [x - 0.031, y, HINGE_Z], [x + 0.031, y, HINGE_Z]);
    }
  }
  // Empty patient trolley waiting behind the rear doors.
  const tx = -0.36;
  for (const side of SIDES) {
    for (const end of SIDES) {
      const y = BASE_Y + end * 0.075;
      s.rod(
        'graphite',
        0.009,
        [tx + side * 0.03 - 0.004, y, 0.085],
        [tx + side * 0.03 + 0.004, y, 0.085],
        0.009,
        12,
      );
      s.rod(
        'steel',
        0.0035,
        [tx + side * 0.03, y, 0.088],
        [tx + side * 0.03, y - end * 0.05, 0.134],
        0.0035,
        6,
      );
    }
    s.rod(
      'steel',
      0.003,
      [tx + side * 0.044, BASE_Y - 0.06, 0.162],
      [tx + side * 0.044, BASE_Y + 0.05, 0.162],
      0.003,
      6,
    );
  }
  s.box('steel', 0.084, 0.2, 0.008, tx, BASE_Y, 0.137);
  s.box('teal', 0.074, 0.186, 0.016, tx, BASE_Y, 0.149);
  s.box('pearl', 0.056, 0.034, 0.01, tx, BASE_Y + 0.07, 0.161);
}

function buildSpine(s: Surface): void {
  s.box('graphite', 0.9, 0.19, 0.06, 0, 0.375, 0.03);
  s.box('amber', 0.86, 0.004, 0.005, 0, 0.279, 0.05);
  for (const x of [-0.3, -0.12, 0.2]) s.rod('graphite', 0.011, [x, 0.236, 0.034], [x, 0.285, 0.034]);
  // Life-support cabinet: louvres, access door, roof fan shroud and reserve tank.
  s.box('shell', 0.34, 0.13, 0.36, -0.08, 0.39, 0.24);
  s.box('teal', 0.342, 0.132, 0.016, -0.08, 0.39, 0.385);
  s.box('graphite', 0.13, 0.005, 0.15, -0.175, 0.325, 0.21);
  for (let i = 0; i < 7; i++) s.box('steel', 0.12, 0.012, 0.004, -0.175, 0.321, 0.15 + i * 0.02, 0.6);
  s.box('graphite', 0.1, 0.004, 0.24, -0.045, 0.3245, 0.21);
  s.box('shell', 0.094, 0.008, 0.234, -0.045, 0.322, 0.21);
  s.box('steel', 0.006, 0.008, 0.05, -0.01, 0.315, 0.21);
  s.turn(
    'graphite',
    [
      [0.047, 0],
      [0.054, 0],
      [0.056, 0.02],
      [0.052, 0.028],
      [0.047, 0.026],
      [0.045, 0.012],
      [0.047, 0],
    ],
    -0.16,
    0.39,
    0.418,
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    s.box(
      'steel',
      0.048,
      0.004,
      0.003,
      -0.16 + Math.cos(a) * 0.024,
      0.39 + Math.sin(a) * 0.024,
      0.443,
      0,
      0,
      a,
    );
  }
  s.box('graphite', 0.1, 0.04, 0.02, 0.008, 0.39, 0.427);
  s.rod('teal', 0.026, [-0.06, 0.39, 0.45], [0.075, 0.39, 0.45], 0.026, 18);
  for (const x of [-0.035, 0.05])
    s.rod('steel', 0.0275, [x - 0.005, 0.39, 0.45], [x + 0.005, 0.39, 0.45], 0.0275, 18);
  // Gas bottle rack and its manifold.
  [0.17, 0.245, 0.32, 0.395].forEach((x, i) => {
    s.rod(i % 2 === 0 ? 'shell' : 'teal', 0.031, [x, 0.39, 0.06], [x, 0.39, 0.31], 0.031, 16);
    s.rod('shell', 0.031, [x, 0.39, 0.31], [x, 0.39, 0.338], 0.014, 16);
    s.rod('steel', 0.009, [x, 0.39, 0.335], [x, 0.39, 0.372]);
    s.ring('graphite', 0.016, 0.003, x, 0.39, 0.366);
    s.rod('steel', 0.004, [x, 0.39, 0.37], [x, 0.43, 0.39], 0.004, 6);
  });
  s.rod('steel', 0.005, [0.085, 0.43, 0.39], [0.4, 0.43, 0.39], 0.005, 8);
  for (const x of [0.132, 0.436]) s.box('steel', 0.012, 0.012, 0.24, x, 0.352, 0.18);
  for (const z of [0.15, 0.27]) s.box('steel', 0.304, 0.008, 0.014, 0.284, 0.352, z);
  // Mast, boom and work lights; the umbilical post stands beside the cabinet door.
  s.box('graphite', 0.075, 0.075, 0.04, -0.38, 0.385, 0.08);
  s.box('shell', 0.04, 0.04, 0.84, -0.38, 0.385, 0.48);
  s.box('graphite', 0.014, 0.004, 0.68, -0.38, 0.3645, 0.47);
  for (const z of [0.2, 0.5, 0.8]) s.box('steel', 0.05, 0.05, 0.014, -0.38, 0.385, z);
  s.box('shell', 0.06, 0.04, 0.1, -0.38, 0.35, 0.34);
  s.box('teal', 0.044, 0.004, 0.02, -0.38, 0.329, 0.36);
  s.box('shell', 0.47, 0.032, 0.03, -0.165, 0.38, 0.915);
  s.box('amber', 0.006, 0.034, 0.032, 0.0705, 0.38, 0.915);
  s.rod('steel', 0.007, [-0.38, 0.385, 0.74], [-0.2, 0.38, 0.905]);
  s.rod('graphite', 0.004, [-0.38, 0.385, 0.92], [-0.38, 0.385, 1], 0.003, 8);
  for (const x of [-0.02, -0.2]) {
    s.rod('steel', 0.004, [x, 0.372, 0.906], [x, 0.348, 0.888], 0.004, 6);
    s.box('graphite', 0.1, 0.034, 0.02, x, 0.345, 0.885, -0.7);
  }
  s.rod('graphite', 0.012, [ARM[0], ARM[1], 0.06], [ARM[0], ARM[1], ARM[2] - 0.02]);
}

function buildGuideLights(s: Surface): void {
  for (const side of SIDES) {
    for (let i = 0; i < 6; i++)
      s.box('pearl', 0.024, 0.007, 0.005, -0.375 + i * 0.15, PAD_Y + side * 0.301, 0.0765);
  }
  for (const x of [-0.02, -0.2]) s.box('pearl', 0.084, 0.024, 0.004, x, 0.338, 0.8766, -0.7);
  s.box('pearl', 0.014, 0.014, 0.014, -0.38, 0.385, 1.004);
}

/** Origin at the swivel; the coupling points to -Y when connected. */
function buildUmbilical(s: Surface): void {
  s.rod('steel', 0.018, [0, 0, -0.022], [0, 0, 0.02], 0.016, 14);
  s.box('shell', 0.026, 0.13, 0.024, 0, -0.078, 0);
  s.box('teal', 0.012, 0.1, 0.003, 0, -0.078, 0.0125);
  s.rod('steel', 0.006, [0, -0.14, 0], [0, -0.196, 0]);
  s.rod('graphite', 0.012, [0, -0.188, 0], [0, -0.208, 0], 0.014, 14);
  s.rod('graphite', 0.004, [0.009, -0.015, -0.015], [0.003, -0.19, -0.012], 0.004, 6);
}

function buildFan(s: Surface): void {
  s.rod('steel', 0.012, [0, 0, -0.008], [0, 0, 0.005], 0.008);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    s.box('graphite', 0.032, 0.014, 0.002, Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0, 0.5, 0, a);
  }
}

/** Hinge at the origin, finger reaching to -Y over the sill rail. */
function buildJaw(s: Surface): void {
  s.rod('steel', 0.009, [-0.017, 0, 0], [0.017, 0, 0]);
  s.box('graphite', 0.03, 0.016, 0.115, 0, 0, 0.0625);
  s.box('steel', 0.03, 0.056, 0.014, 0, -0.019, 0.127);
  s.box('amber', 0.02, 0.003, 0.05, 0, 0.0085, 0.065);
}

/** Origin under the foot, so the instance height is the contact height. */
function buildFoot(s: Surface): void {
  s.rod('graphite', 0.02, [0, 0, 0], [0, 0, 0.008], 0.017, 14);
  s.rod('steel', 0.012, [0, 0, 0.008], [0, 0, 0.02], 0.009);
  s.rod('steel', 0.007, [0, 0, 0.016], [0, 0, 0.118]);
}

export function createMedTransfer(seed: number): MedTransfer {
  const root = Number.isFinite(seed) ? (Math.trunc(seed) ^ Math.trunc((seed % 1) * 0x7fffffff)) >>> 0 : 0;
  const random = createRandom(root);
  // Golden-ratio offsets keep neighbouring bays out of step; seed 0 starts at cycle time 0.
  const phaseOffset = ((root * 0.6180339887498949) % 1) * C.period;
  const [ga, gb, gc] = [random() * TAU, random() * TAU, random() * TAU];
  const grime: Grime = (x, y, z) =>
    0.5 +
    0.25 *
      (Math.sin(x * 41 + ga) * Math.sin(y * 37 + gb) +
        Math.sin(z * 53 + gc) * Math.sin((x + y) * 29 + ga));

  const finishMap = createFinishMap(random);
  const painted = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
    roughnessMap: finishMap,
    metalnessMap: finishMap,
  });
  const hot = new MeshStandardMaterial({
    color: 0x2b3034,
    emissive: 0x000000,
    roughness: 0.5,
    metalness: 0.4,
  });
  const lamp = new MeshStandardMaterial({
    color: 0x0f6f74,
    emissive: 0x35e0d8,
    roughness: 0.18,
    metalness: 0.05,
  });
  const guide = new MeshStandardMaterial({
    color: 0xcfdedb,
    emissive: 0xd9fff6,
    roughness: 0.3,
    metalness: 0.05,
  });
  const materials = [painted, hot, lamp, guide];
  const ember = new Color(0xff6a24);
  const ion = new Color(0x8ff4ee);

  const geometries: BufferGeometry[] = [];
  const shape = (...parts: readonly ((s: Surface) => void)[]): BufferGeometry => {
    const surface = createSurface(grime);
    for (const part of parts) part(surface);
    const geometry = surface.build();
    geometries.push(geometry);
    return geometry;
  };
  const solid = <T extends Mesh>(mesh: T, name: string): T => {
    mesh.name = name;
    mesh.castShadow = mesh.material === painted;
    mesh.receiveShadow = mesh.castShadow;
    return mesh;
  };
  const four = (part: (s: Surface) => void, name: string, reach: Sphere): InstancedMesh => {
    const mesh = solid(new InstancedMesh(shape(part), painted, 4), name);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.boundingSphere = reach; // covers the whole stroke, so culling never uses a stale pose
    return mesh;
  };

  const structure = solid(new Mesh(shape(buildPad, buildSpine), painted), 'structure');
  const guides = solid(new Mesh(shape(buildGuideLights), guide), 'guide-lights');
  const jaws = four(buildJaw, 'clamps', new Sphere(new Vector3(BASE_X, BASE_Y, HINGE_Z), 0.4));
  const umbilical = solid(new Mesh(shape(buildUmbilical), painted), 'umbilical');
  umbilical.position.set(ARM[0], ARM[1], ARM[2]);
  const fan = solid(new Mesh(shape(buildFan), painted), 'fan');
  fan.position.set(-0.16, 0.39, 0.432);

  const craft = new Group();
  craft.name = 'ambulance';
  const feet = four(buildFoot, 'landing-gear', new Sphere(new Vector3(), 0.3));
  const thrusters = solid(
    new Mesh(
      shape((s) => {
        for (const side of SIDES) {
          for (const x of PODS) {
            s.ring('steel', 0.027, 0.003, x, side * POD_Y, 0.083);
            s.ring('steel', 0.04, 0.0035, x, side * POD_Y, 0.0345);
          }
        }
      }),
      hot,
    ),
    'thrusters',
  );
  const beacon = solid(
    new Mesh(
      shape((s) => {
        for (const side of SIDES) {
          s.box('teal', 0.032, 0.062, 0.022, 0.04, side * 0.047, 0.306);
          s.box('teal', 0.012, 0.03, 0.012, -0.294, side * 0.075, 0.272);
        }
      }),
      lamp,
    ),
    'beacon',
  );
  craft.add(solid(new Mesh(shape(buildCraft), painted), 'hull'), feet, thrusters, beacon);

  const group = new Group();
  group.name = 'med-transfer';
  const roots = [structure, guides, jaws, umbilical, fan, craft];
  group.add(...roots);

  const scratch = new Matrix4();
  const euler = new Euler();
  let clock = 0;
  let settled = -1; // activity level of the resting pose already applied, -1 while moving
  let disposed = false;

  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    if (Number.isFinite(seconds)) clock = seconds;
    const level = Number.isFinite(activity) ? clamp01(activity) : 0;
    const still = reduced || level === 0;
    if (still && settled === level) return;
    settled = still ? level : -1;

    // Cycle time 0 is the docked pose. Every oscillation completes whole turns per period.
    const p = still ? 0 : (((clock + phaseOffset) % C.period) + C.period) % C.period;
    const ready = ramp(level, 0, 0.1);
    const lift = ramp(level, 0.1, 0.6);
    const travel = ramp(level, 0.4, 1);

    const climb = ramp(p, C.lift, 7.6) * (1 - sinkCurve(p));
    const height = (HOVER * climb + 0.006 * climb * climb * Math.sin((p * TAU * 8) / C.period)) * lift;
    const sag = SAG + (gearSag(p) - SAG) * lift;
    const out = hold(p, C.turn, 9.8, C.approach, 13.4) * travel;
    const since = Math.max(0, p - C.touchdown);
    const nod = 0.03 * Math.exp(-DECAY * since) * Math.sin(OMEGA * since) * lift;
    const roll = 0.1 * (bell(p, C.turn, 9.8) - bell(p, C.approach, 13.4)) * travel;
    const pitch = (0.035 * bell(p, C.turn, 9) - 0.04 * bell(p, 12.2, 15.6)) * travel + nod;
    craft.position.set(
      BASE_X + 0.045 * hold(p, C.turn, 9.2, 11.2, 13.4) * travel,
      BASE_Y - 0.08 * out,
      DECK + RIDE - sag + height,
    );
    craft.rotation.set(roll, pitch, -0.34 * out, 'ZYX');

    // Each foot stays on the pad while it can reach it, then hangs free and tucks in flight.
    const reach = RIDE * (1 - 0.35 * ramp(height, 0.1, 0.2));
    const tiltX = -Math.sin(pitch);
    const tiltY = Math.cos(pitch) * Math.sin(roll);
    const upright = Math.cos(pitch) * Math.cos(roll);
    const open = hold(p, C.release, 4.2, C.clamp, 17.8) * ready;
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const gx = i < 2 ? GEAR_REAR : GEAR_FRONT;
      const toDeck = (craft.position.z + gx * tiltX + side * GEAR_Y * tiltY - DECK) / upright;
      feet.setMatrixAt(i, scratch.makeTranslation(gx, side * GEAR_Y, -Math.min(reach, toDeck)));
      scratch.makeRotationFromEuler(euler.set(-1.05 * open, 0, side > 0 ? 0 : Math.PI, 'ZYX'));
      scratch.setPosition(BASE_X + (i < 2 ? -CLAMP_X : CLAMP_X), BASE_Y + side * CLAMP_Y, HINGE_Z);
      jaws.setMatrixAt(i, scratch);
    }
    feet.instanceMatrix.needsUpdate = true;
    jaws.instanceMatrix.needsUpdate = true;
    umbilical.rotation.z = 1.5 * hold(p, 2, 3.4, 18, 19.4) * ready;
    fan.rotation.z = (TAU * 14 * p) / C.period;

    const heat = hold(p, C.heat, 4.6, 16.4, 18.6) * ramp(level, 0, 0.2);
    hot.emissive.lerpColors(ember, ion, heat * heat);
    hot.emissiveIntensity = 1.8 * heat;
    // 0.8 soft pulses per second, well below the three-flash accessibility limit.
    const wave = 0.5 + 0.5 * Math.sin((p * TAU * 16) / C.period);
    lamp.emissiveIntensity = 0.2 + level * (still ? 0.7 : 1.3 * wave * wave);
    guide.emissiveIntensity = 0.55 + 0.5 * level * hold(p, 4, 5.5, 16, 17.5);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.remove(...roots);
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    finishMap.dispose();
    feet.dispose();
    jaws.dispose();
  };

  tick(0, 0, true);
  return { group, tick, dispose };
}
