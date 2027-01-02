/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Microwave field: a communications-exchange annex built from real geometry.
 *
 * Axes: local to `group`, X right, Y depth, Z up, ground at z = 0. The low test range faces -Y, the towers stand
 * towards +Y. Everything stays inside [-0.5, 0.5]² and below z = 1.05.
 * Inputs: `tick(seconds, activity, reduced)` takes absolute elapsed seconds, activity 0..1 and the motion preference.
 * Activity sets shaft speed and lamp level; at 0 the shaft coasts to a quarter-turn detent within PARK_LIMIT seconds.
 * `reduced` holds the mechanism exactly where it is while the lamps report activity as a steady level.
 * Motion: one virtual driveshaft turns fixtures and beads through whole-number ratios, integrated in closed form, so
 * the pose does not depend on frame rate. Towers and horns never move.
 * Ownership: the caller owns parent, lights, environment map and renderer. This module owns its meshes, geometries
 * and materials; `dispose()` frees them once and leaves `group` attached but empty.
 */
import {
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Sphere,
  Vector3,
} from 'three';

export interface MicrowaveField {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type P3 = readonly [number, number, number];
/** Half-width, half-depth, height, corner cut. A zero-sized ring closes the solid. */
type Ring = readonly [number, number, number, number];
/** Radius and height pairs, ordered underside, outside, top so that faces point outwards. */
type Profile = readonly (readonly [number, number])[];

const ENAMEL = 0xdedbd2,
  AMBER = 0xd98b1f,
  STEEL = 0x9a9d9f,
  GRAPHITE = 0x34373b,
  COPPER = 0xb9703f,
  LENS = 0x8fd6c4;
const TAU = Math.PI * 2;
const FULL_SPEED = 0.06; // shaft turns per second at activity 1
const SPIN_UP = 0.9; // seconds, time constant of the drive
const LAMP_LAG = 0.5; // seconds, time constant of the lamps
const DETENTS = 4; // parking positions per shaft turn
const PARK_LEAD = 0.6; // seconds of travel kept in hand before a detent is accepted
const PARK_LIMIT = 6; // seconds, longest run-down
const MAX_STEP = 3600; // seconds, bounds a corrupt or very stale clock
const BEAD_LAPS = 3; // waveguide descents per shaft turn; must stay a whole number
const TRAIN = 3; // beads per train, two trains per waveguide
const GUIDE = 0.018; // waveguide section
const RUN = 0.045; // centreline height of the ground runs
const BOLT: Profile = [
  [0.0032, 0],
  [0.0032, 0.003],
  [0, 0.003],
];
const ROOT = new Matrix4();
const SIDES = [-1, 1] as const;
/** Each tower leg with the next one round, which together bound one lattice face. */
const FACES = [
  [1, 1, -1, 1],
  [-1, 1, -1, -1],
  [-1, -1, 1, -1],
  [1, -1, 1, 1],
] as const;

const wrap = (turns: number): number => turns - Math.floor(turns);
const gap = (a: P3, b: P3): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const blend = (a: P3, b: P3, t: number): P3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

function seededRandom(seed: number): () => number {
  const safe = Number.isFinite(seed) ? seed : 0;
  let state = (Math.floor(safe) ^ Math.floor(wrap(safe) * 4294967296)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rectangular outline with cut corners, counter-clockwise seen from +Z. */
function outline([w, h, z, c]: Ring): Vector3[] {
  return [
    new Vector3(w, c - h, z),
    new Vector3(w, h - c, z),
    new Vector3(w - c, h, z),
    new Vector3(c - w, h, z),
    new Vector3(-w, h - c, z),
    new Vector3(-w, c - h, z),
    new Vector3(c - w, -h, z),
    new Vector3(w - c, -h, z),
  ];
}

/** Collects every part sharing one finish, so that finish costs a single draw call. */
class Surface {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];
  private readonly ink = new Color();
  private readonly paint: number;
  private readonly random: () => number;

  constructor(paint: number, random: () => number) {
    this.paint = paint;
    this.random = random;
  }

  /** Skins consecutive rings with flat-shaded panels. */
  loft(m: Matrix4, rings: readonly Ring[], paint = this.paint): void {
    this.dip(paint);
    rings.forEach((ring, r) => {
      const below = rings[r - 1];
      if (!below) return;
      const lower = outline(below),
        upper = outline(ring);
      for (let i = 0; i < 8; i += 1) {
        const a = lower[i],
          b = lower[(i + 1) % 8],
          c = upper[(i + 1) % 8],
          d = upper[i];
        if (a && b && c && d) this.panel(m, a, b, c, d);
      }
    });
  }

  /** Revolves a profile around Z: smooth around the axis, crisp along it. */
  lathe(m: Matrix4, profile: Profile, sides: number, paint = this.paint): void {
    this.dip(paint);
    profile.forEach(([r1, z1], p) => {
      const before = profile[p - 1];
      if (!before) return;
      const [r0, z0] = before;
      const length = Math.hypot(r1 - r0, z1 - z0),
        nr = (z1 - z0) / length,
        nz = (r0 - r1) / length;
      let low = 0,
        high = 0;
      for (let i = 0; i <= sides; i += 1) {
        const c = Math.cos((i / sides) * TAU),
          s = Math.sin((i / sides) * TAU);
        const a = this.vertex(m, r0 * c, r0 * s, z0, nr * c, nr * s, nz);
        const b = this.vertex(m, r1 * c, r1 * s, z1, nr * c, nr * s, nz);
        if (i > 0 && r0 > 0) this.index.push(low, a, b);
        if (i > 0 && r1 > 0) this.index.push(low, b, high);
        low = a;
        high = b;
      }
    });
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    geometry.setIndex(this.index);
    geometry.computeBoundingSphere();
    return geometry;
  }

  /** Slight tonal difference between neighbouring parts, as separately finished metal has. */
  private dip(paint: number): void {
    this.ink.setHex(paint).multiplyScalar(1 - this.random() * 0.08);
  }

  private vertex(m: Matrix4, x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    const p = new Vector3(x, y, z).applyMatrix4(m),
      n = new Vector3(nx, ny, nz).transformDirection(m);
    this.normal.push(n.x, n.y, n.z);
    this.color.push(this.ink.r, this.ink.g, this.ink.b);
    return this.position.push(p.x, p.y, p.z) / 3 - 1;
  }

  private panel(m: Matrix4, a: Vector3, b: Vector3, c: Vector3, d: Vector3): void {
    const n = new Vector3().subVectors(c, a).cross(new Vector3().subVectors(d, b));
    if (n.lengthSq() < 1e-20) return;
    n.normalize();
    const first = this.position.length / 3;
    for (const p of [a, b, c, d]) this.vertex(m, p.x, p.y, p.z, n.x, n.y, n.z);
    if (!a.equals(b)) this.index.push(first, first + 1, first + 2);
    if (!c.equals(d)) this.index.push(first, first + 2, first + 3);
  }
}

type Finish = 'enamel' | 'steel' | 'graphite' | 'copper' | 'lamp';
type Kit = Readonly<Record<Finish, Surface>> & { readonly random: () => number };

function frame(parent: Matrix4, x: number, y: number, z: number, yaw = 0, scale = 1): Matrix4 {
  const local = new Matrix4().makeRotationZ(yaw).scale(new Vector3(scale, scale, scale));
  return local.setPosition(x, y, z).premultiply(parent);
}

/** Frame at `a` with +Z towards `b`, X level and Y as close to upright as possible. */
function span(parent: Matrix4, a: P3, b: P3): Matrix4 {
  const axis = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const side = (Math.abs(axis.z) > 0.99 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1))
    .cross(axis)
    .normalize();
  const up = new Vector3().crossVectors(axis, side);
  return new Matrix4().makeBasis(side, up, axis).setPosition(a[0], a[1], a[2]).premultiply(parent);
}

/** Closed block, bevelled along its far end when `cut` is set. Thin blocks get a narrower corner there. */
function slab(w: number, h: number, z0: number, z1: number, cut = 0): Ring[] {
  const lip: Ring[] = cut > 0 ? [[w - cut, h - cut, z1, Math.min(cut, w - cut, h - cut)]] : [];
  return [[0, 0, z0, 0], [w, h, z0, cut], [w, h, z1 - cut, cut], ...lip, [0, 0, z1, 0]];
}

/** Box standing on `at`, sized along X, Y and Z. */
function box(s: Surface, parent: Matrix4, at: P3, size: P3, cut = 0, paint?: number): void {
  s.loft(frame(parent, at[0], at[1], at[2]), slab(size[0] / 2, size[1] / 2, 0, size[2], cut), paint);
}

function bar(
  s: Surface,
  parent: Matrix4,
  a: P3,
  b: P3,
  w: number,
  h: number,
  cut = 0,
  over = 0,
  paint?: number,
): void {
  s.loft(span(parent, a, b), slab(w / 2, h / 2, -over, gap(a, b) + over, cut), paint);
}

function rod(s: Surface, parent: Matrix4, a: P3, b: P3, radius: number, sides = 4, tip = radius): void {
  s.lathe(
    span(parent, a, b),
    [
      [radius, 0],
      [tip, gap(a, b)],
    ],
    sides,
  );
}

function hoop(s: Surface, m: Matrix4, r: number, t: number, sides: number, paint?: number): void {
  s.lathe(
    m,
    [
      [r - t, 0],
      [r, -t],
      [r + t, 0],
      [r, t],
      [r - t, 0],
    ],
    sides,
    paint,
  );
}

interface Leg {
  readonly from: Vector3;
  readonly to: Vector3;
  readonly start: number;
  readonly end: number;
}
interface Route {
  readonly legs: readonly Leg[];
  readonly length: number;
}

function eachLeg(points: readonly P3[], visit: (from: P3, to: P3) => void): void {
  points.forEach((to, i) => {
    const from = points[i - 1];
    if (from) visit(from, to);
  });
}

/** Lays a copper waveguide with mitred bends and paired flanges; returns the centreline the beads follow. */
function waveguide(kit: Kit, points: readonly P3[]): Route {
  const legs: Leg[] = [];
  let travelled = 0;
  const bent = points.flatMap((p, i): P3[] => {
    const before = points[i - 1],
      after = points[i + 1];
    return before && after
      ? [before, after].map((q) => blend(p, q, Math.min(0.45, 0.016 / gap(p, q))))
      : [p];
  });
  eachLeg(bent, (from, to) => {
    const length = gap(from, to);
    bar(kit.copper, ROOT, from, to, GUIDE, GUIDE, 0, 0.003);
    legs.push({
      from: new Vector3(...from),
      to: new Vector3(...to),
      start: travelled,
      end: travelled + length,
    });
    travelled += length;
    if (length < 0.05) return;
    const joints = Math.max(1, Math.round(length / 0.16));
    for (let j = 0; j <= joints; j += 1) {
      const seat = span(ROOT, blend(from, to, (0.008 + ((length - 0.016) * j) / joints) / length), to);
      for (const z of [-0.005, 0.001]) kit.steel.loft(seat, slab(0.0145, 0.0145, z, z + 0.004));
    }
    if (Math.max(from[2], to[2]) > RUN + 0.001) return;
    for (const t of [0.3, 0.72]) {
      const [x, y] = blend(from, to, t);
      box(kit.graphite, ROOT, [x, y, 0], [0.024, 0.024, RUN - GUIDE / 2]);
    }
  });
  return { legs, length: travelled };
}

function follow(route: Route, distance: number, out: Vector3): void {
  for (let i = 0; i < route.legs.length; i += 1) {
    const leg = route.legs[i];
    if (!leg) continue;
    out.lerpVectors(leg.from, leg.to, Math.min(1, (distance - leg.start) / (leg.end - leg.start)));
    if (distance <= leg.end) return;
  }
}

type Tower = Readonly<Record<'x' | 'y' | 'height' | 'base' | 'top' | 'bays', number>>;
const halfAt = (t: Tower, z: number): number => t.base + ((t.top - t.base) * z) / t.height;

function mast({ enamel, steel, graphite, lamp, random }: Kit, t: Tower): void {
  const f = frame(ROOT, t.x, t.y, 0),
    h = t.height,
    tip = h + 0.2;
  const at = (sx: number, sy: number, z: number): P3 => [sx * halfAt(t, z), sy * halfAt(t, z), z];
  for (const [sx, sy, nx, ny] of FACES) {
    const [x, y] = at(sx, sy, 0.018);
    box(graphite, f, [x, y, 0], [0.05, 0.05, 0.02], 0.004);
    for (const o of SIDES) steel.lathe(frame(f, x + o * 0.017, y - o * 0.017, 0.02), BOLT, 6);
    rod(enamel, f, at(sx, sy, 0.018), at(sx, sy, h), 0.009, 8, 0.0065);
    for (let bay = 0; bay < t.bays; bay += 1) {
      const z0 = 0.03 + ((h - 0.03) * bay) / t.bays,
        z1 = 0.03 + ((h - 0.03) * (bay + 1)) / t.bays;
      rod(steel, f, at(sx, sy, z0), at(nx, ny, z1), 0.003);
      rod(steel, f, at(nx, ny, z0), at(sx, sy, z1), 0.003);
      rod(steel, f, at(sx, sy, z1), at(nx, ny, z1), 0.0035);
    }
  }
  // Service ladder on the rear face, then the junction box, crown, lightning mast and steady tip lamp.
  const rung = (side: number, z: number): P3 => [side * 0.013, halfAt(t, z) + 0.012, z];
  for (const s of SIDES) rod(steel, f, rung(s, 0.02), rung(s, h), 0.0024);
  for (let z = 0.045; z < h; z += 0.036) rod(steel, f, rung(-1, z), rung(1, z), 0.0016);
  const boxZ = 0.16 + random() * 0.1;
  box(enamel, f, [-halfAt(t, boxZ) - 0.01, 0, boxZ], [0.022, 0.042, 0.052], 0.003);
  box(graphite, f, [0, 0, h - 0.004], [t.top * 2 + 0.034, t.top * 2 + 0.034, 0.014], 0.003);
  box(enamel, f, [0, 0, h + 0.01], [t.top * 2 + 0.016, t.top * 2 + 0.016, 0.032], 0.006);
  rod(steel, f, [0, 0, h + 0.042], [0, 0, tip], 0.0055, 6, 0.0025);
  lamp.lathe(
    frame(f, 0, 0, tip),
    [
      [0.0055, 0],
      [0.0055, 0.009],
      [0, 0.013],
    ],
    8,
  );
}

/** Railed service deck just below a pair of arms. */
function gallery({ steel }: Kit, t: Tower, z: number): void {
  const f = frame(ROOT, t.x, t.y, z),
    inner = halfAt(t, z) - 0.004,
    outer = inner + 0.04,
    e = outer - 0.003;
  steel.loft(f, [
    [inner, inner, 0, 0],
    [outer, outer, 0, 0],
    [outer, outer, 0.006, 0],
    [inner, inner, 0.006, 0],
  ]);
  for (const [sx, sy, nx, ny] of FACES) {
    rod(steel, f, [sx * e, sy * e, 0.006], [sx * e, sy * e, 0.044], 0.0022);
    for (const rail of [0.025, 0.044])
      rod(steel, f, [sx * e, sy * e, rail], [nx * e, ny * e, rail], 0.0018);
  }
}

/** Pyramidal horn along +Z of `f`, with a genuinely hollow, stepped throat. */
function horn({ enamel, steel, graphite }: Kit, f: Matrix4): void {
  // Rim and cavity share these proportions, so the mouth closes without a gap.
  const section = (w: number, z: number): Ring => [w, w * 0.87, z, w * 0.19];
  const collar = (
    s: Surface,
    w: number,
    grow: number,
    z0: number,
    z1: number,
    lip: number,
    paint?: number,
  ): void =>
    s.loft(f, [section(w, z0), section(w + grow, z0), section(w + grow, z1), section(w + lip, z1)], paint);
  enamel.loft(f, [
    [0.018, 0.016, 0, 0.003],
    [0.024, 0.021, 0.03, 0.005],
    [0.05, 0.043, 0.1, 0.01],
    [0.086, 0.074, 0.17, 0.017],
  ]);
  steel.loft(f, slab(0.027, 0.025, -0.004, 0.005));
  collar(steel, 0.048, 0.008, 0.094, 0.104, 0.002);
  collar(enamel, 0.073, 0.009, 0.148, 0.154, 0.002, AMBER);
  collar(steel, 0.084, 0.01, 0.168, 0.184, -0.004);
  const steps: readonly P3[] = [
    [0.08, 0.184, 0.162],
    [0.068, 0.162, 0.138],
    [0.055, 0.138, 0.112],
    [0.043, 0.112, 0.084],
    [0.031, 0.084, 0.05],
    [0.02, 0.05, 0.03],
  ];
  graphite.loft(f, [
    ...steps.flatMap(([w, front, back]) => [section(w, front), section(w, back)]),
    [0, 0, 0.03, 0],
  ]);
}

function hornPair(kit: Kit, t: Tower, z: number, reach: number, facing: 1 | -1, size: number): void {
  const { enamel, steel, graphite, random } = kit;
  const f = frame(ROOT, t.x, t.y, z),
    half = halfAt(t, z);
  const elevation = 0.24 + (random() - 0.5) * 0.08,
    splay = 0.38 + (random() - 0.5) * 0.08;
  gallery(kit, t, z - 0.08);
  for (const side of SIDES) {
    const tip = side * reach,
      throat: P3 = [tip, facing * 0.016, 0.03];
    bar(enamel, f, [side * half * 0.5, 0, 0], [tip, 0, 0], 0.026, 0.028, 0.003);
    bar(enamel, f, [tip * 0.78, 0, 0], [tip * 0.83, 0, 0], 0.029, 0.031, 0, 0, AMBER);
    rod(steel, f, [side * half, 0, -0.034], [tip * 0.86, 0, -0.012], 0.004);
    box(graphite, f, [tip, 0, -0.024], [0.032, 0.038, 0.04], 0.003);
    box(steel, f, [tip, 0, 0.012], [0.036, 0.036, 0.036], 0.003);
    const level = Math.cos(elevation),
      dx = side * Math.sin(splay) * level,
      dy = facing * Math.cos(splay) * level;
    const aim: P3 = [throat[0] + dx, throat[1] + dy, throat[2] + Math.sin(elevation)];
    horn(kit, span(f, throat, aim).scale(new Vector3(size, size, size)));
  }
}

/** From a horn's feed block, round the front leg and down it, then along the ground to the exchange. */
function downlead(
  kit: Kit,
  t: Tower,
  z: number,
  reach: number,
  side: 1 | -1,
  turnY: number,
  endX?: number,
): Route {
  const high = halfAt(t, z) + 0.02,
    low = halfAt(t, RUN) + 0.02,
    x = t.x + side * low;
  const end: P3[] = endX === undefined ? [] : [[endX, turnY, RUN]];
  return waveguide(kit, [
    [t.x + side * reach, t.y, z + 0.03],
    [t.x + side * high, t.y, z + 0.03],
    [t.x + side * high, t.y - high, z + 0.03],
    [x, t.y - low, RUN],
    [x, turnY, RUN],
    ...end,
  ]);
}

/** Finned microwave source under a domed guard cage. */
function emitter({ enamel, steel, graphite, lamp, random }: Kit, x: number, y: number): void {
  const f = frame(ROOT, x, y, 0, (random() * TAU) / 8, 0.96 + random() * 0.1),
    r = 0.056;
  graphite.lathe(
    f,
    [
      [0.06, 0],
      [0.06, 0.014],
      [0.054, 0.02],
      [0, 0.02],
    ],
    16,
  );
  const fins = [0.036, 0.054, 0.072].flatMap((z): [number, number][] => [
    [0.018, z],
    [0.033, z],
    [0.033, z + 0.007],
    [0.018, z + 0.007],
  ]);
  steel.lathe(f, [[0.018, 0.02], ...fins, [0.018, 0.094]], 10);
  enamel.lathe(
    f,
    [
      [0.018, 0.09],
      [0.028, 0.096],
      [0.028, 0.106],
      [0.022, 0.106],
    ],
    10,
  );
  lamp.lathe(
    f,
    [
      [0.024, 0.105],
      [0.024, 0.121],
    ],
    10,
  );
  enamel.lathe(
    f,
    [
      [0.022, 0.12],
      [0.028, 0.12],
      [0.028, 0.13],
      [0.012, 0.146],
      [0, 0.146],
    ],
    10,
  );
  for (let i = 0; i < 8; i += 1) {
    const c = Math.cos((i / 8) * TAU) * r,
      s = Math.sin((i / 8) * TAU) * r;
    eachLeg(
      [
        [c, s, 0.018],
        [c, s, 0.17],
        [c * 0.7, s * 0.7, 0.198],
        [c * 0.16, s * 0.16, 0.208],
      ],
      (a, b) => rod(steel, f, a, b, 0.0026),
    );
  }
  for (const z of [0.07, 0.12]) hoop(steel, frame(f, 0, 0, z), r, 0.003, 16);
  hoop(enamel, frame(f, 0, 0, 0.17), r, 0.0036, 16, AMBER);
  enamel.lathe(
    f,
    [
      [0, 0.203],
      [0.014, 0.203],
      [0.014, 0.212],
      [0, 0.214],
    ],
    10,
  );
}

function pedestal({ enamel, steel, graphite }: Kit, f: Matrix4): void {
  graphite.lathe(
    f,
    [
      [0.066, 0],
      [0.066, 0.01],
      [0.056, 0.018],
      [0.04, 0.018],
    ],
    14,
  );
  enamel.lathe(
    f,
    [
      [0.044, 0.018],
      [0.044, 0.05],
      [0.052, 0.058],
      [0.052, 0.064],
      [0.03, 0.064],
    ],
    14,
  );
  enamel.lathe(
    f,
    [
      [0.043, 0.036],
      [0.0455, 0.036],
      [0.0455, 0.04],
      [0.043, 0.04],
    ],
    14,
    AMBER,
  );
  steel.lathe(
    f,
    [
      [0.04, 0.063],
      [0.04, 0.0705],
      [0, 0.0705],
    ],
    14,
  );
  box(steel, f, [0, 0.051, 0.014], [0.03, 0.022, 0.032], 0.003);
  for (const a of [3.6, 4.7, 5.8])
    steel.lathe(frame(f, Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.0175), BOLT, 6);
}

/** Turntable, trihedral reflector and probe hoop. Off-centre masses keep the rotation legible from afar. */
function rotor(steel: Surface, enamel: Surface): void {
  steel.lathe(
    ROOT,
    [
      [0.05, 0.002],
      [0.056, 0.005],
      [0.056, 0.011],
      [0.05, 0.013],
      [0, 0.013],
    ],
    18,
  );
  for (let a = 0.1; a < TAU; a += TAU / 10) {
    box(
      steel,
      frame(ROOT, Math.cos(a) * 0.056, Math.sin(a) * 0.056, 0.005, a),
      [0, 0, 0],
      [0.007, 0.005, 0.006],
    );
  }
  const cup = new Matrix4().makeRotationY(0.45).multiply(new Matrix4().makeRotationZ(-Math.PI / 4));
  cup.setPosition(0.004, 0, 0.062);
  box(steel, cup, [0.0225, 0.0225, -0.003], [0.045, 0.045, 0.003]);
  box(steel, cup, [0.0225, -0.0015, 0], [0.045, 0.003, 0.045]);
  box(steel, cup, [-0.0015, 0.0225, 0], [0.003, 0.045, 0.045]);
  hoop(steel, new Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 0, 0.071), 0.055, 0.0035, 24);
  rod(enamel, ROOT, [-0.002, 0, 0.013], [0, 0, 0.062], 0.008, 8, 0.006);
  box(enamel, ROOT, [-0.04, 0, 0.013], [0.022, 0.036, 0.03], 0.003);
  box(enamel, ROOT, [-0.04, 0, 0.024], [0.0235, 0.0375, 0.005], 0, AMBER);
  box(enamel, ROOT, [0, 0, 0.12], [0.014, 0.014, 0.016], 0.003);
}

function exchange(kit: Kit): void {
  const { enamel, steel, graphite, lamp } = kit;
  box(graphite, ROOT, [0, -0.05, 0], [0.236, 0.166, 0.016], 0.003);
  box(enamel, ROOT, [0, -0.05, 0.014], [0.23, 0.16, 0.102], 0.008);
  box(enamel, ROOT, [0, -0.05, 0.114], [0.2, 0.13, 0.024], 0.006);
  box(enamel, ROOT, [0, -0.05, 0.1], [0.2325, 0.1625, 0.0045], 0, AMBER);
  // Front face: louvred intake, door with its handle, status strip.
  box(graphite, ROOT, [-0.05, -0.1305, 0.028], [0.088, 0.004, 0.066]);
  for (let i = 0; i < 6; i += 1)
    box(steel, ROOT, [-0.05, -0.132, 0.033 + i * 0.0105], [0.08, 0.007, 0.004]);
  box(enamel, ROOT, [0.055, -0.131, 0.026], [0.07, 0.006, 0.068], 0.002);
  rod(steel, ROOT, [0.078, -0.137, 0.045], [0.078, -0.137, 0.068], 0.002);
  box(lamp, ROOT, [0.05, -0.1345, 0.083], [0.04, 0.003, 0.0035]);
  const cowl: Profile = [
    [0.018, 0],
    [0.018, 0.016],
    [0.024, 0.018],
    [0.024, 0.024],
    [0, 0.03],
  ];
  for (const y of [-0.08, -0.02]) steel.lathe(frame(ROOT, -0.055, y, 0.136), cowl, 12);
  waveguide(kit, [
    [0.03, -0.05, 0.13],
    [0.03, -0.05, 0.17],
    [0.08, -0.05, 0.17],
    [0.08, -0.05, 0.13],
  ]);
  // Glands where the four waveguides enter; they hide the beads as they arrive.
  for (const [x, y] of [
    [-0.097, 0.031],
    [-0.116, -0.02],
    [0.116, -0.01],
    [0.116, -0.09],
  ] as const) {
    box(steel, ROOT, [x, y, 0.028], [0.034, 0.034, 0.034], 0.003);
  }
  box(graphite, ROOT, [0.4, -0.39, 0], [0.07, 0.05, 0.008]);
  box(enamel, ROOT, [0.4, -0.39, 0.006], [0.08, 0.06, 0.07], 0.005);
  const conduits: readonly Profile[] = [
    [
      [-0.08, -0.12],
      [-0.08, -0.2],
      [-0.2, -0.2],
      [-0.2, -0.33],
    ],
    [
      [0.02, -0.12],
      [0.02, -0.33],
    ],
    [
      [0.08, -0.12],
      [0.08, -0.2],
      [0.24, -0.2],
      [0.24, -0.33],
    ],
    [
      [-0.1, -0.11],
      [-0.385, -0.11],
      [-0.385, -0.345],
    ],
    [
      [0.1, -0.118],
      [0.3, -0.118],
      [0.3, -0.19],
      [0.385, -0.19],
      [0.385, -0.38],
    ],
  ];
  for (const run of conduits) {
    eachLeg(
      run.map(([x, y]): P3 => [x, y, 0.007]),
      (a, b) => rod(graphite, ROOT, a, b, 0.0055, 6),
    );
  }
}

export function createMicrowaveField(seed: number): MicrowaveField {
  const random = seededRandom(seed);
  const kit: Kit = {
    enamel: new Surface(ENAMEL, random),
    steel: new Surface(STEEL, random),
    graphite: new Surface(GRAPHITE, random),
    copper: new Surface(COPPER, random),
    lamp: new Surface(LENS, random),
    random,
  };
  const tall: Tower = { x: -0.2, y: 0.25, height: 0.8, base: 0.085, top: 0.045, bays: 5 };
  const short: Tower = { x: 0.25, y: 0.28, height: 0.58, base: 0.07, top: 0.04, bays: 4 };
  mast(kit, tall);
  mast(kit, short);
  hornPair(kit, tall, 0.7, 0.13, -1, 0.8);
  hornPair(kit, tall, 0.46, 0.12, 1, 0.62);
  hornPair(kit, short, 0.5, 0.1, -1, 0.7);
  exchange(kit);
  // The rear pair drops through the lattice into a combiner and carries no beads.
  box(kit.graphite, ROOT, [tall.x, tall.y, 0], [0.08, 0.05, 0.036], 0.004);
  for (const side of SIDES) {
    const x = tall.x + side * 0.02;
    waveguide(kit, [
      [tall.x + side * 0.12, tall.y, 0.49],
      [x, tall.y, 0.49],
      [x, tall.y, 0.02],
    ]);
  }
  const routes: readonly Route[] = [
    downlead(kit, tall, 0.7, 0.13, -1, -0.02, -0.105),
    downlead(kit, tall, 0.7, 0.13, 1, 0.02),
    downlead(kit, short, 0.5, 0.1, -1, -0.01, 0.105),
    downlead(kit, short, 0.5, 0.1, 1, -0.09, 0.105),
  ];
  for (const [x, y] of [
    [-0.385, -0.13],
    [-0.385, -0.345],
    [0.385, -0.19],
  ] as const)
    emitter(kit, x, y);
  // Seats are X, Y, size and whole-number gear ratio to the shaft.
  const fixtures = (
    [
      [-0.2, -0.33, 1.2, 1],
      [0.02, -0.33, 1.05, -2],
      [0.24, -0.33, 1.3, 3],
    ] as const
  ).map(([x, y, size, ratio]) => {
    const f = frame(ROOT, x, y, 0, 0, size);
    pedestal(kit, f);
    return { seat: frame(f, 0, 0, 0.07), ratio, home: random() };
  });
  const rotorSteel = new Surface(STEEL, random),
    rotorEnamel = new Surface(ENAMEL, random);
  rotor(rotorSteel, rotorEnamel);
  const bead = new Surface(LENS, random);
  bead.lathe(
    ROOT,
    [
      [0, -0.0145],
      [0.0103, -0.0103],
      [0.0145, 0],
      [0.0103, 0.0103],
      [0, 0.0145],
    ],
    8,
  );

  const finish = (metalness: number, roughness: number): MeshStandardMaterial =>
    new MeshStandardMaterial({ color: 0xffffff, metalness, roughness, vertexColors: true });
  const finishes: Readonly<Record<Finish, MeshStandardMaterial>> = {
    enamel: finish(0.35, 0.42),
    steel: finish(0.8, 0.4),
    graphite: finish(0.45, 0.64),
    copper: finish(0.85, 0.32),
    lamp: finish(0, 0.3),
  };
  finishes.lamp.emissive.setHex(0x6fe0c4);

  const group = new Group();
  group.name = 'microwave-field';
  const meshes: Mesh[] = [];
  const add = (name: string, mesh: Mesh): void => {
    mesh.name = `microwave-${name}`;
    mesh.castShadow = mesh.receiveShadow = mesh.material !== finishes.lamp;
    meshes.push(mesh);
    group.add(mesh);
  };
  const pool = (name: string, surface: Surface, finishName: Finish, count: number): InstancedMesh => {
    const mesh = new InstancedMesh(surface.build(), finishes[finishName], count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Covers the whole annex, so culling stays right wherever the instances travel.
    mesh.boundingSphere = new Sphere(new Vector3(0, 0, 0.5), 0.9);
    add(name, mesh);
    return mesh;
  };
  for (const name of ['enamel', 'steel', 'graphite', 'copper', 'lamp'] as const) {
    add(name, new Mesh(kit[name].build(), finishes[name]));
  }
  const rotorsSteel = pool('rotors-steel', rotorSteel, 'steel', fixtures.length);
  const rotorsEnamel = pool('rotors-enamel', rotorEnamel, 'enamel', fixtures.length);
  const beads = pool('beads', bead, 'lamp', routes.length * TRAIN * 2);

  const matrix = new Matrix4(),
    turn = new Matrix4(),
    spot = new Vector3();
  let clock = 0,
    phase = 0,
    speed = 0,
    glow = 0; // seconds, shaft turns, shaft turns per second, lamp level
  let parking = false,
    from = 0,
    to = 0,
    entry = 0,
    duration = 0,
    age = 0; // current run-down
  let posed = Number.NaN,
    disposed = false;

  function run(dt: number, activity: number): void {
    const target = activity * FULL_SPEED,
      decay = Math.exp(-dt / SPIN_UP);
    parking = false;
    phase = wrap(phase + target * dt + (speed - target) * (1 - decay) * SPIN_UP);
    speed = target + (speed - target) * decay;
  }

  /** Cubic run-down that starts at the current speed, never reverses and ends at rest on a detent. */
  function settle(dt: number): void {
    if (!parking) {
      from = phase;
      to = Math.ceil((from + speed * PARK_LEAD) * DETENTS) / DETENTS;
      entry = speed;
      age = 0;
      if (to <= from) return;
      duration = Math.min(PARK_LIMIT, (2 * (to - from)) / entry); // from rest this is PARK_LIMIT
    }
    age += dt;
    const s = Math.min(1, age / duration),
      rest = 1 - s,
      distance = to - from;
    parking = s < 1;
    phase = parking
      ? from + distance * s * s * (3 - 2 * s) + duration * entry * s * rest * rest
      : wrap(to);
    speed = parking ? Math.max(0, (6 * distance * s * rest) / duration + entry * rest * (1 - 3 * s)) : 0;
  }

  function pose(): void {
    if (phase === posed) return;
    posed = phase;
    for (let i = 0; i < fixtures.length; i += 1) {
      const fixture = fixtures[i];
      if (!fixture) continue;
      matrix.multiplyMatrices(
        fixture.seat,
        turn.makeRotationZ((phase * fixture.ratio + fixture.home) * TAU),
      );
      rotorsSteel.setMatrixAt(i, matrix);
      rotorsEnamel.setMatrixAt(i, matrix);
    }
    for (let i = 0; i < beads.count; i += 1) {
      const route = routes[Math.floor(i / (TRAIN * 2))],
        rank = i % TRAIN;
      if (!route) continue;
      const u = wrap(phase * BEAD_LAPS + 0.3 + (Math.floor(i / TRAIN) % 2) * 0.5 - rank * 0.035);
      // Shrinks inside the feed block and the gland, so the wrap-around is never seen.
      const size = Math.max(0.001, Math.min(1, u / 0.03, (1 - u) / 0.03) * (1 - rank * 0.16));
      follow(route, u * route.length, spot);
      beads.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(spot));
    }
    rotorsSteel.instanceMatrix.needsUpdate = true;
    rotorsEnamel.instanceMatrix.needsUpdate = true;
    beads.instanceMatrix.needsUpdate = true;
  }

  function tick(seconds: number, activity: number, reduced: boolean): void {
    if (disposed) return;
    const level = Number.isFinite(activity) ? Math.min(1, Math.max(0, activity)) : 0;
    const now = Number.isFinite(seconds) ? seconds : clock;
    const dt = Math.min(MAX_STEP, Math.max(0, now - clock));
    clock = now;
    if (reduced) {
      speed = 0;
      parking = false;
    } else if (level > 0) {
      run(dt, level);
    } else {
      settle(dt);
    }
    glow = reduced ? level : level + (glow - level) * Math.exp(-dt / LAMP_LAG);
    finishes.lamp.emissiveIntensity = 0.06 + 0.84 * glow;
    pose();
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    group.remove(...meshes);
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      if (mesh instanceof InstancedMesh) mesh.dispose();
    }
    for (const material of Object.values(finishes)) material.dispose();
  }

  tick(0, 0, false);
  return { group, tick, dispose };
}
