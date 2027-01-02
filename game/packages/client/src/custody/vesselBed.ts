/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/**
 * Physical maintenance cradle for a stored spaceship model.
 *
 * Frame: nose +X, Y up, beam along Z. The caller places its own ship at the
 * origin; nothing built here (light beams included) ever enters the reserved
 * envelope |x| <= length/2, |y| <= width/4, |z| <= width/2.
 *
 * Phase semantics. `amount` is the progress inside the phase, and phases chain
 * without a jump: ready(1) = packing(0), packing(1) = sealed(0),
 * sealed(1) = lost(0).
 *  - ready:   cradle open; amount wakes the lamps up from standby.
 *  - packing: gantries walk in, arms unfold, pads close, webs join, forklifts
 *             deliver the web anchors one after another.
 *  - sealed:  cradle closed; amount brings the maintenance round up.
 *  - lost:    cradle lets go, arms stay half raised, only amber lamps remain.
 *
 * Ambient motion loops every LOOP_SECONDS (also in root.userData.vesselBed).
 * With `reduced`, ambient motion, gait and forklift travel are frozen, while
 * the state carried by phase and amount stays readable. Lamps pulse at 0.5 Hz
 * at most, well under the three flashes per second accessibility threshold.
 */
import {
  AdditiveBlending,
  Box3,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  ShaderMaterial,
  Shape,
  Sphere,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';

export type VesselBedPhase = 'ready' | 'packing' | 'sealed' | 'lost';

export interface VesselBed {
  readonly root: Group;
  pose(phase: VesselBedPhase, amount: number, seconds: number, reduced: boolean): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

const LOOP_SECONDS = 24;
const TAU = Math.PI * 2;

const DEFAULT_LENGTH = 12;
const DEFAULT_WIDTH = 6;
const MIN_SIZE = 0.05;
const MAX_SIZE = 20_000;

const WALK_STEPS = 4;
const LEGS_PER_SIDE = 4;
const CLAMPS_PER_SIDE = 3;
const KEEL_STATIONS = 3;
const FORKLIFTS = 4;
const WEB_COLUMNS = 4;
const WEB_ROWS = 5;
const LATCHES_PER_PANEL = 3;
const WEB_PANELS = 4;

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Eased progress of `value` through the interval [start, end]. */
function stage(value: number, start: number, end: number): number {
  return smooth(clamp01((value - start) / (end - start)));
}

function sanitizeSize(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? clamp(value, MIN_SIZE, MAX_SIZE) : fallback;
}

/** Mulberry32, seeded from both the integer and fractional parts. */
function createRandom(seed: number): () => number {
  const finite = Number.isFinite(seed) ? seed : 1;
  const whole = Math.floor(finite);
  const fraction = Math.floor((finite - whole) * 4_294_967_296);
  let state = ((whole % 4_294_967_296) ^ fraction) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

// ---------------------------------------------------------------------------
// Layout: every dimension derives from the hull and one structural unit
// ---------------------------------------------------------------------------

interface Layout {
  /** Structural unit: member sizes and clearances are multiples of it. */
  readonly u: number;
  readonly hullX: number;
  readonly hullY: number;
  readonly hullZ: number;
  readonly floorY: number;
  readonly deckX: number;
  readonly deckZ: number;
  /** Inner and outer truss planes of a docked gantry. */
  readonly innerZ: number;
  readonly outerZ: number;
  readonly gantryX: number;
  readonly bottomY: number;
  readonly topY: number;
  readonly bays: number;
  readonly tiers: number;
  /** Distance each gantry retreats when the cradle is open. */
  readonly retreat: number;
  readonly pivotY: number;
  readonly armCount: number;
  readonly boom: number;
  readonly forearm: number;
  readonly webX: number;
  readonly reelZ: number;
  readonly laneZ: number;
  readonly parkedX: number;
  readonly approachX: number;
}

function measure(length: number, width: number): Layout {
  const u = 0.055 * Math.sqrt(length * width);
  const hullX = length / 2;
  const hullY = width / 4;
  const hullZ = width / 2;
  const floorY = -(hullY + 3.2 * u);
  const innerZ = hullZ + 1.5 * u;
  const gantryX = hullX + 2 * u;
  const bottomY = floorY + 1.3 * u;
  const topY = hullY + 2.4 * u;
  const reach = innerZ - 0.25 * u;
  return {
    u,
    hullX,
    hullY,
    hullZ,
    floorY,
    deckX: hullX + 8.2 * u,
    deckZ: hullZ + 6.8 * u,
    innerZ,
    outerZ: innerZ + 1.5 * u,
    gantryX,
    bottomY,
    topY,
    bays: 2 * clamp(Math.round(gantryX / (2.4 * u)), 3, 7),
    tiers: topY - bottomY > 9 * u ? 4 : 2,
    retreat: 2.4 * u,
    pivotY: hullY + 2.9 * u,
    armCount: clamp(Math.round(length / (5 * u)), 2, 5),
    // The forearm must stay shorter than the boom: that is what keeps its tip
    // above the shoulder at every point of the fold.
    boom: reach * 0.54,
    forearm: reach * 0.46,
    webX: hullX + 1.3 * u,
    reelZ: innerZ - 0.2 * u,
    laneZ: Math.max(0.75 * u, 0.5 * hullZ),
    parkedX: hullX + 6.5 * u,
    approachX: hullX + 3.3 * u,
  };
}

// ---------------------------------------------------------------------------
// Matrices
// ---------------------------------------------------------------------------

/**
 * Aims local +Z from A to B, scaled to the distance, with a w by h section.
 * `anchor` is the local origin along the segment: 0.5 for centred geometry,
 * 0 for geometry that starts at A.
 */
function aim(
  out: Matrix4,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  w: number,
  h: number,
  anchor = 0.5,
): Matrix4 {
  let dx = bx - ax;
  let dy = by - ay;
  let dz = bz - az;
  let size = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (size < 1e-9) {
    size = 1e-9;
    dx = 0;
    dy = 0;
    dz = 1;
  } else {
    dx /= size;
    dy /= size;
    dz /= size;
  }
  // Lateral axis = reference x direction, with X as reference near vertical.
  let lx = dz;
  let ly = 0;
  let lz = -dx;
  if (Math.abs(dy) > 0.98) {
    lx = 0;
    ly = -dz;
    lz = dy;
  }
  const lateral = Math.sqrt(lx * lx + ly * ly + lz * lz);
  lx /= lateral;
  ly /= lateral;
  lz /= lateral;
  const vx = dy * lz - dz * ly;
  const vy = dz * lx - dx * lz;
  const vz = dx * ly - dy * lx;
  const px = ax + (bx - ax) * anchor;
  const py = ay + (by - ay) * anchor;
  const pz = az + (bz - az) * anchor;
  return out.set(
    lx * w, vx * h, dx * size, px,
    ly * w, vy * h, dy * size, py,
    lz * w, vz * h, dz * size, pz,
    0, 0, 0, 1,
  );
}

function block(
  out: Matrix4,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
): Matrix4 {
  return out.set(sx, 0, 0, x, 0, sy, 0, y, 0, 0, sz, z, 0, 0, 0, 1);
}

/** Half-turn placement: facing = 1 keeps the axes, -1 turns 180 deg about Y. */
function turned(out: Matrix4, x: number, y: number, z: number, facing: number): Matrix4 {
  return out.set(facing, 0, 0, x, 0, 1, 0, y, 0, 0, facing, z, 0, 0, 0, 1);
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

type Point = readonly [number, number];

/** Unit-length prism along Z, centred, from a closed profile. */
function prism(points: readonly Point[]): BufferGeometry {
  const shape = new Shape();
  points.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: 1, steps: 1, bevelEnabled: false });
  geometry.translate(0, 0, -0.5);
  return geometry;
}

function beamGeometry(): BufferGeometry {
  const o = 0.5;
  const c = 0.37;
  return prism([
    [-c, -o], [c, -o], [o, -c], [o, c],
    [c, o], [-c, o], [-o, c], [-o, -c],
  ]);
}

function girderGeometry(): BufferGeometry {
  const o = 0.5;
  const web = 0.1;
  const flange = 0.32;
  return prism([
    [-o, -o], [o, -o], [o, -flange], [web, -flange],
    [web, flange], [o, flange], [o, o], [-o, o],
    [-o, flange], [-web, flange], [-web, -flange], [-o, -flange],
  ]);
}

function tubeGeometry(segments: number): BufferGeometry {
  const geometry = new CylinderGeometry(0.5, 0.5, 1, segments, 1);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

/** Open cone: narrow end at the origin, unit radius at z = 1. */
function lightConeGeometry(): BufferGeometry {
  const geometry = new CylinderGeometry(1, 0.16, 1, 28, 1, true);
  geometry.translate(0, 0.5, 0);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

const TONE = {
  steel: 0xa4afb5,
  dark: 0x38434a,
  bronze: 0xa8713c,
  rubber: 0x1c2225,
  bright: 0xd4dde1,
} as const;

/** Consolidates coloured parts into one non-indexed geometry. */
class PartList {
  private readonly parts: { geometry: BufferGeometry; matrix: Matrix4; color: Color }[] = [];

  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, tone: number): this {
    return this.add(new BoxGeometry(1, 1, 1), block(new Matrix4(), x, y, z, sx, sy, sz), tone);
  }

  bar(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    thickness: number, tone: number,
  ): this {
    return this.add(
      beamGeometry(),
      aim(new Matrix4(), ax, ay, az, bx, by, bz, thickness, thickness),
      tone,
    );
  }

  tube(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    diameter: number, tone: number, segments = 14,
  ): this {
    return this.add(
      tubeGeometry(segments),
      aim(new Matrix4(), ax, ay, az, bx, by, bz, diameter, diameter),
      tone,
    );
  }

  tilted(
    x: number, y: number, z: number,
    sx: number, sy: number, sz: number,
    rx: number, ry: number, rz: number,
    tone: number,
  ): this {
    const matrix = new Matrix4().compose(
      new Vector3(x, y, z),
      new Quaternion().setFromEuler(new Euler(rx, ry, rz)),
      new Vector3(sx, sy, sz),
    );
    return this.add(new BoxGeometry(1, 1, 1), matrix, tone);
  }

  merge(scale = 1): BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    for (const { geometry, matrix, color } of this.parts) {
      const flat = geometry.index === null ? geometry : geometry.toNonIndexed();
      flat.applyMatrix4(matrix);
      const position = flat.getAttribute('position');
      const normal = flat.getAttribute('normal');
      const uv = flat.getAttribute('uv');
      for (let i = 0; i < position.count; i += 1) {
        positions.push(position.getX(i), position.getY(i), position.getZ(i));
        normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
        uvs.push(uv.getX(i), uv.getY(i));
        colors.push(color.r, color.g, color.b);
      }
      flat.dispose();
      geometry.dispose();
    }
    const merged = new BufferGeometry();
    merged.setAttribute('position', new Float32BufferAttribute(positions, 3));
    merged.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    merged.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    merged.setAttribute('color', new Float32BufferAttribute(colors, 3));
    merged.scale(scale, scale, scale);
    return merged;
  }

  private add(geometry: BufferGeometry, matrix: Matrix4, tone: number): this {
    this.parts.push({ geometry, matrix, color: new Color(tone) });
    return this;
  }
}

/** Openwork arm segment along +Z; all lengths in world units. */
function armGeometry(
  length: number,
  u: number,
  section: { top: number; bottom: number; tipBottom: number; half: number; tipHalf: number },
  elbow: boolean,
): BufferGeometry {
  const parts = new PartList();
  const cells = clamp(Math.round(length / (0.55 * u)), 3, 14);
  const half = (t: number): number => lerp(section.half, section.tipHalf, t) * u;
  const low = (t: number): number => lerp(section.bottom, section.tipBottom, t) * u;
  const high = section.top * u;

  for (let side = -1; side <= 1; side += 2) {
    parts.bar(side * half(0), high, 0, side * half(1), high, length, 0.075 * u, TONE.steel);
    parts.bar(side * half(0), low(0), 0, side * half(1), low(1), length, 0.075 * u, TONE.steel);
    // Bronze identification sleeves on the four chords.
    parts.bar(side * half(0.3), high, 0.3 * length, side * half(0.38), high, 0.38 * length, 0.1 * u, TONE.bronze);
    parts.bar(side * half(0.3), low(0.3), 0.3 * length, side * half(0.38), low(0.38), 0.38 * length, 0.1 * u, TONE.bronze);
    for (let cell = 0; cell < cells; cell += 1) {
      const a = cell / cells;
      const b = (cell + 1) / cells;
      const rising = cell % 2 === 0;
      parts.bar(
        side * half(a), rising ? low(a) : high, a * length,
        side * half(b), rising ? high : low(b), b * length,
        0.045 * u, TONE.steel,
      );
    }
  }
  for (let cell = 0; cell <= cells; cell += 1) {
    const t = cell / cells;
    parts.bar(-half(t), high, t * length, half(t), high, t * length, 0.045 * u, TONE.dark);
    parts.bar(-half(t), low(t), t * length, half(t), low(t), t * length, 0.045 * u, TONE.dark);
  }
  const rootY = elbow ? 0 : -0.04 * u;
  parts.tube(-half(0) - 0.07 * u, rootY, 0, half(0) + 0.07 * u, rootY, 0, 0.2 * u, TONE.bronze);
  if (elbow) {
    parts.tube(-half(1) - 0.07 * u, high, length, half(1) + 0.07 * u, high, length, 0.16 * u, TONE.bronze);
  } else {
    parts.box(0, (high + low(1)) / 2, length, half(1) * 2.2, high - low(1) + 0.06 * u, 0.06 * u, TONE.dark);
  }
  parts.box(0, low(0.6) - 0.07 * u, 0.6 * length, 0.26 * u, 0.13 * u, 0.26 * u, TONE.dark);
  return parts.merge();
}

/** Forklift body in structural units: ground contact y = 0, forks toward +X. */
function forkliftGeometry(u: number): BufferGeometry {
  const parts = new PartList()
    .box(-0.1, 0.36, 0, 1.1, 0.3, 0.66, TONE.bronze)
    .box(-0.1, 0.2, 0, 0.9, 0.1, 0.5, TONE.dark)
    .box(-0.72, 0.46, 0, 0.32, 0.5, 0.66, TONE.dark)
    .box(-0.72, 0.74, 0, 0.24, 0.08, 0.5, TONE.bronze)
    .box(-0.32, 0.6, 0, 0.36, 0.18, 0.4, TONE.rubber)
    .tilted(-0.49, 0.82, 0, 0.08, 0.34, 0.38, 0, 0, 0.18, TONE.rubber)
    .tilted(0.2, 0.68, 0, 0.06, 0.36, 0.42, 0, 0, 0.22, TONE.dark)
    .tube(0.08, 0.9, 0, 0.12, 0.88, 0, 0.2, TONE.rubber)
    .bar(0.56, 0.45, -0.24, 0.56, 0.45, 0.24, 0.09, TONE.dark)
    .bar(0.56, 1.68, -0.24, 0.56, 1.68, 0.24, 0.07, TONE.dark)
    .tube(0.52, 0.2, 0, 0.52, 1.35, 0, 0.09, TONE.bright);
  for (let side = -1; side <= 1; side += 2) {
    parts
      .bar(0.56, 0.08, side * 0.24, 0.56, 1.7, side * 0.24, 0.08, TONE.steel)
      .bar(-0.62, 0.65, side * 0.29, -0.52, 1.32, side * 0.29, 0.05, TONE.dark)
      .bar(0.36, 0.5, side * 0.29, 0.24, 1.32, side * 0.29, 0.05, TONE.dark)
      .bar(-0.56, 1.32, side * 0.29, 0.3, 1.32, side * 0.29, 0.06, TONE.bronze)
      .bar(0.3, 0.5, side * 0.26, 0.56, 1.0, side * 0.24, 0.05, TONE.bright);
  }
  for (let slat = 0; slat < 6; slat += 1) {
    const x = -0.52 + slat * 0.155;
    parts.bar(x, 1.32, -0.29, x, 1.32, 0.29, 0.035, TONE.dark);
  }
  return parts.merge(u);
}

function carriageGeometry(u: number): BufferGeometry {
  const parts = new PartList()
    .bar(0.65, 0.12, -0.3, 0.65, 0.12, 0.3, 0.07, TONE.dark)
    .bar(0.65, 0.38, -0.3, 0.65, 0.38, 0.3, 0.07, TONE.dark);
  for (let post = -2; post <= 2; post += 1) {
    parts.bar(0.65, 0.1, post * 0.14, 0.65, 0.66, post * 0.14, 0.03, TONE.steel);
  }
  for (let side = -1; side <= 1; side += 2) {
    parts
      .box(1.09, 0.04, side * 0.2, 0.82, 0.04, 0.1, TONE.bright)
      .box(0.7, 0.22, side * 0.2, 0.05, 0.4, 0.1, TONE.bright);
  }
  return parts.merge(u);
}

/** Web anchor cassette, resting on y = 0 with fork pockets underneath. */
function cassetteGeometry(u: number): BufferGeometry {
  const parts = new PartList()
    .box(0, 0.32, 0, 0.5, 0.36, 0.5, TONE.dark)
    .tube(0, 0.6, -0.22, 0, 0.6, 0.22, 0.16, TONE.steel)
    .box(0, 0.32, 0, 0.53, 0.07, 0.53, TONE.bronze);
  for (let side = -1; side <= 1; side += 2) {
    parts
      .box(0, 0.05, side * 0.3, 0.6, 0.1, 0.05, TONE.steel)
      .box(0, 0.11, side * 0.18, 0.6, 0.06, 0.26, TONE.steel)
      .box(0, 0.54, side * 0.23, 0.14, 0.18, 0.04, TONE.bronze);
    for (let end = -1; end <= 1; end += 2) {
      parts.bar(end * 0.26, 0.1, side * 0.26, end * 0.26, 0.52, side * 0.26, 0.06, TONE.steel);
    }
  }
  return parts.merge(u);
}

function wheelGeometry(u: number): BufferGeometry {
  const parts = new PartList()
    .tube(0, 0, -0.06, 0, 0, 0.06, 0.4, TONE.rubber, 22)
    .tube(0, 0, -0.068, 0, 0, 0.068, 0.22, TONE.bronze, 16);
  // Lug nuts make the rolling readable.
  for (let lug = 0; lug < 5; lug += 1) {
    const angle = (lug / 5) * TAU;
    const x = Math.cos(angle) * 0.075;
    const y = Math.sin(angle) * 0.075;
    parts.tube(x, y, -0.08, x, y, 0.08, 0.032, TONE.bright, 6);
  }
  return parts.merge(u);
}

/** Inspection trolley, modelled for the +Z gantry (hull toward -Z). */
function trolleyGeometry(u: number): BufferGeometry {
  const parts = new PartList()
    .box(0, 0, 0, 0.62, 0.28, 0.26, TONE.dark)
    .box(0, 0, 0, 0.12, 0.3, 0.28, TONE.bronze)
    .box(0, -0.24, 0, 0.2, 0.14, 0.2, TONE.steel)
    .bar(-0.22, -0.1, 0, -0.05, -0.24, 0, 0.05, TONE.bright)
    .bar(0.22, -0.1, 0, 0.05, -0.24, 0, 0.05, TONE.bright);
  for (let side = -1; side <= 1; side += 2) {
    parts
      .bar(side * 0.22, 0.1, 0.1, side * 0.22, 0.34, 0.2, 0.06, TONE.steel)
      .tube(side * 0.22, 0.27, 0.16, side * 0.22, 0.27, 0.3, 0.13, TONE.bright);
  }
  return parts.merge(u);
}

/** Unit hydraulic barrel along Z with bronze end glands. */
function barrelGeometry(): BufferGeometry {
  return new PartList()
    .tube(0, 0, -0.5, 0, 0, 0.5, 0.86, TONE.steel, 16)
    .tube(0, 0, -0.5, 0, 0, -0.4, 1, TONE.dark, 16)
    .tube(0, 0, 0.36, 0, 0, 0.5, 1, TONE.bronze, 16)
    .merge();
}

function bollardGeometry(u: number): BufferGeometry {
  const parts = new PartList().box(0, 0.04, 0, 0.8, 0.08, 0.4, TONE.dark);
  for (let side = -1; side <= 1; side += 2) {
    parts
      .tube(side * 0.22, 0.06, 0, side * 0.22, 0.42, 0, 0.18, TONE.steel, 16)
      .tube(side * 0.22, 0.4, 0, side * 0.22, 0.47, 0, 0.26, TONE.bronze, 16);
  }
  parts.tube(-0.36, 0.27, 0, 0.36, 0.27, 0, 0.07, TONE.steel, 10);
  return parts.merge(u);
}

// ---------------------------------------------------------------------------
// Light beams
// ---------------------------------------------------------------------------

const BEAM_VERTEX = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aGlow;
varying vec4 vGlow;
varying float vAlong;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  mat4 placement = mat4(1.0);
  #ifdef USE_INSTANCING
    placement = instanceMatrix;
  #endif
  vec3 squared = vec3(
    dot(placement[0].xyz, placement[0].xyz),
    dot(placement[1].xyz, placement[1].xyz),
    dot(placement[2].xyz, placement[2].xyz)
  );
  vec4 mvPosition = modelViewMatrix * placement * vec4(position, 1.0);
  vNormalView = mat3(modelViewMatrix) * (mat3(placement) * (normal / squared));
  vToEye = -mvPosition.xyz;
  vAlong = position.z;
  vGlow = aGlow;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}
`;

const BEAM_FRAGMENT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec4 vGlow;
varying float vAlong;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  #include <logdepthbuf_fragment>
  float facing = abs(dot(normalize(vNormalView), normalize(vToEye)));
  float along = clamp(vAlong, 0.0, 1.0);
  float fade = pow(1.0 - along, 1.6) * smoothstep(0.0, 0.05, along);
  gl_FragColor = vec4(vGlow.rgb, vGlow.a * pow(facing, 1.8) * fade);
  #include <colorspace_fragment>
}
`;

// ---------------------------------------------------------------------------
// Instancing and ownership
// ---------------------------------------------------------------------------

type BedMesh = InstancedMesh<BufferGeometry, Material>;

/** Members that never move relative to their parent. */
class FixedSet {
  readonly matrices: Matrix4[] = [];
  readonly tints: number[] = [];
  private readonly random: () => number;

  constructor(random: () => number) {
    this.random = random;
  }

  strut(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    w: number, h = w,
  ): void {
    this.push(aim(new Matrix4(), ax, ay, az, bx, by, bz, w, h));
  }

  block(x: number, y: number, z: number, sx: number, sy: number, sz: number): void {
    this.push(block(new Matrix4(), x, y, z, sx, sy, sz));
  }

  place(x: number, y: number, z: number): void {
    this.push(block(new Matrix4(), x, y, z, 1, 1, 1));
  }

  private push(matrix: Matrix4): void {
    this.matrices.push(matrix);
    // Slight plate-to-plate variation, as on brushed stock from several heats.
    this.tints.push(0.88 + 0.16 * this.random());
  }
}

/** Members rewritten on every pose, in root space. */
class MovingBatch {
  readonly mesh: BedMesh;
  private readonly capacity: number;
  private readonly tone = new Color();
  private cursor = 0;

  constructor(mesh: BedMesh, capacity: number) {
    this.mesh = mesh;
    this.capacity = capacity;
  }

  get index(): number {
    return this.cursor;
  }

  rewind(): void {
    this.cursor = 0;
  }

  push(matrix: Matrix4): void {
    if (this.cursor >= this.capacity) {
      throw new RangeError(`Vessel bed batch "${this.mesh.name}" is full`);
    }
    this.mesh.setMatrixAt(this.cursor, matrix);
    this.cursor += 1;
  }

  pushLit(matrix: Matrix4, r: number, g: number, b: number): void {
    this.mesh.setColorAt(this.cursor, this.tone.setRGB(r, g, b));
    this.push(matrix);
  }

  commit(): void {
    this.mesh.count = this.cursor;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor !== null) this.mesh.instanceColor.needsUpdate = true;
  }
}

class Kit {
  readonly root = new Group();
  readonly batches: MovingBatch[] = [];
  private readonly geometries = new Set<BufferGeometry>();
  private readonly materials = new Set<Material>();
  private readonly meshes: BedMesh[] = [];
  private readonly attached: Object3D[] = [];
  private readonly bounds: Box3;

  constructor(bounds: Box3) {
    this.bounds = bounds;
  }

  geometry(geometry: BufferGeometry): BufferGeometry {
    this.geometries.add(geometry);
    return geometry;
  }

  material<T extends Material>(material: T): T {
    this.materials.add(material);
    return material;
  }

  attach(object: Object3D): void {
    this.attached.push(object);
    this.root.add(object);
  }

  fixed(
    name: string,
    set: FixedSet,
    geometry: BufferGeometry,
    material: Material,
    parent: Group,
  ): BedMesh {
    const mesh = this.mesh(name, geometry, material, set.matrices.length);
    const color = new Color();
    set.matrices.forEach((matrix, index) => {
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, color.setScalar(set.tints[index] ?? 1));
    });
    parent.add(mesh);
    return mesh;
  }

  moving(
    name: string,
    geometry: BufferGeometry,
    material: Material,
    capacity: number,
  ): MovingBatch {
    const mesh = this.mesh(name, geometry, material, capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Constant bounds over the whole travel: culling and host-side framing
    // stay right without recomputing anything per frame.
    mesh.boundingBox = this.bounds.clone();
    mesh.boundingSphere = this.bounds.getBoundingSphere(new Sphere());
    this.attach(mesh);
    const batch = new MovingBatch(mesh, capacity);
    this.batches.push(batch);
    return batch;
  }

  /** Releases owned resources only: a ship parented to root is left in place. */
  dispose(): void {
    for (const object of this.attached) this.root.remove(object);
    for (const mesh of this.meshes) mesh.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.attached.length = 0;
    this.meshes.length = 0;
    this.batches.length = 0;
    this.geometries.clear();
    this.materials.clear();
  }

  private mesh(
    name: string,
    geometry: BufferGeometry,
    material: Material,
    capacity: number,
  ): BedMesh {
    const mesh: BedMesh = new InstancedMesh<BufferGeometry, Material>(geometry, material, capacity);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.meshes.push(mesh);
    return mesh;
  }
}

interface Stock {
  readonly beam: BufferGeometry;
  readonly girder: BufferGeometry;
  readonly tube: BufferGeometry;
  readonly lamp: BufferGeometry;
  readonly steel: Material;
  readonly deck: Material;
  readonly bronze: Material;
  readonly painted: Material;
  readonly chrome: Material;
  readonly webbing: Material;
  readonly rubber: Material;
  readonly glow: Material;
}

function createStock(kit: Kit): Stock {
  return {
    beam: kit.geometry(beamGeometry()),
    girder: kit.geometry(girderGeometry()),
    tube: kit.geometry(tubeGeometry(12)),
    lamp: kit.geometry(new SphereGeometry(0.5, 10, 8)),
    // Anisotropic highlights give the brushed finish without any texture.
    steel: kit.material(
      new MeshPhysicalMaterial({ color: 0xa9b4ba, metalness: 0.76, roughness: 0.36, anisotropy: 0.65 }),
    ),
    deck: kit.material(new MeshStandardMaterial({ color: 0x303a40, metalness: 0.5, roughness: 0.7 })),
    bronze: kit.material(new MeshStandardMaterial({ color: 0xa8713c, metalness: 0.6, roughness: 0.46 })),
    painted: kit.material(
      new MeshStandardMaterial({ color: 0xffffff, metalness: 0.58, roughness: 0.44, vertexColors: true }),
    ),
    chrome: kit.material(new MeshStandardMaterial({ color: 0xdde6ea, metalness: 0.86, roughness: 0.18 })),
    webbing: kit.material(new MeshStandardMaterial({ color: 0x4a6266, metalness: 0.12, roughness: 0.82 })),
    rubber: kit.material(new MeshStandardMaterial({ color: 0x1c2225, metalness: 0.1, roughness: 0.88 })),
    glow: kit.material(new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })),
  };
}

// ---------------------------------------------------------------------------
// Pose state
// ---------------------------------------------------------------------------

/** Mutated in place on each pose, so that posing allocates nothing. */
interface PoseState {
  /** Linear packing progress; drives every staged movement. */
  closing: number;
  wake: number;
  service: number;
  /** Raw and eased progress of the loss. */
  release: number;
  loss: number;
  dock: number;
  /** Current outward offset of each gantry. */
  slide: number;
  /** Position in the ambient loop, 0 to 1. */
  cycle: number;
  live: boolean;
}

type Updater = (state: PoseState) => void;

function resolveState(
  state: PoseState,
  layout: Layout,
  phase: VesselBedPhase,
  amount: number,
  cycle: number,
  live: boolean,
): void {
  state.closing = 0;
  state.wake = 1;
  state.service = 0;
  state.release = 0;
  switch (phase) {
    case 'packing':
      state.closing = amount;
      break;
    case 'sealed':
      state.closing = 1;
      state.service = smooth(amount);
      break;
    case 'lost':
      state.closing = 1;
      state.release = amount;
      state.service = 1 - smooth(amount);
      break;
    default:
      state.wake = 0.35 + 0.65 * amount;
  }
  state.loss = smooth(state.release);
  state.dock = stage(state.closing, 0, 0.45) * (1 - 0.4 * state.loss);
  state.slide = layout.retreat * (1 - state.dock);
  state.cycle = cycle;
  state.live = live;
}

/** Ambient oscillation in [-1, 1]; whole harmonics make the loop seamless. */
function wave(state: PoseState, harmonic: number, offset: number): number {
  return state.live ? Math.sin(TAU * (state.cycle * harmonic + offset)) : 0;
}

// ---------------------------------------------------------------------------
// Fixed structure
// ---------------------------------------------------------------------------

interface LampSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly amber: boolean;
}

function buildDeck(kit: Kit, stock: Stock, layout: Layout, random: () => number): LampSpot[] {
  const { u, deckX, deckZ, floorY } = layout;
  const plates = new FixedSet(random);
  const joists = new FixedSet(random);
  const trim = new FixedSet(random);
  const bollards = new FixedSet(random);
  const lamps: LampSpot[] = [];

  const nx = clamp(Math.round((2 * deckX) / (2.6 * u)), 6, 16);
  const nz = clamp(Math.round((2 * deckZ) / (2.6 * u)), 6, 12);
  const px = (2 * deckX) / nx;
  const pz = (2 * deckZ) / nz;
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      plates.block(
        -deckX + (i + 0.5) * px, floorY - 0.06 * u, -deckZ + (j + 0.5) * pz,
        px - 0.05 * u, 0.12 * u, pz - 0.05 * u,
      );
    }
  }
  for (let i = 0; i < 5; i += 1) {
    const z = lerp(-deckZ + 0.4 * u, deckZ - 0.4 * u, i / 4);
    joists.strut(-deckX, floorY - 0.3 * u, z, deckX, floorY - 0.3 * u, z, 0.3 * u, 0.36 * u);
  }
  for (let i = 0; i < 9; i += 1) {
    const x = lerp(-deckX + 0.3 * u, deckX - 0.3 * u, i / 8);
    joists.strut(x, floorY - 0.26 * u, -deckZ, x, floorY - 0.26 * u, deckZ, 0.2 * u, 0.26 * u);
  }

  for (let side = -1; side <= 1; side += 2) {
    trim.block(0, floorY + 0.04 * u, side * (deckZ - 0.08 * u), 2 * deckX, 0.1 * u, 0.12 * u);
    trim.block(side * (deckX - 0.08 * u), floorY + 0.04 * u, 0, 0.12 * u, 0.1 * u, 2 * deckZ - 0.3 * u);
    // Forklift lane markings at nose and stern.
    const laneStart = layout.hullX + 2 * u;
    const laneEnd = deckX - 0.4 * u;
    for (let lane = -1; lane <= 1; lane += 2) {
      for (let edge = -1; edge <= 1; edge += 2) {
        trim.block(
          (side * (laneStart + laneEnd)) / 2, floorY + 0.006 * u,
          lane * layout.laneZ + edge * 0.58 * u,
          laneEnd - laneStart, 0.012 * u, 0.05 * u,
        );
      }
    }
    // Hardened tracks under the walking feet.
    const near = layout.innerZ + 0.2 * u;
    const far = layout.outerZ + layout.retreat;
    for (let leg = 0; leg < LEGS_PER_SIDE; leg += 1) {
      joists.block(legX(layout, leg), floorY + 0.015 * u, (side * (near + far)) / 2, 0.75 * u, 0.03 * u, far - near);
    }
    for (let i = -1; i <= 1; i += 1) {
      bollards.place(i * (deckX - 0.8 * u), floorY, side * (deckZ - 0.45 * u));
    }
    for (let i = 0; i < nx; i += 1) {
      lamps.push({
        x: -deckX + (i + 0.5) * px, y: floorY + 0.12 * u, z: side * (deckZ - 0.08 * u), amber: false,
      });
    }
    for (let end = -1; end <= 1; end += 2) {
      lamps.push({
        x: end * (deckX - 0.08 * u), y: floorY + 0.12 * u, z: side * layout.laneZ, amber: true,
      });
    }
  }

  const deck = new Group();
  deck.name = 'deck';
  kit.attach(deck);
  kit.fixed('deck-plates', plates, stock.beam, stock.deck, deck);
  kit.fixed('deck-joists', joists, stock.girder, stock.deck, deck);
  kit.fixed('deck-trim', trim, stock.beam, stock.bronze, deck);
  kit.fixed('deck-bollards', bollards, kit.geometry(bollardGeometry(u)), stock.painted, deck);
  return lamps;
}

function legX(layout: Layout, leg: number): number {
  return layout.gantryX * lerp(-0.9, 0.9, leg / (LEGS_PER_SIDE - 1));
}

interface GantryPlan {
  readonly girders: FixedSet;
  readonly beams: FixedSet;
  readonly tubes: FixedSet;
  readonly bands: FixedSet;
  readonly lamps: LampSpot[];
}

/** Plan of the +Z gantry, docked. The -Z one is the same plan, half turned. */
function planGantry(layout: Layout, random: () => number): GantryPlan {
  const { u, gantryX, innerZ, outerZ, bottomY, topY, bays, tiers, hullY } = layout;
  const girders = new FixedSet(random);
  const beams = new FixedSet(random);
  const tubes = new FixedSet(random);
  const bands = new FixedSet(random);
  const lamps: LampSpot[] = [];
  const nodeX = (node: number): number => lerp(-gantryX, gantryX, node / bays);
  const levelY = (level: number): number => lerp(bottomY, topY, level / tiers);
  const middleZ = (innerZ + outerZ) / 2;

  for (const z of [innerZ, outerZ]) {
    for (let level = 0; level <= tiers; level += 1) {
      const y = levelY(level);
      if (level === 0 || level === tiers) {
        girders.strut(-gantryX - 0.12 * u, y, z, gantryX + 0.12 * u, y, z, 0.24 * u, 0.28 * u);
      } else {
        tubes.strut(-gantryX, y, z, gantryX, y, z, 0.13 * u);
      }
    }
    for (let node = 0; node <= bays; node += 1) {
      const x = nodeX(node);
      beams.strut(x, bottomY, z, x, topY, z, 0.18 * u);
      bands.block(x, bottomY + 0.42 * u, z, 0.215 * u, 0.24 * u, 0.215 * u);
      bands.block(x, topY - 0.42 * u, z, 0.215 * u, 0.16 * u, 0.215 * u);
      for (let level = 0; level <= tiers; level += 1) {
        beams.block(x, levelY(level), z, 0.42 * u, 0.42 * u, 0.05 * u);
      }
    }
    for (let bay = 0; bay < bays; bay += 1) {
      for (let tier = 0; tier < tiers; tier += 1) {
        const rising = (bay + tier) % 2 === 0;
        tubes.strut(
          nodeX(bay), levelY(rising ? tier : tier + 1), z,
          nodeX(bay + 1), levelY(rising ? tier + 1 : tier), z,
          0.085 * u,
        );
      }
    }
  }

  for (let node = 0; node <= bays; node += 1) {
    const x = nodeX(node);
    for (let level = 0; level <= tiers; level += 1) {
      beams.strut(x, levelY(level), innerZ, x, levelY(level), outerZ, 0.1 * u);
    }
    // Handrail along the outer edge of the top catwalk.
    tubes.strut(x, topY, outerZ, x, topY + 0.72 * u, outerZ, 0.05 * u);
    lamps.push({ x, y: bottomY + 0.75 * u, z: innerZ - 0.12 * u, amber: false });
    lamps.push({ x, y: topY - 0.68 * u, z: innerZ - 0.12 * u, amber: false });
    if (node % 3 === 0) lamps.push({ x, y: topY + 0.77 * u, z: outerZ, amber: true });
  }
  for (const height of [0.4, 0.72]) {
    tubes.strut(-gantryX, topY + height * u, outerZ, gantryX, topY + height * u, outerZ, 0.045 * u);
  }
  for (let bay = 0; bay < bays; bay += 1) {
    const flip = bay % 2 === 0;
    tubes.strut(
      nodeX(bay), bottomY, flip ? innerZ : outerZ,
      nodeX(bay + 1), bottomY, flip ? outerZ : innerZ,
      0.075 * u,
    );
  }
  const slats = bays * 5;
  for (let slat = 0; slat < slats; slat += 1) {
    const x = lerp(-gantryX, gantryX, (slat + 0.5) / slats);
    beams.strut(x, topY + 0.17 * u, innerZ + 0.12 * u, x, topY + 0.17 * u, outerZ - 0.08 * u, 0.06 * u, 0.04 * u);
  }

  // Access ladder.
  const ladderX = gantryX - gantryX / bays;
  const ladderZ = outerZ + 0.2 * u;
  for (let rail = -1; rail <= 1; rail += 2) {
    const x = ladderX + rail * 0.2 * u;
    tubes.strut(x, bottomY, ladderZ, x, topY + 0.72 * u, ladderZ, 0.05 * u);
  }
  const rungs = clamp(Math.round((topY - bottomY) / (0.28 * u)), 6, 40);
  for (let rung = 0; rung <= rungs; rung += 1) {
    const y = lerp(bottomY + 0.1 * u, topY, rung / rungs);
    tubes.strut(ladderX - 0.2 * u, y, ladderZ, ladderX + 0.2 * u, y, ladderZ, 0.035 * u);
  }

  // Housings of the walking legs.
  for (let leg = 0; leg < LEGS_PER_SIDE; leg += 1) {
    const x = legX(layout, leg);
    beams.block(x, bottomY + 0.06 * u, middleZ, 0.5 * u, 0.3 * u, outerZ - innerZ - 0.1 * u);
    bands.block(x, bottomY + 0.06 * u, middleZ, 0.52 * u, 0.32 * u, 0.12 * u);
  }

  // Inspection rail and its brackets.
  const railY = hullY + 1.3 * u;
  const railZ = innerZ - 0.14 * u;
  tubes.strut(-gantryX, railY, railZ, gantryX, railY, railZ, 0.08 * u);
  for (let node = 0; node <= bays; node += 2) {
    beams.strut(nodeX(node), railY, railZ, nodeX(node), railY, innerZ, 0.07 * u);
  }

  for (let end = -1; end <= 1; end += 2) {
    // Web reel, then the bracket carrying the deck floodlight.
    const reelX = end * layout.webX;
    const reach = hullY + 1.1 * u;
    tubes.strut(reelX, -reach, layout.reelZ, reelX, reach, layout.reelZ, 0.24 * u);
    for (let cap = -1; cap <= 1; cap += 2) {
      bands.block(reelX, cap * reach, layout.reelZ, 0.3 * u, 0.1 * u, 0.34 * u);
      beams.strut(reelX, cap * reach, layout.reelZ, reelX, cap * reach, innerZ, 0.1 * u);
    }
    const lampX = end * (gantryX + 0.6 * u);
    beams.strut(end * gantryX, topY, middleZ, lampX, topY, middleZ, 0.1 * u);
    beams.block(lampX, topY - 0.05 * u, middleZ, 0.3 * u, 0.14 * u, 0.3 * u);
    lamps.push({ x: end * (gantryX + 0.16 * u), y: bottomY, z: innerZ, amber: true });
  }
  return { girders, beams, tubes, bands, lamps };
}

function createLampField(
  kit: Kit,
  stock: Stock,
  layout: Layout,
  name: string,
  spots: readonly LampSpot[],
  parent: Group,
  random: () => number,
): Updater {
  const set = new FixedSet(random);
  const size = 0.085 * layout.u;
  for (const spot of spots) set.block(spot.x, spot.y, spot.z, size, size, size);
  const mesh = kit.fixed(name, set, stock.lamp, stock.glow, parent);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.instanceColor?.setUsage(DynamicDrawUsage);

  const offsets = new Float32Array(spots.length);
  const amber = new Uint8Array(spots.length);
  spots.forEach((spot, index) => {
    // Teal lamps run as a wave along the hull, amber ones beat together.
    offsets[index] = spot.amber ? 0.02 * random() : -spot.x / (2 * layout.deckX) + 0.05 * random();
    amber[index] = spot.amber ? 1 : 0;
  });
  const color = new Color();

  return (state) => {
    const moving = 4 * state.closing * (1 - state.closing);
    const teal = (0.12 + 0.88 * state.wake) * (1 - 0.94 * state.loss);
    for (let i = 0; i < offsets.length; i += 1) {
      const offset = offsets[i] ?? 0;
      if (amber[i] === 1) {
        const pulse = 0.5 + 0.5 * wave(state, 12, offset);
        const level = 0.2 * state.wake * (1 - state.loss) + 0.7 * moving * pulse + state.loss * (0.35 + 0.65 * pulse);
        color.setRGB(1.1 * level, 0.46 * level, 0.08 * level);
      } else {
        const level = teal * (0.7 + 0.3 * wave(state, 6, offset));
        color.setRGB(0.08 * level, 0.82 * level, 0.78 * level);
      }
      mesh.setColorAt(i, color);
    }
    if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
  };
}

// ---------------------------------------------------------------------------
// Shared moving hardware: hydraulic rams, pads and light beams
// ---------------------------------------------------------------------------

class Hydraulics {
  private readonly barrels: MovingBatch;
  private readonly rods: MovingBatch;
  private readonly pads: MovingBatch;
  private readonly matrix = new Matrix4();

  constructor(kit: Kit, stock: Stock, rams: number, pads: number) {
    this.barrels = kit.moving('ram-barrels', kit.geometry(barrelGeometry()), stock.painted, rams);
    this.rods = kit.moving('ram-rods', stock.tube, stock.chrome, rams);
    this.pads = kit.moving('pads', stock.beam, stock.rubber, pads);
  }

  /** Barrel of constant length anchored at A, rod running through it to B. */
  ram(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    barrel: number, diameter: number,
  ): void {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const k = Math.min(0.96, barrel / Math.max(1e-9, Math.sqrt(dx * dx + dy * dy + dz * dz)));
    this.barrels.push(
      aim(this.matrix, ax, ay, az, ax + dx * k, ay + dy * k, az + dz * k, diameter, diameter),
    );
    this.rods.push(aim(this.matrix, ax, ay, az, bx, by, bz, diameter * 0.52, diameter * 0.52));
  }

  pad(x: number, y: number, z: number, sx: number, sy: number, sz: number): void {
    this.pads.push(block(this.matrix, x, y, z, sx, sy, sz));
  }
}

class Lights {
  private readonly cones: MovingBatch;
  private readonly lenses: MovingBatch;
  private readonly glow: InstancedBufferAttribute;
  private readonly matrix = new Matrix4();
  private readonly lens: number;

  constructor(kit: Kit, stock: Stock, u: number, beams: number, beacons: number) {
    const geometry = kit.geometry(lightConeGeometry());
    this.glow = new InstancedBufferAttribute(new Float32Array(beams * 4), 4);
    this.glow.setUsage(DynamicDrawUsage);
    geometry.setAttribute('aGlow', this.glow);
    const material = kit.material(
      new ShaderMaterial({
        name: 'vessel-bed-beam',
        vertexShader: BEAM_VERTEX,
        fragmentShader: BEAM_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.cones = kit.moving('light-beams', geometry, material, beams);
    this.cones.mesh.castShadow = false;
    this.cones.mesh.receiveShadow = false;
    this.cones.mesh.renderOrder = 2;
    this.lenses = kit.moving('mobile-lamps', stock.lamp, stock.glow, beams + beacons);
    this.lenses.mesh.castShadow = false;
    this.lenses.mesh.receiveShadow = false;
    this.lens = 0.15 * u;
  }

  /** Beam from A to B; `strength` is the peak opacity of the cone. */
  beam(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    radius: number,
    r: number, g: number, b: number,
    strength: number,
  ): void {
    this.glow.setXYZW(this.cones.index, r, g, b, strength);
    this.glow.needsUpdate = true;
    this.cones.push(aim(this.matrix, ax, ay, az, bx, by, bz, radius, radius, 0));
    const level = 0.06 + Math.min(1, strength * 3.4);
    this.beacon(ax, ay, az, this.lens, r * level, g * level, b * level);
  }

  beacon(x: number, y: number, z: number, size: number, r: number, g: number, b: number): void {
    this.lenses.pushLit(block(this.matrix, x, y, z, size, size, size), r, g, b);
  }
}

// ---------------------------------------------------------------------------
// Moving subsystems
// ---------------------------------------------------------------------------

/** Legs lift and plant alternately while the gantry advances over them. */
function createWalkers(layout: Layout, hydraulics: Hydraulics): Updater {
  const { u, bottomY, floorY, innerZ, outerZ, retreat } = layout;
  const middleZ = (innerZ + outerZ) / 2;
  const stride = retreat / WALK_STEPS;
  return (state) => {
    for (let side = -1; side <= 1; side += 2) {
      for (let leg = 0; leg < LEGS_PER_SIDE; leg += 1) {
        const group = (leg + (side > 0 ? 0 : 1)) % 2;
        let advance = 0;
        let lift = 0;
        if (state.live) {
          // First half cycle: planted, the gantry moves over a fixed foot.
          // Second half: the foot swings forward by one whole stride.
          const walked = state.dock * WALK_STEPS + group * 0.5;
          const phase = walked - Math.floor(walked);
          const swing = clamp01((phase - 0.5) * 2);
          advance = stride * (smooth(swing) - phase);
          lift = 0.22 * u * Math.sin(Math.PI * swing);
        }
        const x = legX(layout, leg);
        const footY = floorY + 0.12 * u + lift;
        const footZ = side * (middleZ + state.slide - advance);
        const hipZ = side * (middleZ + state.slide);
        const braceZ = side * (outerZ - 0.1 * u + state.slide);
        hydraulics.ram(x, bottomY + 0.05 * u, hipZ, x, footY, footZ, 0.62 * u, 0.3 * u);
        hydraulics.ram(x, bottomY, braceZ, x, footY + 0.05 * u, footZ, 0.62 * u, 0.17 * u);
        hydraulics.pad(x, footY, footZ, 0.62 * u, 0.16 * u, 0.56 * u);
      }
    }
  };
}

/** Lateral clamps and keel saddles; both stop short of the hull envelope. */
function createSupports(layout: Layout, hydraulics: Hydraulics): Updater {
  const { u, hullX, hullY, hullZ, innerZ, floorY, gantryX, bays } = layout;
  const bay = (2 * gantryX) / bays;
  return (state) => {
    const clamped = stage(state.closing, 0.42, 0.64) * (1 - stage(state.release, 0.1, 0.5));
    const raised = stage(state.closing, 0.3, 0.58) * (1 - stage(state.release, 0.3, 0.8));
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < CLAMPS_PER_SIDE; i += 1) {
        // Mid-bay, clear of the columns.
        const slot = Math.floor((bays * (i + 1)) / (CLAMPS_PER_SIDE + 1));
        const x = side * (-gantryX + (slot + 0.5) * bay);
        const padZ = hullZ + lerp(1.1, 0.32, clamped) * u + state.slide;
        const baseZ = innerZ + 0.5 * u + state.slide;
        hydraulics.ram(x, -0.25 * u, side * baseZ, x, -0.25 * u, side * padZ, 0.8 * u, 0.32 * u);
        hydraulics.pad(x, -0.25 * u, side * padZ, 0.6 * u, 0.44 * u, 0.14 * u);
      }
      for (let i = 0; i < KEEL_STATIONS; i += 1) {
        const x = hullX * 0.55 * (i - (KEEL_STATIONS - 1) / 2);
        const z = side * Math.max(0.3 * u, 0.42 * hullZ);
        const padY = -(hullY + lerp(1.5, 0.32, raised) * u);
        hydraulics.ram(x, floorY, z, x, padY, z, 1.5 * u, 0.36 * u);
        hydraulics.pad(x, padY, z, 0.7 * u, 0.14 * u, 0.5 * u);
      }
    }
  };
}

/**
 * Two-segment arms above the hull. With the boom at angle a over horizontal,
 * the forearm sits at 3a: folded back when upright, in line when closed.
 */
function createArms(
  kit: Kit,
  stock: Stock,
  layout: Layout,
  hydraulics: Hydraulics,
  lights: Lights,
  random: () => number,
): Updater {
  const { u, armCount, boom, forearm, pivotY, innerZ, hullX, hullY } = layout;
  const elbowRise = 0.24 * u;
  const booms = kit.moving(
    'arm-booms',
    kit.geometry(armGeometry(boom, u, { top: 0.24, bottom: -0.16, tipBottom: -0.16, half: 0.17, tipHalf: 0.17 }, true)),
    stock.painted,
    armCount * 2,
  );
  const forearms = kit.moving(
    'arm-forearms',
    kit.geometry(armGeometry(forearm, u, { top: 0, bottom: -0.36, tipBottom: -0.22, half: 0.17, tipHalf: 0.1 }, false)),
    stock.painted,
    armCount * 2,
  );
  const slump = new Float32Array(armCount * 2);
  const drift = new Float32Array(armCount * 2);
  for (let i = 0; i < slump.length; i += 1) {
    slump[i] = 0.24 + 0.24 * random();
    drift[i] = random();
  }
  const matrix = new Matrix4();
  const beamLength = 1.8 * u;
  const beamRadius = 0.5 * u;

  return (state) => {
    for (let side = -1; side <= 1; side += 2) {
      const pivotZ = side * (innerZ + state.slide);
      for (let arm = 0; arm < armCount; arm += 1) {
        const index = arm + (side > 0 ? armCount : 0);
        const x = hullX * lerp(-0.78, 0.78, arm / (armCount - 1));
        const unfolded = stage(state.closing, 0.12 + 0.05 * arm, 0.42 + 0.05 * arm);
        const open = lerp(1 - unfolded, slump[index] ?? 0.3, state.loss);
        // Hydraulic breathing, always toward the inside of the travel.
        const breath = state.live ? 0.006 * (1 + wave(state, 3, drift[index] ?? 0)) : 0;
        const angle = (open + breath * (1 - 2 * open)) * (Math.PI / 2);
        const strength = 0.27 * state.wake * (0.12 + 0.88 * unfolded) * (1 - state.loss);

        const boomC = Math.cos(angle);
        const boomS = Math.sin(angle);
        // Columns: lateral, up, forward.
        matrix.set(-side, 0, 0, x, 0, boomC, boomS, pivotY, 0, side * boomS, -side * boomC, pivotZ, 0, 0, 0, 1);
        booms.push(matrix);
        castArmLight(lights, x, pivotY, pivotZ, side, boomC, boomS, 0.6 * boom, -0.31 * u, beamLength, beamRadius, strength);

        const elbowY = pivotY + boomS * boom + boomC * elbowRise;
        const elbowZ = pivotZ - side * boomC * boom + side * boomS * elbowRise;
        const foreC = Math.cos(angle * 3);
        const foreS = Math.sin(angle * 3);
        matrix.set(-side, 0, 0, x, 0, foreC, foreS, elbowY, 0, side * foreS, -side * foreC, elbowZ, 0, 0, 0, 1);
        forearms.push(matrix);
        castArmLight(lights, x, elbowY, elbowZ, side, foreC, foreS, 0.6 * forearm, -0.42 * u, beamLength, beamRadius, strength);

        const grip = 0.3 * boom;
        hydraulics.ram(
          x, hullY + 1.7 * u, side * (innerZ - 0.1 * u + state.slide),
          x, pivotY + boomS * grip - boomC * 0.2 * u, pivotZ - side * boomC * grip - side * boomS * 0.2 * u,
          0.9 * u, 0.18 * u,
        );
      }
    }
  };
}

/** Beam leaving the underside of an arm segment, `along` its length. */
function castArmLight(
  lights: Lights,
  x: number, y: number, z: number,
  side: number, c: number, s: number,
  along: number, under: number,
  length: number, radius: number, strength: number,
): void {
  const sourceY = y + s * along + c * under;
  const sourceZ = z - side * c * along + side * s * under;
  lights.beam(
    x, sourceY, sourceZ,
    x, sourceY - c * length, sourceZ - side * s * length,
    radius, 0.7, 0.9, 1, strength,
  );
}

/** Webs unreel from both gantries and latch on the centreline. */
function createWebs(kit: Kit, stock: Stock, layout: Layout): Updater {
  const { u, webX, reelZ, hullY } = layout;
  const strandsPerPanel =
    (WEB_ROWS + 1) * WEB_COLUMNS + WEB_ROWS * WEB_COLUMNS + WEB_ROWS * (WEB_COLUMNS - 1);
  const strands = kit.moving('web-strands', stock.beam, stock.webbing, strandsPerPanel * WEB_PANELS);
  const bars = kit.moving('web-lead-bars', stock.beam, stock.steel, WEB_PANELS);
  const latches = kit.moving('web-latches', stock.beam, stock.bronze, WEB_PANELS * LATCHES_PER_PANEL);
  const matrix = new Matrix4();
  const halfHeight = hullY + u;
  const thickness = 0.05 * u;

  // Current panel, read by the node functions below.
  let end = 1;
  let side = 1;
  let extension = 0;
  let lead = 0;
  let reel = 0;
  let sway = 0;

  const nodeY = (row: number): number => lerp(-halfHeight, halfHeight, row / WEB_ROWS);
  const nodeZ = (column: number): number => side * lerp(reel, lead, column / WEB_COLUMNS);
  // Belly and concertina folds only ever push away from the hull.
  const nodeX = (row: number, column: number): number => {
    const belly =
      Math.sin((Math.PI * column) / WEB_COLUMNS) * (0.5 + 0.5 * Math.sin((Math.PI * row) / WEB_ROWS));
    const pleat = column % 2 === 1 ? 0.1 * u * (1 - extension) : 0;
    return end * (webX + extension * belly * (0.2 * u + sway) + pleat);
  };
  const strand = (row0: number, column0: number, row1: number, column1: number): void => {
    strands.push(
      aim(
        matrix,
        nodeX(row0, column0), nodeY(row0), nodeZ(column0),
        nodeX(row1, column1), nodeY(row1), nodeZ(column1),
        thickness, thickness,
      ),
    );
  };

  return (state) => {
    const held = 1 - stage(state.release, 0.15, 0.8);
    const lock = stage(state.closing, 0.82, 0.94) * (1 - stage(state.release, 0, 0.25));
    reel = reelZ + state.slide;
    for (end = -1; end <= 1; end += 2) {
      // Nose first, stern second.
      const start = end > 0 ? 0.48 : 0.58;
      extension = stage(state.closing, start, start + 0.24) * held;
      lead = lerp(reel - 0.4 * u, 0.07 * u, extension);
      sway = 0.015 * u * (1 + wave(state, 4, end * 0.2));
      for (side = -1; side <= 1; side += 2) {
        for (let row = 0; row <= WEB_ROWS; row += 1) {
          for (let column = 0; column < WEB_COLUMNS; column += 1) {
            strand(row, column, row, column + 1);
            if (row < WEB_ROWS) {
              const rising = (row + column) % 2 === 0;
              strand(rising ? row : row + 1, column, rising ? row + 1 : row, column + 1);
              if (column > 0) strand(row, column, row + 1, column);
            }
          }
        }
        const barZ = side * lead;
        bars.push(
          aim(
            matrix,
            end * webX, -halfHeight - 0.05 * u, barZ,
            end * webX, halfHeight + 0.05 * u, barZ,
            0.1 * u, 0.12 * u,
          ),
        );
        for (let latch = 0; latch < LATCHES_PER_PANEL; latch += 1) {
          const y = halfHeight * 0.7 * (latch - 1) + side * 0.07 * u;
          latches.push(
            aim(
              matrix,
              end * (webX + 0.1 * u), y, side * (lead + 0.05 * u),
              end * (webX + 0.1 * u), y, side * (lead - 0.05 * u - 0.12 * u * lock),
              0.09 * u, 0.09 * u,
            ),
          );
        }
      }
    }
  };
}

/** Each forklift in turn drives in, sets its web anchor down and backs away. */
function createForklifts(kit: Kit, stock: Stock, layout: Layout, lights: Lights): Updater {
  const { u, floorY, laneZ, parkedX, approachX } = layout;
  const bodies = kit.moving('forklift-chassis', kit.geometry(forkliftGeometry(u)), stock.painted, FORKLIFTS);
  const carriages = kit.moving('forklift-carriages', kit.geometry(carriageGeometry(u)), stock.painted, FORKLIFTS);
  const wheels = kit.moving('forklift-wheels', kit.geometry(wheelGeometry(u)), stock.painted, FORKLIFTS * 4);
  const cassettes = kit.moving('web-anchors', kit.geometry(cassetteGeometry(u)), stock.painted, FORKLIFTS);
  const matrix = new Matrix4();
  const wheelRadius = 0.2 * u;
  const loadReach = 1.1 * u;
  const travel = parkedX - approachX;

  return (state) => {
    const slotTime = state.cycle * FORKLIFTS;
    const activeSlot = Math.floor(slotTime);
    for (let k = 0; k < FORKLIFTS; k += 1) {
      const end = k % 2 === 0 ? 1 : -1;
      const z = (k === 0 || k === 3 ? 1 : -1) * laneZ;
      const facing = -end;
      const job = clamp01((state.closing - (0.3 + 0.12 * k)) / 0.34);
      const delivered = job >= 0.5;

      let approach = 0;
      let height = 0;
      if (state.live) {
        approach = stage(job, 0, 0.42) * (1 - stage(job, 0.58, 1));
        height = 0.55 * u * stage(job, 0, 0.12) * (1 - stage(job, 0.42, 0.5));
        height += 0.012 * u * (1 + wave(state, 5, k * 0.25)) * (delivered ? 1 : 1 - stage(job, 0.42, 0.5));
        if (k === activeSlot) {
          const round = Math.sin(Math.PI * (slotTime - activeSlot));
          approach += 0.5 * state.service * round * round;
          height += 0.8 * u * state.service * round * round;
        }
      }
      const distance = approach * travel;
      const radial = parkedX - distance;
      const x = end * radial;

      bodies.push(turned(matrix, x, floorY, z, facing));
      carriages.push(turned(matrix, x, floorY + height, z, facing));
      const spin = -distance / wheelRadius;
      const c = Math.cos(spin);
      const s = Math.sin(spin);
      for (let axle = -1; axle <= 1; axle += 2) {
        for (let flank = -1; flank <= 1; flank += 2) {
          matrix.set(
            facing * c, -facing * s, 0, x + facing * axle * 0.4 * u,
            s, c, 0, floorY + wheelRadius,
            0, 0, facing, z + facing * flank * 0.38 * u,
            0, 0, 0, 1,
          );
          wheels.push(matrix);
        }
      }
      const loadX = (delivered ? approachX : radial) - loadReach;
      const loadY = floorY + (delivered ? 0 : height);
      cassettes.push(turned(matrix, end * loadX, loadY, z, facing));

      // Roof beacon while travelling, two teal headlamps while awake.
      const busy = Math.min(1, approach * 4);
      const pulse = 0.5 + 0.5 * wave(state, 12, 0.25 * k);
      const amber = 0.1 + busy * (0.3 + 0.6 * pulse);
      lights.beacon(x - facing * 0.3 * u, floorY + 1.4 * u, z, 0.11 * u, 1.1 * amber, 0.46 * amber, 0.08 * amber);
      const head = 0.08 + 0.7 * state.wake * (1 - state.loss);
      for (let flank = -1; flank <= 1; flank += 2) {
        lights.beacon(x + facing * 0.47 * u, floorY + 0.42 * u, z + flank * 0.25 * u, 0.09 * u, 0.1 * head, 0.85 * head, 0.8 * head);
      }
    }
  };
}

/** Inspection trolleys on the gantry rails, plus the deck floodlights. */
function createInspection(kit: Kit, stock: Stock, layout: Layout, lights: Lights): Updater {
  const { u, hullX, hullY, innerZ, outerZ, gantryX, topY } = layout;
  const trolleys = kit.moving('inspection-trolleys', kit.geometry(trolleyGeometry(u)), stock.painted, 2);
  const matrix = new Matrix4();
  const y = hullY + 0.95 * u;
  return (state) => {
    for (let side = -1; side <= 1; side += 2) {
      const x = side * 0.8 * hullX * state.service * wave(state, 1, 0);
      const z = side * (innerZ - 0.4 * u + state.slide);
      trolleys.push(turned(matrix, x, y, z, side));
      lights.beam(
        x, y - 0.33 * u, z,
        x, y - 2.13 * u, z,
        0.45 * u, 0.12, 0.95, 0.88, 0.3 * state.service,
      );
      const floodZ = side * ((innerZ + outerZ) / 2 + state.slide);
      for (let end = -1; end <= 1; end += 2) {
        const floodX = end * (gantryX + 0.6 * u);
        lights.beam(
          floodX, topY - 0.14 * u, floodZ,
          floodX, topY - 3.54 * u, floodZ,
          0.8 * u, 1, 0.82, 0.6, 0.2 * state.wake * (1 - state.loss),
        );
      }
    }
  };
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

/** Volume covering every moving part over its whole travel. */
function operatingBounds(layout: Layout): Box3 {
  const { u, deckX, floorY, pivotY, innerZ, retreat } = layout;
  const z = innerZ * 1.25 + retreat + 4 * u;
  return new Box3(
    new Vector3(-deckX, floorY - 0.2 * u, -z),
    new Vector3(deckX, pivotY + innerZ + 2.6 * u, z),
  );
}

function isPhase(value: unknown): value is VesselBedPhase {
  return value === 'ready' || value === 'packing' || value === 'sealed' || value === 'lost';
}

/**
 * Builds the cradle, already posed as ready(0).
 *
 * Invalid sizes (non-finite, zero, negative) fall back to 12 by 6 and an
 * invalid seed to 1. The values in use are in root.userData.vesselBed.
 */
export function makeVesselBed(length: number, width: number, seed: number): VesselBed {
  const safeLength = sanitizeSize(length, DEFAULT_LENGTH);
  const safeWidth = sanitizeSize(width, DEFAULT_WIDTH);
  const safeSeed = Number.isFinite(seed) ? seed : 1;
  const layout = measure(safeLength, safeWidth);
  const random = createRandom(safeSeed);

  const kit = new Kit(operatingBounds(layout));
  const { root } = kit;
  root.name = 'vessel-bed';
  root.userData['vesselBed'] = Object.freeze({
    length: safeLength,
    width: safeWidth,
    seed: safeSeed,
    loopSeconds: LOOP_SECONDS,
  });
  const stock = createStock(kit);

  const updaters: Updater[] = [];

  const deckLamps = buildDeck(kit, stock, layout, random);
  const deckLampGroup = new Group();
  deckLampGroup.name = 'deck-lamp-group';
  kit.attach(deckLampGroup);
  updaters.push(createLampField(kit, stock, layout, 'deck-lamps', deckLamps, deckLampGroup, random));

  const plan = planGantry(layout, random);
  const buildGantry = (name: string, side: 1 | -1): void => {
    const gantry = new Group();
    gantry.name = name;
    gantry.rotation.y = side === 1 ? 0 : Math.PI;
    kit.attach(gantry);
    kit.fixed(`${name}-girders`, plan.girders, stock.girder, stock.steel, gantry);
    kit.fixed(`${name}-beams`, plan.beams, stock.beam, stock.steel, gantry);
    kit.fixed(`${name}-tubes`, plan.tubes, stock.tube, stock.steel, gantry);
    kit.fixed(`${name}-bands`, plan.bands, stock.beam, stock.bronze, gantry);
    const lamps = createLampField(kit, stock, layout, `${name}-lamps`, plan.lamps, gantry, random);
    updaters.push((state) => {
      gantry.position.z = side * state.slide;
      lamps(state);
    });
  };
  buildGantry('gantry-starboard', 1);
  buildGantry('gantry-port', -1);

  const arms = layout.armCount * 2;
  const rams = 2 * (LEGS_PER_SIDE * 2 + CLAMPS_PER_SIDE + KEEL_STATIONS) + arms;
  const pads = 2 * (LEGS_PER_SIDE + CLAMPS_PER_SIDE + KEEL_STATIONS);
  const hydraulics = new Hydraulics(kit, stock, rams, pads);
  // Two beams per arm, one per trolley, two floodlights per gantry.
  const lights = new Lights(kit, stock, layout.u, arms * 2 + 2 + 4, FORKLIFTS * 3);

  updaters.push(
    createWalkers(layout, hydraulics),
    createSupports(layout, hydraulics),
    createArms(kit, stock, layout, hydraulics, lights, random),
    createWebs(kit, stock, layout),
    createForklifts(kit, stock, layout, lights),
    createInspection(kit, stock, layout, lights),
  );

  const state: PoseState = {
    closing: 0,
    wake: 0,
    service: 0,
    release: 0,
    loss: 0,
    dock: 0,
    slide: 0,
    cycle: 0,
    live: false,
  };
  let disposed = false;
  let posed = false;
  let lastPhase: VesselBedPhase = 'ready';
  let lastAmount = 0;
  let lastCycle = 0;
  let lastLive = false;

  const pose = (
    phase: VesselBedPhase,
    amount: number,
    seconds: number,
    reduced: boolean,
  ): void => {
    if (disposed) return;
    const safePhase = isPhase(phase) ? phase : 'ready';
    const safeAmount = Number.isNaN(amount) ? 0 : clamp01(amount);
    const live = !reduced;
    const wrapped = Number.isFinite(seconds)
      ? ((seconds % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS
      : 0;
    const cycle = live ? wrapped / LOOP_SECONDS : 0;
    if (
      posed &&
      safePhase === lastPhase &&
      safeAmount === lastAmount &&
      cycle === lastCycle &&
      live === lastLive
    ) {
      return;
    }
    posed = true;
    lastPhase = safePhase;
    lastAmount = safeAmount;
    lastCycle = cycle;
    lastLive = live;

    resolveState(state, layout, safePhase, safeAmount, cycle, live);
    const { batches } = kit;
    for (let i = 0; i < batches.length; i += 1) batches[i]?.rewind();
    for (let i = 0; i < updaters.length; i += 1) updaters[i]?.(state);
    for (let i = 0; i < batches.length; i += 1) batches[i]?.commit();
  };

  pose('ready', 0, 0, true);

  return {
    root,
    pose,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      kit.dispose();
    },
  };
}
