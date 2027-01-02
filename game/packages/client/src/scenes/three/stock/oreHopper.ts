/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * Raw iron ore stock prop: a worn, rust-ochre hopper on a fork-slotted skid.
 *
 * LOCAL AXES (parent-group units, nothing ever leaves this envelope)
 *   +Y up, ground at Y = 0, highest point below 0.96
 *   +Z front: discharge chute, gate and central actuator (|Z| <= 0.49)
 *   ±X sides: fork slots run through along X, grab pins point outwards (|X| <= 0.5)
 *   Intended view: tilted camera from +X +Z, looking slightly down.
 *
 * INTEGRATION
 *   const hopper = oreHopper(seed);
 *   parent.add(hopper.group);
 *   hopper.tick(deltaSeconds, fill, activity, prefersReducedMotion); // each frame
 *   hopper.dispose(); parent.remove(hopper.group);
 *
 * STATUS INPUTS
 *   seconds   time elapsed SINCE THE PREVIOUS TICK (a delta, not a clock). Every law
 *             below is integrated in closed form, so one long frame and many short
 *             frames of the same total land on the same pose.
 *   fill      0..1, share of the usable volume. The first tick adopts it at once.
 *   activity  0..1, discharge intensity. The hopper dispenses when both activity and
 *             fill are above zero; otherwise the gate shuts and vibration dies out.
 *   reduced   true: no vibration, no falling ore, no easing. The pose then depends
 *             only on fill and on whether the hopper dispenses (gate open or shut).
 *   Non-finite numbers count as 0; others are clamped.
 *
 * OWNERSHIP
 *   The prop owns every geometry, material and instance buffer it creates, and nothing
 *   else. dispose() is idempotent, releases those, and removes its own two sub-groups
 *   from the group. The caller owns the scene, lights, shadows, environment and the
 *   group's place in its parent. Metals read best with an environment map.
 *
 * COST: 12 draws at most, no texture. tick() allocates nothing and uploads ore buffers
 * only when the ore actually moved.
 */
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  Quaternion,
  Shape,
  Sphere,
  TubeGeometry,
  Vector3,
} from 'three';

export interface OreHopper {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type V3 = readonly [number, number, number];
type Range = readonly [number, number];
type Octet = readonly [V3, V3, V3, V3, V3, V3, V3, V3];
type Random = () => number;
/** Writes the linear colour of a surface point; wear is 1 on chamfered edges. */
type Finish = (x: number, y: number, z: number, wear: number, out: Color) => void;

const SIGNS = [-1, 1] as const;

// --- Cavity: a frustum with a vertical front, sloped sides and a sliding back. ------

const FLOOR_Y = 0.3;
const RIM_Y = 0.86;
const FLOOR_HALF_X = 0.14;
const RIM_HALF_X = 0.39;
const FLOOR_BACK_Z = 0;
const RIM_BACK_Z = -0.4;
const FRONT_Z = 0.26;
const WALL = 0.018;
const SIDE_SLOPE = (RIM_HALF_X - FLOOR_HALF_X) / (RIM_Y - FLOOR_Y);
const BACK_SLOPE = (FLOOR_BACK_Z - RIM_BACK_Z) / (RIM_Y - FLOOR_Y);
/** Horizontal clearance that keeps a unit sphere clear of each sloped plane. */
const SIDE_CLEARANCE = Math.hypot(1, SIDE_SLOPE);
const BACK_CLEARANCE = Math.hypot(1, BACK_SLOPE);

const halfWidthAt = (y: number): number => FLOOR_HALF_X + (y - FLOOR_Y) * SIDE_SLOPE;
const backAt = (y: number): number => FLOOR_BACK_Z - (y - FLOOR_Y) * BACK_SLOPE;

// --- Pile -------------------------------------------------------------------------

/** Mean ore height above the floor when full; leaves room for crown and lumps. */
const FULL_HEIGHT = 0.47;
const CROWN = 0.06;
const ROUGHNESS = 0.01;
const DRAWDOWN = 0.05;
const BED_INSET = 0.0015;
const BED_CELLS = 18;
/** Share of a cell; below a quarter, jittered triangles can never turn over. */
const BED_JITTER = 0.17;
const CHUNKS = 168;
const CHUNK_MIN = 0.024;
const CHUNK_SPREAD = 0.026;

// --- Gate and chute ---------------------------------------------------------------

const OUTLET_HALF_X = 0.1;
const OUTLET_TOP = 0.42;
const GATE_BOTTOM = 0.286;
const GATE_TRAVEL = 0.125;
const GATE_OPEN_SECONDS = 0.9;
const GATE_CLOSE_SECONDS = 1.2;
/**
 * A lump clears the gate within 0.4 s of leaving the pile. Releasing lumps only above
 * this opening guarantees the gate cannot catch one, even if it closes right behind.
 */
const RELEASE_OPENING = 0.85;

const CHUTE_Z0 = 0.262;
const CHUTE_Z1 = 0.37;
const CHUTE_Y0 = FLOOR_Y;
const CHUTE_Y1 = 0.215;
const CHUTE_LENGTH = Math.hypot(CHUTE_Z1 - CHUTE_Z0, CHUTE_Y0 - CHUTE_Y1);
const CHUTE_COS = (CHUTE_Z1 - CHUTE_Z0) / CHUTE_LENGTH;
const CHUTE_SIN = (CHUTE_Y0 - CHUTE_Y1) / CHUTE_LENGTH;
const chuteFloorAt = (z: number): number =>
  CHUTE_Y0 - ((z - CHUTE_Z0) * CHUTE_SIN) / CHUTE_COS;

// --- Falling ore: constant acceleration on the chute, then free fall in the boot. ---

const STREAM = 16;
const STREAM_LANES = [-0.025, 0.075, -0.075, 0.025] as const;
const LUMP_MIN = 0.013;
const LUMP_MAX = 0.019;
const LUMP_GAP = 0.002;
const SLIDE_START = -0.04;
const SLIDE_SPEED = 0.2;
const SLIDE_ACCELERATION = 0.3;
const GRAVITY = 4.4;
const VANISH_Y = 0.045;
const VANISH_SPAN = 0.05;
const LIP_SPEED = Math.sqrt(
  SLIDE_SPEED ** 2 + 2 * SLIDE_ACCELERATION * (CHUTE_LENGTH - SLIDE_START),
);
const LIP_SPEED_Y = LIP_SPEED * CHUTE_SIN;
const LIP_SPEED_Z = LIP_SPEED * CHUTE_COS;
const SLIDE_SECONDS = (LIP_SPEED - SLIDE_SPEED) / SLIDE_ACCELERATION;
const FALL_HEIGHT = CHUTE_Y1 + CHUTE_COS * (LUMP_MAX + LUMP_GAP) - VANISH_Y;
const FALL_SECONDS =
  (Math.sqrt(LIP_SPEED_Y ** 2 + 2 * GRAVITY * FALL_HEIGHT) - LIP_SPEED_Y) / GRAVITY;
const STREAM_PERIOD = SLIDE_SECONDS + FALL_SECONDS;

// --- Motion -----------------------------------------------------------------------

/** Longest interval integrated at once; everything has settled well before. */
const MAX_STEP = 60;
const FILL_RATE = 2.2;
const ACTIVITY_RATE = 5;
const SETTLED = 1e-4;
const VIBRATION_HZ = 9;
const VIBRATION = 0.0018;
const TAU = Math.PI * 2;

const GAUGE_Y = 0.24;
const GAUGE_SPAN = 0.33;

// --- Small maths ------------------------------------------------------------------

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const unit = (value: number): number => (Number.isFinite(value) ? clamp01(value) : 0);
const ramp = (from: number, to: number, value: number): number => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Typed-array read; indices are always in range by construction. */
const at = (values: Float32Array | Float64Array, index: number): number => values[index] ?? 0;

/** Exact solution of value' = rate * (target - value) after dt seconds. */
function approach(value: number, target: number, rate: number, dt: number): number {
  if (dt <= 0) return value;
  const next = target + (value - target) * Math.exp(-rate * dt);
  return Math.abs(next - target) < SETTLED ? target : next;
}

/** Hydraulic ram: constant speed, hard stops. */
function gateAfter(opening: number, dt: number, opens: boolean): number {
  return opens
    ? Math.min(1, opening + dt / GATE_OPEN_SECONDS)
    : Math.max(0, opening - dt / GATE_CLOSE_SECONDS);
}

function crossSection(height: number): number {
  const depth = FRONT_Z - FLOOR_BACK_Z + BACK_SLOPE * height;
  return 2 * (FLOOR_HALF_X + SIDE_SLOPE * height) * depth;
}

/** Integral of crossSection from the floor up to a height. */
function volumeBelow(height: number): number {
  const depth = FRONT_Z - FLOOR_BACK_Z;
  const linear = FLOOR_HALF_X * BACK_SLOPE + SIDE_SLOPE * depth;
  return (
    2 *
    (FLOOR_HALF_X * depth * height +
      (linear * height ** 2) / 2 +
      (SIDE_SLOPE * BACK_SLOPE * height ** 3) / 3)
  );
}

/** Ore height for a volume share, so that half a stock looks like half a stock. */
function heightForFill(fill: number): number {
  if (fill <= 0) return 0;
  if (fill >= 1) return FULL_HEIGHT;
  const target = fill * volumeBelow(FULL_HEIGHT);
  let low = 0;
  let high = FULL_HEIGHT;
  for (let i = 0; i < 32; i += 1) {
    const middle = (low + high) / 2;
    if (volumeBelow(middle) < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function mulberry32(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(x: number, y: number, z: number, seed: number): number {
  let h =
    Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ Math.imul(z, 0x2c1b3c6d) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Continuous value noise in 0..1. */
function noise(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = ramp(0, 1, x - ix);
  const fy = ramp(0, 1, y - iy);
  const fz = ramp(0, 1, z - iz);
  const row = (dy: number, dz: number): number =>
    mix(
      lattice(ix, iy + dy, iz + dz, seed),
      lattice(ix + 1, iy + dy, iz + dz, seed),
      fx,
    );
  return mix(mix(row(0, 0), row(1, 0), fy), mix(row(0, 1), row(1, 1), fy), fz);
}

function randomDirection(random: Random): Vector3 {
  const y = random() * 2 - 1;
  const angle = random() * TAU;
  const radius = Math.sqrt(1 - y * y);
  return new Vector3(radius * Math.cos(angle), y, radius * Math.sin(angle));
}

// --- Finishes: wear lives in vertex colours, so no texture is needed. ---------------

interface Finishes {
  readonly paint: Finish;
  readonly shell: Finish;
  readonly steel: Finish;
  readonly bright: Finish;
  readonly rubber: Finish;
  readonly marker: Finish;
}

function createFinishes(seed: number): Finishes {
  const ochre = new Color('#b4682a');
  const ochreLight = new Color('#cc8f42');
  const rust = new Color('#6b3018');
  const soot = new Color('#38211a');
  const bare = new Color('#b3a699');
  const liner = new Color('#6e5647');
  const steelDark = new Color('#4d4844');
  const steelBright = new Color('#aba69e');
  const rubberBlack = new Color('#1c1b1a');
  const cream = new Color('#f1e3ba');

  const paint: Finish = (x, y, z, wear, out) => {
    const patches =
      0.65 * noise(x * 7, y * 7, z * 7, seed) + 0.35 * noise(x * 19, y * 19, z * 19, seed);
    const streaks = noise(x * 26, y * 4, z * 26, seed ^ 0x51ed);
    out
      .copy(ochre)
      .lerp(ochreLight, 0.7 * noise(x * 4, y * 4, z * 4, seed ^ 0x2f1b))
      .lerp(rust, 0.85 * ramp(0.5, 0.72, patches))
      .lerp(soot, 0.45 * ramp(0.58, 0.88, streaks))
      .multiplyScalar(mix(0.68, 1, ramp(0, 0.3, y)));
    if (wear > 0) {
      out.lerp(bare, wear * (0.3 + 0.5 * noise(x * 31, y * 31, z * 31, seed ^ 0x7a3)));
    }
  };

  return {
    paint,
    // Same paint outside; scoured, progressively darker liner where ore rubs.
    shell: (x, y, z, wear, out) => {
      const slack = 1e-4;
      const inside =
        Math.abs(x) <= halfWidthAt(y) + slack &&
        z >= backAt(y) - slack &&
        z <= FRONT_Z + slack;
      if (!inside) {
        paint(x, y, z, wear, out);
        return;
      }
      const scour = noise(x * 22, y * 5, z * 22, seed ^ 0x99);
      out
        .copy(liner)
        .lerp(bare, 0.35 * scour)
        .multiplyScalar(mix(0.4, 1, ramp(FLOOR_Y, RIM_Y, y)));
    },
    steel: (x, y, z, wear, out) => {
      out
        .copy(steelDark)
        .lerp(rust, 0.6 * ramp(0.52, 0.8, noise(x * 9, y * 9, z * 9, seed ^ 0x3c5)));
      if (wear > 0) out.lerp(bare, 0.6 * wear);
    },
    bright: (x, y, z, _wear, out) => {
      out.copy(steelBright).lerp(rust, 0.25 * noise(x * 24, y * 24, z * 24, seed ^ 0x5d));
    },
    rubber: (_x, _y, _z, wear, out) => {
      out.copy(rubberBlack).multiplyScalar(1 + 0.5 * wear);
    },
    marker: (_x, _y, _z, _wear, out) => {
      out.copy(cream);
    },
  };
}

// --- Mesh builder: merges real solids into one buffer per draw. ---------------------

/** Faces are split to about this size so that vertex colours can carry the wear. */
const PAINT_CELL = 0.055;
const MAX_CELLS = 14;

interface Builder {
  /** Convex solid from two matching quads, each listed as a loop. */
  hexa(corners: Octet, finish: Finish): void;
  box(x: Range, y: Range, z: Range, finish: Finish, chamfer?: number): void;
  cylinder(
    axis: 'x' | 'y' | 'z',
    centre: V3,
    radius: number,
    length: number,
    segments: number,
    finish: Finish,
  ): void;
  /** Bakes a geometry through a rigid transform, then releases it. */
  add(geometry: BufferGeometry, transform: Matrix4, finish: Finish): void;
  build(): BufferGeometry;
}

const distance = (a: V3, b: V3): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Unit normal of the plane spanned by p and q at `from`, pointing away from `inside`. */
function outward(
  p: V3,
  q: V3,
  from: V3,
  inside: V3,
): { normal: V3; flipped: boolean } | null {
  const nx = p[1] * q[2] - p[2] * q[1];
  const ny = p[2] * q[0] - p[0] * q[2];
  const nz = p[0] * q[1] - p[1] * q[0];
  const length = Math.hypot(nx, ny, nz);
  if (length < 1e-12) return null;
  const facing =
    nx * (from[0] - inside[0]) + ny * (from[1] - inside[1]) + nz * (from[2] - inside[2]);
  const scale = (facing < 0 ? -1 : 1) / length;
  return { normal: [nx * scale, ny * scale, nz * scale], flipped: facing < 0 };
}

function createBuilder(): Builder {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const tint = new Color();

  const vertex = (point: V3, normal: V3, finish: Finish, wear: number): void => {
    positions.push(point[0], point[1], point[2]);
    normals.push(normal[0], normal[1], normal[2]);
    finish(point[0], point[1], point[2], wear, tint);
    colors.push(tint.r, tint.g, tint.b);
  };

  const quad = (
    a: V3,
    b0: V3,
    c: V3,
    d0: V3,
    inside: V3,
    finish: Finish,
    wear: number,
  ): void => {
    const face = outward(less(c, a), less(d0, b0), a, inside);
    if (!face) return;
    const b = face.flipped ? d0 : b0;
    const d = face.flipped ? b0 : d0;
    const cells = (length: number): number =>
      Math.min(MAX_CELLS, Math.max(1, Math.ceil(length / PAINT_CELL)));
    const nu = cells(Math.max(distance(a, b), distance(d, c)));
    const nv = cells(Math.max(distance(a, d), distance(b, c)));
    const point = (iu: number, iv: number): V3 => {
      const u = iu / nu;
      const v = iv / nv;
      const wa = (1 - u) * (1 - v);
      const wb = u * (1 - v);
      const wc = u * v;
      const wd = (1 - u) * v;
      return [
        a[0] * wa + b[0] * wb + c[0] * wc + d[0] * wd,
        a[1] * wa + b[1] * wb + c[1] * wc + d[1] * wd,
        a[2] * wa + b[2] * wb + c[2] * wc + d[2] * wd,
      ];
    };
    for (let iv = 0; iv < nv; iv += 1) {
      for (let iu = 0; iu < nu; iu += 1) {
        const p00 = point(iu, iv);
        const p10 = point(iu + 1, iv);
        const p11 = point(iu + 1, iv + 1);
        const p01 = point(iu, iv + 1);
        for (const corner of [p00, p10, p11, p00, p11, p01]) {
          vertex(corner, face.normal, finish, wear);
        }
      }
    }
  };

  const triangle = (a: V3, b: V3, c: V3, inside: V3, finish: Finish): void => {
    const face = outward(less(b, a), less(c, a), a, inside);
    if (!face) return;
    vertex(a, face.normal, finish, 1);
    vertex(face.flipped ? c : b, face.normal, finish, 1);
    vertex(face.flipped ? b : c, face.normal, finish, 1);
  };

  const add = (geometry: BufferGeometry, transform: Matrix4, finish: Finish): void => {
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i).applyMatrix4(transform);
      n.fromBufferAttribute(normal, i).transformDirection(transform);
      vertex([p.x, p.y, p.z], [n.x, n.y, n.z], finish, 0);
    }
    if (source !== geometry) source.dispose();
    geometry.dispose();
  };

  return {
    hexa([a, b, c, d, e, f, g, h], finish) {
      const mean = (axis: 0 | 1 | 2): number =>
        (a[axis] + b[axis] + c[axis] + d[axis] + e[axis] + f[axis] + g[axis] + h[axis]) / 8;
      const inside: V3 = [mean(0), mean(1), mean(2)];
      quad(a, b, c, d, inside, finish, 0);
      quad(e, f, g, h, inside, finish, 0);
      quad(a, b, f, e, inside, finish, 0);
      quad(b, c, g, f, inside, finish, 0);
      quad(c, d, h, g, inside, finish, 0);
      quad(d, a, e, h, inside, finish, 0);
    },

    box(x, y, z, finish, chamfer = 0.006) {
      const centre: V3 = [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2];
      const hx = (x[1] - x[0]) / 2;
      const hy = (y[1] - y[0]) / 2;
      const hz = (z[1] - z[0]) / 2;
      const c = Math.min(chamfer, 0.6 * Math.min(hx, hy, hz));
      // The three points a chamfered corner leaves on its x, y and z faces.
      const onX = (sx: number, sy: number, sz: number): V3 => [
        centre[0] + sx * hx,
        centre[1] + sy * (hy - c),
        centre[2] + sz * (hz - c),
      ];
      const onY = (sx: number, sy: number, sz: number): V3 => [
        centre[0] + sx * (hx - c),
        centre[1] + sy * hy,
        centre[2] + sz * (hz - c),
      ];
      const onZ = (sx: number, sy: number, sz: number): V3 => [
        centre[0] + sx * (hx - c),
        centre[1] + sy * (hy - c),
        centre[2] + sz * hz,
      ];
      for (const s of SIGNS) {
        quad(onX(s, -1, -1), onX(s, 1, -1), onX(s, 1, 1), onX(s, -1, 1), centre, finish, 0);
        quad(onY(-1, s, -1), onY(1, s, -1), onY(1, s, 1), onY(-1, s, 1), centre, finish, 0);
        quad(onZ(-1, -1, s), onZ(1, -1, s), onZ(1, 1, s), onZ(-1, 1, s), centre, finish, 0);
        for (const q of SIGNS) {
          quad(onX(s, q, -1), onX(s, q, 1), onY(s, q, 1), onY(s, q, -1), centre, finish, 1);
          quad(onX(s, -1, q), onX(s, 1, q), onZ(s, 1, q), onZ(s, -1, q), centre, finish, 1);
          quad(onY(-1, s, q), onY(1, s, q), onZ(1, s, q), onZ(-1, s, q), centre, finish, 1);
          for (const r of SIGNS) {
            triangle(onX(s, q, r), onY(s, q, r), onZ(s, q, r), centre, finish);
          }
        }
      }
    },

    cylinder(axis, centre, radius, length, segments, finish) {
      const transform = new Matrix4();
      if (axis === 'x') transform.makeRotationZ(Math.PI / 2);
      if (axis === 'z') transform.makeRotationX(Math.PI / 2);
      transform.setPosition(centre[0], centre[1], centre[2]);
      add(new CylinderGeometry(radius, radius, length, segments), transform, finish);
    },

    add,

    build() {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      return geometry;
    },
  };
}

/** Mirrors an outward x range to the requested side. */
const side = (sign: number, near: number, far: number): Range =>
  sign > 0 ? [near, far] : [-far, -near];
const around = (centre: number, half: number): Range => [centre - half, centre + half];

// --- Static structure -------------------------------------------------------------

const FORK_Z = [0.235, -0.33] as const;
const POST_Z = [0.29, -0.43] as const;
const PIN_Y = 0.66;

function buildSkidPaint(finish: Finishes): BufferGeometry {
  const b = createBuilder();
  for (const z of POST_Z) b.box([-0.395, 0.395], [0.15, 0.19], around(z, 0.02), finish.paint);
  for (const s of SIGNS) {
    b.box(side(s, 0.395, 0.445), [0.15, 0.19], [-0.455, 0.315], finish.paint);
    for (const z of POST_Z) {
      b.box(side(s, 0.4, 0.44), [0.19, 0.735], around(z, 0.02), finish.paint);
      b.box(side(s, 0.392, 0.446), around(PIN_Y, 0.045), around(z, 0.03), finish.paint);
    }
    // Knee braces, from each post down to the side beam.
    for (const [postZ, beamZ] of [
      [0.285, 0.09],
      [-0.425, -0.23],
    ] as const) {
      const high = 0.44;
      const low = 0.18;
      const length = Math.hypot(high - low, postZ - beamZ);
      const ny = (0.014 * (postZ - beamZ)) / length;
      const nz = (-0.014 * (high - low)) / length;
      const [x0, x1] = side(s, 0.41, 0.43);
      b.hexa(
        [
          [x0, low + ny, beamZ + nz],
          [x1, low + ny, beamZ + nz],
          [x1, low - ny, beamZ - nz],
          [x0, low - ny, beamZ - nz],
          [x0, high + ny, postZ + nz],
          [x1, high + ny, postZ + nz],
          [x1, high - ny, postZ - nz],
          [x0, high - ny, postZ - nz],
        ],
        finish.paint,
      );
    }
    // Lead-in collars around the square fork slots.
    for (const z of FORK_Z) {
      const x = side(s, 0.455, 0.485);
      b.box(x, [0.136, 0.158], around(z, 0.082), finish.paint);
      b.box(x, [0, 0.014], around(z, 0.06), finish.paint, 0.003);
      for (const edge of SIGNS) {
        b.box(x, [0, 0.136], around(z + edge * 0.071, 0.011), finish.paint);
      }
    }
  }
  return b.build();
}

function buildSkidSteel(finish: Finishes): BufferGeometry {
  const b = createBuilder();
  for (const z of FORK_Z) {
    const length: Range = [-0.48, 0.48];
    b.box(length, [0.132, 0.15], around(z, 0.075), finish.steel, 0.003);
    b.box(length, [0, 0.018], around(z, 0.075), finish.steel, 0.003);
    for (const edge of SIGNS) {
      b.box(length, [0.018, 0.132], around(z + edge * 0.066, 0.009), finish.steel, 0.003);
    }
  }
  // Discharge boot: an open box whose dark bottom swallows the falling ore.
  b.box([-0.16, 0.16], [0, 0.15], [0.471, 0.485], finish.steel, 0.004);
  b.box([-0.16, 0.16], [0, 0.15], [0.325, 0.339], finish.steel, 0.004);
  b.box([-0.146, 0.146], [0, 0.02], [0.339, 0.471], finish.rubber, 0.002);
  for (const s of SIGNS) {
    b.box(side(s, 0.146, 0.16), [0, 0.15], [0.339, 0.471], finish.steel, 0.004);
    b.box(side(s, 0.09, 0.12), [0.03, 0.06], [0.305, 0.33], finish.steel, 0.003);
    for (const z of POST_Z) {
      // Rubber isolator under the vessel, then the hydraulic grab pin and its collars.
      b.box(side(s, 0.397, 0.443), [0.735, 0.8], around(z, 0.023), finish.rubber, 0.008);
      b.cylinder('x', [s * 0.465, PIN_Y, z], 0.022, 0.05, 18, finish.bright);
      b.cylinder('x', [s * 0.452, PIN_Y, z], 0.034, 0.012, 18, finish.steel);
      b.cylinder('x', [s * 0.486, PIN_Y, z], 0.028, 0.01, 18, finish.bright);
    }
  }
  // Level scale: quarters notched on the front right post.
  for (let quarter = 0; quarter <= 4; quarter += 1) {
    const y = GAUGE_Y + (GAUGE_SPAN * quarter) / 4;
    b.box([0.403, 0.437], around(y, 0.004), [0.306, 0.3155], finish.bright, 0.001);
  }
  return b.build();
}

function buildVesselPaint(finish: Finishes): BufferGeometry {
  const b = createBuilder();
  /** A front wall panel whose x range may change between its two heights. */
  const front = (low: Range, high: Range, y0: number, y1: number): void =>
    b.hexa(
      [
        [low[0], y0, FRONT_Z],
        [low[1], y0, FRONT_Z],
        [low[1], y0, FRONT_Z + WALL],
        [low[0], y0, FRONT_Z + WALL],
        [high[0], y1, FRONT_Z],
        [high[1], y1, FRONT_Z],
        [high[1], y1, FRONT_Z + WALL],
        [high[0], y1, FRONT_Z + WALL],
      ],
      finish.shell,
    );
  const outletHalf = halfWidthAt(OUTLET_TOP);
  front([-outletHalf, outletHalf], [-RIM_HALF_X, RIM_HALF_X], OUTLET_TOP, RIM_Y);
  b.hexa(
    [
      [-FLOOR_HALF_X, FLOOR_Y, FLOOR_BACK_Z - WALL],
      [FLOOR_HALF_X, FLOOR_Y, FLOOR_BACK_Z - WALL],
      [FLOOR_HALF_X, FLOOR_Y, FLOOR_BACK_Z],
      [-FLOOR_HALF_X, FLOOR_Y, FLOOR_BACK_Z],
      [-RIM_HALF_X, RIM_Y, RIM_BACK_Z - WALL],
      [RIM_HALF_X, RIM_Y, RIM_BACK_Z - WALL],
      [RIM_HALF_X, RIM_Y, RIM_BACK_Z],
      [-RIM_HALF_X, RIM_Y, RIM_BACK_Z],
    ],
    finish.shell,
  );

  /** A plate lying on a sloped side wall, between two heights and two z limits. */
  const onSide = (
    sign: number,
    offset: Range,
    y: Range,
    low: Range,
    high: Range,
    coat: Finish,
  ): void => {
    const x = (height: number, out: number): number => sign * (halfWidthAt(height) + out);
    b.hexa(
      [
        [x(y[0], offset[0]), y[0], low[0]],
        [x(y[0], offset[1]), y[0], low[0]],
        [x(y[0], offset[1]), y[0], low[1]],
        [x(y[0], offset[0]), y[0], low[1]],
        [x(y[1], offset[0]), y[1], high[0]],
        [x(y[1], offset[1]), y[1], high[0]],
        [x(y[1], offset[1]), y[1], high[1]],
        [x(y[1], offset[0]), y[1], high[1]],
      ],
      coat,
    );
  };

  for (const s of SIGNS) {
    front(
      side(s, OUTLET_HALF_X, FLOOR_HALF_X),
      side(s, OUTLET_HALF_X, outletHalf),
      FLOOR_Y,
      OUTLET_TOP,
    );
    onSide(
      s,
      [0, WALL],
      [FLOOR_Y, RIM_Y],
      [FLOOR_BACK_Z - WALL, FRONT_Z + WALL],
      [RIM_BACK_Z - WALL, FRONT_Z + WALL],
      finish.shell,
    );
    // Slope ribs, each starting where the back wall leaves it room, plus one belt.
    for (const [z, from] of [
      [0.17, 0.33],
      [0.06, 0.33],
      [-0.1, 0.48],
      [-0.23, 0.66],
    ] as const) {
      const span = around(z, 0.012);
      onSide(s, [WALL, WALL + 0.022], [from, 0.795], span, span, finish.paint);
    }
    onSide(
      s,
      [WALL, WALL + 0.028],
      [0.585, 0.615],
      [backAt(0.585), FRONT_Z],
      [backAt(0.615), FRONT_Z],
      finish.paint,
    );
    b.box(side(s, 0.2, 0.224), [0.56, 0.8], [0.276, 0.298], finish.paint, 0.004);
    b.box(side(s, 0.06, 0.2), [0.585, 0.612], [0.276, 0.294], finish.paint, 0.004);
    b.box(side(s, 0.395, 0.445), [0.8, 0.865], [-0.405, 0.265], finish.paint, 0.009);

    // Hoist lugs: thick pad eyes with a real hole.
    for (const z of [0.215, -0.355]) {
      b.box(side(s, 0.398, 0.442), [0.86, 0.872], around(z, 0.055), finish.paint, 0.003);
      const eye = new Shape();
      eye.moveTo(-0.042, 0);
      eye.lineTo(0.042, 0);
      eye.lineTo(0.042, 0.036);
      eye.absarc(0, 0.036, 0.042, 0, Math.PI, false);
      eye.lineTo(-0.042, 0);
      const hole = new Path();
      hole.absarc(0, 0.038, 0.02, 0, TAU, true);
      eye.holes.push(hole);
      b.add(
        new ExtrudeGeometry(eye, { depth: 0.02, bevelEnabled: false, curveSegments: 10 }),
        new Matrix4().makeRotationY(Math.PI / 2).setPosition(s * 0.42 - 0.01, 0.87, z),
        finish.paint,
      );
    }
  }
  b.box([-0.445, 0.445], [0.8, 0.865], [0.265, 0.315], finish.paint, 0.009);
  b.box([-0.445, 0.445], [0.8, 0.865], [-0.455, -0.405], finish.paint, 0.009);
  return b.build();
}

function buildVesselSteel(finish: Finishes): BufferGeometry {
  const b = createBuilder();
  b.box([-0.158, 0.158], [FLOOR_Y - 0.016, FLOOR_Y], [-0.018, CHUTE_Z0], finish.steel, 0.002);
  b.hexa(
    [
      [-0.127, CHUTE_Y0 - 0.016, CHUTE_Z0],
      [0.127, CHUTE_Y0 - 0.016, CHUTE_Z0],
      [0.127, CHUTE_Y0, CHUTE_Z0],
      [-0.127, CHUTE_Y0, CHUTE_Z0],
      [-0.127, CHUTE_Y1 - 0.016, CHUTE_Z1],
      [0.127, CHUTE_Y1 - 0.016, CHUTE_Z1],
      [0.127, CHUTE_Y1, CHUTE_Z1],
      [-0.127, CHUTE_Y1, CHUTE_Z1],
    ],
    finish.steel,
  );
  for (const s of SIGNS) {
    const [x0, x1] = side(s, 0.112, 0.127);
    const z0 = 0.279;
    const y0 = chuteFloorAt(z0);
    b.hexa(
      [
        [x0, y0 - 0.018, z0],
        [x1, y0 - 0.018, z0],
        [x1, y0 + 0.085, z0],
        [x0, y0 + 0.085, z0],
        [x0, CHUTE_Y1 - 0.018, CHUTE_Z1],
        [x1, CHUTE_Y1 - 0.018, CHUTE_Z1],
        [x1, CHUTE_Y1 + 0.055, CHUTE_Z1],
        [x0, CHUTE_Y1 + 0.055, CHUTE_Z1],
      ],
      finish.steel,
    );
    // Gate guides: a rail beside the plate and a lip in front of it.
    b.box(side(s, 0.113, 0.143), [0.285, 0.6], [0.277, 0.31], finish.steel, 0.003);
    b.box(side(s, 0.1, 0.143), [0.285, 0.6], [0.309, 0.321], finish.steel, 0.003);
    for (const z of [-0.33, -0.18, -0.03, 0.12]) {
      b.cylinder('x', [s * 0.447, 0.832, z], 0.009, 0.01, 6, finish.bright);
    }
  }
  for (const x of [-0.37, -0.25, -0.13, 0.13, 0.25, 0.37]) {
    b.cylinder('z', [x, 0.832, 0.317], 0.009, 0.01, 6, finish.bright);
  }
  // Central actuator barrel, hung under the front rim beam, and its two hoses.
  b.cylinder('y', [0, 0.71, 0.305], 0.028, 0.18, 20, finish.steel);
  b.cylinder('y', [0, 0.63, 0.305], 0.032, 0.02, 20, finish.bright);
  b.cylinder('y', [0, 0.785, 0.305], 0.032, 0.02, 20, finish.bright);
  const hoses = [
    [
      new Vector3(0.022, 0.65, 0.32),
      new Vector3(0.07, 0.625, 0.337),
      new Vector3(0.16, 0.63, 0.337),
      new Vector3(0.24, 0.71, 0.327),
      new Vector3(0.26, 0.806, 0.303),
    ],
    [
      new Vector3(-0.022, 0.765, 0.32),
      new Vector3(-0.07, 0.74, 0.335),
      new Vector3(-0.15, 0.725, 0.332),
      new Vector3(-0.21, 0.76, 0.322),
      new Vector3(-0.225, 0.806, 0.303),
    ],
  ];
  for (const points of hoses) {
    b.add(
      new TubeGeometry(new CatmullRomCurve3(points), 16, 0.008, 7),
      new Matrix4(),
      finish.rubber,
    );
  }
  return b.build();
}

function buildGate(finish: Finishes): BufferGeometry {
  const b = createBuilder();
  b.box([-0.108, 0.108], [GATE_BOTTOM, 0.437], [0.284, 0.304], finish.steel, 0.003);
  for (const y of [0.315, 0.37, 0.415]) {
    b.box([-0.094, 0.094], around(y, 0.009), [0.302, 0.322], finish.paint, 0.004);
  }
  for (const s of SIGNS) {
    b.box(side(s, 0.056, 0.074), [0.306, 0.424], [0.302, 0.319], finish.paint, 0.004);
  }
  b.box([-0.024, 0.024], [0.424, 0.478], [0.289, 0.322], finish.paint, 0.005);
  b.cylinder('x', [0, 0.46, 0.306], 0.008, 0.062, 10, finish.bright);
  return b.build();
}

function buildRod(finish: Finishes): BufferGeometry {
  // Its upper end stays inside the barrel over the whole stroke (0.66 to 0.785).
  const b = createBuilder();
  b.cylinder('y', [0, 0.565, 0.305], 0.011, 0.19, 14, finish.bright);
  return b.build();
}

function buildPointer(finish: Finishes): BufferGeometry {
  const b = createBuilder();
  b.box([0.396, 0.446], [-0.012, 0.012], [0.3165, 0.336], finish.marker, 0.004);
  return b.build();
}

// --- Ore geometry -----------------------------------------------------------------

/** Rock reach leaves room for the raised seams inside the unit bounding sphere. */
const ROCK_REACH = 0.965;

/** A crushed lump: a noisy ball cleaved by flat fracture planes. */
function buildRock(seed: number, random: Random): BufferGeometry {
  const geometry = new IcosahedronGeometry(1, 1);
  geometry.deleteAttribute('uv');
  const cuts = Array.from({ length: 8 }, () => ({
    normal: randomDirection(random),
    depth: 0.58 + 0.22 * random(),
  }));
  const position = geometry.getAttribute('position');
  const p = new Vector3();
  let reach = 0;
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    p.multiplyScalar(0.84 + 0.3 * noise(p.x * 1.6 + 9, p.y * 1.6 + 9, p.z * 1.6 + 9, seed));
    for (const cut of cuts) {
      const excess = p.dot(cut.normal) - cut.depth;
      if (excess > 0) p.addScaledVector(cut.normal, -excess);
    }
    position.setXYZ(i, p.x, p.y, p.z);
    reach = Math.max(reach, p.length());
  }
  const scale = ROCK_REACH / reach;
  geometry.scale(scale, scale, scale);
  geometry.computeVertexNormals();
  return geometry;
}

/** Keeps the part of a convex polygon where sign * (normal . p - limit) <= 0. */
function clip(
  polygon: readonly Vector3[],
  normal: Vector3,
  limit: number,
  sign: number,
): Vector3[] {
  const kept: Vector3[] = [];
  polygon.forEach((current, index) => {
    const next = polygon[(index + 1) % polygon.length];
    if (!next) return;
    const a = sign * (normal.dot(current) - limit);
    const b = sign * (normal.dot(next) - limit);
    if (a <= 0) kept.push(current);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      kept.push(current.clone().lerp(next, a / (a - b)));
    }
  });
  return kept;
}

/** Metallic veins: slices of the rock's own surface, raised just above it. */
function buildSeams(rock: BufferGeometry, random: Random): BufferGeometry {
  const position = rock.getAttribute('position');
  const points: number[] = [];
  for (const band of [
    { half: 0.075, lift: 1.025 },
    { half: 0.04, lift: 1.03 },
  ]) {
    const normal = randomDirection(random);
    const offset = (random() - 0.5) * 0.45;
    for (let i = 0; i + 2 < position.count; i += 3) {
      const face = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, i + k));
      const strip = clip(
        clip(face, normal, offset + band.half, 1),
        normal,
        offset - band.half,
        -1,
      );
      for (let k = 1; k + 1 < strip.length; k += 1) {
        for (const corner of [strip[0], strip[k], strip[k + 1]]) {
          if (!corner) continue;
          points.push(corner.x * band.lift, corner.y * band.lift, corner.z * band.lift);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Random orientation and flattening, unit radius, stored as column-major 4x4. */
function buildBases(count: number, random: Random): Float32Array {
  const bases = new Float32Array(count * 16);
  const matrix = new Matrix4();
  const origin = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  for (let i = 0; i < count; i += 1) {
    rotation.setFromAxisAngle(randomDirection(random), random() * TAU);
    // The first axis keeps the full radius; no axis exceeds the bounding sphere.
    scale.set(1, 0.7 + 0.25 * random(), 0.8 + 0.2 * random());
    matrix.compose(origin, rotation, scale).toArray(bases, i * 16);
  }
  return bases;
}

function buildOreTints(count: number, random: Random): Float32Array {
  const haematite = new Color('#5a3024');
  const umber = new Color('#39221b');
  const blueBlack = new Color('#2a2f3b');
  const tint = new Color();
  const tints = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    tint.copy(umber).lerp(random() < 0.42 ? blueBlack : haematite, 0.35 + 0.65 * random());
    tint.multiplyScalar(0.85 + 0.35 * random());
    tints.set([tint.r, tint.g, tint.b], i * 3);
  }
  return tints;
}

/** Dome of the pile, zero on average so that it does not alter the volume. */
const crownAt = (s: number, v: number): number => {
  const t = 2 * v - 1;
  return (1 - s * s) * (1 - t * t) - 4 / 9;
};
/** Funnel drawn above the outlet while ore flows out. */
const craterAt = (s: number, v: number): number =>
  Math.exp(-(3 * s * s + 6 * (1 - v) * (1 - v)));

interface OrePile {
  readonly bed: Mesh;
  readonly bedGeometry: BufferGeometry;
  readonly lumps: readonly [InstancedMesh, InstancedMesh];
  lay(fill: number, opening: number): void;
}

interface OreKit {
  readonly rock: BufferGeometry;
  readonly seams: BufferGeometry;
  readonly rockMaterial: MeshStandardMaterial;
  readonly seamMaterial: MeshStandardMaterial;
}

/** Rock and vein instances sharing a single matrix buffer. */
function createLumps(
  kit: OreKit,
  count: number,
  tints: Float32Array,
  bounds: Box3,
  name: string,
): { rocks: InstancedMesh; seams: InstancedMesh; matrices: Float32Array } {
  const matrices = new Float32Array(count * 16);
  const attribute = new InstancedBufferAttribute(matrices, 16);
  attribute.setUsage(DynamicDrawUsage);
  const rocks = new InstancedMesh(kit.rock, kit.rockMaterial, count);
  const seams = new InstancedMesh(kit.seams, kit.seamMaterial, count);
  rocks.name = name;
  seams.name = `${name}-seams`;
  rocks.instanceColor = new InstancedBufferAttribute(tints, 3);
  for (const mesh of [rocks, seams]) {
    mesh.instanceMatrix = attribute;
    // Fixed bounds: lumps move, yet never leave this volume.
    mesh.boundingBox = bounds.clone();
    mesh.boundingSphere = bounds.getBoundingSphere(new Sphere());
    mesh.visible = false;
  }
  return { rocks, seams, matrices };
}

function createPile(
  kit: OreKit,
  bedMaterial: MeshStandardMaterial,
  seed: number,
  random: Random,
): OrePile {
  const cavity = new Box3(
    new Vector3(-RIM_HALF_X, FLOOR_Y, RIM_BACK_Z),
    new Vector3(RIM_HALF_X, RIM_Y, FRONT_Z),
  );

  // Bed: a height field closed by a skirt down to the floor, so that the ore face
  // stays solid behind the open gate.
  const row = BED_CELLS + 1;
  const surface = row * row;
  const ring: number[] = [];
  for (let i = 0; i < BED_CELLS; i += 1) ring.push(BED_CELLS * row + i);
  for (let i = BED_CELLS; i > 0; i -= 1) ring.push(i * row + BED_CELLS);
  for (let i = BED_CELLS; i > 0; i -= 1) ring.push(i);
  for (let i = 0; i < BED_CELLS; i += 1) ring.push(i * row);
  const total = surface + ring.length;
  const bedPositions = new Float32Array(total * 3);
  const bedNormals = new Float32Array(total * 3);
  const bedColors = new Float32Array(total * 3);
  const bedS = new Float32Array(surface);
  const bedV = new Float32Array(surface);
  const bedCrown = new Float32Array(surface);
  const bedCrater = new Float32Array(surface);
  /** Upward roughness, zero along the walls so that the bed always meets them. */
  const bedRough = new Float32Array(surface);
  const index: number[] = [];
  const fines = new Color('#30201a');
  const dust = new Color('#54301f');
  const tint = new Color();

  for (let j = 0; j < row; j += 1) {
    for (let i = 0; i < row; i += 1) {
      const k = j * row + i;
      const inner = i > 0 && i < BED_CELLS && j > 0 && j < BED_CELLS;
      const jitter = inner ? 2 * BED_JITTER : 0;
      const s = (2 * (i + (random() - 0.5) * jitter)) / BED_CELLS - 1;
      const v = (j + (random() - 0.5) * jitter) / BED_CELLS;
      bedS[k] = s;
      bedV[k] = v;
      bedCrown[k] = CROWN * crownAt(s, v);
      bedCrater[k] = craterAt(s, v);
      bedRough[k] = inner ? ROUGHNESS * random() : 0;
      if (i < BED_CELLS && j < BED_CELLS) {
        index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
      }
    }
  }
  ring.forEach((top, k) => {
    const following = (k + 1) % ring.length;
    const nextTop = ring[following] ?? top;
    const low = surface + k;
    const nextLow = surface + following;
    index.push(low, nextLow, nextTop, low, nextTop, top);
    bedPositions[low * 3] = at(bedS, top) * (FLOOR_HALF_X - BED_INSET);
    bedPositions[low * 3 + 1] = FLOOR_Y + 0.001;
    bedPositions[low * 3 + 2] = mix(
      FLOOR_BACK_Z + BED_INSET,
      FRONT_Z - BED_INSET,
      at(bedV, top),
    );
  });
  for (let k = 0; k < total; k += 1) {
    // Shading is flat; this constant normal only keeps the attribute layout complete.
    bedNormals[k * 3 + 1] = 1;
    tint.copy(fines).lerp(dust, 0.8 * noise(k * 0.37, k * 0.11, 0, seed ^ 0xbed));
    bedColors.set([tint.r, tint.g, tint.b], k * 3);
  }
  const bedGeometry = new BufferGeometry();
  const bedAttribute = new BufferAttribute(bedPositions, 3);
  bedAttribute.setUsage(DynamicDrawUsage);
  bedGeometry.setAttribute('position', bedAttribute);
  bedGeometry.setAttribute('normal', new BufferAttribute(bedNormals, 3));
  bedGeometry.setAttribute('color', new BufferAttribute(bedColors, 3));
  bedGeometry.setIndex(index);
  bedGeometry.boundingBox = cavity.clone();
  bedGeometry.boundingSphere = cavity.getBoundingSphere(new Sphere());
  const bed = new Mesh(bedGeometry, bedMaterial);
  bed.name = 'ore-bed';

  // Surface lumps follow a low-discrepancy sequence: any prefix covers the pile evenly.
  const lumps = createLumps(kit, CHUNKS, buildOreTints(CHUNKS, random), cavity, 'ore-chunks');
  const bases = buildBases(CHUNKS, random);
  const chunkS = new Float32Array(CHUNKS);
  const chunkV = new Float32Array(CHUNKS);
  const chunkRadius = new Float32Array(CHUNKS);
  const chunkRelief = new Float32Array(CHUNKS);
  const chunkCrater = new Float32Array(CHUNKS);
  const startS = random();
  const startV = random();
  for (let i = 0; i < CHUNKS; i += 1) {
    const s = 2 * ((startS + i * 0.7548776662466927) % 1) - 1;
    const v = (startV + i * 0.5698402909980532) % 1;
    chunkS[i] = s;
    chunkV[i] = v;
    chunkRadius[i] = CHUNK_MIN + CHUNK_SPREAD * random() ** 1.6;
    chunkRelief[i] = CROWN * crownAt(s, v) + ROUGHNESS * random();
    chunkCrater[i] = craterAt(s, v);
  }

  let laidHeight = -1;
  let laidOpening = -1;

  const lay = (fill: number, opening: number): void => {
    const height = heightForFill(fill);
    if (Math.abs(height - laidHeight) < 1e-7 && Math.abs(opening - laidOpening) < 1e-7) return;
    laidHeight = height;
    laidOpening = opening;
    const present = height > 0;
    bed.visible = present;
    lumps.rocks.visible = present;
    lumps.seams.visible = present;
    if (!present) {
      lumps.rocks.count = 0;
      lumps.seams.count = 0;
      return;
    }

    const level = FLOOR_Y + height;
    // Relief fades out near the floor: a thin layer has no room for a dome.
    const relief = ramp(0, 0.12, height);
    const draw = DRAWDOWN * opening * relief;

    for (let k = 0; k < surface; k += 1) {
      // Plan position follows the smooth surface only. Roughness is added on top: the
      // cavity widens upwards, so the bed can neither fold over nor cross a wall.
      const smooth = Math.max(
        FLOOR_Y + 0.002,
        level + relief * at(bedCrown, k) - draw * at(bedCrater, k),
      );
      bedPositions[k * 3] = at(bedS, k) * (halfWidthAt(smooth) - BED_INSET);
      bedPositions[k * 3 + 1] = smooth + relief * at(bedRough, k);
      bedPositions[k * 3 + 2] = mix(
        backAt(smooth) + BED_INSET,
        FRONT_Z - BED_INSET,
        at(bedV, k),
      );
    }
    bedAttribute.needsUpdate = true;

    // As many lumps as the exposed area calls for; the last one grows in smoothly.
    const wanted =
      CHUNKS * (crossSection(height) / crossSection(FULL_HEIGHT)) * ramp(0, 0.05, fill);
    const count = Math.min(CHUNKS, Math.ceil(wanted));
    const matrices = lumps.matrices;
    for (let i = 0; i < count; i += 1) {
      const radius = at(chunkRadius, i) * clamp01(wanted - i);
      const resting =
        level +
        relief * at(chunkRelief, i) -
        draw * at(chunkCrater, i) -
        0.25 * radius;
      const y = Math.min(RIM_Y - radius - 0.002, Math.max(FLOOR_Y + radius + 0.001, resting));
      const o = i * 16;
      for (let k = 0; k < 11; k += 1) matrices[o + k] = at(bases, o + k) * radius;
      matrices[o + 12] = at(chunkS, i) * (halfWidthAt(y) - radius * SIDE_CLEARANCE - BED_INSET);
      matrices[o + 13] = y;
      matrices[o + 14] = mix(
        backAt(y) + radius * BACK_CLEARANCE + BED_INSET,
        FRONT_Z - radius - BED_INSET,
        at(chunkV, i),
      );
      matrices[o + 15] = 1;
    }
    lumps.rocks.count = count;
    lumps.seams.count = count;
    lumps.rocks.instanceMatrix.needsUpdate = true;
  };

  lay(0, 0);
  return { bed, bedGeometry, lumps: [lumps.rocks, lumps.seams], lay };
}

interface OreStream {
  readonly lumps: readonly [InstancedMesh, InstancedMesh];
  /** Advances by dt; `opening` is the gate opening at the start of that interval. */
  advance(dt: number, dispensing: boolean, activity: number, opening: number): void;
  clear(): void;
}

function createStream(kit: OreKit, random: Random): OreStream {
  const bounds = new Box3(new Vector3(-0.1, 0.02, 0.2), new Vector3(0.1, 0.4, 0.475));
  const lumps = createLumps(kit, STREAM, buildOreTints(STREAM, random), bounds, 'ore-stream');
  const bases = buildBases(STREAM, random);
  const lane = new Float32Array(STREAM);
  const radius = new Float32Array(STREAM);
  const spin = new Float32Array(STREAM);
  const threshold = new Float32Array(STREAM);
  /** Position of each lump in its cycle, 0..1, and whether this cycle carries ore. */
  const clock = new Float64Array(STREAM);
  const live = new Uint8Array(STREAM);
  let shown = false;

  for (let i = 0; i < STREAM; i += 1) {
    lane[i] = (STREAM_LANES[i % STREAM_LANES.length] ?? 0) + (random() - 0.5) * 0.008;
    radius[i] = LUMP_MIN + (LUMP_MAX - LUMP_MIN) * random();
    spin[i] = (2 + 3 * random()) * (random() < 0.2 ? -1 : 1);
    threshold[i] = (i * 0.6180339887498949) % 1;
    clock[i] = i / STREAM;
  }

  const setVisible = (visible: boolean): void => {
    shown = visible;
    lumps.rocks.visible = visible;
    lumps.seams.visible = visible;
  };

  const place = (i: number): void => {
    const matrices = lumps.matrices;
    const o = i * 16;
    const size = at(radius, i);
    const lift = size + LUMP_GAP;
    const time = at(clock, i) * STREAM_PERIOD;
    // An idle slot collapses to a point inside the boot.
    let y = 0.1;
    let z = 0.4;
    let scale = 0;
    if (live[i] === 1) {
      if (time < SLIDE_SECONDS) {
        const s = SLIDE_START + time * (SLIDE_SPEED + 0.5 * SLIDE_ACCELERATION * time);
        y = CHUTE_Y0 - s * CHUTE_SIN + lift * CHUTE_COS;
        z = CHUTE_Z0 + s * CHUTE_COS + lift * CHUTE_SIN;
        scale = ramp(SLIDE_START, SLIDE_START + 0.03, s);
      } else {
        const fall = time - SLIDE_SECONDS;
        y = CHUTE_Y1 + lift * CHUTE_COS - fall * (LIP_SPEED_Y + 0.5 * GRAVITY * fall);
        z = CHUTE_Z1 + lift * CHUTE_SIN + fall * LIP_SPEED_Z;
        // Gone in the dark of the boot before touching its floor.
        scale = clamp01((y - VANISH_Y) / VANISH_SPAN);
      }
    }
    const angle = at(spin, i) * time;
    const cos = Math.cos(angle) * size * scale;
    const sin = Math.sin(angle) * size * scale;
    for (let column = 0; column < 3; column += 1) {
      const c = o + column * 4;
      const by = at(bases, c + 1);
      const bz = at(bases, c + 2);
      matrices[c] = at(bases, c) * size * scale;
      matrices[c + 1] = cos * by - sin * bz;
      matrices[c + 2] = sin * by + cos * bz;
    }
    matrices[o + 12] = at(lane, i);
    matrices[o + 13] = y;
    matrices[o + 14] = z;
    matrices[o + 15] = 1;
  };

  return {
    lumps: [lumps.rocks, lumps.seams],

    advance(dt, dispensing, activity, opening) {
      const density = 0.35 + 0.65 * activity;
      let any = false;
      for (let i = 0; i < STREAM; i += 1) {
        const next = at(clock, i) + dt / STREAM_PERIOD;
        const wrapped = next - Math.floor(next);
        clock[i] = wrapped;
        if (next >= 1) {
          // A new cycle began inside this interval: judge it at that exact instant.
          const born = Math.max(0, dt - wrapped * STREAM_PERIOD);
          const released =
            dispensing &&
            at(threshold, i) < density &&
            gateAfter(opening, born, true) >= RELEASE_OPENING;
          live[i] = released ? 1 : 0;
        }
        if (live[i] === 1) any = true;
      }
      if (any) {
        for (let i = 0; i < STREAM; i += 1) place(i);
        lumps.rocks.instanceMatrix.needsUpdate = true;
      }
      if (any !== shown) setVisible(any);
    },

    clear() {
      if (!shown) return;
      live.fill(0);
      setVisible(false);
    },
  };
}

// --- Assembly ---------------------------------------------------------------------

/**
 * Creates one hopper. The seed (truncated to 32 bits) picks wear, lumps and seams; the
 * structure and every clearance are the same for all seeds.
 */
export function oreHopper(seed: number): OreHopper {
  const key = seed >>> 0;
  const random = mulberry32(key);
  const finish = createFinishes(key);

  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.18 });
  const steel = new MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.5 });
  const polished = new MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.8 });
  const enamel = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });
  const bedMaterial = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.95,
    metalness: 0.08,
  });
  const rockMaterial = new MeshStandardMaterial({
    flatShading: true,
    roughness: 0.56,
    metalness: 0.32,
  });
  const seamMaterial = new MeshStandardMaterial({
    color: '#cbc3b8',
    flatShading: true,
    roughness: 0.32,
    metalness: 0.65,
  });

  const group = new Group();
  group.name = 'ore-hopper';
  const skid = new Group();
  skid.name = 'skid';
  // Everything that trembles: it rests on the skid's rubber isolators.
  const vessel = new Group();
  vessel.name = 'vessel';
  group.add(skid, vessel);

  const ownedGeometries: BufferGeometry[] = [];
  const part = (
    parent: Group | Mesh,
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
  ): Mesh => {
    ownedGeometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  };

  part(skid, 'skid-paint', buildSkidPaint(finish), paint);
  part(skid, 'skid-steel', buildSkidSteel(finish), steel);
  const pointer = part(skid, 'level-pointer', buildPointer(finish), enamel);
  pointer.position.y = GAUGE_Y;
  part(vessel, 'vessel-paint', buildVesselPaint(finish), paint);
  part(vessel, 'vessel-steel', buildVesselSteel(finish), steel);
  const gate = part(vessel, 'chute-gate', buildGate(finish), steel);
  part(gate, 'actuator-rod', buildRod(finish), polished);

  const rock = buildRock(key, random);
  const kit: OreKit = { rock, seams: buildSeams(rock, random), rockMaterial, seamMaterial };
  const pile = createPile(kit, bedMaterial, key, random);
  const stream = createStream(kit, random);
  vessel.add(pile.bed, ...pile.lumps, ...stream.lumps);
  ownedGeometries.push(kit.rock, kit.seams, pile.bedGeometry);

  let disposed = false;
  let primed = false;
  let shownFill = 0;
  let shownActivity = 0;
  let opening = 0;
  let vibrationPhase = 0;

  return {
    group,

    tick(seconds, fill, activity, reduced) {
      if (disposed) return;
      const dt = Number.isFinite(seconds) ? Math.min(MAX_STEP, Math.max(0, seconds)) : 0;
      const targetFill = unit(fill);
      const targetActivity = unit(activity);
      const dispensing = targetFill > 0 && targetActivity > 0;

      if (reduced) {
        shownFill = targetFill;
        shownActivity = 0;
        opening = dispensing ? 1 : 0;
        vibrationPhase = 0;
        stream.clear();
      } else {
        shownFill = primed ? approach(shownFill, targetFill, FILL_RATE, dt) : targetFill;
        shownActivity = approach(
          shownActivity,
          dispensing ? targetActivity : 0,
          ACTIVITY_RATE,
          dt,
        );
        // The stream needs the opening as it was when this interval began.
        stream.advance(dt, dispensing, targetActivity, opening);
        opening = gateAfter(opening, dt, dispensing);
        vibrationPhase = (vibrationPhase + dt * VIBRATION_HZ * TAU) % TAU;
      }
      primed = true;

      const eased = ramp(0, 1, opening);
      gate.position.y = GATE_TRAVEL * eased;
      pointer.position.y = GAUGE_Y + GAUGE_SPAN * shownFill;
      pile.lay(shownFill, eased);
      if (shownActivity > 0) {
        const swing = VIBRATION * shownActivity;
        vessel.position.set(
          0.35 * swing * Math.sin(2 * vibrationPhase + 0.7),
          swing * Math.sin(vibrationPhase),
          0.6 * swing * Math.sin(vibrationPhase + 1.1),
        );
      } else {
        vessel.position.set(0, 0, 0);
      }
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      for (const mesh of [...pile.lumps, ...stream.lumps]) mesh.dispose();
      for (const geometry of ownedGeometries) geometry.dispose();
      for (const material of [
        paint,
        steel,
        polished,
        enamel,
        bedMaterial,
        rockMaterial,
        seamMaterial,
      ]) {
        material.dispose();
      }
      group.remove(skid, vessel);
    },
  };
}
