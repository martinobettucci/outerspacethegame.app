/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * isotopeRack: production-plant storage props for the three isotope stocks.
 *
 *   hydrogen     four slender silver bottles with blue hoods in a square trolley
 *   deuterium    a horizontal green cryogenic tank, banded insulation, two cradles
 *   heavy_water  a silver over blue-violet lined sphere on four thick struts
 *
 * LOCAL AXES. Units are local to `group`. +Y is up, Y=0 is the ground, instruments
 * face +Z. Every pose stays inside X +-0.58, Z +-0.47, Y 0..1.29.
 *
 * STATUS INPUTS, `tick(seconds, fill, activity, reduced)`:
 *   seconds   absolute time. The pose depends on the arguments alone, never on
 *             earlier calls, so seeking, pausing and uneven frames are all safe.
 *   fill      0..1 stock: flag gauge, pressure needle, and the bottle pins
 *             (hydrogen) or float rod (heavy water).
 *   activity  0..1 power: three-digit readout, travel of the copper bleed
 *             couplings, lamp, and the cryocooler rod (deuterium).
 *   reduced   true holds a steady pose which still reports fill and activity.
 * Finite values are clamped; NaN and infinities read as 0.
 *
 * INTEGRATION. Add `group` to a lit scene. Metals need `scene.environment` (or
 * several lights) to look like metal. The renderer is never touched. There are 13
 * draw calls, plus 3 in each shadow pass: only the large static solids cast.
 *
 * OWNERSHIP. A rack owns every mesh, geometry and material it creates and shares
 * none with other racks. `dispose()` frees those and detaches its own meshes; the
 * group stays in its parent and keeps anything the caller added to it.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type IsotopeVariant = 'hydrogen' | 'deuterium' | 'heavy_water';

export interface IsotopeRack {
  readonly group: THREE.Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Seconds for both couplings to complete one bleed each, half a cycle apart. */
export const ISOTOPE_BLEED_SECONDS = 8;
/** Upward travel of a bleed sleeve at full activity, in local units. */
export const ISOTOPE_SLEEVE_TRAVEL = 0.03;
/** Rotation of a bleed handwheel at full activity, in radians. */
export const ISOTOPE_WHEEL_TURN = Math.PI * 1.5;

type Vec3 = readonly [x: number, y: number, z: number];
type Axis = 'x' | 'y' | 'z';

const FINISHES = ['steel', 'paint', 'frame', 'copper', 'dark', 'marking'] as const;
type Finish = (typeof FINISHES)[number];

interface Layout {
  readonly build: (stock: Stock) => void;
  readonly paint: number;
  /** Centre of the console's front face. */
  readonly console: Vec3;
  /** Foot of the flag column; z is the flags' pivot line. */
  readonly gauge: Vec3;
  /** Left valve body; the right one stands COUPLING_PITCH further along X. */
  readonly coupling: Vec3;
  /** Height of the copper manifold feeding both valves. */
  readonly feed: number;
  /** Moving rods: foot height at rest, size, and upward travel. */
  readonly rod: { y: number; radius: number; length: number; travel: number };
  readonly spots: readonly (readonly [x: number, z: number])[];
}

const SIDES = [-1, 1] as const;
const FULL_TURN = Math.PI * 2;
const WHITE = 0xffffff;
const BONE = 0xd8d2bd;
const INK = 0x202427;
const ORANGE = 0xe57a1f;
const YELLOW = 0xf0dc6a;
const RED = 0x9b2a20;

const FLAG_COUNT = 12;
const FLAG_PITCH = 0.035;
const GAUGE_HEIGHT = FLAG_COUNT * FLAG_PITCH;
const COUPLING_PITCH = 0.11;
const DISPLAY_X = -0.093;
const DIAL_X = 0.065;
const DIAL_SWEEP = FULL_TURN / 3;
const LAMP_X = 0.162;
const LAMP_Y = 0.036;
const SLEEVE_REST = 0.053;
const COOLER_SECONDS = 2.4;
const REDUCED_OPENING = 0.5;

/** Vane centres in a digit, x then y, ordered a b c d e f g. */
const VANE_X = [0, 0.016, 0.016, 0, -0.016, -0.016, 0];
const VANE_Y = [0.032, 0.016, -0.016, -0.032, -0.016, 0.016, 0];
/** Bit n set means vane n shows its face. Entry 10 is a blank digit. */
const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x00];
const BLANK = 10;

const LAMP_IDLE = new THREE.Color(0x2fc878);
const LAMP_BLEED = new THREE.Color(0xffa030);

const BOTTLES = [0.135, -0.195].flatMap((z) => SIDES.map((side) => [side * 0.19, z] as const));

const LAYOUTS: Readonly<Record<IsotopeVariant, Layout>> = {
  hydrogen: {
    build: buildHydrogen,
    paint: 0x2457a6,
    console: [-0.12, 0.32, 0.44],
    gauge: [0, 0.48, 0.415],
    coupling: [0.17, 0.3, 0.395],
    feed: 0.215,
    rod: { y: 1.09, radius: 0.014, length: 0.078, travel: 0.05 },
    spots: BOTTLES,
  },
  deuterium: {
    build: buildDeuterium,
    paint: 0x3f7d58,
    console: [-0.3, 0.225, 0.44],
    gauge: [0.42, 0.32, 0.4],
    coupling: [0.08, 0.25, 0.395],
    feed: 0.165,
    rod: { y: 1.01, radius: 0.02, length: 0.11, travel: 0.07 },
    spots: [[-0.15, 0]],
  },
  heavy_water: {
    build: buildHeavyWater,
    paint: 0x5546a8,
    console: [-0.22, 0.225, 0.44],
    gauge: [0.47, 0.36, 0.3],
    coupling: [0.11, 0.24, 0.395],
    feed: 0.155,
    rod: { y: 0.99, radius: 0.013, length: 0.14, travel: 0.11 },
    spots: [[0, -0.06]],
  },
};

// ---------------------------------------------------------------- pure maths

const finite = (value: number): number => (Number.isFinite(value) ? value : 0);
const unit = (value: number): number => Math.min(1, Math.max(0, finite(value)));

function smooth(value: number): number {
  const t = unit(value);
  return t * t * (3 - 2 * t);
}

/** Position within a repeating cycle, valid for negative time too. */
function cycle(turns: number): number {
  const rest = turns % 1;
  return rest < 0 ? rest + 1 : rest;
}

/** Eases 0 to 1 over a..b, holds, then eases back to 0 over c..d. */
function envelope(p: number, a: number, b: number, c: number, d: number): number {
  return smooth((p - a) / (b - a)) * (1 - smooth((p - c) / (d - c)));
}

/** mulberry32. Integer and fractional seeds both spread over the full state. */
function randomFrom(seed: number): () => number {
  const whole = Math.trunc(finite(seed));
  let state = (whole ^ Math.trunc((finite(seed) - whole) * 4294967296)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Euler angles which carry a solid's own +Y onto the given axis. */
function along(axis: Axis): Vec3 {
  if (axis === 'x') return [0, 0, -Math.PI / 2];
  return axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
}

// ----------------------------------------------------------- geometry assembly

/**
 * Collects solids by finish, then merges each finish into one geometry. Solids are
 * centred on x, y, z unless noted. Construction only: nothing here runs per frame.
 */
class Stock {
  private readonly parts = new Map<Finish, THREE.BufferGeometry[]>();
  private readonly random: () => number;
  private readonly grounded: boolean;
  private readonly phase: Vec3;

  /** `grounded` darkens paint near Y=0; moving parts have their own origin. */
  constructor(random: () => number, grounded = false) {
    this.random = random;
    this.grounded = grounded;
    this.phase = [random() * 6, random() * 6, random() * 6];
  }

  add(finish: Finish, solid: THREE.BufferGeometry, at: Vec3, turn: Vec3 = [0, 0, 0], hex = WHITE) {
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn));
    this.place(finish, solid, new THREE.Vector3(...at), rotation, hex);
  }

  /** Box with softened edges, so every edge catches a highlight. */
  box(f: Finish, w: number, h: number, d: number, x: number, y: number, z: number, hex = WHITE) {
    const radius = Math.min(0.008, Math.min(w, h, d) * 0.3);
    this.add(f, new RoundedBoxGeometry(w, h, d, 2, radius), [x, y, z], undefined, hex);
  }

  /** Plain cylinder. */
  rod(f: Finish, r: number, length: number, at: Vec3, axis: Axis = 'y', sides = 24, hex = WHITE) {
    this.add(f, new THREE.CylinderGeometry(r, r, length, sides), at, along(axis), hex);
  }

  /** Machined cylinder with chamfered rims. */
  disc(f: Finish, r: number, length: number, at: Vec3, axis: Axis = 'y', hex = WHITE): void {
    const h = length / 2;
    const c = Math.min(0.004, r * 0.25, h * 0.5);
    const i = r - c;
    const j = h - c;
    // Repeated points keep the rims crisp: lathe normals are smoothed otherwise.
    const profile = [0, -h, i, -h, i, -h, r, -j, r, -j, r, j, r, j, i, h, i, h, 0, h];
    this.lathe(f, profile, r > 0.09 ? 48 : 24, at, axis, hex);
  }

  /** Solid of revolution. `profile` lists radius, y pairs from bottom to top. */
  lathe(f: Finish, profile: number[], sides: number, at: Vec3, axis: Axis = 'y', hex = WHITE) {
    const points: THREE.Vector2[] = [];
    for (let i = 0; i < profile.length; i += 2) {
      points.push(new THREE.Vector2().fromArray(profile, i));
    }
    this.add(f, new THREE.LatheGeometry(points, sides), at, along(axis), hex);
  }

  ring(f: Finish, r: number, tube: number, at: Vec3, turn?: Vec3, arc = FULL_TURN, hex = WHITE) {
    this.add(f, new THREE.TorusGeometry(r, tube, 8, 36, arc), at, turn, hex);
  }

  /** Cylinder between two points. */
  strut(finish: Finish, r: number, from: Vec3, to: Vec3): void {
    const start = new THREE.Vector3(...from);
    const span = new THREE.Vector3(...to).sub(start);
    const solid = new THREE.CylinderGeometry(r, r, span.length(), 20);
    const middle = start.addScaledVector(span, 0.5);
    const up = new THREE.Vector3(0, 1, 0);
    const turn = new THREE.Quaternion().setFromUnitVectors(up, span.normalize());
    this.place(finish, solid, middle, turn, WHITE);
  }

  /** Smooth pipe through `path`, a flat list of x, y, z triples. */
  hose(finish: Finish, r: number, path: number[]): void {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < path.length; i += 3) points.push(new THREE.Vector3().fromArray(path, i));
    const curve = new THREE.CatmullRomCurve3(points);
    this.add(finish, new THREE.TubeGeometry(curve, points.length * 8, r, 10), [0, 0, 0]);
  }

  take(finish: Finish): THREE.BufferGeometry {
    const parts = this.parts.get(finish) ?? [];
    const merged = mergeGeometries(parts, false) as THREE.BufferGeometry | null;
    if (merged === null) throw new Error(`isotopeRack: cannot merge finish "${finish}"`);
    for (const solid of parts) solid.dispose();
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }

  private place(
    finish: Finish,
    solid: THREE.BufferGeometry,
    at: THREE.Vector3,
    turn: THREE.Quaternion,
    hex: number,
  ): void {
    // Merging requires matching layouts: indexed, position + normal + colour.
    solid.deleteAttribute('uv');
    if (solid.index === null) {
      const { count } = solid.getAttribute('position');
      solid.setIndex(Array.from({ length: count }, (_, index) => index));
    }
    solid.applyMatrix4(new THREE.Matrix4().compose(at, turn, new THREE.Vector3(1, 1, 1)));
    this.weather(solid, new THREE.Color(hex));
    this.parts.set(finish, [...(this.parts.get(finish) ?? []), solid]);
  }

  /** Seeded albedo: a batch shade per part, soft mottling, dirt by the floor. */
  private weather(solid: THREE.BufferGeometry, tint: THREE.Color): void {
    const position = solid.getAttribute('position');
    const colours = new Float32Array(position.count * 3);
    const [a, b, c] = this.phase;
    const batch = 0.93 + this.random() * 0.07;
    for (let i = 0; i < position.count; i += 1) {
      const y = position.getY(i);
      const across = Math.sin(position.getX(i) * 23 + a) * Math.sin(position.getZ(i) * 21 + c);
      const dirt = this.grounded ? 0.78 + 0.22 * smooth(y / 0.28) : 1;
      const shade = batch * dirt * (0.97 + 0.03 * across * Math.sin(y * 19 + b));
      colours[i * 3] = tint.r * shade;
      colours[i * 3 + 1] = tint.g * shade;
      colours[i * 3 + 2] = tint.b * shade;
    }
    solid.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  }
}

/** Small box whose +Z and -Z faces are coloured, with dark edges. */
function twoFaced(w: number, h: number, d: number, front: number, back: number) {
  const solid = new THREE.BoxGeometry(w, h, d);
  const normal = solid.getAttribute('normal');
  const colours: number[] = [];
  const tint = new THREE.Color();
  for (let i = 0; i < normal.count; i += 1) {
    const facing = Math.round(normal.getZ(i));
    tint.set(facing === 1 ? front : facing === -1 ? back : INK);
    colours.push(tint.r, tint.g, tint.b);
  }
  solid.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return solid;
}

// ------------------------------------------------------------- common hardware

function buildConsole(stock: Stock, [x, y, z]: Vec3): void {
  stock.box('frame', 0.4, 0.17, 0.07, x, y, z - 0.035);

  // Vane display: black well inside a raised steel surround.
  const well = x + DISPLAY_X;
  stock.box('dark', 0.17, 0.1, 0.01, well, y, z + 0.002);
  for (const side of SIDES) {
    stock.box('steel', 0.186, 0.008, 0.022, well, y + side * 0.054, z + 0.007);
    stock.box('steel', 0.008, 0.116, 0.022, well + side * 0.089, y, z + 0.007);
    for (const sy of SIDES) {
      stock.rod('steel', 0.005, 0.006, [x + side * 0.19, y + sy * 0.075, z + 0.002], 'z', 6);
    }
  }

  // Pressure dial: nine raised marks over 240 degrees, the lowest two red.
  const dial = x + DIAL_X;
  stock.ring('steel', 0.056, 0.006, [dial, y, z + 0.006]);
  stock.rod('marking', 0.054, 0.008, [dial, y, z + 0.003], 'z', 36, BONE);
  for (let i = 0; i < 9; i += 1) {
    const a = DIAL_SWEEP * (1 - i / 4);
    const at: Vec3 = [dial - Math.sin(a) * 0.044, y + Math.cos(a) * 0.044, z + 0.0078];
    const mark = new THREE.BoxGeometry(i % 4 === 0 ? 0.005 : 0.003, 0.011, 0.002);
    stock.add('marking', mark, at, [0, 0, a], i < 2 ? RED : INK);
  }

  // Lamp collar and selector knob.
  stock.ring('steel', 0.025, 0.004, [x + LAMP_X, y + LAMP_Y, z + 0.003]);
  stock.disc('dark', 0.018, 0.02, [x + LAMP_X, y - 0.038, z + 0.01], 'z');
  stock.box('marking', 0.004, 0.014, 0.003, x + LAMP_X, y - 0.033, z + 0.02, BONE);
}

/** Magnetic level gauge: flag channel in front, float chamber behind. */
function buildGauge(stock: Stock, [x, y, z]: Vec3): void {
  const middle = y + GAUGE_HEIGHT / 2;
  const half = GAUGE_HEIGHT / 2 + 0.05;
  stock.box('dark', 0.05, GAUGE_HEIGHT + 0.02, 0.008, x, middle, z - 0.021);
  stock.rod('steel', 0.017, half * 2, [x, middle, z - 0.042]);
  for (const side of SIDES) {
    stock.box('steel', 0.008, GAUGE_HEIGHT + 0.03, 0.036, x + side * 0.027, middle, z - 0.007);
    stock.disc('steel', 0.024, 0.014, [x, middle + side * half, z - 0.042]);
  }
  for (let quarter = 0; quarter <= 4; quarter += 1) {
    const mark = y + (GAUGE_HEIGHT * quarter) / 4;
    stock.box('marking', 0.008, 0.004, 0.004, x + 0.027, mark, z + 0.011, BONE);
  }
}

/** Fixed half of both bleed couplings, on their copper manifold. */
function buildCouplings(stock: Stock, [left, y, z]: Vec3, feed: number): void {
  stock.rod('copper', 0.014, 0.21, [left + 0.065, feed, z], 'x');
  for (const end of [left - 0.04, left + 0.17]) {
    stock.disc('copper', 0.02, 0.018, [end, feed, z], 'x');
  }
  for (const x of [left, left + COUPLING_PITCH]) {
    stock.disc('copper', 0.026, 0.05, [x, y, z], 'z');
    stock.disc('steel', 0.015, 0.02, [x, y, z + 0.033], 'z');
    stock.rod('copper', 0.012, y - feed, [x, (y + feed) / 2, z]);
    stock.rod('steel', 0.011, 0.13, [x, y + 0.065, z]);
    stock.rod('copper', 0.023, 0.022, [x, y + 0.04, z], 'y', 6);
    stock.disc('steel', 0.016, 0.012, [x, y + 0.129, z]);
  }
}

// ------------------------------------------------------------ variant bodywork

function buildHydrogen(stock: Stock): void {
  // Square trolley: deck, four casters, posts, two tiers of rails, push bar.
  stock.box('frame', 0.84, 0.035, 0.8, 0, 0.135, 0);
  stock.box('paint', 0.8, 0.018, 0.006, 0, 0.135, 0.402);
  for (const sx of SIDES) {
    for (const sz of SIDES) {
      stock.disc('dark', 0.052, 0.036, [sx * 0.35, 0.052, sz * 0.32], 'x');
      stock.disc('steel', 0.022, 0.042, [sx * 0.35, 0.052, sz * 0.32], 'x');
      for (const side of SIDES) {
        stock.box('frame', 0.006, 0.075, 0.04, sx * 0.35 + side * 0.026, 0.082, sz * 0.32);
      }
      stock.box('frame', 0.035, 0.72, 0.035, sx * 0.39, 0.51, sz * 0.37);
      stock.box('dark', 0.04, 0.014, 0.04, sx * 0.39, 0.872, sz * 0.37);
    }
    for (const y of [0.3, 0.8]) {
      stock.box('frame', 0.78, 0.032, 0.026, 0, y, sx * 0.37);
      stock.box('frame', 0.026, 0.032, 0.74, sx * 0.39, y, 0);
    }
    stock.strut('steel', 0.013, [sx * 0.3, 0.8, -0.38], [sx * 0.3, 1.02, -0.44]);
  }
  stock.rod('steel', 0.013, 0.63, [0, 1.02, -0.44], 'x');
  stock.rod('dark', 0.018, 0.32, [0, 1.02, -0.44], 'x');

  const bottle = [
    0, 0, 0.105, 0, 0.122, 0.012, 0.125, 0.03, 0.125, 0.7, 0.123, 0.74, 0.112, 0.785, 0.092, 0.82,
    0.068, 0.843, 0.05, 0.856, 0.046, 0.87, 0.046, 0.9, 0, 0.9,
  ];
  const hood = [
    0.064, 0, 0.072, 0, 0.074, 0.006, 0.074, 0.03, 0.069, 0.04, 0.066, 0.12, 0.06, 0.15, 0.046,
    0.17, 0.026, 0.18, 0, 0.18,
  ];
  for (const [x, z] of BOTTLES) {
    stock.lathe('steel', bottle, 40, [x, 0.152, z]);
    stock.lathe('paint', hood, 32, [x, 0.985, z]);
    stock.disc('dark', 0.131, 0.02, [x, 0.162, z]);
    stock.rod('frame', 0.128, 0.028, [x, 0.6, z], 'y', 40);
    stock.box('steel', 0.04, 0.036, 0.012, x, 0.6, z + 0.128);
    stock.rod('marking', 0.1262, 0.07, [x, 0.74, z], 'y', 40, BONE);
    stock.rod('dark', 0.011, 0.139, [x, 1.065, z], 'x', 16);
    stock.rod('dark', 0.011, 0.139, [x, 1.065, z], 'z', 16);
    // Pigtail from the central header into the hood.
    const sx = Math.sign(x);
    const sz = Math.sign(z);
    const bend = [sx * 0.06, 1, sz * 0.05 - 0.03];
    stock.hose('copper', 0.008, [0, 0.93, -0.03, ...bend, sx * 0.145, 1.03, sz * 0.127 - 0.03]);
  }
  stock.rod('copper', 0.014, 0.778, [0, 0.541, -0.03]);
  stock.disc('copper', 0.026, 0.05, [0, 0.93, -0.03]);

  // Bleed feed between the front bottles, and the console cable.
  const feed = [0.13, 0.215, 0.395, 0.04, 0.21, 0.33, 0, 0.205, 0.2, 0, 0.205, -0.03];
  stock.hose('copper', 0.011, feed);
  stock.hose('dark', 0.009, [-0.28, 0.25, 0.4, -0.33, 0.2, 0.36, -0.35, 0.15, 0.32]);
}

function buildDeuterium(stock: Stock): void {
  const axisY = 0.66;

  // Pressure vessel: straight barrel with elliptical ends, laid along X.
  const vessel: number[] = [];
  for (let i = 0; i <= 17; i += 1) {
    const a = ((i < 9 ? i : 17 - i) / 8) * (Math.PI / 2);
    const end = 0.38 + 0.13 * Math.cos(a);
    vessel.push(0.255 * Math.sin(a), i < 9 ? -end : end);
  }
  stock.lathe('paint', vessel, 56, [0, axisY, 0], 'x');

  // Insulation jackets, with steel straps over the joints.
  const jacket = [
    0.25, -0.084, 0.264, -0.084, 0.27, -0.076, 0.27, 0.076, 0.264, 0.084, 0.25, 0.084,
  ];
  for (const x of [-0.27, -0.09, 0.09, 0.27]) {
    stock.lathe('paint', jacket, 56, [x, axisY, 0], 'x', 0xd6e6da);
  }
  for (const x of [-0.36, -0.18, 0, 0.18, 0.36]) {
    stock.rod('steel', 0.277, 0.024, [x, axisY, 0], 'x', 56);
    stock.box('steel', 0.034, 0.05, 0.012, x, axisY, 0.279);
  }

  // Two cradles with real concave saddles, on cross beams and long skids.
  const outline = [-0.3, 0.075, 0.3, 0.075, 0.262, 0.52];
  for (let i = 0; i <= 14; i += 1) {
    const a = ((-35 - (110 * i) / 14) * Math.PI) / 180;
    outline.push(0.275 * Math.cos(a), axisY + 0.275 * Math.sin(a));
  }
  outline.push(-0.262, 0.52);
  const shape = new THREE.Shape();
  for (let i = 0; i < outline.length; i += 2) {
    const point = new THREE.Vector2().fromArray(outline, i);
    if (i === 0) shape.moveTo(point.x, point.y);
    else shape.lineTo(point.x, point.y);
  }
  const bevel = { bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 2 };
  for (const side of SIDES) {
    const saddle = new THREE.ExtrudeGeometry(shape, { depth: 0.058, ...bevel });
    stock.add('frame', saddle, [side * 0.27 - 0.029, 0, 0], [0, Math.PI / 2, 0]);
    stock.rod('dark', 0.2735, 0.084, [side * 0.27, axisY, 0], 'x', 56);
    stock.box('frame', 0.11, 0.08, 0.82, side * 0.27, 0.04, 0);
    stock.box('frame', 1.06, 0.05, 0.05, 0, 0.095, side * 0.36);
    stock.box('frame', 0.04, 0.05, 0.03, side * 0.36, 0.95, 0);

    // Bolted end closures.
    stock.disc('steel', 0.075, 0.03, [side * 0.515, axisY, 0], 'x');
    stock.disc('steel', 0.04, 0.05, [side * 0.54, axisY, 0], 'x');
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const at: Vec3 = [side * 0.533, axisY + 0.058 * Math.sin(a), 0.058 * Math.cos(a)];
      stock.rod('steel', 0.008, 0.012, at, 'x', 6);
    }
  }

  // Finned cryocooler turret (its displacer rod is a moving part), relief line.
  stock.rod('steel', 0.05, 0.15, [-0.15, 0.975, 0], 'y', 32);
  for (const y of [0.96, 0.982, 1.004, 1.026]) stock.disc('steel', 0.085, 0.007, [-0.15, y, 0]);
  stock.disc('paint', 0.06, 0.045, [-0.15, 1.0775, 0]);
  stock.rod('copper', 0.014, 0.12, [0.2, 0.96, 0]);
  stock.disc('steel', 0.026, 0.03, [0.2, 1.03, 0]);
  stock.hose('copper', 0.01, [0.2, 1.03, 0, 0.215, 1.085, 0, 0.27, 1.09, 0, 0.3, 1.04, 0]);

  // Gauge tappings and post, console stand, bleed bracket and feed, cooler cable.
  stock.strut('steel', 0.011, [0.42, 0.5, 0.358], [0.42, 0.5, 0.15]);
  stock.strut('steel', 0.011, [0.42, 0.76, 0.358], [0.42, 0.76, 0.18]);
  stock.box('frame', 0.03, 0.17, 0.02, 0.42, 0.19, 0.358);
  stock.box('frame', 0.3, 0.1, 0.03, -0.3, 0.15, 0.375);
  stock.box('frame', 0.14, 0.06, 0.02, 0.135, 0.135, 0.374);
  const feed = [0.04, 0.165, 0.395, -0.01, 0.2, 0.28, 0, 0.32, 0.1, 0, 0.43, 0];
  stock.hose('copper', 0.011, feed);
  const cable = [
    -0.45, 0.25, 0.375, -0.455, 0.5, 0.33, -0.45, 0.78, 0.28, -0.36, 0.95, 0.13, -0.19, 0.985, 0.02,
  ];
  stock.hose('dark', 0.009, cable);
}

function buildHeavyWater(stock: Stock): void {
  const centre: Vec3 = [0, 0.66, -0.06];
  const [cx, cy, cz] = centre;
  const radius = 0.35;
  const quarter = Math.PI / 2;

  // Silver upper shell on a blue-violet lined lower shell, with weld seams.
  const upper = new THREE.SphereGeometry(radius, 56, 18, 0, FULL_TURN, 0, quarter);
  const lower = new THREE.SphereGeometry(radius, 56, 18, 0, FULL_TURN, quarter, quarter);
  stock.add('steel', upper, centre);
  stock.add('paint', lower, centre);
  for (let i = 0; i < 3; i += 1) {
    const heading = (i * Math.PI) / 3 + Math.PI / 6;
    stock.ring('steel', radius, 0.004, centre, [0, heading, 0], Math.PI);
    stock.ring('paint', radius, 0.004, centre, [0, heading, Math.PI], Math.PI);
  }

  // Bolted equator: two flanges squeezing a gasket.
  for (const side of SIDES) stock.disc('steel', 0.385, 0.016, [cx, cy + side * 0.012, cz]);
  stock.rod('dark', 0.378, 0.01, centre, 'y', 48);
  for (let i = 0; i < 16; i += 1) {
    const a = ((i + 0.5) * Math.PI) / 8;
    const at: Vec3 = [cx + 0.368 * Math.sin(a), cy, cz + 0.368 * Math.cos(a)];
    stock.rod('steel', 0.011, 0.058, at, 'y', 6);
  }

  // Four thick splayed struts on a low skid.
  for (const sx of SIDES) {
    stock.box('frame', 0.1, 0.07, 0.82, sx * 0.34, 0.035, 0);
    stock.box('frame', 0.78, 0.05, 0.06, 0, 0.045, sx * 0.36);
    for (const sz of SIDES) {
      const along = (t: number): Vec3 => [
        sx * (0.34 - 0.115 * t),
        0.06 + 0.52 * t,
        cz + sz * (0.29 - 0.1 * t),
      ];
      stock.strut('frame', 0.042, along(0), along(1));
      stock.strut('steel', 0.05, along(0.44), along(0.54));
      stock.disc('steel', 0.062, 0.03, [sx * 0.34, 0.085, cz + sz * 0.29]);
    }
  }

  // Hatch, float guide and vent; the float rod itself is a moving part.
  stock.disc('steel', 0.085, 0.06, [cx, 1.02, cz]);
  stock.disc('paint', 0.105, 0.022, [cx, 1.055, cz]);
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const at: Vec3 = [cx + 0.09 * Math.sin(a), 1.069, cz + 0.09 * Math.cos(a)];
    stock.rod('steel', 0.007, 0.012, at, 'y', 6);
  }
  stock.disc('steel', 0.022, 0.07, [cx, 1.09, cz]);
  stock.hose('copper', 0.01, [0.055, 1.05, cz, 0.055, 1.12, cz, 0.1, 1.15, cz, 0.14, 1.1, cz]);

  // Gauge tappings and brace, console stand, bleed bracket, drain, cable.
  stock.strut('steel', 0.012, [0.47, 0.42, 0.258], [0.2, 0.48, 0.08]);
  stock.strut('steel', 0.012, [0.47, 0.76, 0.258], [0.22, 0.76, 0.08]);
  stock.strut('frame', 0.014, [0.37, 0.05, 0.28], [0.47, 0.33, 0.258]);
  stock.box('frame', 0.3, 0.12, 0.03, -0.22, 0.12, 0.375);
  stock.box('frame', 0.16, 0.1, 0.02, 0.165, 0.115, 0.374);
  stock.disc('copper', 0.05, 0.03, [cx, 0.305, cz]);
  const drain = [0, 0.3, cz, 0.005, 0.2, 0.02, 0.03, 0.155, 0.25, 0.07, 0.155, 0.395];
  stock.hose('copper', 0.011, drain);
  const cable = [
    -0.38, 0.2, 0.38, -0.44, 0.32, 0.34, -0.43, 0.55, 0.22, -0.36, 0.7, 0.14, -0.25, 0.85, 0.05,
  ];
  stock.hose('dark', 0.009, cable);
}

// --------------------------------------------------------------- moving parts

/** Knurled copper sleeve, open bore, foot at the origin. */
function sleeveGeometry(random: () => number): THREE.BufferGeometry {
  const stock = new Stock(random);
  const profile = [
    0.0125, 0, 0.019, 0, 0.019, 0, 0.021, 0.003, 0.021, 0.012, 0.0185, 0.015, 0.0185, 0.021, 0.021,
    0.024, 0.021, 0.033, 0.019, 0.036, 0.019, 0.036, 0.0125, 0.036, 0.0125, 0.036, 0.0125, 0,
  ];
  stock.lathe('copper', profile, 28, [0, 0, 0]);
  return stock.take('copper');
}

/** Red handwheel turning about Z; one pale stud makes its angle readable. */
function wheelGeometry(random: () => number): THREE.BufferGeometry {
  const stock = new Stock(random);
  stock.ring('marking', 0.032, 0.005, [0, 0, 0], undefined, FULL_TURN, RED);
  stock.disc('marking', 0.01, 0.014, [0, 0, 0], 'z', RED);
  for (let i = 0; i < 3; i += 1) {
    const a = (i * FULL_TURN) / 3;
    const at: Vec3 = [-Math.sin(a) * 0.018, Math.cos(a) * 0.018, 0];
    stock.add('marking', new THREE.BoxGeometry(0.006, 0.026, 0.006), at, [0, 0, a], RED);
  }
  const stud = new THREE.SphereGeometry(0.007, 14, 10);
  stock.add('marking', stud, [0, 0.032, 0.004], undefined, BONE);
  return stock.take('marking');
}

/** Dial pointer along +Y, turning about Z. */
function needleGeometry(random: () => number): THREE.BufferGeometry {
  const stock = new Stock(random);
  stock.box('marking', 0.005, 0.05, 0.003, 0, 0.019, 0, RED);
  stock.disc('marking', 0.009, 0.007, [0, 0, 0], 'z', INK);
  return stock.take('marking');
}

/** Rod with its foot at the origin; its coloured bands make the travel visible. */
function rodGeometry(random: () => number, radius: number, length: number): THREE.BufferGeometry {
  const stock = new Stock(random);
  const band = length / 5;
  for (let i = 0; i < 5; i += 1) {
    const hex = i % 2 === 0 ? ORANGE : BONE;
    stock.rod('marking', radius, band, [0, (i + 0.5) * band, 0], 'y', 20, hex);
  }
  stock.disc('marking', radius * 1.25, 0.012, [0, length, 0], 'y', ORANGE);
  return stock.take('marking');
}

/** Instances sharing one draw call, uploaded only when a matrix really changed. */
class Pool {
  readonly mesh: THREE.InstancedMesh;
  private readonly pose: Float32Array;
  private dirty = false;

  constructor(solid: THREE.BufferGeometry, material: THREE.Material, spots: readonly Vec3[]) {
    this.mesh = new THREE.InstancedMesh(solid, material, spots.length);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Fixed bounds over the whole prop: culling stays right while instances move.
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.645, 0), 1);
    const matrix = new THREE.Matrix4();
    spots.forEach((at, index) => {
      this.mesh.setMatrixAt(index, matrix.makeTranslation(...at));
    });
    this.pose = this.mesh.instanceMatrix.array as Float32Array;
  }

  /** Writes one column-major matrix element. `+ 0` turns -0 into 0. */
  set(instance: number, element: number, value: number): void {
    const index = instance * 16 + element;
    const next = Math.fround(value) + 0;
    if (this.pose[index] === next) return;
    this.pose[index] = next;
    this.dirty = true;
  }

  /** Rotates one instance in place, about X or about Z. */
  turn(instance: number, axis: 'x' | 'z', angle: number): void {
    const first = axis === 'x' ? 5 : 0;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.set(instance, first, cos);
    this.set(instance, first + 1, sin);
    this.set(instance, first + 4, -sin);
    this.set(instance, first + 5, cos);
  }

  commit(): void {
    if (this.dirty) this.mesh.instanceMatrix.needsUpdate = true;
    this.dirty = false;
  }
}

/** Shows a digit: lit vanes turn face-on, the others edge-on, about their length. */
function poseDigit(vanes: Pool, place: number, digit: number): void {
  const mask = DIGITS[digit] ?? 0;
  for (let segment = 0; segment < 7; segment += 1) {
    const vane = place * 7 + segment;
    const upright = segment % 3 === 0 ? 0 : 1;
    const lit = (mask >> segment) & 1;
    vanes.set(vane, 0, 1 - upright);
    vanes.set(vane, 1, upright);
    vanes.set(vane, 4, -lit * upright);
    vanes.set(vane, 5, lit * (1 - upright));
    vanes.set(vane, 6, 1 - lit);
    vanes.set(vane, 8, (1 - lit) * upright);
    vanes.set(vane, 9, (lit - 1) * (1 - upright));
    vanes.set(vane, 10, lit);
  }
}

// --------------------------------------------------------------------- factory

function pbr(color: number, roughness: number, metalness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true });
}

export function isotopeRack(seed: number, variant: IsotopeVariant): IsotopeRack {
  if (!Object.hasOwn(LAYOUTS, variant)) {
    throw new RangeError(`isotopeRack: unknown variant "${String(variant)}"`);
  }
  const layout = LAYOUTS[variant];
  const { rod } = layout;
  const [consoleX, consoleY, consoleZ] = layout.console;
  const [gaugeX, gaugeY, gaugeZ] = layout.gauge;
  const [valveX, valveY, valveZ] = layout.coupling;
  const random = randomFrom(seed);
  const phase = random();

  const group = new THREE.Group();
  group.name = `isotopeRack:${variant}`;
  const meshes: THREE.Mesh[] = [];
  function own(name: string, mesh: THREE.Mesh): void {
    mesh.name = `isotope:${name}`;
    mesh.receiveShadow = true;
    meshes.push(mesh);
    group.add(mesh);
  }

  const materials: Record<Finish, THREE.MeshStandardMaterial> = {
    steel: pbr(0xc3c7ca, 0.33, 0.88),
    paint: pbr(layout.paint, 0.4, 0.05),
    frame: pbr(0x454b52, 0.58, 0.2),
    copper: pbr(0xbd7450, 0.31, 0.9),
    dark: pbr(0x1b1d1f, 0.78, 0),
    marking: pbr(WHITE, 0.62, 0),
  };
  const lampMaterial = new THREE.MeshStandardMaterial({ color: 0x31443a, roughness: 0.22 });

  // Static solids: one merged mesh per finish.
  const stock = new Stock(random, true);
  layout.build(stock);
  buildConsole(stock, layout.console);
  buildGauge(stock, layout.gauge);
  buildCouplings(stock, layout.coupling, layout.feed);
  for (const finish of FINISHES) {
    const mesh = new THREE.Mesh(stock.take(finish), materials[finish]);
    mesh.castShadow = finish === 'steel' || finish === 'paint' || finish === 'frame';
    own(finish, mesh);
  }

  const { copper, marking } = materials;
  const flagSpots = Array.from({ length: FLAG_COUNT }, (_, i): Vec3 => {
    return [gaugeX, gaugeY + (i + 0.5) * FLAG_PITCH, gaugeZ];
  });
  const vaneSpots = Array.from({ length: 21 }, (_, i): Vec3 => {
    const digitX = consoleX + DISPLAY_X + (Math.floor(i / 7) - 1) * 0.052;
    return [digitX + (VANE_X[i % 7] ?? 0), consoleY + (VANE_Y[i % 7] ?? 0), consoleZ + 0.013];
  });
  const valves = [valveX, valveX + COUPLING_PITCH];
  const sleeveSpots = valves.map((x): Vec3 => [x, valveY + SLEEVE_REST, valveZ]);
  const wheelSpots = valves.map((x): Vec3 => [x, valveY, valveZ + 0.05]);
  const rodSpots = layout.spots.map(([x, z]): Vec3 => [x, rod.y, z]);

  const flags = new Pool(twoFaced(0.038, 0.03, 0.006, INK, ORANGE), marking, flagSpots);
  const vanes = new Pool(twoFaced(0.026, 0.009, 0.003, YELLOW, YELLOW), marking, vaneSpots);
  const sleeves = new Pool(sleeveGeometry(random), copper, sleeveSpots);
  const wheels = new Pool(wheelGeometry(random), marking, wheelSpots);
  const rods = new Pool(rodGeometry(random, rod.radius, rod.length), marking, rodSpots);
  own('flags', flags.mesh);
  own('vanes', vanes.mesh);
  own('sleeves', sleeves.mesh);
  own('wheels', wheels.mesh);
  own('rods', rods.mesh);

  const needle = new THREE.Mesh(needleGeometry(random), marking);
  needle.position.set(consoleX + DIAL_X, consoleY, consoleZ + 0.012);
  own('needle', needle);

  const lens = new THREE.SphereGeometry(0.023, 24, 10, 0, FULL_TURN, 0, Math.PI / 2);
  lens.rotateX(Math.PI / 2).scale(1, 1, 0.8);
  const lamp = new THREE.Mesh(lens, lampMaterial);
  lamp.position.set(consoleX + LAMP_X, consoleY + LAMP_Y, consoleZ + 0.001);
  own('lamp', lamp);

  const rodCount = rodSpots.length;
  let disposed = false;

  function rodLift(index: number, time: number, level: number, power: number, reduced: boolean) {
    if (variant === 'hydrogen') return smooth(level * rodCount - index);
    if (variant === 'heavy_water') return level;
    if (reduced) return power * REDUCED_OPENING;
    return power * 0.5 * (1 - Math.cos(cycle(time / COOLER_SECONDS + phase) * FULL_TURN));
  }

  function tick(seconds: number, fill: number, activity: number, reduced: boolean): void {
    if (disposed) return;
    const time = finite(seconds);
    const level = unit(fill);
    const power = unit(activity);

    // Bleeds: the wheel unlocks before its sleeve lifts and locks after it seats.
    let flow = 0;
    for (let i = 0; i < 2; i += 1) {
      const p = cycle(time / ISOTOPE_BLEED_SECONDS + phase + i * 0.5);
      const turn = power * (reduced ? REDUCED_OPENING : envelope(p, 0.02, 0.16, 0.42, 0.56));
      const lift = power * (reduced ? REDUCED_OPENING : envelope(p, 0.1, 0.2, 0.36, 0.48));
      wheels.turn(i, 'z', turn * ISOTOPE_WHEEL_TURN);
      sleeves.set(i, 13, valveY + SLEEVE_REST + lift * ISOTOPE_SLEEVE_TRAVEL);
      flow = Math.max(flow, lift);
    }

    // Flags roll over one after another as the float passes them.
    for (let i = 0; i < FLAG_COUNT; i += 1) {
      flags.turn(i, 'x', Math.PI * smooth(level * FLAG_COUNT - i));
    }
    for (let i = 0; i < rodCount; i += 1) {
      rods.set(i, 13, rod.y + rodLift(i, time, level, power, reduced) * rod.travel);
    }

    const percent = Math.round(power * 100);
    poseDigit(vanes, 0, percent === 100 ? 1 : BLANK);
    poseDigit(vanes, 1, percent >= 10 ? Math.floor(percent / 10) % 10 : BLANK);
    poseDigit(vanes, 2, percent % 10);

    wheels.commit();
    sleeves.commit();
    flags.commit();
    rods.commit();
    vanes.commit();

    // Line pressure follows the stock and sags while a bleed is open.
    needle.rotation.z = DIAL_SWEEP * (1 - 2 * level * (1 - 0.14 * flow));

    // Dim by design: the lamp stays below 1 and never changes abruptly.
    lampMaterial.emissive.lerpColors(LAMP_IDLE, LAMP_BLEED, flow);
    lampMaterial.emissiveIntensity = 0.15 + 0.3 * power + 0.35 * flow;
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    for (const mesh of meshes) {
      group.remove(mesh);
      mesh.geometry.dispose();
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    }
    for (const finish of FINISHES) materials[finish].dispose();
    lampMaterial.dispose();
  }

  tick(0, 0, 0, true);
  return { group, tick, dispose };
}
