/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Trade customs annex: a cargo van leaves a depot, brakes under a scan arch, is inspected,
 * then clears an articulated barrier into a second depot.
 *
 * AXES (local to `group`): +X is the direction of travel, +Z is up, ground is z = 0. The open,
 * most legible side faces -Y; tall service volumes stand at +Y. All geometry stays inside
 * [-.5, .5] x [-.5, .5] x [0, 1.05]. Place, rotate and uniformly scale `group` or its parent.
 *
 * STATUS INPUTS: `tick(seconds, activity, reduced)`.
 * - seconds: absolute elapsed time. Any frame rate, pauses and rewinds are accepted.
 * - activity: 0..1 sets the pace. At 0 the van finishes its run, then parks at the stop line.
 * - reduced: holds one still tableau, never depending on time (mid-inspection, or parked at 0).
 *
 * OWNERSHIP: every geometry, material and instance buffer here is private to one annex and is
 * released by `dispose()`. Parent, scene, lights, environment map and renderer stay the caller's.
 */
import {
  Box3,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  Sphere,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';

export interface CustomsArch {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Cycle landmarks in seconds at full activity. Phase 0 is the parked pose at the stop line. */
export const CUSTOMS_CUES = Object.freeze({
  scan: 0.6,
  scanned: 5,
  green: 5.4,
  open: 5.8,
  opened: 7.4,
  go: 7.6,
  gone: 10.8,
  close: 11,
  closed: 12.6,
  swap: 12.8,
  entryOpen: 13,
  entryOpened: 14.4,
  approach: 14.5,
  stop: 18.2,
  entryClose: 18.3,
  entryClosed: 19.6,
  cycle: 20,
});

type Triple = readonly [number, number, number];
type Axis = 'x' | 'y' | 'z';

const CUE = CUSTOMS_CUES;
const REDUCED_PHASE = CUE.scan + (CUE.scanned - CUE.scan) / 4;
const PACE_FLOOR = 0.5;
const LANE_Y = -0.14;
const DEPOT_X = 0.36;
const DOOR_X = 0.234;
const DOOR_LIFT = 0.23;
const WHEEL_RADIUS = 0.022;
const PIVOT: Triple = [0.165, -0.285, 0.095];
const ARM_LENGTH = 0.15;
const ARM_RAISED = (86 * Math.PI) / 180;
const SCAN_REAR = -0.1;
const SCAN_TRAVEL = 0.112;
const SIGNAL: Triple = [0.1, -0.335, 0.265];
const SIGNAL_YAW = -Math.PI / 6;
const QUARTER = Math.PI / 2;

const WHITE = new Color(0xdfe1dc);
const PANEL = new Color(0xb9bfbe);
const AMBER = new Color(0xe09a1a);
const STEEL = new Color(0x969da1);
const GRAPHITE = new Color(0x2b3034);
const GLASS = new Color(0x0e161b);
const RUBBER = new Color(0x15171a);

const SIDES = [-1, 1] as const;
const ORIGIN: Triple = [0, 0, 0];
const UNIT: Triple = [1, 1, 1];
/** Extrusion bases: profile (u, v) mapped to (x, z) across Y, or to (y, z) along X. */
const ACROSS_Y = new Matrix4().makeBasis(
  new Vector3(1, 0, 0),
  new Vector3(0, 0, 1),
  new Vector3(0, -1, 0),
);
const ALONG_X = new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 0, 0));

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const ramp = (value: number, from: number, to: number): number => {
  const t = clamp01((value - from) / (to - from));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

const wrap = (value: number): number =>
  value < 0 ? ((value % CUE.cycle) + CUE.cycle) % CUE.cycle : value % CUE.cycle;

/** Distance under constant acceleration, cruise, then constant braking; all normalised. */
const travel = (u: number, gain: number, brake: number): number => {
  const t = clamp01(u);
  const peak = 1 / (1 - (gain + brake) / 2);
  if (t < gain) return (peak * t * t) / (2 * gain);
  if (t <= 1 - brake) return peak * (t - gain / 2);
  return 1 - (peak * (1 - t) * (1 - t)) / (2 * brake);
};

/** Suspension pitch: squats under acceleration, dives under braking, level at rest. */
const lean = (u: number, gain: number, brake: number): number => {
  if (u <= 0 || u >= 1) return 0;
  if (u < gain) return -0.008 * Math.sin((Math.PI * u) / gain);
  return u > 1 - brake ? 0.012 * Math.sin((Math.PI * (u - 1 + brake)) / brake) : 0;
};

const seededRandom = (seed: number): (() => number) => {
  let state = (Number.isFinite(seed) ? Math.trunc(seed) : 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const placed = (at: Triple, scale: Triple = UNIT, turn: Triple = ORIGIN): Matrix4 =>
  new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(...turn)),
    new Vector3(...scale),
  );

/** Turn that brings a cylinder's native Y axis onto the requested axis. */
const axisTurn = (axis: Axis): Triple =>
  axis === 'x' ? [0, 0, -QUARTER] : axis === 'z' ? [QUARTER, 0, 0] : ORIGIN;

/** Build-time accumulator: merges solids into one flat buffer with baked wear and grime. */
class Batch {
  readonly #position: number[] = [];
  readonly #normal: number[] = [];
  readonly #color: number[] = [];
  readonly #random: () => number;
  readonly #grime: boolean;

  constructor(random: () => number, grime = true) {
    this.#random = random;
    this.#grime = grime;
  }

  /** Solid box; a positive bevel adds chamfers whose paint is worn towards bare metal. */
  box(color: Color, at: Triple, size: Triple, bevel = 0, turn: Triple = ORIGIN): void {
    const matrix = placed(at, UNIT, turn);
    const center = new Vector3(...at);
    const face = this.#shade(color);
    const edge = face.clone().lerp(STEEL, 0.15 + this.#random() * 0.3);
    const corner = (axis: number, s: number, u: number, v: number, flush: number): Vector3 => {
      const sign: [number, number, number] = [0, 0, 0];
      sign[axis] = s;
      sign[(axis + 1) % 3] = u;
      sign[(axis + 2) % 3] = v;
      const reach = (index: 0 | 1 | 2): number =>
        sign[index] * (size[index] / 2 - (index === flush ? 0 : bevel));
      return new Vector3(reach(0), reach(1), reach(2)).applyMatrix4(matrix);
    };
    for (let axis = 0; axis < 3; axis += 1) {
      const next = (axis + 1) % 3;
      const last = (axis + 2) % 3;
      for (const s of SIDES) {
        this.#facet(
          center,
          [
            corner(axis, s, -1, -1, axis),
            corner(axis, s, 1, -1, axis),
            corner(axis, s, 1, 1, axis),
            corner(axis, s, -1, 1, axis),
          ],
          face,
        );
        if (bevel <= 0) continue;
        for (const v of SIDES) {
          this.#facet(
            center,
            [
              corner(axis, -1, s, v, next),
              corner(axis, 1, s, v, next),
              corner(axis, 1, s, v, last),
              corner(axis, -1, s, v, last),
            ],
            edge,
          );
          if (axis !== 0) continue;
          for (const u of SIDES) {
            this.#facet(
              center,
              [corner(0, s, u, v, 0), corner(0, s, u, v, 1), corner(0, s, u, v, 2)],
              edge,
            );
          }
        }
      }
    }
  }

  rod(color: Color, at: Triple, radius: number, length: number, axis: Axis = 'z', segments = 16): void {
    this.add(
      color,
      new CylinderGeometry(radius, radius, length, segments),
      placed(at, UNIT, axisTurn(axis)),
    );
  }

  dome(color: Color, at: Triple, radius: number, height: number): void {
    const cap = new SphereGeometry(radius, 20, 6, 0, Math.PI * 2, 0, QUARTER);
    this.add(color, cap, placed(at, [1, height / radius, 1], axisTurn('z')));
  }

  extrude(
    color: Color,
    outline: readonly (readonly [number, number])[],
    width: number,
    bevel: number,
    basis: Matrix4,
    at: Triple,
  ): void {
    const solid = new ExtrudeGeometry(new Shape(outline.map(([u, v]) => new Vector2(u, v))), {
      depth: width - 2 * bevel,
      steps: 1,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
    });
    solid.translate(0, 0, bevel - width / 2);
    this.add(color, solid, placed(at).multiply(basis));
  }

  /** Consumes `source`: it is baked into this batch, then released. */
  add(color: Color, source: BufferGeometry, matrix: Matrix4): void {
    const flat = source.index ? source.toNonIndexed() : source;
    flat.applyMatrix4(matrix);
    const positions = flat.getAttribute('position');
    const normals = flat.getAttribute('normal');
    const shade = this.#shade(color);
    const point = new Vector3();
    const normal = new Vector3();
    for (let i = 0; i < positions.count; i += 1) {
      this.#vertex(point.fromBufferAttribute(positions, i), normal.fromBufferAttribute(normals, i), shade);
    }
    flat.dispose();
    source.dispose();
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.#normal, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#color, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }

  #shade(color: Color): Color {
    return color.clone().multiplyScalar(0.95 + this.#random() * 0.07);
  }

  /** Emits a convex facet, wound and lit away from the centre of its convex solid. */
  #facet(center: Vector3, points: readonly Vector3[], color: Color): void {
    const [a, b, c] = points;
    if (!a || !b || !c) return;
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const outward = normal.dot(a.clone().sub(center)) >= 0;
    if (!outward) normal.negate();
    for (let i = 1; i + 1 < points.length; i += 1) {
      const second = points[outward ? i : i + 1];
      const third = points[outward ? i + 1 : i];
      if (!second || !third) continue;
      this.#vertex(a, normal, color);
      this.#vertex(second, normal, color);
      this.#vertex(third, normal, color);
    }
  }

  #vertex(point: Vector3, normal: Vector3, color: Color): void {
    const soil = this.#grime ? 0.82 + 0.18 * clamp01(point.z / 0.12) : 1;
    this.#position.push(point.x, point.y, point.z);
    this.#normal.push(normal.x, normal.y, normal.z);
    this.#color.push(color.r * soil, color.g * soil, color.b * soil);
  }
}

/** One closed depot. Its two-storey front hides the raised shutter; its depth hides the van. */
const buildDepot = (paint: Batch, steel: Batch, dark: Batch, side: -1 | 1): void => {
  const x = side * 0.355;
  const front = side * 0.221;
  paint.box(WHITE, [side * 0.489, LANE_Y, 0.245], [0.012, 0.296, 0.49]);
  paint.box(PANEL, [x, LANE_Y, 0.484], [0.256, 0.296, 0.012]);
  dark.box(GRAPHITE, [x, LANE_Y, 0.495], [0.272, 0.312, 0.01], 0.003);
  paint.box(WHITE, [x, LANE_Y, 0.504], [0.22, 0.25, 0.01], 0.003);
  paint.box(WHITE, [front, LANE_Y, 0.3635], [0.012, 0.23, 0.253]);
  paint.box(WHITE, [side * 0.2075, LANE_Y, 0.262], [0.015, 0.25, 0.018], 0.003);
  dark.box(GRAPHITE, [side * 0.2115, LANE_Y, 0.2415], [0.007, 0.248, 0.009]);
  for (let i = 0; i < 6; i += 1)
    dark.box(GRAPHITE, [side * 0.2135, LANE_Y, 0.31 + i * 0.022], [0.005, 0.17, 0.011]);
  for (const q of SIDES) {
    paint.box(WHITE, [x, LANE_Y + q * 0.154, 0.245], [0.28, 0.012, 0.49], 0.003);
    paint.box(WHITE, [front, LANE_Y + q * 0.1315, 0.245], [0.012, 0.033, 0.49]);
    dark.box(GRAPHITE, [side * 0.2115, LANE_Y + q * 0.1195, 0.121], [0.007, 0.009, 0.232]);
    for (let i = 0; i < 4; i += 1)
      paint.box(AMBER, [side * 0.2095, LANE_Y + q * 0.1195, 0.03 + i * 0.03], [0.006, 0.01, 0.012]);
    dark.box(GRAPHITE, [x, LANE_Y + q * 0.1625, 0.025], [0.27, 0.007, 0.05], 0.002);
    for (let i = -2; i <= 2; i += 1)
      paint.box(PANEL, [x + i * 0.055, LANE_Y + q * 0.1625, 0.255], [0.012, 0.006, 0.42], 0.002);
    dark.box(GRAPHITE, [x + 0.0275, LANE_Y + q * 0.161, 0.36], [0.036, 0.007, 0.1], 0.001);
    for (let i = 0; i < 6; i += 1)
      steel.box(STEEL, [x + 0.0275, LANE_Y + q * 0.1645, 0.32 + i * 0.016], [0.032, 0.004, 0.005], 0, [
        q * 0.5,
        0,
        0,
      ]);
  }
  const unitX = x - side * 0.045;
  paint.box(WHITE, [unitX, LANE_Y + 0.05, 0.527], [0.1, 0.1, 0.038], 0.005);
  dark.rod(GRAPHITE, [unitX, LANE_Y + 0.05, 0.549], 0.038, 0.01, 'z', 24);
  for (let i = -2; i <= 2; i += 1)
    steel.box(
      STEEL,
      [unitX, LANE_Y + 0.05 + i * 0.013, 0.555],
      [0.064 - Math.abs(i) * 0.01, 0.003, 0.004],
    );
  paint.box(PANEL, [x + side * 0.06, LANE_Y - 0.06, 0.523], [0.06, 0.08, 0.03], 0.004);
  steel.rod(STEEL, [x + side * 0.06, LANE_Y + 0.03, 0.522], 0.007, 0.11, 'y', 10);
};

const buildCheckpoint = (paint: Batch, steel: Batch, dark: Batch): void => {
  const hoop = [
    [-0.165, 0],
    [-0.128, 0],
    [-0.128, 0.312],
    [-0.1, 0.338],
    [0.1, 0.338],
    [0.128, 0.312],
    [0.128, 0],
    [0.165, 0],
    [0.165, 0.345],
    [0.115, 0.405],
    [-0.115, 0.405],
    [-0.165, 0.345],
  ] as const;
  for (const x of [-0.135, 0.055]) {
    paint.extrude(WHITE, hoop, 0.036, 0.004, ALONG_X, [x, LANE_Y, 0]);
    for (const q of SIDES) {
      steel.box(STEEL, [x, LANE_Y + q * 0.1465, 0.005], [0.056, 0.05, 0.01], 0.002);
      dark.box(GRAPHITE, [x, LANE_Y + q * 0.1645, 0.2], [0.02, 0.006, 0.22], 0.001);
      paint.box(AMBER, [x, LANE_Y + q * 0.1465, 0.055], [0.039, 0.04, 0.007]);
      for (const e of SIDES)
        steel.rod(STEEL, [x + e * 0.023, LANE_Y + q * 0.1465, 0.012], 0.0035, 0.006, 'z', 6);
    }
  }
  for (const q of SIDES) {
    steel.box(STEEL, [-0.04, LANE_Y + q * 0.07, 0.342], [0.16, 0.01, 0.012], 0.002);
    paint.box(PANEL, [-0.04, LANE_Y + q * 0.12, 0.383], [0.16, 0.016, 0.018], 0.003);
    steel.box(STEEL, [0, LANE_Y + q * 0.058, 0.003], [0.96, 0.03, 0.006], 0.001);
    dark.box(GRAPHITE, [0, LANE_Y + q * 0.118, 0.006], [0.4, 0.008, 0.012], 0.002);
    for (let i = -3; i <= 3; i += 1)
      paint.box(AMBER, [i * 0.055, LANE_Y + q * 0.118, 0.012], [0.024, 0.005, 0.002]);
    // Paired stop detectors: the van's nose halts at this electronic line.
    dark.box(GRAPHITE, [0.128, LANE_Y + q * 0.133, 0.035], [0.014, 0.012, 0.07], 0.002);
    steel.rod(STEEL, [0.128, LANE_Y + q * 0.1265, 0.055], 0.004, 0.004, 'y', 10);
  }
  paint.box(AMBER, [0.128, LANE_Y, 0.003], [0.008, 0.084, 0.006]);
  for (let i = -7; i <= 7; i += 1) dark.box(GRAPHITE, [i * 0.028, LANE_Y, 0.002], [0.006, 0.086, 0.004]);
  for (let i = 0; i < 12; i += 1)
    dark.box(GRAPHITE, [-0.108 + i * 0.0125, LANE_Y + 0.12, 0.395], [0.01, 0.012, 0.007]);
  paint.box(WHITE, [-0.135, LANE_Y, 0.418], [0.046, 0.17, 0.03], 0.005);
  dark.box(GRAPHITE, [0.055, LANE_Y, 0.413], [0.03, 0.13, 0.018], 0.003);
  for (let i = -1; i <= 1; i += 1)
    steel.rod(STEEL, [0.071, LANE_Y + i * 0.036, 0.413], 0.006, 0.008, 'x', 12);
  paint.box(PANEL, [0.055, 0.11, 0.365], [0.03, 0.21, 0.024], 0.003);

  const [gateX, gateY] = PIVOT;
  paint.box(WHITE, [gateX, gateY, 0.04], [0.04, 0.044, 0.08], 0.004);
  paint.box(AMBER, [gateX, gateY, 0.02], [0.042, 0.046, 0.006]);
  for (const e of SIDES) {
    dark.box(GRAPHITE, [gateX + e * 0.016, gateY, 0.095], [0.006, 0.026, 0.04], 0.001);
    dark.box(GRAPHITE, [gateX + e * 0.0125, 0.004, 0.09], [0.005, 0.016, 0.028]);
  }
  steel.rod(STEEL, [gateX + 0.0245, gateY, 0.095], 0.01, 0.011, 'x', 14);
  dark.box(GRAPHITE, [gateX, 0.004, 0.041], [0.03, 0.016, 0.082], 0.002);

  const [signalX, signalY, signalZ] = SIGNAL;
  steel.rod(STEEL, [signalX, signalY, 0.11], 0.005, 0.22, 'z', 10);
  steel.box(STEEL, [signalX, signalY, 0.004], [0.036, 0.036, 0.008], 0.002);
  dark.box(GRAPHITE, SIGNAL, [0.044, 0.022, 0.112], 0.004, [0, 0, SIGNAL_YAW]);
  for (let i = -1; i <= 1; i += 1) {
    dark.box(
      GRAPHITE,
      [
        signalX + Math.sin(SIGNAL_YAW) * 0.018,
        signalY - Math.cos(SIGNAL_YAW) * 0.018,
        signalZ + i * 0.034 + 0.0155,
      ],
      [0.03, 0.016, 0.003],
      0,
      [0, 0, SIGNAL_YAW],
    );
  }
};

const buildServices = (paint: Batch, steel: Batch, dark: Batch, random: () => number): void => {
  paint.box(WHITE, [0, 0.32, 0.17], [0.58, 0.3, 0.34], 0.008);
  dark.box(GRAPHITE, [0, 0.32, 0.02], [0.588, 0.308, 0.04], 0.003);
  dark.box(GLASS, [-0.13, 0.169, 0.25], [0.26, 0.008, 0.05], 0.002);
  for (let i = 0; i < 6; i += 1)
    paint.box(PANEL, [-0.255 + i * 0.05, 0.1665, 0.25], [0.006, 0.008, 0.056]);
  for (let i = 0; i < 7; i += 1)
    steel.box(STEEL, [0.17, 0.168, 0.06 + i * 0.022], [0.13, 0.008, 0.019], 0.002);
  for (const e of SIDES) paint.box(AMBER, [0.17 + e * 0.07, 0.168, 0.126], [0.006, 0.01, 0.16]);
  for (let i = 0; i < 4; i += 1)
    paint.box(PANEL, [-0.24 + i * 0.075, 0.169, 0.13], [0.062, 0.008, 0.13], 0.003);
  for (const x of [-0.2, -0.1, 0.05]) {
    steel.rod(STEEL, [x, 0.484, 0.16], 0.011, 0.3, 'z', 12);
    dark.rod(GRAPHITE, [x, 0.484, 0.22], 0.013, 0.012, 'z', 12);
  }
  for (const y of [0.25, 0.39]) {
    paint.box(PANEL, [-0.18, y, 0.364], [0.13, 0.11, 0.05], 0.005);
    dark.rod(GRAPHITE, [-0.18, y, 0.392], 0.042, 0.01, 'z', 24);
    for (let i = -2; i <= 2; i += 1)
      steel.box(STEEL, [-0.18 + i * 0.014, y, 0.398], [0.003, 0.07 - Math.abs(i) * 0.01, 0.004]);
    steel.rod(STEEL, [-0.055, y, 0.355], 0.007, 0.15, 'x', 10);
  }

  paint.box(WHITE, [0.14, 0.33, 0.47], [0.24, 0.24, 0.28], 0.007);
  dark.box(GLASS, [0.14, 0.33, 0.548], [0.25, 0.25, 0.062], 0.005);
  for (const e of SIDES)
    for (const q of SIDES)
      paint.box(PANEL, [0.14 + e * 0.12, 0.33 + q * 0.12, 0.548], [0.016, 0.016, 0.066], 0.003);
  for (const e of SIDES) steel.box(STEEL, [0.14 + e * 0.04, 0.2045, 0.548], [0.005, 0.005, 0.062]);
  paint.box(AMBER, [0.14, 0.33, 0.51], [0.246, 0.246, 0.005]);
  paint.box(WHITE, [0.14, 0.33, 0.588], [0.266, 0.266, 0.022], 0.006);
  dark.box(GRAPHITE, [0.14, 0.33, 0.609], [0.2, 0.2, 0.02], 0.003);
  steel.rod(STEEL, [0.09, 0.28, 0.624], 0.047, 0.012, 'z', 20);
  paint.dome(WHITE, [0.09, 0.28, 0.63], 0.044, 0.044);
  steel.rod(STEEL, [0.19, 0.38, 0.79], 0.007, 0.36, 'z', 12);
  dark.box(GRAPHITE, [0.19, 0.38, 0.632], [0.05, 0.05, 0.03], 0.004);
  paint.rod(WHITE, [0.19, 0.38, 0.9], 0.023, 0.05, 'z', 20);
  dark.rod(GRAPHITE, [0.19, 0.38, 0.93], 0.018, 0.01, 'z', 20);
  paint.rod(AMBER, [0.19, 0.38, 0.871], 0.02, 0.008, 'z', 20);
  steel.rod(STEEL, [0.19, 0.38, 0.985], 0.0025, 0.03, 'z', 8);
  for (let i = 0; i < 3; i += 1)
    steel.box(STEEL, [0.19, 0.38, 0.7 + i * 0.05], [0.09 - i * 0.02, 0.005, 0.005]);

  // Seeded cargo yard: the arrangement changes, the footprint never does.
  for (const x of [-0.442, -0.356])
    for (let row = 0; row < 4; row += 1) {
      const y = 0.1 + row * 0.09;
      dark.box(GRAPHITE, [x, y, 0.004], [0.074, 0.074, 0.008]);
      const levels = 1 + Math.floor(random() * 3);
      for (let level = 0; level < levels; level += 1) {
        const z = 0.036 + level * 0.057;
        const tone = random();
        paint.box(tone > 0.55 ? WHITE : PANEL, [x, y, z], [0.07, 0.07, 0.055], 0.004);
        for (const e of SIDES) steel.box(STEEL, [x + e * 0.02, y, z], [0.005, 0.0725, 0.0565]);
        if (tone > 0.85) paint.box(AMBER, [x, y - 0.0352, z], [0.022, 0.003, 0.012]);
      }
    }

  for (const y of [0.155, 0.285]) {
    dark.rod(GRAPHITE, [0.4, y, 0.012], 0.058, 0.024, 'z', 24);
    paint.rod(WHITE, [0.4, y, 0.155], 0.053, 0.27, 'z', 24);
    paint.dome(WHITE, [0.4, y, 0.29], 0.053, 0.03);
    for (const z of [0.08, 0.23]) steel.rod(STEEL, [0.4, y, z], 0.0545, 0.008, 'z', 24);
    steel.rod(STEEL, [0.4, y, 0.327], 0.008, 0.03, 'z', 10);
  }
  steel.rod(STEEL, [0.4, 0.22, 0.338], 0.006, 0.142, 'y', 10);
  steel.rod(STEEL, [0.32, 0.285, 0.05], 0.007, 0.08, 'x', 10);
  paint.box(PANEL, [0.4, 0.42, 0.075], [0.15, 0.09, 0.15], 0.005);
  for (let i = 0; i < 6; i += 1)
    dark.box(GRAPHITE, [0.476, 0.42, 0.035 + i * 0.018], [0.006, 0.07, 0.009]);

  // Low front strip: roller bed, bollards and power cabinets leave the lane in view.
  for (const y of [-0.452, -0.368]) {
    steel.box(STEEL, [-0.35, y, 0.05], [0.25, 0.007, 0.018], 0.002);
    for (const x of [-0.455, -0.35, -0.245]) dark.box(GRAPHITE, [x, y, 0.021], [0.01, 0.01, 0.042]);
  }
  for (let i = 0; i < 12; i += 1) steel.rod(STEEL, [-0.46 + i * 0.02, -0.41, 0.053], 0.007, 0.08, 'y', 8);
  paint.box(WHITE, [-0.4 + random() * 0.1, -0.41, 0.0885], [0.07, 0.062, 0.055], 0.004);
  for (const x of [-0.17, -0.09, -0.01]) {
    steel.rod(STEEL, [x, -0.41, 0.036], 0.01, 0.072, 'z', 14);
    paint.rod(AMBER, [x, -0.41, 0.056], 0.0108, 0.01, 'z', 14);
  }
  steel.box(STEEL, [0.11, -0.41, 0.003], [0.2, 0.04, 0.006], 0.001);
  for (let i = 0; i < 3; i += 1) {
    const height = 0.11 + Math.floor(random() * 3) * 0.02;
    const x = 0.27 + i * 0.077;
    paint.box(i === 1 ? PANEL : WHITE, [x, -0.41, height / 2], [0.07, 0.07, height], 0.004);
    dark.box(GRAPHITE, [x, -0.4455, height * 0.55], [0.048, 0.004, height * 0.5], 0.001);
    for (let k = 0; k < 3; k += 1)
      steel.box(STEEL, [x, -0.4475, height * (0.4 + k * 0.14)], [0.04, 0.003, 0.004]);
  }
};

/** Van in its own frame: origin at mid-length on the ground, nose towards +X. */
const buildVan = (paint: Batch, dark: Batch): void => {
  dark.box(GRAPHITE, [0, 0, 0.041], [0.224, 0.09, 0.026], 0.003);
  paint.box(WHITE, [-0.044, 0, 0.13], [0.148, 0.136, 0.152], 0.006);
  paint.extrude(
    WHITE,
    [
      [0.034, 0.054],
      [0.114, 0.054],
      [0.114, 0.09],
      [0.108, 0.128],
      [0.082, 0.176],
      [0.07, 0.184],
      [0.034, 0.184],
    ],
    0.128,
    0.004,
    ACROSS_Y,
    ORIGIN,
  );
  dark.box(GLASS, [0.0955, 0, 0.1523], [0.004, 0.112, 0.05], 0.001, [0, -0.496, 0]);
  dark.box(GRAPHITE, [0.041, 0, 0.196], [0.022, 0.1, 0.018], 0.003);
  dark.box(GRAPHITE, [0.111, 0, 0.042], [0.014, 0.124, 0.024], 0.003);
  dark.box(GRAPHITE, [0.1135, 0, 0.098], [0.004, 0.06, 0.012]);
  dark.box(STEEL, [-0.114, 0, 0.037], [0.01, 0.12, 0.014], 0.002);
  for (let i = 0; i < 9; i += 1) paint.box(PANEL, [-0.106 + i * 0.0155, 0, 0.2065], [0.005, 0.118, 0.003]);
  for (const q of SIDES) {
    for (let i = 0; i < 9; i += 1)
      paint.box(PANEL, [-0.106 + i * 0.0155, q * 0.0685, 0.138], [0.005, 0.003, 0.122]);
    paint.box(AMBER, [-0.044, q * 0.0685, 0.067], [0.13, 0.003, 0.005]);
    paint.box(PANEL, [0, q * 0.062, 0.041], [0.092, 0.01, 0.027], 0.002);
    paint.box(AMBER, [0.1165, q * 0.05, 0.042], [0.003, 0.014, 0.012]);
    dark.box(GLASS, [0.068, q * 0.0635, 0.144], [0.032, 0.003, 0.034]);
    dark.box(GRAPHITE, [0.068, q * 0.0635, 0.112], [0.012, 0.003, 0.003]);
    dark.box(GRAPHITE, [0.093, q * 0.0685, 0.142], [0.005, 0.01, 0.022], 0.001);
    for (const y of [0.018, 0.044]) dark.box(STEEL, [-0.1185, q * y, 0.13], [0.003, 0.003, 0.13]);
  }
  dark.box(GRAPHITE, [-0.1182, 0, 0.13], [0.002, 0.002, 0.14]);
};

const buildWheel = (wheel: Batch): void => {
  const profile = [
    [0.012, -0.009],
    [0.019, -0.009],
    [WHEEL_RADIUS, -0.006],
    [WHEEL_RADIUS, 0.006],
    [0.019, 0.009],
    [0.012, 0.009],
  ] as const;
  wheel.add(
    RUBBER,
    new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)),
      22,
    ),
    new Matrix4(),
  );
  wheel.rod(STEEL, ORIGIN, 0.0135, 0.015, 'y', 16);
  wheel.rod(GRAPHITE, ORIGIN, 0.0045, 0.0185, 'y', 10);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2;
    wheel.rod(GRAPHITE, [Math.cos(angle) * 0.009, 0, Math.sin(angle) * 0.009], 0.0018, 0.0168, 'y', 6);
  }
};

/** Arm section: hinge at the origin, reaching along +Y. Both sections share this mesh. */
const buildArm = (arm: Batch): void => {
  arm.rod(GRAPHITE, ORIGIN, 0.011, 0.022, 'x', 14);
  arm.rod(STEEL, ORIGIN, 0.005, 0.0245, 'x', 10);
  for (let i = 0; i < 6; i += 1)
    arm.box(i % 2 === 0 ? WHITE : AMBER, [0, 0.019 + i * 0.022, 0], [0.012, 0.022, 0.014], 0.0015);
  arm.box(GRAPHITE, [0, 0.144, 0], [0.01, 0.008, 0.01], 0.001);
};

const buildShutter = (shutter: Batch): void => {
  for (let i = 0; i < 10; i += 1)
    shutter.box(i % 2 === 0 ? STEEL : PANEL, [0, 0, 0.022 + i * 0.0235], [0.006, 0.236, 0.0225], 0.002);
  shutter.box(GRAPHITE, [0, 0, 0.005], [0.007, 0.236, 0.01], 0.001);
  for (let i = -3; i <= 3; i += 1) shutter.box(AMBER, [0, i * 0.03, 0.0055], [0.0074, 0.013, 0.005]);
};

const buildCarriage = (carriage: Batch): void => {
  carriage.box(GRAPHITE, [0, 0, 0.326], [0.018, 0.2, 0.014], 0.002);
  for (const q of SIDES) {
    carriage.box(STEEL, [0, q * 0.07, 0.3325], [0.026, 0.022, 0.007], 0.001);
    carriage.box(GRAPHITE, [0, q * 0.106, 0.2], [0.014, 0.01, 0.25], 0.002);
    carriage.box(STEEL, [0, q * 0.0995, 0.14], [0.011, 0.004, 0.14]);
  }
};

interface Lamp {
  readonly local: Matrix4;
  readonly host: Object3D | null;
  readonly off: Color;
  readonly on: Color;
}

const LAMP = { red: 0, amber: 1, green: 2, emitter: 3, trace: 6, head: 9, tail: 11, status: 13 } as const;

const buildLamps = (van: Object3D, carriage: Object3D): readonly Lamp[] => {
  const scanOff = new Color(0x1a2226);
  const scanOn = new Color(0xbfeaff);
  const lens = (row: number, off: number, on: number): Lamp => ({
    local: placed(
      [
        SIGNAL[0] + Math.sin(SIGNAL_YAW) * 0.012,
        SIGNAL[1] - Math.cos(SIGNAL_YAW) * 0.012,
        SIGNAL[2] + row * 0.034,
      ],
      [0.026, 0.006, 0.026],
      [0, 0, SIGNAL_YAW],
    ),
    host: null,
    off: new Color(off),
    on: new Color(on),
  });
  const beam = (at: Triple, diameter: number, length: number, axis: Axis): Lamp => ({
    local: placed(at, [diameter, length, diameter], axisTurn(axis)),
    host: carriage,
    off: scanOff,
    on: scanOn,
  });
  const vehicle = (at: Triple, diameter: number, off: number, on: number): Lamp => ({
    local: placed(at, [diameter, 0.003, diameter], axisTurn('x')),
    host: van,
    off: new Color(off),
    on: new Color(on),
  });
  return [
    lens(1, 0x2a0c0a, 0xff3b2a),
    lens(0, 0x2a1c06, 0xffb02e),
    lens(-1, 0x08241a, 0x3dff8a),
    beam([0, 0, 0.318], 0.006, 0.17, 'y'),
    beam([0, -0.0965, 0.14], 0.005, 0.13, 'z'),
    beam([0, 0.0965, 0.14], 0.005, 0.13, 'z'),
    beam([0, 0, 0.2088], 0.0024, 0.134, 'y'),
    beam([0, -0.071, 0.13], 0.0024, 0.146, 'z'),
    beam([0, 0.071, 0.13], 0.0024, 0.146, 'z'),
    vehicle([0.115, -0.046, 0.076], 0.015, 0x4a463e, 0xfff1d6),
    vehicle([0.115, 0.046, 0.076], 0.015, 0x4a463e, 0xfff1d6),
    vehicle([-0.1185, -0.056, 0.076], 0.011, 0x3a0a08, 0xff2a20),
    vehicle([-0.1185, 0.056, 0.076], 0.011, 0x3a0a08, 0xff2a20),
    {
      local: placed([-0.13, 0.168, 0.3], [0.006, 0.24, 0.006], axisTurn('x')),
      host: null,
      off: new Color(0x141c20),
      on: new Color(0x9fdcff),
    },
  ];
};

/** Builds one annex. The seed drives paint wear and yard layout, never dimensions or timing. */
export function createCustomsArch(seed: number): CustomsArch {
  const random = seededRandom(seed);
  const surface = (roughness: number, metalness: number): MeshStandardMaterial =>
    new MeshStandardMaterial({ vertexColors: true, roughness, metalness });
  const paint = surface(0.4, 0.32);
  const steel = surface(0.46, 0.88);
  const graphite = surface(0.58, 0.5);
  // Instanced parts keep their own material, so the renderer never swaps programs on a shared one.
  const mechanism = surface(0.5, 0.5);
  const glow = new MeshBasicMaterial();
  const materials: readonly Material[] = [paint, steel, graphite, mechanism, glow];
  const geometries: BufferGeometry[] = [];
  const pools: InstancedMesh[] = [];

  const merged = (batch: Batch): BufferGeometry => {
    const geometry = batch.build();
    geometries.push(geometry);
    return geometry;
  };
  const solid = (name: string, batch: Batch, material: Material): Mesh => {
    const mesh = new Mesh(merged(batch), material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const pool = (
    name: string,
    geometry: BufferGeometry,
    material: Material,
    count: number,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = material !== glow;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Fixed patch bounds: cached per-instance bounds would go stale and cull moving parts.
    mesh.boundingBox = new Box3(new Vector3(-0.5, -0.5, 0), new Vector3(0.5, 0.5, 1.05));
    mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new Sphere());
    pools.push(mesh);
    return mesh;
  };

  const shell = new Batch(random);
  const metal = new Batch(random);
  const dark = new Batch(random);
  for (const side of SIDES) buildDepot(shell, metal, dark, side);
  buildCheckpoint(shell, metal, dark);
  buildServices(shell, metal, dark, random);
  const vanPaint = new Batch(random);
  const vanDark = new Batch(random);
  buildVan(vanPaint, vanDark);
  const wheelBatch = new Batch(random, false);
  buildWheel(wheelBatch);
  const armBatch = new Batch(random, false);
  buildArm(armBatch);
  const shutterBatch = new Batch(random, false);
  buildShutter(shutterBatch);
  const carriageBatch = new Batch(random, false);
  buildCarriage(carriageBatch);

  const van = new Group();
  van.name = 'customs-van';
  van.position.y = LANE_Y;
  van.add(solid('customs-van-paint', vanPaint, paint), solid('customs-van-dark', vanDark, graphite));
  const carriage = solid('customs-scanner', carriageBatch, graphite);
  carriage.position.y = LANE_Y;
  const wheels = pool('customs-wheels', merged(wheelBatch), mechanism, 4);
  const arms = pool('customs-barrier', merged(armBatch), mechanism, 2);
  const shutters = pool('customs-shutters', merged(shutterBatch), mechanism, 2);
  const lampList = buildLamps(van, carriage);
  const lampGeometry = new CylinderGeometry(0.5, 0.5, 1, 16);
  geometries.push(lampGeometry);
  const lamps = pool('customs-lamps', lampGeometry, glow, lampList.length);

  const group = new Group();
  group.name = 'customs-arch';
  const parts: readonly Object3D[] = [
    solid('customs-shell', shell, paint),
    solid('customs-steel', metal, steel),
    solid('customs-graphite', dark, graphite),
    van,
    carriage,
    wheels,
    arms,
    shutters,
    lamps,
  ];
  group.add(...parts);

  const matrix = new Matrix4();
  const tint = new Color();
  const slimmer = new Vector3(0.86, 1, 0.86);
  const levels = new Float32Array(lampList.length);
  let clock = 0;
  let phase = 0;
  let shownPhase = -1;
  let shownLevel = -1;
  let disposed = false;

  const show = (p: number, level: number): void => {
    if (p === shownPhase && level === shownLevel) return;
    shownPhase = p;
    shownLevel = level;

    const leaving = (p - CUE.go) / (CUE.gone - CUE.go);
    const arriving = (p - CUE.approach) / (CUE.stop - CUE.approach);
    const away = p >= CUE.swap;
    const x = away ? DEPOT_X * (travel(arriving, 0.25, 0.5) - 1) : DEPOT_X * travel(leaving, 0.35, 0.35);
    van.position.x = x;
    van.rotation.y = away ? lean(arriving, 0.25, 0.5) : lean(leaving, 0.35, 0.35);
    van.updateMatrix();
    for (let i = 0; i < 4; i += 1) {
      matrix.makeRotationY(x / WHEEL_RADIUS);
      matrix.setPosition(
        x + (i < 2 ? -0.076 : 0.076),
        LANE_Y + (i % 2 === 0 ? -0.058 : 0.058),
        WHEEL_RADIUS + 0.006,
      );
      wheels.setMatrixAt(i, matrix);
    }

    const sweep = clamp01((p - CUE.scan) / (CUE.scanned - CUE.scan));
    carriage.position.x = SCAN_REAR + SCAN_TRAVEL * (0.5 - 0.5 * Math.cos(sweep * Math.PI * 2));
    carriage.updateMatrix();

    // The outer section trails the inner one, so the knuckle bends and the tip never dips.
    const gate = ramp(p, CUE.open, CUE.opened) - ramp(p, CUE.close, CUE.closed);
    const inner = ARM_RAISED * ramp(gate, 0, 0.85);
    const outer = ARM_RAISED * ramp(gate, 0.15, 1);
    matrix.makeRotationX(inner).setPosition(PIVOT[0], PIVOT[1], PIVOT[2]);
    arms.setMatrixAt(0, matrix);
    matrix.makeRotationX(outer).scale(slimmer);
    matrix.setPosition(
      PIVOT[0],
      PIVOT[1] + ARM_LENGTH * Math.cos(inner),
      PIVOT[2] + ARM_LENGTH * Math.sin(inner),
    );
    arms.setMatrixAt(1, matrix);

    const entry = ramp(p, CUE.entryOpen, CUE.entryOpened) - ramp(p, CUE.entryClose, CUE.entryClosed);
    shutters.setMatrixAt(0, matrix.makeTranslation(-DOOR_X, LANE_Y, 0.007 + DOOR_LIFT * entry));
    shutters.setMatrixAt(1, matrix.makeTranslation(DOOR_X, LANE_Y, 0.007 + DOOR_LIFT * gate));

    // Lamps fade and never flash. Lens position doubles colour: red high, amber mid, green low.
    const clear = ramp(p, CUE.green, CUE.green + 0.2) - ramp(p, CUE.close, CUE.close + 0.2);
    const scan = ramp(p, CUE.scan, CUE.scan + 0.4) - ramp(p, CUE.scanned - 0.4, CUE.scanned);
    levels[LAMP.red] = 1 - clear;
    levels[LAMP.amber] = Math.min(1, 4 * gate * (1 - gate));
    levels[LAMP.green] = clear;
    levels.fill(scan, LAMP.emitter, LAMP.head);
    levels.fill(0.8, LAMP.head, LAMP.tail);
    levels.fill(p < CUE.go || arriving > 0.5 ? 1 : 0, LAMP.tail, LAMP.status);
    levels[LAMP.status] = 0.15 + 0.85 * level;
    for (let i = 0; i < lampList.length; i += 1) {
      const lamp = lampList[i];
      if (!lamp) continue;
      const lit = levels[i] ?? 0;
      if (i >= LAMP.trace && i < LAMP.head && lit === 0)
        matrix.makeScale(0, 0, 0).setPosition(carriage.position);
      else if (lamp.host) matrix.multiplyMatrices(lamp.host.matrix, lamp.local);
      else matrix.copy(lamp.local);
      lamps.setMatrixAt(i, matrix);
      lamps.setColorAt(i, tint.lerpColors(lamp.off, lamp.on, lit));
    }
    for (let i = 0; i < pools.length; i += 1) {
      const mesh = pools[i];
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };

  show(0, 0);
  lamps.instanceColor?.setUsage(DynamicDrawUsage);

  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const level = activity > 0 ? Math.min(1, activity) : 0; // NaN and negatives park.
      const now = Number.isFinite(seconds) ? seconds : clock;
      const raw = (now - clock) * (PACE_FLOOR + (1 - PACE_FLOOR) * level);
      const step = Number.isFinite(raw) ? raw : 0;
      clock = now;
      if (reduced) phase = level > 0 ? REDUCED_PHASE : 0;
      else if (level > 0) phase = wrap(phase + step);
      else if (phase > 0) {
        phase += Math.max(0, step);
        if (phase >= CUE.cycle) phase = 0;
      }
      show(phase, level);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      group.remove(...parts);
      for (const mesh of pools) mesh.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
