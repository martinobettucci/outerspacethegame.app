/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Deuterium loop: a magnetic confinement annex, built as real geometry.
 *
 * Axes and units (local to `group`): Z is up, the ground is z = 0, the footprint
 * stays inside x, y in [-0.5, 0.5] and the height below 1.05. The ring circles the
 * Z axis; service ports sit on the diagonals, supply cabinets on the X and Y axes.
 *
 * Integration: add `group` under any parent, then call `tick` once per frame.
 *  - seconds:  absolute elapsed time. A clock that jumps back holds the machine.
 *  - activity: 0 parked, 1 nominal. Drives pace, travel and light together.
 *  - reduced:  true gives one still rest pose; only brightness follows activity.
 * The host supplies lights and, for the metals, ideally `scene.environment`.
 *
 * Ownership: every geometry, material and texture is created once and belongs to
 * the returned object. `dispose` frees exactly those and detaches the module's own
 * meshes; the host's scene, and anything the host added to `group`, are untouched.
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
  MathUtils,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three';

export interface DeuteriumLoop {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Point = readonly [number, number];
type Phase = readonly [number, number, number];
/** A cross-section plane: a profile point (p, q) lands on o + u * p + v * q. */
interface Frame {
  readonly o: Vector3;
  readonly u: Vector3;
  readonly v: Vector3;
}

const TAU = Math.PI * 2;
const COILS = 8;
const PORTS = 4;
/** Major radius and centre height of the plasma channel. */
const RING = 0.3;
const RING_Z = 0.46;
/** Radius of the port sealing face, height of its axis, duct length, hinge offset. */
const PORT_FACE = 0.56;
const PORT_Z = RING_Z - 0.02;
const DUCT = 0.185;
const HINGE = 0.048;
/** Radius and height at which each field probe leaves its coil yoke. */
const YOKE_R = RING - 0.036;
const YOKE_TOP = RING_Z + 0.183;
/** Machine time, in seconds at full activity, after which every motion repeats. */
const CYCLE = 240;
const FILAMENT_TURNS = 5;
const SWEEP_PERIOD = 40;
const SERVICE_SLOT = 12;
const HATCH_TRAVEL = 1.25;
const PROBE_TRAVEL = 0.018;
const PROBE_REACH = 0.3;
/** Time constant, in seconds, with which the plant follows an activity change. */
const RESPONSE = 1.6;
/** Cosine above which neighbouring profile edges shade smoothly (about 45 degrees). */
const CREASE = 0.7;
const WEAR = 0.16;
const SIGNS = [-1, 1] as const;

const OFF_WHITE = new Color(0xd9d7cf);
const PANEL = new Color(0xc3c2bb);
const STEEL = new Color(0x9b9d9c);
const DARK_STEEL = new Color(0x707476);
const GRAPHITE = new Color(0x2d2f32);
const AMBER = new Color(0xc48a24);
const CERAMIC = new Color(0xe8e2d5);
const LENS = new Color(0x39424a);
const FILAMENT = new Color(0x8d95a3);
const [P, N, E, F] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const;

function pick<T>(list: readonly T[], index: number): T {
  const value = list[index];
  if (value === undefined) throw new RangeError(`No element at ${index}`);
  return value;
}

/** Mulberry32: small and deterministic. A non-finite seed counts as 0. */
function randomFrom(seed: number): () => number {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Collects many solids sharing one surface into a single indexed geometry. */
class Mold {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly uv: number[] = [];
  private readonly index: number[] = [];
  private readonly phase: Phase;

  constructor(phase: Phase) {
    this.phase = phase;
  }

  /** Sweeps a profile, counter-clockwise in (p, q), along a rail of frames. */
  sweep(
    m: Matrix4,
    tint: Color,
    profile: readonly Point[],
    rail: readonly Frame[],
    closed = false,
    along = false,
  ): this {
    const count = profile.length;
    const edges = closed ? count : count - 1;
    const facing = Array.from({ length: edges }, (_, i): Point => {
      const [p0, q0] = pick(profile, i);
      const [p1, q1] = pick(profile, (i + 1) % count);
      const length = Math.hypot(p1 - p0, q1 - q0) || 1;
      return [(q1 - q0) / length, (p0 - p1) / length];
    });
    // The normal where edge i meets edge j: shared across a curve, split at a corner.
    const meet = (i: number, j: number): Point => {
      const own = pick(facing, i);
      if (!closed && (j < 0 || j >= edges)) return own;
      const other = pick(facing, (j + edges) % edges);
      return own[0] * other[0] + own[1] * other[1] > CREASE ? [own[0] + other[0], own[1] + other[1]] : own;
    };
    const [at, out] = [new Vector3(), new Vector3()];
    for (let i = 0; i < edges; i += 1) {
      const ends = [
        [pick(profile, i), meet(i, i - 1)],
        [pick(profile, (i + 1) % count), meet(i, i + 1)],
      ] as const;
      rail.forEach(({ o, u, v }, k) => {
        const first = this.position.length / 3;
        for (const [[p, q], [np, nq]] of ends) {
          at.copy(o).addScaledVector(u, p).addScaledVector(v, q);
          out.set(0, 0, 0).addScaledVector(u, np).addScaledVector(v, nq);
          this.vertex(m, tint, at, out, along ? k / (rail.length - 1) : undefined);
        }
        if (k === 0) return;
        this.triangle(first - 2, first - 1, first + 1);
        this.triangle(first - 2, first + 1, first);
      });
    }
    return this;
  }

  /** An upright cylinder with a top cap; its base is always set into a solid. */
  rod(m: Matrix4, tint: Color, radius: number, from: number, to: number, sides: number): this {
    return this.sweep(
      m,
      tint,
      [
        [radius, from],
        [radius, to],
        [0, to],
      ],
      ringRail(sides),
    );
  }

  /** A box centred on the matrix origin, with chamfered edges if bevel > 0. */
  box(m: Matrix4, tint: Color, x: number, y: number, z: number, bevel = 0): this {
    const half = [x / 2, y / 2, z / 2];
    for (let a = 0; a < 3; a += 1) {
      const b = (a + 1) % 3;
      // The corner with the given signs on axes a, a + 1, a + 2, as seen on one face.
      const corner = (face: number, ...signs: readonly number[]): Vector3 =>
        signs.reduce((point, sign, k) => {
          const axis = (a + k) % 3;
          return point.setComponent(axis, sign * (pick(half, axis) - (axis === face ? 0 : bevel)));
        }, new Vector3());
      for (const s of SIGNS) {
        this.facet(m, tint, [
          corner(a, s, -1, -1),
          corner(a, s, 1, -1),
          corner(a, s, 1, 1),
          corner(a, s, -1, 1),
        ]);
        for (const t of SIGNS) {
          this.facet(m, tint, [
            corner(a, s, t, -1),
            corner(a, s, t, 1),
            corner(b, s, t, 1),
            corner(b, s, t, -1),
          ]);
          if (a === 0)
            for (const r of SIGNS)
              this.facet(m, tint, [corner(0, s, t, r), corner(1, s, t, r), corner(2, s, t, r)]);
        }
      }
    }
    return this;
  }

  bake(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    geometry.computeBoundingSphere();
    return geometry;
  }

  /** One flat face of a convex solid that surrounds its local origin. */
  private facet(m: Matrix4, tint: Color, points: readonly Vector3[]): void {
    const origin = pick(points, 0);
    const out = pick(points, 1).clone().sub(origin).cross(pick(points, 2).clone().sub(origin));
    if (out.lengthSq() < 1e-20) return;
    if (out.dot(origin) < 0) out.negate();
    const ids = points.map((point) => this.vertex(m, tint, point, out));
    for (let i = 1; i < ids.length - 1; i += 1)
      this.triangle(pick(ids, 0), pick(ids, i), pick(ids, i + 1));
  }

  private vertex(m: Matrix4, tint: Color, point: Vector3, out: Vector3, along?: number): number {
    const { x, y, z } = P.copy(point).applyMatrix4(m);
    const [a, b, c] = this.phase;
    const shade =
      1 - WEAR * (0.5 + 0.5 * Math.sin(23 * x + a) * Math.sin(19 * y + b) * Math.sin(29 * z + c));
    N.copy(out).transformDirection(m);
    this.position.push(x, y, z);
    this.normal.push(N.x, N.y, N.z);
    this.color.push(tint.r * shade, tint.g * shade, tint.b * shade);
    // An oblique projection keeps the grain continuous over every merged part.
    if (along === undefined) this.uv.push((x - 0.8 * y) * 4, (z + 0.45 * x + 0.3 * y) * 4);
    else this.uv.push(along, 0.5);
    return this.position.length / 3 - 1;
  }

  /** Winds each triangle to agree with its normals, and drops collapsed ones. */
  private triangle(a: number, b: number, c: number): void {
    P.fromArray(this.position, a * 3);
    E.fromArray(this.position, b * 3).sub(P);
    E.cross(F.fromArray(this.position, c * 3).sub(P));
    if (E.lengthSq() < 1e-20) return;
    N.fromArray(this.normal, a * 3)
      .add(F.fromArray(this.normal, b * 3))
      .add(P.fromArray(this.normal, c * 3));
    if (E.dot(N) < 0) this.index.push(a, c, b);
    else this.index.push(a, b, c);
  }
}

const around = <T>(steps: number, make: (angle: number) => T): T[] =>
  Array.from({ length: steps + 1 }, (_, k) => make((k / steps) * TAU));
const ringRail = (sides: number): Frame[] =>
  around(sides, (angle) => ({
    o: new Vector3(),
    u: new Vector3(Math.cos(angle), Math.sin(angle), 0),
    v: new Vector3(0, 0, 1),
  }));
const uprightFrame = (x: number, z: number, dx: number, dz: number): Frame => ({
  o: new Vector3(x, 0, z),
  u: new Vector3(dx, 0, dz).normalize(),
  v: new Vector3(0, 1, 0),
});

/** An upright D: near-straight inner leg, round outer leg, as field coils are. */
const coilRail = (steps: number): Frame[] =>
  around(steps, (t) => {
    const bent = t + 0.3 * Math.sin(t);
    const slope = 0.122 * Math.sin(bent) * (1 + 0.3 * Math.cos(t));
    return uprightFrame(0.122 * Math.cos(bent), 0.15 * Math.sin(t), 0.15 * Math.cos(t), slope);
  });

/** Coolant line: up from a cabinet, a quarter bend, then into the vessel wall. */
function pipeRail(): Frame[] {
  const bend = [0, 1, 2, 3, 4].map((k) => {
    const [dx, dz] = [Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)];
    return uprightFrame(0.4 + 0.04 * dx, 0.42 + 0.04 * dz, dx, dz);
  });
  return [uprightFrame(0.44, 0.19, 1, 0), ...bend, uprightFrame(0.385, RING_Z, 0, 1)];
}

/** A closed, twisted helix in the channel. Turning it about Z reads as a slow screw. */
function filamentRail(steps: number, wobble: number, lead: number): Frame[] {
  const point = (angle: number): Vector3 => {
    const spread = 0.026 + 0.005 * Math.sin(3 * angle + wobble);
    const radius = RING + spread * Math.cos(5 * angle + lead);
    return new Vector3(
      radius * Math.cos(angle),
      radius * Math.sin(angle),
      RING_Z + spread * Math.sin(5 * angle + lead),
    );
  };
  return around(steps, (angle) => {
    const tangent = point(angle + 1e-3)
      .sub(point(angle - 1e-3))
      .normalize();
    const side = new Vector3(Math.cos(angle), Math.sin(angle), 0);
    side
      .addScaledVector(tangent, -side.dot(tangent))
      .normalize()
      .applyAxisAngle(tangent, 7 * angle);
    return { o: point(angle), u: side, v: tangent.cross(side) };
  });
}

/** Profile points along an arc, in degrees; `circle` is the closed equivalent. */
const arc = (radius: number, from: number, to: number, steps: number, x = 0, y = 0): Point[] =>
  Array.from({ length: steps + 1 }, (_, k): Point => {
    const angle = MathUtils.degToRad(from + ((to - from) * k) / steps);
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  });
const circle = (radius: number, sides: number, x = 0, y = 0): Point[] =>
  arc(radius, 0, 360, sides, x, y).slice(0, sides);
const shift = (x: number, y: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, y, z);
const place = (angle: number, x: number, y: number, z: number): Matrix4 =>
  new Matrix4().makeRotationZ(angle).multiply(shift(x, y, z));
/** Turns a part modelled along +Z so that it points along +X, away from the ring. */
const outward = (m: Matrix4): Matrix4 => m.multiply(new Matrix4().makeRotationY(Math.PI / 2));
const coilAngle = (i: number): number => ((i + 0.5) / COILS) * TAU;
const portAngle = (i: number): number => ((i + 0.5) / PORTS) * TAU;

type Molds = Readonly<Record<'shell' | 'steel' | 'matte' | 'ceramic', Mold>>;

function buildCore({ shell, steel, matte }: Molds): void {
  const home = new Matrix4();
  const wide = ringRail(48);
  steel.sweep(home, STEEL, arc(0.092, 160, 380, 8, RING, RING_Z), wide);
  matte.sweep(home, GRAPHITE, arc(0.08, 380, 160, 6, RING, RING_Z), wide);
  for (const side of SIGNS) {
    const [r, z] = [RING + side * 0.0808, RING_Z + 0.0294];
    shell.sweep(
      home,
      PANEL,
      [
        [r + 0.012, z - 0.006],
        [r + 0.012, z + 0.006],
        [r - 0.012, z + 0.006],
        [r - 0.012, z - 0.006],
      ],
      wide,
    );
  }
  steel.sweep(
    home,
    DARK_STEEL,
    [
      [0.325, 0.268],
      [0.325, 0.302],
      [0.245, 0.302],
      [0.245, 0.268],
    ],
    wide,
  );

  const ring = ringRail(24);
  const winding = [0.34, 0.45, 0.56].flatMap((z): Point[] => [
    [0.092, z],
    [0.08, z + 0.01],
    [0.092, z + 0.02],
  ]);
  steel.sweep(
    home,
    DARK_STEEL,
    [
      [0.135, 0],
      [0.135, 0.02],
      [0.105, 0.035],
    ],
    ring,
  );
  shell.sweep(
    home,
    PANEL,
    [
      [0.108, 0.03],
      [0.108, 0.22],
      [0.098, 0.235],
      [0.07, 0.235],
    ],
    ring,
  );
  matte.sweep(home, GRAPHITE, [[0.092, 0.23], ...winding, [0.092, 0.612]], ring);
  shell.sweep(
    home,
    OFF_WHITE,
    [
      [0.07, 0.595],
      [0.118, 0.61],
      [0.118, 0.655],
      [0.1, 0.672],
      [0.04, 0.672],
    ],
    ring,
  );
  steel.sweep(
    home,
    STEEL,
    [
      [0.05, 0.67],
      [0.05, 0.8],
    ],
    ring,
  );
  shell.sweep(
    home,
    OFF_WHITE,
    [
      [0.045, 0.79],
      [0.082, 0.805],
      [0.082, 0.93],
      [0.066, 0.958],
      [0.03, 0.97],
      [0, 0.972],
    ],
    ring,
  );
  matte.sweep(
    home,
    AMBER,
    [
      [0.081, 0.855],
      [0.0835, 0.855],
      [0.0835, 0.863],
      [0.081, 0.863],
    ],
    ring,
  );
  steel.rod(home, DARK_STEEL, 0.014, 0.965, 1.03, 10);
  for (let i = 0; i < 3; i += 1)
    steel.rod(place(0.4 + (i / 3) * TAU, 0.047, 0, 0), STEEL, 0.008, 0.95, 0.992, 8);
}

function buildCoil({ shell, steel, matte, ceramic }: Molds, a: number, rail: readonly Frame[]): void {
  const coil = place(a, RING, 0, RING_Z);
  const foot = place(a, 0.285, 0, 0);
  shell.sweep(
    coil,
    OFF_WHITE,
    [
      [-0.016, 0.015],
      [0.016, 0.015],
      [0.016, 0.023],
      [-0.016, 0.023],
    ],
    rail,
    true,
  );
  shell.sweep(
    coil,
    OFF_WHITE,
    [
      [-0.016, -0.023],
      [0.016, -0.023],
      [0.016, -0.015],
      [-0.016, -0.015],
    ],
    rail,
    true,
  );
  matte.sweep(
    coil,
    GRAPHITE,
    [
      [0.012, -0.015],
      [0.012, -0.004],
      [0.007, 0],
      [0.012, 0.004],
      [0.012, 0.015],
    ],
    rail,
  );
  matte.sweep(
    coil,
    GRAPHITE,
    [
      [-0.012, 0.015],
      [-0.012, -0.015],
    ],
    rail,
  );
  steel.box(place(a, YOKE_R, 0, RING_Z + 0.172), STEEL, 0.06, 0.056, 0.022, 0.005);
  steel.box(place(a, RING + 0.14, 0, RING_Z), STEEL, 0.024, 0.056, 0.07, 0.005);
  for (const s of SIGNS) {
    steel.rod(place(a, YOKE_R + s * 0.02, s * 0.016, YOKE_TOP), DARK_STEEL, 0.005, -0.002, 0.006, 6);
    ceramic.box(place(a, RING + s * 0.099, 0, RING_Z), CERAMIC, 0.022, 0.03, 0.03, 0.004);
  }
  ceramic.box(place(a, RING, 0, RING_Z - 0.111), CERAMIC, 0.03, 0.03, 0.044);
  steel.box(place(a, 0.285, 0, 0.009), DARK_STEEL, 0.08, 0.07, 0.018, 0.004);
  steel.rod(foot, STEEL, 0.015, 0.012, 0.195, 10);
  ceramic.sweep(
    foot,
    CERAMIC,
    [
      [0.017, 0.19],
      [0.028, 0.2],
      [0.018, 0.212],
      [0.028, 0.224],
      [0.018, 0.236],
      [0.028, 0.248],
      [0.018, 0.26],
      [0.018, 0.27],
    ],
    ringRail(10),
  );
}

/** Supply cabinet, coolant line and vessel clamp on one of the main axes. */
function buildSupply({ shell, steel, matte }: Molds, a: number): void {
  const clamp = arc(1, 162, 378, 10).map(([x, z]) => uprightFrame(0, 0, x, z));
  shell.box(place(a, 0.425, 0, 0.1), OFF_WHITE, 0.11, 0.15, 0.2, 0.01);
  for (let k = 0; k < 4; k += 1)
    matte.box(place(a, 0.48, 0, 0.05 + k * 0.025), GRAPHITE, 0.006, 0.1, 0.008);
  matte.box(place(a, 0.425, 0, 0.165), AMBER, 0.113, 0.153, 0.006);
  steel.rod(place(a, 0.44, 0, 0), DARK_STEEL, 0.022, 0.195, 0.212, 10);
  steel.sweep(place(a, 0, 0, 0), STEEL, circle(0.014, 8), pipeRail(), true);
  steel.sweep(
    place(a, RING, 0, RING_Z),
    DARK_STEEL,
    [
      [0.088, -0.007],
      [0.102, -0.007],
      [0.102, 0.007],
      [0.088, 0.007],
    ],
    clamp,
  );
}

/** Maintenance duct, bolted sealing flange and its support, without the hatch. */
function buildPort({ shell, steel, matte }: Molds, a: number): void {
  const bore = ringRail(16);
  const port = outward(place(a, PORT_FACE - DUCT, 0, PORT_Z));
  steel.sweep(
    port,
    STEEL,
    [
      [0.04, 0],
      [0.04, DUCT - 0.02],
    ],
    bore,
  );
  shell.sweep(
    port,
    OFF_WHITE,
    [
      [0.04, DUCT - 0.02],
      [0.056, DUCT - 0.02],
      [0.056, DUCT],
      [0.034, DUCT],
      [0.034, DUCT - 0.04],
    ],
    bore,
  );
  matte.sweep(
    port,
    GRAPHITE,
    [
      [0.034, DUCT - 0.035],
      [0, DUCT - 0.035],
    ],
    bore,
  );
  matte.sweep(
    port,
    AMBER,
    [
      [0.0572, DUCT - 0.014],
      [0.0572, DUCT - 0.008],
    ],
    bore,
  );
  for (const [x, y] of arc(0.049, 30, 330, 5))
    steel.rod(port.clone().multiply(shift(x, y, DUCT)), DARK_STEEL, 0.0035, -0.002, 0.004, 6);
  steel.rod(place(a, 0.5, 0, 0), STEEL, 0.012, 0.012, 0.405, 8);
  steel.box(place(a, 0.5, 0, 0.009), DARK_STEEL, 0.07, 0.07, 0.018, 0.004);
}

/** The rotating diagnostic boom, its two scan heads and their recessed lenses. */
function buildBoom(boom: Mold, lens: Mold): void {
  boom.sweep(
    new Matrix4(),
    OFF_WHITE,
    [
      [0.052, 0.69],
      [0.068, 0.69],
      [0.068, 0.745],
      [0.06, 0.755],
      [0.052, 0.755],
    ],
    ringRail(20),
  );
  for (const a of [0, Math.PI]) {
    boom.box(place(a, 0.1625, 0, 0.722), PANEL, 0.215, 0.03, 0.022, 0.005);
    boom.box(place(a, 0.16, 0, 0.736), GRAPHITE, 0.19, 0.008, 0.008);
    boom.box(place(a, 0.3, 0, 0.725), OFF_WHITE, 0.07, 0.05, 0.045, 0.008);
    boom.box(place(a, 0.283, 0, 0.725), AMBER, 0.008, 0.0525, 0.0475);
    for (const y of [-0.014, 0, 0.014])
      boom.box(place(a, 0.306, y, 0.751), DARK_STEEL, 0.036, 0.005, 0.01);
    lens.box(place(a, 0.3355, 0, 0.725), LENS, 0.004, 0.03, 0.012);
    for (const s of SIGNS) lens.box(place(a, 0.306, s * 0.0255, 0.725), LENS, 0.03, 0.004, 0.01);
    lens.box(place(a, 0.3, 0, 0.702), LENS, 0.036, 0.02, 0.004);
  }
}

/** A hatch hanging from its hinge line, which is the local Y axis. */
const buildHatch = (hatch: Mold): Mold =>
  hatch
    .sweep(
      outward(shift(0, 0, -HINGE)),
      PANEL,
      [
        [0, 0],
        [0.042, 0],
        [0.042, 0.009],
        [0.036, 0.014],
        [0.016, 0.014],
        [0.012, 0.018],
        [0, 0.018],
      ],
      ringRail(16),
    )
    .box(shift(0.006, 0, 0), DARK_STEEL, 0.012, 0.034, 0.012, 0.003)
    .box(shift(0.013, 0, -0.02), DARK_STEEL, 0.006, 0.016, 0.03);

function dataTexture(
  width: number,
  height: number,
  texel: (cell: number, channel: number) => number,
): DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i += 1) data[i] = i % 4 === 3 ? 255 : Math.round(texel(i >> 2, i % 4));
  const texture = new DataTexture(data, width, height);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createDeuteriumLoop(seed: number): DeuteriumLoop {
  const random = randomFrom(seed);
  const phase: Phase = [random() * TAU, random() * TAU, random() * TAU];
  const [wobble, lead] = [random() * TAU, random() * TAU];
  const firstPort = Math.floor(random() * PORTS);
  const direction = random() < 0.5 ? -1 : 1;
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };

  const mold = (): Mold => new Mold(phase);
  const molds: Molds = { shell: mold(), steel: mold(), matte: mold(), ceramic: mold() };
  const [boomMold, lensMold, home, coil] = [mold(), mold(), new Matrix4(), coilRail(22)];
  buildCore(molds);
  for (let i = 0; i < COILS; i += 1) buildCoil(molds, coilAngle(i), coil);
  for (let i = 0; i < PORTS; i += 1) {
    buildSupply(molds, (i / PORTS) * TAU);
    buildPort(molds, portAngle(i));
  }
  buildBoom(boomMold, lensMold);
  const probeMold = mold().sweep(
    home,
    STEEL,
    [
      [0.007, -0.02],
      [0.007, 0.016],
      [0.011, 0.018],
      [0.011, 0.026],
      [0.004, 0.03],
      [0, 0.03],
    ],
    ringRail(8),
  );
  const filamentMold = mold().sweep(
    home,
    FILAMENT,
    circle(0.0095, 3),
    filamentRail(160, wobble, lead),
    true,
    true,
  );
  const plasmaMold = mold().sweep(home, OFF_WHITE, circle(0.046, 8, RING, RING_Z), ringRail(48), true);

  const grain = own(
    dataTexture(
      32,
      32,
      (cell) =>
        226 +
        14 * Math.sin((TAU * (3 * (cell % 32) + 2 * (cell >> 5))) / 32 + wobble) +
        14 * (random() - 0.5),
    ),
  );
  grain.minFilter = LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  // A full but muted hue loop, so the filament disperses light without glowing.
  const spectrum = own(
    dataTexture(64, 1, (cell, channel) => 128 + 52 * Math.cos(TAU * (cell / 64 + channel / 3) + lead)),
  );
  spectrum.colorSpace = SRGBColorSpace;

  const surface = (
    metalness: number,
    roughness: number,
    roughnessMap: DataTexture | null = grain,
  ): MeshStandardMaterial =>
    own(new MeshStandardMaterial({ vertexColors: true, metalness, roughness, roughnessMap }));
  const shellMaterial = surface(0.32, 0.5);
  const lensMaterial = surface(0.1, 0.2, null);
  lensMaterial.emissive.set(0xb4c4c2);
  const plasmaMaterial = own(
    new MeshStandardMaterial({
      color: 0xa3b2be,
      emissive: 0x6d84a0,
      metalness: 0,
      roughness: 0.3,
      transparent: true,
      depthWrite: false,
    }),
  );
  const filamentMaterial = own(
    new MeshPhysicalMaterial({
      vertexColors: true,
      emissive: 0xffffff,
      emissiveMap: spectrum,
      metalness: 0.1,
      roughness: 0.26,
      iridescence: 0.6,
      iridescenceIOR: 1.4,
      iridescenceThicknessRange: [120, 380],
    }),
  );

  const finish = <T extends Mesh>(mesh: T, name: string, solid: boolean): T => {
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = solid;
    return mesh;
  };
  const single = (name: string, source: Mold, material: MeshStandardMaterial, solid = true): Mesh =>
    finish(new Mesh(own(source.bake()), material), name, solid);
  // Instanced parts get their own materials, so no shader variant flips every frame.
  const several = (
    name: string,
    source: Mold,
    material: MeshStandardMaterial,
    count: number,
  ): InstancedMesh => {
    const mesh = finish(own(new InstancedMesh(own(source.bake()), material, count)), name, true);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false; // Cached instance bounds would go stale as parts move.
    return mesh;
  };
  const boom = single('boom', boomMold, shellMaterial).add(single('lens', lensMold, lensMaterial, false));
  const filament = single('filament', filamentMold, filamentMaterial, false);
  const hatches = several('hatches', buildHatch(mold()), surface(0.32, 0.5), PORTS);
  const probes = several('probes', probeMold, surface(0.78, 0.46), COILS);
  const parts = [
    single('shell', molds.shell, shellMaterial),
    single('steel', molds.steel, surface(0.78, 0.52)),
    single('matte', molds.matte, surface(0.15, 0.76)),
    single('ceramic', molds.ceramic, surface(0, 0.34, null)),
    single('plasma', plasmaMold, plasmaMaterial, false),
    boom,
    filament,
    hatches,
    probes,
  ];
  const group = new Group().add(...parts);
  group.name = 'deuterium-loop';

  const hinges = Array.from({ length: PORTS }, (_, i) =>
    place(portAngle(i), PORT_FACE + 0.002, 0, PORT_Z + HINGE),
  );
  const seats = Array.from({ length: COILS }, (_, i) => place(coilAngle(i), YOKE_R, 0, YOKE_TOP));
  const [posed, travel] = [new Matrix4(), new Matrix4()];
  /** Last value written per instance, so a still machine uploads nothing. */
  const shown = new Float64Array(PORTS + COILS).fill(Number.NaN);
  let [last, level, cycle] = [0, 0, 0];
  let [started, disposed] = [false, false];

  /** The whole visible state is a function of machine time and power level. */
  const pose = (): void => {
    filament.rotation.z = (TAU * FILAMENT_TURNS * cycle) / CYCLE;
    spectrum.offset.x = (2 * cycle) / CYCLE;
    filamentMaterial.emissiveIntensity = level;
    plasmaMaterial.emissiveIntensity = 0.25 * level;
    plasmaMaterial.opacity = 0.06 + 0.09 * level;
    lensMaterial.emissiveIntensity = 0.7 * level;
    const reach = MathUtils.smoothstep(level, 0, 0.35);
    const yaw = reach * (Math.PI / 2) * Math.sin((TAU * cycle) / SWEEP_PERIOD);
    boom.rotation.z = yaw;

    // One port is serviced at a time: open, hold, close, then the next one.
    const slot = Math.floor(cycle / SERVICE_SLOT) % PORTS;
    const u = (cycle % SERVICE_SLOT) / SERVICE_SLOT;
    const swing =
      reach *
      HATCH_TRAVEL *
      MathUtils.smoothstep(u, 0.08, 0.28) *
      (1 - MathUtils.smoothstep(u, 0.68, 0.92));
    for (let i = 0; i < PORTS; i += 1) {
      const open = MathUtils.euclideanModulo((i - firstPort) * direction, PORTS) === slot ? swing : 0;
      if (open === shown[i]) continue;
      shown[i] = open;
      hatches.setMatrixAt(i, posed.multiplyMatrices(pick(hinges, i), travel.makeRotationY(-open)));
      hatches.instanceMatrix.needsUpdate = true;
    }
    // Each coil raises its field probe while either opposed scan head is overhead.
    for (let i = 0; i < COILS; i += 1) {
      const gap = MathUtils.euclideanModulo(yaw - coilAngle(i) + Math.PI / 2, Math.PI) - Math.PI / 2;
      const near = Math.max(0, 1 - (gap / PROBE_REACH) ** 2);
      const lift = reach * PROBE_TRAVEL * near * near;
      if (lift === shown[PORTS + i]) continue;
      shown[PORTS + i] = lift;
      probes.setMatrixAt(i, posed.multiplyMatrices(pick(seats, i), travel.makeTranslation(0, 0, lift)));
      probes.instanceMatrix.needsUpdate = true;
    }
  };
  pose();

  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const now = Number.isFinite(seconds) ? Math.max(0, seconds) : last;
      const target = Number.isFinite(activity) ? MathUtils.clamp(activity, 0, 1) : 0;
      const elapsed = Math.max(0, now - last);
      last = now;
      if (reduced || !started) level = target;
      started = true;
      // Exact integral of the exponential response: any frame rate, same pose.
      const settled = -Math.expm1(-elapsed / RESPONSE);
      // Reduced motion rests at zero, so motion later resumes without a jump.
      cycle = reduced ? 0 : (cycle + target * elapsed + (level - target) * RESPONSE * settled) % CYCLE;
      level += (target - level) * settled;
      if (Math.abs(target - level) < 1e-4) level = target;
      pose();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.remove(...parts);
      for (const resource of owned) resource.dispose();
    },
  };
}
