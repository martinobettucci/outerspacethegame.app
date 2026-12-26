/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * substratePack: hero inventory prop for raw substrate stock.
 *
 * An open-fronted ceramic travel cassette stands on a magnetic floor skid. Its
 * +X wall is a sealed double skin, and a gearmotor swings a spring-loaded shoe
 * against that wall to prove the seal. The load is unmistakable by shape alone:
 *   carbon   graphite honeycomb blocks, nested hexagons, cells facing +Z
 *   silicon  indigo wafers, thin tilted discs in a slotted carrier
 *   lithium  pink pressed tins, two columns with ribbed lids
 *
 * LOCAL AXES (units are local to the parent group)
 *   +Y up, ground at Y = 0; +Z is the front; the test rig stands on the +X side.
 *   Envelope: |X| <= .58, |Z| <= .47, 0 <= Y <= 1.29, in every pose.
 *
 * INTEGRATION
 *   const pack = substratePack(seed, 'carbon');
 *   parent.add(pack.group);
 *   pack.tick(clockSeconds, stock / capacity, workload, prefersReducedMotion);
 *   pack.dispose();
 *   The host owns lights, environment map, shadows, camera and renderer. The
 *   metals want an environment map but keep some diffuse colour without one.
 *
 * STATUS INPUTS
 *   seconds   absolute time. The pose is a pure function of the arguments, so
 *             seeking, repeating and frame rate never matter. t = 0 starts a
 *             test; add an offset per prop to desynchronise a row of them.
 *   fill      0..1. Whole units are shown: a non-zero stock never looks empty,
 *             an incomplete one never looks full. The slider on the front left
 *             post carries the exact, continuous value.
 *   activity  0..1. Depth of the pressure stroke. 0 parks the arm; the shoe
 *             reaches the wall from about .15; the dial then follows the load.
 *   reduced   true freezes the arm in its held pose (parked if activity is 0),
 *             independent of time. Fill and activity remain readable.
 *   NaN reads as 0, out-of-range values are clamped, non-finite time reads as 0.
 *
 * OWNERSHIP
 *   Every geometry, material and instance buffer is created here once, belongs
 *   to this pack alone and is released by dispose(), which may be called again
 *   safely. dispose() hides the group but leaves it attached: the host detaches
 *   it. Objects the host adds to the group are never touched.
 */
import {
  BufferAttribute,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  Quaternion,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type SubstrateVariant = 'carbon' | 'silicon' | 'lithium';

export interface SubstratePack {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Spot = readonly [number, number, number];
type Random = () => number;

// ---------------------------------------------------------------- dimensions

/** Cassette: interior centred on CX, usable half width .34, half depth .285. */
const CX = -0.12;
const FLOOR = 0.226;
const WALL_LEFT = -0.48;
const WALL_RIGHT = 0.24;
const WALL_FACE = 0.26;

/** Pressure rig. X values are at rest; the stroke runs towards -X. */
const RIG_Z = 0.12;
const PIVOT_Y = 0.21;
const LINK = 0.36;
const LEAN = 0.04;
const BOSS_X = 0.275;
const BOSS_Y = PIVOT_Y + LINK;
const GAP = 0.045;
const SQUEEZE = 0.035;
const SHOE_DEPTH = 0.03;
const SPRING_FREE = 0.075;
const SHOE_X = BOSS_X + GAP;
const CARRIAGE_X = SHOE_X + SHOE_DEPTH + SPRING_FREE;
const PIN_FRONT = 0.02;
const PIN_REAR = 0.08;
const PIVOT_FRONT = CARRIAGE_X + PIN_FRONT - LEAN;
const PIVOT_REAR = CARRIAGE_X + PIN_REAR - LEAN;
const MOTOR_FRONT = 0.362;
/** Share of the overtravel taken by the wall diaphragm; the spring takes the rest. */
const COMPLIANCE = 0.15;
/** Motor turns per turn of the drive link. */
const GEAR_RATIO = 36;
const REST_ANGLE = Math.asin(-LEAN / LINK);

/** Dial and level gauge. */
const DIAL_X = 0.44;
const DIAL_Y = 0.9;
const DIAL_Z = -0.12;
const DIAL_START = 2.2;
const DIAL_SWEEP = 4.4;
const LEVEL_LOW = 0.25;
const LEVEL_HIGH = 0.99;

/** Test cycle in seconds: approach, press, hold, release, retract, rest. */
const PERIOD = 6;
const APPROACH_FROM = 0.4;
const APPROACH_TO = 1.6;
const PRESS_TO = 2.6;
const RELEASE_FROM = 4;
const RELEASE_TO = 4.6;
const RETRACT_TO = 5.6;
/** Activity from which the shoe covers the whole gap. */
const ENGAGE_AT = 0.15;

/** Loads. */
const HEX_PITCH = 0.125;
const HEX_WIDTH = HEX_PITCH * Math.sqrt(3);
const HEX_RADIUS = 0.1225;
const WAFER_RADIUS = 0.27;
const WAFER_TILT = 0.17;
const WAFER_PITCH = 0.053;
const TIN_PITCH = 0.155;

const NO_TURN: Spot = [0, 0, 0];
const ALONG_X: Spot = [0, 0, Math.PI / 2];
const ALONG_Z: Spot = [Math.PI / 2, 0, 0];

const TONE = {
  ceramic: 0xd9d6cb,
  ceramicShade: 0xc6c3b8,
  ivory: 0xe6e0cc,
  frame: 0x39424a,
  frameDark: 0x262c31,
  ochre: 0xb9852f,
  signal: 0xa8392b,
  steel: 0xa9adb0,
  steelDark: 0x74797d,
  copper: 0xa8683f,
  rubber: 0x1d1f21,
  liner: 0x2a2c2e,
  graphite: 0x34373b,
  wafer: 0x3d429f,
  tin: 0xd792a5,
  tinShade: 0xc27f93,
} as const;

const DIE_TONES = [0x4a42b4, 0x3a55ab, 0x5a48ba] as const;

// ------------------------------------------------------------------- numbers

/** Clamps to 0..1. NaN fails both comparisons and reads as 0. */
function clamp01(value: number): number {
  return value > 0 ? (value < 1 ? value : 1) : 0;
}

/** Quintic ramp from 0 to 1, with zero speed and acceleration at both ends. */
function ramp(value: number, from: number, to: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Deterministic generator (mulberry32); any seed, even NaN, is accepted. */
function randomFrom(seed: number): Random {
  const safe = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(safe);
  let state = (whole ^ Math.floor((safe - whole) * 4294967296)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Units on show: partial stock is never drawn as empty nor as full. */
function unitsShown(fill: number, capacity: number): number {
  if (fill <= 0) return 0;
  if (fill >= 1) return capacity;
  return Math.min(capacity - 1, Math.max(1, Math.round(fill * capacity)));
}

// ------------------------------------------------------------ geometry tools

function box(width: number, height: number, depth: number, radius = 0.005, segments = 1): BufferGeometry {
  const limit = Math.min(width, height, depth) * 0.45;
  return new RoundedBoxGeometry(width, height, depth, segments, Math.min(radius, limit));
}

function bar(radius: number, length: number, segments = 20): BufferGeometry {
  return new CylinderGeometry(radius, radius, length, segments);
}

/**
 * Bakes one solid into place: turned about X, Y then Z, moved, and coloured per
 * vertex so solids of different albedo can share a material and a draw call.
 */
function part(source: BufferGeometry, tone: number, at: Spot = NO_TURN, turn: Spot = NO_TURN): BufferGeometry {
  const solid = source.index ? source.toNonIndexed() : source;
  if (solid !== source) source.dispose();
  solid.deleteAttribute('uv');
  if (turn[0] !== 0) solid.rotateX(turn[0]);
  if (turn[1] !== 0) solid.rotateY(turn[1]);
  if (turn[2] !== 0) solid.rotateZ(turn[2]);
  solid.translate(at[0], at[1], at[2]);
  const count = solid.getAttribute('position').count;
  const colour = new Color(tone);
  const values = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) colour.toArray(values, i * 3);
  solid.setAttribute('color', new BufferAttribute(values, 3));
  return solid;
}

/** Merges solids into one buffer; `wear` gives each a slightly different value. */
function fuse(parts: readonly BufferGeometry[], wear?: Random): BufferGeometry {
  if (wear) {
    for (const solid of parts) {
      const shade = 0.95 + wear() * 0.08;
      const colour = solid.getAttribute('color');
      for (let i = 0; i < colour.count; i += 1) {
        colour.setXYZ(i, colour.getX(i) * shade, colour.getY(i) * shade, colour.getZ(i) * shade);
      }
    }
  }
  const merged = mergeGeometries([...parts], false);
  if (!merged) throw new Error('substratePack: solids with incompatible attributes');
  for (const solid of parts) solid.dispose();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/** Extrudes an outline from z = 0 to z = height; the bevel stays inside it. */
function slab(outline: Shape, height: number, bevel = 0): BufferGeometry {
  const solid = new ExtrudeGeometry(outline, {
    steps: 1,
    depth: height - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
  });
  solid.translate(0, 0, bevel);
  return solid;
}

/**
 * Smooths rounded outlines while keeping hard edges. toCreasedNormals groups
 * vertices on a coarse .01 grid, so the solid is enlarged while it runs.
 */
function soften(source: BufferGeometry): BufferGeometry {
  source.scale(100, 100, 100);
  const smooth = toCreasedNormals(source, 0.7);
  if (smooth !== source) source.dispose();
  smooth.scale(0.01, 0.01, 0.01);
  return smooth;
}

/** Hexagon standing on a vertex, so its flats are vertical on both sides. */
function hexagon(radius: number, x = 0, y = 0): Vector2[] {
  return Array.from({ length: 6 }, (_, k) => {
    const angle = Math.PI / 6 + (k * Math.PI) / 3;
    return new Vector2(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  });
}

function roundedRectangle(width: number, depth: number, radius: number): Shape {
  const steps = 6;
  const points: Vector2[] = [];
  for (let corner = 0; corner < 4; corner += 1) {
    const x = (corner === 0 || corner === 3 ? 1 : -1) * (width / 2 - radius);
    const y = (corner < 2 ? 1 : -1) * (depth / 2 - radius);
    for (let k = 0; k <= steps; k += 1) {
      const angle = ((corner + k / steps) * Math.PI) / 2;
      points.push(new Vector2(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius));
    }
  }
  return new Shape(points);
}

// --------------------------------------------------------------------- loads

interface Load {
  readonly geometry: BufferGeometry;
  readonly material: MeshStandardMaterial;
  /** Resting place of each unit, ordered so every unit rests on earlier ones. */
  readonly seats: readonly Matrix4[];
}

function seat(x: number, y: number, z: number, tilt = 0, yaw = 0): Matrix4 {
  return new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromEuler(new Euler(tilt, yaw, 0)),
    new Vector3(1, 1, 1),
  );
}

function carbonLoad(random: Random): Load {
  const outline = new Shape(hexagon(HEX_RADIUS));
  const pitch = 0.0412;
  const cell = (pitch / 2 - 0.003) / Math.cos(Math.PI / 6);
  for (let q = -2; q <= 2; q += 1) {
    for (let s = -2; s <= 2; s += 1) {
      if (Math.abs(q + s) > 2) continue;
      outline.holes.push(new Path(hexagon(cell, pitch * (q + s / 2), (pitch * s * Math.sqrt(3)) / 2)));
    }
  }
  const seats: Matrix4[] = [];
  for (let row = 0; row < 4; row += 1) {
    const across = row % 2 === 0 ? 3 : 2;
    for (let k = 0; k < across; k += 1) {
      const x = CX + (k - (across - 1) / 2) * HEX_WIDTH;
      seats.push(seat(x, FLOOR + HEX_PITCH * (1 + row * 1.5), (random() - 0.5) * 0.024));
    }
  }
  return {
    geometry: fuse([part(slab(outline, 0.48), TONE.graphite, [0, 0, -0.24])]),
    material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }),
    seats,
  };
}

function siliconLoad(random: Random): Load {
  // The orientation flat sits at the bottom of the outline, i.e. the front (+Z).
  const flat = 0.3;
  const steps = 60;
  const rim = Array.from({ length: steps + 1 }, (_, k) => {
    const angle = -Math.PI / 2 + flat + (k / steps) * (Math.PI * 2 - flat * 2);
    return new Vector2(Math.cos(angle) * WAFER_RADIUS, Math.sin(angle) * WAFER_RADIUS);
  });
  const parts = [part(soften(slab(new Shape(rim), 0.011, 0.002)), TONE.wafer, NO_TURN, [-Math.PI / 2, 0, 0])];
  for (let column = -2; column <= 2; column += 1) {
    for (let row = -2; row <= 2; row += 1) {
      const x = column * 0.082;
      const z = row * 0.082;
      if (Math.hypot(Math.abs(x) + 0.036, Math.abs(z) + 0.036) > 0.25) continue;
      const tone = DIE_TONES[Math.floor(random() * DIE_TONES.length)] ?? TONE.wafer;
      parts.push(part(new RoundedBoxGeometry(0.072, 0.0016, 0.072, 1, 0.0004), tone, [x, 0.0118, z]));
    }
  }
  const seats = Array.from({ length: 14 }, (_, k) =>
    seat(CX, 0.286 + k * WAFER_PITCH, 0, WAFER_TILT, (random() - 0.5) * 0.08),
  );
  return {
    geometry: fuse(parts),
    material: new MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.18,
      metalness: 0.6,
      clearcoat: 0.7,
      clearcoatRoughness: 0.1,
    }),
    seats,
  };
}

function lithiumLoad(random: Random): Load {
  const upright: Spot = [-Math.PI / 2, 0, 0];
  const layer = (width: number, depth: number, radius: number, height: number, bevel: number): BufferGeometry =>
    soften(slab(roundedRectangle(width, depth, radius), height, bevel));
  const parts = [
    part(layer(0.294, 0.484, 0.048, 0.128, 0.004), TONE.tin, NO_TURN, upright),
    part(layer(0.302, 0.492, 0.052, 0.012, 0.003), TONE.tinShade, [0, 0.055, 0], upright),
    part(layer(0.31, 0.5, 0.056, 0.024, 0.004), TONE.tin, [0, 0.122, 0], upright),
  ];
  // Each pressed rib runs along the lid and folds down over the front skirt.
  for (let k = -2; k <= 2; k += 1) {
    parts.push(part(box(0.022, 0.016, 0.44, 0.007, 2), TONE.tin, [k * 0.044, 0.146, 0]));
    parts.push(part(box(0.022, 0.022, 0.012, 0.005, 2), TONE.tin, [k * 0.044, 0.134, 0.25]));
  }
  const seats: Matrix4[] = [];
  for (let row = 0; row < 5; row += 1) {
    for (const side of [-1, 1]) {
      seats.push(
        seat(CX + side * 0.1675, FLOOR + row * TIN_PITCH, (random() - 0.5) * 0.012, 0, (random() - 0.5) * 0.03),
      );
    }
  }
  return {
    geometry: fuse(parts),
    material: new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.6 }),
    seats,
  };
}

function loadFor(variant: SubstrateVariant, random: Random): Load {
  switch (variant) {
    case 'carbon':
      return carbonLoad(random);
    case 'silicon':
      return siliconLoad(random);
    case 'lithium':
      return lithiumLoad(random);
    default:
      // Reachable from untyped data only. Drawing another stock would be a lie.
      throw new RangeError(`substratePack: unknown variant "${String(variant)}"`);
  }
}

// ------------------------------------------------------------- static solids

interface Bins {
  readonly ceramic: BufferGeometry[];
  readonly paint: BufferGeometry[];
  readonly metal: BufferGeometry[];
  readonly rubber: BufferGeometry[];
}

function addSkid({ paint, metal, rubber }: Bins): void {
  for (const z of [-0.36, 0.36]) {
    paint.push(part(box(1.12, 0.055, 0.1, 0.014, 2), TONE.frame, [0, 0.0725, z]));
    for (const x of [-0.47, 0, 0.47]) {
      // Electromagnet foot: pole face, steel can and exposed copper winding.
      rubber.push(part(bar(0.056, 0.012, 24), TONE.rubber, [x, 0.006, z]));
      metal.push(part(bar(0.061, 0.04, 24), TONE.steelDark, [x, 0.03, z]));
      metal.push(part(new TorusGeometry(0.06, 0.007, 8, 28), TONE.copper, [x, 0.028, z], ALONG_Z));
      metal.push(part(bar(0.013, 0.012, 6), TONE.steel, [x, 0.103, z]));
    }
  }
  for (const x of [-0.42, 0.18, 0.46]) {
    paint.push(part(box(0.08, 0.045, 0.72, 0.008), TONE.frameDark, [x, 0.0925, 0]));
  }
  paint.push(part(box(0.26, 0.02, 0.7, 0.006), TONE.frame, [0.43, 0.106, 0.05]));
  for (const x of [-0.42, 0.18]) {
    for (const z of [-0.24, 0.24]) rubber.push(part(bar(0.034, 0.045, 18), TONE.rubber, [x, 0.135, z]));
  }
}

function addCassette({ ceramic, paint, metal, rubber }: Bins, variant: SubstrateVariant): void {
  ceramic.push(part(box(0.76, 0.07, 0.64, 0.018, 3), TONE.ceramic, [CX, 0.185, 0]));
  ceramic.push(part(box(0.72, 0.81, 0.035, 0.01, 2), TONE.ceramicShade, [CX, 0.605, -0.3025]));
  ceramic.push(part(box(0.72, 0.085, 0.04, 0.014, 3), TONE.ceramic, [CX, 0.2425, 0.3]));
  rubber.push(part(box(0.67, 0.008, 0.56, 0.002), TONE.liner, [CX, 0.222, 0]));
  metal.push(part(box(0.68, 0.018, 0.045), TONE.steel, [CX, 1.016, -0.3025]));
  for (const x of [WALL_LEFT, WALL_RIGHT]) {
    ceramic.push(part(box(0.04, 0.83, 0.64, 0.014, 3), TONE.ceramic, [x, 0.615, 0]));
    metal.push(part(box(0.05, 0.018, 0.65), TONE.steel, [x, 1.034, 0]));
    metal.push(part(box(0.046, 0.8, 0.022, 0.006, 2), TONE.steelDark, [x, 0.625, 0.325]));
    paint.push(part(box(0.046, 0.05, 0.09, 0.008, 2), TONE.frame, [x, 1.062, 0]));
    metal.push(part(bar(0.018, 0.12), TONE.steel, [x, 1.1, 0]));
  }
  for (const z of [-0.2, 0, 0.2]) ceramic.push(part(box(0.022, 0.74, 0.05, 0.008, 2), TONE.ceramic, [-0.505, 0.61, z]));
  for (const z of [-0.25, 0.27]) ceramic.push(part(box(0.022, 0.74, 0.05, 0.008, 2), TONE.ceramic, [0.265, 0.61, z]));
  for (const y of [0.27, 0.62, 0.97]) {
    metal.push(part(bar(0.01, 0.01, 6), TONE.steel, [WALL_RIGHT, y, 0.339], ALONG_Z));
  }

  // Carrying bail: straight tubes joined by quarter bends, with a rubber grip.
  const bend = 0.07;
  metal.push(part(new TorusGeometry(bend, 0.018, 12, 12, Math.PI / 2), TONE.steel, [WALL_RIGHT - bend, 1.16, 0]));
  metal.push(
    part(new TorusGeometry(bend, 0.018, 12, 12, Math.PI / 2), TONE.steel, [WALL_LEFT + bend, 1.16, 0], ALONG_X),
  );
  metal.push(part(bar(0.018, 0.58), TONE.steel, [CX, 1.23, 0], ALONG_X));
  rubber.push(part(bar(0.026, 0.3, 24), TONE.rubber, [CX, 1.23, 0], ALONG_X));

  // Level scale; the slider itself is a moving part.
  rubber.push(part(box(0.03, 0.79, 0.008, 0.002), TONE.rubber, [WALL_LEFT, 0.62, 0.341]));
  for (let k = 0; k <= 10; k += 1) {
    const y = LEVEL_LOW + ((LEVEL_HIGH - LEVEL_LOW) * k) / 10;
    ceramic.push(part(box(k % 5 === 0 ? 0.026 : 0.014, 0.005, 0.003, 0.001), TONE.ivory, [WALL_LEFT, y, 0.3455]));
  }

  // Identification plate: the raised emblem repeats the outline of the load.
  const sides = variant === 'carbon' ? 6 : variant === 'silicon' ? 32 : 4;
  paint.push(part(box(0.17, 0.062, 0.006, 0.002), TONE.frameDark, [CX, 0.2425, 0.322]));
  paint.push(
    part(bar(0.026, 0.006, sides), TONE.ochre, [CX, 0.2425, 0.327], [
      Math.PI / 2,
      0,
      variant === 'lithium' ? Math.PI / 4 : 0,
    ]),
  );
}

function addLoadFittings({ ceramic, metal, rubber }: Bins, variant: SubstrateVariant): void {
  if (variant === 'silicon') {
    // Slotted carrier: the wafer rims are captured by four upright combs.
    for (const x of [-0.247, 0.247]) {
      for (const z of [-0.115, 0.115]) ceramic.push(part(bar(0.014, 0.81), TONE.ivory, [CX + x, 0.631, z]));
    }
    return;
  }
  if (variant === 'lithium') {
    metal.push(part(box(0.008, 0.42, 0.5, 0.003), TONE.steel, [CX, 0.436, 0]));
    return;
  }
  // Carbon: dark backing behind the open cells, floor cradles, and half-hexagon
  // shims at the walls so that the nested rows are supported at both ends.
  const half = HEX_WIDTH / 2;
  const depth = 0.46;
  const wedge = (points: readonly Spot[], mirror: number, x: number, y: number): void => {
    const outline = new Shape(points.map(([px, py]) => new Vector2(px * mirror * 0.96, py * 0.96)));
    rubber.push(part(slab(outline, depth), TONE.liner, [x, y, -depth / 2]));
  };
  rubber.push(part(box(0.67, 0.77, 0.008, 0.002), TONE.liner, [CX, 0.615, -0.281]));
  for (const side of [-1, 1]) {
    wedge([[-half, 0, 0], [half, 0, 0], [0, HEX_PITCH / 2, 0]], 1, CX + side * half, FLOOR);
    const x = CX + side * HEX_WIDTH * 1.5;
    wedge([[-half, 0, 0], [0.012, 0, 0], [0.012, HEX_PITCH / 2, 0], [0, HEX_PITCH / 2, 0]], side, x, FLOOR);
    wedge(
      [
        [-half, -HEX_PITCH / 2, 0],
        [0, -HEX_PITCH, 0],
        [0.012, -HEX_PITCH, 0],
        [0.012, HEX_PITCH, 0],
        [0, HEX_PITCH, 0],
        [-half, HEX_PITCH / 2, 0],
      ],
      side,
      x,
      FLOOR + HEX_PITCH * 2.5,
    );
  }
}

function addRig({ ceramic, paint, metal, rubber }: Bins): void {
  // Pivot block and gearmotor, coaxial with the rear (driving) link.
  paint.push(part(box(0.11, 0.115, 0.07, 0.01, 2), TONE.frame, [0.435, 0.1675, RIG_Z]));
  paint.push(part(box(0.11, 0.1, 0.05, 0.01, 2), TONE.frameDark, [PIVOT_REAR, PIVOT_Y, 0.205]));
  paint.push(part(bar(0.06, 0.13, 32), TONE.ochre, [PIVOT_REAR, PIVOT_Y, 0.295], ALONG_Z));
  for (let k = 0; k < 5; k += 1) {
    paint.push(part(bar(0.067, 0.008, 32), TONE.ochre, [PIVOT_REAR, PIVOT_Y, 0.25 + k * 0.021], ALONG_Z));
  }
  paint.push(part(box(0.1, 0.045, 0.1, 0.006), TONE.frame, [PIVOT_REAR, 0.1325, 0.295]));

  // Sealed boss in the wall: a collar around the moving diaphragm.
  metal.push(part(new TorusGeometry(0.062, 0.01, 10, 36), TONE.steel, [WALL_FACE, BOSS_Y, RIG_Z], [0, Math.PI / 2, 0]));
  for (let k = 0; k < 6; k += 1) {
    const angle = (k * Math.PI) / 3 + Math.PI / 6;
    const y = BOSS_Y + Math.sin(angle) * 0.084;
    const z = RIG_Z + Math.cos(angle) * 0.084;
    metal.push(part(bar(0.008, 0.012, 6), TONE.steelDark, [WALL_FACE + 0.004, y, z], ALONG_X));
  }

  // Dial on its mast, plumbed to the wall cavity.
  paint.push(part(box(0.04, 0.72, 0.04, 0.006, 2), TONE.frame, [0.47, 0.475, -0.16]));
  paint.push(part(bar(0.087, 0.045, 40), TONE.frameDark, [DIAL_X, DIAL_Y, DIAL_Z - 0.0225], ALONG_Z));
  ceramic.push(part(bar(0.077, 0.005, 40), TONE.ivory, [DIAL_X, DIAL_Y, DIAL_Z + 0.001], ALONG_Z));
  metal.push(part(new TorusGeometry(0.081, 0.007, 10, 40), TONE.steel, [DIAL_X, DIAL_Y, DIAL_Z + 0.002]));
  for (let k = 0; k <= 8; k += 1) {
    const angle = DIAL_START - (DIAL_SWEEP * k) / 8;
    const at: Spot = [DIAL_X - Math.sin(angle) * 0.062, DIAL_Y + Math.cos(angle) * 0.062, DIAL_Z + 0.004];
    rubber.push(part(box(k % 4 === 0 ? 0.009 : 0.005, 0.016, 0.003, 0.001), TONE.rubber, at, [0, 0, angle]));
  }
  const hose = new CatmullRomCurve3([
    new Vector3(0.415, 0.83, -0.145),
    new Vector3(0.405, 0.76, -0.15),
    new Vector3(0.35, 0.715, -0.14),
    new Vector3(0.29, 0.71, -0.12),
    new Vector3(0.255, 0.71, -0.12),
  ]);
  rubber.push(part(new TubeGeometry(hose, 28, 0.01, 8, false), TONE.rubber));
  metal.push(part(bar(0.018, 0.024, 6), TONE.steel, [0.269, 0.71, -0.12], ALONG_X));
}

// -------------------------------------------------------------- moving parts

/** Origin at the lower pivot; the upper pin is LINK above it. */
function linkGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (const z of [-0.045, 0.045]) {
    parts.push(part(box(0.026, LINK, 0.014, 0.004), TONE.steel, [0, LINK / 2, z]));
    for (const y of [0, LINK]) parts.push(part(bar(0.02, 0.016, 24), TONE.steel, [0, y, z], ALONG_Z));
  }
  for (const y of [0, LINK]) parts.push(part(bar(0.009, 0.114, 12), TONE.steelDark, [0, y, 0], ALONG_Z));
  return fuse(parts);
}

/** Origin at the centre of the face the spring bears on. */
function carriageGeometry(): BufferGeometry {
  return fuse([
    part(box(0.1, 0.062, 0.066, 0.009, 2), TONE.ochre, [0.05, 0, 0]),
    part(box(0.05, 0.012, 0.04, 0.003), TONE.frameDark, [0.05, 0.034, 0]),
  ]);
}

/** Coil from x = 0 to x = SPRING_FREE, compressed by scaling along X. */
function springGeometry(): BufferGeometry {
  const wire = 0.0045;
  const turns = 5;
  const steps = turns * 12;
  const points = Array.from({ length: steps + 1 }, (_, k) => {
    const angle = (k / steps) * turns * Math.PI * 2;
    const x = wire + (k / steps) * (SPRING_FREE - wire * 2);
    return new Vector3(x, Math.cos(angle) * 0.024, Math.sin(angle) * 0.024);
  });
  return fuse([part(new TubeGeometry(new CatmullRomCurve3(points), 100, wire, 6, false), TONE.steel)]);
}

/** Origin on the contact face. The rod slides through the carriage. */
function shoeGeometry(): BufferGeometry {
  return fuse([
    part(bar(0.046, 0.018, 32), TONE.steel, [0.021, 0, 0], ALONG_X),
    part(bar(0.011, 0.185, 16), TONE.steel, [0.1225, 0, 0], ALONG_X),
  ]);
}

/** Encoder wheel on the motor shaft; the single weight makes its turning legible. */
function rotorGeometry(): BufferGeometry {
  const parts = [
    part(new TorusGeometry(0.046, 0.005, 8, 32), TONE.steel, [0, 0, 0.01]),
    part(bar(0.013, 0.02, 16), TONE.steelDark, [0, 0, 0.01], ALONG_Z),
    part(box(0.024, 0.016, 0.014, 0.003), TONE.copper, [0, 0.036, 0.01]),
  ];
  for (let k = 0; k < 3; k += 1) {
    const angle = (k * Math.PI * 2) / 3;
    const at: Spot = [-Math.sin(angle) * 0.026, Math.cos(angle) * 0.026, 0.01];
    parts.push(part(box(0.008, 0.044, 0.006, 0.002), TONE.steel, at, [0, 0, angle]));
  }
  return fuse(parts);
}

function needleGeometry(): BufferGeometry {
  const blade = new Shape([
    new Vector2(-0.006, -0.02),
    new Vector2(0.006, -0.02),
    new Vector2(0.0015, 0.066),
    new Vector2(-0.0015, 0.066),
  ]);
  return fuse([
    part(slab(blade, 0.003), TONE.signal),
    part(bar(0.01, 0.008, 16), TONE.frameDark, [0, 0, 0.003], ALONG_Z),
  ]);
}

function levelGeometry(): BufferGeometry {
  return fuse([
    part(box(0.062, 0.026, 0.018, 0.005, 2), TONE.ochre),
    part(new ConeGeometry(0.012, 0.028, 16), TONE.signal, [0.043, 0, 0], [0, 0, -Math.PI / 2]),
  ]);
}

// ------------------------------------------------------------------- factory

export function substratePack(seed: number, variant: SubstrateVariant): SubstratePack {
  const random = randomFrom(seed);
  const load = loadFor(variant, random);

  const group = new Group();
  group.name = `substrate-pack-${variant}`;
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();

  const finish = (roughness: number, metalness: number): MeshStandardMaterial => {
    const material = new MeshStandardMaterial({ vertexColors: true, roughness, metalness });
    materials.add(material);
    return material;
  };
  const ceramic = finish(0.36, 0);
  const paint = finish(0.52, 0.15);
  const metal = finish(0.32, 0.8);
  const rubber = finish(0.84, 0);

  const mount = (name: string, geometry: BufferGeometry, material: Material, parent: Object3D = group): Mesh => {
    geometries.add(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const bins: Bins = { ceramic: [], paint: [], metal: [], rubber: [] };
  addSkid(bins);
  addCassette(bins, variant);
  addLoadFittings(bins, variant);
  addRig(bins);
  mount('static-ceramic', fuse(bins.ceramic, random), ceramic).matrixAutoUpdate = false;
  mount('static-paint', fuse(bins.paint, random), paint).matrixAutoUpdate = false;
  mount('static-metal', fuse(bins.metal, random), metal).matrixAutoUpdate = false;
  mount('static-rubber', fuse(bins.rubber, random), rubber).matrixAutoUpdate = false;

  // The load is written once at full capacity; ticks only change its count, so
  // the full-capacity bounds computed here stay valid for culling.
  geometries.add(load.geometry);
  materials.add(load.material);
  const capacity = load.seats.length;
  const stock = new InstancedMesh(load.geometry, load.material, capacity);
  stock.name = 'load';
  stock.castShadow = true;
  stock.receiveShadow = true;
  stock.matrixAutoUpdate = false;
  const tint = new Color();
  load.seats.forEach((matrix, index) => {
    stock.setMatrixAt(index, matrix);
    stock.setColorAt(index, tint.setScalar(0.88 + random() * 0.16));
  });
  stock.computeBoundingBox();
  stock.computeBoundingSphere();
  group.add(stock);

  const level = mount('level', levelGeometry(), paint);
  level.position.set(WALL_LEFT, LEVEL_LOW, 0.357);
  const needle = mount('needle', needleGeometry(), paint);
  needle.position.set(DIAL_X, DIAL_Y, DIAL_Z + 0.007);
  const rotor = mount('rotor', rotorGeometry(), metal);
  rotor.position.set(PIVOT_REAR, PIVOT_Y, MOTOR_FRONT);
  const linkSolid = linkGeometry();
  const linkFront = mount('link-front', linkSolid, metal);
  linkFront.position.set(PIVOT_FRONT, PIVOT_Y, RIG_Z);
  const linkRear = mount('link-rear', linkSolid, metal);
  linkRear.position.set(PIVOT_REAR, PIVOT_Y, RIG_Z);
  const carriage = mount('carriage', carriageGeometry(), paint);
  carriage.position.z = RIG_Z;
  const spring = mount('spring', springGeometry(), metal);
  spring.position.z = RIG_Z;
  const shoe = new Group();
  shoe.name = 'shoe';
  shoe.position.z = RIG_Z;
  group.add(shoe);
  mount('shoe-plate', shoeGeometry(), metal, shoe);
  mount('shoe-pad', fuse([part(bar(0.042, 0.012, 32), TONE.rubber, [0.006, 0, 0], ALONG_X)]), rubber, shoe);
  const membrane = fuse([part(bar(0.05, 0.02, 32), TONE.steelDark, [-0.01, 0, 0], ALONG_X)]);
  const diaphragm = mount('diaphragm', membrane, metal);
  diaphragm.position.set(BOSS_X, BOSS_Y, RIG_Z);

  let disposed = false;

  const tick = (seconds: number, fill: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const stocked = clamp01(fill);
    const drive = clamp01(activity);

    stock.count = unitsShown(stocked, capacity);
    level.position.y = LEVEL_LOW + (LEVEL_HIGH - LEVEL_LOW) * stocked;

    let approach = 1;
    let press = 1;
    if (!reduced) {
      const time = Number.isFinite(seconds) ? ((seconds % PERIOD) + PERIOD) % PERIOD : 0;
      approach = ramp(time, APPROACH_FROM, APPROACH_TO) - ramp(time, RELEASE_TO, RETRACT_TO);
      press = ramp(time, APPROACH_TO, PRESS_TO) - ramp(time, RELEASE_FROM, RELEASE_TO);
    }

    // The motor imposes the carriage travel. Once the shoe meets the wall, the
    // overtravel is shared by two springs in series: the coil and the diaphragm.
    const travel = GAP * ramp(drive, 0, ENGAGE_AT) * approach + SQUEEZE * drive * press;
    const overtravel = Math.max(0, travel - GAP);
    const deflection = overtravel * COMPLIANCE;
    const shoeX = SHOE_X - Math.min(travel, GAP) - deflection;

    // Parallelogram linkage: equal links keep the carriage, and the shoe, level.
    const angle = Math.asin((travel - LEAN) / LINK);
    const height = PIVOT_Y + LINK * Math.cos(angle);
    linkFront.rotation.z = angle;
    linkRear.rotation.z = angle;
    rotor.rotation.z = (angle - REST_ANGLE) * GEAR_RATIO;
    carriage.position.x = CARRIAGE_X - travel;
    carriage.position.y = height;
    shoe.position.x = shoeX;
    shoe.position.y = height;
    spring.position.x = shoeX + SHOE_DEPTH;
    spring.position.y = height;
    spring.scale.x = (SPRING_FREE - overtravel + deflection) / SPRING_FREE;
    diaphragm.position.x = BOSS_X - deflection;
    needle.rotation.z = DIAL_START - (DIAL_SWEEP * overtravel) / SQUEEZE;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    stock.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  };

  // Valid pose before the first tick: empty cassette, arm parked.
  tick(0, 0, 0, true);
  return { group, tick, dispose };
}
