/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
/**
 * Nox extractor: a ventral winch that lowers a filtering probe into a toxic
 * atmosphere and brings back a violet crystalline dust sample.
 *
 * Frame: origin on the ship's ventral port, +x towards the bow, +y up, for a
 * hull two units long. `sample` is a pure function of its arguments: nothing is
 * integrated between calls, so the animation can be scrubbed in any order.
 */
import * as THREE from 'three';

export type ExtractorPhase = 'outbound' | 'filtering' | 'retract';

export interface Extractor {
  readonly group: THREE.Group;
  /**
   * @param seconds  free-running clock, drives sway, dust, gas and drill spin
   * @param progress 0..1 across one complete six-hour pull
   * @param reduced  true for a still, centred, deployed pose; only the amount of
   *                 collected dust then follows `progress`
   */
  sample(seconds: number, progress: number, reduced: boolean): void;
  /** Frees GPU resources and detaches the group. Safe to call repeatedly. */
  dispose(): void;
}

/** Envelope and timing contract, in local units and in progress. */
export const EXTRACTOR_LIMITS = Object.freeze({
  /** Highest point allowed above the port. */
  top: 0.045,
  /** Depth of the cable attachment when the probe is stowed. */
  stowedDepth: 0.1,
  /** Depth of the probe's nose when fully deployed. */
  maxDepth: 0.88,
  outboundEnd: 0.22,
  retractStart: 0.78,
});

/* -------------------------------------------------------------------------- */
/* Dimensions                                                                 */
/* -------------------------------------------------------------------------- */

const TAU = Math.PI * 2;

const PROBE_LENGTH = 0.15;
const WORKING_DEPTH = EXTRACTOR_LIMITS.maxDepth - PROBE_LENGTH;

const CABLE_RADIUS = 0.0042;
const CABLE_SEGMENT = 0.00625;
const CABLE_CAPACITY = 136;
/** Fraction of a segment drawn past each end, to close the wedge at bends. */
const CABLE_OVERLAP = 0.1;

const DRUM_X = -0.15;
const DRUM_Y = -0.066;
const DRUM_CORE_RADIUS = 0.0336;
/** Radius of the wound cable's centre line. */
const WIND_RADIUS = 0.038;
const WIND_PITCH = 0.0091;
const WIND_START_Z = -0.0165;
const WIND_TURNS = 6.5;
const WIND_STEPS = 221;
const WIND_SIDES = 6;

const LINK_LENGTH = 0.04;
const GUIDE_COUNT = 3;
const PIVOT_X = -0.085;
const PIVOT_Y = -0.026;
const FAIRLEAD_STOWED_Y = -0.066;
const FAIRLEAD_DEPLOYED_Y = -0.098;
const BOOM_STOWED_ANGLE = THREE.MathUtils.degToRad(5);
const BOOM_DEPLOYED_ANGLE = THREE.MathUtils.degToRad(-20);

const HANG_STEPS = 40;
const GUIDE_STEPS = 16;
const DRUM_STEPS = 16;
const PATH_POINTS = 1 + HANG_STEPS + 2 * GUIDE_STEPS + DRUM_STEPS;
/** Cable length below the last guide, at both ends of the travel. */
const STOWED_HANG = EXTRACTOR_LIMITS.stowedDepth + FAIRLEAD_STOWED_Y;
const DEPLOYED_HANG = WORKING_DEPTH + FAIRLEAD_DEPLOYED_Y;

const FILTER_SLOTS = 18;
const DRILL_COUNT = 3;
const DRILL_HINGE_RADIUS = 0.047;
const DRILL_HINGE_Y = -0.11;
const DRILL_BIT_OFFSET = 0.03;
const DRILL_BIT_LENGTH = 0.022;
const DRILL_OPEN_ANGLE = THREE.MathUtils.degToRad(126);

const CLUSTER_COUNT = 11;
const MOTES_PER_CLUSTER = 7;
const MOTE_CYCLE_SECONDS = 14;
const MOTE_TURNS = 2.25;
const GAS_CYCLE_SECONDS = 4.6;
const ARROW_LENGTH = 0.013;
const CRYSTAL_COUNT = 42;

/** Stands in for zero, which would make instance matrices singular. */
const TINY_SCALE = 1e-5;

/* -------------------------------------------------------------------------- */
/* Scalars                                                                    */
/* -------------------------------------------------------------------------- */

const { lerp } = THREE.MathUtils;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smooth(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** Zero velocity and zero acceleration at both ends: a winch, not a tween. */
function smoother(value: number): number {
  const t = clamp01(value);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function fract(value: number): number {
  return value - Math.floor(value);
}

/** NaN and negatives give 0, anything above one gives 1. */
function safeProgress(progress: number): number {
  return progress >= 0 ? Math.min(progress, 1) : 0;
}

function numberAt(values: ArrayLike<number>, index: number): number {
  const value = values[index];
  if (value === undefined) throw new RangeError(`No value at index ${index}`);
  return value;
}

function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Phase of the pull, e.g. for a text status next to the canvas. */
export function extractorPhase(progress: number): ExtractorPhase {
  const p = safeProgress(progress);
  if (p < EXTRACTOR_LIMITS.outboundEnd) return 'outbound';
  return p < EXTRACTOR_LIMITS.retractStart ? 'filtering' : 'retract';
}

/** 0 when stowed, 1 at working depth. */
function extensionAt(progress: number): number {
  const { outboundEnd, retractStart } = EXTRACTOR_LIMITS;
  if (progress < outboundEnd) return smoother(progress / outboundEnd);
  if (progress > retractStart) {
    return 1 - smoother((progress - retractStart) / (1 - retractStart));
  }
  return 1;
}

/* -------------------------------------------------------------------------- */
/* Tether kinematics                                                          */
/* -------------------------------------------------------------------------- */

interface Sway {
  x: number;
  z: number;
  flutter: number;
  phase: number;
}

function windZ(angle: number): number {
  return WIND_START_Z + (WIND_PITCH * angle) / TAU;
}

/**
 * Lateral shape of the hanging cable, 0 at the fairlead and 1 at the probe. The
 * slope is zero at the fairlead: the last ceramic guide holds the cable upright.
 */
function hangShape(u: number): number {
  const stiffness = 8;
  const raw = (v: number): number => v - (1 - Math.exp(-stiffness * v)) / stiffness;
  return raw(u) / raw(1);
}

/**
 * Solves the cable as one curve from the probe to the drum, through the centres
 * of three guides carried by rigid links. Arc length is measured from the probe,
 * so cable texture travels with the cable, and the drum turns without slipping.
 */
class Tether {
  /** Boom pivot followed by the three guide centres. */
  readonly joints = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ] as const;

  /** Cable direction (towards the drum) in guides 1, 2 and 3. */
  readonly axes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)] as const;

  /** Cable length below the last guide. */
  hang = 0;
  /** Full free length, probe to drum. */
  length = 0;
  /** Drum angle already paid out since the stowed pose, in radians. */
  unwound = 0;
  drumAngle = 0;
  /** 0..1 freedom to swing; a short cable barely moves. */
  slack = 0;

  private readonly points = Array.from({ length: PATH_POINTS }, () => new THREE.Vector3());
  private readonly arc = new Float64Array(PATH_POINTS);
  private readonly liftOff = new THREE.Vector3();
  private readonly liftOffAxis = new THREE.Vector3();
  private readonly stowedLength: number;
  private liftOffAngle = 0;

  constructor() {
    this.placeGuides(0);
    this.stowedLength = this.hang + this.layGuideRun(0);
  }

  solve(extension: number, sway: Readonly<Sway>): void {
    this.placeGuides(extension);

    // The level-wind position depends on the paid-out length and, very weakly,
    // the reverse is true as well. Two passes settle it far below a pixel.
    let unwound = Math.max(0, (this.hang - STOWED_HANG) / WIND_RADIUS);
    for (let pass = 0; pass < 2; pass += 1) {
      const run = this.layGuideRun(unwound);
      unwound = Math.max(0, (this.hang + run - this.stowedLength) / WIND_RADIUS);
    }
    this.unwound = unwound;
    this.drumAngle = this.liftOffAngle - unwound;

    this.hangProbe(sway);
    this.measure();
  }

  /** Position, and unit direction towards the drum, at `distance` from the probe. */
  locate(distance: number, position: THREE.Vector3, direction?: THREE.Vector3): void {
    const target = Math.min(this.length, Math.max(0, distance));
    let low = 0;
    let high = PATH_POINTS - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (numberAt(this.arc, middle) <= target) low = middle;
      else high = middle;
    }
    const start = numberAt(this.arc, low);
    const span = numberAt(this.arc, high) - start;
    const from = this.point(low);
    const to = this.point(high);
    position.lerpVectors(from, to, span > 0 ? (target - start) / span : 0);
    direction?.subVectors(to, from).normalize();
  }

  private point(index: number): THREE.Vector3 {
    const point = this.points[index];
    if (point === undefined) throw new RangeError(`No tether point at index ${index}`);
    return point;
  }

  /** Fixed-length links: the boom angle is driven, the elbow is solved exactly. */
  private placeGuides(extension: number): void {
    const reach = smooth(0, 0.35, extension);
    const [pivot, first, second, fairlead] = this.joints;
    const boom = lerp(BOOM_STOWED_ANGLE, BOOM_DEPLOYED_ANGLE, reach);

    pivot.set(PIVOT_X, PIVOT_Y, 0);
    first.set(
      PIVOT_X + LINK_LENGTH * Math.cos(boom),
      PIVOT_Y + LINK_LENGTH * Math.sin(boom),
      0,
    );
    fairlead.set(0, lerp(FAIRLEAD_STOWED_Y, FAIRLEAD_DEPLOYED_Y, reach), 0);

    const dx = fairlead.x - first.x;
    const dy = fairlead.y - first.y;
    const distance = Math.hypot(dx, dy);
    const half = distance / 2;
    const rise = Math.sqrt(Math.max(0, LINK_LENGTH * LINK_LENGTH - half * half));
    const ux = dx / distance;
    const uy = dy / distance;
    second.set(first.x + ux * half - uy * rise, first.y + uy * half + ux * rise, 0);

    this.hang = lerp(EXTRACTOR_LIMITS.stowedDepth, WORKING_DEPTH, extension) + fairlead.y;
    this.slack = Math.pow(clamp01(this.hang / DEPLOYED_HANG), 1.5);
  }

  /** Lays the cable from the last guide to the drum and returns its length. */
  private layGuideRun(unwound: number): number {
    const [, first, second, fairlead] = this.joints;
    const [firstAxis, secondAxis, fairleadAxis] = this.axes;

    // Upper tangent from the first guide to the wound cable.
    const wx = first.x - DRUM_X;
    const wy = first.y - DRUM_Y;
    this.liftOffAngle = Math.atan2(wy, wx) + Math.acos(WIND_RADIUS / Math.hypot(wx, wy));
    this.liftOff.set(
      DRUM_X + WIND_RADIUS * Math.cos(this.liftOffAngle),
      DRUM_Y + WIND_RADIUS * Math.sin(this.liftOffAngle),
      windZ(unwound),
    );
    this.liftOffAxis.subVectors(this.liftOff, first).normalize();

    // Each guide bisects the directions of its neighbours (links are equal).
    secondAxis.subVectors(first, fairlead).normalize();
    firstAxis
      .subVectors(first, second)
      .divideScalar(LINK_LENGTH)
      .add(this.liftOffAxis)
      .normalize();

    let index = HANG_STEPS;
    let length = 0;
    this.point(index).copy(fairlead);
    length += this.layArc(index, GUIDE_STEPS, fairlead, fairleadAxis, second, secondAxis);
    index += GUIDE_STEPS;
    length += this.layArc(index, GUIDE_STEPS, second, secondAxis, first, firstAxis);
    index += GUIDE_STEPS;
    length += this.layArc(index, DRUM_STEPS, first, firstAxis, this.liftOff, this.liftOffAxis);
    return length;
  }

  /** Cubic Hermite arc written after `start`; returns its polyline length. */
  private layArc(
    start: number,
    steps: number,
    from: THREE.Vector3,
    fromAxis: THREE.Vector3,
    to: THREE.Vector3,
    toAxis: THREE.Vector3,
  ): number {
    const chord = from.distanceTo(to);
    let length = 0;
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const point = this.point(start + step)
        .copy(from)
        .multiplyScalar(2 * t3 - 3 * t2 + 1)
        .addScaledVector(fromAxis, (t3 - 2 * t2 + t) * chord)
        .addScaledVector(to, 3 * t2 - 2 * t3)
        .addScaledVector(toAxis, (t3 - t2) * chord);
      length += point.distanceTo(this.point(start + step - 1));
    }
    return length;
  }

  private hangProbe(sway: Readonly<Sway>): void {
    const [, , , fairlead] = this.joints;
    const x = sway.x * this.slack;
    const z = sway.z * this.slack;
    const flutter = sway.flutter * this.slack;
    // The cable does not stretch, so swinging sideways lifts the probe.
    const drop = Math.sqrt(Math.max(0, this.hang * this.hang - x * x - z * z));
    for (let index = 0; index < HANG_STEPS; index += 1) {
      const u = 1 - index / HANG_STEPS;
      const shape = hangShape(u);
      const envelope = Math.sin(Math.PI * u) ** 2 * flutter;
      const wave = 3 * Math.PI * u - sway.phase;
      this.point(index).set(
        fairlead.x + x * shape + envelope * Math.sin(wave),
        fairlead.y - drop * u,
        fairlead.z + z * shape + envelope * 0.6 * Math.cos(wave),
      );
    }
  }

  private measure(): void {
    let length = 0;
    this.arc[0] = 0;
    for (let index = 1; index < PATH_POINTS; index += 1) {
      length += this.point(index).distanceTo(this.point(index - 1));
      this.arc[index] = length;
    }
    this.length = length;
  }
}

/* -------------------------------------------------------------------------- */
/* Geometry helpers                                                           */
/* -------------------------------------------------------------------------- */

type Shade = (position: THREE.Vector3, normal: THREE.Vector3, out: THREE.Color) => void;
type ProfilePoint = readonly [radius: number, y: number];

interface Facet {
  readonly from: ProfilePoint;
  readonly to: ProfilePoint;
  readonly nr: number;
  readonly ny: number;
}

function geometryFrom(positions: number[], normals: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** Merges shaded parts into one rigid body, i.e. one draw call per material. */
class SolidBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];

  add(part: THREE.BufferGeometry, shade: Shade, matrix = new THREE.Matrix4()): this {
    const flat = part.index === null ? part : part.toNonIndexed();
    const positions = flat.getAttribute('position');
    const normals = flat.getAttribute('normal');
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
    const position = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const color = new THREE.Color();
    for (let index = 0; index < positions.count; index += 1) {
      position.fromBufferAttribute(positions, index).applyMatrix4(matrix);
      normal.fromBufferAttribute(normals, index).applyMatrix3(normalMatrix).normalize();
      shade(position, normal, color);
      this.positions.push(position.x, position.y, position.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(color.r, color.g, color.b);
    }
    return this;
  }

  addRod(
    from: THREE.Vector3,
    to: THREE.Vector3,
    radius: number,
    sides: number,
    shade: Shade,
  ): this {
    const axis = new THREE.Vector3().subVectors(to, from);
    const length = axis.length();
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    return this.add(cylinder(radius, -length / 2, length / 2, sides), shade, matrix);
  }

  build(): THREE.BufferGeometry {
    const geometry = geometryFrom(this.positions, this.normals);
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    return geometry;
  }
}

/** Smooths shallow joints and keeps machined edges crisp. */
function facetNormal(facet: Facet, neighbour: Facet | undefined): readonly [number, number] {
  if (neighbour === undefined || facet.nr * neighbour.nr + facet.ny * neighbour.ny < 0.8) {
    return [facet.nr, facet.ny];
  }
  const nr = facet.nr + neighbour.nr;
  const ny = facet.ny + neighbour.ny;
  const length = Math.hypot(nr, ny);
  return [nr / length, ny / length];
}

/** Surface of revolution about y. A profile running upwards faces outwards. */
function revolve(profile: readonly ProfilePoint[], sides: number): THREE.BufferGeometry {
  const facets: Facet[] = [];
  let previous: ProfilePoint | undefined;
  for (const point of profile) {
    if (previous !== undefined) {
      const dr = point[0] - previous[0];
      const dy = point[1] - previous[1];
      const length = Math.hypot(dr, dy);
      if (length > 0) facets.push({ from: previous, to: point, nr: dy / length, ny: -dr / length });
    }
    previous = point;
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const emit = (point: ProfilePoint, normal: readonly [number, number], angle: number): void => {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    positions.push(point[0] * sin, point[1], point[0] * cos);
    normals.push(normal[0] * sin, normal[1], normal[0] * cos);
  };
  facets.forEach((facet, index) => {
    const lower = facetNormal(facet, facets[index - 1]);
    const upper = facetNormal(facet, facets[index + 1]);
    for (let side = 0; side < sides; side += 1) {
      const a = (TAU * side) / sides;
      const b = (TAU * (side + 1)) / sides;
      if (facet.from[0] > 0) {
        emit(facet.from, lower, a);
        emit(facet.from, lower, b);
        emit(facet.to, upper, a);
      }
      if (facet.to[0] > 0) {
        emit(facet.to, upper, b);
        emit(facet.to, upper, a);
        emit(facet.from, lower, b);
      }
    }
  });
  return geometryFrom(positions, normals);
}

function cylinder(radius: number, from: number, to: number, sides: number): THREE.BufferGeometry {
  return revolve([[0, from], [radius, from], [radius, to], [0, to]], sides);
}

/** Box whose bevels are real faces, so that they can carry the paint wear. */
function chamferBox(
  width: number,
  height: number,
  depth: number,
  chamfer: number,
): THREE.BufferGeometry {
  type Signs = readonly [number, number, number];
  /** Vertex of the face normal to axis `face`, in the octant given by `signs`. */
  const corner = (face: number, signs: Signs): THREE.Vector3 =>
    new THREE.Vector3(
      signs[0] * (width / 2 - (face === 0 ? 0 : chamfer)),
      signs[1] * (height / 2 - (face === 1 ? 0 : chamfer)),
      signs[2] * (depth / 2 - (face === 2 ? 0 : chamfer)),
    );
  /** Assigns `a` to `axis`, then `b` and `c` to the axes following it cyclically. */
  const signsFor = (axis: number, a: number, b: number, c: number): Signs => {
    if (axis === 0) return [a, b, c];
    return axis === 1 ? [c, a, b] : [b, c, a];
  };

  const positions: number[] = [];
  const normals: number[] = [];
  const addTriangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): void => {
    const normal = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a))
      .normalize();
    // The solid is convex and centred: outward means away from the origin.
    const outward = normal.dot(a) >= 0;
    if (!outward) normal.negate();
    for (const vertex of outward ? [a, b, c] : [a, c, b]) {
      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
    }
  };
  const addQuad = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
  ): void => {
    addTriangle(a, b, c);
    addTriangle(a, c, d);
  };

  for (const axis of [0, 1, 2]) {
    const next = (axis + 1) % 3;
    for (const a of [-1, 1]) {
      addQuad(
        corner(axis, signsFor(axis, a, -1, -1)),
        corner(axis, signsFor(axis, a, 1, -1)),
        corner(axis, signsFor(axis, a, 1, 1)),
        corner(axis, signsFor(axis, a, -1, 1)),
      );
      for (const b of [-1, 1]) {
        const near = signsFor(axis, a, b, -1);
        const far = signsFor(axis, a, b, 1);
        addQuad(corner(axis, near), corner(axis, far), corner(next, far), corner(next, near));
      }
    }
  }
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const z of [-1, 1]) {
        const signs: Signs = [x, y, z];
        addTriangle(corner(0, signs), corner(1, signs), corner(2, signs));
      }
    }
  }
  return geometryFrom(positions, normals);
}

interface RippleOptions {
  readonly sides: number;
  readonly rings: number;
  readonly base: number;
  readonly length: number;
  readonly color: THREE.Color;
  /** `v` runs 0..1 along y; must tolerate values marginally outside. */
  readonly radiusAt: (angle: number, v: number) => number;
  readonly toneAt: (angle: number, v: number) => number;
}

/** Twisted, fluted surface about y: used for both cable strands and drill bits. */
function rippleSurface(options: RippleOptions): THREE.BufferGeometry {
  const { sides, rings, base, length, color, radiusAt, toneAt } = options;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const h = 1e-4;
  const normal = new THREE.Vector3();
  for (let ring = 0; ring <= rings; ring += 1) {
    const v = ring / rings;
    for (let side = 0; side <= sides; side += 1) {
      const angle = (TAU * side) / sides;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const r = radiusAt(angle, v);
      const slopeAngle = (radiusAt(angle + h, v) - radiusAt(angle - h, v)) / (2 * h);
      const slopeY = (radiusAt(angle, v + h) - radiusAt(angle, v - h)) / (2 * h * length);
      normal
        .set(r * cos + slopeAngle * sin, -r * slopeY, r * sin - slopeAngle * cos)
        .normalize();
      positions.push(r * cos, base + v * length, r * sin);
      normals.push(normal.x, normal.y, normal.z);
      const tone = toneAt(angle, v);
      colors.push(color.r * tone, color.g * tone, color.b * tone);
      if (ring < rings && side < sides) {
        const a = ring * (sides + 1) + side;
        const d = a + sides + 1;
        indices.push(a, d, a + 1, a + 1, d, d + 1);
      }
    }
  }
  const geometry = geometryFrom(positions, normals);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * Cable wound on the drum, in the drum's frame. Index order follows the winding
 * from its free end, so the paid-out part is hidden by moving the draw range.
 */
function windingGeometry(color: THREE.Color): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let step = 0; step <= WIND_STEPS; step += 1) {
    const angle = (step / WIND_STEPS) * WIND_TURNS * TAU;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let side = 0; side <= WIND_SIDES; side += 1) {
      const around = (TAU * side) / WIND_SIDES;
      const outward = Math.cos(around);
      const along = Math.sin(around);
      const radius = WIND_RADIUS + CABLE_RADIUS * outward;
      positions.push(radius * cos, radius * sin, windZ(angle) + CABLE_RADIUS * along);
      normals.push(outward * cos, outward * sin, along);
      const tone = 0.78 + 0.12 * Math.cos(3 * around - step * 1.9);
      colors.push(color.r * tone, color.g * tone, color.b * tone);
      if (step < WIND_STEPS && side < WIND_SIDES) {
        const a = step * (WIND_SIDES + 1) + side;
        const d = a + WIND_SIDES + 1;
        indices.push(a, d, a + 1, a + 1, d, d + 1);
      }
    }
  }
  const geometry = geometryFrom(positions, normals);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

/* -------------------------------------------------------------------------- */
/* Finishes                                                                   */
/* -------------------------------------------------------------------------- */

interface Finishes {
  readonly steel: Shade;
  readonly gunmetal: Shade;
  readonly copper: Shade;
  /** Flat painted parts: any face off the main axes is a worn bevel. */
  readonly panel: Shade;
  /** Painted bodies of revolution, rubbed bare around the listed heights. */
  readonly shell: (lips: readonly number[]) => Shade;
}

function createFinishes(seed: number): Finishes {
  const offset = (seed % 4093) * 0.137;
  const cobalt = new THREE.Color(0x1d3154);
  const worn = new THREE.Color(0x6f7a84);

  /** 0..1 stain level: broad patches with a little fine grain. */
  const stain = (p: THREE.Vector3): number => {
    const broad = 0.5 + 0.5 * Math.sin(p.x * 61 + offset) * Math.cos(p.y * 83 - p.z * 47 + offset);
    const fine = fract(Math.sin(p.x * 1271.3 + p.y * 3117.7 + p.z * 2239.1 + offset) * 437.585);
    return 0.65 * broad + 0.35 * fine;
  };
  const metal = (hex: number): Shade => {
    const base = new THREE.Color(hex);
    return (position, _normal, out) => {
      out.copy(base).multiplyScalar(0.84 + 0.2 * stain(position));
    };
  };
  const paint = (position: THREE.Vector3, wear: number, out: THREE.Color): void => {
    const level = stain(position);
    out
      .copy(cobalt)
      .lerp(worn, clamp01(wear + 0.3 * smooth(0.72, 0.95, level)))
      .multiplyScalar(0.82 + 0.26 * level);
  };

  return {
    steel: metal(0x9aa3aa),
    gunmetal: metal(0x4b535b),
    copper: metal(0xa5623a),
    panel: (position, normal, out) => {
      const facing = Math.max(Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z));
      paint(position, facing > 0.98 ? 0 : 0.7, out);
    },
    shell: (lips) => (position, _normal, out) => {
      const rubbed = lips.some((lip) => Math.abs(position.y - lip) < 0.0024);
      paint(position, rubbed ? 0.6 : 0.03, out);
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Rigid bodies                                                               */
/* -------------------------------------------------------------------------- */

function translation(x: number, y: number, z: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeTranslation(x, y, z);
}

/** Lays a y-axis part along z and moves it to (x, y). */
function alongZ(x: number, y: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, 0);
}

/** Moves a part outwards along +x, then turns it to `azimuth` about y. */
function aroundY(azimuth: number, radius: number, y: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationY(-azimuth).multiply(translation(radius, y, 0));
}

function hoop(radius: number, tube: number, y: number): THREE.BufferGeometry {
  return new THREE.TorusGeometry(radius, tube, 4, 26).rotateX(Math.PI / 2).translate(0, y, 0);
}

function mountPaintGeometry(finish: Finishes): THREE.BufferGeometry {
  const builder = new SolidBuilder()
    .add(chamferBox(0.24, 0.024, 0.15, 0.0035), finish.panel, translation(-0.085, 0.002, -0.006))
    .add(chamferBox(0.03, 0.05, 0.03, 0.003), finish.panel, translation(DRUM_X, -0.03, -0.052))
    .add(
      revolve(
        [[0, -0.075], [0.02, -0.075], [0.024, -0.071], [0.024, -0.034], [0.02, -0.031], [0, -0.031]],
        20,
      ),
      finish.shell([]),
      alongZ(DRUM_X, DRUM_Y),
    );
  for (const side of [-1, 1]) {
    builder.add(
      chamferBox(0.016, 0.03, 0.005, 0.0012),
      finish.panel,
      translation(PIVOT_X, -0.0225, side * 0.0225),
    );
  }
  return builder.build();
}

function mountMetalGeometry(finish: Finishes): THREE.BufferGeometry {
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  const builder = new SolidBuilder()
    // Spigot seated in the hull port.
    .add(
      revolve([[0.052, 0.012], [0.052, 0.034], [0.047, 0.04], [0, 0.04]], 24),
      finish.gunmetal,
      translation(PIVOT_X, 0, -0.006),
    )
    // Open A-frame on the visible side, so that the spool stays readable.
    .addRod(v(DRUM_X, DRUM_Y, 0.06), v(DRUM_X - 0.038, -0.008, 0.06), 0.0045, 8, finish.steel)
    .addRod(v(DRUM_X, DRUM_Y, 0.06), v(DRUM_X + 0.038, -0.008, 0.06), 0.0045, 8, finish.steel)
    .add(cylinder(0.012, 0.0555, 0.0655, 16), finish.steel, alongZ(DRUM_X, DRUM_Y));

  // Cooling fins around the motor.
  for (const z of [-0.04, -0.048, -0.056, -0.064]) {
    builder.add(
      new THREE.TorusGeometry(0.0245, 0.0018, 5, 20),
      finish.copper,
      translation(DRUM_X, DRUM_Y, z),
    );
  }
  const conduit = new THREE.CatmullRomCurve3([
    v(-0.13, -0.052, -0.06),
    v(-0.105, -0.04, -0.056),
    v(-0.085, -0.02, -0.04),
    v(-0.08, -0.008, -0.034),
  ]);
  builder.add(new THREE.TubeGeometry(conduit, 12, 0.0022, 6, false), finish.copper);

  for (const side of [-1, 1]) {
    builder.addRod(
      v(PIVOT_X, PIVOT_Y, side * 0.0125),
      v(PIVOT_X, PIVOT_Y, side * 0.0265),
      0.0032,
      8,
      finish.steel,
    );
    for (const x of [-0.06, -0.02, 0.02]) {
      builder.addRod(v(x, -0.013, side * 0.055), v(x, -0.008, side * 0.055), 0.004, 6, finish.steel);
    }
  }
  return builder.build();
}

function drumGeometry(finish: Finishes): THREE.BufferGeometry {
  const flange = new THREE.Shape();
  flange.absarc(0, 0, 0.05, 0, TAU, false);
  for (let index = 0; index < 5; index += 1) {
    const angle = (TAU * index) / 5;
    const hole = new THREE.Path();
    hole.absarc(0.022 * Math.cos(angle), 0.022 * Math.sin(angle), 0.0075, 0, TAU, true);
    flange.holes.push(hole);
  }
  const plate = new THREE.ExtrudeGeometry(flange, {
    depth: 0.004,
    bevelEnabled: false,
    curveSegments: 14,
  });
  const builder = new SolidBuilder()
    .add(plate, finish.steel, translation(0, 0, -0.026))
    .add(plate, finish.steel, translation(0, 0, 0.0482))
    .add(
      revolve([[DRUM_CORE_RADIUS, -0.022], [DRUM_CORE_RADIUS, 0.0482]], 28),
      finish.copper,
      alongZ(0, 0),
    )
    .add(cylinder(0.006, -0.036, 0.064, 10), finish.gunmetal, alongZ(0, 0));
  // Bolts between the holes make the rotation legible.
  for (let index = 0; index < 5; index += 1) {
    const angle = (TAU * (index + 0.5)) / 5;
    const x = 0.042 * Math.cos(angle);
    const y = 0.042 * Math.sin(angle);
    builder.addRod(
      new THREE.Vector3(x, y, 0.0515),
      new THREE.Vector3(x, y, 0.0545),
      0.0028,
      6,
      finish.copper,
    );
  }
  return builder.build();
}

/** Pair of side plates from one pivot (origin) to the next (+x). */
function linkGeometry(finish: Finishes): THREE.BufferGeometry {
  const radius = 0.0085;
  const shape = new THREE.Shape();
  shape.moveTo(0, -radius);
  shape.lineTo(LINK_LENGTH, -radius);
  shape.absarc(LINK_LENGTH, 0, radius, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(0, radius);
  shape.absarc(0, 0, radius, Math.PI / 2, (3 * Math.PI) / 2, false);
  const openings: readonly (readonly [x: number, radius: number])[] = [
    [0, 0.0034],
    [LINK_LENGTH / 2, 0.0045],
    [LINK_LENGTH, 0.0034],
  ];
  for (const [x, openingRadius] of openings) {
    const hole = new THREE.Path();
    hole.absarc(x, 0, openingRadius, 0, TAU, true);
    shape.holes.push(hole);
  }
  const depth = 0.0018;
  const plate = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.0005,
    bevelSize: 0.0005,
    bevelOffset: -0.0005,
    bevelSegments: 1,
    curveSegments: 6,
  });
  return new SolidBuilder()
    .add(plate, finish.panel, translation(0, 0, 0.015))
    .add(plate, finish.panel, translation(0, 0, -0.015 - depth))
    .build();
}

function trunnionGeometry(finish: Finishes): THREE.BufferGeometry {
  const builder = new SolidBuilder();
  for (const side of [-1, 1]) {
    const at = (z: number): THREE.Vector3 => new THREE.Vector3(0, 0, side * z);
    builder
      .addRod(at(0.0105), at(0.0225), 0.0031, 8, finish.steel)
      .addRod(at(0.0222), at(0.0245), 0.0045, 8, finish.copper);
  }
  return builder.build();
}

function probePaintGeometry(finish: Finishes): THREE.BufferGeometry {
  const shade = finish.shell([-0.0605, -0.1045]);
  return new SolidBuilder()
    .add(
      revolve(
        [
          [0.036, -0.06],
          [0.0405, -0.062],
          [0.0408, -0.0585],
          [0.0375, -0.048],
          [0.0305, -0.037],
          [0.022, -0.027],
          [0.015, -0.0185],
          [0.011, -0.012],
        ],
        28,
      ),
      shade,
    )
    .add(
      revolve(
        [
          [0.006, -0.142],
          [0.014, -0.1392],
          [0.024, -0.1335],
          [0.033, -0.1245],
          [0.039, -0.114],
          [0.041, -0.106],
          [0.04, -0.1035],
          [0, -0.1035],
        ],
        28,
      ),
      shade,
    )
    .build();
}

function drillAzimuth(index: number): number {
  return 0.5 + (TAU * index) / DRILL_COUNT;
}

function probeMetalGeometry(finish: Finishes): THREE.BufferGeometry {
  const builder = new SolidBuilder()
    // Swivel neck, nose, upper bulkhead.
    .add(
      revolve([[0.0112, -0.0135], [0.0112, -0.009], [0.008, -0.006], [0.006, 0], [0, 0.0005]], 16),
      finish.steel,
    )
    .add(
      revolve([[0, -PROBE_LENGTH], [0.0035, -0.149], [0.0065, -0.1455], [0.0068, -0.1412]], 16),
      finish.steel,
    )
    .add(revolve([[0, -0.0605], [0.036, -0.0605]], 28), finish.gunmetal)
    // Cups holding the collected crystals.
    .add(revolve([[0.0175, -0.1035], [0.0175, -0.099], [0, -0.099]], 16), finish.gunmetal)
    .add(revolve([[0, -0.066], [0.0175, -0.066], [0.0175, -0.0605]], 16), finish.gunmetal)
    .add(hoop(0.0115, 0.0016, -0.0115), finish.copper)
    .add(hoop(0.0412, 0.0014, -0.0595), finish.copper);

  // Particle filter: an open cage, so that gas and sample show through it. The
  // clear gap above the top hoop is the exhaust slot.
  for (const y of [-0.0705, -0.0855, -0.1005]) {
    builder.add(hoop(0.0398, 0.0011, y), finish.steel);
  }
  for (let index = 0; index < FILTER_SLOTS; index += 1) {
    const angle = (TAU * index) / FILTER_SLOTS;
    const x = 0.0396 * Math.cos(angle);
    const z = 0.0396 * Math.sin(angle);
    builder.addRod(
      new THREE.Vector3(x, -0.1035, z),
      new THREE.Vector3(x, -0.0605, z),
      0.0013,
      5,
      finish.steel,
    );
  }
  for (let index = 0; index < DRILL_COUNT; index += 1) {
    builder.add(
      chamferBox(0.012, 0.01, 0.009, 0.0012),
      finish.gunmetal,
      aroundY(drillAzimuth(index), 0.043, DRILL_HINGE_Y),
    );
  }
  return builder.build();
}

/** Arm along +y, hinge barrel at the origin. */
function drillArmGeometry(finish: Finishes): THREE.BufferGeometry {
  return new SolidBuilder()
    .add(cylinder(0.0026, 0, 0.028, 8), finish.steel)
    .add(cylinder(0.0042, 0.0255, 0.031, 10), finish.copper)
    .add(cylinder(0.0042, -0.0062, 0.0062, 10), finish.gunmetal, alongZ(0, 0))
    .build();
}

function drillBitGeometry(): THREE.BufferGeometry {
  const flute = (angle: number, v: number): number => Math.cos(2 * angle - 1.5 * TAU * v);
  return rippleSurface({
    sides: 10,
    rings: 8,
    base: 0,
    length: DRILL_BIT_LENGTH,
    color: new THREE.Color(0x9aa3aa),
    radiusAt: (angle, v) => {
      const taper = Math.max(0.05, 1 - 0.92 * Math.max(0, (v - 0.65) / 0.35));
      return 0.0036 * taper * (1 + 0.24 * flute(angle, v));
    },
    toneAt: (angle, v) => 0.72 + 0.28 * flute(angle, v),
  });
}

/**
 * Three-strand rope segment spanning y = -0.5..0.5, plus the overlap. It holds
 * half a strand pitch, so every other segment is rolled by a sixth of a turn to
 * continue its neighbours exactly.
 */
function cableGeometry(): THREE.BufferGeometry {
  const length = 1 + 2 * CABLE_OVERLAP;
  const strand = (angle: number, v: number): number =>
    Math.cos(3 * angle - Math.PI * (v * length - CABLE_OVERLAP));
  return rippleSurface({
    sides: 12,
    rings: 2,
    base: -0.5 - CABLE_OVERLAP,
    length,
    color: new THREE.Color(0x8f979d),
    radiusAt: (angle, v) => (CABLE_RADIUS / 1.13) * (1 + 0.13 * strand(angle, v)),
    toneAt: (angle, v) => 0.74 + 0.24 * strand(angle, v),
  });
}

/* -------------------------------------------------------------------------- */
/* Particles                                                                  */
/* -------------------------------------------------------------------------- */

interface Mote {
  readonly phase: number;
  readonly angle: number;
  readonly along: number;
  readonly radial: number;
  readonly size: number;
  readonly tilt: number;
  readonly spin: number;
  readonly spinRate: number;
}

interface Crystal {
  readonly position: THREE.Vector3;
  readonly rotation: THREE.Quaternion;
  readonly size: number;
}

interface GasArrow {
  readonly azimuth: number;
  readonly phase: number;
  readonly wobble: number;
}

function createMotes(random: () => number): readonly Mote[] {
  const motes: Mote[] = [];
  for (let cluster = 0; cluster < CLUSTER_COUNT; cluster += 1) {
    const phase = (cluster + 0.6 * random()) / CLUSTER_COUNT;
    const angle = TAU * random();
    for (let index = 0; index < MOTES_PER_CLUSTER; index += 1) {
      motes.push({
        phase,
        angle: angle + (random() - 0.5) * 0.75,
        along: (random() - 0.5) * 0.016,
        radial: (random() - 0.5) * 0.007,
        size: 0.0021 + 0.0017 * random(),
        tilt: (random() - 0.5) * 1.6,
        spin: TAU * random(),
        spinRate: (random() - 0.5) * 0.9,
      });
    }
  }
  return motes;
}

/** Crystals in filling order, from the bottom of the holder to its top. */
function createCrystals(random: () => number): readonly Crystal[] {
  return Array.from({ length: CRYSTAL_COUNT }, (_, index): Crystal => {
    const angle = TAU * random();
    const radius = 0.0125 * Math.sqrt(random());
    return {
      position: new THREE.Vector3(
        radius * Math.cos(angle),
        -0.096 + (0.026 * index) / CRYSTAL_COUNT,
        radius * Math.sin(angle),
      ),
      rotation: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(random() * 1.4, TAU * random(), random() * 1.4),
      ),
      size: 0.0031 + 0.0014 * random(),
    };
  });
}

/** One arrow per filter slot, midway between two ribs. */
function createGasArrows(random: () => number): readonly GasArrow[] {
  return Array.from({ length: FILTER_SLOTS }, (_, slot): GasArrow => ({
    azimuth: (TAU * (slot + 0.5)) / FILTER_SLOTS,
    phase: random(),
    wobble: TAU * random(),
  }));
}

function bezier(a: number, b: number, c: number, d: number, t: number): number {
  const s = 1 - t;
  return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d;
}

function bezierSlope(a: number, b: number, c: number, d: number, t: number): number {
  const s = 1 - t;
  return 3 * (s * s * (b - a) + 2 * s * t * (c - b) + t * t * (d - c));
}

/* -------------------------------------------------------------------------- */
/* Assembly                                                                   */
/* -------------------------------------------------------------------------- */

function createInstances(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  capacity: number,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = name;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Three.js caches instance bounds once; moving instances would be culled wrongly.
  mesh.frustumCulled = false;
  return mesh;
}

function createMesh(
  name: string,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

/**
 * Builds an extractor. `seed` varies weathering and dust layout; it is truncated
 * to an unsigned 32-bit integer, and non-finite seeds are treated as 0.
 */
export function makeExtractor(seed: number): Extractor {
  const safeSeed = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  const random = createRandom(safeSeed);
  const finish = createFinishes(safeSeed);

  const metal = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.7,
    roughness: 0.42,
  });
  const paint = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.25,
    roughness: 0.6,
  });
  const ceramic = new THREE.MeshStandardMaterial({
    color: 0xcfcabd,
    metalness: 0,
    roughness: 0.48,
  });
  const cableFinish = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.55,
    roughness: 0.5,
  });
  const amethyst = new THREE.MeshStandardMaterial({
    flatShading: true,
    metalness: 0.05,
    roughness: 0.32,
    emissive: 0x2a1745,
    emissiveIntensity: 0.35,
  });
  const gasFinish = new THREE.MeshStandardMaterial({
    color: 0xc8702e,
    metalness: 0,
    roughness: 1,
    emissive: 0x5a2408,
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });

  const crystalShape = new THREE.OctahedronGeometry(1, 0).scale(0.62, 1.2, 0.62);
  const arrowShape = revolve([[0, -0.5], [0.11, -0.5], [0.11, 0.08], [0.27, 0.08], [0, 0.5]], 6);
  // Ring axis on +x, matching the direction instances are turned to.
  const ringShape = new THREE.TorusGeometry(0.0085, 0.0032, 9, 22).rotateY(Math.PI / 2);

  const group = new THREE.Group();
  group.name = 'nox-extractor';

  const drum = new THREE.Group();
  drum.name = 'drum';
  drum.position.set(DRUM_X, DRUM_Y, 0);
  const winding = createMesh('winding', windingGeometry(new THREE.Color(0x8f979d)), cableFinish);
  drum.add(createMesh('drum-body', drumGeometry(finish), metal), winding);

  const links = createInstances('guide-links', linkGeometry(finish), paint, GUIDE_COUNT);
  const rings = createInstances('guide-rings', ringShape, ceramic, GUIDE_COUNT);
  const trunnions = createInstances('guide-trunnions', trunnionGeometry(finish), metal, GUIDE_COUNT);
  const cable = createInstances('cable', cableGeometry(), cableFinish, CABLE_CAPACITY);

  const motes = createMotes(random);
  const crystals = createCrystals(random);
  const gasArrows = createGasArrows(random);

  const dust = createInstances('dust', crystalShape, amethyst, motes.length);
  const collected = createInstances('collected', crystalShape, amethyst, crystals.length);
  const pale = new THREE.Color(0xcdb8ea);
  const deep = new THREE.Color(0xa689d2);
  const tint = new THREE.Color();
  for (const mesh of [dust, collected]) {
    for (let index = 0; index < mesh.count; index += 1) {
      mesh.setColorAt(index, tint.lerpColors(pale, deep, random()));
    }
  }

  const gas = createInstances('gas', arrowShape, gasFinish, gasArrows.length);
  const drillArms = createInstances('drill-arms', drillArmGeometry(finish), metal, DRILL_COUNT);
  const drillBits = createInstances('drill-bits', drillBitGeometry(), metal, DRILL_COUNT);

  const probe = new THREE.Group();
  probe.name = 'probe';
  probe.add(
    createMesh('probe-shell', probePaintGeometry(finish), paint),
    createMesh('probe-frame', probeMetalGeometry(finish), metal),
    collected,
    drillArms,
    drillBits,
    gas,
  );

  group.add(
    createMesh('mount-paint', mountPaintGeometry(finish), paint),
    createMesh('mount-metal', mountMetalGeometry(finish), metal),
    drum,
    links,
    rings,
    trunnions,
    cable,
    dust,
    probe,
  );

  const swayPhase = [TAU * random(), TAU * random(), TAU * random()] as const;
  const tether = new Tether();

  // Scratch objects, reused so that sampling barely feeds the garbage collector.
  const up = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const strandRoll = new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 3);
  const start = new THREE.Vector3();
  const end = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const side = new THREE.Vector3();
  const across = new THREE.Vector3();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const matrix = new THREE.Matrix4();
  const step = new THREE.Matrix4();
  const sway: Sway = { x: 0, z: 0, flutter: 0, phase: 0 };

  function setSway(time: number, live: boolean): void {
    if (!live) {
      sway.x = 0;
      sway.z = 0;
      sway.flutter = 0;
      sway.phase = 0;
      return;
    }
    // Constant frequencies on purpose. Tying them to cable length would make
    // `frequency(progress) * time` jump wildly once the clock is large.
    const [a, b, c] = swayPhase;
    const gust = Math.sin((TAU * time) / 2.9 + c);
    sway.x = -0.009 + 0.013 * Math.sin((TAU * time) / 6.8 + a) + 0.003 * gust;
    sway.z = 0.01 * Math.sin((TAU * time) / 7.9 + b) - 0.002 * gust;
    sway.flutter = 0.0022;
    sway.phase = (TAU * time) / 1.7;
  }

  function placeWinch(): void {
    drum.rotation.z = tether.drumAngle;
    const hidden = Math.min(
      WIND_STEPS,
      Math.floor((tether.unwound / (WIND_TURNS * TAU)) * WIND_STEPS),
    );
    const indicesPerStep = WIND_SIDES * 6;
    winding.geometry.setDrawRange(
      hidden * indicesPerStep,
      (WIND_STEPS - hidden) * indicesPerStep,
    );

    tether.axes.forEach((axis, index) => {
      const from = tether.joints[index];
      const to = tether.joints[index + 1];
      if (from === undefined || to === undefined) return;
      rotation.setFromAxisAngle(zAxis, Math.atan2(to.y - from.y, to.x - from.x));
      // The middle link straddles its neighbours.
      scale.set(1, 1, index === 1 ? 1.25 : 1);
      links.setMatrixAt(index, matrix.compose(from, rotation, scale));

      rotation.setFromAxisAngle(zAxis, Math.atan2(axis.y, axis.x));
      matrix.compose(to, rotation, scale.set(1, 1, 1));
      rings.setMatrixAt(index, matrix);
      trunnions.setMatrixAt(index, matrix);
    });
    links.instanceMatrix.needsUpdate = true;
    rings.instanceMatrix.needsUpdate = true;
    trunnions.instanceMatrix.needsUpdate = true;
  }

  function placeCable(): void {
    const count = Math.min(CABLE_CAPACITY, Math.ceil(tether.length / CABLE_SEGMENT));
    tether.locate(0, start);
    for (let index = 0; index < count; index += 1) {
      // The last segment is cut short exactly where the cable meets the drum.
      tether.locate(index === count - 1 ? tether.length : (index + 1) * CABLE_SEGMENT, end);
      direction.subVectors(end, start);
      const length = Math.max(direction.length(), TINY_SCALE);
      rotation.setFromUnitVectors(up, direction.divideScalar(length));
      if (index % 2 === 1) rotation.multiply(strandRoll);
      position.addVectors(start, end).multiplyScalar(0.5);
      cable.setMatrixAt(index, matrix.compose(position, rotation, scale.set(1, length, 1)));
      start.copy(end);
    }
    cable.count = count;
    cable.instanceMatrix.needsUpdate = true;
  }

  function placeProbe(time: number, live: boolean): void {
    tether.locate(0, probe.position, direction);
    probe.quaternion.setFromUnitVectors(up, direction);
    const twist = live ? 0.16 * tether.slack * Math.sin(0.31 * time + swayPhase[1]) : 0;
    probe.quaternion.multiply(rotation.setFromAxisAngle(up, twist));
  }

  function placeDrills(time: number, open: number): void {
    // Spin starts once the arms are locked open, at the clock's own phase.
    const spin = open >= 1 ? TAU * fract(time * 0.9) : 0;
    for (let index = 0; index < DRILL_COUNT; index += 1) {
      matrix
        .makeRotationY(-drillAzimuth(index))
        .multiply(step.makeTranslation(DRILL_HINGE_RADIUS, DRILL_HINGE_Y, 0))
        .multiply(step.makeRotationZ(-DRILL_OPEN_ANGLE * open));
      drillArms.setMatrixAt(index, matrix);
      matrix
        .multiply(step.makeTranslation(0, DRILL_BIT_OFFSET, 0))
        .multiply(step.makeRotationY(spin));
      drillBits.setMatrixAt(index, matrix);
    }
    drillArms.instanceMatrix.needsUpdate = true;
    drillBits.instanceMatrix.needsUpdate = true;
  }

  function placeGas(time: number, flow: number): void {
    gasArrows.forEach((arrow, index) => {
      const v = fract(arrow.phase + time / GAS_CYCLE_SECONDS);
      // Up behind the filter, then out through the slot under the shell's lip.
      const radius = bezier(0.028, 0.028, 0.034, 0.066, v);
      const y = bezier(-0.1, -0.07, -0.068, -0.054, v);
      const outward = bezierSlope(0.028, 0.028, 0.034, 0.066, v);
      const rise = bezierSlope(-0.1, -0.07, -0.068, -0.054, v);
      // Turbulence only appears once the gas has left the cage.
      const azimuth =
        arrow.azimuth + 0.12 * smooth(0.72, 1, v) * Math.sin(1.7 * time + arrow.wobble);
      const cos = Math.cos(azimuth);
      const sin = Math.sin(azimuth);
      direction.set(outward * cos, rise, outward * sin).normalize();
      rotation.setFromUnitVectors(up, direction);
      const size = flow * smooth(0, 0.14, v) * (1 - smooth(0.76, 1, v));
      scale.setScalar(Math.max(TINY_SCALE, ARROW_LENGTH * size));
      position.set(radius * cos, y, radius * sin);
      gas.setMatrixAt(index, matrix.compose(position, rotation, scale));
    });
    gas.visible = flow > 0;
    gas.instanceMatrix.needsUpdate = true;
  }

  function placeDust(time: number, lift: number): void {
    motes.forEach((mote, index) => {
      const v = fract(mote.phase + time / MOTE_CYCLE_SECONDS);
      const travel = lerp(0.006, tether.hang - 0.016, v) + mote.along;
      tether.locate(Math.min(tether.hang - 0.012, Math.max(0.002, travel)), position, direction);

      side.set(1, 0, 0).addScaledVector(direction, -direction.x).normalize();
      across.crossVectors(direction, side);
      const angle = mote.angle + v * MOTE_TURNS * TAU;
      const radius = lerp(0.024, 0.014, v) + mote.radial;
      position
        .addScaledVector(side, Math.cos(angle) * radius)
        .addScaledVector(across, Math.sin(angle) * radius);

      rotation.setFromEuler(euler.set(mote.tilt, mote.spin + mote.spinRate * time, 0));
      const size = mote.size * lift * smooth(0, 0.08, v) * (1 - smooth(0.9, 1, v));
      scale.setScalar(Math.max(TINY_SCALE, size));
      dust.setMatrixAt(index, matrix.compose(position, rotation, scale));
    });
    dust.visible = lift > 0;
    dust.instanceMatrix.needsUpdate = true;
  }

  function placeCollected(fill: number): void {
    crystals.forEach((crystal, index) => {
      const grown = clamp01(fill * CRYSTAL_COUNT - index);
      scale.setScalar(Math.max(TINY_SCALE, crystal.size * grown));
      collected.setMatrixAt(index, matrix.compose(crystal.position, crystal.rotation, scale));
    });
    collected.visible = fill > 0;
    collected.instanceMatrix.needsUpdate = true;
  }

  let disposed = false;

  function sample(seconds: number, progress: number, reduced: boolean): void {
    if (disposed) return;
    const pull = safeProgress(progress);
    const live = !reduced;
    const time = live && Number.isFinite(seconds) ? seconds : 0;
    // Reduced motion holds the machinery at mid-filtering.
    const stage = live ? pull : 0.5;

    setSway(time, live);
    tether.solve(extensionAt(stage), sway);
    placeWinch();
    placeCable();
    placeProbe(time, live);
    // Arms only move at working depth: open after descent, shut before ascent.
    placeDrills(time, smooth(0.22, 0.26, stage) * (1 - smooth(0.74, 0.78, stage)));
    placeGas(time, smooth(0.25, 0.3, stage) * (1 - smooth(0.7, 0.75, stage)));
    placeDust(time, smooth(0.28, 0.34, stage) * (1 - smooth(0.73, 0.78, stage)));
    placeCollected(clamp01((pull - 0.28) / 0.46));
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    const resources = new Set<{ dispose(): void }>([
      metal,
      paint,
      ceramic,
      cableFinish,
      amethyst,
      gasFinish,
    ]);
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) resources.add(object.geometry as THREE.BufferGeometry);
      if (object instanceof THREE.InstancedMesh) resources.add(object);
    });
    // Rendering a disposed mesh would silently upload it again: detach first.
    group.removeFromParent();
    for (const resource of resources) resource.dispose();
  }

  sample(0, 0, false);
  return { group, sample, dispose };
}
