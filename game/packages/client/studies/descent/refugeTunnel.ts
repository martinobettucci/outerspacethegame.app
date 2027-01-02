/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * Civil-defence refuge tunnel for the optional evacuation mission.
 *
 * LOCAL AXES (units are those of the parent group)
 *   +Y up, ground at y = 0. The entrance looks towards -X; evacuees walk +X.
 *   Bunker: x in [-0.65, 0.65], z in [-0.58, 0.58], y in [0, 0.69].
 *   Queue:  roots start between x = -1.85 (tail) and x = -0.95 (head), close to
 *           z = 0. Keep that strip clear and level in the host scene.
 *
 * INTEGRATION
 *   const refuge = refugeTunnel(missionSeed);
 *   parent.add(refuge.group);                       // place/scale the group freely
 *   refuge.tick(elapsedSeconds, progress, reduced); // once per rendered frame
 *   parent.remove(refuge.group); refuge.dispose();
 *
 * STATUS INPUTS
 *   seconds  Absolute elapsed time, NOT a frame delta. It only feeds idle motion
 *            (fans, glances, weight shifts).
 *   progress Evacuation progress, clamped to 0..1. It alone decides where people
 *            are and whether the entrance is shut:
 *              0.00 - 0.90  six equal turns; one person enters, the rest close up
 *              0.90 - 0.96  the two armoured leaves slide shut
 *              0.94 - 1.00  the telescopic shutter comes down
 *   reduced  Reduced motion. Idle motion stops and progress is shown as settled
 *            steps (people admitted so far), without any in-between movement.
 *   Non-finite seconds or progress keep the last valid value.
 *
 * The pose is a pure function of the last valid inputs. Nothing is integrated from
 * frame to frame, so slow, irregular or high-refresh frames give the same picture.
 *
 * OWNERSHIP
 *   The module owns every geometry, material, instance buffer and the skeleton it
 *   creates. The host owns the group's transform and parent, plus anything it adds
 *   to the group. dispose() detaches and frees only what is owned here.
 *   No light, texture or renderer setting is created or changed.
 */
import * as THREE from 'three';

export interface RefugeTunnel {
  readonly group: THREE.Group;
  tick(seconds: number, progress: number, reduced: boolean): void;
  dispose(): void;
}

/** Public dimensions and milestones, in local units and progress respectively. */
export const REFUGE_TUNNEL_LAYOUT = Object.freeze({
  halfX: 0.65,
  halfZ: 0.58,
  height: 0.69,
  evacuees: 6,
  queueTailX: -1.85,
  queueHeadX: -0.95,
  /** Where the last evacuee stops, just behind the closed leaves. */
  thresholdX: -0.56,
  /** Everyone is inside from this progress onwards. */
  walkEnd: 0.9,
});

const LAYOUT = REFUGE_TUNNEL_LAYOUT;
const TAU = Math.PI * 2;

// Entrance, from the outside in: shutter, sliding leaves, facade.
const FACADE_X = -0.604;
const PASSAGE_HALF_Z = 0.155;
const PASSAGE_BACK_X = -0.065;
const FLOOR_TOP = 0.0025;

const LEAF_X = -0.616;
const LEAF_HALF_Z = 0.0815;
const LEAF_OPEN_Z = 0.2395;
const LEAF_CLOSED_Z = LEAF_HALF_Z;
const LEAVES_START = LAYOUT.walkEnd;
const LEAVES_SPAN = 0.06;

const PANELS = 3;
const PANEL_HEIGHT = 0.088;
const PANEL_OPEN_Y = 0.2505;
const PANEL_CLOSED_Y = 0.003;
const PANEL_PITCH = 0.081;
const PANEL_X = -0.6365;
const PANEL_LAYER = 0.0043;
const SHUTTER_START = 0.94;
const SHUTTER_SPAN = 0.06;

const FANS = 3;
const FAN_FIRST_X = -0.17;
const FAN_PITCH = 0.21;
const FAN_Y = 0.628;

// Queue choreography.
const QUEUE_PITCH = 0.18;
const INSIDE_PITCH = 0.08;
const LANE_Z = 0.07;
const LANE_FROM_X = -0.9;
const LANE_RUN = 0.22;
const SHUFFLE_CYCLES = 2;
const ENTRY_STRIDE = 0.09;
/** Knots of the entry walk: brisk approach, careful doorway, then make room. */
const DOOR_IN_U = 0.38;
const DOOR_IN_X = -0.7;
const DOOR_OUT_U = 0.72;
const DOOR_OUT_X = -0.6;
const DOOR_SPEED = (DOOR_OUT_X - DOOR_IN_X) / (DOOR_OUT_U - DOOR_IN_U);

// Body proportions of a 0.18-unit adult.
const HIP_Y = 0.088;
const ANKLE_Y = 0.008;
const THIGH = 0.043;
const SHIN = 0.042;
const SHOULDER_Y = 0.048;
const NECK_Y = 0.062;
const HAND_Y = -0.062;
const STEP_LIFT = 0.014;

/**
 * Idle motion repeats over this many seconds. Every frequency is a whole number of
 * cycles per loop, so wrapping large times is seamless.
 */
const LOOP_SECONDS = 240;

const BONE_NAMES = [
  'root',
  'torso',
  'head',
  'outerArm',
  'innerArm',
  'outerThigh',
  'outerShin',
  'outerFoot',
  'innerThigh',
  'innerShin',
  'innerFoot',
  'bag',
] as const;
type BoneName = (typeof BONE_NAMES)[number];

type Point = readonly [x: number, y: number, z: number];
type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
type Luggage = 'trolley' | 'backpack' | 'duffel' | 'jerrycan' | 'bundle' | 'case';
type Headwear = 'beanie' | 'hood' | 'bob' | 'cap' | 'bun' | 'short';

interface Profile {
  readonly luggage: Luggage;
  readonly headwear: Headwear;
  /** Coat length below the hips. */
  readonly hem: number;
  /** Shoulder width factor. */
  readonly build: number;
}

/** Queue order. The last person carries nothing that trails behind the doors. */
const PROFILES: readonly Profile[] = [
  { luggage: 'trolley', headwear: 'beanie', hem: 0.044, build: 1.02 },
  { luggage: 'backpack', headwear: 'hood', hem: 0.022, build: 0.96 },
  { luggage: 'duffel', headwear: 'bob', hem: 0.034, build: 0.94 },
  { luggage: 'jerrycan', headwear: 'cap', hem: 0.02, build: 1.1 },
  { luggage: 'bundle', headwear: 'bun', hem: 0.05, build: 0.95 },
  { luggage: 'case', headwear: 'short', hem: 0.03, build: 1.04 },
];

const COATS = ['#46688a', '#b4553c', '#77864d', '#cba45a', '#83587f', '#3f8280'] as const;
const TROUSERS = ['#30353d', '#4c443a', '#3b4552', '#564a45', '#2f3a38', '#454350'] as const;
const SKINS = ['#efc6a2', '#d59d75', '#ab724c', '#805036', '#5f3c29', '#e2b08b'] as const;
const HAIRS = ['#211c19', '#4d3323', '#8d8983', '#6d4124', '#2c2b2e', '#ad8a55'] as const;
const BAGS = ['#8a4038', '#42664f', '#8c6c4c', '#4c7090', '#b58c40', '#55515f'] as const;

const OLIVE = '#6f735a';
const OLIVE_DARK = '#565a43';
const OLIVE_LIGHT = '#84886b';
const EARTH = '#4d4a3e';
const ROCK = '#666458';
const AMBER = '#be6b2a';
const AMBER_DEEP = '#9c4724';
const CERAMIC = '#d8d3c4';
const CERAMIC_SHADE = '#bdb8a8';
const STEEL = '#8d9294';
const STEEL_DARK = '#4a4f50';
const CHROME = '#c9ced0';
const LINING = '#d8c6a0';
const LAMP = '#fff0cf';
const SHOE = '#26231f';

const SIDES = [-1, 1] as const;

// ---------------------------------------------------------------------------
// Small pure helpers
// ---------------------------------------------------------------------------

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

/** Clamped smoothstep. */
function smooth(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function mix(from: number, to: number, amount: number): number {
  return from + (to - from) * amount;
}

/** Cubic Hermite segment with slopes expressed per unit of u. */
function hermite(
  u: number,
  u0: number,
  u1: number,
  x0: number,
  x1: number,
  m0: number,
  m1: number,
): number {
  const width = u1 - u0;
  const t = clamp01((u - u0) / width);
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * x0 +
    (t3 - 2 * t2 + t) * width * m0 +
    (3 * t2 - 2 * t3) * x1 +
    (t3 - t2) * width * m1
  );
}

/** Periodic idle wave; `cycles` is a whole number per loop. */
function wave(seconds: number, cycles: number, phase: number): number {
  return Math.sin((seconds / LOOP_SECONDS) * TAU * cycles + phase);
}

function wrapSeconds(seconds: number): number {
  return ((seconds % LOOP_SECONDS) + LOOP_SECONDS) % LOOP_SECONDS;
}

/** Last settled moment at or before `progress`: whole admissions, then shut. */
function settledProgress(progress: number): number {
  if (progress >= 1 - 1e-6) return 1;
  const turns = Math.floor(Math.min(progress / LAYOUT.walkEnd, 1) * LAYOUT.evacuees + 1e-6);
  return (turns / LAYOUT.evacuees) * LAYOUT.walkEnd;
}

function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new RangeError(`refugeTunnel: no item at ${index}`);
  return item;
}

/** mulberry32, seeded from any number; non-finite seeds behave like 0. */
function seededRandom(seed: number): () => number {
  const safe = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(safe);
  let state = ((whole >>> 0) ^ Math.floor((safe - whole) * 0x1_0000_0000)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const a = at(copy, i);
    copy[i] = at(copy, j);
    copy[j] = a;
  }
  return copy;
}

function between(random: () => number, low: number, high: number): number {
  return low + (high - low) * random();
}

function wholeBetween(random: () => number, low: number, high: number): number {
  return Math.floor(between(random, low, high + 1));
}

function varied(color: string, random: () => number, amount: number): THREE.Color {
  return new THREE.Color(color).multiplyScalar(1 + (random() - 0.5) * amount);
}

// ---------------------------------------------------------------------------
// Geometry assembly (construction time only)
// ---------------------------------------------------------------------------

function place(
  x: number,
  y: number,
  z: number,
  rotation: Point = [0, 0, 0],
  scale: Point = [1, 1, 1],
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    new THREE.Vector3(...scale),
  );
}

/** Rect mirrored to one side of the XY plane; `near` and `far` are distances. */
function sideRect(x0: number, x1: number, near: number, far: number, side: number): Rect {
  return side > 0 ? [x0, x1, near, far] : [x0, x1, -far, -near];
}

/** Merges coloured solids into one buffer so that a whole material is one draw. */
class SolidBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly boneIndices: number[] = [];
  private readonly boneWeights: number[] = [];
  private readonly tint = new THREE.Color();
  private bone = -1;

  /** Following solids follow this bone rigidly; they are authored in its space. */
  follow(bone: number): this {
    this.bone = bone;
    return this;
  }

  add(source: THREE.BufferGeometry, color: THREE.ColorRepresentation, matrix?: THREE.Matrix4): this {
    if (matrix) source.applyMatrix4(matrix);
    this.tint.set(color);
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const offset = this.positions.length / 3;
    for (let i = 0; i < position.count; i += 1) {
      this.vertex(
        position.getX(i),
        position.getY(i),
        position.getZ(i),
        normal.getX(i),
        normal.getY(i),
        normal.getZ(i),
      );
    }
    const index = source.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 1) {
      this.indices.push(offset + (index ? index.getX(i) : i));
    }
    source.dispose();
    return this;
  }

  /** Flat quad, counter-clockwise when seen from outside. */
  quad(a: Point, b: Point, c: Point, d: Point, color: THREE.ColorRepresentation): this {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz) || 1;
    this.tint.set(color);
    const offset = this.positions.length / 3;
    for (const p of [a, b, c, d]) {
      this.vertex(p[0], p[1], p[2], nx / length, ny / length, nz / length);
    }
    this.indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
    return this;
  }

  /** Closed solid joining two axis-aligned rectangles; every face stays planar. */
  frustum(bottom: Rect, y0: number, top: Rect, y1: number, color: THREE.ColorRepresentation): this {
    const [a0, a1, c0, c1] = bottom;
    const [b0, b1, d0, d1] = top;
    this.quad([a0, y0, c0], [a0, y0, c1], [b0, y1, d1], [b0, y1, d0], color);
    this.quad([a1, y0, c1], [a1, y0, c0], [b1, y1, d0], [b1, y1, d1], color);
    this.quad([a0, y0, c1], [a1, y0, c1], [b1, y1, d1], [b0, y1, d1], color);
    this.quad([a1, y0, c0], [a0, y0, c0], [b0, y1, d0], [b1, y1, d0], color);
    this.quad([b0, y1, d1], [b1, y1, d1], [b1, y1, d0], [b0, y1, d0], color);
    this.quad([a0, y0, c0], [a1, y0, c0], [a1, y0, c1], [a0, y0, c1], color);
    return this;
  }

  block(rect: Rect, y0: number, y1: number, color: THREE.ColorRepresentation): this {
    return this.frustum(rect, y0, rect, y1, color);
  }

  /** Extrudes a convex XY outline along Z; outline is counter-clockwise from +Z. */
  prism(
    outline: readonly (readonly [x: number, y: number])[],
    z0: number,
    z1: number,
    color: THREE.ColorRepresentation,
  ): this {
    const first = at(outline, 0);
    for (let i = 0; i < outline.length; i += 1) {
      const a = at(outline, i);
      const b = at(outline, (i + 1) % outline.length);
      this.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], color);
      if (i > 0 && i < outline.length - 1) {
        this.triangle([first[0], first[1], z1], [a[0], a[1], z1], [b[0], b[1], z1], color);
        this.triangle([first[0], first[1], z0], [b[0], b[1], z0], [a[0], a[1], z0], color);
      }
    }
    return this;
  }

  /** Upright collar with a real wall thickness, open at the bottom. */
  collar(
    x: number,
    z: number,
    inner: number,
    outer: number,
    y0: number,
    y1: number,
    segments: number,
    color: THREE.ColorRepresentation,
  ): this {
    for (let i = 0; i < segments; i += 1) {
      const a = (i / segments) * TAU;
      const b = ((i + 1) / segments) * TAU;
      const on = (radius: number, angle: number, y: number): Point => [
        x + Math.cos(angle) * radius,
        y,
        z + Math.sin(angle) * radius,
      ];
      this.quad(on(outer, a, y0), on(outer, a, y1), on(outer, b, y1), on(outer, b, y0), color);
      this.quad(on(inner, b, y0), on(inner, b, y1), on(inner, a, y1), on(inner, a, y0), color);
      this.quad(on(inner, a, y1), on(inner, b, y1), on(outer, b, y1), on(outer, a, y1), color);
    }
    return this;
  }

  /** Rounded rod between two points. */
  rod(from: Point, to: Point, radius: number, color: THREE.ColorRepresentation, sides = 7): this {
    const start = new THREE.Vector3(...from);
    const direction = new THREE.Vector3(...to).sub(start);
    const length = Math.max(direction.length(), 1e-6);
    const centre = start.clone().addScaledVector(direction, 0.5);
    direction.divideScalar(length);
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
    return this.add(
      new THREE.CapsuleGeometry(radius, length, 2, sides),
      color,
      new THREE.Matrix4().compose(centre, turn, new THREE.Vector3(1, 1, 1)),
    );
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    if (this.boneIndices.length > 0) {
      geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.boneIndices, 4));
      geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.boneWeights, 4));
    }
    geometry.setIndex(this.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private triangle(a: Point, b: Point, c: Point, color: THREE.ColorRepresentation): void {
    this.tint.set(color);
    const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) >= 0 ? 1 : -1;
    const offset = this.positions.length / 3;
    for (const p of [a, b, c]) this.vertex(p[0], p[1], p[2], 0, 0, nz);
    this.indices.push(offset, offset + 1, offset + 2);
  }

  private vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number): void {
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.colors.push(this.tint.r, this.tint.g, this.tint.b);
    if (this.bone >= 0) {
      this.boneIndices.push(this.bone, 0, 0, 0);
      this.boneWeights.push(1, 0, 0, 0);
    }
  }
}

// ---------------------------------------------------------------------------
// Bunker
// ---------------------------------------------------------------------------

/** Earth berm, reinforced casemate and portal: everything matt. */
function buildMasonry(random: () => number): THREE.BufferGeometry {
  const b = new SolidBuilder();
  for (const side of SIDES) {
    // The berm leaves the passage free: two flanks, and a rear block further down.
    b.frustum(
      sideRect(-0.5, 0.65, 0.18, 0.58, side),
      0,
      sideRect(-0.42, 0.53, 0.18, 0.46, side),
      0.31,
      varied(EARTH, random, 0.08),
    );
    b.block(sideRect(FACADE_X, -0.42, 0.165, 0.33, side), 0, 0.25, OLIVE);
    const [, , z0, z1] = sideRect(0, 0, 0.333, 0.365, side);
    b.prism(
      [
        [-0.62, 0],
        [-0.42, 0],
        [-0.42, 0.15],
        [-0.62, 0.05],
      ],
      z0,
      z1,
      OLIVE_DARK,
    );
    for (const x of [-0.22, 0.02, 0.26]) {
      b.frustum(
        sideRect(x - 0.03, x + 0.03, 0.3, 0.445, side),
        0.27,
        sideRect(x - 0.022, x + 0.022, 0.28, 0.35, side),
        0.49,
        OLIVE_LIGHT,
      );
    }
  }
  b.prism(
    [
      [-0.04, 0],
      [0.65, 0],
      [0.53, 0.31],
      [-0.04, 0.31],
    ],
    -0.18,
    0.18,
    EARTH,
  );
  b.block([FACADE_X, -0.42, -0.33, 0.33], 0.25, 0.36, OLIVE);
  b.frustum([-0.46, 0.5, -0.42, 0.42], 0.27, [-0.38, 0.42, -0.33, 0.33], 0.5, OLIVE);
  b.block([-0.32, 0.36, -0.28, 0.28], 0.518, 0.534, OLIVE_DARK);

  // Gabion strapping, worn mortar courses and aggregate along both revetments.
  for (const s of SIDES) {
    for (let n = 0; n < 6; n++) {
      const level = 0.032 + 0.046 * n;
      const rise = level / 0.31;
      const far = 0.58 - 0.12 * rise;
      const left = -0.49 + 0.08 * rise;
      const span = 1.13 - 0.2 * rise;
      b.block(
        sideRect(left, left + span, far - 0.014, far + 0.002, s),
        level - 0.01,
        level + 0.009,
        '#302f2b',
      );
      for (let index = 0; index < 9; index++) {
        const x = left + (index * span) / 9;
        b.frustum(
          sideRect(x, x + span / 9 - 0.003, far - 0.03, far + 0.011, s),
          level - 0.018,
          sideRect(x + 0.003, x + span / 9 - 0.005, far - 0.03, far + 0.001, s),
          level + 0.018,
          varied(index % 4 === 0 ? '#565347' : '#706958', random, 0.21),
        );
      }
    }
    for (let j = 0; j <= 4; j++) {
      const x = -0.446 + 0.243 * j;
      const end = x * 0.86;
      b.rod([x, 0.016, 0.567 * s], [end, 0.314, 0.466 * s], 0.011, STEEL_DARK);
      b.block(sideRect(end - 0.024, end + 0.024, 0.403, 0.47, s), 0.308, 0.322, OLIVE_DARK);
    }
    b.rod([-0.4, 0.323, 0.465 * s], [0.5, 0.323, 0.465 * s], 0.008, STEEL);
    for (let j = 0; j < 3; j++) {
      const x = -0.215 + 0.24 * j;
      b.block(sideRect(x - 0.021, x + 0.021, 0.396, 0.428, s), 0.33, 0.345, AMBER_DEEP);
      b.block(sideRect(x - 0.012, x + 0.012, 0.396, 0.429, s), 0.346, 0.354, CERAMIC_SHADE);
    }
  }
  // Half-buried stones break the berm outline; they never leave the footprint.
  for (let i = 0; i < 84; i += 1) {
    const climb = between(random, 0.32, 0.88);
    const radius = between(random, 0.006, 0.018);
    const y = 0.31 * climb;
    const along = random();
    const face = i % 3;
    const x = face === 2 ? 0.65 - 0.12 * climb : mix(-0.36, 0.46, along);
    const z = face === 2 ? mix(-0.4, 0.4, along) : (face === 0 ? -1 : 1) * (0.58 - 0.12 * climb);
    b.add(
      new THREE.IcosahedronGeometry(radius, 0),
      varied(ROCK, random, 0.3),
      place(x, y, z, [random() * TAU, random() * TAU, random() * TAU]),
    );
  }
  return b.build();
}

/** Layered ceramic armour and the amber hood: smooth, slightly glossy. */
function buildCeramics(random: () => number): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.frustum([-0.365, 0.405, -0.315, 0.315], 0.498, [-0.35, 0.39, -0.3, 0.3], 0.522, CERAMIC_SHADE);
  const columns = 4;
  const rows = 3;
  const gap = 0.006;
  const width = 0.66 / columns;
  const depth = 0.54 / rows;
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const x0 = -0.31 + column * width + gap / 2;
      const x1 = x0 + width - gap;
      const z0 = -0.27 + row * depth + gap / 2;
      const z1 = z0 + depth - gap;
      b.frustum(
        [x0, x1, z0, z1],
        0.53,
        [x0 + 0.005, x1 - 0.005, z0 + 0.005, z1 - 0.005],
        0.553,
        varied(CERAMIC, random, 0.12),
      );
    }
  }
  const bays = [
    [-0.36, -0.26],
    [-0.18, -0.02],
    [0.06, 0.22],
    [0.3, 0.41],
  ] as const;
  for (const side of SIDES) {
    for (const [x0, x1] of bays) {
      // Shingled plates between the buttresses.
      b.frustum(
        sideRect(x0, x1, 0.35, 0.409, side),
        0.33,
        sideRect(x0, x1, 0.34, 0.385, side),
        0.385,
        varied(CERAMIC, random, 0.12),
      );
      b.frustum(
        sideRect(x0, x1, 0.33, 0.383, side),
        0.395,
        sideRect(x0, x1, 0.32, 0.363, side),
        0.445,
        varied(CERAMIC_SHADE, random, 0.12),
      );
    }
    const [, , z0, z1] = sideRect(0, 0, 0.335, 0.35, side);
    b.prism(
      [
        [-0.643, 0.3],
        [-0.4, 0.16],
        [-0.38, 0.455],
        [-0.643, 0.354],
      ],
      z0,
      z1,
      AMBER_DEEP,
    );
  }
  b.prism(
    [
      [-0.648, 0.352],
      [-0.38, 0.455],
      [-0.38, 0.5],
      [-0.638, 0.398],
      [-0.648, 0.385],
    ],
    -0.35,
    0.35,
    AMBER,
  );
  for (const z of [-0.21, 0, 0.21]) {
    b.prism(
      [
        [-0.62, 0.402],
        [-0.4, 0.489],
        [-0.4, 0.501],
        [-0.62, 0.416],
      ],
      z - 0.012,
      z + 0.012,
      AMBER_DEEP,
    );
  }
  return b.build();
}

/** Threshold, shutter guides, hydraulic barrels and fan housings. */
function buildSteelwork(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.block([-0.65, FACADE_X, -0.178, 0.178], 0, FLOOR_TOP, STEEL_DARK);
  for (const side of SIDES) {
    b.block(sideRect(-0.648, -0.634, 0.164, 0.172, side), 0, 0.23, STEEL);
    b.block(sideRect(-0.648, -0.6285, 0.178, 0.202, side), 0, 0.01, STEEL_DARK);
    b.add(
      new THREE.CylinderGeometry(0.0085, 0.0085, 0.217, 10),
      AMBER_DEEP,
      place(-0.6375, 0.1165, side * 0.19),
    );
    b.add(
      new THREE.CylinderGeometry(0.0089, 0.0089, 0.01, 10),
      STEEL_DARK,
      place(-0.6375, 0.227, side * 0.19),
    );
    // Bracing pistons between the wing walls and the hood cheeks.
    b.rod([-0.47, 0.13, side * 0.363], [-0.54, 0.235, side * 0.363], 0.0115, STEEL_DARK, 9);
    b.rod([-0.54, 0.235, side * 0.363], [-0.605, 0.3325, side * 0.363], 0.006, CHROME, 8);
    b.block(sideRect(-0.617, -0.593, 0.348, 0.372, side), 0.322, 0.345, STEEL_DARK);
  }
  for (let i = 0; i < FANS; i += 1) {
    const x = FAN_FIRST_X + i * FAN_PITCH;
    b.add(new THREE.CylinderGeometry(0.086, 0.094, 0.05, 20), STEEL_DARK, place(x, 0.575, 0));
    b.collar(x, 0, 0.08, 0.089, 0.6, 0.674, 20, STEEL);
    for (const angle of [Math.PI / 4, -Math.PI / 4]) {
      b.add(new THREE.BoxGeometry(0.168, 0.006, 0.008), STEEL, place(x, 0.671, 0, [0, angle, 0]));
    }
    b.add(new THREE.CylinderGeometry(0.016, 0.019, 0.03, 12), AMBER_DEEP, place(x, 0.675, 0));
  }
  return b.build();
}

/** Passage lining; its faint emission keeps the recess legible without a light. */
function buildLining(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  const outer = PASSAGE_HALF_Z + 0.01;
  for (const side of SIDES) {
    b.block(sideRect(-0.6, PASSAGE_BACK_X, PASSAGE_HALF_Z, outer, side), 0, 0.25, LINING);
    for (const x of [-0.46, -0.32, -0.18]) {
      b.block(sideRect(x, x + 0.014, 0.15, 0.156, side), 0.004, 0.24, '#b79f74');
    }
  }
  b.block([-0.6, PASSAGE_BACK_X, -PASSAGE_HALF_Z, PASSAGE_HALF_Z], 0.24, 0.25, LINING);
  b.block([FACADE_X, PASSAGE_BACK_X, -PASSAGE_HALF_Z, PASSAGE_HALF_Z], 0, FLOOR_TOP, '#8b7a5c');
  b.block([PASSAGE_BACK_X, PASSAGE_BACK_X + 0.01, -outer, outer], 0, 0.25, '#f0ddb2');
  return b.build();
}

/** Steady lamps: jambs, ceiling, floor guides and hood markers. */
function buildLamps(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  for (const side of SIDES) {
    b.block(sideRect(-0.598, -0.588, 0.149, 0.1555, side), 0.02, 0.222, LAMP);
    b.block(sideRect(-0.57, -0.1, 0.05, 0.066, side), 0.234, 0.2405, LAMP);
    b.block(sideRect(-0.585, -0.1, 0.139, 0.146, side), 0.002, 0.005, LAMP);
    b.block(sideRect(-0.634, -0.618, 0.07, 0.26, side), 0.346, 0.361, LAMP);
  }
  for (const z of [-0.27, 0, 0.27]) {
    b.block([-0.65, -0.646, z - 0.026, z + 0.026], 0.362, 0.376, LAMP);
  }
  return b.build();
}

/** One armoured leaf, symmetric in Z so that both instances share it unmirrored. */
function buildLeaf(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.block([-0.008, 0.008, -LEAF_HALF_Z, LEAF_HALF_Z], 0.004, 0.249, OLIVE);
  for (const y of [0.032, 0.118, 0.204]) {
    b.block([-0.0125, -0.007, -0.074, 0.074], y, y + 0.016, OLIVE_LIGHT);
  }
  for (const z of [-0.068, 0, 0.068]) {
    b.block([-0.011, -0.007, z - 0.006, z + 0.006], 0.014, 0.24, OLIVE_DARK);
  }
  for (const z of [-0.036, 0.036]) {
    for (const y of [0.083, 0.169]) {
      b.add(
        new THREE.CylinderGeometry(0.008, 0.008, 0.004, 8),
        STEEL,
        place(-0.0095, y, z, [0, 0, Math.PI / 2]),
      );
    }
  }
  return b.build();
}

/** One telescopic shutter section; the origin is the middle of its lower edge. */
function buildPanel(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.block([-0.0009, 0.0009, -0.163, 0.163], 0, PANEL_HEIGHT, OLIVE_DARK);
  b.block([-0.0019, 0.0019, -0.163, 0.163], 0, 0.014, AMBER);
  for (const y of [0.026, 0.046, 0.066]) {
    b.block([-0.0018, 0.0018, -0.16, 0.16], y, y + 0.011, OLIVE_LIGHT);
  }
  return b.build();
}

/** Lift rods, authored extended (shutter raised); they sink into the barrels. */
function buildLiftRods(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  for (const side of SIDES) {
    b.add(
      new THREE.CylinderGeometry(0.0052, 0.0052, 0.155, 9),
      CHROME,
      place(-0.6375, 0.2475, side * 0.19),
    );
    b.block(sideRect(-0.6465, -0.632, 0.164, 0.2, side), 0.32, 0.3385, STEEL_DARK);
  }
  return b.build();
}

function buildRotor(): THREE.BufferGeometry {
  const b = new SolidBuilder();
  b.add(new THREE.CylinderGeometry(0.018, 0.02, 0.026, 12), STEEL_DARK);
  const blades = 5;
  for (let i = 0; i < blades; i += 1) {
    const angle = (i / blades) * TAU;
    const pitched = place(0.045, 0, 0, [0.5, 0, 0]);
    // One lighter blade makes the slow rotation readable from afar.
    b.add(
      new THREE.BoxGeometry(0.058, 0.003, 0.026),
      i === 0 ? AMBER : STEEL,
      new THREE.Matrix4().makeRotationY(angle).multiply(pitched),
    );
  }
  return b.build();
}

// ---------------------------------------------------------------------------
// Evacuees
// ---------------------------------------------------------------------------

interface Leg {
  readonly thigh: THREE.Bone;
  readonly shin: THREE.Bone;
  readonly foot: THREE.Bone;
  /** Position in the step cycle while standing (0..0.5 is ground contact). */
  readonly offset: number;
}

interface Evacuee {
  readonly index: number;
  readonly luggage: Luggage;
  readonly scale: number;
  /** Side of the passage this person keeps to; luggage is carried outwards. */
  readonly lane: number;
  readonly queueZ: number;
  readonly insideX: number;
  readonly entryStride: number;
  readonly doorOutSpeed: number;
  readonly restGlance: number;
  readonly slowGlance: number;
  readonly quickGlance: number;
  readonly sway: number;
  readonly phase: number;
  readonly root: THREE.Bone;
  readonly torso: THREE.Bone;
  readonly head: THREE.Bone;
  readonly outerArm: THREE.Bone;
  readonly innerArm: THREE.Bone;
  readonly outerLeg: Leg;
  readonly innerLeg: Leg;
  readonly bag: THREE.Bone;
  // Mutable walk state, rewritten in place by locateEvacuee().
  x: number;
  walked: number;
  span: number;
  stride: number;
}

interface Outfit {
  readonly coat: string;
  readonly trousers: string;
  readonly skin: string;
  readonly hair: string;
  readonly bag: string;
}

function boneIndex(evacuee: number, name: BoneName): number {
  return evacuee * BONE_NAMES.length + BONE_NAMES.indexOf(name);
}

function dressHead(b: SolidBuilder, headwear: Headwear, outfit: Outfit): void {
  b.add(
    new THREE.SphereGeometry(0.0125, 9, 7),
    outfit.skin,
    place(0.0015, 0.0125, 0, [0, 0, 0], [0.96, 1.15, 0.92]),
  );
  const hairCap = (radius: number, tilt: number, color: string): void => {
    b.add(
      new THREE.SphereGeometry(radius, 9, 5, 0, TAU, 0, Math.PI * 0.55),
      color,
      place(-0.0005, 0.0135, 0, [0, 0, tilt], [1, 1.12, 1]),
    );
  };
  switch (headwear) {
    case 'beanie':
      hairCap(0.0138, 0.12, outfit.bag);
      b.add(
        new THREE.CylinderGeometry(0.0142, 0.0142, 0.0045, 9),
        outfit.bag,
        place(0, 0.0155, 0, [0, 0, 0.12]),
      );
      break;
    case 'hood':
      b.add(
        new THREE.SphereGeometry(0.0152, 9, 7),
        outfit.coat,
        place(-0.0042, 0.0122, 0, [0, 0, 0], [0.92, 1.08, 1]),
      );
      break;
    case 'bob':
      hairCap(0.0138, 0.4, outfit.hair);
      b.add(
        new THREE.SphereGeometry(0.0125, 8, 6),
        outfit.hair,
        place(-0.005, 0.0085, 0, [0, 0, 0], [0.75, 1.05, 1.12]),
      );
      break;
    case 'cap':
      hairCap(0.0132, 0.45, outfit.hair);
      b.add(new THREE.CylinderGeometry(0.0125, 0.0138, 0.006, 9), outfit.trousers, place(0, 0.0238, 0));
      b.add(
        new THREE.BoxGeometry(0.011, 0.002, 0.018),
        outfit.trousers,
        place(0.0165, 0.0218, 0, [0, 0, -0.12]),
      );
      break;
    case 'bun':
      hairCap(0.0137, 0.35, outfit.hair);
      b.add(new THREE.SphereGeometry(0.0064, 7, 5), outfit.hair, place(-0.0145, 0.0185, 0));
      break;
    case 'short':
      hairCap(0.0136, 0.42, outfit.hair);
      break;
  }
}

function dressArms(
  b: SolidBuilder,
  evacuee: number,
  luggage: Luggage,
  outfit: Outfit,
  lane: number,
): void {
  for (const name of ['outerArm', 'innerArm'] as const) {
    const side = name === 'outerArm' ? lane : -lane;
    b.follow(boneIndex(evacuee, name));
    let elbow: Point = [-0.003, -0.031, 0];
    let hand: Point = [0.01, -0.057, 0];
    if (luggage === 'backpack') {
      elbow = [-0.006, -0.029, side * 0.003];
      hand = [0.02, -0.014, -side * 0.008];
    } else if (luggage === 'bundle') {
      elbow = [0.002, -0.03, side * 0.003];
      hand = [0.029, -0.032, -side * 0.012];
    } else if (name === 'outerArm') {
      elbow = [0, -0.031, 0];
      hand = [0, HAND_Y + 0.003, 0];
    }
    b.rod([0, 0, 0], elbow, 0.0082, outfit.coat);
    b.rod(elbow, hand, 0.0068, outfit.coat);
    b.add(new THREE.SphereGeometry(0.0064, 6, 5), outfit.skin, place(...hand));
  }
}

function packLuggage(
  b: SolidBuilder,
  evacuee: number,
  luggage: Luggage,
  outfit: Outfit,
  lane: number,
): void {
  const torso = boneIndex(evacuee, 'torso');
  const bag = boneIndex(evacuee, 'bag');
  const out = lane * 0.006;
  switch (luggage) {
    case 'trolley':
      // Authored upright from the axle; the bone tilts it towards the hand.
      b.follow(bag);
      b.add(new THREE.BoxGeometry(0.022, 0.052, 0.034), outfit.bag, place(0, 0.032, 0));
      b.add(new THREE.BoxGeometry(0.0245, 0.004, 0.0355), SHOE, place(0, 0.022, 0));
      b.add(new THREE.BoxGeometry(0.0245, 0.004, 0.0355), SHOE, place(0, 0.044, 0));
      for (const z of [-0.009, 0.009]) {
        b.rod([0, 0.056, z], [0, 0.089, z], 0.0013, STEEL, 5);
        b.add(
          new THREE.CylinderGeometry(0.006, 0.006, 0.005, 9),
          SHOE,
          place(0, 0, z * 1.4, [Math.PI / 2, 0, 0]),
        );
      }
      b.rod([0, 0.0895, -0.01], [0, 0.0895, 0.01], 0.0022, SHOE, 5);
      break;
    case 'backpack':
      b.follow(torso);
      b.add(
        new THREE.CapsuleGeometry(0.0155, 0.02, 3, 8),
        outfit.bag,
        place(-0.028, 0.03, 0, [0, 0, 0], [0.8, 1, 1.25]),
      );
      b.add(new THREE.BoxGeometry(0.009, 0.017, 0.026), outfit.trousers, place(-0.0415, 0.022, 0));
      for (const z of [-0.0145, 0.0145]) {
        b.rod([-0.012, 0.059, z], [0.0175, 0.047, z], 0.0026, SHOE, 5);
        b.rod([0.0175, 0.047, z], [0.0165, 0.018, z], 0.0026, SHOE, 5);
      }
      break;
    case 'duffel':
      b.follow(bag);
      b.add(
        new THREE.CapsuleGeometry(0.0125, 0.028, 3, 8),
        outfit.bag,
        place(0, -0.025, out, [0, 0, Math.PI / 2]),
      );
      for (const x of [-0.011, 0.011]) {
        b.rod([x, -0.013, out], [x * 0.25, 0, 0], 0.0018, SHOE, 5);
      }
      break;
    case 'jerrycan':
      b.follow(bag);
      b.add(new THREE.BoxGeometry(0.027, 0.034, 0.016), outfit.bag, place(0, -0.027, out));
      b.add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.007, 7), SHOE, place(0.009, -0.008, out));
      b.rod([-0.009, -0.01, out], [-0.002, 0, 0], 0.002, SHOE, 5);
      b.rod([0.004, -0.01, out], [0.001, 0, 0], 0.002, SHOE, 5);
      // Bedroll strapped across the back.
      b.follow(torso);
      b.rod([-0.028, 0.036, -0.02], [-0.028, 0.036, 0.02], 0.0125, outfit.bag, 9);
      for (const z of [-0.012, 0.012]) {
        b.add(
          new THREE.CylinderGeometry(0.0132, 0.0132, 0.004, 9),
          SHOE,
          place(-0.028, 0.036, z, [Math.PI / 2, 0, 0]),
        );
      }
      break;
    case 'bundle':
      b.follow(torso);
      b.add(
        new THREE.CapsuleGeometry(0.0145, 0.022, 3, 9),
        outfit.bag,
        place(0.031, 0.024, 0, [Math.PI / 2, 0, 0], [0.9, 1, 1]),
      );
      b.add(
        new THREE.CapsuleGeometry(0.009, 0.026, 3, 8),
        CERAMIC_SHADE,
        place(0.028, 0.041, 0, [Math.PI / 2, 0, 0]),
      );
      break;
    case 'case':
      b.follow(bag);
      b.add(new THREE.BoxGeometry(0.056, 0.036, 0.014), outfit.bag, place(0, -0.028, out));
      b.add(new THREE.BoxGeometry(0.0575, 0.003, 0.0155), STEEL, place(0, -0.022, out));
      for (const x of [-0.009, 0.009]) {
        b.rod([x, -0.01, out], [x * 0.8, 0, 0], 0.0018, SHOE, 5);
      }
      break;
  }
}

function dressEvacuee(
  b: SolidBuilder,
  evacuee: number,
  profile: Profile,
  outfit: Outfit,
  lane: number,
): void {
  const { build, hem } = profile;
  b.follow(boneIndex(evacuee, 'torso'));
  b.add(
    new THREE.CylinderGeometry(0.0255, 0.0232, 0.062, 10),
    outfit.coat,
    place(0, 0.025, 0, [0, 0, 0], [0.7, 1, build]),
  );
  b.add(
    new THREE.SphereGeometry(0.0262, 10, 6),
    outfit.coat,
    place(0, 0.05, 0, [0, 0, 0], [0.68, 0.4, build]),
  );
  b.add(
    new THREE.CylinderGeometry(0.0236, 0.0285, hem, 10),
    outfit.coat,
    place(0, 0.002 - hem / 2, 0, [0, 0, 0], [0.76, 1, build]),
  );
  b.rod([0, 0.054, 0], [0.001, 0.064, 0], 0.0064, outfit.skin);
  if (profile.headwear === 'bun' || profile.headwear === 'beanie') {
    b.add(
      new THREE.TorusGeometry(0.0098, 0.0042, 5, 10),
      outfit.bag,
      place(0.001, 0.061, 0, [Math.PI / 2, 0, 0]),
    );
  }

  b.follow(boneIndex(evacuee, 'head'));
  dressHead(b, profile.headwear, outfit);
  dressArms(b, evacuee, profile.luggage, outfit, lane);

  for (const side of ['outer', 'inner'] as const) {
    b.follow(boneIndex(evacuee, `${side}Thigh`));
    b.rod([0, 0, 0], [0, -THIGH, 0], 0.0092, outfit.trousers);
    b.follow(boneIndex(evacuee, `${side}Shin`));
    b.rod([0, 0, 0], [0, -SHIN, 0], 0.0072, outfit.trousers);
    b.follow(boneIndex(evacuee, `${side}Foot`));
    b.add(new THREE.BoxGeometry(0.028, 0.01, 0.0125), SHOE, place(0.006, -0.003, 0));
  }
  packLuggage(b, evacuee, profile.luggage, outfit, lane);
}

/** Creates one rig; bones are appended to `bones` in BONE_NAMES order. */
function rigEvacuee(
  index: number,
  profile: Profile,
  lane: number,
  random: () => number,
  bones: THREE.Bone[],
): Evacuee {
  const make = (name: BoneName): THREE.Bone => {
    const bone = new THREE.Bone();
    bone.name = `evacuee-${index}:${name}`;
    bones.push(bone);
    return bone;
  };
  // Creation order is BONE_NAMES order: skin indices depend on it.
  const root = make('root');
  const torso = make('torso');
  const head = make('head');
  const outerArm = make('outerArm');
  const innerArm = make('innerArm');
  const makeLeg = (prefix: 'outer' | 'inner', side: number, offset: number): Leg => {
    const thigh = make(`${prefix}Thigh`);
    const shin = make(`${prefix}Shin`);
    const foot = make(`${prefix}Foot`);
    thigh.position.set(0, HIP_Y, side * 0.0125);
    shin.position.set(0, -THIGH, 0);
    foot.position.set(0, -SHIN, 0);
    root.add(thigh);
    thigh.add(shin);
    shin.add(foot);
    return { thigh, shin, foot, offset };
  };
  const outerLeg = makeLeg('outer', lane, 0.25);
  const innerLeg = makeLeg('inner', -lane, 0.75);
  const bag = make('bag');

  const scale = between(random, 0.95, 1);
  root.scale.setScalar(scale);
  root.add(torso);
  torso.position.set(0, HIP_Y, 0);
  torso.add(head, outerArm, innerArm);
  head.position.set(0.002, NECK_Y, 0);
  outerArm.position.set(0, SHOULDER_Y, lane * 0.03 * profile.build);
  innerArm.position.set(0, SHOULDER_Y, -lane * 0.03 * profile.build);
  if (profile.luggage === 'trolley') {
    root.add(bag);
    bag.position.set(-0.078, 0.006, lane * 0.035);
    bag.rotation.z = -0.534;
  } else {
    outerArm.add(bag);
    bag.position.set(0, HAND_Y, 0);
  }

  const insideX = LAYOUT.thresholdX + INSIDE_PITCH * (LAYOUT.evacuees - 1 - index);
  const entrySpan = insideX - LAYOUT.queueHeadX;
  const lastSecant = (insideX - DOOR_OUT_X) / (1 - DOOR_OUT_U);
  return {
    index,
    luggage: profile.luggage,
    scale,
    lane,
    queueZ: between(random, -0.02, 0.02),
    insideX,
    // Whole step cycles between stops: people always come to rest feet together.
    entryStride: entrySpan / Math.round(entrySpan / ENTRY_STRIDE),
    // Bounded by the last secant so the walk never moves backwards.
    doorOutSpeed: Math.min(DOOR_SPEED, lastSecant * 1.5),
    restGlance: between(random, -0.3, 0.3),
    slowGlance: wholeBetween(random, 27, 43),
    quickGlance: wholeBetween(random, 71, 97),
    sway: wholeBetween(random, 52, 70),
    phase: random() * TAU,
    root,
    torso,
    head,
    outerArm,
    innerArm,
    outerLeg,
    innerLeg,
    bag,
    x: LAYOUT.queueHeadX,
    walked: 0,
    span: QUEUE_PITCH,
    stride: QUEUE_PITCH / SHUFFLE_CYCLES,
  };
}

/**
 * Works out where a person is. Each of the six turns admits the head of the queue
 * while the others, one after the other, close up by one place.
 */
function locateEvacuee(person: Evacuee, progress: number): void {
  const clock = Math.min(progress / LAYOUT.walkEnd, 1) * LAYOUT.evacuees;
  const turn = Math.min(Math.floor(clock), LAYOUT.evacuees - 1);
  const u = clock - turn;
  const behind = person.index - turn;
  if (behind > 0) {
    const start = LAYOUT.queueHeadX - QUEUE_PITCH * behind;
    const moved = QUEUE_PITCH * smooth((u - 0.06 - 0.07 * behind) / 0.5);
    person.x = start + moved;
    person.walked = moved;
    person.span = QUEUE_PITCH;
    person.stride = QUEUE_PITCH / SHUFFLE_CYCLES;
    return;
  }
  if (behind < 0) {
    person.x = person.insideX;
  } else if (u <= DOOR_IN_U) {
    person.x = hermite(u, 0, DOOR_IN_U, LAYOUT.queueHeadX, DOOR_IN_X, 0, DOOR_SPEED);
  } else if (u <= DOOR_OUT_U) {
    person.x = hermite(u, DOOR_IN_U, DOOR_OUT_U, DOOR_IN_X, DOOR_OUT_X, DOOR_SPEED, person.doorOutSpeed);
  } else {
    person.x = hermite(u, DOOR_OUT_U, 1, DOOR_OUT_X, person.insideX, person.doorOutSpeed, 0);
  }
  person.walked = person.x - LAYOUT.queueHeadX;
  person.span = person.insideX - LAYOUT.queueHeadX;
  person.stride = person.entryStride;
}

/**
 * Two-bone leg. During contact the foot moves back exactly as fast as the body moves
 * forward, so it stays planted on the ground instead of skating.
 */
function poseLeg(leg: Leg, person: Evacuee, cycles: number, hipY: number, effort: number): void {
  const shifted = cycles + leg.offset;
  const phase = shifted - Math.floor(shifted);
  let reach: number;
  let lift = 0;
  if (phase < 0.5) {
    reach = person.stride * (0.25 - phase);
  } else {
    const swing = (phase - 0.5) * 2;
    reach = person.stride * (0.5 * smooth(swing) - 0.25);
    lift = Math.sin(Math.PI * swing) * effort;
  }
  const dx = reach / person.scale;
  const drop = hipY - ANKLE_Y - STEP_LIFT * lift;
  const length = Math.min(Math.hypot(dx, drop), (THIGH + SHIN) * 0.9999);
  const bend = Math.acos(
    Math.min(1, (THIGH * THIGH + length * length - SHIN * SHIN) / (2 * THIGH * length)),
  );
  const thighAngle = Math.atan2(dx, drop) + bend;
  const kneeX = THIGH * Math.sin(thighAngle);
  const kneeDrop = THIGH * Math.cos(thighAngle);
  const shinAngle = Math.atan2(dx - kneeX, drop - kneeDrop);
  leg.thigh.position.y = hipY;
  leg.thigh.rotation.z = thighAngle;
  leg.shin.rotation.z = shinAngle - thighAngle;
  // Level sole on the ground, toes slightly down while the foot is in the air.
  leg.foot.rotation.z = -shinAngle - 0.25 * lift;
}

function poseEvacuee(person: Evacuee, seconds: number, still: boolean): void {
  const { x, lane, phase } = person;
  const across = clamp01((x - LANE_FROM_X) / LANE_RUN);
  const shift = lane * LANE_Z - person.queueZ;
  person.root.position.set(
    x,
    FLOOR_TOP * smooth((x + 0.665) / 0.03),
    person.queueZ + shift * smooth(across),
  );
  person.root.rotation.y = -Math.atan((shift * 6 * across * (1 - across)) / LANE_RUN);

  const cycles = person.walked / person.stride;
  const quarter = person.stride * 0.25;
  const effort = smooth(person.walked / quarter) * smooth((person.span - person.walked) / quarter);
  const stepWave = Math.sin(cycles * TAU);
  const alive = still ? 0 : 1;
  const threshold = smooth(1 - Math.abs(x + 0.64) / 0.12);

  const hipY = HIP_Y - 0.002 * effort * stepWave * stepWave;
  poseLeg(person.outerLeg, person, cycles, hipY, effort);
  poseLeg(person.innerLeg, person, cycles, hipY, effort);

  // Hunched shoulders, a hurried forward lean and small restless weight shifts.
  const sway = alive * wave(seconds, person.sway, phase);
  const lean = -(0.05 + 0.09 * effort + 0.05 * threshold);
  person.torso.position.set(0, hipY, 0.0014 * sway);
  person.torso.rotation.set(0.025 * sway, 0.07 * effort * stepWave * lane, lean);

  const glance =
    alive *
    (0.4 * wave(seconds, person.slowGlance, phase) +
      0.18 * wave(seconds, person.quickGlance, phase * 1.7));
  person.head.rotation.set(
    0,
    (person.restGlance + glance) * (1 - 0.7 * threshold),
    -0.5 * lean - 0.05 - 0.16 * threshold + alive * 0.03 * wave(seconds, person.sway, phase + 2),
  );

  let outer = 0.1 * stepWave * effort;
  let inner = -0.42 * stepWave * effort;
  if (person.luggage === 'trolley') {
    outer = -0.55 - lean;
  } else if (person.luggage === 'backpack' || person.luggage === 'bundle') {
    outer = 0.05 * stepWave * effort;
    inner = -outer;
  }
  person.outerArm.rotation.z = outer;
  person.innerArm.rotation.z = inner;
  if (person.luggage !== 'trolley') {
    // Hand luggage hangs plumb whatever the arm and the back are doing.
    person.bag.rotation.z = -(outer + lean) + 0.06 * stepWave * effort;
  }
}

// ---------------------------------------------------------------------------
// Public factory
// ---------------------------------------------------------------------------

/**
 * Builds the refuge. All allocation happens here; `tick` only rewrites existing
 * numbers. See the header of this file for axes, inputs and ownership.
 */
export function refugeTunnel(seed: number): RefugeTunnel {
  const random = seededRandom(seed);
  const group = new THREE.Group();
  group.name = 'refuge-tunnel';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const owned: THREE.Object3D[] = [];

  const keep = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => {
    geometries.push(geometry);
    return geometry;
  };
  const surface = (parameters: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, ...parameters });
    materials.push(material);
    return material;
  };
  const install = <T extends THREE.Mesh>(mesh: T, name: string, shadow: boolean): T => {
    mesh.name = `refuge-tunnel:${name}`;
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    owned.push(mesh);
    group.add(mesh);
    return mesh;
  };

  const masonry = surface({ roughness: 0.93, metalness: 0 });
  const ceramic = surface({ roughness: 0.42, metalness: 0.04 });
  const steel = surface({ roughness: 0.38, metalness: 0.5 });
  const lining = surface({
    roughness: 0.8,
    metalness: 0,
    emissive: '#ffb562',
    emissiveIntensity: 0.4,
  });
  const lamps = surface({
    roughness: 0.5,
    metalness: 0,
    emissive: '#ffdca0',
    emissiveIntensity: 1.4,
  });
  // Instanced and skinned meshes get their own materials: sharing them with plain
  // meshes would make the renderer switch programs back and forth every frame.
  const armour = surface({ roughness: 0.55, metalness: 0.28 });
  const cloth = surface({ roughness: 0.86, metalness: 0 });

  install(new THREE.Mesh(keep(buildMasonry(random)), masonry), 'masonry', true);
  install(new THREE.Mesh(keep(buildCeramics(random)), ceramic), 'ceramics', true);
  install(new THREE.Mesh(keep(buildSteelwork()), steel), 'steelwork', true);
  install(new THREE.Mesh(keep(buildLining()), lining), 'lining', false);
  install(new THREE.Mesh(keep(buildLamps()), lamps), 'lamps', false);
  const liftRods = install(new THREE.Mesh(keep(buildLiftRods()), steel), 'lift-rods', true);

  // Moving instances never leave the bunker, so fixed bounds are exact enough and
  // spare the renderer from recomputing them.
  const instanced = (geometry: THREE.BufferGeometry, count: number, name: string): THREE.InstancedMesh => {
    const mesh = install(new THREE.InstancedMesh(keep(geometry), armour, count), name, true);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingBox = new THREE.Box3(
      new THREE.Vector3(-LAYOUT.halfX, 0, -LAYOUT.halfZ),
      new THREE.Vector3(LAYOUT.halfX, LAYOUT.height, LAYOUT.halfZ),
    );
    mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new THREE.Sphere());
    return mesh;
  };
  const leaves = instanced(buildLeaf(), 2, 'leaves');
  const shutter = instanced(buildPanel(), PANELS, 'shutter');
  const rotors = instanced(buildRotor(), FANS, 'rotors');

  const fanTurns: number[] = [];
  const fanRest: number[] = [];
  for (let i = 0; i < FANS; i += 1) {
    // 1.1 to 1.6 turns per second, neighbours counter-rotating.
    fanTurns.push(wholeBetween(random, 264, 384) * (i % 2 === 0 ? 1 : -1));
    fanRest.push(random() * TAU);
  }

  const coats = shuffled(COATS, random);
  const trousers = shuffled(TROUSERS, random);
  const skins = shuffled(SKINS, random);
  const hairs = shuffled(HAIRS, random);
  const bags = shuffled(BAGS, random);
  const bones: THREE.Bone[] = [];
  const crowd = new SolidBuilder();
  const evacuees = PROFILES.map((profile, index) => {
    const lane = index % 2 === 0 ? 1 : -1;
    dressEvacuee(
      crowd,
      index,
      profile,
      {
        coat: at(coats, index),
        trousers: at(trousers, index),
        skin: at(skins, index),
        hair: at(hairs, index),
        bag: at(bags, index),
      },
      lane,
    );
    return rigEvacuee(index, profile, lane, random, bones);
  });
  const crowdMesh = install(new THREE.SkinnedMesh(keep(crowd.build()), cloth), 'evacuees', true);
  for (const person of evacuees) crowdMesh.add(person.root);
  // Parts are authored in bone space, hence identity bind matrices.
  const skeleton = new THREE.Skeleton(
    bones,
    bones.map(() => new THREE.Matrix4()),
  );
  crowdMesh.bind(skeleton, new THREE.Matrix4());
  // Covers the whole route; avoids skinning every vertex on the CPU for culling.
  crowdMesh.boundingBox = new THREE.Box3(
    new THREE.Vector3(-1.97, 0, -0.2),
    new THREE.Vector3(PASSAGE_BACK_X, 0.2, 0.2),
  );
  crowdMesh.boundingSphere = crowdMesh.boundingBox.getBoundingSphere(new THREE.Sphere());

  const scratch = new THREE.Matrix4();
  let disposed = false;
  let validSeconds = 0;
  let validProgress = 0;
  let shownSeconds = Number.NaN;
  let shownProgress = Number.NaN;
  let shownStill = false;
  let shownLeaves = Number.NaN;
  let shownShutter = Number.NaN;

  const poseEntrance = (progress: number): void => {
    const leavesShut = smooth((progress - LEAVES_START) / LEAVES_SPAN);
    if (leavesShut !== shownLeaves) {
      shownLeaves = leavesShut;
      const z = mix(LEAF_OPEN_Z, LEAF_CLOSED_Z, leavesShut);
      leaves.setMatrixAt(0, scratch.makeTranslation(LEAF_X, 0, -z));
      leaves.setMatrixAt(1, scratch.makeTranslation(LEAF_X, 0, z));
      leaves.instanceMatrix.needsUpdate = true;
    }
    const shutterShut = smooth((progress - SHUTTER_START) / SHUTTER_SPAN);
    if (shutterShut !== shownShutter) {
      shownShutter = shutterShut;
      for (let i = 0; i < PANELS; i += 1) {
        const y = mix(PANEL_OPEN_Y, PANEL_CLOSED_Y + PANEL_PITCH * i, shutterShut);
        shutter.setMatrixAt(i, scratch.makeTranslation(PANEL_X - PANEL_LAYER * i, y, 0));
      }
      shutter.instanceMatrix.needsUpdate = true;
      // The rods carry the topmost section and retract as it settles.
      const travel = PANEL_CLOSED_Y + PANEL_PITCH * (PANELS - 1) - PANEL_OPEN_Y;
      liftRods.position.y = travel * shutterShut;
    }
  };

  const poseFans = (seconds: number): void => {
    for (let i = 0; i < FANS; i += 1) {
      const angle = (fanRest[i] ?? 0) + (seconds / LOOP_SECONDS) * TAU * (fanTurns[i] ?? 0);
      scratch.makeRotationY(angle % TAU);
      scratch.setPosition(FAN_FIRST_X + i * FAN_PITCH, FAN_Y, 0);
      rotors.setMatrixAt(i, scratch);
    }
    rotors.instanceMatrix.needsUpdate = true;
  };

  const tick = (seconds: number, progress: number, reduced: boolean): void => {
    if (disposed) return;
    if (Number.isFinite(seconds)) validSeconds = wrapSeconds(seconds);
    if (Number.isFinite(progress)) validProgress = clamp01(progress);
    const still = Boolean(reduced);
    const time = still ? 0 : validSeconds;
    const stage = still ? settledProgress(validProgress) : validProgress;
    if (time === shownSeconds && stage === shownProgress && still === shownStill) return;

    if (time !== shownSeconds) poseFans(time);
    poseEntrance(stage);
    for (let i = 0; i < evacuees.length; i += 1) {
      const person = evacuees[i];
      if (person === undefined) continue;
      locateEvacuee(person, stage);
      poseEvacuee(person, time, still);
    }
    shownSeconds = time;
    shownProgress = stage;
    shownStill = still;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    for (const object of owned) group.remove(object);
    leaves.dispose();
    shutter.dispose();
    rotors.dispose();
    skeleton.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  };

  // A valid first picture even if the host renders before its first tick.
  tick(0, 0, true);
  return { group, tick, dispose };
}
