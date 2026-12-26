/** @spec docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
/**
 * Prism vault: a transport vault cradling an exposed mineral cluster on an antigravity
 * surveying platform. Real geometry, PBR materials, no textures, no DOM.
 *
 * LOCAL AXES (units are those of the parent group)
 *   +Y up, ground at Y = 0; +Z is the front (gauge and variant bars); +X is the viewer's right.
 *   Envelope for every accepted input: |X| <= .58, |Z| <= .47, 0 <= Y <= 1.29.
 *
 * INTEGRATION
 *   const vault = prismVault(seed, 'cold');
 *   parent.add(vault.group);
 *   vault.tick(clockSeconds, stock / capacity, workload, prefersReducedMotion);
 *   vault.dispose();
 *   The host owns the camera, lights, environment map, tone mapping and shadows. Metals and
 *   fracture faces need an environment map or several lights to read properly. Shadow casting
 *   is off by default because it would add one draw call per mesh and per shadow map.
 *
 * STATUS INPUTS
 *   seconds   Absolute time. The pose is a pure function of the arguments, so seeking, repeating
 *             or skipping frames is safe. The motion loops every PRISM_VAULT_LOOP_SECONDS.
 *   fill      0..1. Whole crystals loaded, jaw grip, cradle sag, gauge needle.
 *   activity  0..1. Hover height, probe extension, lamps, and the amplitude of every oscillation.
 *             Amplitude rather than frequency, so changing it never makes a phase jump.
 *   reduced   Freezes everything that depends on time; fill and activity still set the pose.
 *   NaN reads as 0, out-of-range values are clamped, a non-finite time reads as 0.
 *
 * READING WITHOUT COLOUR
 *   Each variant has its own crystal habit and its own number of raised bars on the front plate
 *   (hot 1, cold 2, temperate 3, nox 4). The needle gives the fill level.
 *
 * OWNERSHIP
 *   The vault owns every geometry and material it creates. dispose() releases only those, detaches
 *   the group from its parent, and may be called repeatedly. Objects added by the host are untouched.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';

export type PrismVariant = 'hot' | 'cold' | 'temperate' | 'nox';

export interface PrismVault {
  readonly group: Group;
  tick(seconds: number, fill: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Guaranteed envelope, in units local to the parent group. */
export const PRISM_VAULT_BOUNDS = { x: 0.58, z: 0.47, height: 1.29 } as const;

/** Mesh count at full load; an empty vault draws fewer. */
export const PRISM_VAULT_DRAW_CALLS = 16;

/** Every oscillator is a whole harmonic of this period, so the loop closes exactly. */
export const PRISM_VAULT_LOOP_SECONDS = 24;

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

// Gantry: an arch swinging on two side trunnions, with the sensor trolley riding on it.
const PIVOT_Y = 0.62;
const ARCH_RADIUS = 0.5;
const ARCH_REST = -0.1;
const ARCH_SWING = 0.28;
const TROLLEY_REST = -0.22;
const TROLLEY_SWING = 0.48;
const PROBE_TRAVEL = 0.018;

// Crystals stay inside this sphere around the pivot; the extended probe stops at .414.
const CLUSTER_REACH = 0.385;
const CLUSTER_ROOT_Y = 0.42;

// Hover. LIFT exceeds BOB plus the tilt of the skids, so nothing goes below the ground.
const LIFT = 0.046;
const BOB = 0.007;
const PITCH = 0.005;
const ROLL = 0.004;
const VANE_SWING = 0.9;

// Restraint. Radii are those of the inner face of the pads.
const JAW_ANGLES = [Math.PI / 3, Math.PI, (Math.PI * 5) / 3] as const;
const JAW_CLOSED = 0.224;
const JAW_OPEN = 0.262;
const JAW_CLOSED_AT_FILL = 0.12;
const ROCK_GRIP_RADIUS = 0.222;
const CRADLE_SAG = 0.012;

const NEEDLE_SWING = 2.2;
const DIAL_X = -0.085;
const DIAL_Y = 0.165;

interface PodPlacement {
  readonly x: number;
  readonly z: number;
  readonly turn: 1 | -1;
}

const POD_Y = 0.12;
const PODS: readonly PodPlacement[] = [
  { x: -0.41, z: 0.3, turn: 1 },
  { x: 0.41, z: 0.3, turn: -1 },
  { x: -0.41, z: -0.3, turn: -1 },
  { x: 0.41, z: -0.3, turn: 1 },
];

type Range = readonly [min: number, max: number];

interface Recipe {
  /** Raised bars on the front plate. */
  readonly bars: number;
  readonly count: number;
  /** Largest lean away from vertical, in radians. */
  readonly polar: number;
  /** Radius of the disc on which the crystals take root. */
  readonly spread: number;
  readonly sides: Range;
  readonly radius: Range;
  /** Share of the available length used by a crystal. */
  readonly reach: Range;
  /** How much shorter the outer crystals are. */
  readonly falloff: number;
  /** Radius at the shoulder relative to the root. */
  readonly taper: number;
  /** Where the prism ends and its termination begins. */
  readonly shoulder: number;
  readonly twist: number;
  readonly bend: number;
  readonly sections: number;
  readonly termination: 'point' | 'chisel';
  /** Probability of a snapped tip, and the length left when it happens. */
  readonly snapped: number;
  readonly snapLength: number;
  readonly chips: number;
  readonly grains: number;
  readonly deep: number;
  readonly light: number;
  readonly fracture: number;
  readonly inclusion: number;
  readonly rock: number;
  readonly accent: number;
  readonly liner: number;
  readonly roughness: number;
  readonly fractureRoughness: number;
}

const RECIPES: Readonly<Record<PrismVariant, Recipe>> = {
  // Stubby basalt columns, all snapped at stepped heights.
  hot: {
    bars: 1,
    count: 14,
    polar: 0.42,
    spread: 0.115,
    sides: [5, 6],
    radius: [0.052, 0.07],
    reach: [0.52, 0.92],
    falloff: 0.35,
    taper: 0.9,
    shoulder: 0.9,
    twist: 0,
    bend: 0,
    sections: 5,
    termination: 'chisel',
    snapped: 1,
    snapLength: 1,
    chips: 0.12,
    grains: 0.16,
    deep: 0x5a1c12,
    light: 0xc8461c,
    fracture: 0xf0812e,
    inclusion: 0x1e1a19,
    rock: 0x3a2a27,
    accent: 0xb5512a,
    liner: 0x1b1d1f,
    roughness: 0.56,
    fractureRoughness: 0.14,
  },
  // A hemispherical burst of thin needles.
  cold: {
    bars: 2,
    count: 46,
    polar: 1.15,
    spread: 0.03,
    sides: [5, 6],
    radius: [0.009, 0.019],
    reach: [0.8, 1],
    falloff: 0,
    taper: 0.62,
    shoulder: 0.7,
    twist: 0,
    bend: 0,
    sections: 4,
    termination: 'point',
    snapped: 0.16,
    snapLength: 0.74,
    chips: 0.05,
    grains: 0.03,
    deep: 0x5f9dbb,
    light: 0xd3ecf4,
    fracture: 0xeaf6fa,
    inclusion: 0x42606e,
    rock: 0x56626a,
    accent: 0x5f97b3,
    liner: 0x1b1d1f,
    roughness: 0.18,
    fractureRoughness: 0.07,
  },
  // Upright stout prisms with roof-shaped tops.
  temperate: {
    bars: 3,
    count: 15,
    polar: 0.62,
    spread: 0.085,
    sides: [4, 6],
    radius: [0.036, 0.056],
    reach: [0.7, 0.98],
    falloff: 0.4,
    taper: 0.94,
    shoulder: 0.87,
    twist: 0,
    bend: 0,
    sections: 5,
    termination: 'chisel',
    snapped: 0.2,
    snapLength: 0.74,
    chips: 0.08,
    grains: 0.12,
    deep: 0x1f5a41,
    light: 0x6fb58c,
    fracture: 0xa9d8b7,
    inclusion: 0x23302a,
    rock: 0x565a4c,
    accent: 0x4b8a68,
    liner: 0x1b1d1f,
    roughness: 0.32,
    fractureRoughness: 0.1,
  },
  // Twisted three- and four-sided blades curving upwards. The liner is lighter for contrast.
  nox: {
    bars: 4,
    count: 12,
    polar: 0.9,
    spread: 0.06,
    sides: [3, 4],
    radius: [0.034, 0.052],
    reach: [0.68, 1],
    falloff: 0.08,
    taper: 0.6,
    shoulder: 0.78,
    twist: 1.9,
    bend: 0.3,
    sections: 8,
    termination: 'point',
    snapped: 0.18,
    snapLength: 0.74,
    chips: 0.1,
    grains: 0.08,
    deep: 0x2a1840,
    light: 0x7b4fae,
    fracture: 0xb08be0,
    inclusion: 0x8d7a4a,
    rock: 0x2b2930,
    accent: 0x6b4a93,
    liner: 0x6c6f70,
    roughness: 0.22,
    fractureRoughness: 0.08,
  },
};

const PAINT = 0x8a8c84;
const PAINT_DARK = 0x4a4f52;
const SAFETY = 0xb98a2c;
const STEEL = 0x9a9c9c;
const GUNMETAL = 0x5d6163;
const EXPOSED = 0xb9bab6;
const RUBBER = 0x1d1e1f;

// ---------------------------------------------------------------------------------------------
// Scalar helpers
// ---------------------------------------------------------------------------------------------

/** Clamps to 0..1; NaN fails the comparison and reads as 0. */
function clamp01(value: number): number {
  return value > 0 ? (value < 1 ? value : 1) : 0;
}

function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

/** Position in the loop, in radians. Wrapping first keeps precision for very large times. */
function loopPhase(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  const period = PRISM_VAULT_LOOP_SECONDS;
  return ((((seconds % period) + period) % period) / period) * TAU;
}

function item<T>(list: ArrayLike<T>, index: number): T {
  const value = list[index];
  if (value === undefined) throw new RangeError(`prismVault: missing element ${index}`);
  return value;
}

type Random = () => number;

function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Noise = (x: number, y: number, z: number) => number;

/** Seeded trilinear value noise in 0..1, used only while building. */
function createNoise(seed: number): Noise {
  const lattice = (x: number, y: number, z: number): number => {
    let h = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  return (x, y, z) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = smoothstep(x - ix);
    const fy = smoothstep(y - iy);
    const fz = smoothstep(z - iz);
    const row = (dy: number, dz: number): number =>
      mix(lattice(ix, iy + dy, iz + dz), lattice(ix + 1, iy + dy, iz + dz), fx);
    return mix(mix(row(0, 0), row(1, 0), fy), mix(row(0, 1), row(1, 1), fy), fz);
  };
}

// ---------------------------------------------------------------------------------------------
// Solid builder: merges primitives into one non-indexed, vertex-coloured geometry
// ---------------------------------------------------------------------------------------------

/** Writes the albedo of a point; `edge` is 1 on chamfers, where the finish wears first. */
type Finish = (point: Vector3, edge: number, out: Color) => void;
type ProfilePoint = readonly [radius: number, y: number];

const UNIT = new Vector3(1, 1, 1);
const UP = new Vector3(0, 1, 0);

class SolidBuffer {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly matrix = new Matrix4();
  private readonly quaternion = new Quaternion();
  private readonly euler = new Euler();
  private readonly origin = new Vector3();
  private readonly point = new Vector3();
  private readonly normal = new Vector3();
  private readonly sideA = new Vector3();
  private readonly sideB = new Vector3();
  private readonly face = new Vector3();
  private readonly color = new Color();
  private finish: Finish;

  constructor(finish: Finish) {
    this.finish = finish;
  }

  get vertexCount(): number {
    return this.positions.length / 3;
  }

  coat(finish: Finish): this {
    this.finish = finish;
    return this;
  }

  place(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    this.quaternion.setFromEuler(this.euler.set(rx, ry, rz));
    this.matrix.compose(this.origin.set(x, y, z), this.quaternion, UNIT);
    return this;
  }

  /** Places at a radius around Y, with local +Z pointing outwards. */
  placeRadial(angle: number, radius: number, y: number): this {
    return this.place(Math.sin(angle) * radius, y, Math.cos(angle) * radius, 0, angle, 0);
  }

  /** Flat triangle, wound so that its normal agrees with `outward`. Degenerate ones are dropped. */
  tri(a: Vector3, b: Vector3, c: Vector3, outward: Vector3, edge = 0): void {
    this.sideA.subVectors(b, a);
    this.sideB.subVectors(c, a);
    this.face.crossVectors(this.sideA, this.sideB);
    if (this.face.lengthSq() < 1e-16) return;
    const flip = this.face.dot(outward) < 0;
    this.face.normalize();
    if (flip) this.face.negate();
    this.push(a, this.face, edge);
    this.push(flip ? c : b, this.face, edge);
    this.push(flip ? b : c, this.face, edge);
  }

  /** Chamfered box centred on the current placement; faces are gridded to carry wear. */
  box(width: number, height: number, depth: number, bevel = 0.004, cell = 0.06): this {
    const half = [width / 2, height / 2, depth / 2] as const;
    const cut = Math.min(bevel, half[0] * 0.8, half[1] * 0.8, half[2] * 0.8);
    const flat = [half[0] - cut, half[1] - cut, half[2] - cut] as const;
    const steps = (axis: number): number => Math.max(1, Math.ceil((2 * item(flat, axis)) / cell));
    const corner = (a: number, va: number, b: number, vb: number, c: number, vc: number): Vector3 =>
      new Vector3().setComponent(a, va).setComponent(b, vb).setComponent(c, vc);

    for (let a = 0; a < 3; a += 1) {
      const b = (a + 1) % 3;
      const c = (a + 2) % 3;
      const fb = item(flat, b);
      const fc = item(flat, c);
      const nb = steps(b);
      const nc = steps(c);
      for (const sa of [-1, 1]) {
        const top = sa * item(half, a);
        const outward = new Vector3().setComponent(a, sa);
        for (let i = 0; i < nb; i += 1) {
          for (let j = 0; j < nc; j += 1) {
            const b0 = mix(-fb, fb, i / nb);
            const b1 = mix(-fb, fb, (i + 1) / nb);
            const c0 = mix(-fc, fc, j / nc);
            const c1 = mix(-fc, fc, (j + 1) / nc);
            const p00 = corner(a, top, b, b0, c, c0);
            const p11 = corner(a, top, b, b1, c, c1);
            this.tri(p00, corner(a, top, b, b1, c, c0), p11, outward);
            this.tri(p00, p11, corner(a, top, b, b0, c, c1), outward);
          }
        }
        for (const sb of [-1, 1]) {
          const slope = new Vector3().setComponent(a, sa).setComponent(b, sb);
          const side = sb * item(half, b);
          for (let j = 0; j < nc; j += 1) {
            const c0 = mix(-fc, fc, j / nc);
            const c1 = mix(-fc, fc, (j + 1) / nc);
            const p0 = corner(a, top, b, sb * fb, c, c0);
            const p1 = corner(a, top, b, sb * fb, c, c1);
            const q0 = corner(a, sa * item(flat, a), b, side, c, c0);
            const q1 = corner(a, sa * item(flat, a), b, side, c, c1);
            this.tri(p0, p1, q0, slope, 1);
            this.tri(q0, p1, q1, slope, 1);
          }
        }
      }
    }
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          this.tri(
            new Vector3(sx * half[0], sy * flat[1], sz * flat[2]),
            new Vector3(sx * flat[0], sy * half[1], sz * flat[2]),
            new Vector3(sx * flat[0], sy * flat[1], sz * half[2]),
            new Vector3(sx, sy, sz),
            1,
          );
        }
      }
    }
    return this;
  }

  /**
   * Revolves a profile around local Y; angle 0 is +Z. The profile runs counter-clockwise in the
   * (radius, y) plane. Partial sweeps are capped, which requires a convex closed profile.
   */
  turned(
    profile: readonly ProfilePoint[],
    segments: number,
    start = 0,
    sweep = TAU,
    smooth = true,
  ): this {
    const at = ([radius, y]: ProfilePoint, angle: number): Vector3 =>
      new Vector3(Math.sin(angle) * radius, y, Math.cos(angle) * radius);

    for (let j = 0; j + 1 < profile.length; j += 1) {
      const p = item(profile, j);
      const q = item(profile, j + 1);
      const dr = q[0] - p[0];
      const dy = q[1] - p[1];
      const span = Math.hypot(dr, dy);
      if (span < 1e-9) continue;
      const nr = dy / span;
      const ny = -dr / span;
      const edge = Math.abs(nr) > 0.1 && Math.abs(ny) > 0.1 ? 1 : 0;
      const normalAt = (angle: number): Vector3 =>
        new Vector3(Math.sin(angle) * nr, ny, Math.cos(angle) * nr);
      for (let i = 0; i < segments; i += 1) {
        const a0 = start + (sweep * i) / segments;
        const a1 = start + (sweep * (i + 1)) / segments;
        const a = at(p, a0);
        const b = at(p, a1);
        const c = at(q, a1);
        const d = at(q, a0);
        if (!smooth) {
          const outward = normalAt((a0 + a1) / 2);
          this.tri(a, b, d, outward, edge);
          this.tri(c, d, b, outward, edge);
          continue;
        }
        const n0 = normalAt(a0);
        const n1 = normalAt(a1);
        if (p[0] > 1e-9) {
          this.push(a, n0, edge);
          this.push(b, n1, edge);
          this.push(d, n0, edge);
        }
        if (q[0] > 1e-9) {
          this.push(c, n1, edge);
          this.push(d, n0, edge);
          this.push(b, n1, edge);
        }
      }
    }

    if (sweep < TAU - 1e-6) {
      for (const end of [0, 1]) {
        const angle = start + sweep * end;
        const sign = end === 0 ? -1 : 1;
        const outward = new Vector3(Math.cos(angle) * sign, 0, -Math.sin(angle) * sign);
        const hub = at(item(profile, 0), angle);
        for (let j = 1; j + 1 < profile.length; j += 1) {
          this.tri(hub, at(item(profile, j), angle), at(item(profile, j + 1), angle), outward, 1);
        }
      }
    }
    return this;
  }

  cylinder(
    radius: number,
    y0: number,
    y1: number,
    bevel = 0.002,
    segments = 20,
    smooth = true,
    start = 0,
  ): this {
    const profile: ProfilePoint[] = [
      [0, y0],
      [radius - bevel, y0],
      [radius, y0 + bevel],
      [radius, y1 - bevel],
      [radius - bevel, y1],
      [0, y1],
    ];
    return this.turned(profile, segments, start, TAU, smooth);
  }

  /** Round bar between two points. Sets its own placement. */
  rod(from: Vector3, to: Vector3, radius: number, segments = 10): this {
    const direction = new Vector3().subVectors(to, from);
    const length = direction.length();
    this.quaternion.setFromUnitVectors(UP, direction.normalize());
    this.matrix.compose(from, this.quaternion, UNIT);
    return this.cylinder(radius, 0, length, radius * 0.2, segments);
  }

  /** Hexagonal bolt head rising along local Y. */
  bolt(radius = 0.007, rise = 0.005): this {
    return this.cylinder(radius, 0, rise, 0.0012, 6, false);
  }

  toGeometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 3));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private push(position: Vector3, normal: Vector3, edge: number): void {
    const p = this.point.copy(position).applyMatrix4(this.matrix);
    const n = this.normal.copy(normal).transformDirection(this.matrix);
    this.finish(p, edge, this.color);
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.colors.push(this.color.r, this.color.g, this.color.b);
  }
}

/** Closed ring section with chamfered outer corners; `steps` subdivides the walls for wear. */
function ringProfile(
  inner: number,
  outer: number,
  y0: number,
  y1: number,
  bevel: number,
  steps = 1,
): ProfilePoint[] {
  const profile: ProfilePoint[] = [[inner, y0], [outer - bevel, y0]];
  for (let i = 0; i <= steps; i += 1) {
    profile.push([outer, mix(y0 + bevel, y1 - bevel, i / steps)]);
  }
  profile.push([outer - bevel, y1], [inner + bevel, y1]);
  for (let i = 0; i <= steps; i += 1) {
    profile.push([inner, mix(y1 - bevel, y0, i / steps)]);
  }
  return profile;
}

/** Coated surface: broad tonal drift, grime near the ground, contact scuffs on edges and faces. */
function worn(base: number, exposed: number, noise: Noise, wear: number): Finish {
  const coat = new Color(base);
  const bare = new Color(exposed);
  return (p, edge, out) => {
    const broad = noise(p.x * 7, p.y * 7, p.z * 7);
    const fine = noise(p.x * 43 + 11, p.y * 43, p.z * 43);
    const grime = 0.78 + 0.22 * smoothstep(p.y / 0.3);
    out.copy(coat).multiplyScalar((0.84 + 0.26 * broad) * grime);
    const rub = edge > 0 ? clamp01(fine * 1.7 - 0.45) : clamp01((fine - 0.74) * 2.4);
    out.lerp(bare, rub * wear);
  };
}

// ---------------------------------------------------------------------------------------------
// Minerals
// ---------------------------------------------------------------------------------------------

const PIVOT = new Vector3(0, PIVOT_Y, 0);
const CLUSTER_ROOT = new Vector3(0, CLUSTER_ROOT_Y, 0);

/** Pulls a point back into the sphere the sensor never enters. */
function confine(point: Vector3): Vector3 {
  const distance = point.distanceTo(PIVOT);
  if (distance > CLUSTER_REACH) point.sub(PIVOT).multiplyScalar(CLUSTER_REACH / distance).add(PIVOT);
  return point;
}

/** Distance from an inner point to that sphere along a unit direction. */
function reachAlong(from: Vector3, direction: Vector3): number {
  const offset = new Vector3().subVectors(from, PIVOT);
  const b = offset.dot(direction);
  const c = offset.lengthSq() - CLUSTER_REACH * CLUSTER_REACH;
  return -b + Math.sqrt(Math.max(0, b * b - c));
}

interface MineralBuffers {
  readonly body: SolidBuffer;
  readonly breaks: SolidBuffer;
  readonly grains: SolidBuffer;
}

/** Small foreign crystal half sunk into a face. */
function embedGrain(
  buffer: SolidBuffer,
  centre: Vector3,
  along: Vector3,
  outward: Vector3,
  size: number,
): void {
  const normal = outward.clone().normalize();
  const tangent = new Vector3().crossVectors(along, normal).normalize();
  const tip = (direction: Vector3, amount: number): Vector3 =>
    confine(centre.clone().addScaledVector(direction, amount));
  for (const sa of [-1, 1]) {
    for (const sb of [-1, 1]) {
      for (const sc of [-1, 1]) {
        const facing = new Vector3()
          .addScaledVector(along, sa)
          .addScaledVector(tangent, sb)
          .addScaledVector(normal, sc);
        buffer.tri(
          tip(along, sa * size),
          tip(tangent, sb * size * 0.7),
          tip(normal, sc * size * 0.5),
          facing,
        );
      }
    }
  }
}

/** Grows one whole crystal. Low indices stand at the centre, high ones lean outwards. */
function growCrystal(index: number, recipe: Recipe, random: Random, out: MineralBuffers): void {
  const ring = Math.sqrt(index / Math.max(1, recipe.count - 1));
  const azimuth = index * GOLDEN_ANGLE + (random() - 0.5) * 0.5;
  const polar = recipe.polar * ring + (random() - 0.5) * 0.08;
  const axis = new Vector3(
    Math.sin(polar) * Math.sin(azimuth),
    Math.cos(polar),
    Math.sin(polar) * Math.cos(azimuth),
  );
  const root = new Vector3(
    Math.sin(azimuth) * recipe.spread * ring,
    CLUSTER_ROOT_Y,
    Math.cos(azimuth) * recipe.spread * ring,
  );
  const u = new Vector3().crossVectors(axis, new Vector3(0, 0, 1)).normalize();
  const v = new Vector3().crossVectors(axis, u);

  const radius = mix(recipe.radius[0], recipe.radius[1], random()) * (1 - 0.25 * ring);
  const snapped = random() < recipe.snapped;
  const length =
    (reachAlong(root, axis) - radius * 0.6) *
    mix(recipe.reach[0], recipe.reach[1], random()) *
    (1 - recipe.falloff * ring) *
    (1 - recipe.bend * 0.35) *
    (snapped ? recipe.snapLength : 1);

  // Leaning blades curve back towards the vertical, which also keeps them clear of the jaws.
  const bendAngle = random() * TAU;
  const bendDirection = new Vector3()
    .addScaledVector(u, Math.cos(bendAngle))
    .addScaledVector(v, Math.sin(bendAngle))
    .addScaledVector(new Vector3().copy(UP).addScaledVector(axis, -axis.y), 2)
    .normalize();
  const centreAt = (t: number): Vector3 =>
    root
      .clone()
      .addScaledVector(axis, length * t)
      .addScaledVector(bendDirection, length * recipe.bend * t * t);

  const sides = recipe.sides[0] + Math.floor(random() * (recipe.sides[1] - recipe.sides[0] + 1));
  const facing = random() * TAU;
  const corners = Array.from({ length: sides }, (_, k) => ({
    angle: facing + ((k + (random() - 0.5) * 0.32) / sides) * TAU,
    girth: 0.86 + random() * 0.28,
  }));

  const end = snapped ? 1 : recipe.shoulder;
  const tilt = 0.2 + random() * 0.3;
  const tiltAngle = random() * TAU;
  const centres: Vector3[] = [];
  const rings: Vector3[][] = [];
  for (let s = 0; s <= recipe.sections; s += 1) {
    const share = s / recipe.sections;
    const centre = centreAt(share * end);
    const girth = radius * mix(1, recipe.taper, share) * (1 + (random() - 0.5) * 0.06);
    const oblique = snapped && s === recipe.sections;
    centres.push(centre);
    rings.push(
      corners.map((corner) => {
        const angle = corner.angle + recipe.twist * share;
        const point = centre
          .clone()
          .addScaledVector(u, Math.cos(angle) * corner.girth * girth)
          .addScaledVector(v, Math.sin(angle) * corner.girth * girth);
        if (oblique) point.addScaledVector(axis, -girth * tilt * (1 + Math.cos(angle - tiltAngle)));
        return confine(point);
      }),
    );
  }

  const firstRing = item(rings, 0);
  const down = axis.clone().negate();
  for (let k = 1; k + 1 < sides; k += 1) {
    out.body.tri(item(firstRing, 0), item(firstRing, k), item(firstRing, k + 1), down);
  }

  for (let s = 0; s < recipe.sections; s += 1) {
    const lower = item(rings, s);
    const upper = item(rings, s + 1);
    const interior = item(centres, s).clone().lerp(item(centres, s + 1), 0.5);
    for (let k = 0; k < sides; k += 1) {
      const next = (k + 1) % sides;
      const a = item(lower, k);
      const b = item(lower, next);
      const c = item(upper, next);
      const d = item(upper, k);
      const centroid = a.clone().add(b).add(c).add(d).multiplyScalar(0.25);
      const outward = centroid.clone().sub(interior);
      // Every third crystal carries at least one spall and one inclusion, whatever the seed.
      const mustChip = index % 3 === 0 && s === 1 && k === index % sides;
      const mustHold = index % 3 === 0 && s === 2 && k === (index + 1) % sides;
      if (mustChip || (!mustHold && s > 0 && random() < recipe.chips)) {
        // The spall shares its rim with the neighbouring faces, so the crystal stays closed.
        const hollow = centroid.clone().lerp(interior, 0.2);
        out.breaks.tri(a, b, hollow, outward);
        out.breaks.tri(b, c, hollow, outward);
        out.breaks.tri(c, d, hollow, outward);
        out.breaks.tri(d, a, hollow, outward);
        continue;
      }
      out.body.tri(a, b, c, outward);
      out.body.tri(a, c, d, outward);
      if (mustHold || (s > 0 && random() < recipe.grains)) {
        const size = Math.min(0.009, radius * 0.3) * (0.7 + random() * 0.5);
        embedGrain(out.grains, centroid, axis, outward, size);
      }
    }
  }

  const rim = item(rings, recipe.sections);
  const rimCentre = item(centres, recipe.sections);
  if (snapped) {
    // Conchoidal break: a dished surface inside the oblique rim.
    const middle = rim
      .reduce((sum, point) => sum.add(point), new Vector3())
      .multiplyScalar(1 / sides);
    const bowl = rim.map((point) =>
      point
        .clone()
        .lerp(middle, 0.45)
        .addScaledVector(axis, -radius * (0.06 + random() * 0.12)),
    );
    const pit = middle.clone().addScaledVector(axis, -radius * 0.2);
    for (let k = 0; k < sides; k += 1) {
      const next = (k + 1) % sides;
      out.breaks.tri(item(rim, k), item(rim, next), item(bowl, next), axis);
      out.breaks.tri(item(rim, k), item(bowl, next), item(bowl, k), axis);
      out.breaks.tri(item(bowl, k), item(bowl, next), pit, axis);
    }
    return;
  }

  const summit = centreAt(1);
  const core = rimCentre.clone().lerp(summit, 0.25);
  const cap = (a: Vector3, b: Vector3, c: Vector3, target: SolidBuffer): void => {
    const outward = a.clone().add(b).add(c).multiplyScalar(1 / 3).sub(core);
    target.tri(a, b, c, outward);
  };
  if (recipe.termination === 'point') {
    const apex = confine(summit.addScaledVector(u, (random() - 0.5) * radius * 0.5));
    for (let k = 0; k < sides; k += 1) {
      cap(item(rim, k), item(rim, (k + 1) % sides), apex, out.body);
    }
    return;
  }

  // Chisel: each rim corner joins the nearer end of a short ridge.
  const ridge = new Vector3()
    .addScaledVector(u, Math.cos(facing))
    .addScaledVector(v, Math.sin(facing));
  const near = confine(summit.clone().addScaledVector(ridge, radius * 0.5));
  const far = confine(summit.clone().addScaledVector(ridge, -radius * 0.5));
  const ridgeEnd = (point: Vector3): Vector3 =>
    point.clone().sub(rimCentre).dot(ridge) > 0 ? near : far;
  for (let k = 0; k < sides; k += 1) {
    const a = item(rim, k);
    const b = item(rim, (k + 1) % sides);
    const endA = ridgeEnd(a);
    const endB = ridgeEnd(b);
    const target = random() < 0.35 ? out.breaks : out.body;
    cap(a, b, endA, target);
    if (endA !== endB) cap(b, endB, endA, target);
  }
}

interface Minerals {
  readonly body: BufferGeometry;
  readonly breaks: BufferGeometry;
  readonly grains: BufferGeometry;
  /** Vertices to draw for n loaded crystals, for n = 0..count. */
  readonly bodyCuts: Uint32Array;
  readonly breakCuts: Uint32Array;
  readonly grainCuts: Uint32Array;
}

function buildMinerals(recipe: Recipe, random: Random, noise: Noise): Minerals {
  const deep = new Color(recipe.deep);
  const light = new Color(recipe.light);
  const fracture = new Color(recipe.fracture);
  let tone = 1;

  const bodyFinish: Finish = (p, _edge, out) => {
    const height = p.distanceTo(CLUSTER_ROOT) / 0.56;
    const streak = noise(p.x * 30, p.y * 30, p.z * 30);
    const bruise = clamp01((noise(p.x * 61, p.y * 61 + 5, p.z * 61) - 0.72) * 2.6);
    out.copy(deep).lerp(light, clamp01(height * 0.85 + (streak - 0.5) * 0.35));
    out.multiplyScalar(tone).lerp(fracture, bruise * 0.5);
  };
  const breakFinish: Finish = (p, _edge, out) => {
    out.copy(fracture).multiplyScalar(0.78 + 0.22 * noise(p.x * 52, p.y * 52, p.z * 52));
  };

  const buffers: MineralBuffers = {
    body: new SolidBuffer(bodyFinish),
    breaks: new SolidBuffer(breakFinish),
    grains: new SolidBuffer(worn(recipe.inclusion, EXPOSED, noise, 0.25)),
  };
  const bodyCuts = new Uint32Array(recipe.count + 1);
  const breakCuts = new Uint32Array(recipe.count + 1);
  const grainCuts = new Uint32Array(recipe.count + 1);
  for (let i = 0; i < recipe.count; i += 1) {
    tone = 0.84 + random() * 0.16;
    growCrystal(i, recipe, random, buffers);
    bodyCuts[i + 1] = buffers.body.vertexCount;
    breakCuts[i + 1] = buffers.breaks.vertexCount;
    grainCuts[i + 1] = buffers.grains.vertexCount;
  }
  return {
    body: buffers.body.toGeometry(),
    breaks: buffers.breaks.toGeometry(),
    grains: buffers.grains.toGeometry(),
    bodyCuts,
    breakCuts,
    grainCuts,
  };
}

/** Host rock, with three shoulders of exact radius where the jaws bear. */
function buildRock(recipe: Recipe, noise: Noise): BufferGeometry {
  const base = new Color(recipe.rock);
  const vein = new Color(recipe.light);
  const buffer = new SolidBuffer((p, _edge, out) => {
    const broad = noise(p.x * 18, p.y * 18, p.z * 18);
    const speck = clamp01((noise(p.x * 70, p.y * 70, p.z * 70) - 0.7) * 2.2);
    out.copy(base).multiplyScalar(0.7 + 0.5 * broad).lerp(vein, speck * 0.45);
  });
  const segments = 18;
  const levels = 8;
  const centre = new Vector3(0, 0.415, 0);
  const pointAt = (level: number, segment: number): Vector3 => {
    const angle = ((segment % segments) / segments) * TAU;
    const latitude = (level / levels - 0.5) * Math.PI;
    const direction = new Vector3(Math.sin(angle), 0, Math.cos(angle));
    const gripped = JAW_ANGLES.some((jaw) => Math.abs(jaw - angle) < 0.1);
    const rough = noise(direction.x * 3 + 20, level * 0.9, direction.z * 3 + 20);
    const girth = gripped ? ROCK_GRIP_RADIUS : mix(0.175, ROCK_GRIP_RADIUS, rough);
    const radius = girth * Math.pow(Math.max(0, Math.cos(latitude)), 0.55);
    return direction.multiplyScalar(radius).setY(centre.y + 0.06 * Math.sin(latitude));
  };
  for (let level = 0; level < levels; level += 1) {
    for (let segment = 0; segment < segments; segment += 1) {
      const a = pointAt(level, segment);
      const b = pointAt(level, segment + 1);
      const c = pointAt(level + 1, segment + 1);
      const d = pointAt(level + 1, segment);
      const outward = a.clone().add(b).add(c).add(d).multiplyScalar(0.25).sub(centre);
      buffer.tri(a, b, c, outward);
      buffer.tri(a, c, d, outward);
    }
  }
  return buffer.toGeometry();
}

// ---------------------------------------------------------------------------------------------
// Vault
// ---------------------------------------------------------------------------------------------

interface VaultShell {
  readonly paint: BufferGeometry;
  readonly metal: BufferGeometry;
  readonly rubber: BufferGeometry;
  readonly lamps: BufferGeometry;
}

/** Everything bolted to the platform, merged by material. */
function buildShell(recipe: Recipe, noise: Noise): VaultShell {
  const coat = worn(PAINT, EXPOSED, noise, 0.85);
  const dark = worn(PAINT_DARK, EXPOSED, noise, 0.8);
  const accent = worn(recipe.accent, EXPOSED, noise, 0.7);
  const steel = worn(STEEL, EXPOSED, noise, 0.6);
  const gunmetal = worn(GUNMETAL, EXPOSED, noise, 0.7);
  const paint = new SolidBuffer(coat);
  const metal = new SolidBuffer(steel);
  const rubber = new SolidBuffer(worn(RUBBER, GUNMETAL, noise, 0.35));
  const lamps = new SolidBuffer(worn(0xb8b2a4, 0xb8b2a4, noise, 0));

  // Hull, front console, rear power cell.
  paint.place(0, 0.163, 0).box(0.62, 0.15, 0.72, 0.014, 0.045);
  paint.coat(dark).place(0, 0.165, 0.385).box(0.34, 0.13, 0.07, 0.008, 0.03);
  paint.place(0, 0.165, -0.38).box(0.3, 0.11, 0.05, 0.008, 0.04);

  // Octagonal tub with a closed floor, a flat facing the front.
  paint.coat(coat).place();
  paint.turned(ringProfile(0.36, 0.395, 0.234, 0.36, 0.008, 3), 8, Math.PI / 8, TAU, false);
  paint.coat(dark).cylinder(0.37, 0.232, 0.246, 0.002, 8, false, Math.PI / 8);

  // Vault wall: tall at the rear, stepping down to two cheeks that leave the front open.
  const rearStart = (125 * Math.PI) / 180;
  const rearSweep = (110 * Math.PI) / 180;
  const cheekSweep = (63 * Math.PI) / 180;
  const cheekStarts = [(62 * Math.PI) / 180, (235 * Math.PI) / 180] as const;
  paint.coat(coat).place();
  paint.turned(ringProfile(0.4, 0.425, 0.24, 0.78, 0.007, 10), 26, rearStart, rearSweep);
  for (const start of cheekStarts) {
    paint.coat(coat).turned(ringProfile(0.4, 0.425, 0.24, 0.5, 0.007, 5), 16, start, cheekSweep);
    paint
      .coat(accent)
      .turned(ringProfile(0.42, 0.4285, 0.425, 0.46, 0.001), 16, start + 0.03, cheekSweep - 0.06);
  }
  rubber.place().turned(ringProfile(0.36, 0.375, 0.3585, 0.3625, 0.001), 8, Math.PI / 8, TAU, false);
  rubber.coat(worn(recipe.liner, GUNMETAL, noise, 0.3));
  rubber.turned(ringProfile(0.394, 0.402, 0.4, 0.76, 0.0015, 6), 26, rearStart + 0.06, rearSweep - 0.12);
  rubber.coat(worn(RUBBER, GUNMETAL, noise, 0.35));
  for (const y of [0.33, 0.54, 0.7]) {
    metal
      .coat(gunmetal)
      .place()
      .turned(ringProfile(0.423, 0.436, y, y + 0.022, 0.003), 24, rearStart + 0.03, rearSweep - 0.06);
  }
  for (const angle of [Math.PI - 0.55, Math.PI + 0.55]) {
    metal.placeRadial(angle, 0.405, 0.25).box(0.06, 0.05, 0.05, 0.004);
  }
  metal.coat(steel);
  for (let i = 0; i < 8; i += 1) metal.placeRadial((i * Math.PI) / 4, 0.352, 0.36).bolt();

  for (const pod of PODS) {
    paint
      .coat(coat)
      .place(pod.x, 0, pod.z)
      .turned(ringProfile(0.088, 0.125, 0.075, 0.165, 0.008, 2), 30);
    rubber.place(pod.x, 0, pod.z).turned(ringProfile(0.12, 0.13, 0.102, 0.124, 0.003), 30);
    lamps.place(pod.x, 0, pod.z).turned(ringProfile(0.1, 0.108, 0.162, 0.168, 0.0015), 30);
    metal.coat(gunmetal);
    metal.place(pod.x, 0.085, pod.z).box(0.18, 0.011, 0.016, 0.002);
    metal.place(pod.x, 0.085, pod.z).box(0.016, 0.011, 0.18, 0.002);
  }

  for (const side of [-1, 1]) {
    // Skids: their underside is Y = 0 when the platform is parked.
    metal.coat(steel).place(side * 0.24, 0.014, 0).box(0.05, 0.028, 0.74, 0.006, 0.05);
    for (const z of [-0.24, 0.24]) metal.place(side * 0.24, 0.06, z).box(0.035, 0.07, 0.05, 0.004);

    // Trunnion towers.
    paint.coat(coat).place(side * 0.42, 0.16, 0).box(0.26, 0.06, 0.14, 0.008, 0.05);
    paint.coat(dark).place(side * 0.5, 0.39, 0).box(0.05, 0.44, 0.11, 0.008, 0.04);
    paint.coat(accent).place(side * 0.5, 0.5, 0).box(0.054, 0.03, 0.114, 0.003, 0.04);
    metal.coat(gunmetal).place(side * 0.51, PIVOT_Y, 0, 0, 0, -Math.PI / 2);
    metal.cylinder(0.052, -0.0375, 0.0375, 0.006, 28);
    metal.coat(steel);
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * TAU;
      metal
        .place(
          side * 0.5475,
          PIVOT_Y + Math.cos(angle) * 0.034,
          Math.sin(angle) * 0.034,
          0,
          0,
          (-side * Math.PI) / 2,
        )
        .bolt(0.006, 0.004);
    }
    rubber.rod(new Vector3(side * 0.5, 0.18, 0.062), new Vector3(side * 0.5, 0.58, 0.062), 0.007);
    for (const y of [0.26, 0.42]) metal.place(side * 0.5, y, 0.062).box(0.024, 0.01, 0.02, 0.002);

    // Cooling louvres between the pods and the outrigger.
    for (const z of [-0.12, 0.12]) {
      for (const y of [0.12, 0.145, 0.17]) {
        metal.coat(gunmetal).place(side * 0.312, y, z).box(0.008, 0.009, 0.07, 0.0015);
      }
    }
  }

  // Push bar.
  const barLeft = new Vector3(-0.14, 0.278, 0.4);
  const barRight = new Vector3(0.14, 0.278, 0.4);
  metal.coat(steel).rod(new Vector3(-0.14, 0.225, 0.4), barLeft, 0.008);
  metal.rod(new Vector3(0.14, 0.225, 0.4), barRight, 0.008);
  rubber.rod(new Vector3(-0.15, 0.278, 0.4), new Vector3(0.15, 0.278, 0.4), 0.01, 14);

  // Load gauge: dark face, steel bezel, nine graduations.
  const quarter = Math.PI / 2;
  rubber.place(DIAL_X, DIAL_Y, 0.416, quarter).cylinder(0.044, 0, 0.007, 0.001, 32);
  metal.place(DIAL_X, DIAL_Y, 0.416, quarter);
  metal.turned(ringProfile(0.042, 0.05, 0, 0.018, 0.002), 32);
  for (let i = 0; i < 9; i += 1) {
    const angle = mix(-NEEDLE_SWING, NEEDLE_SWING, i / 8);
    metal
      .place(DIAL_X + Math.sin(angle) * 0.036, DIAL_Y + Math.cos(angle) * 0.036, 0.4235, 0, 0, -angle)
      .box(i % 4 === 0 ? 0.004 : 0.002, 0.008, 0.002, 0.0004);
  }

  // Variant bars: a count, not only a colour.
  paint.coat(accent);
  for (let i = 0; i < recipe.bars; i += 1) {
    paint.place(0.02 + i * 0.032, 0.17, 0.422).box(0.016, 0.06, 0.016, 0.003);
  }
  lamps.place(0.068, 0.118, 0.421).box(0.11, 0.009, 0.007, 0.0015);
  metal.coat(steel);
  for (const x of [-0.155, 0.155]) {
    for (const y of [0.117, 0.213]) metal.place(x, y, 0.419, quarter).bolt(0.006, 0.005);
  }

  return {
    paint: paint.toGeometry(),
    metal: metal.toGeometry(),
    rubber: rubber.toGeometry(),
    lamps: lamps.toGeometry(),
  };
}

function buildRotor(noise: Noise): BufferGeometry {
  const buffer = new SolidBuffer(worn(STEEL, EXPOSED, noise, 0.6));
  buffer.place().cylinder(0.028, -0.02, 0.024, 0.004, 20);
  buffer.coat(worn(GUNMETAL, EXPOSED, noise, 0.6));
  buffer.turned(ringProfile(0.071, 0.081, -0.012, 0.012, 0.002), 30);
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * TAU;
    buffer.placeRadial(angle, 0.05, 0).box(i === 0 ? 0.02 : 0.009, 0.018, 0.05, 0.002);
  }
  return buffer.toGeometry();
}

/** Sprung tray with one radial slide per jaw. */
function buildCradle(noise: Noise): BufferGeometry {
  const steel = worn(STEEL, EXPOSED, noise, 0.6);
  const gunmetal = worn(GUNMETAL, EXPOSED, noise, 0.75);
  const buffer = new SolidBuffer(gunmetal);
  buffer.place().cylinder(0.3, 0.312, 0.352, 0.005, 40);
  for (const angle of JAW_ANGLES) {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    buffer.coat(steel).placeRadial(angle, 0.264, 0.354).box(0.045, 0.008, 0.108, 0.002);
    buffer.rod(
      new Vector3(sin * 0.23, 0.386, cos * 0.23),
      new Vector3(sin * 0.32, 0.386, cos * 0.32),
      0.006,
    );
    buffer.coat(gunmetal).placeRadial(angle, 0.322, 0.372).box(0.034, 0.044, 0.008, 0.002);
    buffer.coat(steel);
    buffer.rod(
      new Vector3(sin * 0.2, 0.26, cos * 0.2),
      new Vector3(sin * 0.2, 0.314, cos * 0.2),
      0.018,
      14,
    );
  }
  return buffer.toGeometry();
}

/** Jaw in its own frame: local Z = 0 is the bearing face, +Z points away from the rock. */
function buildJaw(noise: Noise): { arm: BufferGeometry; pad: BufferGeometry } {
  const arm = new SolidBuffer(worn(SAFETY, EXPOSED, noise, 0.9));
  arm.place(0, 0.41, 0.032).box(0.07, 0.105, 0.036, 0.006, 0.02);
  arm.coat(worn(GUNMETAL, EXPOSED, noise, 0.8));
  arm.place(0, 0.3655, 0.0275).box(0.09, 0.014, 0.055, 0.003, 0.03);
  arm.place(0, 0.4, 0.051).box(0.03, 0.05, 0.008, 0.002);
  const pad = new SolidBuffer(worn(RUBBER, 0x77736a, noise, 0.6));
  pad.place(0, 0.418, 0.0085).box(0.085, 0.085, 0.013, 0.003, 0.02);
  for (const y of [0.39, 0.418, 0.446]) pad.place(0, y, 0.002).box(0.078, 0.01, 0.004, 0.001, 0.03);
  return { arm: arm.toGeometry(), pad: pad.toGeometry() };
}

/** Arch in the pivot frame: a half ring in the XY plane with graduations on its outer edge. */
function buildArch(noise: Noise): BufferGeometry {
  const buffer = new SolidBuffer(worn(GUNMETAL, EXPOSED, noise, 0.8));
  buffer.place(0, 0, 0, -Math.PI / 2);
  buffer.turned(
    ringProfile(ARCH_RADIUS - 0.018, ARCH_RADIUS + 0.018, -0.022, 0.022, 0.004),
    56,
    -Math.PI / 2,
    Math.PI,
  );
  buffer.coat(worn(STEEL, EXPOSED, noise, 0.4));
  for (let i = -6; i <= 6; i += 1) {
    const angle = (i * Math.PI) / 18;
    const radius = ARCH_RADIUS + 0.019;
    buffer
      .place(Math.sin(angle) * radius, Math.cos(angle) * radius, 0, 0, 0, -angle)
      .box(0.004, 0.006, i % 3 === 0 ? 0.036 : 0.02, 0.001);
  }
  return buffer.toGeometry();
}

/** Sensor in the arch frame, straddling the apex; its probe points at the cluster. */
function buildSensor(recipe: Recipe, noise: Noise): { housing: BufferGeometry; probe: BufferGeometry } {
  const housing = new SolidBuffer(worn(PAINT, EXPOSED, noise, 0.85));
  housing.place(0, 0.505, 0).box(0.11, 0.085, 0.085, 0.008, 0.025);
  housing.coat(worn(PAINT_DARK, EXPOSED, noise, 0.8));
  housing.place(-0.015, 0.555, 0).box(0.06, 0.03, 0.05, 0.005, 0.02);
  housing.place().turned(ringProfile(0.024, 0.034, 0.446, 0.47, 0.003), 24);
  housing.coat(worn(recipe.accent, EXPOSED, noise, 0.6));
  housing.place(0.02, 0.505, 0.0425).box(0.04, 0.05, 0.006, 0.0015, 0.02);
  housing.coat(worn(STEEL, EXPOSED, noise, 0.5));
  for (const y of [0.485, 0.525]) housing.place(-0.035, y, 0.041, Math.PI / 2).bolt(0.006, 0.005);

  const probe = new SolidBuffer(worn(0x10161c, 0x2b3842, noise, 0.4));
  const profile: ProfilePoint[] = [
    [0, 0.432],
    [0.008, 0.4326],
    [0.015, 0.4352],
    [0.021, 0.441],
    [0.021, 0.482],
    [0, 0.482],
  ];
  probe.place().turned(profile, 24);
  return { housing: housing.toGeometry(), probe: probe.toGeometry() };
}

/** Needle in its own frame: pivot at the origin, pointing at +Y. */
function buildNeedle(noise: Noise): BufferGeometry {
  const buffer = new SolidBuffer(worn(0xd08a3a, EXPOSED, noise, 0.1));
  buffer.place(0, 0.012, 0).box(0.0045, 0.04, 0.0025, 0.0006);
  buffer.place(0, 0, -0.002, Math.PI / 2).cylinder(0.007, 0, 0.005, 0.001, 14);
  return buffer.toGeometry();
}

/**
 * Builds a vault. Everything is allocated here; tick() only writes into existing objects.
 * An unknown variant reaching this from untyped code falls back to 'temperate'.
 */
export function prismVault(seed: number, variant: PrismVariant): PrismVault {
  const recipe = Object.hasOwn(RECIPES, variant) ? RECIPES[variant] : RECIPES.temperate;
  const cleanSeed = Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 0;
  const random = createRandom(cleanSeed);
  const noise = createNoise(cleanSeed ^ 0x5bd1e995);

  const minerals = buildMinerals(recipe, random, noise);
  const shell = buildShell(recipe, noise);
  const jaw = buildJaw(noise);
  const sensor = buildSensor(recipe, noise);

  const paintMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.12 });
  const metalMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.82 });
  const rubberMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  // Instanced meshes get their own materials: sharing one with ordinary meshes would make the
  // renderer re-select its program, and allocate, on every frame.
  const instancedMetal = metalMaterial.clone();
  const instancedRubber = rubberMaterial.clone();
  const lampMaterial = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.4,
    metalness: 0,
    emissive: 0xffd9a0,
    emissiveIntensity: 0,
  });
  const rockMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const crystalMaterial = new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: recipe.roughness,
    metalness: 0,
    ior: 1.55,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28,
  });
  const breakMaterial = new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: recipe.fractureRoughness,
    metalness: 0,
    ior: 1.6,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const grainMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.45 });
  const probeMaterial = new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.12,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });

  const geometries: BufferGeometry[] = [];
  const instancedMeshes: InstancedMesh[] = [];
  const materials: readonly Material[] = [
    paintMaterial,
    metalMaterial,
    rubberMaterial,
    instancedMetal,
    instancedRubber,
    lampMaterial,
    rockMaterial,
    crystalMaterial,
    breakMaterial,
    grainMaterial,
    probeMaterial,
  ];

  const frame = (name: string, parent: Object3D): Group => {
    const group = new Group();
    group.name = `prism-vault/${name}`;
    parent.add(group);
    return group;
  };
  const solid = (name: string, parent: Object3D, geometry: BufferGeometry, material: Material): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = `prism-vault/${name}`;
    mesh.receiveShadow = true;
    geometries.push(geometry);
    parent.add(mesh);
    return mesh;
  };
  const instances = (
    name: string,
    parent: Object3D,
    geometry: BufferGeometry,
    material: Material,
    count: number,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.name = `prism-vault/${name}`;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    geometries.push(geometry);
    instancedMeshes.push(mesh);
    parent.add(mesh);
    return mesh;
  };

  const group = new Group();
  group.name = 'prism-vault';
  const carriage = frame('carriage', group);
  solid('paint', carriage, shell.paint, paintMaterial).matrixAutoUpdate = false;
  solid('metal', carriage, shell.metal, metalMaterial).matrixAutoUpdate = false;
  solid('rubber', carriage, shell.rubber, rubberMaterial).matrixAutoUpdate = false;
  solid('lamps', carriage, shell.lamps, lampMaterial).matrixAutoUpdate = false;
  const rotors = instances('rotors', carriage, buildRotor(noise), instancedMetal, PODS.length);
  const needle = solid('needle', carriage, buildNeedle(noise), paintMaterial);
  needle.position.set(DIAL_X, DIAL_Y, 0.4275);

  const cradle = frame('cradle', carriage);
  solid('tray', cradle, buildCradle(noise), metalMaterial).matrixAutoUpdate = false;
  const rock = solid('rock', cradle, buildRock(recipe, noise), rockMaterial);
  const crystals = solid('crystals', cradle, minerals.body, crystalMaterial);
  const breaks = solid('breaks', cradle, minerals.breaks, breakMaterial);
  const grains = solid('inclusions', cradle, minerals.grains, grainMaterial);
  for (const mesh of [rock, crystals, breaks, grains]) mesh.matrixAutoUpdate = false;
  const jawArms = instances('jaw-arms', cradle, jaw.arm, instancedMetal, JAW_ANGLES.length);
  const jawPads = instances('jaw-pads', cradle, jaw.pad, instancedRubber, JAW_ANGLES.length);

  const arch = frame('arch', carriage);
  arch.position.y = PIVOT_Y;
  solid('arch-rail', arch, buildArch(noise), metalMaterial).matrixAutoUpdate = false;
  const trolley = frame('trolley', arch);
  solid('sensor', trolley, sensor.housing, paintMaterial).matrixAutoUpdate = false;
  const probe = solid('probe', trolley, sensor.probe, probeMaterial);

  const scratch = new Matrix4();
  let lastVane = Number.NaN;
  let lastJaw = Number.NaN;
  let disposed = false;

  const turnVanes = (angle: number): void => {
    if (angle === lastVane) return;
    lastVane = angle;
    for (let i = 0; i < PODS.length; i += 1) {
      const pod = PODS[i];
      if (pod === undefined) continue;
      scratch.makeRotationY(angle * pod.turn).setPosition(pod.x, POD_Y, pod.z);
      rotors.setMatrixAt(i, scratch);
    }
    rotors.instanceMatrix.needsUpdate = true;
  };

  const slideJaws = (radius: number): void => {
    if (radius === lastJaw) return;
    lastJaw = radius;
    for (let i = 0; i < JAW_ANGLES.length; i += 1) {
      const angle = JAW_ANGLES[i];
      if (angle === undefined) continue;
      scratch.makeRotationY(angle).setPosition(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
      jawArms.setMatrixAt(i, scratch);
      jawPads.setMatrixAt(i, scratch);
    }
    jawArms.instanceMatrix.needsUpdate = true;
    jawPads.instanceMatrix.needsUpdate = true;
  };

  const reveal = (mesh: Mesh, vertices: number): void => {
    mesh.geometry.setDrawRange(0, vertices);
    mesh.visible = vertices > 0;
  };

  const tick = (seconds: number, fill: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    const load = clamp01(fill);
    const drive = clamp01(activity);
    const motion = reduced ? 0 : drive;
    const phase = reduced ? 0 : loopPhase(seconds);

    carriage.position.y = LIFT * drive + BOB * motion * Math.sin(phase * 6);
    carriage.rotation.x = PITCH * motion * Math.sin(phase * 4 + 0.7);
    carriage.rotation.z = ROLL * motion * Math.sin(phase * 3 + 2.1);
    turnVanes(VANE_SWING * motion * Math.sin(phase * 8));

    arch.rotation.x = ARCH_REST + ARCH_SWING * motion * Math.sin(phase * 2);
    trolley.rotation.z = TROLLEY_REST + TROLLEY_SWING * motion * Math.sin(phase * 5);
    probe.position.y = -PROBE_TRAVEL * drive;
    lampMaterial.emissiveIntensity = 0.12 + 0.7 * drive;

    cradle.position.y = -CRADLE_SAG * load;
    needle.rotation.z = NEEDLE_SWING * (1 - 2 * load);
    slideJaws(mix(JAW_OPEN, JAW_CLOSED, smoothstep(load / JAW_CLOSED_AT_FILL)));

    // Any stock at all shows at least one crystal; crystals are never drawn in part.
    const loaded = load > 0 ? Math.max(1, Math.round(load * recipe.count)) : 0;
    rock.visible = loaded > 0;
    reveal(crystals, minerals.bodyCuts[loaded] ?? 0);
    reveal(breaks, minerals.breakCuts[loaded] ?? 0);
    reveal(grains, minerals.grainCuts[loaded] ?? 0);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const mesh of instancedMeshes) mesh.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  };

  // Parked and empty. With the jaws open, the cached instance bounds cover their whole travel.
  tick(0, 0, 0, true);
  for (const mesh of instancedMeshes) {
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }

  return { group, tick, dispose };
}
