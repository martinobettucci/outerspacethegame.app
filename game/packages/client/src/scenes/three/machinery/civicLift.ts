/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Civic lift: a double-spine habitat annex with an exterior glass elevator.
 *
 * Axes (local to `group`): +X right, +Y depth, +Z up, ground at z = 0. The lift face looks toward -Y and
 * its doors toward +X, so a camera placed at (+X, -Y, +Z) sees the car, the landings and the doors.
 * Footprint: inside [-0.5, 0.5] on X and Y; height: below 1.05. One unit is roughly 40 m.
 *
 * Integration: add `group` to a scene, call `tick` once per frame, call `dispose` once when done.
 *  - seconds:  absolute elapsed time. The first call only anchors the clock; a gap longer than MAX_STEP
 *              (hidden tab, stall) advances the mechanism by MAX_STEP, so the car never teleports.
 *  - activity: 0..1 traffic level. At 0 the car finishes its leg, shuts its doors and stays docked.
 *  - reduced:  still image. The car is docked with closed doors, and nothing moves until it is false.
 * Lighting belongs to the host; metals need an environment map to read correctly.
 *
 * Ownership: every geometry, material, texture and instance buffer is created here once and released by
 * `dispose`, which also detaches `group`. Objects the host adds to `group` are never disposed.
 */
import {
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  Sphere,
  SRGBColorSpace,
  UnsignedByteType,
  Vector3,
} from 'three';

export interface CivicLift {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Floor heights served by the car, from the ground lobby to the roof terrace. */
export const CIVIC_LIFT_LANDINGS: readonly number[] = Object.freeze([0.05, 0.305, 0.56, 0.815]);

type Random = () => number;
type Pane = readonly [x: number, y: number, z: number, sx: number, sy: number, sz: number];

const TAU = Math.PI * 2;
const GROUND = 0.05;
const TOP = 0.815;
const PITCH = 0.085;
const SLAB = 0.012;

const CAR_X = -0.2;
const CAR_Y = -0.245;
const WEIGHT_X = -0.335;
const ROPE_Y = -0.165;
const SHEAVE_Z = 0.985;
const SHEAVE_RADIUS = 0.022;
const CAR_DOOR_X = CAR_X + 0.0762;
const LANDING_DOOR_X = -0.116;

/** Leg timeline in mechanism seconds: open, dwell, close, travel, settle. */
const OPENING = 0.4;
const DOOR_TIME = 1.4;
const CLOSING = 4.4;
const CLOSED = 5.8;
const DEPARTURE = 6.2;
const SETTLE = 0.3;
const MAX_STEP = 0.5;
const PARKING_RATE = 0.6;
const FAN_SPEED = 2.4;
const FAN_RESPONSE = 1.2;

const ROUTES: readonly (readonly number[])[] = [
  [0, 1, 3, 2],
  [0, 2, 3, 1],
  [0, 3, 1, 2],
  [0, 2, 1, 3],
];
const FANS = [
  { x: -0.27, y: 0.07, z: 0.918, turn: 1 },
  { x: -0.27, y: 0.2, z: 0.918, turn: -1 },
  { x: 0.01, y: 0.215, z: 0.948, turn: 1 },
] as const;
const SHEAVES = [CAR_X - SHEAVE_RADIUS, WEIGHT_X + SHEAVE_RADIUS] as const;

/** Instance layout: leaves 0-1 belong to the car, then two per landing. */
const LEAVES = 2 + CIVIC_LIFT_LANDINGS.length * 2;
const BARS_PER_LEAF = 4;
const ROPES = LEAVES * BARS_PER_LEAF;
const CAR_PANES: readonly Pane[] = [
  [0, -0.077, 0.056, 0.14, 0.0016, 0.108],
  [-0.072, 0, 0.056, 0.0016, 0.148, 0.108],
  [0, 0.077, 0.056, 0.14, 0.0016, 0.108],
  [0.069, -0.059, 0.05, 0.0016, 0.034, 0.096],
  [0.069, 0.059, 0.05, 0.0016, 0.034, 0.096],
];

const OFF_WHITE = new Color(0xdcddd7);
const PANEL = new Color(0xb8bbb7);
const AMBER = new Color(0xe0982a);
const STEEL = new Color(0xa3a8aa);
const WORN = new Color(0x747a7c);
const GRAPHITE = new Color(0x2d3135);
const VOID = new Color(0x11161a);

const COLUMNS = 8;
const ROWS = 2;
const CELL = 16;
const DARK = 0;
const LAMP = 1;
const FIRST_LIT_ROOM = 4;

const clamp01 = (value: number): number => (value > 0 ? Math.min(value, 1) : 0);
const smooth = (value: number): number => {
  const x = clamp01(value);
  return x * x * (3 - 2 * x);
};
const smoother = (value: number): number => {
  const x = clamp01(value);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

const createRandom = (seed: number): Random => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Accumulates indexed primitives into one geometry, so each surface family costs a single draw call. */
class Batch {
  /** Rigid placement applied to the primitives that follow. */
  readonly frame = new Matrix4();
  private readonly atlas: boolean;
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly point = new Vector3();
  private readonly facing = new Vector3();

  /** With `atlas`, UVs address light cells; otherwise they tile the wear texture. */
  constructor(atlas: boolean) {
    this.atlas = atlas;
  }

  private vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    tint: Color,
    shade: number,
  ): number {
    const p = this.point.set(x, y, z).applyMatrix4(this.frame);
    const n = this.facing.set(nx, ny, nz).transformDirection(this.frame);
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.uvs.push(u, v);
    this.colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
    return this.positions.length / 3 - 1;
  }

  private triangle(a: number, b: number, c: number, flip: boolean): void {
    if (flip) this.indices.push(a, c, b);
    else this.indices.push(a, b, c);
  }

  private quad(a: number, b: number, c: number, d: number, flip: boolean): void {
    this.triangle(a, b, c, flip);
    this.triangle(a, c, d, flip);
  }

  /** Box between two corners. A bevel adds edge faces whose blended normals catch a highlight. */
  box(
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    tint: Color,
    bevel = 0,
    cell = DARK,
  ): void {
    const first = this.positions.length / 3;
    const cellU = ((cell % COLUMNS) + 0.5) / COLUMNS;
    const cellV = (Math.floor(cell / COLUMNS) + 0.5) / ROWS;
    const u = (value: number): number => (this.atlas ? cellU : value * 5);
    const v = (value: number): number => (this.atlas ? cellV : value * 5);
    for (let corner = 0; corner < 8; corner += 1) {
      const sx = corner & 1 ? 1 : -1;
      const sy = corner & 2 ? 1 : -1;
      const sz = corner & 4 ? 1 : -1;
      const x = sx > 0 ? x1 : x0;
      const y = sy > 0 ? y1 : y0;
      const z = sz > 0 ? z1 : z0;
      const bx = x - sx * bevel;
      const by = y - sy * bevel;
      const bz = z - sz * bevel;
      const shade = sz > 0 ? 1 : 0.86; // Grime settles toward the lower edge of every part.
      this.vertex(x, by, bz, sx, 0, 0, u(by), v(bz), tint, shade);
      this.vertex(bx, y, bz, 0, sy, 0, u(bx), v(bz), tint, shade);
      this.vertex(bx, by, z, 0, 0, sz, u(bx), v(by), tint, shade);
    }
    for (let axis = 0; axis < 3; axis += 1) {
      const next = (axis + 1) % 3;
      const last = (axis + 2) % 3;
      const along = 1 << axis;
      const a = 1 << next;
      const b = 1 << last;
      for (let side = 0; side < 2; side += 1) {
        const base = side * along;
        const at = (corner: number): number => first + corner * 3 + axis;
        this.quad(at(base), at(base | a), at(base | a | b), at(base | b), side === 0);
      }
      for (let pair = 0; bevel > 0 && pair < 4; pair += 1) {
        const near = first + ((pair & 1 ? a : 0) | (pair & 2 ? b : 0)) * 3;
        const far = near + along * 3;
        this.quad(near + next, near + last, far + last, far + next, pair === 1 || pair === 2);
      }
    }
    for (let corner = 0; bevel > 0 && corner < 8; corner += 1) {
      const raised = (corner & 1) + ((corner >> 1) & 1) + ((corner >> 2) & 1);
      const at = first + corner * 3;
      this.triangle(at, at + 1, at + 2, raised % 2 === 0);
    }
  }

  /** Cylinder along the frame's Z axis; a positive `inner` radius makes it a ring. */
  tube(
    x: number,
    y: number,
    z0: number,
    z1: number,
    outer: number,
    inner: number,
    segments: number,
    tint: Color,
  ): void {
    const put = (angle: number, radius: number, z: number, radial: number, nz: number): number => {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const u = this.atlas ? 0.5 / COLUMNS : angle / TAU;
      const v = this.atlas ? 0.5 / ROWS : z * 5;
      return this.vertex(x + c * radius, y + s * radius, z, c * radial, s * radial, nz, u, v, tint, 1);
    };
    for (let i = 0; i < segments; i += 1) {
      const a = (i / segments) * TAU;
      const b = ((i + 1) / segments) * TAU;
      this.quad(
        put(a, outer, z0, 1, 0),
        put(b, outer, z0, 1, 0),
        put(b, outer, z1, 1, 0),
        put(a, outer, z1, 1, 0),
        false,
      );
      for (let end = 0; end < 2; end += 1) {
        const z = end ? z1 : z0;
        const nz = end ? 1 : -1;
        const p = put(a, outer, z, 0, nz);
        const q = put(b, outer, z, 0, nz);
        const r = put(b, inner, z, 0, nz);
        if (inner > 0) this.quad(p, q, r, put(a, inner, z, 0, nz), end === 0);
        else this.triangle(p, q, r, end === 0);
      }
      if (inner > 0) {
        this.quad(
          put(a, inner, z0, -1, 0),
          put(b, inner, z0, -1, 0),
          put(b, inner, z1, -1, 0),
          put(a, inner, z1, -1, 0),
          true,
        );
      }
    }
  }

  /** Window facing the frame's -Y axis, showing one full atlas cell. */
  pane(x0: number, x1: number, y: number, z0: number, z1: number, cell: number): void {
    const inset = 0.5 / CELL;
    const column = cell % COLUMNS;
    const row = Math.floor(cell / COLUMNS);
    const left = (column + inset) / COLUMNS;
    const right = (column + 1 - inset) / COLUMNS;
    const low = (row + inset) / ROWS;
    const high = (row + 1 - inset) / ROWS;
    this.quad(
      this.vertex(x0, y, z0, 0, -1, 0, left, low, VOID, 1),
      this.vertex(x1, y, z0, 0, -1, 0, right, low, VOID, 1),
      this.vertex(x1, y, z1, 0, -1, 0, right, high, VOID, 1),
      this.vertex(x0, y, z1, 0, -1, 0, left, high, VOID, 1),
      false,
    );
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

/** Light cells: 0 is unlit metal, 1 a lamp, 2-3 sleeping rooms, the rest warm interiors. */
const createLightAtlas = (random: Random): DataTexture => {
  const width = COLUMNS * CELL;
  const data = new Uint8Array(width * ROWS * CELL * 4);
  for (let cell = 0; cell < COLUMNS * ROWS; cell += 1) {
    const level = cell < FIRST_LIT_ROOM ? 0.09 : 0.36 + random() * 0.44;
    const lampX = 3 + random() * 10;
    const lampY = 8 + random() * 5;
    const curtain = random() * 7;
    const sofa = 2 + random() * 8;
    const warmth = random();
    for (let y = 0; y < CELL; y += 1) {
      for (let x = 0; x < CELL; x += 1) {
        const distance = (x - lampX) ** 2 + (y - lampY) ** 2;
        let glow = level * (0.34 + 0.66 * Math.exp(-distance / 38));
        if (x < curtain) glow *= x % 2 ? 0.5 : 0.62;
        if (y < 2 || (y < 5 && x > sofa && x < sofa + 5)) glow *= 0.35;
        if (cell === DARK) glow = 0;
        if (cell === LAMP) glow = 0.9;
        const at = ((Math.floor(cell / COLUMNS) * CELL + y) * width + (cell % COLUMNS) * CELL + x) * 4;
        data[at] = Math.round(255 * glow);
        data[at + 1] = Math.round(255 * glow * (0.72 + warmth * 0.1));
        data[at + 2] = Math.round(255 * glow * (0.42 + warmth * 0.16));
        data[at + 3] = 255;
      }
    }
  }
  const texture = new DataTexture(data, width, ROWS * CELL, RGBAFormat, UnsignedByteType);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

/** Tiling wear: green drives roughness and blue metalness, with brushed streaks and grain. */
const createWear = (random: Random): DataTexture => {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const streaks = Array.from({ length: size }, random);
  const phase = random() * TAU;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const cloud = 0.5 + 0.5 * Math.sin((TAU * 2 * x) / size + phase + 1.7 * Math.sin((TAU * y) / size));
      const wear = 0.34 + 0.14 * cloud + 0.12 * (streaks[x] ?? 0) + 0.08 * random();
      const at = (y * size + x) * 4;
      data[at] = 255;
      data[at + 1] = Math.round(255 * wear);
      data[at + 2] = Math.round(255 * (1.12 - wear * 0.45));
      data[at + 3] = 255;
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
};

/** Everything that never moves: both spines, core, landings, guide rails and roof plant. */
const buildStructure = (random: Random) => {
  const painted = new Batch(true);
  const steel = new Batch(false);
  const graphite = new Batch(false);
  const windows = new Batch(true);
  const panes: Pane[] = [];
  const scratch = new Color();
  const tone = (base: Color): Color => scratch.copy(base).multiplyScalar(0.94 + random() * 0.1);
  const room = (): number =>
    random() < 0.34
      ? 2 + Math.floor(random() * 2)
      : FIRST_LIT_ROOM + Math.floor(random() * (COLUMNS * ROWS - FIRST_LIT_ROOM));

  /** One elevation, drawn as if facing -Y from its left end and then turned by quarter turns. */
  const elevation = (
    x: number,
    y: number,
    turn: number,
    width: number,
    bays: number,
    floors: number,
    balconies: boolean,
    glazed: (bay: number) => boolean,
  ): void => {
    const batches = [painted, steel, graphite, windows];
    for (const batch of batches) batch.frame.makeRotationZ((turn * Math.PI) / 2).setPosition(x, y, 0);
    const pitch = width / bays;
    for (let bay = 0; bay < bays; bay += 1) {
      const left = bay * pitch;
      if (bay > 0 && (glazed(bay) || glazed(bay - 1))) {
        painted.box(
          left - 0.005,
          left + 0.005,
          -0.004,
          0.022,
          GROUND,
          GROUND + floors * PITCH,
          tone(OFF_WHITE),
          0.0015,
        );
      }
      if (!glazed(bay)) continue;
      const x0 = left + 0.006;
      const x1 = left + pitch - 0.006;
      for (let floor = 0; floor < floors; floor += 1) {
        const z0 = GROUND + floor * PITCH;
        const z1 = z0 + PITCH - SLAB;
        const kind = random();
        if (kind >= 0.7 && kind < 0.84) {
          for (let slat = 0; slat < 3; slat += 1) {
            const z = z0 + 0.012 + slat * 0.02;
            steel.box(x0, x1, 0.004, 0.019, z, z + 0.007, WORN);
          }
          continue;
        }
        windows.pane(x0, x1, 0.017, z0, z1, room());
        const offset = random();
        if (kind >= 0.46 && kind < 0.7) {
          const start = offset < 0.5 ? x0 : x0 + (x1 - x0) * 0.55;
          painted.box(start, start + (x1 - x0) * 0.45, 0.005, 0.021, z0, z1, tone(PANEL), 0.002);
        } else if (kind >= 0.84 && balconies) {
          painted.box(x0, x1, -0.02, 0.001, z0 - 0.01, z0 - 0.002, OFF_WHITE);
          steel.box(x0, x1, -0.02, -0.018, z0 + 0.024, z0 + 0.0265, STEEL);
          steel.box(x0, x0 + 0.002, -0.02, -0.018, z0 - 0.002, z0 + 0.024, STEEL);
          steel.box(x1 - 0.002, x1, -0.02, -0.018, z0 - 0.002, z0 + 0.024, STEEL);
        } else {
          const mullion = x0 + (x1 - x0) * (0.3 + offset * 0.4);
          graphite.box(mullion - 0.0014, mullion + 0.0014, 0.01, 0.018, z0, z1, GRAPHITE);
        }
      }
    }
    for (const batch of batches) batch.frame.identity();
  };

  const spine = (x0: number, x1: number, y0: number, y1: number, floors: number): void => {
    const roof = GROUND + floors * PITCH;
    graphite.box(x0 + 0.022, x1 - 0.022, y0 + 0.022, y1 - 0.022, 0, roof - 0.002, GRAPHITE);
    graphite.box(x0 + 0.008, x1 - 0.008, y0 + 0.008, y1 - 0.008, 0, GROUND - SLAB, GRAPHITE);
    for (let level = 0; level <= floors; level += 1) {
      const z = GROUND + level * PITCH;
      painted.box(x0, x1, y0, y1, z - SLAB, z, tone(OFF_WHITE), 0.003);
    }
    for (let corner = 0; corner < 4; corner += 1) {
      const x = corner & 1 ? x1 - 0.012 : x0 - 0.003;
      const y = corner & 2 ? y1 - 0.012 : y0 - 0.003;
      painted.box(x, x + 0.015, y, y + 0.015, 0, roof + 0.006, tone(OFF_WHITE), 0.004);
    }
  };

  /** Straight guard rail with posts and, when glazed, one instanced glass panel. */
  const guard = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z: number,
    spans: number,
    glazed: boolean,
  ): void => {
    for (let post = 0; post <= spans; post += 1) {
      const x = x0 + ((x1 - x0) * post) / spans;
      const y = y0 + ((y1 - y0) * post) / spans;
      steel.box(x - 0.0015, x + 0.0015, y - 0.0015, y + 0.0015, z, z + 0.036, WORN);
    }
    steel.box(
      Math.min(x0, x1) - 0.002,
      Math.max(x0, x1) + 0.002,
      Math.min(y0, y1) - 0.002,
      Math.max(y0, y1) + 0.002,
      z + 0.036,
      z + 0.0395,
      STEEL,
    );
    if (!glazed) return;
    const sx = Math.max(Math.abs(x1 - x0) - 0.004, 0.0014);
    const sy = Math.max(Math.abs(y1 - y0) - 0.004, 0.0014);
    panes.push([(x0 + x1) / 2, (y0 + y1) / 2, z + 0.019, sx, sy, 0.03]);
  };

  // Tall spine: the lift and its counterweight climb the two blind middle bays of the front elevation.
  spine(-0.42, -0.08, -0.12, 0.36, 10);
  elevation(-0.42, -0.12, 0, 0.34, 4, 10, false, (bay) => bay === 0 || bay === 3);
  elevation(-0.08, -0.12, 1, 0.48, 5, 10, false, (bay) => bay < 2);
  elevation(-0.08, 0.36, 2, 0.34, 4, 10, true, () => true);
  elevation(-0.42, 0.36, 3, 0.48, 5, 10, true, () => true);
  // Low spine: its roof is the top landing, and its first right-hand bay carries the maintenance rail.
  spine(0.1, 0.44, 0, 0.42, 9);
  elevation(0.1, 0, 0, 0.34, 4, 9, false, () => true);
  elevation(0.44, 0, 1, 0.42, 4, 9, true, (bay) => bay > 0);
  elevation(0.44, 0.42, 2, 0.34, 4, 9, true, () => true);
  elevation(0.1, 0.42, 3, 0.42, 4, 9, false, (bay) => bay === 3);

  // Shared core between the spines, with air risers and rear service bands.
  graphite.box(-0.08, 0.1, 0.1, 0.33, 0, 0.93, GRAPHITE, 0.003);
  for (const x of [-0.056, -0.03]) steel.tube(x, 0.093, 0, 0.945, 0.01, 0, 12, STEEL);
  for (let floor = 0; floor < 10; floor += 1) {
    const z = GROUND + floor * PITCH;
    painted.box(-0.078, 0.098, 0.329, 0.338, z + 0.02, z + 0.05, tone(PANEL));
  }

  CIVIC_LIFT_LANDINGS.forEach((z, level) => {
    painted.box(-0.12, 0.135, -0.36, -0.13, z - SLAB, z, tone(OFF_WHITE), 0.003);
    painted.box(-0.078, 0.1, -0.13, 0.08, z - SLAB, z, tone(OFF_WHITE), 0.003);
    painted.box(0.1, 0.44, -0.13, 0, z - SLAB, z, tone(OFF_WHITE), 0.003);
    graphite.box(-0.112, 0.124, -0.35, -0.138, z, z + 0.0015, GRAPHITE);
    painted.box(-0.099, -0.095, -0.325, -0.165, z, z + 0.0024, AMBER);
    painted.box(-0.116, 0.131, -0.3615, -0.359, z - 0.008, z - 0.005, AMBER);
    // Landing portal: fixed glazing beside the sliding leaves, track above them.
    painted.box(-0.11, -0.1, CAR_Y - 0.083, CAR_Y + 0.083, z + 0.1, z + 0.114, tone(OFF_WHITE), 0.002);
    graphite.box(-0.1185, -0.11, CAR_Y - 0.08, CAR_Y + 0.08, z + 0.1005, z + 0.106, GRAPHITE);
    for (const side of [-1, 1]) {
      for (const reach of [0.042, 0.08]) {
        const y = CAR_Y + side * reach;
        painted.box(-0.11, -0.101, y - 0.003, y + 0.003, z, z + 0.1, OFF_WHITE);
      }
      panes.push([-0.1055, CAR_Y + side * 0.061, z + 0.051, 0.0016, 0.032, 0.096]);
    }
    windows.pane(0.015, 0.075, 0.0975, z, z + 0.07, FIRST_LIT_ROOM + level);
    painted.box(0.012, 0.078, 0.09, 0.1, z + 0.07, z + 0.076, PANEL);
    guard(-0.106, -0.355, 0.13, -0.355, z, 3, true);
    guard(0.13, -0.355, 0.13, -0.126, z, 3, true);
    guard(0.13, -0.126, 0.436, -0.126, z, 4, true);
    if (level === 0) return;
    guard(0.436, -0.126, 0.436, -0.004, z, 2, true);
    painted.box(-0.04, 0.08, -0.25, -0.242, z - 0.0145, z - SLAB, OFF_WHITE, 0, LAMP);
    painted.box(0.16, 0.38, -0.068, -0.062, z - 0.0145, z - SLAB, OFF_WHITE, 0, LAMP);
    steel.frame.makeRotationX(0.395).setPosition(0.115, -0.278, z - 0.036);
    steel.box(-0.003, 0.003, -0.062, 0.062, -0.003, 0.003, WORN);
    steel.frame.identity();
  });
  graphite.box(-0.11, 0.128, -0.35, -0.135, 0, GROUND - SLAB, GRAPHITE);
  graphite.box(-0.07, 0.43, -0.135, 0.02, 0, GROUND - SLAB, GRAPHITE);
  for (let step = 0; step < 4; step += 1) {
    painted.box(
      0.43,
      0.488 - step * 0.012,
      -0.112,
      -0.02,
      step * 0.0125,
      (step + 1) * 0.0125 - 0.0005,
      tone(PANEL),
    );
  }
  steel.tube(0.115, -0.335, 0, TOP - SLAB, 0.007, 0, 12, STEEL);
  steel.tube(0.424, -0.114, 0, TOP - SLAB, 0.006, 0, 10, STEEL);

  // Hoistway: service plate, conduits, brackets, guide rails, pit and buffers.
  steel.box(-0.331, -0.169, -0.124, -0.098, GROUND, 0.9, WORN, 0.002);
  for (const x of [-0.214, -0.198, -0.186]) graphite.box(x, x + 0.007, -0.13, -0.123, 0.02, 0.9, GRAPHITE);
  for (let floor = 1; floor <= 10; floor += 1) {
    const z = GROUND + floor * PITCH - SLAB;
    steel.box(-0.385, -0.125, -0.14, -0.119, z + 0.001, z + 0.009, STEEL);
    for (const x of [-0.376, -0.294])
      steel.box(x - 0.003, x + 0.003, -0.16, -0.139, z + 0.002, z + 0.008, WORN);
  }
  for (const x of [-0.255, -0.145]) steel.box(x - 0.003, x + 0.003, -0.15, -0.136, 0.01, 0.956, STEEL);
  for (const x of [-0.376, -0.294]) steel.box(x - 0.003, x + 0.003, -0.171, -0.159, 0.01, 0.972, STEEL);
  steel.box(-0.39, -0.126, -0.332, -0.13, 0, 0.012, WORN, 0.002);
  painted.box(-0.386, -0.13, -0.3335, -0.331, 0.003, 0.008, AMBER);
  for (const x of [CAR_X - 0.035, CAR_X + 0.035])
    graphite.tube(x, CAR_Y, 0.012, 0.033, 0.009, 0, 12, GRAPHITE);
  graphite.tube(WEIGHT_X, ROPE_Y, 0.012, 0.042, 0.009, 0, 12, GRAPHITE);

  // Maintenance rail: ladder and fall-arrest rail on the right-hand elevation.
  for (const y of [0.032, 0.072]) steel.box(0.452, 0.457, y - 0.002, y + 0.002, 0, 0.85, STEEL);
  for (let rung = 0; rung < 36; rung += 1) {
    const z = 0.02 + rung * 0.0222;
    steel.box(0.453, 0.456, 0.032, 0.072, z, z + 0.0025, WORN);
  }
  steel.box(0.446, 0.451, 0.049, 0.055, 0.02, 0.85, STEEL);
  for (let floor = 0; floor < 9; floor += 1) {
    const z = GROUND + floor * PITCH - 0.009;
    steel.box(0.438, 0.453, 0.03, 0.074, z, z + 0.005, WORN);
  }
  painted.box(0.451, 0.458, 0.029, 0.075, 0.85, 0.855, AMBER);

  // Headframe: twin beams carry the sheaves; the ropes cross between them.
  for (const y of [-0.188, -0.142])
    steel.box(-0.386, -0.15, y - 0.006, y + 0.006, 0.972, 0.998, STEEL, 0.002);
  for (const x of [-0.38, -0.156]) {
    painted.box(x - 0.006, x + 0.006, -0.2, 0.012, 0.956, 0.972, OFF_WHITE, 0.002);
    for (const y of [-0.105, 0])
      painted.box(x - 0.005, x + 0.005, y - 0.005, y + 0.005, 0.899, 0.957, OFF_WHITE);
  }
  for (const x of SHEAVES)
    steel.box(x - 0.003, x + 0.003, -0.194, -0.136, SHEAVE_Z - 0.003, SHEAVE_Z + 0.003, WORN);
  for (const y of [ROPE_Y - 0.005, ROPE_Y + 0.003]) {
    const z = SHEAVE_Z + SHEAVE_RADIUS;
    steel.box(SHEAVES[1], SHEAVES[0], y, y + 0.002, z - 0.001, z + 0.001, WORN);
  }
  painted.box(-0.384, -0.152, -0.1955, -0.193, 0.982, 0.988, AMBER);
  graphite.box(-0.32, -0.21, -0.1, 0, 0.9, 0.944, GRAPHITE, 0.004);

  // Roof plant: fan shrouds, air handler, mast, perimeter rail and terrace pavilion.
  for (const fan of FANS) {
    const z = fan.z - 0.018;
    painted.tube(fan.x, fan.y, z, z + 0.03, 0.061, 0.054, 20, OFF_WHITE);
    graphite.box(fan.x - 0.037, fan.x + 0.037, fan.y - 0.037, fan.y + 0.037, z, z + 0.002, VOID);
    steel.box(fan.x - 0.057, fan.x + 0.057, fan.y - 0.0015, fan.y + 0.0015, z + 0.027, z + 0.0295, STEEL);
    steel.box(fan.x - 0.0015, fan.x + 0.0015, fan.y - 0.057, fan.y + 0.057, z + 0.0265, z + 0.029, STEEL);
  }
  painted.box(-0.17, -0.1, 0.03, 0.29, 0.9, 0.937, PANEL, 0.004);
  for (let slat = 0; slat < 6; slat += 1) {
    const y = 0.052 + slat * 0.04;
    graphite.box(-0.162, -0.108, y, y + 0.014, 0.936, 0.94, GRAPHITE);
  }
  steel.tube(-0.37, 0.31, 0.9, 1.045, 0.0035, 0, 8, STEEL);
  for (const z of [0.985, 1.012]) steel.box(-0.39, -0.35, 0.3085, 0.3115, z, z + 0.003, WORN);
  guard(-0.412, 0.02, -0.412, 0.35, 0.9, 4, false);
  guard(-0.412, 0.352, -0.088, 0.352, 0.9, 4, false);
  guard(0.434, 0.09, 0.434, 0.412, TOP, 4, true);
  guard(0.434, 0.412, 0.108, 0.412, TOP, 4, true);
  painted.box(0.17, 0.38, 0.2, 0.36, TOP, 0.868, OFF_WHITE, 0.004);
  windows.pane(0.185, 0.27, 0.198, TOP + 0.006, TOP + 0.042, FIRST_LIT_ROOM + 5);
  windows.pane(0.28, 0.365, 0.198, TOP + 0.006, TOP + 0.042, FIRST_LIT_ROOM + 6);
  graphite.frame.makeRotationX(0.28).setPosition(0.275, 0.28, 0.886);
  graphite.box(-0.095, 0.095, -0.062, 0.062, -0.002, 0.002, VOID, 0.001);
  graphite.frame.identity();
  steel.box(0.2, 0.35, 0.325, 0.33, 0.866, 0.897, WORN);

  return {
    painted: painted.build(),
    steel: steel.build(),
    graphite: graphite.build(),
    windows: windows.build(),
    panes,
  };
};

/** Car origin: centre of the finished floor. Its glass and door leaves live in the instance pools. */
const buildCar = (): BufferGeometry => {
  const car = new Batch(true);
  car.box(-0.075, 0.075, -0.08, 0.08, -0.012, 0, OFF_WHITE, 0.003);
  car.box(-0.068, 0.064, -0.074, 0.074, 0, 0.001, GRAPHITE);
  car.box(-0.073, 0.073, -0.0812, -0.079, -0.0085, -0.0055, AMBER);
  car.box(-0.0762, -0.074, -0.078, 0.078, -0.0085, -0.0055, AMBER);
  car.box(-0.075, 0.075, -0.08, 0.08, 0.112, 0.122, OFF_WHITE, 0.003);
  car.box(-0.045, 0.025, -0.05, 0.03, 0.121, 0.13, PANEL, 0.002);
  for (const y of [-0.035, 0.035])
    car.box(-0.05, 0.05, y - 0.004, y + 0.004, 0.1105, 0.1125, OFF_WHITE, 0, LAMP);
  for (const x of [-0.0725, 0.0675]) {
    for (const y of [-0.0775, 0.0775])
      car.box(x - 0.0025, x + 0.0025, y - 0.0025, y + 0.0025, 0, 0.112, STEEL);
  }
  for (const y of [-0.0405, 0.0405]) car.box(0.066, 0.0715, y - 0.002, y + 0.002, 0, 0.1, STEEL);
  car.box(0.064, 0.0775, -0.078, 0.078, 0.1, 0.112, GRAPHITE);
  car.box(-0.068, 0.062, -0.0735, -0.0715, 0.035, 0.0375, STEEL);
  car.box(-0.0695, -0.0675, -0.072, 0.072, 0.035, 0.0375, STEEL);
  car.box(0.05, 0.061, 0.055, 0.071, 0, 0.048, PANEL, 0.002);
  car.box(-0.055, 0.02, 0.053, 0.071, 0.016, 0.02, PANEL);
  for (const x of [-0.048, 0.01]) car.box(x, x + 0.003, 0.056, 0.068, 0, 0.016, GRAPHITE);
  car.box(-0.066, 0.066, 0.074, 0.09, 0.122, 0.131, GRAPHITE, 0.002);
  for (const x of [-0.055, 0.055]) {
    car.box(x - 0.005, x + 0.005, 0.08, 0.0885, -0.012, 0.123, GRAPHITE);
    for (const cheek of [-0.0065, 0.0065]) {
      for (const z of [-0.004, 0.106])
        car.box(x + cheek - 0.002, x + cheek + 0.002, 0.088, 0.101, z, z + 0.012, WORN);
    }
  }
  return car.build();
};

/** Counterweight origin: centre of its underside. */
const buildCounterweight = (): BufferGeometry => {
  const weight = new Batch(false);
  weight.box(-0.035, 0.035, -0.018, 0.018, 0, 0.014, GRAPHITE, 0.002);
  weight.box(-0.035, 0.035, -0.018, 0.018, 0.116, 0.13, GRAPHITE, 0.002);
  for (let plate = 0; plate < 5; plate += 1) {
    const z = 0.0145 + plate * 0.0203;
    weight.box(-0.031, 0.031, -0.016, 0.016, z, z + 0.0193, plate % 2 ? STEEL : WORN, 0.002);
  }
  weight.box(-0.033, 0.033, -0.0188, -0.0175, 0.121, 0.125, AMBER);
  for (const side of [-1, 1]) {
    weight.box(side * 0.033 - 0.002, side * 0.033 + 0.002, -0.014, 0.014, 0.013, 0.117, GRAPHITE);
    for (const z of [0.002, 0.118])
      weight.box(side * 0.036 - 0.0015, side * 0.036 + 0.0015, -0.006, 0.006, z, z + 0.01, STEEL);
  }
  return weight.build();
};

/** Unit-radius rotor around Z. */
const buildFan = (): BufferGeometry => {
  const fan = new Batch(false);
  const turn = new Matrix4();
  fan.tube(0, 0, -0.12, 0.12, 0.2, 0, 12, GRAPHITE);
  for (let blade = 0; blade < 7; blade += 1) {
    fan.frame
      .makeRotationX(0.5)
      .setPosition(0.58, 0, 0)
      .premultiply(turn.makeRotationZ((blade / 7) * TAU));
    fan.box(-0.4, 0.4, -0.18, 0.18, -0.015, 0.015, WORN);
  }
  return fan.build();
};

/** Spoked rope wheel around Y. */
const buildSheave = (): BufferGeometry => {
  const wheel = new Batch(false);
  const turn = new Matrix4();
  wheel.frame.makeRotationX(Math.PI / 2);
  wheel.tube(0, 0, -0.007, 0.007, 0.0208, 0.0162, 20, STEEL);
  wheel.tube(0, 0, -0.008, 0.008, 0.0065, 0, 10, GRAPHITE);
  for (let spoke = 0; spoke < 5; spoke += 1) {
    wheel.frame.makeRotationX(Math.PI / 2).multiply(turn.makeRotationZ((spoke / 5) * TAU));
    wheel.box(0.005, 0.017, -0.0016, 0.0016, -0.003, 0.003, WORN);
  }
  return wheel.build();
};

const placeBox = (
  matrices: Float32Array,
  index: number,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
): void => {
  const at = index * 16;
  matrices[at] = sx;
  matrices[at + 5] = sy;
  matrices[at + 10] = sz;
  matrices[at + 12] = x;
  matrices[at + 13] = y;
  matrices[at + 14] = z;
  matrices[at + 15] = 1;
};

/** Builds the annex. `seed` is read as an unsigned 32-bit integer; non-finite values behave like 0. */
export function createCivicLift(seed: number): CivicLift {
  const random = createRandom(seed);
  const route = ROUTES[Math.floor(random() * ROUTES.length)] ?? [0, 1, 3, 2];
  const lights = createLightAtlas(random);
  const wear = createWear(random);
  const painted = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.42,
    roughness: 0.4,
    emissive: 0xffffff,
    emissiveMap: lights,
  });
  const steel = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.88,
    roughness: 1,
    metalnessMap: wear,
    roughnessMap: wear,
  });
  const graphite = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.45,
    roughness: 1.45,
    roughnessMap: wear,
  });
  const glazing = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.1,
    roughness: 0.14,
    emissive: 0xffffff,
    emissiveMap: lights,
  });
  const glass = new MeshStandardMaterial({
    color: 0xa8c3c6,
    metalness: 0.1,
    roughness: 0.06,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const owned: { dispose(): unknown }[] = [lights, wear, painted, steel, graphite, glazing, glass];
  const group = new Group();
  group.name = 'civic-lift';

  const add = (name: string, geometry: BufferGeometry, material: MeshStandardMaterial): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = `civic-lift:${name}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    owned.push(geometry);
    group.add(mesh);
    return mesh;
  };
  const pool = (
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    count: number,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.name = `civic-lift:${name}`;
    mesh.castShadow = material !== glass;
    mesh.receiveShadow = material !== glass;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Whole-model bounds stay valid while instances move, so culling never needs a recomputation.
    mesh.boundingSphere = new Sphere(new Vector3(0, 0, 0.52), 0.9);
    owned.push(geometry, mesh);
    group.add(mesh);
    return mesh;
  };
  const unitBox = (): BufferGeometry => {
    const batch = new Batch(false);
    batch.box(-0.5, 0.5, -0.5, 0.5, -0.5, 0.5, STEEL);
    return batch.build();
  };

  const structure = buildStructure(random);
  add('painted', structure.painted, painted);
  add('steel', structure.steel, steel);
  add('graphite', structure.graphite, graphite);
  add('windows', structure.windows, glazing);
  const car = add('car', buildCar(), painted);
  const weight = add('counterweight', buildCounterweight(), steel);
  const mechanism = pool('mechanism', unitBox(), steel, ROPES + 4);
  const fans = pool('fans', buildFan(), steel, FANS.length);
  const sheaves = pool('sheaves', buildSheave(), steel, SHEAVES.length);
  const firstStatic = LEAVES + CAR_PANES.length;
  const panels = pool('glass', unitBox(), glass, firstStatic + structure.panes.length);
  const mechanismData = mechanism.instanceMatrix.array as Float32Array;
  const fanData = fans.instanceMatrix.array as Float32Array;
  const sheaveData = sheaves.instanceMatrix.array as Float32Array;
  const panelData = panels.instanceMatrix.array as Float32Array;
  structure.panes.forEach((pane, index) => placeBox(panelData, firstStatic + index, ...pane));
  car.position.set(CAR_X, CAR_Y, GROUND);
  weight.position.set(WEIGHT_X, ROPE_Y, TOP);

  const heightOf = (stop: number): number =>
    CIVIC_LIFT_LANDINGS[route[stop % route.length] ?? 0] ?? GROUND;
  const travelTime = (stop: number): number => 2 + 9 * Math.abs(heightOf(stop + 1) - heightOf(stop));

  let disposed = false;
  let clock: number | undefined;
  let leg = 0;
  let time = 0;
  let fanAngle = 0;
  let fanRate = 0;
  let shownHeight = Number.NaN;
  let shownOpening = Number.NaN;
  let shownFan = Number.NaN;

  const placeLeaf = (leaf: number, x: number, opening: number, floor: number): void => {
    const y = CAR_Y + (leaf % 2 ? 1 : -1) * (0.019 + opening * 0.038);
    const bar = leaf * BARS_PER_LEAF;
    placeBox(mechanismData, bar, x, y - 0.0168, floor + 0.0505, 0.003, 0.004, 0.097);
    placeBox(mechanismData, bar + 1, x, y + 0.0168, floor + 0.0505, 0.003, 0.004, 0.097);
    placeBox(mechanismData, bar + 2, x, y, floor + 0.006, 0.0028, 0.0336, 0.008);
    placeBox(mechanismData, bar + 3, x, y, floor + 0.0965, 0.0028, 0.0336, 0.005);
    placeBox(panelData, leaf, x, y, floor + 0.052, 0.0014, 0.0336, 0.084);
  };

  const showLift = (): void => {
    const progress = smoother((time - DEPARTURE) / travelTime(leg));
    const height = heightOf(leg) * (1 - progress) + heightOf(leg + 1) * progress;
    const opening =
      time >= CLOSED
        ? 0
        : smooth((time - OPENING) / DOOR_TIME) * (1 - smooth((time - CLOSING) / DOOR_TIME));
    if (height === shownHeight && opening === shownOpening) return;
    shownHeight = height;
    shownOpening = opening;
    const weightHeight = GROUND + TOP - height;
    car.position.z = height;
    weight.position.z = weightHeight;
    for (let leaf = 0; leaf < 2; leaf += 1) placeLeaf(leaf, CAR_DOOR_X, opening, height);
    const docked = route[leg] ?? 0;
    for (let landing = 0; landing < CIVIC_LIFT_LANDINGS.length; landing += 1) {
      const floor = CIVIC_LIFT_LANDINGS[landing] ?? GROUND;
      const reach = landing === docked ? opening : 0;
      placeLeaf(2 + landing * 2, LANDING_DOOR_X, reach, floor);
      placeLeaf(3 + landing * 2, LANDING_DOOR_X, reach, floor);
    }
    for (let index = 0; index < CAR_PANES.length; index += 1) {
      const pane = CAR_PANES[index];
      if (pane)
        placeBox(
          panelData,
          LEAVES + index,
          CAR_X + pane[0],
          CAR_Y + pane[1],
          height + pane[2],
          pane[3],
          pane[4],
          pane[5],
        );
    }
    for (let rope = 0; rope < 4; rope += 1) {
      const x = rope < 2 ? CAR_X : WEIGHT_X;
      const low = rope < 2 ? height + 0.131 : weightHeight + 0.13;
      placeBox(
        mechanismData,
        ROPES + rope,
        x,
        ROPE_Y + (rope % 2 ? 0.004 : -0.004),
        (low + SHEAVE_Z) / 2,
        0.002,
        0.002,
        SHEAVE_Z - low,
      );
    }
    // The car hangs from the +X side of its wheel: climbing turns both wheels negatively around Y.
    const angle = (GROUND - height) / SHEAVE_RADIUS;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    for (let index = 0; index < SHEAVES.length; index += 1) {
      const at = index * 16;
      placeBox(sheaveData, index, SHEAVES[index] ?? 0, ROPE_Y, SHEAVE_Z, c, 1, c);
      sheaveData[at + 2] = -s;
      sheaveData[at + 8] = s;
    }
    mechanism.instanceMatrix.needsUpdate = true;
    panels.instanceMatrix.needsUpdate = true;
    sheaves.instanceMatrix.needsUpdate = true;
  };

  const showFans = (): void => {
    if (fanAngle === shownFan) return;
    shownFan = fanAngle;
    for (let index = 0; index < FANS.length; index += 1) {
      const fan = FANS[index];
      if (!fan) continue;
      const angle = fan.turn * fanAngle + index * 0.7;
      const c = Math.cos(angle) * 0.05;
      const s = Math.sin(angle) * 0.05;
      const at = index * 16;
      placeBox(fanData, index, fan.x, fan.y, fan.z, c, c, 0.05);
      fanData[at + 1] = s;
      fanData[at + 4] = -s;
    }
    fans.instanceMatrix.needsUpdate = true;
  };

  /** Seconds since the previous call; invalid, backward and very long gaps cannot move the car abruptly. */
  const elapsed = (seconds: number): number => {
    if (!Number.isFinite(seconds)) return 0;
    const step = clock === undefined ? 0 : Math.min(Math.max(seconds - clock, 0), MAX_STEP);
    clock = seconds;
    return step;
  };

  const advanceLift = (step: number, level: number): void => {
    const end = DEPARTURE + travelTime(leg) + SETTLE;
    if (level > 0) {
      time += step * (0.35 + 0.65 * level);
    } else {
      // Parking: stay shut if already docked, otherwise finish the door cycle or the current trip.
      const rest = time <= 0 ? 0 : time <= CLOSED ? CLOSED : end;
      time = Math.min(time + step * PARKING_RATE, rest);
    }
    if (time < end) return;
    time = level > 0 ? time - end : 0;
    leg = (leg + 1) % route.length;
  };

  const advanceFans = (step: number, level: number): void => {
    const target = FAN_SPEED * level;
    const decay = Math.exp(-step * FAN_RESPONSE);
    // Exact integral of the first-order response, hence identical at every frame rate.
    fanAngle = (fanAngle + target * step + ((fanRate - target) * (1 - decay)) / FAN_RESPONSE) % TAU;
    fanRate = target + (fanRate - target) * decay;
    if (target === 0 && fanRate < 0.002) fanRate = 0;
  };

  showLift();
  showFans();

  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const step = elapsed(seconds);
      if (reduced) {
        // Cut to the landing being served or approached; repeated calls change nothing.
        if (time > CLOSED) leg = (leg + 1) % route.length;
        time = 0;
        fanRate = 0;
      } else {
        const level = clamp01(activity);
        advanceLift(step, level);
        advanceFans(step, level);
      }
      showLift();
      showFans();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      for (const resource of owned) resource.dispose();
    },
  };
}
