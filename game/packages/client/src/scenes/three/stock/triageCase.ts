/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * Field trauma case: hero inventory prop, real geometry only.
 *
 * LOCAL AXES (units are those of the parent group)
 *   +X right, +Y up, +Z front (glyph, gauges, latches). Y = 0 is the ground.
 *   Every pose stays inside X ±0.58, Z ±0.47, Y 0..1.29.
 *
 * VARIANTS
 *   1  low case, round lid:      three bandage rolls, four amber ampoules
 *   2  mid case, chamfered lid:  twin violet injectable units, rising plungers
 *   3  tall case, crested lid:   three white synthesis cartridges
 *
 * STATUS INPUTS of tick(seconds, fill, activity, reduced)
 *   seconds   absolute time. The pose is a pure function of the arguments: seek
 *             freely, in any order, at any frame rate. The cycle starts at 0.
 *   fill      0..1 stock: liquid columns, roll radius, plungers, right gauge.
 *   activity  0..1 self-test drive: 0 is parked, stroke grows up to 1, left
 *             gauge. It never changes the tempo, so changing it cannot make the
 *             phase jump. Ease the value on the caller side if it steps.
 *   reduced   true freezes the self-test in a parked pose that ignores time and
 *             still reports fill and activity.
 *   NaN and negative levels read as 0, levels above 1 as 1, non-finite time as 0.
 *
 * OWNERSHIP
 *   The prop owns the geometries, materials and instance buffers it creates.
 *   The host owns the parent, lights, environment map and renderer. dispose()
 *   empties the prop's own content, leaves the group attached where it is, and
 *   does not touch anything the host added to the group.
 */
import {
  Box3,
  BufferAttribute,
  type BufferGeometry,
  Color,
  Curve,
  CylinderGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  Quaternion,
  Shape,
  Sphere,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type TriageCaseVariant = 1 | 2 | 3;

export interface TriageCase {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Duration of one complete self-test, in seconds. */
export const TRIAGE_CASE_CYCLE_SECONDS = 12;

// ---------------------------------------------------------------------------
// Specification
// ---------------------------------------------------------------------------

type Finish = 'shell' | 'soft' | 'metal' | 'glass' | 'fluid';
type Points = ReadonlyArray<readonly [number, number]>;

interface VariantSpec {
  /** Height of the tub rim. */
  readonly top: number;
  readonly accent: number;
  readonly fluid: number;
  readonly glass: number;
  readonly glassOpacity: number;
  /** X position of each self-test contact. */
  readonly stations: readonly number[];
  /** Side count of the glyph plate, a second cue besides colour. */
  readonly plateSides: number;
  readonly lidGlyphY: number;
  readonly lidGlyphRadius: number;
}

const SPECS: Readonly<Record<TriageCaseVariant, VariantSpec>> = {
  1: {
    top: 0.36,
    accent: 0xc9730f,
    fluid: 0xc4690a,
    glass: 0xd99a45,
    glassOpacity: 0.36,
    stations: [-0.225, 0.2575],
    plateSides: 28,
    lidGlyphY: 0.5,
    lidGlyphRadius: 0.1,
  },
  2: {
    top: 0.44,
    accent: 0x6b36b0,
    fluid: 0x6a2cb8,
    glass: 0xcfc4e6,
    glassOpacity: 0.26,
    stations: [-0.2, 0.2],
    plateSides: 8,
    lidGlyphY: 0.53,
    lidGlyphRadius: 0.085,
  },
  3: {
    top: 0.5,
    accent: 0x1f7f78,
    fluid: 0x4fb3a2,
    glass: 0xdcebe8,
    glassOpacity: 0.26,
    stations: [-0.3, 0, 0.3],
    plateSides: 6,
    lidGlyphY: 0.585,
    lidGlyphRadius: 0.09,
  },
};

const PAINT = {
  shell: 0xaeb8b2,
  deck: 0x59626a,
  bumper: 0x2b3033,
  foam: 0x23282b,
  rib: 0x3a4246,
  white: 0xe4e7e3,
  cream: 0xe3d8bf,
  creamShade: 0xc2b495,
  card: 0x9a7b55,
  caution: 0xe0a91b,
  ink: 0x1b1e20,
  pass: 0x3f9a55,
  steel: 0xb4b8ba,
  darkSteel: 0x6d7376,
} as const;

/** Tub footprint: outer X ±0.53, Z -0.24..0.42, wall 0.04. */
const HALF_WIDTH = 0.53;
const TUB_DEPTH = 0.66;
const TUB_Z = 0.09;
const FRONT_Z = 0.42;
const WELL_DEPTH = 0.11;

const LID_HALF_WIDTH = 0.52;
const LID_TILT = 0.122;
const HINGE_Z = -0.255;

/** Self-test mechanism. */
const PARK_X = -0.4;
const RAIL_RISE = 0.075;
const PROBE_STROKE = 0.04;
const SCREW_PITCH = 0.16;
const CLAMP_OPEN = 0.32;
const CLAMP_REACH = 0.024;
const GAUGE_X = 0.2;
const GAUGE_SWEEP = 3.8;
const ROTOR_TURNS = 2;
const PISTON_STROKE = 0.045;

/** Cycle milestones, as fractions of the cycle. */
const GRIP_END = 0.1;
const SURVEY_END = 0.74;
const RETURN_END = 0.88;

/** Activity at which the drive is fully engaged. */
const ENGAGE_AT = 0.15;
/** Residual film, keeps instance matrices invertible at zero stock. */
const EMPTY_FILM = 0.004;

const ENVELOPE = new Box3(new Vector3(-0.58, 0, -0.47), new Vector3(0.58, 1.29, 0.47));

// ---------------------------------------------------------------------------
// Pure motion helpers (called every frame, allocation free)
// ---------------------------------------------------------------------------

/** Clamps to 0..1; NaN fails the comparison and reads as 0. */
function unit(value: number): number {
  return value > 0 ? Math.min(value, 1) : 0;
}

/** Quintic ease with zero velocity and acceleration at both ends. */
function ease(value: number): number {
  const t = unit(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

function cyclePhase(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  const phase = (seconds % TRIAGE_CASE_CYCLE_SECONDS) / TRIAGE_CASE_CYCLE_SECONDS;
  return phase < 0 ? phase + 1 : phase;
}

/** One preallocated record per prop, rewritten in place. */
interface Survey {
  carriageX: number;
  /** Probe stroke 0..1 above `station`. */
  dip: number;
  station: number;
  /** Clamp grip 0..1. */
  grip: number;
  /** Cartridge pump: forward while surveying, back during the return. */
  prime: number;
}

function sampleSurvey(out: Survey, phase: number, stations: readonly number[]): void {
  const count = stations.length;
  out.carriageX = PARK_X;
  out.dip = 0;
  out.station = -1;
  out.grip = ease(phase / GRIP_END) * (1 - ease((phase - RETURN_END) / (1 - RETURN_END)));
  out.prime =
    ease((phase - GRIP_END) / (SURVEY_END - GRIP_END)) -
    ease((phase - SURVEY_END) / (RETURN_END - SURVEY_END));

  if (phase >= GRIP_END && phase < SURVEY_END) {
    const progress = ((phase - GRIP_END) / (SURVEY_END - GRIP_END)) * count;
    const index = Math.min(count - 1, Math.floor(progress));
    const local = progress - index;
    const from = index === 0 ? PARK_X : (stations[index - 1] ?? PARK_X);
    out.carriageX = lerp(from, stations[index] ?? PARK_X, ease(local / 0.45));
    out.dip = ease((local - 0.45) / 0.15) - ease((local - 0.8) / 0.2);
    out.station = index;
  } else if (phase >= SURVEY_END) {
    out.carriageX = lerp(
      stations[count - 1] ?? PARK_X,
      PARK_X,
      ease((phase - SURVEY_END) / (RETURN_END - SURVEY_END)),
    );
  }
}

/** 0..1 pass flag: raised while the probe dwells, dropped as the clamps open. */
function passFlag(phase: number, index: number, count: number): number {
  const slot = (SURVEY_END - GRIP_END) / count;
  const raised = ease((phase - GRIP_END - slot * (index + 0.6)) / (slot * 0.2));
  return raised * (1 - ease((phase - RETURN_END) / (1 - RETURN_END)));
}

/** Writes T * Ry(0 or 180 deg) * Rz(angle) * S(radial, radial, 1). */
function writeSpinZ(
  target: Float32Array,
  index: number,
  x: number,
  y: number,
  z: number,
  angle: number,
  facing: 1 | -1,
  radial: number,
): void {
  const o = index * 16;
  const c = Math.cos(angle) * radial;
  const s = Math.sin(angle) * radial;
  target[o] = facing * c;
  target[o + 1] = s;
  target[o + 2] = 0;
  target[o + 3] = 0;
  target[o + 4] = -facing * s;
  target[o + 5] = c;
  target[o + 6] = 0;
  target[o + 7] = 0;
  target[o + 8] = 0;
  target[o + 9] = 0;
  target[o + 10] = facing;
  target[o + 11] = 0;
  target[o + 12] = x;
  target[o + 13] = y;
  target[o + 14] = z;
  target[o + 15] = 1;
}

/** Writes T * Ry(angle) * S(1, scaleY, 1). */
function writeSpinY(
  target: Float32Array,
  index: number,
  x: number,
  y: number,
  z: number,
  angle: number,
  scaleY: number,
): void {
  const o = index * 16;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  target[o] = c;
  target[o + 1] = 0;
  target[o + 2] = -s;
  target[o + 3] = 0;
  target[o + 4] = 0;
  target[o + 5] = scaleY;
  target[o + 6] = 0;
  target[o + 7] = 0;
  target[o + 8] = s;
  target[o + 9] = 0;
  target[o + 10] = c;
  target[o + 11] = 0;
  target[o + 12] = x;
  target[o + 13] = y;
  target[o + 14] = z;
  target[o + 15] = 1;
}

/** Instance matrices are always created by three as a Float32Array. */
function matricesOf(mesh: InstancedMesh): Float32Array {
  return mesh.instanceMatrix.array as Float32Array;
}

// ---------------------------------------------------------------------------
// Geometry helpers (construction only)
// ---------------------------------------------------------------------------

/** Mulberry32 over a hash of the integer and fractional parts of the seed. */
function createRandom(seed: number): () => number {
  const safe = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(safe);
  let state =
    Math.imul((whole | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ (((safe - whole) * 4294967296) >>> 0);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Merges and releases the temporary parts. */
function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error('triageCase: incompatible parts in a merged solid');
  for (const part of parts) part.dispose();
  return merged;
}

type Painter = (source: BufferGeometry, hex: number) => BufferGeometry;

/** Normalises a part (non-indexed, no UV) and bakes a slightly aged albedo. */
function createPainter(random: () => number): Painter {
  const color = new Color();
  return (source, hex) => {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    geometry.deleteAttribute('uv');
    geometry.clearGroups();
    color.setHex(hex).multiplyScalar(0.965 + random() * 0.07);
    const count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < colors.length; i += 3) {
      colors[i] = color.r;
      colors[i + 1] = color.g;
      colors[i + 2] = color.b;
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    return geometry;
  };
}

/** Box with a real rounded edge, centred on x, y, z. */
function box(
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  radius = 0.006,
): BufferGeometry {
  return new RoundedBoxGeometry(width, height, depth, 1, radius).translate(x, y, z);
}

/** Vertical cylinder standing on `base`. */
function post(
  radius: number,
  height: number,
  x: number,
  base: number,
  z: number,
  segments = 16,
): BufferGeometry {
  return new CylinderGeometry(radius, radius, height, segments).translate(x, base + height / 2, z);
}

/** Cylinder along Z, centred on x, y, z. */
function disc(
  radius: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  segments = 16,
): BufferGeometry {
  return new CylinderGeometry(radius, radius, depth, segments)
    .rotateX(Math.PI / 2)
    .translate(x, y, z);
}

function rod(from: Vector3, to: Vector3, radius: number, segments = 10): BufferGeometry {
  const axis = to.clone().sub(from);
  const length = axis.length();
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize());
  const middle = from.clone().add(to).multiplyScalar(0.5);
  return new CylinderGeometry(radius, radius, length, segments).applyMatrix4(
    new Matrix4().compose(middle, turn, new Vector3(1, 1, 1)),
  );
}

/**
 * Solid of revolution around Y with crisp edges: each profile segment is its own
 * band. The profile runs bottom to top along the outside.
 */
function revolve(profile: Points, segments = 24): BufferGeometry {
  const bands: BufferGeometry[] = [];
  let previous: readonly [number, number] | undefined;
  for (const point of profile) {
    if (previous) {
      const band = new LatheGeometry([new Vector2(...previous), new Vector2(...point)], segments);
      // LatheGeometry leaves the last ring of normals unnormalised.
      band.normalizeNormals();
      bands.push(band);
    }
    previous = point;
  }
  return merge(bands);
}

function toVectors(points: Points): Vector2[] {
  return points.map(([x, y]) => new Vector2(x, y));
}

/** Extruded outline from z = 0 to z = depth; the bevel stays inside the outline. */
function plate(outline: Points, depth: number, bevel = 0, hole?: Points): BufferGeometry {
  const shape = new Shape(toVectors(outline));
  if (hole) shape.holes.push(new Path(toVectors(hole)));
  return new ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    steps: 1,
  }).translate(0, 0, bevel);
}

function arc(
  cx: number,
  cy: number,
  radius: number,
  from: number,
  to: number,
  steps: number,
): Array<readonly [number, number]> {
  const points: Array<readonly [number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = lerp(from, to, i / steps);
    points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
  }
  return points;
}

function roundedRect(halfWidth: number, halfHeight: number, radius: number): Points {
  const x = halfWidth - radius;
  const y = halfHeight - radius;
  const quarter = Math.PI / 2;
  return [
    ...arc(x, -y, radius, -quarter, 0, 4),
    ...arc(x, y, radius, 0, quarter, 4),
    ...arc(-x, y, radius, quarter, quarter * 2, 4),
    ...arc(-x, -y, radius, quarter * 2, quarter * 3, 4),
  ];
}

function ringSector(inner: number, outer: number, from: number, to: number): Points {
  return [...arc(0, 0, outer, from, to, 12), ...arc(0, 0, inner, to, from, 12)];
}

/** Thread of the lead screw, along X. */
class ScrewThread extends Curve<Vector3> {
  private readonly span: number;
  private readonly radius: number;
  private readonly offset: number;

  constructor(span: number, radius: number, offset: number) {
    super();
    this.span = span;
    this.radius = radius;
    this.offset = offset;
  }

  override getPoint(t: number, target: Vector3 = new Vector3()): Vector3 {
    const x = (t - 0.5) * this.span;
    const angle = (x / SCREW_PITCH) * Math.PI * 2 + this.offset;
    return target.set(x, Math.cos(angle) * this.radius, Math.sin(angle) * this.radius);
  }
}

// ---------------------------------------------------------------------------
// Lid outlines: the main silhouette difference between variants
// ---------------------------------------------------------------------------

const LID_OUTLINES: Readonly<Record<TriageCaseVariant, Points>> = {
  1: [
    [-0.52, 0],
    [0.52, 0],
    ...arc(0.42, 0.56, 0.1, 0, Math.PI / 2, 6),
    ...arc(-0.42, 0.56, 0.1, Math.PI / 2, Math.PI, 6),
  ],
  2: [
    [-0.52, 0],
    [0.52, 0],
    [0.52, 0.46],
    [0.36, 0.66],
    [-0.36, 0.66],
    [-0.52, 0.46],
  ],
  3: [
    [-0.52, 0],
    [0.52, 0],
    [0.52, 0.58],
    [0.46, 0.64],
    [0.2, 0.64],
    [0.16, 0.72],
    [-0.16, 0.72],
    [-0.2, 0.64],
    [-0.46, 0.64],
    [-0.52, 0.58],
  ],
};

function heightOf(outline: Points): number {
  let height = 0;
  for (const [, y] of outline) height = Math.max(height, y);
  return height;
}

function insetLid(outline: Points, margin: number): Points {
  const scaleX = 1 - margin / LID_HALF_WIDTH;
  const scaleY = 1 - (margin * 2) / heightOf(outline);
  return outline.map(([x, y]) => [x * scaleX, margin + y * scaleY] as const);
}

function halfWidthAt(outline: Points, y: number): number {
  let width = 0;
  let previous = outline.at(-1);
  for (const point of outline) {
    if (previous) {
      const [ax, ay] = previous;
      const [bx, by] = point;
      if (ay !== by && Math.min(ay, by) <= y && Math.max(ay, by) >= y) {
        width = Math.max(width, lerp(ax, bx, (y - ay) / (by - ay)));
      }
    }
    previous = point;
  }
  return width;
}

// ---------------------------------------------------------------------------
// Workbench shared by the build steps
// ---------------------------------------------------------------------------

interface Bench {
  readonly variant: TriageCaseVariant;
  readonly spec: VariantSpec;
  readonly random: () => number;
  readonly paint: Painter;
  /** Adds a static part to the solid that carries this finish. */
  add(finish: Exclude<Finish, 'fluid'>, part: BufferGeometry, hex: number, matrix?: Matrix4): void;
  /** Creates one instanced draw from painted parts. */
  pool(name: string, finish: Finish, count: number, parts: BufferGeometry[]): InstancedMesh;
}

interface ClampMount {
  readonly x: number;
  readonly z: number;
  /** +1 when the held unit is on the +X side. */
  readonly facing: 1 | -1;
}

interface Column {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly height: number;
  /** Seeded exponent: units drain unevenly, yet agree at 0 and 1. */
  readonly wear: number;
}

interface Loadout {
  readonly fluidRadius: number;
  readonly columns: readonly Column[];
  readonly clamps: readonly ClampMount[];
  update(level: number, drive: number, survey: Survey): void;
}

function columnHeight(column: Column, level: number): number {
  return column.height * Math.max(EMPTY_FILM, level ** column.wear);
}

function stationDip(survey: Survey, index: number): number {
  return survey.station === index ? survey.dip : 0;
}

function seededWear(random: () => number): number {
  return 0.88 + random() * 0.28;
}

/**
 * Original glyph: two offset sheltering arcs around a seed, with one to three
 * bars that repeat the case level without relying on colour. Faces +Z.
 */
function addGlyph(bench: Bench, radius: number, matrix: Matrix4): void {
  const { variant, spec } = bench;
  const raise = 0.01;
  const place = (geometry: BufferGeometry) => geometry.scale(radius, radius, 1);
  bench.add('shell', disc(1, 0.012, 0, 0, 0.006, spec.plateSides).scale(radius, radius, 1), PAINT.white, matrix);
  const marks: Points[] = [
    ringSector(0.6, 0.82, (112 * Math.PI) / 180, (252 * Math.PI) / 180),
    ringSector(0.6, 0.82, (-68 * Math.PI) / 180, (72 * Math.PI) / 180),
    [
      [0, 0.5],
      [0.2, 0.16],
      [0.2, -0.04],
      [0, -0.24],
      [-0.2, -0.04],
      [-0.2, 0.16],
    ],
  ];
  for (const mark of marks) {
    bench.add('shell', place(plate(mark, raise)).translate(0, 0, 0.012), spec.accent, matrix);
  }
  for (let i = 0; i < variant; i += 1) {
    const x = (i - (variant - 1) / 2) * 0.22;
    const bar: Points = [
      [x - 0.07, -0.5],
      [x + 0.07, -0.5],
      [x + 0.07, -0.36],
      [x - 0.07, -0.36],
    ];
    bench.add('shell', place(plate(bar, raise)).translate(0, 0, 0.012), PAINT.ink, matrix);
  }
}

/** Clipped caution tag hanging from its eyelet at the matrix origin. */
function addCautionTag(bench: Bench, matrix: Matrix4): void {
  const outline: Points = [
    [-0.036, -0.1],
    [0.036, -0.1],
    [0.036, -0.008],
    [0.02, 0.01],
    [-0.02, 0.01],
    [-0.036, -0.008],
  ];
  const wedge: Points = [
    [-0.01, -0.02],
    [0.01, -0.02],
    [0.004, -0.053],
    [-0.004, -0.053],
  ];
  bench.add('shell', plate(outline, 0.005, 0.001), PAINT.caution, matrix);
  bench.add('shell', plate(wedge, 0.002).translate(0, 0, 0.005), PAINT.ink, matrix);
  bench.add('shell', disc(0.005, 0.002, 0, -0.063, 0.006, 10), PAINT.ink, matrix);
  bench.add('shell', box(0.05, 0.005, 0.002, 0, -0.078, 0.006, 0.0008), PAINT.ink, matrix);
  bench.add('shell', box(0.036, 0.005, 0.002, -0.007, -0.088, 0.006, 0.0008), PAINT.ink, matrix);
  bench.add('metal', new TorusGeometry(0.006, 0.002, 6, 12).translate(0, 0, 0.005), PAINT.steel, matrix);
}

function buildTub(bench: Bench): void {
  const { spec, random } = bench;
  const { top } = spec;
  const floor = top - WELL_DEPTH;
  const blockHeight = floor - 0.03;
  const blockY = 0.03 + blockHeight / 2;

  // Lower moulding, upper frame and the front instrument deck.
  bench.add('shell', box(HALF_WIDTH * 2, blockHeight, TUB_DEPTH, 0, blockY, TUB_Z, 0.012), PAINT.shell);
  bench.add(
    'shell',
    plate(roundedRect(HALF_WIDTH, 0.33, 0.03), WELL_DEPTH, 0.006, roundedRect(0.49, 0.29, 0.02))
      .rotateX(-Math.PI / 2)
      .translate(0, floor, TUB_Z),
    PAINT.shell,
  );
  bench.add('shell', box(0.98, 0.09, 0.13, 0, top - 0.065, 0.315, 0.004), PAINT.deck);

  // Ribbed shock liner in the well.
  bench.add('soft', box(0.97, 0.012, 0.44, 0, floor + 0.006, 0.025, 0.004), PAINT.foam);
  for (let i = 0; i < 16; i += 1) {
    bench.add('soft', post(0.012, 0.094, -0.4575 + i * 0.061, floor + 0.01, -0.196, 8), PAINT.rib);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i += 1) {
      bench.add('soft', post(0.01, 0.094, side * 0.488, floor + 0.01, -0.15 + i * 0.058, 8), PAINT.rib);
    }
  }

  // Bumpers, feet, moulded side ribs and carry handles.
  for (const side of [-1, 1]) {
    for (const z of [-0.24, FRONT_Z]) {
      bench.add('soft', box(0.07, top - 0.052, 0.07, side * 0.53, (top + 0.028) / 2, z, 0.016), PAINT.bumper);
      bench.add('soft', box(0.13, 0.035, 0.09, side * 0.4, 0.0175, z < 0 ? -0.17 : 0.35, 0.01), PAINT.bumper);
    }
    for (const z of [-0.12, 0.3]) {
      bench.add('shell', box(0.024, blockHeight * 0.8, 0.03, side * 0.53, blockY, z), PAINT.shell);
    }
    const y = top - 0.15;
    bench.add('metal', rod(new Vector3(side * 0.55, y, 0), new Vector3(side * 0.55, y, 0.18), 0.009), PAINT.steel);
    for (const z of [0, 0.18]) {
      bench.add('metal', rod(new Vector3(side * 0.525, y, z), new Vector3(side * 0.553, y, z), 0.011), PAINT.darkSteel);
    }
  }

  // Released draw latches.
  for (const side of [-1, 1]) {
    const x = side * 0.39;
    bench.add('metal', box(0.07, 0.12, 0.012, x, top - 0.1, FRONT_Z + 0.005, 0.004), PAINT.darkSteel);
    bench.add('metal', box(0.048, 0.066, 0.012, x, top - 0.125, FRONT_Z + 0.017, 0.004), PAINT.steel);
    bench.add('metal', box(0.056, 0.012, 0.018, x, top - 0.05, FRONT_Z + 0.014, 0.004), PAINT.steel);
    for (const offset of [-0.02, 0.02]) {
      bench.add(
        'metal',
        rod(
          new Vector3(x + offset, top - 0.052, FRONT_Z + 0.016),
          new Vector3(x + offset, top - 0.1, FRONT_Z + 0.018),
          0.003,
          6,
        ),
        PAINT.steel,
      );
    }
  }

  // Caution strip, slotted screws, front tag and glyph.
  bench.add('shell', box(0.27, 0.04, 0.006, 0, top - 0.055, FRONT_Z + 0.002, 0.002), PAINT.ink);
  for (let i = 0; i < 6; i += 1) {
    const x = -0.118 + i * 0.04;
    const stripe: Points = [
      [x, 0],
      [x + 0.02, 0],
      [x + 0.036, 0.028],
      [x + 0.016, 0.028],
    ];
    bench.add('shell', plate(stripe, 0.003).translate(0, top - 0.069, FRONT_Z + 0.004), PAINT.caution);
  }
  for (const x of [-0.31, 0.31]) {
    bench.add('metal', disc(0.009, 0.006, x, 0.06, FRONT_Z + 0.002, 12), PAINT.steel);
    bench.add(
      'shell',
      box(0.013, 0.0025, 0.002, 0, 0, 0, 0.0008)
        .rotateZ(random() * Math.PI)
        .translate(x, 0.06, FRONT_Z + 0.0052),
      PAINT.ink,
    );
  }
  addCautionTag(
    bench,
    new Matrix4().makeRotationZ((random() - 0.5) * 0.14).setPosition(0.305, top - 0.06, FRONT_Z + 0.002),
  );
  addGlyph(
    bench,
    Math.min(0.13, blockHeight * 0.41),
    new Matrix4().makeTranslation(0, blockY, FRONT_Z - 0.002),
  );

  // Two dials: stock on +X (continuous arc), self-test on -X (split arc).
  for (const side of [-1, 1]) {
    const matrix = new Matrix4().makeTranslation(side * GAUGE_X, blockY, FRONT_Z);
    bench.add('shell', disc(0.049, 0.008, 0, 0, 0, 28), PAINT.ink, matrix);
    bench.add('metal', new TorusGeometry(0.05, 0.006, 8, 28).translate(0, 0, 0.005), PAINT.steel, matrix);
    const low = Math.PI / 2 - GAUGE_SWEEP / 2;
    const arcs = side > 0 ? 1 : 3;
    for (let i = 0; i < arcs; i += 1) {
      const step = GAUGE_SWEEP / arcs;
      const gap = arcs > 1 ? 0.12 : 0;
      bench.add(
        'shell',
        plate(ringSector(0.034, 0.042, low + step * i + gap, low + step * (i + 1) - gap), 0.002).translate(0, 0, 0.004),
        side > 0 ? spec.accent : PAINT.white,
        matrix,
      );
    }
  }
}

function buildLid(bench: Bench): void {
  const { variant, spec, random } = bench;
  const { top } = spec;
  const outline = LID_OUTLINES[variant];
  const lid = new Matrix4().makeRotationX(-LID_TILT).setPosition(0, top + 0.012, HINGE_Z);

  bench.add('shell', plate(outline, 0.032, 0.008).translate(0, 0, -0.1), PAINT.shell, lid);
  bench.add('shell', plate(outline, 0.07, 0.006, insetLid(outline, 0.035)).translate(0, 0, -0.07), PAINT.shell, lid);
  bench.add('soft', plate(insetLid(outline, 0.012), 0.004, 0, insetLid(outline, 0.022)), PAINT.bumper, lid);
  bench.add('soft', plate(insetLid(outline, 0.034), 0.025).translate(0, 0, -0.07), PAINT.foam, lid);

  const height = heightOf(outline);
  for (let y = 0.07; y < height - 0.06; y += 0.052) {
    const reach = halfWidthAt(outline, y) - 0.06;
    bench.add('soft', rod(new Vector3(-reach, y, -0.045), new Vector3(reach, y, -0.045), 0.014, 10), PAINT.rib, lid);
  }

  addGlyph(
    bench,
    spec.lidGlyphRadius,
    lid.clone().multiply(new Matrix4().makeTranslation(0, spec.lidGlyphY, -0.031)),
  );
  for (const side of [-1, 1]) {
    const tag = new Matrix4()
      .makeRotationZ((random() - 0.5) * 0.24)
      .setPosition(side * 0.36, 0.45, -0.03);
    addCautionTag(bench, lid.clone().multiply(tag));

    // Dual hinges: alternating knuckles on a common pin, plus the tub leaf.
    const x = side * 0.34;
    const pinY = top + 0.006;
    for (let k = 0; k < 5; k += 1) {
      const from = x - 0.075 + k * 0.03;
      bench.add(
        'metal',
        rod(new Vector3(from, pinY, HINGE_Z), new Vector3(from + 0.028, pinY, HINGE_Z), 0.015, 14),
        k % 2 === 0 ? PAINT.steel : PAINT.darkSteel,
      );
    }
    bench.add('metal', rod(new Vector3(x - 0.082, pinY, HINGE_Z), new Vector3(x + 0.082, pinY, HINGE_Z), 0.007), PAINT.steel);
    bench.add('metal', box(0.14, 0.07, 0.008, x, top - 0.035, -0.242, 0.002), PAINT.darkSteel);
    bench.add('metal', box(0.14, 0.05, 0.008, x, 0.03, 0, 0.002), PAINT.darkSteel, lid);

    // Two-stage stay holding the lid open.
    const foot = new Vector3(side * 0.505, top + 0.012, 0.02);
    const head = new Vector3(side * 0.505, 0.3, 0.012).applyMatrix4(lid);
    const joint = foot.clone().lerp(head, 0.56);
    bench.add('metal', rod(foot, joint, 0.01, 12), PAINT.darkSteel);
    bench.add('metal', rod(joint, head, 0.0055, 10), PAINT.steel);
    bench.add('metal', box(0.026, 0.024, 0.034, foot.x, top + 0.01, foot.z, 0.004), PAINT.steel);
  }
}

/** Static half of the self-test: rails, end posts, contacts, flag pivots. */
function buildTestDeck(bench: Bench): void {
  const { top, stations } = bench.spec;
  const railY = top + RAIL_RISE;
  bench.add('metal', rod(new Vector3(-0.47, railY, 0.365), new Vector3(0.47, railY, 0.365), 0.007), PAINT.steel);
  for (const side of [-1, 1]) {
    bench.add('shell', box(0.03, 0.12, 0.076, side * 0.475, top + 0.04, 0.342), PAINT.deck);
  }
  for (const x of stations) {
    bench.add('metal', post(0.015, 0.006, x, top - 0.02, 0.305, 18), PAINT.steel);
    bench.add('shell', post(0.021, 0.003, x, top - 0.02, 0.305, 18), PAINT.caution);
    bench.add('metal', box(0.016, 0.018, 0.016, x + 0.02, top - 0.012, 0.262, 0.003), PAINT.darkSteel);
  }
}

// ---------------------------------------------------------------------------
// Loadouts
// ---------------------------------------------------------------------------

function loadBandages(bench: Bench): Loadout {
  const { spec, paint, random } = bench;
  const { top } = spec;
  const z = 0.08;
  const fullRadius = 0.105;
  const coreRadius = 0.036;
  const rolls = [
    { x: -0.34, y: top + 0.05 },
    { x: -0.11, y: top + 0.05 },
    { x: -0.225, y: top + 0.24 },
  ] as const;

  const bracket: Points = [
    [-0.42, top - 0.098],
    [-0.03, top - 0.098],
    [-0.17, top + 0.28],
    [-0.28, top + 0.28],
  ];
  bench.add('shell', plate(bracket, 0.014, 0.003).translate(0, 0, -0.016), PAINT.deck);
  for (const roll of rolls) {
    bench.add('soft', disc(0.034, 0.165, roll.x, roll.y, z + 0.0025, 20), PAINT.card);
    bench.add('metal', disc(0.02, 0.2, roll.x, roll.y, z + 0.005, 16), PAINT.steel);
    bench.add('metal', disc(0.026, 0.008, roll.x, roll.y, z + 0.102, 6), PAINT.darkSteel);
  }

  // Unit-radius roll along Z; only the radius is scaled as the tape is used.
  const half = 0.075;
  const faces: ReadonlyArray<readonly [Points, number]> = [
    [[[0, -half], [0.95, -half], [1, -half + 0.004], [1, half - 0.004], [0.95, half]], PAINT.cream],
    [[[0.95, half], [0.84, half]], PAINT.creamShade],
    [[[0.84, half], [0.72, half]], PAINT.cream],
    [[[0.72, half], [0.6, half]], PAINT.creamShade],
    [[[0.6, half], [0, half]], PAINT.cream],
  ];
  const parts = faces.map(([profile, hex]) => paint(revolve(profile, 32).rotateX(Math.PI / 2), hex));
  // Loose tape end: makes the tension check visible.
  parts.push(paint(box(0.3, 0.04, half * 1.96, 0, 1.0, 0, 0.004), PAINT.creamShade));
  const rollPool = bench.pool('rolls', 'soft', rolls.length, parts);
  const rollMatrices = matricesOf(rollPool);

  const columns: Column[] = [];
  for (let i = 0; i < 4; i += 1) {
    const x = 0.115 + i * 0.095;
    const base = top - 0.04 + i * 0.025;
    const rackTop = base + 0.01;
    const rackBase = top - 0.098;
    bench.add('soft', box(0.093, rackTop - rackBase, 0.13, x, (rackTop + rackBase) / 2, z), PAINT.rib);
    bench.add(
      'glass',
      revolve(
        [
          [0, base],
          [0.03, base],
          [0.036, base + 0.008],
          [0.036, base + 0.21],
          [0.016, base + 0.245],
          [0.014, base + 0.262],
          [0.022, base + 0.28],
          [0.018, base + 0.31],
          [0, base + 0.325],
        ],
        20,
      ).translate(x, 0, z),
      spec.glass,
    );
    // Break ring on the neck and a batch ring on the body.
    bench.add('shell', post(0.0165, 0.006, x, base + 0.252, z, 16), PAINT.white);
    bench.add('shell', new TorusGeometry(0.036, 0.002, 6, 20).rotateX(Math.PI / 2).translate(x, base + 0.035, z), PAINT.ink);
    columns.push({ x, y: base + 0.008, z, height: 0.195, wear: seededWear(random) });
  }

  return {
    fluidRadius: 0.0305,
    columns,
    clamps: [
      { x: 0.115 - 0.036 - CLAMP_REACH, z, facing: 1 },
      { x: 0.4 + 0.036 + CLAMP_REACH, z, facing: -1 },
    ],
    update(level, drive, survey) {
      // Constant tape thickness: the cross-section area, not the radius, is linear.
      const core = coreRadius * coreRadius;
      const radius = Math.sqrt(core + (fullRadius * fullRadius - core) * level);
      const angle = -0.7 * drive * stationDip(survey, 0);
      for (let i = 0; i < rolls.length; i += 1) {
        const roll = rolls[i];
        if (roll) writeSpinZ(rollMatrices, i, roll.x, roll.y, z, angle, 1, radius);
      }
      rollPool.instanceMatrix.needsUpdate = true;
    },
  };
}

function loadInjectors(bench: Bench): Loadout {
  const { spec, paint, random } = bench;
  const { top } = spec;
  const z = 0.06;
  const columns: Column[] = [];
  const clamps: ClampMount[] = [];

  for (const x of [-0.2, 0.2]) {
    bench.add('soft', post(0.1, 0.03, x, top - 0.1, z, 24), PAINT.rib);
    bench.add(
      'shell',
      revolve(
        [
          [0, top - 0.098],
          [0.05, top - 0.098],
          [0.088, top - 0.05],
          [0.088, top + 0.094],
          [0.082, top + 0.1],
          [0, top + 0.1],
        ],
        32,
      ).translate(x, 0, z),
      PAINT.white,
    );
    bench.add('shell', post(0.091, 0.022, x, top + 0.012, z, 32), spec.accent);
    bench.add('glass', revolve([[0.072, top + 0.1], [0.072, top + 0.43]], 32).translate(x, 0, z), spec.glass);
    bench.add(
      'shell',
      revolve(
        [
          [0, top + 0.43],
          [0.08, top + 0.43],
          [0.086, top + 0.436],
          [0.086, top + 0.472],
          [0.078, top + 0.48],
          [0, top + 0.48],
        ],
        32,
      ).translate(x, 0, z),
      PAINT.white,
    );
    for (let i = 0; i <= 6; i += 1) {
      const width = i % 3 === 0 ? 0.026 : 0.016;
      bench.add('shell', box(width, 0.004, 0.003, x, top + 0.105 + i * 0.05, z + 0.0725, 0.001), PAINT.ink);
    }
    columns.push({ x, y: top + 0.105, z, height: 0.3, wear: seededWear(random) });
    clamps.push(
      { x: x - 0.088 - CLAMP_REACH, z, facing: 1 },
      { x: x + 0.088 + CLAMP_REACH, z, facing: -1 },
    );
  }

  // Yoke pairing the two units.
  bench.add('shell', box(0.25, 0.034, 0.05, 0, top + 0.455, z), spec.accent);
  bench.add('metal', box(0.04, 0.55, 0.036, 0, top + 0.177, -0.04), PAINT.darkSteel);
  bench.add('metal', box(0.04, 0.028, 0.09, 0, top + 0.452, 0), PAINT.darkSteel);

  const plungers = bench.pool('plungers', 'metal', columns.length, [
    paint(post(0.064, 0.02, 0, 0, 0, 28), PAINT.bumper),
    paint(post(0.014, 0.37, 0, 0.02, 0, 14), PAINT.steel),
    paint(post(0.03, 0.02, 0, 0.385, 0, 20), PAINT.steel),
    paint(box(0.14, 0.014, 0.03, 0, 0.395, 0, 0.005), PAINT.steel),
  ]);
  const matrices = matricesOf(plungers);

  return {
    fluidRadius: 0.064,
    columns,
    clamps,
    update(level, drive, survey) {
      for (let i = 0; i < columns.length; i += 1) {
        const column = columns[i];
        if (!column) continue;
        // The piston rides on the liquid; its thumb bar turns to check the lock.
        const y = column.y + columnHeight(column, level);
        const twist = (Math.PI / 2) * drive * stationDip(survey, i);
        writeSpinY(matrices, i, column.x, y, column.z, twist, 1);
      }
      plungers.instanceMatrix.needsUpdate = true;
    },
  };
}

function loadCartridges(bench: Bench): Loadout {
  const { spec, paint, random } = bench;
  const { top } = spec;
  const z = 0.06;
  const face = z + 0.1;
  const columns: Column[] = [];
  const clamps: ClampMount[] = [];
  const centres = spec.stations;

  centres.forEach((x, index) => {
    bench.add('shell', box(0.2, 0.42, 0.2, x, top + 0.112, z, 0.016), PAINT.white);
    bench.add('shell', box(0.15, 0.024, 0.15, x, top + 0.328, z, 0.006), PAINT.deck);
    bench.add('shell', box(0.19, 0.008, 0.004, x, top + 0.024, face, 0.0015), spec.accent);
    bench.add('soft', box(0.17, 0.012, 0.006, x, top + 0.3, face, 0.002), PAINT.bumper);

    // Pump bezel, sight glass with end fittings, cartridge number as studs.
    bench.add('shell', disc(0.05, 0.004, x + 0.04, top + 0.2, face, 28), PAINT.ink);
    bench.add('metal', new TorusGeometry(0.052, 0.005, 8, 28).translate(x + 0.04, top + 0.2, face + 0.002), PAINT.steel);
    bench.add('glass', post(0.02, 0.21, x - 0.06, top + 0.055, face, 18), spec.glass);
    for (const y of [top + 0.043, top + 0.265]) {
      bench.add('metal', post(0.023, 0.014, x - 0.06, y, face, 18), PAINT.darkSteel);
    }
    for (let i = 0; i <= index; i += 1) {
      bench.add('shell', disc(0.008, 0.006, x + 0.04 + (i - index / 2) * 0.024, top + 0.09, face + 0.001, 12), PAINT.ink);
    }

    columns.push({ x: x - 0.06, y: top + 0.057, z: face, height: 0.206, wear: seededWear(random) });
    // Staggered in Z: arms of neighbouring cartridges cross without touching.
    clamps.push(
      { x: x - 0.1 - CLAMP_REACH, z: 0, facing: 1 },
      { x: x + 0.1 + CLAMP_REACH, z: 0.12, facing: -1 },
    );
  });

  const rotorParts = [paint(disc(0.014, 0.022, 0, 0, 0.011, 16), PAINT.white)];
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2;
    rotorParts.push(
      paint(box(0.036, 0.011, 0.01, 0.018, 0, 0.009, 0.003).rotateZ(angle), PAINT.white),
      paint(disc(0.011, 0.02, 0.033, 0, 0.01, 14).rotateZ(angle), spec.accent),
    );
  }
  const rotors = bench.pool('rotors', 'shell', centres.length, rotorParts);
  const rotorMatrices = matricesOf(rotors);

  const pistons = bench.pool('pistons', 'metal', centres.length, [
    paint(post(0.024, 0.12, 0, -0.06, 0, 18), PAINT.steel),
    paint(post(0.042, 0.02, 0, 0.06, 0, 24), PAINT.darkSteel),
  ]);
  const pistonMatrices = matricesOf(pistons);

  return {
    fluidRadius: 0.0155,
    columns,
    clamps,
    update(_level, drive, survey) {
      const spin = -ROTOR_TURNS * Math.PI * 2 * drive * survey.prime;
      for (let i = 0; i < centres.length; i += 1) {
        const x = centres[i] ?? 0;
        const press = PISTON_STROKE * drive * stationDip(survey, i);
        writeSpinZ(rotorMatrices, i, x + 0.04, top + 0.2, face + 0.003, spin, 1, 1);
        writeSpinY(pistonMatrices, i, x, top + 0.34 - press, z, 0, 1);
      }
      rotors.instanceMatrix.needsUpdate = true;
      pistons.instanceMatrix.needsUpdate = true;
    },
  };
}

function createLoadout(bench: Bench): Loadout {
  switch (bench.variant) {
    case 1:
      return loadBandages(bench);
    case 2:
      return loadInjectors(bench);
    case 3:
      return loadCartridges(bench);
  }
}

// ---------------------------------------------------------------------------
// Public factory
// ---------------------------------------------------------------------------

/**
 * Builds one trauma case, full and parked. See the file header for axes, inputs
 * and ownership.
 */
export function triageCase(seed: number, variant: TriageCaseVariant): TriageCase {
  // Untyped callers may pass anything: fall back to the basic case.
  const kind: TriageCaseVariant = variant === 2 || variant === 3 ? variant : 1;
  const spec = SPECS[kind];
  const { top, stations } = spec;
  const random = createRandom(seed);
  const paint = createPainter(random);

  const group = new Group();
  group.name = `triageCase:${kind}`;
  const content = new Group();
  content.name = 'content';
  group.add(content);

  const materials: Record<Finish, MeshStandardMaterial> = {
    shell: new MeshStandardMaterial({ vertexColors: true, roughness: 0.54, metalness: 0 }),
    soft: new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
    metal: new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.92 }),
    fluid: new MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0 }),
    glass: new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.08,
      metalness: 0,
      transparent: true,
      opacity: spec.glassOpacity,
      depthWrite: false,
    }),
  };
  const geometries: BufferGeometry[] = [];
  const pools: InstancedMesh[] = [];

  const solid = (name: string, finish: Finish, parts: BufferGeometry[]): Mesh => {
    const geometry = merge(parts);
    geometries.push(geometry);
    const mesh = new Mesh(geometry, materials[finish]);
    mesh.name = name;
    mesh.receiveShadow = finish !== 'glass';
    return mesh;
  };

  const statics: Record<Exclude<Finish, 'fluid'>, BufferGeometry[]> = {
    shell: [],
    soft: [],
    metal: [],
    glass: [],
  };

  const bench: Bench = {
    variant: kind,
    spec,
    random,
    paint,
    add(finish, part, hex, matrix) {
      if (matrix) part.applyMatrix4(matrix);
      statics[finish].push(paint(part, hex));
    },
    pool(name, finish, count, parts) {
      const geometry = merge(parts);
      geometries.push(geometry);
      const mesh = new InstancedMesh(geometry, materials[finish], count);
      mesh.name = name;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      // three caches instance bounds on first use; fixed ones never go stale.
      mesh.boundingBox = ENVELOPE.clone();
      mesh.boundingSphere = ENVELOPE.getBoundingSphere(new Sphere());
      pools.push(mesh);
      content.add(mesh);
      return mesh;
    },
  };

  buildTub(bench);
  buildLid(bench);
  buildTestDeck(bench);
  const loadout = createLoadout(bench);
  const { columns, clamps } = loadout;

  for (const clamp of clamps) {
    bench.add('metal', box(0.03, 0.045, 0.05, clamp.x, top - 0.0755, clamp.z, 0.004), PAINT.darkSteel);
  }

  for (const finish of ['shell', 'soft', 'metal', 'glass'] as const) {
    const mesh = solid(finish, finish, statics[finish]);
    mesh.castShadow = finish !== 'glass';
    mesh.matrixAutoUpdate = false;
    content.add(mesh);
  }

  // Moving half of the self-test.
  const carriage = solid('carriage', 'shell', [
    paint(box(0.1, 0.075, 0.1, 0, 0, 0, 0.01), spec.accent),
    paint(box(0.06, 0.01, 0.06, 0.012, 0.039, 0.012, 0.004), PAINT.deck),
    paint(box(0.008, 0.05, 0.006, 0, 0, 0.05, 0.002), PAINT.white),
  ]);
  carriage.position.set(PARK_X, top + RAIL_RISE, 0.335);
  const probe = solid('probe', 'metal', [
    paint(post(0.008, 0.1275, 0, -0.045, -0.03, 14), PAINT.steel),
    paint(post(0.018, 0.016, 0, 0.0825, -0.03, 18), PAINT.darkSteel),
  ]);
  carriage.add(probe);

  const screwParts = [
    paint(rod(new Vector3(-0.46, 0, 0), new Vector3(0.515, 0, 0), 0.008, 10), PAINT.steel),
    paint(rod(new Vector3(0.5, 0, 0), new Vector3(0.518, 0, 0), 0.016, 14), PAINT.darkSteel),
    paint(new TorusGeometry(0.042, 0.006, 8, 24).rotateY(Math.PI / 2).translate(0.51, 0, 0), PAINT.darkSteel),
  ];
  for (const offset of [0, Math.PI]) {
    screwParts.push(paint(new TubeGeometry(new ScrewThread(0.9, 0.009, offset), 72, 0.003, 5), PAINT.steel));
  }
  for (let i = 0; i < 3; i += 1) {
    screwParts.push(
      paint(box(0.008, 0.04, 0.009, 0.51, 0.021, 0, 0.002).rotateX((i / 3) * Math.PI * 2), PAINT.steel),
    );
  }
  const screw = solid('screw', 'metal', screwParts);
  screw.position.set(0, top + RAIL_RISE, 0.325);
  content.add(carriage, screw);

  const clampPool = bench.pool('clamps', 'metal', clamps.length, [
    paint(box(0.016, 0.14, 0.032, 0, 0.07, 0, 0.004), PAINT.steel),
    paint(box(0.023, 0.02, 0.04, 0.0115, 0.13, 0, 0.003), PAINT.bumper),
    paint(disc(0.012, 0.044, 0, 0, 0, 14), PAINT.darkSteel),
  ]);
  const flagPool = bench.pool('flags', 'shell', stations.length, [
    paint(box(0.055, 0.02, 0.006, 0.0275, 0, 0, 0.002), PAINT.pass),
    paint(box(0.012, 0.022, 0.0075, 0.046, 0, 0, 0.002), PAINT.white),
  ]);
  const needlePool = bench.pool('needles', 'shell', 2, [
    paint(box(0.006, 0.046, 0.003, 0, 0.014, 0, 0.001), PAINT.white),
    paint(disc(0.008, 0.006, 0, 0, 0, 14), PAINT.caution),
  ]);
  const fluidPool = bench.pool('fluid', 'fluid', columns.length, [
    paint(post(loadout.fluidRadius, 1, 0, 0, 0, 24), spec.fluid),
  ]);
  const clampMatrices = matricesOf(clampPool);
  const flagMatrices = matricesOf(flagPool);
  const needleMatrices = matricesOf(needlePool);
  const fluidMatrices = matricesOf(fluidPool);
  const gaugeY = (0.03 + top - WELL_DEPTH) / 2;

  const survey: Survey = { carriageX: PARK_X, dip: 0, station: -1, grip: 0, prime: 0 };
  let disposed = false;
  let lastPhase = Number.NaN;
  let lastLevel = Number.NaN;
  let lastLoad = Number.NaN;
  let lastReduced = false;

  const tick = (seconds: number, fill: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const level = unit(fill);
    const load = unit(activity);
    const engage = ease(load / ENGAGE_AT);
    const phase = reduced || engage === 0 ? 0 : cyclePhase(seconds);
    // Same pose as the previous call: no work, no buffer upload.
    if (phase === lastPhase && level === lastLevel && load === lastLoad && reduced === lastReduced) {
      return;
    }
    lastPhase = phase;
    lastLevel = level;
    lastLoad = load;
    lastReduced = reduced;

    sampleSurvey(survey, phase, stations);
    const drive = engage * (0.6 + 0.4 * load);

    const x = lerp(PARK_X, survey.carriageX, engage);
    carriage.position.x = x;
    screw.rotation.x = (-(x - PARK_X) / SCREW_PITCH) * Math.PI * 2;
    probe.position.y = -PROBE_STROKE * drive * survey.dip;

    // Reduced motion reports an engaged drive as gripped and passed, at rest.
    const grip = (reduced ? 1 : survey.grip) * engage;
    for (let i = 0; i < clamps.length; i += 1) {
      const clamp = clamps[i];
      if (!clamp) continue;
      writeSpinZ(clampMatrices, i, clamp.x, top - 0.06, clamp.z, CLAMP_OPEN * (1 - grip), clamp.facing, 1);
    }
    for (let i = 0; i < stations.length; i += 1) {
      const pass = (reduced ? 1 : passFlag(phase, i, stations.length)) * engage;
      writeSpinZ(flagMatrices, i, (stations[i] ?? 0) + 0.02, top - 0.001, 0.262, (Math.PI / 2) * pass, 1, 1);
    }

    writeSpinZ(needleMatrices, 0, GAUGE_X, gaugeY, FRONT_Z + 0.01, GAUGE_SWEEP * (0.5 - level), 1, 1);
    writeSpinZ(needleMatrices, 1, -GAUGE_X, gaugeY, FRONT_Z + 0.01, GAUGE_SWEEP * (0.5 - load), 1, 1);

    for (let i = 0; i < columns.length; i += 1) {
      const column = columns[i];
      if (!column) continue;
      writeSpinY(fluidMatrices, i, column.x, column.y, column.z, 0, columnHeight(column, level));
    }

    clampPool.instanceMatrix.needsUpdate = true;
    flagPool.instanceMatrix.needsUpdate = true;
    needlePool.instanceMatrix.needsUpdate = true;
    fluidPool.instanceMatrix.needsUpdate = true;
    loadout.update(level, drive, survey);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    content.removeFromParent();
    for (const pool of pools) pool.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of Object.values(materials)) material.dispose();
  };

  tick(0, 1, 0, true);
  return { group, tick, dispose };
}
