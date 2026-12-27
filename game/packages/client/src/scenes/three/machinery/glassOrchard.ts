/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Glass Orchard: an animated hydroponic annex under a ribbed ETFE vault.
 *
 * Axes (local to `group`): X runs along the vault, Y across it, Z is up. The model stands on z = 0,
 * inside [-0.5, 0.5] x [-0.5, 0.5] and below z = 1.05. One unit reads as roughly eight metres.
 *
 * Integration: add `group` to a Z-up scene, call `tick` once per frame, call `dispose` on unmount.
 * Move, rotate or scale `group` freely; its children are private, apart from the removable roof:
 * `group.getObjectByName('glass-orchard-roof')` may have its `visible` flag toggled by the host.
 *
 * Status inputs of `tick`:
 * - `seconds`: absolute elapsed seconds. A repeated, reversed or non-finite clock holds the pose.
 * - `activity`: 0..1 work rate, clamped; non-finite means 0. At 0 the gantry docks and all parks.
 * - `reduced`: reduced-motion preference. Every moving part holds still, mist is hidden and the
 *   lamps show `activity` as a steady level. Leaving reduced motion resumes from the held pose.
 *
 * Foods: `crops` gives one food by line of the farm. Each has its own plants on its own conveyors:
 * grain, fruit bushes or culture vats. `serve` says which lines work: the conveyor of a stopped
 * line holds still and its lamps go out, while the others go on.
 *
 * Ownership: every geometry, material and instance buffer is created here once, and released by
 * `dispose`. Lights, environment map, shadows and any object added by the host stay with the host.
 */
import {
  Box3,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Sphere,
  Vector3,
  type MeshStandardMaterialParameters,
  type Object3D,
} from 'three';
import type { FoodId } from '@atg/shared';
import { PLAIN_FIELD, type Crop } from '../crops';

export interface GlassOrchard {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  /** Which lines work now. The foods are those given at the creation. */
  serve(crops: readonly Crop[]): void;
  dispose(): void;
}

type Tint = (hex: number, spread?: number) => Color;
interface PathPoint {
  readonly at: Vector3;
  readonly normal: Vector3;
}
interface LoopSample {
  x: number;
  z: number;
  nx: number;
  nz: number;
}

const WHITE = 0xe8e6df;
const STEEL = 0x9ba1a4;
const GRAPHITE = 0x2c3034;
const AMBER = 0xe0951a;

const SIDES = [-1, 1] as const;
const RING = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;
const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const AXIS_Z = new Vector3(0, 0, 1);

// Vault: half ellipse in YZ, springing from the plinth and divided into cushions.
const VAULT_WIDTH = 0.42;
const VAULT_RISE = 0.72;
const VAULT_SPRING = 0.11;
const VAULT_END = 0.45;
const BAYS = 6;
const BAY = (2 * VAULT_END) / BAYS;
const CUSHIONS = 6;

// Racks: two aisles of four tiers. Each pair of tiers is one closed, upright tray conveyor.
const RACK_Y = 0.165;
const TIER_BASE = 0.14;
const TIER_STEP = 0.1;
const LOOP_Z = [0.19, 0.39] as const;
const LOOP_RUN = 0.6;
const LOOP_RADIUS = TIER_STEP / 2;
const LOOP_ARC = Math.PI * LOOP_RADIUS;
const LOOP_LENGTH = 2 * (LOOP_RUN + LOOP_ARC);
const LOOPS = 4;
const TRAYS_PER_LOOP = 11;
const TRAY_SPEED = 0.01;
/** The conveyors of each food, by number of foods: the two halves of every rack for two foods, one
 * conveyor each for three. The fourth then carries the foods that work, one tray after the other. */
const SHARED = -1;
const OWNERS: readonly (readonly number[])[] = [[0, 0, 0, 0], [0, 1, 0, 1], [0, 1, SHARED, 2]];

// Irrigation: the gantry serves five stations out and back; at each one the head sweeps the tiers.
const DOCK_X = -0.34;
const STATIONS = 5;
const STATION_STEP = 0.17;
const LEGS = 2 * (STATIONS - 1);
const STOP_SECONDS = 10;
const HEAD_LOW = 0.16;
const HEAD_HIGH = 0.5;
const GANTRY_Y = 0.29;
const PUFFS = 20;
const PUFF_RATE = 0.45;

const LEVEL_SETTLE = 2.5;
const DOCK_SETTLE = 3;
const MAX_CLOCK = 1e9;
const LAMP_IDLE = 0.08;
const LAMP_RANGE = 0.85;

const vec = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const bayX = (bay: number): number => -VAULT_END + BAY * (bay + 0.5);
const stationX = (leg: number): number => DOCK_X + STATION_STEP * (leg < STATIONS ? leg : LEGS - leg);

/** Mulberry32: small, deterministic and independent from Math.random. */
function createRandom(seed: number): () => number {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Unit normal of a polygon (Newell), tolerant of coincident vertices. */
function polygonNormal(points: readonly Vector3[]): Vector3 {
  const sum = new Vector3();
  const term = new Vector3();
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length];
    if (next) sum.add(term.crossVectors(point, next));
  });
  return sum.normalize();
}

/** Accumulates parts sharing one surface into a single indexed geometry. Construction time only. */
class Batch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  private vertex(point: Vector3, normal: Vector3, tint: Color): void {
    this.positions.push(point.x, point.y, point.z);
    this.normals.push(normal.x, normal.y, normal.z);
    this.colors.push(tint.r, tint.g, tint.b);
  }

  /** Convex polygon. Winding follows the supplied normals, so faces always point outward. */
  face(points: readonly Vector3[], normals: readonly Vector3[], tint: Color): void {
    const lead = normals[0];
    if (!lead) return;
    const base = this.positions.length / 3;
    const flip = polygonNormal(points).dot(lead) < 0;
    points.forEach((point, i) => this.vertex(point, normals[i] ?? lead, tint));
    for (let i = 1; i < points.length - 1; i++) {
      this.indices.push(base, base + (flip ? i + 1 : i), base + (flip ? i : i + 1));
    }
  }

  flat(points: readonly Vector3[], outward: Vector3, tint: Color): void {
    const normal = polygonNormal(points);
    if (normal.dot(outward) < 0) normal.negate();
    this.face(points, [normal], tint);
  }

  /** Box centred on (x, y, z); a bevel adds 45 degree edges that catch highlights. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, tint: Color, bevel = 0): void {
    const at = (sign: Vector3, axis: number): Vector3 =>
      vec(
        x + sign.x * (sx / 2 - (axis === 0 ? 0 : bevel)),
        y + sign.y * (sy / 2 - (axis === 1 ? 0 : bevel)),
        z + sign.z * (sz / 2 - (axis === 2 ? 0 : bevel)),
      );
    for (let a = 0; a < 3; a++) {
      const u = (a + 1) % 3;
      const v = (a + 2) % 3;
      const signs = (sa: number, su: number, sv: number): Vector3 =>
        new Vector3().setComponent(a, sa).setComponent(u, su).setComponent(v, sv);
      for (const side of SIDES) {
        this.flat(
          RING.map(([su, sv]) => at(signs(side, su, sv), a)),
          signs(side, 0, 0),
          tint,
        );
      }
      if (bevel <= 0) continue;
      for (const [su, sv] of RING) {
        const low = signs(-1, su, sv);
        const high = signs(1, su, sv);
        this.flat([at(low, u), at(high, u), at(high, v), at(low, v)], signs(0, su, sv), tint);
      }
    }
    if (bevel <= 0) return;
    for (const [i, j] of RING) {
      for (const k of SIDES) {
        const sign = vec(i, j, k);
        this.flat([at(sign, 0), at(sign, 1), at(sign, 2)], sign, tint);
      }
    }
  }

  /** Capped cylinder or cone frustum between two points. */
  rod(from: Vector3, to: Vector3, radius: number, tint: Color, sides = 6, endRadius = radius): void {
    const axis = new Vector3().subVectors(to, from).normalize();
    const u = new Vector3().crossVectors(axis, Math.abs(axis.z) < 0.9 ? AXIS_Z : AXIS_X).normalize();
    const w = new Vector3().crossVectors(axis, u);
    const spokes = Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;
      return new Vector3().addScaledVector(u, Math.cos(angle)).addScaledVector(w, Math.sin(angle));
    });
    const near = spokes.map((spoke) => from.clone().addScaledVector(spoke, radius));
    const far = spokes.map((spoke) => to.clone().addScaledVector(spoke, endRadius));
    spokes.forEach((spoke, i) => {
      const j = (i + 1) % sides;
      const next = spokes[j];
      const a = near[i];
      const b = near[j];
      const c = far[j];
      const d = far[i];
      if (next && a && b && c && d) this.face([a, b, c, d], [spoke, next, next, spoke], tint);
    });
    this.flat(near, axis.clone().negate(), tint);
    this.flat(far, axis, tint);
  }

  /** Rectangular section swept along a planar path; `binormal` is the normal of that plane. */
  sweep(
    path: readonly PathPoint[],
    binormal: Vector3,
    halfB: number,
    halfN: number,
    tint: Color,
    closed: boolean,
  ): void {
    const corner = (point: PathPoint, n: number, b: number): Vector3 =>
      point.at
        .clone()
        .addScaledVector(point.normal, n * halfN)
        .addScaledVector(binormal, b * halfB);
    const segments = closed ? path.length : path.length - 1;
    for (let i = 0; i < segments; i++) {
      const p = path[i];
      const q = path[(i + 1) % path.length];
      if (!p || !q) continue;
      for (const side of SIDES) {
        const pn = p.normal.clone().multiplyScalar(side);
        const qn = q.normal.clone().multiplyScalar(side);
        this.face(
          [corner(p, side, 1), corner(q, side, 1), corner(q, side, -1), corner(p, side, -1)],
          [pn, qn, qn, pn],
          tint,
        );
        this.flat(
          [corner(p, 1, side), corner(q, 1, side), corner(q, -1, side), corner(p, -1, side)],
          binormal.clone().multiplyScalar(side),
          tint,
        );
      }
    }
  }

  /** Smooth parametric patch with shared vertices; its front faces along dP/du x dP/dv. */
  patch(nu: number, nv: number, surface: (u: number, v: number) => Vector3, tint: Color): void {
    const base = this.positions.length / 3;
    const h = 0.01;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        // Differentiate just inside the border, where collapsed edges still have a tangent plane.
        const u = MathUtils.clamp(i / nu, 2 * h, 1 - 2 * h);
        const v = MathUtils.clamp(j / nv, 2 * h, 1 - 2 * h);
        const du = surface(u + h, v).sub(surface(u - h, v));
        const dv = surface(u, v + h).sub(surface(u, v - h));
        this.vertex(surface(i / nu, j / nv), du.cross(dv).normalize(), tint);
        if (i === nu || j === nv) continue;
        const a = base + j * (nu + 1) + i;
        const d = a + nu + 1;
        this.indices.push(a, a + 1, d + 1, a, d + 1, d);
      }
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const vaultNormal = (theta: number): Vector3 =>
  vec(0, -Math.cos(theta) / VAULT_WIDTH, Math.sin(theta) / VAULT_RISE).normalize();

const vaultPoint = (x: number, theta: number, lift = 0): Vector3 =>
  vec(x, -VAULT_WIDTH * Math.cos(theta), VAULT_SPRING + VAULT_RISE * Math.sin(theta)).addScaledVector(
    vaultNormal(theta),
    lift,
  );

/** Conveyor track in XZ around its own centre, `s` in [0, LOOP_LENGTH]. Writes into `out`. */
function sampleLoop(s: number, out: LoopSample): void {
  const upper = s >= LOOP_RUN + LOOP_ARC;
  const sign = upper ? -1 : 1;
  const local = upper ? s - LOOP_RUN - LOOP_ARC : s;
  const angle = Math.max(0, local - LOOP_RUN) / LOOP_RADIUS;
  out.nx = sign * Math.sin(angle);
  out.nz = -sign * Math.cos(angle);
  out.x = sign * (Math.min(local, LOOP_RUN) - LOOP_RUN / 2) + LOOP_RADIUS * out.nx;
  out.z = LOOP_RADIUS * out.nz;
}

function loopPath(y: number, z: number): PathPoint[] {
  const steps = 8;
  const sample: LoopSample = { x: 0, z: 0, nx: 0, nz: 0 };
  return [LOOP_RUN, 2 * LOOP_RUN + LOOP_ARC].flatMap((start) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      // Stay a hair inside the arc so rounding never wraps its last point onto the next run.
      sampleLoop(start + LOOP_ARC * Math.min(i / steps, 1 - 1e-9), sample);
      return { at: vec(sample.x, y, z + sample.z), normal: vec(sample.nx, 0, sample.nz) };
    }),
  );
}

/** Off-white plinth modules, sills, door portal and nutrient tanks. */
function buildBase(tint: Tint): Batch {
  const b = new Batch();
  for (const side of SIDES) {
    for (let i = 0; i < BAYS; i++)
      b.box(bayX(i), side * 0.435, 0.055, 0.144, 0.05, 0.11, tint(WHITE), 0.006);
    for (let i = -2; i <= 2; i++) {
      if (side < 0 || i !== 0)
        b.box(side * 0.465, i * 0.164, 0.055, 0.04, 0.158, 0.11, tint(WHITE), 0.006);
    }
    for (const end of SIDES)
      b.box(end * 0.466, side * 0.436, 0.058, 0.036, 0.048, 0.116, tint(WHITE), 0.006);
    b.box(0, side * VAULT_WIDTH, 0.114, 0.93, 0.034, 0.012, tint(WHITE), 0.003);
    b.box(side * 0.455, 0, 0.114, 0.03, 0.84, 0.012, tint(WHITE), 0.003);
    b.box(0.47, side * 0.078, 0.13, 0.05, 0.022, 0.26, tint(WHITE), 0.004);
    b.rod(vec(-0.415, side * 0.027, 0.025), vec(-0.415, side * 0.027, 0.28), 0.02, tint(WHITE), 12);
    b.rod(vec(-0.415, side * 0.027, 0.28), vec(-0.415, side * 0.027, 0.3), 0.02, tint(WHITE), 12, 0.009);
  }
  b.box(0.47, 0, 0.272, 0.05, 0.178, 0.024, tint(WHITE), 0.004);
  return b;
}

/** Worn steel: rack frames, conveyor tracks, sprockets, gantry rails, pipes and anchor bolts. */
function buildSteel(tint: Tint): Batch {
  const b = new Batch();
  const steel = (): Color => tint(STEEL, 0.28);
  for (const side of SIDES) {
    const rackY = side * RACK_Y;
    for (const edge of SIDES) {
      const y = rackY + edge * 0.093;
      for (const x of [-0.37, -0.24, -0.08, 0.08, 0.24, 0.37])
        b.box(x, y, 0.2775, 0.01, 0.01, 0.515, steel());
      b.box(0, y, 0.53, 0.76, 0.012, 0.012, steel());
      for (const z of LOOP_Z) {
        b.sweep(loopPath(rackY + edge * 0.083, z), AXIS_Y, 0.005, 0.004, steel(), true);
        for (const end of SIDES) {
          const x = (end * LOOP_RUN) / 2;
          b.rod(vec(x, rackY + edge * 0.079, z), vec(x, rackY + edge * 0.087, z), 0.018, steel(), 8);
        }
      }
    }
    for (const x of [-0.24, -0.08, 0.08, 0.24]) {
      for (let tier = 0; tier <= 4; tier++) {
        b.box(x, rackY, TIER_BASE + tier * TIER_STEP - 0.01, 0.008, 0.186, 0.008, steel());
      }
    }
    for (const end of SIDES)
      for (const z of [0.04, 0.53]) b.box(end * 0.37, rackY, z, 0.008, 0.186, 0.008, steel());
    b.box(0, side * GANTRY_Y, 0.028, 0.8, 0.01, 0.016, steel());
    b.rod(vec(-0.4, side * 0.035, 0.04), vec(0.38, side * 0.035, 0.04), 0.007, steel(), 8);
    b.rod(vec(-0.4, side * 0.052, 0.036), vec(0.38, side * 0.052, 0.036), 0.004, steel(), 8);
    for (let i = 0; i <= BAYS; i++) {
      const x = -VAULT_END + BAY * i;
      b.rod(vec(x, side * 0.455, 0.055), vec(x, side * 0.464, 0.055), 0.006, steel());
    }
  }
  return b;
}

/** Graphite cores, interior grating, doors, drives, louvres and thin amber safety accents. */
function buildMachinery(tint: Tint): Batch {
  const b = new Batch();
  for (let i = 0; i < 20; i++) b.box(-0.4275 + 0.045 * i, 0, 0.013, 0.03, 0.8, 0.014, tint(GRAPHITE, 0.2));
  for (const y of [-0.3, 0, 0.3]) b.box(0, y, 0.005, 0.86, 0.02, 0.01, tint(GRAPHITE));
  for (const side of SIDES) {
    b.box(0, side * 0.43, 0.05, 0.92, 0.03, 0.1, tint(GRAPHITE));
    b.box(side * 0.46, 0, 0.05, 0.03, 0.84, 0.1, tint(GRAPHITE));
    b.box(0.476, side * 0.034, 0.128, 0.012, 0.066, 0.25, tint(GRAPHITE), 0.003);
    b.box(0.4955, side * 0.078, 0.13, 0.002, 0.005, 0.2, tint(AMBER));
    b.box(0, side * 0.4605, 0.09, 0.88, 0.003, 0.005, tint(AMBER));
    for (const z of LOOP_Z)
      b.box(0.3, side * (RACK_Y + 0.105), z, 0.03, 0.012, 0.03, tint(GRAPHITE), 0.003);
    for (const bay of [1, 4]) {
      for (const z of [0.03, 0.045, 0.06])
        b.box(bayX(bay), side * 0.4605, z, 0.09, 0.004, 0.006, tint(GRAPHITE));
    }
    for (const end of SIDES) b.box(end * 0.386, side * GANTRY_Y, 0.046, 0.01, 0.018, 0.02, tint(AMBER));
  }
  return b;
}

/** Vault ribs, purlins, cushion clamps, gable mullions, ridge vents and sensor mast. */
function buildRoof(tint: Tint): Batch {
  const b = new Batch();
  const arc = 24;
  for (let i = 0; i <= BAYS; i++) {
    const x = -VAULT_END + BAY * i;
    const path = Array.from({ length: arc + 1 }, (_, k) => {
      const theta = (k / arc) * Math.PI;
      return { at: vaultPoint(x, theta), normal: vaultNormal(theta) };
    });
    b.sweep(path, AXIS_X, i === 0 || i === BAYS ? 0.011 : 0.007, 0.012, tint(WHITE), false);
    for (let k = 1; k < CUSHIONS; k++) {
      const theta = (k / CUSHIONS) * Math.PI;
      b.rod(vaultPoint(x, theta, 0.01), vaultPoint(x, theta, 0.017), 0.008, tint(STEEL, 0.2), 5);
    }
  }
  for (let k = 1; k < CUSHIONS; k++) {
    const theta = (k / CUSHIONS) * Math.PI;
    b.rod(vaultPoint(-VAULT_END, theta), vaultPoint(VAULT_END, theta), 0.006, tint(WHITE));
  }
  b.box(0, 0, 0.85, 0.92, 0.05, 0.02, tint(WHITE), 0.004);
  for (let i = 0; i < BAYS; i++)
    b.box(bayX(i), 0, 0.869, 0.11, 0.036, 0.018, tint(i % 2 ? GRAPHITE : WHITE), 0.004);
  b.rod(vec(0.3, 0, 0.86), vec(0.3, 0, 0.985), 0.003, tint(STEEL));
  b.box(0.3, 0, 0.985, 0.014, 0.014, 0.012, tint(GRAPHITE));
  for (const side of SIDES) {
    b.rod(vec(side * 0.15, 0, 0.86), vec(side * 0.15, 0, 0.91), 0.017, tint(STEEL), 10);
    b.rod(vec(side * 0.15, 0, 0.91), vec(side * 0.15, 0, 0.918), 0.022, tint(WHITE), 10);
    for (const y of [-0.21, 0, 0.21]) {
      const bottom = side > 0 && y === 0 ? 0.284 : VAULT_SPRING;
      const top = VAULT_SPRING + VAULT_RISE * Math.sqrt(1 - (y / VAULT_WIDTH) ** 2);
      b.box(side * VAULT_END, y, (bottom + top) / 2, 0.018, 0.012, top - bottom, tint(WHITE));
    }
    for (const z of [0.38, 0.6]) {
      const half = VAULT_WIDTH * Math.sqrt(1 - ((z - VAULT_SPRING) / VAULT_RISE) ** 2);
      b.box(side * VAULT_END, 0, z, 0.014, 2 * half, 0.01, tint(WHITE));
    }
  }
  return b;
}

/** Inflated ETFE cushions between the ribs, and gently domed gables. */
function buildMembrane(tint: Tint): Batch {
  const b = new Batch();
  for (let i = 0; i < BAYS; i++) {
    for (let k = 0; k < CUSHIONS; k++) {
      b.patch(
        5,
        5,
        (u, v) =>
          vaultPoint(
            -VAULT_END + BAY * (i + u),
            ((k + v) / CUSHIONS) * Math.PI,
            0.016 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v),
          ),
        tint(0xd9ece7),
      );
    }
  }
  for (const side of SIDES) {
    b.patch(
      14,
      4,
      (u, v) =>
        vec(
          side * (VAULT_END + 0.008 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)),
          -side * VAULT_WIDTH * Math.cos(Math.PI * u),
          VAULT_SPRING + VAULT_RISE * Math.sin(Math.PI * u) * v,
        ),
      tint(0xd9ece7),
    );
  }
  return b;
}

/** The lamps above some conveyors: two bars over each of the two tiers of a conveyor. */
function buildLamps(tint: Tint, loops: readonly number[]): Batch {
  const b = new Batch();
  for (const rack of SIDES) {
    for (const bar of SIDES) {
      for (let tier = 1; tier <= 4; tier++) {
        if (!loops.includes((rack < 0 ? 0 : 2) + (tier > 2 ? 1 : 0))) continue;
        const y = rack * RACK_Y + bar * 0.035;
        const z = TIER_BASE + tier * TIER_STEP - 0.0185;
        b.rod(vec(-0.24, y, z), vec(0.24, y, z), 0.0035, tint(0x4a3f68));
      }
    }
  }
  return b;
}

/** One tray of a food; its origin sits on the conveyor axle. */
function buildTray(tint: Tint, random: () => number, food: FoodId): Batch {
  const b = new Batch();
  b.box(0, 0, 0.003, 0.1, 0.145, 0.014, tint(0x3a3f3d));
  for (const side of SIDES) b.box(0, side * 0.0725, 0.005, 0.1, 0.005, 0.018, tint(STEEL));
  b.rod(vec(0, -0.08, 0), vec(0, 0.08, 0), 0.003, tint(STEEL), 3);
  if (food === 'food_3') {
    // Culture vats: a lit medium between a steel foot and a white lid.
    for (const row of SIDES) {
      for (const column of SIDES) {
        const x = row * 0.025;
        const y = column * 0.034;
        b.rod(vec(x, y, 0.01), vec(x, y, 0.046), 0.0205, tint(0x8fe85a, 0.12), 5);
        b.rod(vec(x, y, 0.046), vec(x, y, 0.054), 0.022, tint(WHITE), 4, 0.013);
      }
    }
    return b;
  }
  if (food === 'food_2') {
    // Low bushes with their fruit.
    for (const row of SIDES) {
      for (const column of SIDES) {
        const x = row * 0.025 + (random() - 0.5) * 0.006;
        const y = column * 0.036;
        spindle(b, vec(x, y, 0.01), vec(x, y, 0.046 + random() * 0.006), 0.028, 0.45, tint(0x2f9c55, 0.3));
        const fruit = row === column ? 3 : 2;
        for (let i = 0; i < fruit; i++) {
          const angle = random() * 1.2 + (i * Math.PI * 2) / fruit;
          const at = vec(x + Math.cos(angle) * 0.02, y + Math.sin(angle) * 0.02, 0.026 + 0.007 * i);
          const half = AXIS_Z.clone().multiplyScalar(0.0095);
          spindle(b, at.clone().sub(half), at.add(half), 0.0095, 0.5, tint(0xd8452c, 0.15));
        }
      }
    }
    return b;
  }
  // Ears of grain, close together, each on a blade.
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 4; column++) {
      const x = (row - 1) * 0.032 + (random() - 0.5) * 0.008;
      const y = (column - 1.5) * 0.036 + (random() - 0.5) * 0.008;
      const top = 0.05 + random() * 0.012;
      const lean = vec((random() - 0.5) * 0.01, (random() - 0.5) * 0.01, 0);
      const neck = vec(x, y, top * 0.55).add(lean);
      const green = tint(0x7f9a3c, 0.25);
      const across = row % 2 ? vec(0.007, 0.002, 0) : vec(0.002, 0.007, 0);
      const base = vec(x, y, 0.01);
      for (const side of SIDES)
        b.flat([base.clone().sub(across), base.clone().add(across), neck], vec(across.y, -across.x, 0).multiplyScalar(side), green);
      spindle(b, neck, vec(x, y, top).addScaledVector(lean, 1.6), 0.0068, 0.4, tint(0xe6ab3c, 0.2));
    }
  }
  return b;
}

/** A body pointed at both ends, widest at the share `belly` of its length. */
function spindle(b: Batch, foot: Vector3, tip: Vector3, radius: number, belly: number, tint: Color): void {
  const waist = foot.clone().lerp(tip, belly);
  const ring = RING.map(([sx, sy]) => vec(waist.x + (sx * radius) / Math.SQRT2, waist.y + (sy * radius) / Math.SQRT2, waist.z));
  ring.forEach((corner, i) => {
    const next = ring[(i + 1) % ring.length];
    if (!next) return;
    const outward = vec((corner.x + next.x) / 2 - waist.x, (corner.y + next.y) / 2 - waist.y, 0);
    b.flat([corner, next, tip], outward, tint);
    b.flat([corner, next, foot], outward, tint);
  });
}
/** Portal straddling both racks, with a twin-rail mast hanging into the central aisle. */
function buildGantry(tint: Tint): Batch {
  const b = new Batch();
  b.box(0, 0, 0.56, 0.034, 0.596, 0.022, tint(WHITE), 0.004);
  b.rod(vec(0.008, -0.2, 0.577), vec(0.008, 0.2, 0.577), 0.005, tint(STEEL));
  b.rod(vec(-0.02, 0, 0.59), vec(0.02, 0, 0.59), 0.019, tint(GRAPHITE), 12);
  b.box(0, 0, 0.075, 0.03, 0.02, 0.008, tint(GRAPHITE));
  for (const side of SIDES) {
    const y = side * GANTRY_Y;
    b.rod(vec(side * 0.009, 0, 0.075), vec(side * 0.009, 0, 0.55), 0.003, tint(STEEL));
    b.box(0, y, 0.305, 0.022, 0.016, 0.49, tint(STEEL), 0.003);
    b.box(0, y, 0.062, 0.07, 0.022, 0.02, tint(GRAPHITE), 0.004);
    for (const z of [0.11, 0.48]) b.box(0, y, z, 0.025, 0.019, 0.008, tint(AMBER));
    for (const end of SIDES) {
      b.rod(vec(end * 0.022, y - 0.007, 0.048), vec(end * 0.022, y + 0.007, 0.048), 0.012, tint(STEEL), 8);
      b.rod(vec(end * 0.03, y, 0.07), vec(0, y, 0.16), 0.003, tint(STEEL), 4);
    }
  }
  return b;
}

/** Misting head; its origin is its centre on the mast. */
function buildHead(tint: Tint): Batch {
  const b = new Batch();
  b.box(0, 0, 0, 0.034, 0.026, 0.028, tint(WHITE), 0.004);
  b.box(0, 0, 0.008, 0.035, 0.027, 0.004, tint(AMBER));
  for (const side of SIDES) {
    b.rod(vec(-0.024, side * 0.017, -0.004), vec(0.024, side * 0.017, -0.004), 0.004, tint(STEEL));
    for (const x of [-0.018, 0, 0.018]) {
      b.rod(vec(x, side * 0.017, -0.004), vec(x, side * 0.036, -0.007), 0.002, tint(GRAPHITE), 5, 0.0045);
    }
  }
  return b;
}

export function createGlassOrchard(seed: number, crops: readonly Crop[] = PLAIN_FIELD): GlassOrchard {
  const foods = crops.length ? crops.map((crop) => crop.food) : ['food_1' as const];
  const owners = OWNERS[foods.length - 1] ?? OWNERS[2]!;
  const random = createRandom(seed);
  const tint: Tint = (hex, spread = 0.06) => new Color(hex).multiplyScalar(1 - spread * random());
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(resource: T): T => {
    owned.push(resource);
    return resource;
  };
  const surface = (
    metalness: number,
    roughness: number,
    extra: MeshStandardMaterialParameters = {},
  ): MeshStandardMaterial =>
    own(new MeshStandardMaterial({ vertexColors: true, metalness, roughness, ...extra }));

  const painted = surface(0.35, 0.42);
  const steel = surface(0.8, 0.38);
  const machinery = surface(0.4, 0.5);
  // Front faces only: one pass, no self-overlap on a convex vault, and no transmission pre-pass.
  const etfe = surface(0, 0.16, { transparent: true, opacity: 0.2, depthWrite: false });
  const vapour = surface(0, 1, {
    vertexColors: false,
    color: 0xc4d2d4,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });

  const group = new Group();
  group.name = 'glass-orchard';
  const roof = new Group();
  roof.name = 'glass-orchard-roof';
  group.add(roof);

  const place = <T extends Mesh>(mesh: T, name: string, parent: Object3D, casts = false): T => {
    mesh.name = `glass-orchard-${name}`;
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const solid = (batch: Batch, material: MeshStandardMaterial): Mesh =>
    new Mesh(own(batch.build()), material);
  const instanced = (
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    count: number,
  ): InstancedMesh => {
    const mesh = own(new InstancedMesh(own(geometry), material, count));
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Conservative fixed bounds: instances move every frame but never leave the interior.
    mesh.boundingBox = new Box3(vec(-0.42, -0.3, 0), vec(0.42, 0.3, 0.6));
    mesh.boundingSphere = new Sphere(vec(0, 0, 0.3), 0.6);
    return mesh;
  };

  place(solid(buildBase(tint), painted), 'base', group, true);
  place(solid(buildSteel(tint), steel), 'steel', group, true);
  place(solid(buildMachinery(tint), machinery), 'machinery', group);
  // One set of lamps by food, then the one of the shared conveyor. Each goes out with its line.
  const lamps = [...foods.keys(), SHARED].flatMap((owner) => {
    const loops = [...owners.keys()].filter((loop) => owners[loop] === owner);
    if (!loops.length) return [];
    const glow = surface(0, 0.4, { emissive: 0x7b52ff, emissiveIntensity: LAMP_IDLE });
    place(solid(buildLamps(tint, loops), glow), owner > 0 ? `lamps-${foods[owner]}` : owner ? 'lamps-shared' : 'lamps', group);
    return [{ owner, glow }];
  });
  place(solid(buildRoof(tint), painted), 'ribs', roof, true);
  place(solid(buildMembrane(tint), etfe), 'membrane', roof).renderOrder = 2;
  const gantry = place(solid(buildGantry(tint), machinery), 'gantry', group);
  const head = place(solid(buildHead(tint), machinery), 'head', gantry);
  const foliage = surface(0.05, 0.62);
  const beds = foods.map((food, i) => {
    // Its own conveyors, and room for the whole of the shared one.
    const room = owners.filter((owner) => owner === i || owner === SHARED).length * TRAYS_PER_LOOP;
    return place(instanced(buildTray(tint, random, food).build(), foliage, room), i ? `trays-${food}` : 'trays', group, true);
  });
  const mist = place(instanced(new IcosahedronGeometry(1, 1), vapour, PUFFS), 'mist', group);
  mist.renderOrder = 1;

  const matrix = new Matrix4();
  for (const trays of beds) {
    for (let i = 0; i < trays.count; i++) {
      trays.setMatrixAt(i, matrix.makeScale(1, 1, 0.86 + 0.14 * random()));
      trays.setColorAt(i, tint(0xffffff, 0.22));
    }
  }
  const loopOffsets = Float32Array.from({ length: LOOPS }, () => random() * LOOP_LENGTH);
  // Per puff: phase, lateral drift, vertical drift, radius.
  const puffs = new Float32Array(PUFFS * 4);
  for (let i = 0; i < PUFFS; i++) {
    puffs.set(
      [(i + random()) / PUFFS, (random() - 0.5) * 0.09, (random() - 0.5) * 0.04, 0.008 + random() * 0.006],
      i * 4,
    );
    mist.setMatrixAt(i, matrix.makeScale(0, 0, 0).setPosition(0, 0, 0.3));
  }

  let clock = 0;
  let started = false;
  let disposed = false;
  let level = 0; // Smoothed activity.
  let docking = 0; // 0 = held at the dock, 1 = following the irrigation cycle.
  let trayWork = 0; // Work-seconds accumulated by the machines that serve every line.
  let working = foods.map((_, i) => crops[i]?.works ?? true);
  let pace = working.map(Number); // Smoothed state of each line.
  const loopWork = owners.map(() => 0); // Work-seconds accumulated by each conveyor.
  const paceOf = (owner: number): number => (owner === SHARED ? Math.max(...pace) : (pace[owner] ?? 0));
  let cycleWork = 0; // Work-seconds accumulated by the irrigation cycle.
  let drawn = '';
  const sample: LoopSample = { x: 0, z: 0, nx: 0, nz: 0 };

  const poseTrays = (): void => {
    const mark = loopWork.join() + working.join();
    if (mark === drawn) return;
    drawn = mark;
    const active = foods.map((_, i) => i).filter((i) => working[i]);
    // Nobody works: the shared conveyor holds the trays of every food.
    const sharers = active.length ? active : foods.map((_, i) => i);
    const filled = foods.map(() => 0);
    for (let loop = 0; loop < LOOPS; loop++) {
      const direction = loop % 2 === 0 ? 1 : -1;
      const start = direction * (loopWork[loop] ?? 0) * TRAY_SPEED + (loopOffsets[loop] ?? 0);
      const y = loop < 2 ? -RACK_Y : RACK_Y;
      const z = loop % 2 === 0 ? LOOP_Z[0] : LOOP_Z[1];
      for (let k = 0; k < TRAYS_PER_LOOP; k++) {
        sampleLoop(
          MathUtils.euclideanModulo(start + (k / TRAYS_PER_LOOP) * LOOP_LENGTH, LOOP_LENGTH),
          sample,
        );
        const owner = owners[loop] === SHARED ? sharers[k % sharers.length]! : owners[loop]!;
        const target = beds[owner]!.instanceMatrix.array;
        const o = filled[owner]!++ * 16;
        target[o + 12] = sample.x;
        target[o + 13] = y;
        target[o + 14] = z + sample.z;
      }
    }
    beds.forEach((trays, i) => {
      trays.count = filled[i]!;
      trays.instanceMatrix.needsUpdate = true;
    });
  };

  const poseMist = (strength: number): void => {
    mist.visible = strength > 1e-3;
    if (!mist.visible) return;
    const target = mist.instanceMatrix.array;
    for (let i = 0; i < PUFFS; i++) {
      const life = (cycleWork * PUFF_RATE + (puffs[i * 4] ?? 0)) % 1;
      const size = (puffs[i * 4 + 3] ?? 0) * strength * Math.sin(Math.PI * life);
      const o = i * 16;
      target[o] = size;
      target[o + 5] = size;
      target[o + 10] = size;
      target[o + 12] = gantry.position.x + (puffs[i * 4 + 1] ?? 0) * life;
      target[o + 13] = (i % 2 === 0 ? 1 : -1) * (0.036 + 0.19 * life);
      target[o + 14] = head.position.z + (puffs[i * 4 + 2] ?? 0) * life - 0.02 * life * life;
    }
    mist.instanceMatrix.needsUpdate = true;
  };

  /** One stop: the head sweeps the tiers while misting, the mist clears, then the gantry moves on. */
  const pose = (reduced: boolean): void => {
    const cycle = cycleWork / STOP_SECONDS;
    const stop = Math.floor(cycle);
    const u = cycle - stop;
    const leg = stop % LEGS;
    const here = stationX(leg);
    const next = stationX((leg + 1) % LEGS);
    const reach = MathUtils.smoothstep(docking, 0, 1);
    const swept = MathUtils.smoothstep(u, 0.06, 0.58);
    const track = here + (next - here) * MathUtils.smootherstep(u, 0.64, 1);
    gantry.position.x = DOCK_X + reach * (track - DOCK_X);
    head.position.z = HEAD_LOW + reach * (HEAD_HIGH - HEAD_LOW) * (leg % 2 === 0 ? swept : 1 - swept);
    // Shimmer is 4 % at about 0.3 Hz: far below any flashing threshold.
    const shimmer = reduced ? 1 : 0.96 + 0.04 * Math.sin(trayWork * 1.7);
    for (const { owner, glow } of lamps) glow.emissiveIntensity = LAMP_IDLE + LAMP_RANGE * level * paceOf(owner) * shimmer;
    const spray = MathUtils.smoothstep(u, 0.05, 0.14) * (1 - MathUtils.smoothstep(u, 0.52, 0.64));
    poseMist(reduced ? 0 : spray * MathUtils.smoothstep(docking, 0.6, 0.95) * (0.6 + 0.4 * level));
    poseTrays();
  };

  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const valid = Number.isFinite(seconds);
    const now = valid ? MathUtils.clamp(seconds, 0, MAX_CLOCK) : clock;
    const target = Number.isFinite(activity) ? MathUtils.clamp(activity, 0, 1) : 0;
    const dockTarget = target > 0 ? 1 : 0;
    if (reduced || !started) {
      // A first frame adopts the shared clock; reduced motion changes state in one cut, without easing.
      pace = working.map(Number);
      if (!reduced) {
        trayWork = cycleWork = now * target;
        for (let loop = 0; loop < LOOPS; loop++) loopWork[loop] = trayWork * paceOf(owners[loop]!);
      }
      level = target;
      docking = dockTarget;
    } else if (now > clock) {
      // Closed-form integration of the easing: the result does not depend on the frame rate.
      const elapsed = now - clock;
      const levelDecay = Math.exp(-elapsed / LEVEL_SETTLE);
      const work = target * elapsed + (level - target) * LEVEL_SETTLE * (1 - levelDecay);
      trayWork += work;
      cycleWork += work;
      const before = owners.map(paceOf);
      pace = pace.map((share, i) => {
        const goal = Number(working[i]);
        const next = goal + (share - goal) * levelDecay;
        return Math.abs(next - goal) < 1e-4 ? goal : next;
      });
      for (let loop = 0; loop < LOOPS; loop++) loopWork[loop]! += (work * (before[loop]! + paceOf(owners[loop]!))) / 2;
      level = target + (level - target) * levelDecay;
      docking = dockTarget + (docking - dockTarget) * Math.exp(-elapsed / DOCK_SETTLE);
      if (Math.abs(level - target) < 1e-4) level = target;
      if (Math.abs(docking - dockTarget) < 1e-3) docking = dockTarget;
    }
    // Once docked the cycle phase is invisible, so rewind it: the next shift leaves from the dock.
    if (docking === 0) cycleWork = 0;
    clock = now;
    started ||= valid;
    pose(reduced);
  };

  const serve = (next: readonly Crop[]): void => {
    working = foods.map((food) => next.find((crop) => crop.food === food)?.works ?? false);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const resource of owned) resource.dispose();
    owned.length = 0;
  };

  pose(true);
  return { group, tick, serve, dispose };
}
