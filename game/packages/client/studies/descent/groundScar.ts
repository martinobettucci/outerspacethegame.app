/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * Persistent wreckage of a destroyed defensive emplacement.
 *
 * LOCAL AXES
 *   Origin at the centre of the footprint, board surface at Y = 0, up = +Y.
 *   Everything stays inside a 1-unit-diameter footprint (radius 0.5 in XZ) and
 *   never dips below Y = 0. Solids stay under about 0.5 high; smoke tops out
 *   below 1.45. Place, rotate and uniformly scale the returned group (or its
 *   parent) to fit a board cell.
 *
 * INTEGRATION
 *   const scar = groundScar(emplacementSeed);
 *   cell.add(scar.group);
 *   // every frame:
 *   scar.tick(clockSeconds, now - destroyedAt, prefersReducedMotion);
 *   // on removal:
 *   cell.remove(scar.group);
 *   scar.dispose();
 *
 * STATUS INPUTS of tick(seconds, damageAge, reduced)
 *   seconds    Scene clock. It only drives a faint, slow shimmer of the coals;
 *              the wreck never integrates it, so frame rate is irrelevant.
 *              Non-finite values are read as 0.
 *   damageAge  Seconds since destruction. The whole pose is a pure function of
 *              it: it may jump, pause or run backward.
 *                < 0, NaN     hidden
 *                0 .. 0.4     parts drop into place, low dust rolls outward;
 *                             nothing glows, the separate explosion owns this
 *                0.4 .. 12    coals, smoke column and embers, all cooling
 *                >= 12        cold, permanent ruin; ticks upload nothing
 *   reduced    Reduced motion: shows the cold ruin directly, whatever the age,
 *              with no smoke, ember, glow or movement.
 *
 * OWNERSHIP
 *   The module owns every geometry, material, texture and instance buffer it
 *   creates, as well as `group.visible`. The caller owns the group's transform
 *   and its place in the scene graph. dispose() is idempotent, releases only
 *   owned resources and leaves the group hidden so that a group still attached
 *   cannot upload them again. Lights, shadows and tone mapping belong to the
 *   host scene.
 *
 * COST
 *   At most 10 draws, 8 once cold. Only the ring and barrel cast shadows, so
 *   one single-pass shadow light brings the peak to 12.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  Quaternion,
  Sphere,
  Vector3,
} from 'three';
import type { Curve } from 'three';

export interface GroundScar {
  /** Add this to the board; its transform belongs to the caller. */
  readonly group: Group;
  /** Applies the state for the given clock, damage age and motion preference. */
  tick(seconds: number, damageAge: number, reduced: boolean): void;
  /** Releases owned GPU resources. Safe to call more than once. */
  dispose(): void;
}

type Random = () => number;
type Loop = readonly Vector3[];
/** Writes a linear colour and returns the heat coordinate (0 cold .. 1 hot). */
type Paint = (point: Vector3, out: Color) => number;

const TAU = Math.PI * 2;
const UP = new Vector3(0, 1, 0);

/** All solids are at rest from this age onward. */
const SETTLE_AGE = 0.4;
/** Nothing glows, smokes or moves from this age onward. */
const COLD_AGE = 12;

/** Static ground parts are confined slightly inside the 0.5 footprint. */
const CONFINED_RADIUS = 0.49;
const GROUND_CLEARANCE = 0.002;

/** The base is sheared along a plane that the fallen ring rests on. */
const BASE_MEAN_HEIGHT = 0.081;
const BASE_SHEAR = 0.051;
const COLLAPSE_ANGLE = 0.238;

const PLATE_COUNT = 5;
const SHARD_COUNT = 8;
const SMOKE_COUNT = 26;
const DUST_COUNT = 9;
const PUFF_CAPACITY = SMOKE_COUNT + DUST_COUNT;
const EMBER_COUNT = 28;

/** Coal shimmer repeats on this period, which keeps huge clocks precise. */
const SHIMMER_PERIOD = 24;
const COAL_PEAK = 0.9;
const EMBER_PEAK = 0.95;

const SOOT = new Color(0.018, 0.017, 0.017);
const STEEL = new Color(0.1, 0.104, 0.112);
const TORN_STEEL = new Color(0.2, 0.19, 0.178);
const PEDESTAL = new Color(0.062, 0.06, 0.058);
const CABLE_SHEATH = new Color(0.036, 0.031, 0.029);
const COPPER = new Color(0.19, 0.085, 0.044);
const CHARCOAL = new Color(0.011, 0.01, 0.01);
const ASH = new Color(0.082, 0.077, 0.072);
const CINDER = new Color(0.026, 0.023, 0.022);

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function at<T>(items: ArrayLike<T>, index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new RangeError(`groundScar: index ${index} outside 0..${items.length - 1}`);
  }
  return item;
}

/** mulberry32 seeded from all 64 bits, so fractional seeds stay distinct. */
function createRandom(seed: number): Random {
  const bits = new DataView(new ArrayBuffer(8));
  bits.setFloat64(0, Number.isFinite(seed) ? seed + 0 : 0);
  let state = (Math.imul(bits.getUint32(0), 0x9e3779b1) ^ bits.getUint32(4) ^ 0x5ca2b011) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random: Random, low: number, high: number): number {
  return low + (high - low) * random();
}

/** Smooth deterministic noise in -1..1. */
function ripple(x: number, y: number, z: number, phase: number): number {
  return (
    (Math.sin(x * 1.9 + y * 2.3 + phase) +
      Math.sin(y * 2.9 - z * 1.7 + phase * 1.37) +
      Math.sin(z * 3.1 + x * 2.2 - phase * 0.71)) /
    3
  );
}

function polar(angle: number, radius: number, y: number): Vector3 {
  return new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
}

/** Keeps a static ground part above the board and inside the footprint. */
function confine(point: Vector3): Vector3 {
  point.y = Math.max(point.y, GROUND_CLEARANCE);
  const radius = Math.hypot(point.x, point.z);
  if (radius > CONFINED_RADIUS) {
    point.x *= CONFINED_RADIUS / radius;
    point.z *= CONFINED_RADIUS / radius;
  }
  return point;
}

function mottled(base: Color, spread: number, phase: number): Paint {
  return (point, out) => {
    out
      .copy(base)
      .multiplyScalar(1 + spread * ripple(point.x * 14, point.y * 14, point.z * 14, phase));
    return 0;
  };
}

function sootedSteel(phase: number): Paint {
  return (point, out) => {
    const wear = ripple(point.x * 13, point.y * 13, point.z * 13, phase);
    out.copy(SOOT).lerp(STEEL, MathUtils.smoothstep(wear, -0.55, 0.5));
    return 0;
  };
}

// ---------------------------------------------------------------------------
// Closed-solid builder
// ---------------------------------------------------------------------------

/**
 * Merges closed, flat-shaded solids into one geometry. Winding is normalised
 * from each solid's signed volume, so mirrored layouts need no special case.
 */
class SolidBuilder {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly heat: number[] = [];
  private readonly scratch = new Vector3();
  private readonly scratchEdge = new Vector3();
  private readonly tint = new Color();

  /**
   * Skins a sequence of equally sized closed loops. `closed` joins the last
   * loop to the first (tubes with a bore, plates with a hole, annuli);
   * otherwise both ends are capped.
   */
  addLoft(loops: readonly Loop[], paint: Paint, closed: boolean): void {
    const triangles: Vector3[] = [];
    const sides = at(loops, 0).length;
    const spans = closed ? loops.length : loops.length - 1;
    for (let i = 0; i < spans; i += 1) {
      const near = at(loops, i);
      const far = at(loops, (i + 1) % loops.length);
      for (let j = 0; j < sides; j += 1) {
        const next = (j + 1) % sides;
        const a = at(near, j);
        const b = at(near, next);
        const c = at(far, next);
        const d = at(far, j);
        triangles.push(a, b, c, a, c, d);
      }
    }
    if (!closed) {
      const first = at(loops, 0);
      const last = at(loops, loops.length - 1);
      const firstCentre = centroid(first);
      const lastCentre = centroid(last);
      for (let j = 0; j < sides; j += 1) {
        const next = (j + 1) % sides;
        triangles.push(firstCentre, at(first, next), at(first, j));
        triangles.push(lastCentre, at(last, j), at(last, next));
      }
    }
    this.addSolid(triangles, paint);
  }

  /** Adds consistently wound triangles (three points each) of a closed solid. */
  addSolid(triangles: readonly Vector3[], paint: Paint): void {
    let volume = 0;
    for (let i = 0; i < triangles.length; i += 3) {
      this.scratch.crossVectors(at(triangles, i + 1), at(triangles, i + 2));
      volume += at(triangles, i).dot(this.scratch);
    }
    const inverted = volume < 0;
    for (let i = 0; i < triangles.length; i += 3) {
      const a = at(triangles, i);
      const b = at(triangles, inverted ? i + 2 : i + 1);
      const c = at(triangles, inverted ? i + 1 : i + 2);
      this.scratch.subVectors(b, a);
      this.scratchEdge.subVectors(c, a);
      if (this.scratch.cross(this.scratchEdge).lengthSq() < 1e-22) continue;
      this.addVertex(a, paint);
      this.addVertex(b, paint);
      this.addVertex(c, paint);
    }
  }

  build(withHeat = false): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    if (withHeat) geometry.setAttribute('uv', new Float32BufferAttribute(this.heat, 2));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private addVertex(point: Vector3, paint: Paint): void {
    const heat = paint(point, this.tint);
    this.positions.push(point.x, point.y, point.z);
    this.colors.push(this.tint.r, this.tint.g, this.tint.b);
    this.heat.push(heat, 0.5);
  }
}

function centroid(loop: Loop): Vector3 {
  const centre = new Vector3();
  for (const point of loop) centre.add(point);
  return centre.divideScalar(loop.length);
}

/** Loops of a rectangular bar bent along an arc in the XZ plane. */
function arcLoops(
  from: number,
  to: number,
  segments: number,
  low: number,
  high: number,
  outer: number,
  innerAt: (index: number) => number,
  tear: () => number,
): Vector3[][] {
  const loops: Vector3[][] = [];
  for (let i = 0; i <= segments; i += 1) {
    const angle = from + ((to - from) * i) / segments;
    const inner = innerAt(i);
    const broken = i === 0 || i === segments;
    const corner = (radius: number, y: number): Vector3 =>
      polar(broken ? angle + tear() : angle, radius, y);
    loops.push([corner(inner, low), corner(outer, low), corner(outer, high), corner(inner, high)]);
  }
  return loops;
}

/** Loops of a tapering round tube swept along a curve. */
function tubeLoops(
  curve: Curve<Vector3>,
  segments: number,
  sides: number,
  startRadius: number,
  endRadius: number,
): Vector3[][] {
  const frames = curve.computeFrenetFrames(segments, false);
  const loops: Vector3[][] = [];
  for (let i = 0; i <= segments; i += 1) {
    const progress = i / segments;
    const centre = curve.getPointAt(progress);
    const radius = MathUtils.lerp(startRadius, endRadius, progress);
    const loop: Vector3[] = [];
    for (let j = 0; j < sides; j += 1) {
      const angle = (j / sides) * TAU;
      loop.push(
        confine(
          centre
            .clone()
            .addScaledVector(at(frames.normals, i), Math.cos(angle) * radius)
            .addScaledVector(at(frames.binormals, i), Math.sin(angle) * radius),
        ),
      );
    }
    loops.push(loop);
  }
  return loops;
}

// ---------------------------------------------------------------------------
// Seeded layout and solid parts
// ---------------------------------------------------------------------------

/** Shared composition: where the base failed and which way things fell. */
interface Layout {
  /** World-local angle of the breach in the base. */
  readonly breach: number;
  /** Mirrors the composition: +1 or -1. */
  readonly side: number;
  /** Heading of the fallen barrel. */
  readonly heading: number;
}

/** Angle at `offset` radians from the breach, mirrored by the layout. */
function around(layout: Layout, offset: number): number {
  return layout.breach + layout.side * offset;
}

function baseTop(offset: number): number {
  return BASE_MEAN_HEIGHT - BASE_SHEAR * Math.cos(offset);
}

/** Burn relief: shallow bowl, raised ash rim, feathered edge. t is 0..1. */
function scorchHeight(t: number): number {
  return (
    0.012 +
    0.02 * MathUtils.smoothstep(t, 0.2, 0.62) -
    0.028 * MathUtils.smoothstep(t, 0.66, 0.97)
  );
}

function buildScorch(random: Random): BufferGeometry {
  const phase = random() * TAU;
  const sides = 44;
  const radii: number[] = [];
  for (let j = 0; j < sides; j += 1) {
    const angle = (j / sides) * TAU;
    const lobe = ripple(Math.cos(angle) * 1.6, 0, Math.sin(angle) * 1.6, phase);
    radii.push(0.43 + 0.04 * lobe + between(random, -0.015, 0.015));
  }
  const loops: Vector3[][] = [];
  for (const t of [0.08, 0.2, 0.33, 0.46, 0.58, 0.68, 0.78, 0.88, 0.96, 1]) {
    const loop: Vector3[] = [];
    for (let j = 0; j < sides; j += 1) {
      const point = polar((j / sides) * TAU, at(radii, j) * t, 0);
      const crumble = 0.004 * (1 - t) * ripple(point.x * 31, 0, point.z * 31, phase);
      point.y = t === 1 ? 0 : scorchHeight(t) + crumble;
      loop.push(point);
    }
    loops.push(loop);
  }
  const builder = new SolidBuilder();
  builder.addLoft(
    loops,
    (point, out) => {
      const distance = Math.hypot(point.x, point.z) / 0.47;
      const patch = 0.5 + 0.5 * ripple(point.x * 11, 0, point.z * 11, phase + 2);
      out.copy(CHARCOAL).lerp(ASH, MathUtils.smoothstep(distance, 0.35, 1.05) * patch);
      return 0;
    },
    false,
  );
  return builder.build();
}

function addCables(builder: SolidBuilder, layout: Layout, random: Random): void {
  const sheath = mottled(CABLE_SHEATH, 0.25, random() * TAU);
  const copper = mottled(COPPER, 0.2, random() * TAU);
  // Three tails spill from the breach and one hangs off the back.
  const routes: readonly (readonly [start: number, swing: number, radius: number])[] = [
    [-0.55, -0.95, 0.012],
    [-0.25, -0.4, 0.009],
    [0.35, 0.6, 0.0105],
    [-2.35, -0.5, 0.009],
  ];
  for (const [start, swing, radius] of routes) {
    const sweep = swing * between(random, 0.85, 1.15);
    const top = baseTop(start);
    const curve = new CatmullRomCurve3([
      polar(around(layout, start), 0.19, top + 0.015),
      polar(around(layout, start + sweep * 0.12), 0.27, top + 0.012),
      polar(around(layout, start + sweep * 0.5), 0.345, 0.032),
      polar(around(layout, start + sweep * 0.8), 0.4, 0.024),
      polar(
        around(layout, start + sweep),
        between(random, 0.385, 0.425),
        between(random, 0.05, 0.1),
      ),
    ]);
    builder.addLoft(tubeLoops(curve, 22, 7, radius, radius), sheath, false);

    // Stripped strands splay out of the torn sheath.
    const end = curve.getPoint(1);
    const tangent = curve.getTangent(1);
    for (let strand = 0; strand < 3; strand += 1) {
      const reach = between(random, 0.03, 0.048);
      const splay = new Vector3(
        between(random, -1, 1),
        between(random, -0.3, 1),
        between(random, -1, 1),
      ).multiplyScalar(reach * 0.55);
      const wire = new CatmullRomCurve3([
        end.clone(),
        end.clone().addScaledVector(tangent, reach * 0.5).addScaledVector(splay, 0.25),
        end.clone().addScaledVector(tangent, reach).add(splay),
      ]);
      builder.addLoft(tubeLoops(wire, 4, 4, 0.0032, 0.0014), copper, false);
    }
  }
}

/** Sheared pedestal, anchor lugs, a snapped piece of ring and cable tails. */
function buildBase(layout: Layout, random: Random): BufferGeometry {
  const builder = new SolidBuilder();
  const pedestal = mottled(PEDESTAL, 0.4, random() * TAU);
  const steel = sootedSteel(random() * TAU);

  const segments = 40;
  const wall: Vector3[][] = [];
  for (let i = 0; i < segments; i += 1) {
    const offset = (i / segments) * TAU;
    const angle = around(layout, offset);
    const top = baseTop(offset) + between(random, -0.007, 0.007);
    const chip = between(random, -0.008, 0.008);
    wall.push([
      polar(angle, 0.275 + chip, 0),
      polar(angle, 0.262 + chip, top * 0.5),
      polar(angle, 0.235 + chip * 0.5, top),
      polar(angle, 0.187 - chip * 0.5, top * 0.93),
      polar(angle, 0.17, 0),
    ]);
  }
  builder.addLoft(wall, pedestal, true);

  // Six-way anchor pattern; the lug at the breach was blown off.
  for (let lug = 1; lug < 6; lug += 1) {
    const offset = (lug / 6) * TAU;
    const angle = around(layout, offset);
    const reach = between(random, 0.315, 0.345);
    builder.addLoft(
      arcLoops(
        angle - 0.09,
        angle + 0.09,
        2,
        0.001,
        between(random, 0.034, 0.044),
        reach,
        () => 0.25,
        () => 0,
      ),
      steel,
      false,
    );
  }

  const snapped = arcLoops(-0.42, 0.42, 6, -0.0175, 0.0175, 0.25, () => 0.224, () =>
    between(random, -0.05, 0.05),
  );
  const placement = around(layout, -1.05);
  const pose = new Matrix4()
    .makeTranslation(Math.cos(placement) * 0.355, 0.07, Math.sin(placement) * 0.355)
    .multiply(new Matrix4().makeRotationY(between(random, 0, TAU)))
    .multiply(new Matrix4().makeRotationX(0.5))
    .multiply(new Matrix4().makeTranslation(-0.237, 0, 0));
  for (const loop of snapped) for (const point of loop) confine(point.applyMatrix4(pose));
  builder.addLoft(snapped, steel, false);

  addCables(builder, layout, random);
  return builder.build();
}

/** Curved armour still welded to the ring, with a ragged top and a real hole. */
function petalLoops(
  centre: number,
  halfSpan: number,
  middle: number,
  halfHeight: number,
  holeRadius: number,
  random: Random,
): Vector3[][] {
  const sides = 16;
  const loops: [Vector3[], Vector3[], Vector3[], Vector3[]] = [[], [], [], []];
  const face = (angle: number, height: number, offset: number): Vector3 =>
    polar(angle, 0.237 - 0.3 * height + offset, height);
  for (let j = 0; j < sides; j += 1) {
    const turn = (j / sides) * TAU;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const square = 1 / Math.max(Math.abs(c), Math.abs(s));
    const tear = s > 0.3 ? between(random, 0.65, 1) : 1;
    const edgeAngle = centre + c * square * halfSpan * between(random, 0.93, 1);
    const edgeHeight = middle + s * square * halfHeight * tear;
    const ragged = holeRadius * between(random, 0.8, 1.1);
    const holeAngle = centre + 0.1 * halfSpan + (c * ragged) / 0.237;
    const holeHeight = middle - 0.1 * halfHeight + s * ragged;
    loops[0].push(face(edgeAngle, edgeHeight, 0.007));
    loops[1].push(face(edgeAngle, edgeHeight, -0.007));
    loops[2].push(face(holeAngle, holeHeight, -0.007));
    loops[3].push(face(holeAngle, holeHeight, 0.007));
  }
  return loops;
}

/**
 * Turret ring: two broken rails joined by webs, leaving open windows between
 * them. Baked in its collapsed tilt, relative to its own centre.
 */
function buildRing(layout: Layout, tiltAxis: Vector3, random: Random): BufferGeometry {
  const builder = new SolidBuilder();
  const steel = sootedSteel(random() * TAU);
  const tear = (): number => between(random, -0.07, 0.07);
  const first = 0.25;
  const last = first + TAU - 1.2;

  builder.addLoft(
    arcLoops(
      around(layout, first),
      around(layout, last),
      44,
      -0.0175,
      0.0175,
      0.25,
      () => 0.224,
      tear,
    ),
    steel,
    false,
  );
  // The toothed inner race broke at different places than the outer rail.
  builder.addLoft(
    arcLoops(
      around(layout, first + 0.22),
      around(layout, last - 0.38),
      56,
      -0.014,
      0.014,
      0.184,
      (index) => (index % 4 < 2 ? 0.168 : 0.154),
      tear,
    ),
    steel,
    false,
  );
  const webs = 9;
  for (let web = 0; web < webs; web += 1) {
    const angle = around(layout, MathUtils.lerp(first + 0.34, last - 0.5, web / (webs - 1)));
    builder.addLoft(
      arcLoops(angle - 0.065, angle + 0.065, 2, -0.01, 0.01, 0.23, () => 0.178, () => 0),
      steel,
      false,
    );
  }
  for (let bolt = 0; bolt < 13; bolt += 1) {
    if (random() < 0.25) continue;
    const centre = polar(around(layout, first + 0.3 + bolt * 0.36), 0.237, 0);
    const loops = [0.015, 0.027].map((height) =>
      Array.from({ length: 6 }, (_, j) =>
        polar((j / 6) * TAU, 0.0085, height).add(centre),
      ),
    );
    builder.addLoft(loops, steel, false);
  }
  builder.addLoft(
    petalLoops(around(layout, Math.PI + 0.25), 0.48, 0.085, 0.075, 0.027, random),
    steel,
    true,
  );
  builder.addLoft(petalLoops(around(layout, 2.19), 0.3, 0.047, 0.037, 0.013, random), steel, true);

  const geometry = builder.build();
  geometry.applyMatrix4(new Matrix4().makeRotationAxis(tiltAxis, -COLLAPSE_ANGLE));
  return geometry;
}

interface BarrelStation {
  readonly t: number;
  readonly radius: number | readonly number[];
  readonly squash: number;
  /** Follows the ragged fracture instead of a clean cut. */
  readonly torn: boolean;
}

/** Hollow barrel kinked over the ring, with a fractured mounting flange. */
function buildBarrel(
  layout: Layout,
  random: Random,
): { readonly geometry: BufferGeometry; readonly pivot: Vector3 } {
  const forward = polar(layout.heading, 1, 0);
  const lateral = new Vector3(-forward.z, 0, forward.x).multiplyScalar(layout.side);
  const place = (along: number, y: number, across: number): Vector3 =>
    new Vector3(0, y, 0).addScaledVector(forward, along).addScaledVector(lateral, across);
  const pivot = place(-0.15, 0.2, 0);
  const curve = new CatmullRomCurve3(
    [
      pivot,
      place(0.03, 0.188, 0.004),
      place(0.18, 0.168, -0.004),
      place(0.29, 0.105, 0.03),
      place(0.385, 0.06, between(random, 0.07, 0.095)),
    ].map((point) => point.clone().sub(pivot)),
  );

  const sides = 18;
  const missing = Math.floor(random() * sides);
  const flange: number[] = [];
  const fracture: number[] = [];
  for (let j = 0; j < sides; j += 1) {
    const lost = (j - missing + sides) % sides < 6;
    flange.push(lost ? between(random, 0.043, 0.05) : between(random, 0.065, 0.075));
    fracture.push(j % 2 === 0 ? between(random, 0.014, 0.03) : between(random, 0, 0.01));
  }
  // Outer skin from fracture to muzzle, then back through the bore.
  const stations: readonly BarrelStation[] = [
    { t: 0, radius: flange, squash: 0, torn: true },
    { t: 0.045, radius: flange, squash: 0, torn: false },
    { t: 0.055, radius: 0.041, squash: 0, torn: false },
    { t: 0.24, radius: 0.039, squash: 0, torn: false },
    { t: 0.25, radius: 0.034, squash: 0, torn: false },
    { t: 0.4, radius: 0.034, squash: 0.05, torn: false },
    { t: 0.5, radius: 0.033, squash: 0.22, torn: false },
    { t: 0.6, radius: 0.033, squash: 0.08, torn: false },
    { t: 0.72, radius: 0.032, squash: 0, torn: false },
    { t: 0.84, radius: 0.031, squash: 0, torn: false },
    { t: 0.85, radius: 0.042, squash: 0, torn: false },
    { t: 0.96, radius: 0.042, squash: 0, torn: false },
    { t: 1, radius: 0.037, squash: 0, torn: false },
    { t: 1, radius: 0.023, squash: 0, torn: false },
    { t: 0.8, radius: 0.021, squash: 0, torn: false },
    { t: 0.5, radius: 0.015, squash: 0.3, torn: false },
    { t: 0.2, radius: 0.021, squash: 0, torn: false },
    { t: 0, radius: 0.025, squash: 0, torn: true },
  ];
  const loops = stations.map((station) => {
    const centre = curve.getPoint(station.t);
    const tangent = curve.getTangent(station.t);
    const across = new Vector3().crossVectors(UP, tangent).normalize();
    const above = new Vector3().crossVectors(tangent, across).normalize();
    return Array.from({ length: sides }, (_, j) => {
      const angle = (j / sides) * TAU;
      const radius =
        typeof station.radius === 'number' ? station.radius : at(station.radius, j);
      return centre
        .clone()
        .addScaledVector(across, Math.cos(angle) * radius * (1 + station.squash))
        .addScaledVector(above, Math.sin(angle) * radius * (1 - station.squash))
        .addScaledVector(tangent, station.torn ? -at(fracture, j) : 0);
    });
  });

  const steel = sootedSteel(random() * TAU);
  const builder = new SolidBuilder();
  builder.addLoft(
    loops,
    (point, out) => {
      const heat = steel(point, out);
      out.lerp(TORN_STEEL, 0.75 * (1 - MathUtils.smoothstep(point.length(), 0.03, 0.095)));
      return heat;
    },
    true,
  );
  return { geometry: builder.build(), pivot };
}

/** Curved armour plate punched through by a ragged hole. */
function buildPlate(random: Random): BufferGeometry {
  const sides = 12;
  const loops: [Vector3[], Vector3[], Vector3[], Vector3[]] = [[], [], [], []];
  const surface = (x: number, z: number, offset: number): Vector3 =>
    new Vector3(x, 1.1 * x * x + offset, z);
  for (let j = 0; j < sides; j += 1) {
    const turn = (j / sides) * TAU;
    const edge = between(random, 0.78, 1);
    const x = Math.cos(turn) * 0.09 * edge;
    const z = Math.sin(turn) * 0.062 * edge;
    const ragged = 0.026 * between(random, 0.8, 1.1);
    const holeX = 0.012 + Math.cos(turn) * ragged;
    const holeZ = -0.005 + Math.sin(turn) * ragged;
    loops[0].push(surface(x, z, 0.007));
    loops[1].push(surface(x, z, -0.007));
    loops[2].push(surface(holeX, holeZ, -0.007));
    loops[3].push(surface(holeX, holeZ, 0.007));
  }
  const builder = new SolidBuilder();
  builder.addLoft(loops, sootedSteel(random() * TAU), true);
  return builder.build();
}

/** Chunky armour shard with a stiffening rib. */
function buildShard(random: Random): BufferGeometry {
  const sides = 6;
  const lower: Vector3[] = [];
  const upper: Vector3[] = [];
  for (let j = 0; j < sides; j += 1) {
    const radius = 0.065 * between(random, 0.6, 1);
    const angle = (j / sides) * TAU;
    lower.push(polar(angle, radius, -0.01));
    upper.push(polar(angle, radius * 0.82, 0.01));
  }
  const builder = new SolidBuilder();
  const steel = sootedSteel(random() * TAU);
  builder.addLoft([lower, upper], steel, false);
  const rib = [-0.036, 0.03].map((x) => [
    new Vector3(x, 0.004, -0.007),
    new Vector3(x, 0.004, 0.007),
    new Vector3(x * 0.7, 0.028, 0.005),
    new Vector3(x * 0.7, 0.028, -0.005),
  ]);
  builder.addLoft(rib, steel, false);
  return builder.build();
}

/**
 * Cinders whose undersides and crevices are hotter than their ash-dusted tops.
 * Heat is stored as the U coordinate of the shared heat ramp.
 */
function buildCoals(
  count: number,
  random: Random,
  locate: () => { readonly angle: number; readonly radius: number },
): BufferGeometry {
  const builder = new SolidBuilder();
  const template = new IcosahedronGeometry(1, 0);
  const directions = template.getAttribute('position');
  for (let i = 0; i < count; i += 1) {
    const { angle, radius } = locate();
    const size = between(random, 0.014, 0.032);
    const phase = random() * TAU;
    const centre = polar(angle, radius, scorchHeight(radius / 0.43) + size * 0.4);
    const triangles: Vector3[] = [];
    for (let v = 0; v < directions.count; v += 1) {
      const point = new Vector3().fromBufferAttribute(directions, v);
      point.multiplyScalar(size * (1 + 0.25 * ripple(point.x, point.y, point.z, phase)));
      triangles.push(confine(point.add(centre)));
    }
    builder.addSolid(triangles, (point, out) => {
      const height = (point.y - centre.y) / size;
      const fissure = ripple(point.x * 60, point.y * 60, point.z * 60, phase);
      out.copy(CINDER).lerp(ASH, 0.3 * MathUtils.clamp(height, 0, 1));
      return MathUtils.clamp(0.7 - 0.35 * height + 0.3 * fissure, 0.03, 0.97);
    });
  }
  template.dispose();
  return builder.build(true);
}

/**
 * One volume of smoke: three nested lumpy shells. Looking through more shells
 * near the middle than near the edge gives a soft falloff from any direction,
 * without sprites. Inner shells come first so they blend back to front.
 */
function buildPuff(random: Random): BufferGeometry {
  const template = new IcosahedronGeometry(1, 2);
  const directions = template.getAttribute('position');
  const positions: number[] = [];
  const normals: number[] = [];
  const direction = new Vector3();
  for (const radius of [0.5, 0.76, 1]) {
    const phase = random() * TAU;
    for (let v = 0; v < directions.count; v += 1) {
      direction.fromBufferAttribute(directions, v).normalize();
      const lump =
        radius * (1 + 0.14 * ripple(direction.x * 1.5, direction.y * 1.5, direction.z * 1.5, phase));
      positions.push(direction.x * lump, direction.y * lump, direction.z * lump);
      normals.push(direction.x, direction.y, direction.z);
    }
  }
  template.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  return geometry;
}

/** In-memory linear ramp from cold black through dull red to muted orange. */
function buildHeatRamp(): DataTexture {
  const width = 16;
  const texels = new Uint8Array(width * 4);
  for (let i = 0; i < width; i += 1) {
    const heat = i / (width - 1);
    texels[i * 4] = Math.round(235 * heat ** 1.5);
    texels[i * 4 + 1] = Math.round(105 * heat ** 3);
    texels[i * 4 + 2] = Math.round(28 * heat ** 5);
    texels[i * 4 + 3] = 255;
  }
  const ramp = new DataTexture(texels, width, 1);
  ramp.magFilter = LinearFilter;
  ramp.minFilter = LinearFilter;
  ramp.generateMipmaps = false;
  ramp.needsUpdate = true;
  return ramp;
}

// ---------------------------------------------------------------------------
// Seeded motion parameters
// ---------------------------------------------------------------------------

interface Fragment {
  readonly position: Vector3;
  readonly rotation: Quaternion;
  readonly scale: number;
  readonly landing: number;
  readonly hop: number;
  readonly spinAxis: Vector3;
  readonly spin: number;
}

interface Puff {
  readonly dust: boolean;
  readonly birth: number;
  readonly life: number;
  readonly angle: number;
  readonly offset: number;
  readonly rise: number;
  readonly size: number;
  readonly phase: number;
  readonly density: number;
  readonly axis: Vector3;
}

interface Ember {
  readonly birth: number;
  readonly life: number;
  readonly x: number;
  readonly z: number;
  readonly rise: number;
  readonly size: number;
  readonly phase: number;
  readonly axis: Vector3;
}

function randomAxis(random: Random): Vector3 {
  const y = between(random, -1, 1);
  const angle = random() * TAU;
  const radius = Math.sqrt(Math.max(0, 1 - y * y));
  return new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
}

/** Lowest point of a rotated, scaled geometry relative to its origin. */
function lowestPoint(geometry: BufferGeometry, rotation: Quaternion, scale: number): number {
  const positions = geometry.getAttribute('position');
  const point = new Vector3();
  let lowest = Infinity;
  for (let i = 0; i < positions.count; i += 1) {
    point.fromBufferAttribute(positions, i).multiplyScalar(scale).applyQuaternion(rotation);
    lowest = Math.min(lowest, point.y);
  }
  return lowest;
}

function scatterFragments(
  geometry: BufferGeometry,
  count: number,
  nearest: number,
  farthest: number,
  smallest: number,
  random: Random,
): Fragment[] {
  const start = random() * TAU;
  return Array.from({ length: count }, () => 0).map((_, i): Fragment => {
    const angle = start + ((i + between(random, -0.2, 0.2)) / count) * TAU;
    const scale = between(random, smallest, 1);
    const rotation = new Quaternion().setFromEuler(
      new Euler(between(random, -0.5, 0.5), random() * TAU, between(random, -0.35, 0.35), 'XZY'),
    );
    const position = polar(angle, between(random, nearest, farthest), 0);
    position.y = 0.004 - lowestPoint(geometry, rotation, scale);
    return {
      position,
      rotation,
      scale,
      landing: between(random, 0.27, SETTLE_AGE),
      hop: between(random, 0.1, 0.16),
      spinAxis: randomAxis(random),
      spin: between(random, 2, 3.6),
    };
  });
}

function createPuffs(random: Random): Puff[] {
  const puffs: Puff[] = [];
  for (let i = 0; i < DUST_COUNT; i += 1) {
    puffs.push({
      dust: true,
      birth: 0,
      life: between(random, 1.6, 2.4),
      angle: ((i + between(random, -0.3, 0.3)) / DUST_COUNT) * TAU,
      offset: between(random, 0.27, 0.33),
      rise: 0,
      size: between(random, 0.1, 0.13),
      phase: random() * TAU,
      density: between(random, 0.07, 0.11),
      axis: UP,
    });
  }
  for (let i = 0; i < SMOKE_COUNT; i += 1) {
    const slot = (i + 0.8 * random()) / SMOKE_COUNT;
    puffs.push({
      dust: false,
      birth: SETTLE_AGE + 8.4 * slot,
      life: between(random, 2.4, 3.1),
      angle: random() * TAU,
      offset: between(random, 0, 0.05),
      rise: between(random, 0.95, 1.15),
      size: between(random, 0.13, 0.165),
      phase: random() * TAU,
      density: 0.16 * (1 - 0.62 * slot),
      axis: randomAxis(random),
    });
  }
  return puffs;
}

function createEmbers(random: Random): Ember[] {
  return Array.from({ length: EMBER_COUNT }, () => 0).map((_, i): Ember => {
    const angle = random() * TAU;
    const radius = 0.12 * Math.sqrt(random());
    return {
      birth: SETTLE_AGE + 9.2 * ((i + random()) / EMBER_COUNT) ** 1.7,
      life: between(random, 1.1, 2.2),
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      rise: between(random, 0.35, 0.85),
      size: between(random, 0.005, 0.0085),
      phase: random() * TAU,
      axis: randomAxis(random),
    };
  });
}

/**
 * Remaining displacement of a falling part: 1 at age 0, accelerating to 0 at
 * `landing`, then one small rebound that ends exactly at SETTLE_AGE.
 */
function falling(age: number, landing: number): number {
  if (age >= SETTLE_AGE) return 0;
  if (age < landing) return 1 - (age / landing) ** 2;
  const rebound = (age - landing) / (SETTLE_AGE - landing);
  return 0.2 * rebound * (1 - rebound);
}

/** Coal heat: 0 up to SETTLE_AGE, quick bloom, exponential cooling, 0 at COLD_AGE. */
function coalHeat(age: number, decay: number): number {
  if (age <= SETTLE_AGE || age >= COLD_AGE) return 0;
  return (
    MathUtils.smoothstep(age, SETTLE_AGE, SETTLE_AGE + 0.5) *
    Math.exp(-(age - SETTLE_AGE) / decay) *
    (1 - MathUtils.smoothstep(age, 8, COLD_AGE))
  );
}

/** Smoke and embers must never intercept board picking. */
function ignoreRaycast(): void {
  // Intentionally empty.
}

// ---------------------------------------------------------------------------
// Public factory
// ---------------------------------------------------------------------------

/**
 * Builds one wreck. The same seed always yields the same wreck; non-finite
 * seeds fall back to seed 0. The group starts hidden until the first tick with
 * a non-negative damage age.
 */
export function groundScar(seed: number): GroundScar {
  const random = createRandom(seed);
  const side = random() < 0.5 ? -1 : 1;
  const breach = random() * TAU;
  const layout: Layout = {
    breach,
    side,
    heading: breach + side * (Math.PI / 2 + between(random, -0.12, 0.12)),
  };

  const group = new Group();
  group.name = 'ground-scar';
  group.visible = false;

  const owned: { dispose(): unknown }[] = [];
  const own = <T extends { dispose(): unknown }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };

  // Materials ---------------------------------------------------------------
  const heatRamp = own(buildHeatRamp());
  const earth = own(new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  const metal = own(
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.35 }),
  );
  const glowing = (vertexColors: boolean): MeshStandardMaterial =>
    own(
      new MeshStandardMaterial({
        color: vertexColors ? 0xffffff : 0x1c1917,
        vertexColors,
        roughness: 0.95,
        metalness: 0,
        emissive: 0xffffff,
        emissiveMap: heatRamp,
        emissiveIntensity: 0,
      }),
    );
  const coreCoalMaterial = glowing(true);
  const spillCoalMaterial = glowing(true);
  const emberMaterial = glowing(false);
  const smokeMaterial = own(
    new MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      transparent: true,
      depthWrite: false,
    }),
  );

  // Solids ------------------------------------------------------------------
  const addSolidMesh = (
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
  ): Mesh => {
    const mesh = new Mesh(own(geometry), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  addSolidMesh('scorch', buildScorch(random), earth);
  addSolidMesh('base', buildBase(layout, random), metal);

  // Rotating by a positive angle about this axis raises the breach side.
  const ringAxis = new Vector3(-Math.sin(breach), 0, Math.cos(breach));
  const ringRest = polar(breach, 0.07, 0.094);
  const ring = addSolidMesh('ring', buildRing(layout, ringAxis, random), metal);
  ring.castShadow = true;

  // Rotating by a positive angle about this axis raises the muzzle.
  const barrelAxis = new Vector3(-Math.sin(layout.heading), 0, Math.cos(layout.heading));
  const barrelParts = buildBarrel(layout, random);
  const barrelRest = barrelParts.pivot;
  const barrel = addSolidMesh('barrel', barrelParts.geometry, metal);
  barrel.castShadow = true;

  addSolidMesh(
    'coals-core',
    buildCoals(22, random, () => ({
      angle: random() * TAU,
      radius: 0.145 * Math.sqrt(random()),
    })),
    coreCoalMaterial,
  );
  addSolidMesh(
    'coals-spill',
    buildCoals(16, random, () => ({
      angle: around(layout, between(random, -0.42, 0.42)),
      radius: between(random, 0.15, 0.38),
    })),
    spillCoalMaterial,
  );

  const addInstances = (
    name: string,
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    capacity: number,
    bounds: Sphere,
  ): InstancedMesh => {
    const mesh = own(new InstancedMesh(own(geometry), material, capacity));
    mesh.name = name;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Instances move, so culling uses a fixed volume covering every pose.
    mesh.boundingSphere = bounds;
    group.add(mesh);
    return mesh;
  };

  const plateGeometry = buildPlate(random);
  const plateFragments = scatterFragments(plateGeometry, PLATE_COUNT, 0.32, 0.385, 0.8, random);
  const fragmentBounds = new Sphere(new Vector3(0, 0.15, 0), 0.65);
  const plates = addInstances('plates', plateGeometry, metal, PLATE_COUNT, fragmentBounds.clone());
  plates.receiveShadow = true;
  const shardGeometry = buildShard(random);
  const shardFragments = scatterFragments(shardGeometry, SHARD_COUNT, 0.3, 0.42, 0.65, random);
  const shards = addInstances('shards', shardGeometry, metal, SHARD_COUNT, fragmentBounds.clone());
  shards.receiveShadow = true;

  // Smoke and embers ----------------------------------------------------------
  // Core Three.js reads per-instance RGBA from an instanced `color` attribute
  // and per-instance heat from an instanced `uv`; no shader patch is needed.
  const plumeBounds = new Sphere(new Vector3(0, 0.7, 0), 0.95);
  const puffGeometry = buildPuff(random);
  const puffTint = new InstancedBufferAttribute(new Float32Array(PUFF_CAPACITY * 4), 4);
  puffTint.setUsage(DynamicDrawUsage);
  puffGeometry.setAttribute('color', puffTint);
  const smoke = addInstances(
    'smoke',
    puffGeometry,
    smokeMaterial,
    PUFF_CAPACITY,
    plumeBounds.clone(),
  );
  smoke.raycast = ignoreRaycast;

  const emberGeometry = new OctahedronGeometry(1, 0);
  emberGeometry.scale(1, 0.6, 1.35);
  const emberHeat = new InstancedBufferAttribute(new Float32Array(EMBER_COUNT * 2), 2);
  emberHeat.setUsage(DynamicDrawUsage);
  emberGeometry.setAttribute('uv', emberHeat);
  const embers = addInstances(
    'embers',
    emberGeometry,
    emberMaterial,
    EMBER_COUNT,
    plumeBounds.clone(),
  );
  embers.raycast = ignoreRaycast;

  const puffs = createPuffs(random);
  const emberSeeds = createEmbers(random);
  const windAngle = random() * TAU;
  const windX = Math.cos(windAngle);
  const windZ = Math.sin(windAngle);
  const shimmerPhase = random() * TAU;

  // Reused every tick; nothing below allocates.
  const matrix = new Matrix4();
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();

  let posedAge = Number.NaN;
  let cold = false;
  let disposed = false;

  const poseFragments = (
    mesh: InstancedMesh,
    fragments: readonly Fragment[],
    age: number,
  ): void => {
    for (let i = 0; i < fragments.length; i += 1) {
      const fragment = fragments[i];
      if (fragment === undefined) continue;
      const progress = Math.min(age / fragment.landing, 1);
      const remaining = 1 - progress;
      const travel = 1 - 0.6 * remaining * remaining;
      position.set(
        fragment.position.x * travel,
        fragment.position.y + remaining * (0.1 + 4 * fragment.hop * progress),
        fragment.position.z * travel,
      );
      rotation
        .setFromAxisAngle(fragment.spinAxis, remaining * fragment.spin)
        .multiply(fragment.rotation);
      scale.setScalar(fragment.scale);
      mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const poseSolids = (age: number): void => {
    if (age === posedAge) return;
    posedAge = age;
    const ringFall = falling(age, 0.3);
    ring.position.copy(ringRest);
    ring.position.y += 0.07 * ringFall;
    ring.quaternion.setFromAxisAngle(ringAxis, COLLAPSE_ANGLE * ringFall);
    const barrelFall = falling(age, 0.34);
    barrel.position.copy(barrelRest);
    barrel.position.y += 0.06 * barrelFall;
    barrel.quaternion.setFromAxisAngle(barrelAxis, 0.35 * barrelFall);
    poseFragments(plates, plateFragments, age);
    poseFragments(shards, shardFragments, age);
  };

  const updateSmoke = (age: number): void => {
    let active = 0;
    for (let i = 0; i < puffs.length; i += 1) {
      const puff = puffs[i];
      if (puff === undefined) continue;
      const u = (age - puff.birth) / puff.life;
      if (u <= 0 || u >= 1) continue;
      const alpha =
        puff.density * MathUtils.smoothstep(u, 0, 0.15) * (1 - MathUtils.smoothstep(u, 0.4, 1));
      if (alpha < 0.0005) continue;

      if (puff.dust) {
        // Low dust rolls outward, slows and thins just above the ground.
        const spread = 1 - (1 - u) ** 3;
        const radius = MathUtils.lerp(0.12, puff.offset, spread);
        const width = MathUtils.lerp(0.05, puff.size, spread);
        const height = width * 0.45;
        position.set(
          Math.cos(puff.angle) * radius,
          height * 1.15 + 0.01,
          Math.sin(puff.angle) * radius,
        );
        scale.set(width, height, width);
        rotation.setFromAxisAngle(puff.axis, puff.phase + u * 0.5);
        puffTint.setXYZW(active, 0.15, 0.135, 0.12, alpha);
      } else {
        // Buoyant smoke decelerates, widens, drifts downwind and turns paler.
        const swirl = puff.phase + u * 4.5;
        const drift = 0.15 * u * Math.sqrt(u);
        const inward = puff.offset * (1 - 0.5 * u);
        position.set(
          Math.cos(puff.angle) * inward + windX * drift + Math.cos(swirl) * 0.028 * u,
          0.07 + puff.rise * (1 - (1 - u) ** 1.7),
          Math.sin(puff.angle) * inward + windZ * drift + Math.sin(swirl) * 0.028 * u,
        );
        scale.setScalar(MathUtils.lerp(0.045, puff.size, u ** 0.8));
        rotation.setFromAxisAngle(puff.axis, puff.phase + u * 1.4);
        puffTint.setXYZW(active, 0.045 + 0.09 * u, 0.043 + 0.087 * u, 0.042 + 0.084 * u, alpha);
      }
      smoke.setMatrixAt(active, matrix.compose(position, rotation, scale));
      active += 1;
    }
    smoke.count = active;
    smoke.visible = active > 0;
    if (active > 0) {
      smoke.instanceMatrix.needsUpdate = true;
      puffTint.needsUpdate = true;
    }
  };

  const updateEmbers = (age: number): void => {
    let active = 0;
    for (let i = 0; i < emberSeeds.length; i += 1) {
      const ember = emberSeeds[i];
      if (ember === undefined) continue;
      const u = (age - ember.birth) / ember.life;
      if (u <= 0 || u >= 1) continue;
      const size =
        ember.size * MathUtils.smoothstep(u, 0, 0.12) * (1 - MathUtils.smoothstep(u, 0.72, 1));
      if (size < 0.00005) continue;
      const swirl = ember.phase + u * 6;
      position.set(
        ember.x + windX * 0.13 * u + Math.cos(swirl) * 0.05 * u,
        0.07 + ember.rise * (1 - (1 - u) ** 1.5) - 0.06 * u * u,
        ember.z + windZ * 0.13 * u + Math.sin(swirl) * 0.05 * u,
      );
      rotation.setFromAxisAngle(ember.axis, ember.phase + u * 7);
      scale.setScalar(size);
      embers.setMatrixAt(active, matrix.compose(position, rotation, scale));
      emberHeat.setXY(active, 0.03 + 0.92 * (1 - u) ** 0.8, 0.5);
      active += 1;
    }
    embers.count = active;
    embers.visible = active > 0;
    if (active > 0) {
      embers.instanceMatrix.needsUpdate = true;
      emberHeat.needsUpdate = true;
    }
  };

  const glow = (material: MeshStandardMaterial, heat: number, intensity: number): void => {
    // Cooling shifts the ramp toward deep red as well as dimming it.
    material.emissive.setRGB(1, 0.45 + 0.55 * heat, 0.3 + 0.7 * heat);
    material.emissiveIntensity = intensity;
  };

  const updateHeat = (age: number, seconds: number): void => {
    const clock = Number.isFinite(seconds) ? seconds % SHIMMER_PERIOD : 0;
    const turn = (clock / SHIMMER_PERIOD) * TAU;
    // Whole harmonics loop seamlessly and stay well below 1 Hz: never a flash.
    const coreShimmer = 1 + 0.1 * Math.sin(turn * 9 + shimmerPhase);
    const spillShimmer = 1 + 0.1 * Math.sin(turn * 14 + shimmerPhase * 1.7);
    const coreHeat = coalHeat(age, 4.4);
    const spillHeat = coalHeat(age, 2.9);
    glow(coreCoalMaterial, coreHeat, COAL_PEAK * coreHeat * coreShimmer);
    glow(spillCoalMaterial, spillHeat, COAL_PEAK * spillHeat * spillShimmer);
    const emberFade = 1 - 0.45 * MathUtils.smoothstep(age, SETTLE_AGE, COLD_AGE);
    glow(emberMaterial, emberFade, EMBER_PEAK * emberFade);
  };

  const quench = (): void => {
    if (cold) return;
    cold = true;
    smoke.count = 0;
    smoke.visible = false;
    embers.count = 0;
    embers.visible = false;
    glow(coreCoalMaterial, 0, 0);
    glow(spillCoalMaterial, 0, 0);
    glow(emberMaterial, 0, 0);
  };

  const tick = (seconds: number, damageAge: number, reduced: boolean): void => {
    if (disposed) return;
    // Written so that NaN is hidden as well.
    if (!(damageAge >= 0)) {
      group.visible = false;
      return;
    }
    group.visible = true;
    const age = reduced ? COLD_AGE : Math.min(damageAge, COLD_AGE);
    poseSolids(Math.min(age, SETTLE_AGE));
    if (age >= COLD_AGE) {
      quench();
      return;
    }
    cold = false;
    updateSmoke(age);
    updateEmbers(age);
    updateHeat(age, seconds);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    for (const resource of owned) resource.dispose();
    owned.length = 0;
  };

  poseSolids(SETTLE_AGE);
  quench();

  return { group, tick, dispose };
}
