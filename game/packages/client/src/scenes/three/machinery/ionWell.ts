/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Ion well: a noble-gas plant annex, modelled as a self-contained animated diorama.
 *
 * Axes: right-handed, Z up. Footprint [-0.5, 0.5]² in XY, ground at z = 0, top below z = 1.05. Low machinery
 * faces -Y and the tall vessels stand towards +Y, so the module reads best from the -Y side.
 * Integration: add `group` to any parent, place it by transform and call `tick` once per frame with absolute
 * elapsed seconds. Lights, environment map, tone mapping and shadow maps belong to the host scene.
 * Status inputs: `activity` runs from 0 (parked) to 1 (full duty); non-finite values park the plant.
 * `reduced` replaces all motion with a still pose that depends on `activity` alone.
 * Ownership: `dispose` releases exactly the meshes, geometries and materials created here. The group's place
 * in the scene and any foreign child stay with the host.
 */
import {
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';

export interface IonWell {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Point = readonly [x: number, y: number, z: number];
type Pair = readonly [number, number];
type Random = () => number;

const TAU = Math.PI * 2;
const IDENTITY = new Matrix4();
const BEND_STEPS = 3;
const IVORY = 0xe2e1da;
const IVORY_SHADE = 0xc8c9c3;
const STEEL = 0xa9adb0;
const WORN = 0x8a8883;
const COPPER = 0xa98468;
const GRAPHITE = 0x3a3e42;
const AMBER = 0xd78a20;
const FROST = 0xdfeaef;

const TRAP_Y = 0.25;
const TRAP_XS = [-0.335, -0.075] as const;
const AXIS_Y = -0.25;
const AXIS_Z = 0.235;
const TOWER_X = 0.3;
const TOWER_Y = 0.23;
const PARK_Z = 0.215;
const TRAVEL = 0.46;

/** Full-duty rates in rad/s. The rotor stays well below blade-pass aliasing at 30 Hz. */
const SPIN_RATE = 5.2;
const STROKE_RATE = 0.9;
/** Time constant, in seconds, of the response to a change of activity. */
const SETTLE = 1.6;
const PARKED_BELOW = 1e-4;
const MAX_STEP = 3600;
const VAPOR_COUNT = 48;
/** Particle rates are multiples of 1 / VAPOR_WRAP, so wrapping the drift clock is seamless. */
const VAPOR_WRAP = 64;

/** Deterministic generator (mulberry32). Non-finite seeds fall back to 0. */
function createRandom(seed: number): Random {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);
const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 =>
  new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z);
/** Frame whose local Z axis points along the parent's +X. */
const alongX = (x: number, y: number, z: number): Matrix4 => at(x, y, z, 0, Math.PI / 2);

/** Visits `count` directions spread evenly around a circle, from `start` radians. */
function around(
  count: number,
  start: number,
  visit: (cos: number, sin: number, angle: number) => void,
): void {
  for (let i = 0; i < count; i += 1) {
    const angle = start + (i / count) * TAU;
    visit(Math.cos(angle), Math.sin(angle), angle);
  }
}

/** Accumulates parts sharing one material into a single indexed, vertex-coloured geometry. */
class Batch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly tint = new Color();
  private readonly point = new Vector3();
  private readonly normal = new Vector3();
  private readonly random: Random;
  private readonly weather: number;

  /** `weather` darkens vertices near the ground; use 0 for parts that move. */
  constructor(random: Random, weather: number) {
    this.random = random;
    this.weather = weather;
  }

  /** Selects the colour of the following parts, with a slight variation. */
  paint(hex: number): this {
    this.tint.setHex(hex).multiplyScalar(0.95 + this.random() * 0.1);
    return this;
  }

  /**
   * Revolves a (radius, z) profile around the frame's Z axis. Outer walls run upwards. Joints under about
   * 37° are smoothed, sharper ones stay crisp. `ripple` roughens the radius.
   */
  lathe(frame: Matrix4, profile: readonly Pair[], sides: number, ripple = 0): this {
    const phase = this.random() * TAU;
    const slopes = profile.slice(1).map(([r, z], i): Pair => {
      const [r0, z0] = profile[i] ?? [r, z];
      const length = Math.hypot(r - r0, z - z0) || 1;
      return [(z - z0) / length, (r0 - r) / length];
    });
    slopes.forEach((own, s) => {
      const blend = (other: Pair = own): Pair =>
        own[0] * other[0] + own[1] * other[1] > 0.8 ? [own[0] + other[0], own[1] + other[1]] : own;
      const lower = profile[s] ?? own;
      const upper = profile[s + 1] ?? own;
      const rims = [
        [lower, blend(slopes[s - 1])],
        [upper, blend(slopes[s + 1])],
      ] as const;
      const start = this.positions.length / 3;
      for (let i = 0; i <= sides; i += 1) {
        const angle = (i / sides) * TAU;
        const c = Math.cos(angle);
        const n = Math.sin(angle);
        for (const [[radius, z], [out, rise]] of rims) {
          const wave = 3 * angle + phase + z * 45;
          const chop = 7 * angle - phase - z * 70;
          const r = radius * (1 + ripple * (Math.sin(wave) + 0.6 * Math.sin(chop)));
          const tilt = ripple * (3 * Math.cos(wave) + 4.2 * Math.cos(chop));
          this.vertex(frame, r * c, r * n, z, out * (c + tilt * n), out * (n - tilt * c), rise);
        }
        const a = start + i * 2;
        if (i < sides && lower[0] > 0) this.indices.push(a, a + 2, a + 1);
        if (i < sides && upper[0] > 0) this.indices.push(a + 2, a + 3, a + 1);
      }
    });
    return this;
  }

  /** Rectangular ring: the workhorse for bands, flanges and couplings. */
  collar(frame: Matrix4, inner: number, outer: number, z: number, height: number, sides: number): this {
    return this.lathe(
      frame,
      [
        [inner, z],
        [outer, z],
        [outer, z + height],
        [inner, z + height],
      ],
      sides,
    );
  }

  /** Box centred on the frame, with chamfered edges and corners when `bevel` is positive. */
  block(frame: Matrix4, sx: number, sy: number, sz: number, bevel = 0): this {
    const on = (axis: number, x: number, y: number, z: number): Vector3 =>
      new Vector3(
        x * (sx / 2 - (axis === 0 ? 0 : bevel)),
        y * (sy / 2 - (axis === 1 ? 0 : bevel)),
        z * (sz / 2 - (axis === 2 ? 0 : bevel)),
      );
    const signs = [1, -1] as const;
    for (const s of signs) {
      this.facet(frame, [on(0, s, 1, 1), on(0, s, -1, 1), on(0, s, -1, -1), on(0, s, 1, -1)]);
      this.facet(frame, [on(1, 1, s, 1), on(1, -1, s, 1), on(1, -1, s, -1), on(1, 1, s, -1)]);
      this.facet(frame, [on(2, 1, 1, s), on(2, -1, 1, s), on(2, -1, -1, s), on(2, 1, -1, s)]);
      if (bevel <= 0) continue;
      for (const t of signs) {
        this.facet(frame, [on(0, s, t, 1), on(0, s, t, -1), on(1, s, t, -1), on(1, s, t, 1)]);
        this.facet(frame, [on(1, 1, s, t), on(1, -1, s, t), on(2, -1, s, t), on(2, 1, s, t)]);
        this.facet(frame, [on(2, t, 1, s), on(2, t, -1, s), on(0, t, -1, s), on(0, t, 1, s)]);
        for (const u of signs) this.facet(frame, [on(0, s, t, u), on(1, s, t, u), on(2, s, t, u)]);
      }
    }
    return this;
  }

  /** Open-ended tube through `points`, with interior corners rounded over a length of `bend`. */
  pipe(points: readonly Point[], radius: number, sides: number, bend = 0): this {
    const nodes = points.map(([x, y, z]) => new Vector3(x, y, z));
    const path = nodes.flatMap((node, i) => {
      const previous = nodes[i - 1];
      const next = nodes[i + 1];
      if (!previous || !next) return [node];
      const enter = previous.clone().sub(node).setLength(bend).add(node);
      const leave = next.clone().sub(node).setLength(bend).add(node);
      return Array.from({ length: BEND_STEPS + 1 }, (_, k) => {
        const t = k / BEND_STEPS;
        const arc = enter.clone().multiplyScalar((1 - t) ** 2);
        return arc.addScaledVector(node, 2 * t * (1 - t)).addScaledVector(leave, t * t);
      });
    });
    const start = this.positions.length / 3;
    const [tangent, side, up, out] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    path.forEach((centre, j) => {
      tangent
        .copy(path[j + 1] ?? centre)
        .sub(path[j - 1] ?? centre)
        .normalize();
      if (j > 0) side.addScaledVector(tangent, -side.dot(tangent)).normalize();
      else if (Math.abs(tangent.z) > 0.9) side.set(1, 0, 0).cross(tangent).normalize();
      else side.set(0, 0, 1).cross(tangent).normalize();
      up.crossVectors(tangent, side);
      for (let i = 0; i <= sides; i += 1) {
        const angle = (i / sides) * TAU;
        out.set(0, 0, 0).addScaledVector(side, Math.cos(angle)).addScaledVector(up, Math.sin(angle));
        const { x, y, z } = out;
        this.vertex(
          IDENTITY,
          centre.x + x * radius,
          centre.y + y * radius,
          centre.z + z * radius,
          x,
          y,
          z,
        );
        const b = start + j * (sides + 1) + i;
        const a = b - sides - 1;
        if (j > 0 && i < sides) this.indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    });
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    return geometry;
  }

  /** Flat convex face of a solid that contains the frame origin; winding is corrected here. */
  private facet(frame: Matrix4, corners: Vector3[]): void {
    const [a, b, c] = corners;
    if (!a || !b || !c) return;
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.dot(a) < 0) {
      n.negate();
      corners.reverse();
    }
    const start = this.positions.length / 3;
    for (const p of corners) this.vertex(frame, p.x, p.y, p.z, n.x, n.y, n.z);
    for (let i = 1; i < corners.length - 1; i += 1) this.indices.push(start, start + i, start + i + 1);
  }

  private vertex(
    frame: Matrix4,
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
  ): void {
    const p = this.point.set(x, y, z).applyMatrix4(frame);
    const n = this.normal.set(nx, ny, nz).transformDirection(frame);
    const shade = 1 - this.weather * (0.3 * Math.max(0, 1 - p.z / 0.25) + 0.06 * this.random());
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.colors.push(this.tint.r * shade, this.tint.g * shade, this.tint.b * shade);
  }
}

type Parts = Readonly<Record<'shell' | 'steel' | 'graphite' | 'frost', Batch>>;

/** Vacuum-jacketed column on three legs, iced over wherever the cold reaches the outside. */
function addColdTrap(
  { shell, steel, graphite, frost }: Parts,
  random: Random,
  x: number,
  top: number,
): void {
  const [y, r, frame] = [TRAP_Y, 0.1, at(x, TRAP_Y, 0)];
  const dish = Array.from({ length: 6 }, (_, k): Pair => {
    const angle = (k / 5) * (Math.PI / 2);
    return [r * Math.sin(angle), 0.045 * (1 - Math.cos(angle))];
  });
  const base = dish.map(([dr, dz]): Pair => [dr, 0.165 + dz]);
  const head = dish.map(([dr, dz]): Pair => [dr, top - dz]).reverse();
  shell.paint(IVORY).lathe(frame, [...base, ...head], 28);
  shell.paint(AMBER).collar(frame, r - 0.002, r + 0.0025, top - 0.25, 0.007, 20);
  steel.paint(STEEL);
  for (const z of [0.35, top - 0.068]) steel.collar(frame, r - 0.002, r + 0.005, z, 0.012, 20);
  steel.paint(WORN);
  for (const z of [top - 0.2, top - 0.186]) steel.collar(frame, r - 0.002, r + 0.015, z, 0.012, 20);
  around(10, 0, (c, s) => {
    steel.lathe(
      at(x + 0.108 * c, y + 0.108 * s, top - 0.174),
      [
        [0.0035, 0],
        [0.0035, 0.007],
        [0, 0.007],
      ],
      6,
    );
  });

  frost.paint(FROST);
  around(3, Math.PI / 2, (c, s) => {
    const [fx, fy] = [x + 0.072 * c, y + 0.072 * s];
    steel.pipe(
      [
        [fx, fy, 0.002],
        [fx, fy, 0.2],
      ],
      0.0105,
      8,
    );
    frost.lathe(
      at(fx, fy, 0),
      [
        [0.035, 0],
        [0.034, 0.007],
        [0.0285, 0.018],
        [0.021, 0.034],
        [0.0165, 0.056],
        [0.014, 0.086],
        [0.0118, 0.112],
      ],
      12,
      0.07,
    );
  });
  const skirt = dish.map(([dr, dz]): Pair => [dr * 1.03, 0.161 + dz * 1.04]);
  frost.lathe(frame, [...skirt, [r * 1.032, 0.27], [r * 1.024, 0.3], [r * 0.99, 0.318]], 24, 0.007);
  around(7, random() * TAU, (c, s) => {
    const reach = 0.05 + random() * 0.035;
    const z = 0.165 + 0.047 * (1 - Math.sqrt(1 - (reach / 0.103) ** 2));
    frost.lathe(
      at(x + reach * c, y + reach * s, z),
      [
        [0, -0.02 - random() * 0.03],
        [0.0045, 0],
      ],
      5,
    );
  });

  steel.paint(STEEL).lathe(
    at(x, y, top),
    [
      [0.03, -0.01],
      [0.03, 0.012],
      [0.04, 0.012],
      [0.04, 0.024],
      [0.022, 0.024],
      [0.022, 0.045],
      [0, 0.045],
    ],
    16,
  );
  graphite.paint(GRAPHITE).block(at(x, 0.142, top - 0.13), 0.03, 0.02, 0.06, 0.003);
  shell.paint(AMBER).block(at(x, 0.1315, top - 0.113), 0.018, 0.002, 0.004);
  const [gauge, high] = [x + 0.024, top - 0.12];
  steel.pipe(
    [
      [gauge, 0.16, 0.46],
      [gauge, 0.132, 0.46],
      [gauge, 0.132, high],
      [gauge, 0.16, high],
    ],
    0.0035,
    6,
    0.01,
  );
}

/** Guard rail between two XY points: amber hoop, steel mid rail and evenly spaced posts. */
function addRailing({ shell, steel }: Parts, from: Pair, to: Pair, z: number, bays: number): void {
  const top = z + 0.072;
  shell.paint(AMBER).pipe(
    [
      [...from, z],
      [...from, top],
      [...to, top],
      [...to, z],
    ],
    0.0034,
    6,
    0.012,
  );
  steel.paint(STEEL).pipe(
    [
      [...from, z + 0.038],
      [...to, z + 0.038],
    ],
    0.0024,
    6,
  );
  for (let i = 1; i < bays; i += 1) {
    const x = from[0] + ((to[0] - from[0]) * i) / bays;
    const y = from[1] + ((to[1] - from[1]) * i) / bays;
    steel.pipe(
      [
        [x, y, z],
        [x, y, top],
      ],
      0.0028,
      6,
    );
  }
}

/** Open skid, access gallery with ladder (about 1 m wide if the module spans 16 m) and rear switchgear. */
function addFrameAndGallery(parts: Parts): void {
  const { shell, steel, graphite } = parts;
  graphite.paint(GRAPHITE);
  for (const y of [-0.455, -0.02, 0.455]) graphite.block(at(0, y, 0.022), 0.96, 0.03, 0.044, 0.004);
  for (const x of [-0.47, -0.205, 0.095, 0.47]) graphite.block(at(x, 0, 0.0175), 0.02, 0.9, 0.035, 0.003);
  for (const y of [0.088, 0.14]) graphite.block(at(-0.195, y, 0.436), 0.51, 0.006, 0.016, 0.0015);
  steel.paint(WORN);
  for (const x of [-0.43, -0.17, 0.045]) {
    graphite
      .block(at(x, 0.095, 0.218), 0.012, 0.012, 0.424, 0.002)
      .block(at(x, 0.095, 0.004), 0.034, 0.034, 0.008);
    steel.pipe(
      [
        [x, 0.095, 0.34],
        [x, 0.138, 0.432],
      ],
      0.0035,
      6,
    );
  }
  for (let i = 0; i < 24; i += 1) steel.block(at(-0.445 + i * 0.0217, 0.114, 0.439), 0.006, 0.05, 0.008);
  for (let i = 0; i < 21; i += 1)
    steel.pipe(
      [
        [0.07, 0.095, 0.03 + i * 0.02],
        [0.07, 0.135, 0.03 + i * 0.02],
      ],
      0.0022,
      6,
    );
  for (const y of [0.095, 0.135]) {
    steel.pipe(
      [
        [0.07, y, 0],
        [0.07, y, 0.515],
        [0.05, y, 0.515],
        [0.05, y, 0.436],
      ],
      0.0035,
      6,
      0.009,
    );
  }
  addRailing(parts, [-0.448, 0.088], [0.058, 0.088], 0.438, 7);
  addRailing(parts, [-0.448, 0.092], [-0.448, 0.14], 0.438, 1);
  addRailing(parts, [-0.46, -0.455], [0.13, -0.455], 0.04, 8);
  addRailing(parts, [-0.468, -0.44], [-0.468, -0.06], 0.03, 5);
  shell
    .paint(AMBER)
    .block(at(0, -0.4705, 0.034), 0.9, 0.002, 0.005)
    .paint(IVORY_SHADE);
  for (const x of [-0.2, 0]) {
    shell.block(at(x, 0.415, 0.13), 0.15, 0.05, 0.19, 0.005);
    for (let i = 0; i < 5; i += 1) graphite.block(at(x, 0.4405, 0.11 + i * 0.018), 0.1, 0.003, 0.007);
  }
}

/** Motor, bellmouth and discharge housing along X; the bladed section between them stays open. */
function addCompressor({ shell, steel, graphite }: Parts): void {
  const axis = alongX(0, AXIS_Y, AXIS_Z);
  graphite.paint(GRAPHITE).block(at(-0.185, AXIS_Y, 0.0475), 0.57, 0.2, 0.028, 0.004);
  for (const x of [-0.42, -0.34, 0.04]) graphite.block(at(x, AXIS_Y, 0.1125), 0.022, 0.1, 0.115, 0.003);
  for (const x of [-0.2735, -0.0625]) graphite.block(at(x, AXIS_Y, 0.084), 0.022, 0.12, 0.056, 0.003);
  graphite.lathe(
    axis,
    [
      [0, -0.465],
      [0.05, -0.465],
      [0.06, -0.458],
      [0.06, -0.44],
      [0.08, -0.432],
      [0.082, -0.425],
      [0.082, -0.325],
      [0.07, -0.318],
      [0.07, -0.3],
    ],
    24,
  );
  for (let i = 0; i < 5; i += 1) graphite.collar(axis, 0.08, 0.091, -0.414 + i * 0.018, 0.007, 16);
  shell.paint(IVORY_SHADE).block(at(-0.375, AXIS_Y, 0.335), 0.07, 0.06, 0.045, 0.005);
  shell.paint(AMBER).collar(axis, 0.068, 0.0765, -0.314, 0.008, 24);
  shell
    .paint(IVORY)
    .lathe(
      axis,
      [
        [0.066, -0.304],
        [0.076, -0.304],
        [0.1, -0.296],
        [0.138, -0.287],
        [0.142, -0.283],
        [0.142, -0.262],
        [0.118, -0.262],
        [0.118, -0.285],
        [0.015, -0.285],
      ],
      24,
    )
    .lathe(
      axis,
      [
        [0.015, -0.045],
        [0.118, -0.045],
        [0.118, -0.075],
        [0.142, -0.075],
        [0.142, -0.05],
        [0.132, -0.035],
        [0.122, 0.01],
        [0.1, 0.045],
        [0.075, 0.06],
        [0.075, 0.075],
        [0, 0.075],
      ],
      24,
    );
  steel.paint(STEEL);
  for (const x of [-0.207, -0.142]) steel.collar(axis, 0.1185, 0.1265, x, 0.009, 24);
  around(6, Math.PI / 6, (c, s) => {
    const [y, z] = [AXIS_Y + 0.131 * c, AXIS_Z + 0.131 * s];
    steel.pipe(
      [
        [-0.275, y, z],
        [-0.06, y, z],
      ],
      0.0045,
      6,
    );
  });
  around(8, 0, (c, s) => {
    const bolt = alongX(0.075, AXIS_Y + 0.055 * c, AXIS_Z + 0.055 * s);
    steel.lathe(
      bolt,
      [
        [0.0045, 0],
        [0.0045, 0.007],
        [0, 0.007],
      ],
      6,
    );
  });
}

function buildRotor(random: Random): BufferGeometry {
  const rotor = new Batch(random, 0).paint(WORN);
  const axis = alongX(0, 0, 0);
  rotor.lathe(
    axis,
    [
      [0.018, -0.125],
      [0.018, 0.13],
    ],
    14,
  );
  rotor.lathe(
    axis,
    [
      [0.018, -0.1],
      [0.04, -0.097],
      [0.05, -0.085],
      [0.05, 0.085],
      [0.04, 0.097],
      [0.018, 0.1],
    ],
    24,
  );
  for (const x of [-0.065, 0, 0.065]) {
    rotor.paint(STEEL).collar(axis, 0.049, 0.054, x - 0.017, 0.034, 24);
    around(13, x * 2.5, (_c, _s, angle) => {
      const blade = new Matrix4().makeRotationX(angle).multiply(at(x, 0, 0.081, 0, 0, 0.61));
      rotor.block(blade, 0.03, 0.004, 0.068);
    });
  }
  return rotor
    .paint(AMBER)
    .block(at(0.0325, 0, 0.0505), 0.012, 0.01, 0.004)
    .build();
}

/** End plates, frame, return bends and headers around the instanced fin banks. */
function addHeatExchanger({ shell, steel, graphite }: Parts): void {
  shell.paint(IVORY);
  for (const y of [-0.432, -0.23, -0.028]) shell.block(at(0.31, y, 0.235), 0.25, 0.012, 0.28, 0.003);
  shell.paint(AMBER).block(at(0.31, -0.432, 0.3765), 0.25, 0.0125, 0.005);
  for (const x of [0.191, 0.429]) {
    for (const z of [0.102, 0.368]) graphite.block(at(x, -0.23, z), 0.012, 0.416, 0.014, 0.002);
    for (const y of [-0.432, -0.028]) graphite.block(at(x, y, 0.05), 0.016, 0.016, 0.1);
  }
  steel.paint(COPPER);
  for (const z of [0.17, 0.235, 0.3]) {
    for (const x of [0.235, 0.34]) {
      steel.pipe(
        [
          [x, -0.43, z],
          [x, -0.46, z],
          [x + 0.045, -0.46, z],
          [x + 0.045, -0.43, z],
        ],
        0.0065,
        6,
        0.014,
      );
    }
  }
  steel.paint(STEEL);
  for (const y of [-0.34, -0.12]) {
    steel.pipe(
      [
        [0.41, y, 0.335],
        [0.452, y, 0.335],
        [0.452, y, 0.135],
        [0.41, y, 0.135],
      ],
      0.011,
      10,
      0.02,
    );
  }
}

function addSeparatorTower({ shell, steel, graphite }: Parts): void {
  const frame = at(TOWER_X, TOWER_Y, 0);
  graphite.lathe(
    frame,
    [
      [0.1, 0],
      [0.1, 0.032],
      [0.092, 0.04],
    ],
    24,
  );
  shell
    .paint(IVORY)
    .lathe(
      frame,
      [
        [0.092, 0.038],
        [0.095, 0.05],
        [0.095, 0.165],
        [0.085, 0.185],
        [0.05, 0.195],
        [0.043, 0.195],
      ],
      28,
    )
    .lathe(
      frame,
      [
        [0.04, 0.835],
        [0.094, 0.835],
        [0.098, 0.842],
        [0.098, 0.9],
        [0.088, 0.925],
        [0.05, 0.945],
        [0, 0.95],
      ],
      28,
    )
    .paint(AMBER);
  for (const z of [0.196, 0.8275]) shell.collar(frame, 0.043, 0.052, z, 0.006, 16);
  steel.paint(STEEL).lathe(
    frame,
    [
      [0.044, 0.19],
      [0.044, 0.85],
    ],
    24,
  );
  around(3, Math.PI / 2, (c, s) => {
    const [x, y] = [TOWER_X + 0.086 * c, TOWER_Y + 0.086 * s];
    steel.pipe(
      [
        [x, y, 0.16],
        [x, y, 0.85],
      ],
      0.007,
      8,
    );
  });
  for (let i = 0; i < 5; i += 1) steel.collar(frame, 0.043, 0.0475, 0.27 + i * 0.12, 0.006, 16);
  steel.lathe(
    frame,
    [
      [0.02, 0.94],
      [0.02, 0.965],
      [0.03, 0.965],
      [0.03, 0.975],
      [0.012, 0.975],
      [0.012, 1],
      [0, 1],
    ],
    14,
  );
}

/** Sleeve riding the tower's three guide rods; local z = 0 is its lower face. */
function buildSeparator(random: Random): BufferGeometry {
  const sleeve = new Batch(random, 0).paint(IVORY).lathe(
    IDENTITY,
    [
      [0.05, 0],
      [0.1, 0],
      [0.107, 0.008],
      [0.107, 0.03],
      [0.101, 0.035],
      [0.101, 0.055],
      [0.107, 0.06],
      [0.107, 0.085],
      [0.1, 0.093],
      [0.05, 0.093],
      [0.05, 0],
    ],
    24,
  );
  sleeve.paint(AMBER).collar(IDENTITY, 0.1, 0.1035, 0.041, 0.008, 24).paint(GRAPHITE);
  for (const z of [-0.006, 0.091]) sleeve.collar(IDENTITY, 0.05, 0.064, z, 0.008, 20);
  around(3, Math.PI / 2, (c, s) =>
    sleeve.collar(at(0.086 * c, 0.086 * s, 0), 0.006, 0.013, -0.01, 0.113, 10),
  );
  around(6, Math.PI / 6, (c, s, a) =>
    sleeve.block(at(0.105 * c, 0.105 * s, 0.0465, 0, 0, a), 0.012, 0.028, 0.07, 0.002),
  );
  return sleeve.build();
}

/** Insulated transfer lines and couplings between the machines, plus the tall trap's handwheel. */
function addProcessLines({ shell, steel, graphite }: Parts): void {
  const y = TRAP_Y;
  shell.paint(IVORY_SHADE).block(at(0.176, AXIS_Y, AXIS_Z), 0.034, 0.12, 0.13, 0.006);
  shell.pipe(
    [
      [0, AXIS_Y, 0.33],
      [0, AXIS_Y, 0.385],
      [0, 0.02, 0.385],
      [-0.075, 0.02, 0.385],
      [-0.075, 0.17, 0.385],
    ],
    0.014,
    10,
    0.03,
  );
  shell.pipe(
    [
      [-0.25, y, 0.835],
      [-0.075, y, 0.835],
      [-0.075, y, 0.79],
    ],
    0.014,
    10,
    0.03,
  );
  shell.pipe(
    [
      [0.015, y, 0.65],
      [0.14, y, 0.65],
      [0.14, y, 0.875],
      [0.22, 0.235, 0.875],
    ],
    0.014,
    10,
    0.03,
  );
  shell.pipe(
    [
      [TOWER_X, 0.15, 0.15],
      [TOWER_X, -0.025, 0.15],
    ],
    0.014,
    10,
  );
  shell.pipe(
    [
      [0.07, AXIS_Y, AXIS_Z],
      [0.2, AXIS_Y, AXIS_Z],
    ],
    0.022,
    12,
  );
  steel
    .collar(at(0, AXIS_Y, 0), 0.013, 0.024, 0.356, 0.01, 16)
    .collar(alongX(-0.165, y, 0.835), 0.013, 0.024, 0, 0.01, 16);
  steel.collar(at(TOWER_X, 0.06, 0.15, -Math.PI / 2), 0.013, 0.024, -0.005, 0.01, 16);
  for (const x of [0.085, 0.145]) steel.collar(alongX(x, AXIS_Y, AXIS_Z), 0.02, 0.034, 0, 0.01, 16);

  const [x, z] = [TRAP_XS[0], 1.008];
  steel.pipe(
    [
      [x, y, 0.97],
      [x, y, z],
    ],
    0.005,
    8,
  );
  graphite.lathe(
    at(x, y, z),
    [
      [0.007, -0.006],
      [0.007, 0.01],
      [0, 0.01],
    ],
    10,
  );
  graphite.lathe(
    at(x, y, z),
    [
      [0.028, 0],
      [0.032, -0.0035],
      [0.036, 0],
      [0.032, 0.0035],
      [0.028, 0],
    ],
    18,
  );
  graphite
    .pipe(
      [
        [x - 0.032, y, z],
        [x + 0.032, y, z],
      ],
      0.0025,
      6,
    )
    .pipe(
      [
        [x, y - 0.032, z],
        [x, y + 0.032, z],
      ],
      0.0025,
      6,
    );
}

/** Cold mist sheds from the trap skirts, sinks and spreads: it never rises like exhaust. */
function createPuff(random: Random, index: number) {
  const angle = random() * TAU;
  const spread = 0.02 + random() * 0.035;
  return {
    x: (index % 2 === 0 ? TRAP_XS[0] : TRAP_XS[1]) + 0.085 * Math.cos(angle),
    y: TRAP_Y + 0.085 * Math.sin(angle),
    driftX: spread * Math.cos(angle),
    driftY: spread * Math.sin(angle),
    top: 0.13 + random() * 0.1,
    floor: 0.02 + random() * 0.03,
    size: 0.004 + random() * 0.007,
    offset: random(),
    rate: (10 + Math.floor(random() * 8)) / VAPOR_WRAP,
  };
}

/** Builds the annex. The same seed always yields the same weathering, frost and vapour. */
export function createIonWell(seed: number): IonWell {
  const random = createRandom(seed);
  const batch = (weather: number): Batch => new Batch(random, weather);
  const parts: Parts = { shell: batch(1), steel: batch(1), graphite: batch(0.7), frost: batch(0.2) };
  addColdTrap(parts, random, TRAP_XS[0], 0.93);
  addColdTrap(parts, random, TRAP_XS[1], 0.76);
  for (const add of [
    addFrameAndGallery,
    addCompressor,
    addHeatExchanger,
    addSeparatorTower,
    addProcessLines,
  ])
    add(parts);

  const surface = (metalness: number, roughness: number): MeshStandardMaterial =>
    new MeshStandardMaterial({ vertexColors: true, metalness, roughness });
  const [painted, metal, matte, ice] = [
    surface(0.32, 0.42),
    surface(0.8, 0.36),
    surface(0.45, 0.62),
    surface(0, 0.9),
  ];
  const mist = new MeshStandardMaterial({
    color: 0xb4c2c8,
    metalness: 0,
    roughness: 1,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });

  const group = new Group();
  group.name = 'ion-well';
  const meshes: Mesh[] = [];
  const add = <T extends Mesh>(name: string, mesh: T, casts = true): T => {
    mesh.name = `ion-well-${name}`;
    mesh.castShadow = casts;
    mesh.receiveShadow = name !== 'vapor';
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };
  add('shell', new Mesh(parts.shell.build(), painted));
  add('steel', new Mesh(parts.steel.build(), metal));
  add('graphite', new Mesh(parts.graphite.build(), matte));
  add('frost', new Mesh(parts.frost.build(), ice), false);
  const rotor = add('rotor', new Mesh(buildRotor(random), metal));
  rotor.position.set(-0.17, AXIS_Y, AXIS_Z);
  const separator = add('separator', new Mesh(buildSeparator(random), painted));
  separator.position.set(TOWER_X, TOWER_Y, PARK_Z);
  const fin = batch(0).paint(STEEL).block(IDENTITY, 0.22, 0.0035, 0.24).build();
  const fins = add('fins', new InstancedMesh(fin, metal, 28));
  for (let i = 0; i < 28; i += 1)
    fins.setMatrixAt(i, at(0.31, (i < 14 ? -0.417 : -0.215) + (i % 14) * 0.0132, 0.235));
  const puffs = Array.from({ length: VAPOR_COUNT }, (_, i) => createPuff(random, i));
  const vapor = add('vapor', new InstancedMesh(new IcosahedronGeometry(1, 0), mist, VAPOR_COUNT), false);
  vapor.instanceMatrix.setUsage(DynamicDrawUsage);
  vapor.frustumCulled = false; // Its instance bounds change every frame and stay inside the module.
  vapor.raycast = () => undefined; // Mist must not intercept picking.

  let disposed = false;
  let clock = Number.NaN;
  let drive = 0;
  let spin = 0;
  let stroke = 0;
  let drift = 0;

  const writeVapor = (): void => {
    const matrices = vapor.instanceMatrix.array;
    for (let i = 0; i < VAPOR_COUNT; i += 1) {
      const puff = puffs[i];
      if (!puff) continue;
      const m = i * 16;
      const age = (puff.offset + drift * puff.rate) % 1;
      const spread = 1 - (1 - age) ** 2;
      const sway = 0.005 * Math.sin((age + puff.offset) * TAU);
      const scale = puff.size * Math.sin(age * Math.PI) * drive;
      matrices[m] = matrices[m + 5] = matrices[m + 10] = scale;
      matrices[m + 12] = puff.x + puff.driftX * spread + sway;
      matrices[m + 13] = puff.y + puff.driftY * spread - sway;
      matrices[m + 14] = puff.top + (puff.floor - puff.top) * age * age * (3 - 2 * age);
      matrices[m + 15] = 1;
    }
    vapor.instanceMatrix.needsUpdate = true;
  };

  const applyPose = (showVapor: boolean): void => {
    const e = Math.min(1, drive / 0.6);
    rotor.rotation.x = spin;
    separator.position.z = PARK_Z + TRAVEL * e * e * (3 - 2 * e) * 0.5 * (1 - Math.cos(stroke));
    vapor.visible = showVapor && drive > 0;
    if (vapor.visible) writeVapor();
  };

  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const target = Number.isFinite(activity) ? clamp(activity, 0, 1) : 0;
    const first = Number.isNaN(clock);
    const now = Number.isFinite(seconds) ? seconds : clock;
    // A clock that runs backwards only rebases time; the pose never rewinds.
    const elapsed = first ? 0 : clamp(now - clock, 0, MAX_STEP);
    clock = now;
    if (first || reduced) drive = target;
    if (reduced) {
      spin = 0;
      stroke = Math.PI / 2; // Mid-stroke: the sleeve's height still tells the activity level.
      applyPose(false);
      return;
    }
    // Closed-form first-order response: any subdivision of an interval gives the same result.
    const decay = Math.exp(-elapsed / SETTLE);
    const advance = target * elapsed + (drive - target) * SETTLE * (1 - decay);
    drive = target + (drive - target) * decay;
    spin = (spin + SPIN_RATE * advance) % TAU;
    stroke = (stroke + STROKE_RATE * advance) % TAU;
    drift = (drift + advance) % VAPOR_WRAP;
    if (target === 0 && drive < PARKED_BELOW) drive = stroke = 0;
    applyPose(true);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.remove(...meshes);
    fins.dispose();
    vapor.dispose();
    for (const mesh of meshes) mesh.geometry.dispose();
    for (const material of [painted, metal, matte, ice, mist]) material.dispose();
  };

  applyPose(false);
  return { group, tick, dispose };
}
