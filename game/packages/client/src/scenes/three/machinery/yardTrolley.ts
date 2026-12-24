/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Orbital shipyard ground annex: a goliath bridge crane fit-checks a short, unfinished keel section.
 *
 * AXES (local to `group`): X = crane runway, Y = crane span, Z = up, ground at z = 0. Everything stays inside
 * x, y in [-0.5, 0.5] and z in [0, 1.05]. In a Y-up scene, rotate a parent by -PI/2 about X.
 * CYCLE (80 s at activity 1): park, approach, tension slings, hoist, traverse and slew 90 degrees, lower onto the
 * cradle, release, clear. The second half returns the section to its stand, so the loop never teleports a load.
 * INPUTS of `tick(seconds, activity, reduced)`:
 * - seconds: absolute elapsed time. At constant activity the pose depends on time, not on frame rate.
 * - activity: 0..1. Above 0 the crane runs at 50..100 % speed. At 0 it never abandons a suspended load: it
 *   finishes the move at half speed, then holds at the next park station.
 * - reduced: one still pose (parked at 0, otherwise section hovering over the cradle) and a steady lamp.
 * Non-finite seconds are ignored; a non-finite activity counts as 0.
 * STATUS: `group.userData.yardTrolley` is a live, read-only `YardTrolleyStatus` for captions or audio.
 * OWNERSHIP: this module owns its geometries, materials and instance buffers. The caller owns the parent, lights,
 * environment map and renderer. `dispose()` empties the group but leaves it in its parent.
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
  Object3D,
  Quaternion,
  Vector3,
} from 'three';

export type YardStage =
  | 'parked'
  | 'approach'
  | 'tensioning'
  | 'hoisting'
  | 'transfer'
  | 'lowering'
  | 'releasing'
  | 'clearing';
/** `tension`: 0 = slings slack or free, 1 = full load. `carried`: the section hangs from the crane. */
export interface YardTrolleyStatus {
  stage: YardStage;
  tension: number;
  carried: boolean;
}
export interface YardTrolley {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Span = readonly [start: number, end: number];
type Point = readonly [x: number, y: number, z: number];
interface Station {
  readonly x: number;
  readonly y: number;
  readonly yaw: number;
  readonly seat: number;
}
/** Straight run of the hull outline in the section's YZ plane (outer skin, one side). */
interface Strake {
  readonly y0: number;
  readonly z0: number;
  readonly y1: number;
  readonly z1: number;
}

const STAND: Station = { x: -0.25, y: -0.04, yaw: 0, seat: 0.062 };
const CRADLE: Station = { x: 0.25, y: 0.04, yaw: Math.PI / 2, seat: 0.088 };
/** Seconds within one half cycle. */
const T = {
  approach: [3, 7],
  reach: [7, 10.5],
  tension: [10.5, 12.5],
  hoist: [12.5, 16],
  traverse: [16, 24],
  slew: [17, 25],
  lower: [25.5, 30],
  slacken: [30, 32],
  raise: [32, 35.5],
  clear: [35.5, 39],
} as const satisfies Record<string, Span>;
const HALF = 40,
  CYCLE = 80,
  STILL_PHASE = 28.4,
  MIN_RATE = 0.5;
/** Slow lamp pulse: exactly 15 fit the 36 s working window, so it joins the parked level smoothly. */
const PULSE = 2.4;
const RAIL_Y = 0.43,
  WHEEL_R = 0.013,
  WHEEL_Z = 0.043,
  GIRDER_X = 0.055,
  TROLLEY_WHEEL_R = 0.008;
const DRUM_R = 0.014,
  DRUM_Z = 0.925,
  SHEAVE_R = 0.012,
  SHEAVE_Z = 0.058,
  FALL_X = 0.024;
const LUG_X = 0.104,
  LUG_Y = 0.085,
  LUG_Z = 0.148,
  SLING = 0.07,
  SLACK = 0.01;
const RIG = LUG_Z + SLING,
  HOOK_UP = 0.36 + RIG;
/** Pendulum lag per unit of crane acceleration (s²). */
const SWAY = 0.1;
/** Rods: 0-3 falls, 4-19 slings (4 segments each), 20-21 trolley rails, 22-25 leg braces, 26 sheave axle. */
const ROD_COUNT = 27;
/** Rollers: 0-7 gantry wheels, 8-11 trolley wheels, 12-13 drums, 14-15 sheaves. */
const ROLLER_COUNT = 16;
const SIDES = [-1, 1] as const;

const WHITE = new Color(0xdcdcd4),
  PEARL = new Color(0xbfc3c1),
  GRAPHITE = new Color(0x34383c);
const DARK = new Color(0x15181b),
  STEEL = new Color(0xa3a7a9),
  WORN = new Color(0x77736d),
  AMBER = new Color(0xe0921a);
const AXIS_Y = new Vector3(0, 1, 0),
  AXIS_Z = new Vector3(0, 0, 1);
/** Scratch objects, only live within one synchronous call. */
const A = new Vector3(),
  B = new Vector3(),
  C = new Vector3(),
  D = new Vector3();
const MATRIX = new Matrix4(),
  TURN = new Quaternion(),
  SPIN = new Quaternion();

function mulberry32(seed: number): () => number {
  let state = Number.isFinite(seed) ? seed >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const progress = (time: number, span: Span): number =>
  Math.min(1, Math.max(0, (time - span[0]) / (span[1] - span[0])));
/** Quintic ease: zero speed and zero acceleration at both ends, as befits a heavy machine. */
function ease(time: number, span: Span): number {
  const u = progress(time, span);
  return u * u * u * (u * (u * 6 - 15) + 10);
}
/** Second time derivative of `ease`. */
function acceleration(time: number, span: Span): number {
  const u = progress(time, span);
  return (u * (60 + u * (120 * u - 180))) / (span[1] - span[0]) ** 2;
}

/** Merges bevelled boxes, beams and rods into one vertex-coloured geometry. Used at build time only. */
class Shell {
  private readonly random: () => number;
  private readonly underside: number;
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];
  private readonly base = new Matrix4();
  private readonly local = new Matrix4();

  constructor(random: () => number, underside = 0.74) {
    this.random = random;
    this.underside = underside;
  }
  /** Places the following parts in a frame standing on the ground at (x, y), turned by yaw. */
  frame(x = 0, y = 0, yaw = 0): void {
    this.base.makeRotationZ(yaw).setPosition(x, y, 0);
  }
  box(
    tint: Color,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    bevel = 0.0016,
  ): void {
    this.local.makeTranslation(x, y, z).premultiply(this.base);
    this.block(tint, w / 2, d / 2, h / 2, bevel);
  }
  /** Bar from a to b; `w` is its horizontal width (along X when the bar is vertical), `h` its depth. */
  beam(tint: Color, a: Point, b: Point, w: number, h: number, bevel = 0.0016): void {
    this.block(tint, this.orient(a, b) / 2, w / 2, h / 2, bevel);
  }
  rod(tint: Color, a: Point, b: Point, radius: number, sides = 8, tip = radius): void {
    const half = this.orient(a, b) / 2;
    const shade = this.shade();
    const first = this.position.length / 3;
    for (let i = 0; i < sides; i += 1) {
      const c = Math.cos((i / sides) * Math.PI * 2);
      const s = Math.sin((i / sides) * Math.PI * 2);
      this.vertex(tint, shade, -half, c * radius, s * radius, 0, c, s);
      this.vertex(tint, shade, half, c * tip, s * tip, 0, c, s);
      this.vertex(tint, shade, -half, c * radius, s * radius, -1, 0, 0);
      this.vertex(tint, shade, half, c * tip, s * tip, 1, 0, 0);
    }
    for (let i = 0; i < sides; i += 1) {
      const p = first + i * 4;
      const q = first + ((i + 1) % sides) * 4;
      this.quad(p, q, q + 1, p + 1);
      if (i === 0 || i === sides - 1) continue;
      this.tri(first + 2, p + 2, q + 2);
      this.tri(first + 3, p + 3, q + 3);
    }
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
  /** Aligns local X with a→b and returns the length. */
  private orient(a: Point, b: Point): number {
    const along = A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = along.length();
    const vertical = Math.abs(along.divideScalar(length).z) > 0.9995;
    const across = B.set(0, vertical ? 1 : 0, vertical ? 0 : 1)
      .cross(along)
      .normalize();
    this.local.makeBasis(along, across, C.crossVectors(along, across));
    this.local.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2).premultiply(this.base);
    return length;
  }
  /** Chamfers blend between face normals: 44 triangles with a soft edge highlight, 12 without bevel. */
  private block(tint: Color, hx: number, hy: number, hz: number, bevel: number): void {
    const c = Math.min(bevel, hx * 0.6, hy * 0.6, hz * 0.6);
    const shade = this.shade();
    const first = this.position.length / 3;
    const at = (corner: number, axis: number): number => first + corner * 3 + axis;
    for (let corner = 0; corner < 8; corner += 1) {
      const sx = corner & 1 ? 1 : -1,
        sy = corner & 2 ? 1 : -1,
        sz = corner & 4 ? 1 : -1;
      this.vertex(tint, shade, sx * hx, sy * (hy - c), sz * (hz - c), sx, 0, 0);
      this.vertex(tint, shade, sx * (hx - c), sy * hy, sz * (hz - c), 0, sy, 0);
      this.vertex(tint, shade, sx * (hx - c), sy * (hy - c), sz * hz, 0, 0, sz);
    }
    for (let axis = 0; axis < 3; axis += 1) {
      const next = (axis + 1) % 3,
        last = (axis + 2) % 3;
      const a = 1 << axis,
        b = 1 << next,
        d = 1 << last;
      for (const s of [0, a])
        this.quad(at(s, axis), at(s | b, axis), at(s | b | d, axis), at(s | d, axis));
      if (c <= 0) continue;
      for (const s of [0, b, d, b | d])
        this.quad(at(s, next), at(s | a, next), at(s | a, last), at(s, last));
    }
    for (let i = 0; c > 0 && i < 8; i += 1) this.tri(at(i, 0), at(i, 1), at(i, 2));
  }
  private shade(): number {
    return 0.93 + this.random() * 0.1;
  }
  private vertex(
    tint: Color,
    shade: number,
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
  ): void {
    const p = A.set(x, y, z).applyMatrix4(this.local);
    const n = B.set(nx, ny, nz).transformDirection(this.local);
    const light = n.z < -0.5 ? shade * this.underside : shade;
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.color.push(tint.r * light, tint.g * light, tint.b * light);
  }
  private quad(a: number, b: number, c: number, d: number): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
  /** Winds each triangle to agree with its vertex normals. */
  private tri(a: number, b: number, c: number): void {
    A.fromArray(this.position, a * 3);
    const face = B.fromArray(this.position, b * 3)
      .sub(A)
      .cross(C.fromArray(this.position, c * 3).sub(A));
    let facing = 0;
    for (const i of [a, b, c]) facing += face.dot(D.fromArray(this.normal, i * 3));
    this.index.push(a, facing < 0 ? c : b, facing < 0 ? b : c);
  }
}

/** `port` / `starboard` = plated bays out of six; the rest shows bare frames. */
const HULL: readonly (Strake & { readonly port: number; readonly starboard: number })[] = [
  { y0: 0.034, z0: 0, y1: 0.084, z1: 0.036, port: 5, starboard: 5 },
  { y0: 0.084, z0: 0.036, y1: 0.1, z1: 0.08, port: 4, starboard: 5 },
  { y0: 0.1, z0: 0.08, y1: 0.1, z1: 0.13, port: 3, starboard: 2 },
];
/** Lays a bar along a strake, `inset` inward from the outer skin; `w` runs along the section. */
function follow(
  shell: Shell,
  tint: Color,
  run: Strake,
  side: number,
  x: number,
  inset: number,
  w: number,
  h: number,
  bevel?: number,
): void {
  const length = Math.hypot(run.y1 - run.y0, run.z1 - run.z0);
  const uy = (run.y1 - run.y0) / length,
    uz = (run.z1 - run.z0) / length,
    gap = 0.001;
  const start: Point = [x, side * (run.y0 - uz * inset + uy * gap), run.z0 + uy * inset + uz * gap];
  const end: Point = [x, side * (run.y1 - uz * inset - uy * gap), run.z1 + uy * inset - uz * gap];
  shell.beam(tint, start, end, w, h, bevel);
}

function buildSupport(
  paint: Shell,
  metal: Shell,
  { x: px, y: py, yaw, seat }: Station,
  heavy: boolean,
): void {
  for (const shell of [paint, metal]) shell.frame(px, py, yaw);
  const bilge: Strake = { y0: 0.0465, z0: seat + 0.009, y1: 0.079, z1: seat + 0.0324 };
  for (const side of SIDES) paint.box(PEARL, 0, side * 0.075, 0.011, 0.35, 0.022, 0.022);
  for (const x of heavy ? [-LUG_X, 0, LUG_X] : [-LUG_X, LUG_X]) {
    paint.box(GRAPHITE, x, 0, 0.031, 0.022, heavy ? 0.24 : 0.19, 0.018);
    metal.box(WORN, x, 0, (0.04 + seat) / 2, 0.02, 0.05, seat - 0.04);
    for (const side of SIDES) {
      follow(paint, DARK, bilge, side, x, -0.0045, 0.018, 0.008, 0);
      follow(paint, WHITE, bilge, side, x, -0.0135, 0.022, 0.01);
      metal.rod(STEEL, [x, side * 0.084, 0.04], [x, side * 0.084, seat + 0.012], 0.0055);
      paint.rod(GRAPHITE, [x, side * 0.084, 0.038], [x, side * 0.084, 0.026 + seat / 2], 0.009);
      if (!heavy || x === 0) continue;
      paint.box(WHITE, x, side * 0.113, (0.14 + seat) / 2, 0.014, 0.012, seat + 0.06); // Guide horn.
      paint.box(AMBER, x, side * 0.113, seat + 0.102, 0.015, 0.013, 0.004);
    }
  }
  for (const shell of [paint, metal]) shell.frame();
}

function buildGround(paint: Shell, metal: Shell, random: () => number): void {
  buildSupport(paint, metal, STAND, false);
  buildSupport(paint, metal, CRADLE, true);
  for (const side of SIDES) {
    const y = side * RAIL_Y;
    metal.box(WORN, 0, y, 0.0105, 0.98, 0.03, 0.005);
    metal.box(WORN, 0, y, 0.018, 0.98, 0.006, 0.012);
    metal.box(STEEL, 0, y, 0.0265, 0.98, 0.014, 0.007);
    for (let i = 0; i < 15; i += 1) {
      const x = -0.476 + i * 0.068;
      paint.box(GRAPHITE, x, y, 0.004, 0.03, 0.066, 0.008, 0);
      for (const clip of SIDES) metal.box(WORN, x, y + clip * 0.019, 0.0115, 0.012, 0.008, 0.009, 0);
    }
    for (const end of SIDES) {
      paint.box(GRAPHITE, end * 0.472, y, 0.0525, 0.026, 0.03, 0.045);
      paint.box(AMBER, end * 0.472, y, 0.077, 0.027, 0.031, 0.004);
      metal.rod(STEEL, [end * 0.46, y, 0.06], [end * 0.446, y, 0.06], 0.008);
    }
  }
  // Hydraulic power unit feeding the cradle rams.
  paint.box(GRAPHITE, 0.25, -0.29, 0.006, 0.13, 0.078, 0.012);
  paint.box(WHITE, 0.25, -0.29, 0.045, 0.12, 0.07, 0.066);
  paint.box(AMBER, 0.25, -0.3255, 0.07, 0.12, 0.002, 0.005);
  paint.rod(PEARL, [0.205, -0.29, 0.09], [0.295, -0.29, 0.09], 0.012, 12);
  for (let i = 0; i < 7; i += 1) paint.box(DARK, 0.205 + i * 0.015, -0.2545, 0.045, 0.008, 0.002, 0.04, 0);
  for (const x of [0.235, 0.265]) metal.rod(STEEL, [x, -0.255, 0.018], [x, -0.135, 0.018], 0.004);
  // Switchgear.
  paint.box(GRAPHITE, -0.3025, -0.3, 0.006, 0.115, 0.05, 0.012);
  for (const x of [-0.33, -0.275]) {
    paint.box(WHITE, x, -0.3, 0.061, 0.048, 0.04, 0.098);
    paint.box(DARK, x, -0.2795, 0.061, 0.0015, 0.002, 0.084, 0);
  }
  // Pipe stock, stacked 3-2-1.
  for (const x of [0.19, 0.31]) paint.box(GRAPHITE, x, 0.31, 0.005, 0.016, 0.08, 0.01);
  for (const [y, z] of [
    [0.288, 0.021],
    [0.31, 0.021],
    [0.332, 0.021],
    [0.299, 0.04],
    [0.321, 0.04],
    [0.31, 0.059],
  ] as const) {
    const shift = (random() - 0.5) * 0.014;
    metal.rod(z === 0.04 ? WORN : STEEL, [0.15 + shift, y, z], [0.35 + shift, y, z], 0.011, 10);
  }
  // Frame plates waiting in their rack, then service trench covers.
  paint.box(GRAPHITE, -0.25, 0.29, 0.006, 0.2, 0.09, 0.012);
  for (const x of [-0.34, -0.16])
    for (const y of [0.25, 0.33]) paint.box(PEARL, x, y, 0.042, 0.008, 0.008, 0.06, 0);
  for (let i = 0; i < 5; i += 1) {
    metal.box(
      i % 2 ? WORN : STEEL,
      -0.25 + (random() - 0.5) * 0.012,
      0.262 + i * 0.014,
      0.046,
      0.16,
      0.004,
      0.068,
    );
  }
  for (let i = 0; i < 12; i += 1)
    metal.box(i % 3 ? WORN : STEEL, -0.44 + i * 0.08, -0.205, 0.004, 0.076, 0.036, 0.008);
  for (let i = 0; i < 8; i += 1) metal.box(WORN, 0, -0.155 + i * 0.05, 0.004, 0.085, 0.046, 0.008);
}

function buildBridge(paint: Shell): void {
  for (const side of SIDES) {
    const y = side * RAIL_Y,
      x = side * GIRDER_X;
    const thick = side < 0 ? 0.04 : 0.028; // Rigid leg and hinged leg, as on full-size goliath cranes.
    paint.box(WHITE, 0, y, 0.071, 0.25, 0.034, 0.03);
    paint.box(WHITE, 0, y, 0.443, 0.13, 0.02, 0.024);
    paint.box(PEARL, 0, y, 0.806, 0.15, 0.05, 0.022);
    for (const end of SIDES) {
      paint.box(AMBER, end * 0.1265, y, 0.071, 0.004, 0.035, 0.031);
      for (const cheek of SIDES)
        paint.box(GRAPHITE, end * 0.0875, y + cheek * 0.0145, 0.054, 0.062, 0.006, 0.018, 0);
      paint.rod(
        GRAPHITE,
        [end * 0.0875, y + side * 0.016, 0.071],
        [end * 0.0875, y + side * 0.04, 0.071],
        0.01,
        10,
      );
      paint.beam(WHITE, [end * 0.098, y, 0.084], [end * 0.05, y, 0.802], thick, 0.034, 0.003);
      paint.box(GRAPHITE, end * 0.098, y, 0.089, 0.052, thick + 0.006, 0.008);
      paint.box(GRAPHITE, end * 0.074, y, 0.443, 0.044, thick + 0.008, 0.008);
      paint.box(AMBER, x, end * 0.4725, 0.851, 0.031, 0.004, 0.05);
    }
    paint.box(WHITE, 0, side * 0.455, 0.851, 0.08, 0.026, 0.05);
    paint.box(WHITE, x, 0, 0.851, 0.03, 0.94, 0.062, 0.0025);
    paint.box(PEARL, x, 0, 0.8195, 0.038, 0.944, 0.005);
    paint.box(PEARL, x, 0, 0.883, 0.038, 0.944, 0.004);
    paint.box(GRAPHITE, side * 0.085, 0, 0.832, 0.024, 0.9, 0.004); // Walkway, stiffeners and handrail.
    for (let i = 0; i < 13; i += 1) {
      const post = -0.42 + i * 0.07;
      paint.box(PEARL, x + side * 0.0165, post, 0.851, 0.004, 0.005, 0.058, 0);
      paint.rod(GRAPHITE, [side * 0.0955, post, 0.833], [side * 0.0955, post, 0.875], 0.0012, 4);
    }
    for (const z of [0.855, 0.875])
      paint.rod(GRAPHITE, [side * 0.0955, -0.45, z], [side * 0.0955, 0.45, z], 0.0014, 5);
    paint.rod(GRAPHITE, [side * 0.011, -0.458, 0.088], [side * 0.011, -0.458, 0.812], 0.0015, 4);
    paint.box(DARK, side * 0.0355, -0.33, 0.768, 0.002, 0.05, 0.032, 0);
  }
  for (let z = 0.1; z < 0.8; z += 0.024)
    paint.rod(GRAPHITE, [-0.011, -0.458, z], [0.011, -0.458, z], 0.001, 4);
  // Remote inspection cab, power cabinet and lamp mast.
  paint.box(WHITE, 0, -0.335, 0.765, 0.07, 0.075, 0.062, 0.004);
  paint.box(GRAPHITE, 0, -0.335, 0.807, 0.09, 0.04, 0.022);
  paint.box(DARK, 0, -0.297, 0.768, 0.056, 0.003, 0.034, 0);
  paint.box(PEARL, 0, 0.37, 0.9, 0.07, 0.07, 0.05);
  for (let i = 0; i < 5; i += 1)
    paint.box(DARK, -0.024 + i * 0.012, 0.3345, 0.902, 0.007, 0.002, 0.032, 0);
  paint.rod(GRAPHITE, [0, -0.455, 0.87], [0, -0.455, 1], 0.004);
  paint.rod(GRAPHITE, [0, -0.455, 0.998], [0, -0.455, 1.006], 0.014, 14);
}

function buildTrolley(paint: Shell): void {
  for (const side of SIDES) {
    paint.box(WHITE, side * 0.069, 0, 0.915, 0.012, 0.14, 0.022);
    paint.box(GRAPHITE, 0, side * 0.058, 0.915, 0.138, 0.014, 0.018);
    paint.box(GRAPHITE, side * 0.052, 0, 0.928, 0.008, 0.094, 0.034);
  }
  paint.box(WHITE, 0, 0.0605, 0.952, 0.096, 0.03, 0.056, 0.003);
  paint.box(AMBER, 0, 0.0762, 0.936, 0.096, 0.002, 0.005);
  for (let i = 0; i < 5; i += 1)
    paint.box(DARK, -0.028 + i * 0.014, 0.0762, 0.958, 0.008, 0.002, 0.022, 0);
  paint.rod(PEARL, [-0.034, -0.058, 0.937], [0.034, -0.058, 0.937], 0.012, 12);
}

/** Origin at the sling anchors. The round swivel housing turns under the non-rotating sheaves. */
function buildSpreader(paint: Shell): void {
  paint.box(WHITE, 0, 0, 0.012, 0.236, 0.026, 0.024);
  for (const x of SIDES) {
    paint.box(WHITE, x * LUG_X, 0, 0.013, 0.022, 0.19, 0.018);
    paint.box(AMBER, x * 0.0665, 0, 0.012, 0.007, 0.027, 0.025);
    for (const y of SIDES) paint.box(GRAPHITE, x * LUG_X, y * LUG_Y, 0.002, 0.011, 0.011, 0.012, 0);
  }
  paint.rod(GRAPHITE, [0, 0, 0.022], [0, 0, 0.034], 0.03, 16);
  paint.rod(PEARL, [0, 0, 0.033], [0, 0, 0.04], 0.024, 16);
  paint.rod(GRAPHITE, [0, 0, 0.039], [0, 0, 0.066], 0.015, 12);
}

/** Origin at the underside of the keel plate, long axis on X, open unplated end at +X. */
function buildSection(paint: Shell, metal: Shell): void {
  for (let i = 0; i < 7; i += 1) {
    const x = -0.156 + i * 0.052;
    metal.box(STEEL, x, 0, 0.0095, 0.006, 0.07, 0.01, 0);
    metal.box(WORN, x, 0, 0.033, 0.004, 0.07, 0.022, 0);
    for (const run of HULL)
      for (const side of SIDES) follow(metal, STEEL, run, side, x, 0.0095, 0.006, 0.01, 0.0012);
    if (i === 6) break; // Seven frames bound six bays.
    paint.box(PEARL, x + 0.026, 0, 0.002, 0.05, 0.066, 0.004);
    for (const run of HULL)
      for (const side of SIDES) {
        const plated = side < 0 ? run.port : run.starboard;
        const bare = i === plated - 1; // The newest plate of every strake is still unpainted.
        if (i < plated)
          follow(
            bare ? metal : paint,
            bare ? WORN : WHITE,
            run,
            side,
            x + 0.026,
            0.002,
            0.05,
            0.004,
            0.001,
          );
      }
  }
  metal.box(STEEL, 0, 0, 0.032, 0.312, 0.008, 0.036);
  metal.box(STEEL, 0, 0, 0.051, 0.312, 0.026, 0.004);
  for (const side of SIDES) {
    metal.box(WORN, 0, side * 0.0785, 0.082, 0.312, 0.006, 0.008);
    metal.box(STEEL, 0, side * 0.0915, 0.126, 0.318, 0.008, 0.008);
    metal.rod(STEEL, [-0.15, side * 0.034, 0.066], [0.15, side * 0.034, 0.066], 0.005);
    for (const x of SIDES) metal.box(WORN, x * LUG_X, side * LUG_Y, LUG_Z - 0.0085, 0.006, 0.014, 0.017);
    metal.rod(WORN, [-0.06 + side * 0.03, 0, 0.088], [-0.054 + side * 0.03, 0, 0.088], 0.0245, 16);
  }
  for (const x of [-LUG_X, 0, LUG_X]) metal.box(STEEL, x, 0, 0.126, 0.01, 0.18, 0.01);
  for (const x of [-0.13, -0.078]) paint.box(PEARL, x, 0, 0.133, 0.046, 0.15, 0.004);
  paint.box(PEARL, -0.15, 0, 0.085, 0.005, 0.172, 0.078);
  paint.box(PEARL, -0.15, 0, 0.029, 0.005, 0.09, 0.034);
  paint.rod(WHITE, [-0.12, 0, 0.088], [0.01, 0, 0.088], 0.022, 16);
  paint.rod(AMBER, [-0.14, 0.05, 0.062], [0.158, 0.05, 0.062], 0.002, 5);
}

/** Unit flanged wheel: axle on Y, tread radius 1 and width 1, flange on +Y, spokes on the -Y face. */
function buildRoller(metal: Shell): void {
  metal.rod(STEEL, [0, -0.5, 0], [0, 0.5, 0], 1, 14);
  metal.rod(WORN, [0, 0.5, 0], [0, 0.66, 0], 1.15, 14);
  metal.rod(WORN, [0, -0.62, 0], [0, 0.78, 0], 0.3, 8);
  for (const angle of [0, Math.PI / 3, (Math.PI * 2) / 3]) {
    const c = Math.cos(angle) * 0.82,
      s = Math.sin(angle) * 0.82;
    metal.beam(WORN, [-c, -0.52, -s], [c, -0.52, s], 0.12, 0.16, 0);
  }
}

function stageAt(h: number): YardStage {
  if (h < T.approach[0] || h >= T.clear[1]) return 'parked';
  if (h < T.tension[0]) return 'approach';
  if (h < T.hoist[0]) return 'tensioning';
  if (h < T.traverse[0]) return 'hoisting';
  if (h < T.lower[0]) return 'transfer';
  if (h < T.slacken[0]) return 'lowering';
  return h < T.raise[0] ? 'releasing' : 'clearing';
}

/** Builds the annex, already posed at its park station. `seed` only varies wear tints and loose stock. */
export function createYardTrolley(seed: number): YardTrolley {
  const random = mulberry32(seed);
  const painted = new MeshStandardMaterial({ vertexColors: true, roughness: 0.44, metalness: 0.24 });
  const steel = new MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.78 });
  const lens = new MeshStandardMaterial({
    color: AMBER,
    emissive: AMBER,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const owned: { dispose(): void }[] = [painted, steel, lens];
  const status: YardTrolleyStatus = { stage: 'parked', tension: 0, carried: false };
  const group = new Group();
  group.name = 'yard-trolley-annex';
  group.userData['yardTrolley'] = status;

  const place = <M extends Mesh>(mesh: M, name: string, parent: Object3D): M => {
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    owned.push(mesh.geometry);
    return mesh;
  };
  const pool = (shell: Shell, count: number, name: string): InstancedMesh => {
    const mesh = place(new InstancedMesh(shell.build(), steel, count), name, group);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false; // Instances move, so cached instance bounds would go stale.
    owned.push(mesh);
    return mesh;
  };
  const shells = {
    groundPaint: new Shell(random),
    groundSteel: new Shell(random),
    bridge: new Shell(random),
    trolley: new Shell(random),
    lamp: new Shell(random),
    spreader: new Shell(random),
    sectionPaint: new Shell(random),
    sectionSteel: new Shell(random),
    rod: new Shell(random, 1),
    roller: new Shell(random, 1),
  };
  buildGround(shells.groundPaint, shells.groundSteel, random);
  buildBridge(shells.bridge);
  buildTrolley(shells.trolley);
  buildSpreader(shells.spreader);
  buildSection(shells.sectionPaint, shells.sectionSteel);
  buildRoller(shells.roller);
  shells.rod.rod(STEEL, [0, 0, 0], [0, 0, 1], 1);
  shells.lamp.rod(AMBER, [0, -0.455, 1.006], [0, -0.455, 1.026], 0.011, 14);
  shells.lamp.rod(AMBER, [0, -0.455, 1.026], [0, -0.455, 1.032], 0.011, 14, 0.006);

  place(new Mesh(shells.groundPaint.build(), painted), 'yard-ground-paint', group);
  place(new Mesh(shells.groundSteel.build(), steel), 'yard-ground-steel', group);
  const bridge = place(new Mesh(shells.bridge.build(), painted), 'yard-bridge', group);
  const trolley = place(new Mesh(shells.trolley.build(), painted), 'yard-trolley', bridge);
  place(new Mesh(shells.lamp.build(), lens), 'yard-lamp', bridge).castShadow = false;
  const spreader = place(new Mesh(shells.spreader.build(), painted), 'yard-spreader', group);
  const section = new Group();
  section.name = 'yard-section';
  group.add(section);
  place(new Mesh(shells.sectionPaint.build(), painted), 'yard-section-paint', section);
  place(new Mesh(shells.sectionSteel.build(), steel), 'yard-section-steel', section);
  const rods = pool(shells.rod, ROD_COUNT, 'yard-rods');
  const rollers = pool(shells.roller, ROLLER_COUNT, 'yard-rollers');
  const roots = [...group.children];

  /** Rod from (x, y, z) along (dx, dy, dz). */
  const setRod = (
    i: number,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    r: number,
  ): void => {
    const length = B.set(dx, dy, dz).length();
    TURN.setFromUnitVectors(AXIS_Z, B.divideScalar(length));
    rods.setMatrixAt(i, MATRIX.compose(A.set(x, y, z), TURN, C.set(r, r, length)));
  };
  const setRoller = (
    i: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    spin: number,
    r: number,
    w: number,
  ): void => {
    TURN.setFromAxisAngle(AXIS_Z, yaw).multiply(SPIN.setFromAxisAngle(AXIS_Y, spin));
    rollers.setMatrixAt(i, MATRIX.compose(A.set(x, y, z), TURN, C.set(r, w, r)));
  };

  /** Slings keep their length: when the anchors sink below taut height, the surplus becomes sag. */
  const poseSling = (
    first: number,
    sx: number,
    sy: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    drop: number,
  ): void => {
    const sag = Math.sqrt(Math.max(0, (3 * drop * (SLING - drop)) / 8));
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      lugX = sx * LUG_X;
    for (let i = 0; i < 4; i += 1) {
      const low = i / 4,
        high = low + 0.25;
      const side = sy * (LUG_Y + 4 * low * (1 - low) * sag);
      const step = sy * (LUG_Y + 4 * high * (1 - high) * sag) - side;
      setRod(
        first + i,
        x + lugX * c - side * s,
        y + lugX * s + side * c,
        z - drop * (1 - low),
        -step * s,
        step * c,
        drop / 4,
        0.0016,
      );
    }
  };

  const pose = (work: number, still: boolean): void => {
    const outbound = work < HALF;
    const h = outbound ? work : work - HALF;
    const from = outbound ? STAND : CRADLE,
      to = outbound ? CRADLE : STAND;
    const dx = to.x - from.x,
      dy = to.y - from.y;
    const approach = ease(h, T.approach),
      traverse = ease(h, T.traverse),
      clear = ease(h, T.clear);
    const bridgeX = from.x * approach + dx * traverse - to.x * clear;
    const trolleyY = from.y * approach + dy * traverse - to.y * clear;
    const yaw = from.yaw + (to.yaw - from.yaw) * ease(h, T.slew);
    const dropFrom = HOOK_UP - from.seat - RIG,
      dropTo = HOOK_UP - to.seat - RIG;
    const taking = ease(h, T.tension),
      giving = ease(h, T.slacken);
    const hookZ =
      HOOK_UP -
      (dropFrom + SLACK) * ease(h, T.reach) +
      SLACK * taking +
      dropFrom * ease(h, T.hoist) -
      dropTo * ease(h, T.lower) -
      SLACK * giving +
      (dropTo + SLACK) * ease(h, T.raise);
    // The load lags crane acceleration, which is zero at every pick and set-down.
    const lag = still ? 0 : -SWAY;
    const lagIn = lag * acceleration(h, T.approach),
      lagOut = lag * acceleration(h, T.clear);
    const lagMain = lag * acceleration(h, T.traverse);
    const hookX = bridgeX + from.x * lagIn + dx * lagMain - to.x * lagOut;
    const hookY = trolleyY + from.y * lagIn + dy * lagMain - to.y * lagOut;

    status.stage = stageAt(h);
    status.tension = taking - giving;
    status.carried = h >= T.hoist[0] && h < T.slacken[0];
    const rest = h < T.hoist[0] ? from : to;
    bridge.position.x = bridgeX;
    trolley.position.y = trolleyY;
    spreader.position.set(hookX, hookY, hookZ);
    spreader.rotation.z = yaw;
    if (status.carried) section.position.set(hookX, hookY, hookZ - RIG);
    else section.position.set(rest.x, rest.y, rest.seat);
    section.rotation.z = status.carried ? yaw : rest.yaw;

    const sheaveZ = hookZ + SHEAVE_Z;
    const drop = Math.min(SLING, hookZ - section.position.z - LUG_Z);
    // Indexed loops: this runs every frame and must not allocate iterators.
    for (let i = 0; i < 4; i += 1) {
      const sx = i < 2 ? -1 : 1,
        sy = i % 2 ? 1 : -1;
      const x = hookX + sx * FALL_X,
        y = hookY + sy * SHEAVE_R;
      setRod(i, x, y, sheaveZ, bridgeX - hookX, trolleyY - hookY, DRUM_Z - sheaveZ, 0.0014);
      poseSling(4 + i * 4, sx, sy, hookX, hookY, hookZ, yaw, drop);
      setRod(22 + i, bridgeX - sy * 0.088, sx * RAIL_Y + sy * 0.004, 0.12, sy * 0.16, 0, 0.31, 0.003);
      setRoller(
        8 + i,
        bridgeX + sx * GIRDER_X,
        trolleyY + sy * 0.045,
        0.901,
        (sx * Math.PI) / 2,
        (sx * trolleyY) / TROLLEY_WHEEL_R,
        TROLLEY_WHEEL_R,
        0.009,
      );
    }
    for (let i = 0; i < 8; i += 1) {
      const side = i < 4 ? -1 : 1,
        axle = bridgeX + (i & 2 ? 0.0875 : -0.0875) + (i & 1 ? 0.0175 : -0.0175);
      setRoller(
        i,
        axle,
        side * RAIL_Y,
        WHEEL_Z,
        side < 0 ? 0 : Math.PI,
        (-side * bridgeX) / WHEEL_R,
        WHEEL_R,
        0.014,
      );
    }
    for (let i = 0; i < 2; i += 1) {
      const side = i ? 1 : -1;
      setRod(20 + i, bridgeX + side * GIRDER_X, -0.46, 0.889, 0, 0.92, 0, 0.004);
      setRoller(
        12 + i,
        bridgeX,
        trolleyY + side * (SHEAVE_R + DRUM_R),
        DRUM_Z,
        -Math.PI / 2,
        (-side * hookZ) / DRUM_R,
        DRUM_R,
        0.062,
      );
      // Both drums reel equally, so the equaliser sheaves do not turn.
      setRoller(14 + i, hookX + side * FALL_X, hookY, sheaveZ, (side * Math.PI) / 2, 0, SHEAVE_R, 0.008);
    }
    setRod(26, hookX - 0.034, hookY, sheaveZ, 0.068, 0, 0, 0.004);
    rods.instanceMatrix.needsUpdate = rollers.instanceMatrix.needsUpdate = true;
    const wave =
      still || status.stage === 'parked' ? 0 : Math.sin((Math.PI * (h - T.approach[0])) / PULSE);
    lens.emissiveIntensity = 1.4 + 2 * wave * wave;
  };

  let clock = 0,
    lastSeconds = 0,
    shownPhase = 0;
  let shownStill = false,
    disposed = false;
  const advance = (seconds: number, level: number): void => {
    if (!Number.isFinite(seconds)) return;
    let delta = (seconds - lastSeconds) * (MIN_RATE + (1 - MIN_RATE) * level);
    lastSeconds = seconds;
    if (!Number.isFinite(delta)) return;
    if (level === 0) {
      const h = clock % HALF;
      if (stageAt(h) === 'parked') return;
      delta = Math.min(Math.max(0, delta), HALF - h);
    }
    clock = (((clock + delta) % CYCLE) + CYCLE) % CYCLE;
  };
  pose(0, false);

  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const level = Number.isFinite(activity) ? Math.min(1, Math.max(0, activity)) : 0;
      advance(seconds, level);
      const phase = reduced ? (level > 0 ? STILL_PHASE : 0) : clock;
      if (phase === shownPhase && reduced === shownStill) return;
      shownPhase = phase;
      shownStill = reduced;
      pose(phase, reduced);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.remove(...roots);
      for (const resource of owned) resource.dispose();
    },
  };
}
