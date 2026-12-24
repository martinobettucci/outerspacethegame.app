/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Training ring: animated annex of the military headquarters. A three-axis gyroscopic capsule
 * hangs between two servo pedestals above a technical pit, under a hinged glazed safety canopy.
 * In front of it, four small dual-axis capsules reorient in staggered turns.
 *
 * Local axes: X = main trunnions, -Y = front (capsule bank), +Y = rear (power cabinet), +Z = up.
 * Ground is z = 0. Sweeps included, everything stays in x,y [-0.5, 0.5] and z [0, 1.05].
 *
 * Integration: add `group` to a parent placed and scaled by the caller, then call `tick` once per
 * frame. The pose depends only on the inputs, so frame rate, pauses and seeks do not matter. Ramp
 * `activity` instead of stepping it: amplitude follows it at once. Provide an environment map in
 * the scene, since the metals have little to reflect without one.
 *
 * Ownership: the module owns every geometry, material, texture and instance buffer it creates. It
 * never touches the renderer, the lights or objects the caller attaches to `group`.
 */
import * as THREE from 'three';

export interface TrainingRing {
  readonly group: THREE.Group;
  /**
   * @param seconds absolute elapsed time; a non-finite value holds the last valid one
   * @param activity 0 (parked in service pose) to 1 (full programme); non-finite means 0
   * @param reduced true holds the service pose; steady lamps still show `activity`
   */
  tick(seconds: number, activity: number, reduced: boolean): void;
  /** Detaches `group` and frees owned resources. Safe to call repeatedly. */
  dispose(): void;
}

type Pair = readonly [number, number];
type Vec3 = readonly [number, number, number];
type Axis = 'x' | 'y' | 'z';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const SIDES = [-1, 1] as const;
const PIVOT_Y = 0.1,
  PIVOT_Z = 0.57;
const BANK_X = [-0.36, -0.12, 0.12, 0.36] as const;
const BANK_Y = -0.385,
  BANK_Z = 0.2;
const WHEEL_X = 0.4775,
  WHEEL_PITCH = 0.032,
  WHEEL_TEETH = 12;
const YOKE_PITCH = 0.064,
  YOKE_TEETH = 24;

// Main programme, in seconds. The canopy is shut before any ring leaves home.
const MAIN_PERIOD = 32;
const CANOPY_TRAVEL = 0.96;
const CANOPY_TIMES = [0, 3, 25, 28],
  CANOPY_SHUT = [0, 1, 1, 0];
const MAIN_TIMES = [3, 6.5, 9.5, 13.5, 17.5, 21, 25];
const OUTER_ANGLES = [0, 0.95, 0.95, -1.15, -0.5, 1.3, 0];
const MIDDLE_ANGLES = [0, 0, 1.1, 0.6, -1.25, -0.4, 0];
const POD_ANGLES = [0, -0.35, 0.4, -0.6, 0.5, 0.2, 0];
// Bank programme. Rest (5.8 s) outlasts the largest stagger gap (5.3 s), so at least one
// station is always in its service pose.
const BANK_PERIOD = 18,
  BANK_STAGGER = 4.5,
  BANK_JITTER = 0.8;
const YAW_TIMES = [0, 2.6, 4.8, 8, 11.4],
  YAW_SHAPE = [0, 1, 1, -0.55, 0];
const PITCH_TIMES = [1, 3.6, 6, 9, 12.2],
  PITCH_SHAPE = [0, 1, 0.2, -0.8, 0];
const BUSY_TIMES = [0, 1, 11.2, 12.2],
  BUSY_SHAPE = [0, 1, 1, 0];

/** Surface palette: sRGB colour, roughness, metalness. One texel each. */
const PALETTE: readonly Vec3[] = [
  [0xe6e4dc, 0.42, 0.35],
  [0xc4c5c0, 0.5, 0.4],
  [0x8d9296, 0.36, 0.92],
  [0xc6cacd, 0.2, 1],
  [0x2b2e33, 0.58, 0.45],
  [0x151618, 0.86, 0],
  [0xe08a12, 0.48, 0.2],
  [0x0a1420, 0.08, 0.3],
];
const WHITE = 0,
  PANEL = 1,
  STEEL = 2,
  BRIGHT = 3,
  GRAPHITE = 4,
  RUBBER = 5,
  AMBER = 6,
  VISOR = 7;

const UNIT_X = new THREE.Vector3(1, 0, 0),
  UNIT_Y = new THREE.Vector3(0, 1, 0),
  UNIT_Z = new THREE.Vector3(0, 0, 1);
/** Rotations carrying the local Z axis of a turned part onto the named axis. Never mutated. */
const BASIS: Readonly<Record<Axis, THREE.Matrix4>> = {
  x: new THREE.Matrix4().makeBasis(UNIT_Y, UNIT_Z, UNIT_X),
  y: new THREE.Matrix4().makeBasis(UNIT_Z, UNIT_X, UNIT_Y),
  z: new THREE.Matrix4(),
};

function seededRandom(seed: number): () => number {
  let state = (Number.isFinite(seed) ? Math.trunc(seed) : 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const unit = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const wrap = (t: number, period: number): number => ((t % period) + period) % period;
/** Smootherstep: zero velocity and acceleration at both ends, like a servo ramp. */
const ease = (x: number): number => x * x * x * (x * (x * 6 - 15) + 10);

/** Eased keyframes, constant outside their range. Allocation-free. */
function track(times: readonly number[], values: readonly number[], t: number): number {
  let start = times[0] ?? 0,
    from = values[0] ?? 0;
  if (t <= start) return from;
  for (let k = 1; k < times.length; k++) {
    const end = times[k] ?? start,
      to = values[k] ?? from;
    if (t < end) return from + (to - from) * ease((t - start) / (end - start));
    start = end;
    from = to;
  }
  return from;
}

// Part generators. All dimensions are half extents or radii, centred on the origin.
const toPoints = (pairs: readonly Pair[]): THREE.Vector2[] =>
  pairs.map(([x, y]) => new THREE.Vector2(x, y));

/** Box; `c` chamfers all edges, `taper` narrows Y towards +Z. */
function box(hx: number, hy: number, hz: number, c = 0, taper = 0): THREE.BufferGeometry {
  if (c <= 0) return new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2);
  const plan = new THREE.Shape(
    toPoints([
      [hx - c, -hy],
      [hx, c - hy],
      [hx, hy - c],
      [hx - c, hy],
      [c - hx, hy],
      [-hx, hy - c],
      [-hx, c - hy],
      [c - hx, -hy],
    ]),
  );
  const part = new THREE.ExtrudeGeometry(plan, {
    depth: 2 * (hz - c),
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelThickness: c,
    bevelSize: c,
    bevelOffset: -c,
  });
  part.translate(0, 0, c - hz);
  const at = part.getAttribute('position');
  for (let k = 0; k < at.count; k++) at.setY(k, at.getY(k) * (1 - (taper * (at.getZ(k) + hz)) / (2 * hz)));
  part.computeVertexNormals();
  return part;
}

/**
 * Turns a [radius, z] profile about Z, starting from +X. Walk the profile counter-clockwise for
 * outward faces. Inner points are doubled for crisp edges unless `smooth`; the zero-area
 * triangles this creates are dropped by the forge.
 */
function revolve(
  profile: readonly Pair[],
  segments: number,
  smooth = false,
  start = 0,
  sweep = TAU,
): THREE.BufferGeometry {
  const crisp = profile.flatMap((q, k) => (k === 0 || k === profile.length - 1 ? [q] : [q, q]));
  return new THREE.LatheGeometry(toPoints(smooth ? profile : crisp), segments, start, sweep).applyMatrix4(
    BASIS.x,
  );
}

/** Closed ring section, optionally chamfered. */
function section(rIn: number, rOut: number, h: number, c = 0): Pair[] {
  if (c <= 0)
    return [
      [rOut, -h],
      [rOut, h],
      [rIn, h],
      [rIn, -h],
      [rOut, -h],
    ];
  return [
    [rOut - c, -h],
    [rOut, c - h],
    [rOut, h - c],
    [rOut - c, h],
    [rIn + c, h],
    [rIn, h - c],
    [rIn, c - h],
    [rIn + c, -h],
    [rOut - c, -h],
  ];
}

const drum = (r: number, h: number, segments: number, c = 0): THREE.BufferGeometry =>
  revolve(
    c > 0
      ? [
          [0, -h],
          [r - c, -h],
          [r, c - h],
          [r, h - c],
          [r - c, h],
          [0, h],
        ]
      : [
          [0, -h],
          [r, -h],
          [r, h],
          [0, h],
        ],
    segments,
  );
const bolt = (r: number, h: number): THREE.BufferGeometry =>
  revolve(
    [
      [r, 0],
      [r, h],
      [0, h],
    ],
    6,
  );

/** Spur gear along Z with one tooth centred on +X. `r` is the pitch radius. */
function gear(teeth: number, r: number, h: number): THREE.BufferGeometry {
  const size = (2 * r) / teeth,
    root = r - size * 1.25,
    tip = r + size;
  const tooth: readonly Pair[] = [
    [-0.3, root],
    [-0.13, tip],
    [0.13, tip],
    [0.3, root],
  ];
  const outline = Array.from({ length: teeth }, (_, k) =>
    tooth.map(([offset, radius]): Pair => {
      const a = ((k + offset) * TAU) / teeth;
      return [radius * Math.cos(a), radius * Math.sin(a)];
    }),
  ).flat();
  return new THREE.ExtrudeGeometry(new THREE.Shape(toPoints(outline)), {
    depth: 2 * h,
    bevelEnabled: false,
  }).translate(0, 0, -h);
}

const cable = (
  points: readonly Vec3[],
  segments: number,
  radius: number,
  sides = 5,
): THREE.BufferGeometry =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q))),
    segments,
    radius,
    sides,
    false,
  );

/** Cable clipped along a gimbal ring lying in the XZ plane, with stand-off loops. */
const ringCable = (
  r: number,
  y: number,
  loop: number,
  from: number,
  to: number,
  segments: number,
): THREE.BufferGeometry =>
  cable(
    Array.from({ length: 6 }, (_, k): Vec3 => {
      const a = from + ((to - from) * k) / 5;
      return [r * Math.sin(a), y + (k % 2) * loop, r * Math.cos(a)];
    }),
    segments,
    0.0038,
  );

// Placement helpers. Each returns a fresh matrix.
const translate = (x: number, y: number, z: number): THREE.Matrix4 =>
  new THREE.Matrix4().makeTranslation(x, y, z);
const tilt = (angle: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationX(angle);
/** Position plus the axis along which the part's local Z points. */
const place = (x: number, y: number, z: number, axis: Axis = 'z'): THREE.Matrix4 =>
  BASIS[axis].clone().setPosition(x, y, z);
/** Around the vertical axis: local X points outwards. */
const around = (angle: number, r: number, z: number): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationZ(angle).multiply(translate(r, 0, z));
/** On a ring in the XZ plane: angle from +Z, local Z outwards, local Y axial. */
const radial = (angle: number, r: number, y = 0): THREE.Matrix4 =>
  new THREE.Matrix4().makeRotationY(angle).multiply(translate(0, y, r));
/** Same ring, but local Z points out of the face on the given side. */
const onFace = (angle: number, r: number, y: number, side: number): THREE.Matrix4 =>
  radial(angle, r, y * side).multiply(tilt((-side * Math.PI) / 2));

/** Merges parts sharing one rigid motion into a single indexed geometry. */
class Forge {
  /** Prepended to every placement; lets repeated assemblies share code. */
  readonly frame = new THREE.Matrix4();
  readonly random: () => number;
  readonly #grounded: boolean;
  readonly #position: number[] = [];
  readonly #normal: number[] = [];
  readonly #uv: number[] = [];
  readonly #color: number[] = [];
  readonly #index: number[] = [];

  constructor(random: () => number, grounded: boolean) {
    this.random = random;
    this.#grounded = grounded;
  }

  /** Consumes `part`: its data is copied, then it is disposed. */
  add(part: THREE.BufferGeometry, surface: number, matrix: THREE.Matrix4 = BASIS.z): void {
    const world = this.frame.clone().multiply(matrix);
    const position = part.getAttribute('position'),
      normal = part.getAttribute('normal'),
      index = part.getIndex();
    const base = this.#position.length / 3;
    const tone = 0.92 + 0.08 * this.random();
    const v = new THREE.Vector3();
    for (let k = 0; k < position.count; k++) {
      v.fromBufferAttribute(position, k).applyMatrix4(world);
      // Baked contact shading: dust and occlusion collect near the ground.
      const shade = tone * (this.#grounded ? 0.74 + 0.26 * unit(v.z / 0.12) : 1);
      this.#position.push(v.x, v.y, v.z);
      this.#color.push(shade, shade, shade);
      this.#uv.push((surface + 0.5) / PALETTE.length, 0.5);
      v.fromBufferAttribute(normal, k).transformDirection(world);
      this.#normal.push(v.x, v.y, v.z);
    }
    const a = new THREE.Vector3(),
      b = new THREE.Vector3();
    for (let k = 0; k < (index?.count ?? position.count); k += 3) {
      const i = index?.getX(k) ?? k,
        j = index?.getX(k + 1) ?? k + 1,
        l = index?.getX(k + 2) ?? k + 2;
      v.fromBufferAttribute(position, i);
      a.fromBufferAttribute(position, j).sub(v);
      b.fromBufferAttribute(position, l).sub(v);
      if (a.cross(b).lengthSq() > 1e-18) this.#index.push(base + i, base + j, base + l);
    }
    part.dispose();
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.#position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.#normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.#uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.#color, 3));
    geometry.setIndex(this.#index);
    return geometry;
  }
}

function buildFrame(f: Forge): void {
  // Technical pit: raised collar, recessed floor, pumps, half grating.
  f.frame.makeTranslation(0, PIVOT_Y, 0);
  f.add(
    revolve(
      [
        [0.33, 0],
        [0.33, 0.02],
        [0.322, 0.028],
      ],
      32,
    ),
    GRAPHITE,
  );
  f.add(
    revolve(
      [
        [0.322, 0.028],
        [0.322, 0.112],
        [0.314, 0.12],
        [0.276, 0.12],
        [0.27, 0.114],
        [0.27, 0.012],
      ],
      32,
    ),
    WHITE,
  );
  f.add(
    revolve(
      [
        [0.27, 0.012],
        [0, 0.012],
      ],
      32,
    ),
    GRAPHITE,
  );
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) * TAU) / 12;
    f.add(box(0.003, 0.028, 0.0015), AMBER, around(a, 0.303, 0.121));
    f.add(box(0.006, 0.008, 0.045), STEEL, around(a, 0.265, 0.06));
    f.add(bolt(0.0055, 0.004), BRIGHT, around(a + TAU / 24, 0.286, 0.12));
  }
  f.add(drum(0.085, 0.02, 18, 0.006), GRAPHITE, place(0, 0, 0.032));
  f.add(drum(0.045, 0.02, 12, 0.005), STEEL, place(0, 0, 0.068));
  for (let k = 0; k < 3; k++) {
    const a = (k * TAU) / 3 + 0.5;
    f.add(drum(0.024, 0.055, 10, 0.008), PANEL, around(a, 0.175, 0.042).multiply(BASIS.y));
    f.add(box(0.014, 0.018, 0.012), STEEL, around(a + TAU / 6, 0.16, 0.028));
  }
  for (const s of SIDES) {
    f.add(
      cable(
        [
          [s * 0.04, 0, 0.07],
          [s * 0.1, 0.05, 0.1],
          [s * 0.17, 0.12, 0.07],
          [s * 0.25, 0.09, 0.09],
        ],
        12,
        0.006,
      ),
      RUBBER,
    );
    f.add(box(0.003, 0.05, 0.003), STEEL, place(s * 0.08, -0.18, 0.102));
  }
  for (const y of [-0.135, -0.157, -0.179, -0.201, -0.223]) {
    f.add(box(Math.sqrt(0.27 * 0.27 - y * y), 0.003, 0.004), STEEL, place(0, y, 0.108));
  }
  // Servo pedestal, turned half a revolution for the other side.
  for (const turn of [0, Math.PI]) {
    f.frame.makeRotationZ(turn).setPosition(0, PIVOT_Y, 0);
    f.add(box(0.052, 0.125, 0.024, 0.008), GRAPHITE, place(0.43, 0, 0.024));
    f.add(box(0.037, 0.1, 0.255, 0.01, 0.45), WHITE, place(0.431, 0, 0.3));
    f.add(drum(0.068, 0.039, 20, 0.008), WHITE, place(0.431, 0, PIVOT_Z, 'x'));
    f.add(drum(0.042, 0.003, 14), STEEL, place(0.39, 0, PIVOT_Z, 'x'));
    f.add(box(0.003, 0.05, 0.04), GRAPHITE, place(0.469, 0, 0.16));
    f.add(box(0.002, 0.05, 0.004), AMBER, place(0.469, 0, 0.36));
    for (const z of [0.14, 0.16, 0.18]) f.add(box(0.003, 0.042, 0.004), STEEL, place(0.473, 0, z));
    for (const drop of [0, 2 * WHEEL_PITCH])
      f.add(drum(0.009, 0.004, 8), BRIGHT, place(0.487, 0, PIVOT_Z - drop, 'x'));
    for (const s of SIDES) {
      f.add(drum(0.025, 0.055, 10, 0.006), GRAPHITE, place(0.431, s * 0.112, 0.19));
      f.add(box(0.02, 0.02, 0.006), PANEL, place(0.431, s * 0.1, 0.25));
      for (const z of [0.17, 0.21]) f.add(drum(0.028, 0.003, 10), STEEL, place(0.431, s * 0.112, z));
      for (const x of [0.395, 0.465]) f.add(bolt(0.006, 0.005), BRIGHT, place(x, s * 0.108, 0.048));
    }
    f.add(
      cable(
        [
          [0.431, -0.112, 0.135],
          [0.42, -0.15, 0.07],
          [0.36, -0.17, 0.06],
          [0.3, -0.13, 0.1],
        ],
        12,
        0.006,
      ),
      RUBBER,
    );
    f.add(
      cable(
        [
          [0.431, 0.06, 0.58],
          [0.431, 0.12, 0.55],
          [0.431, 0.14, 0.4],
          [0.431, 0.112, 0.245],
        ],
        12,
        0.006,
      ),
      RUBBER,
    );
  }
  // Rear accumulators and power cabinet.
  f.frame.identity();
  const tanks: readonly Pair[] = [
    [-0.39, 0.42],
    [-0.3, 0.452],
    [0.3, 0.452],
    [0.39, 0.42],
  ];
  for (const [x, y] of tanks) {
    f.add(drum(0.032, 0.105, 12, 0.014), PANEL, place(x, y, 0.115));
    f.add(drum(0.0335, 0.004, 12), AMBER, place(x, y, 0.175));
    f.add(drum(0.012, 0.012, 8), STEEL, place(x, y, 0.23));
  }
  for (const s of SIDES) {
    f.add(
      cable(
        [
          [s * 0.3, 0.452, 0.235],
          [s * 0.25, 0.468, 0.26],
          [s * 0.17, 0.467, 0.23],
          [s * 0.13, 0.467, 0.17],
        ],
        10,
        0.006,
      ),
      STEEL,
    );
  }
  f.add(box(0.17, 0.03, 0.085, 0.008), WHITE, place(0, 0.467, 0.085));
  f.add(box(0.172, 0.031, 0.006), GRAPHITE, place(0, 0.467, 0.176));
  for (const x of [-0.1, 0, 0.1]) f.add(box(0.04, 0.018, 0.004), STEEL, place(x, 0.467, 0.185));
  // Fixed half of the capsule bank, linked by cable loops.
  for (const y of [-0.44, -0.335]) f.add(box(0.47, 0.007, 0.007), STEEL, place(0, y, 0.009));
  for (const x of BANK_X) {
    f.add(drum(0.082, 0.03, 16, 0.009), WHITE, place(x, BANK_Y, 0.03));
    f.add(drum(0.056, 0.008, 14), STEEL, place(x, BANK_Y, 0.066));
    f.add(drum(0.025, 0.036, 10), GRAPHITE, place(x, BANK_Y + WHEEL_PITCH + YOKE_PITCH, 0.036));
    f.add(box(0.02, 0.003, 0.0012), AMBER, place(x, BANK_Y - 0.07, 0.061));
    f.add(drum(0.005, 0.045, 6), GRAPHITE, place(x + 0.1, BANK_Y - 0.07, 0.045));
    if (x > 0.3) continue;
    const crest = 0.06 + 0.02 * f.random();
    f.add(
      cable(
        [
          [x + 0.075, -0.36, 0.03],
          [x + 0.1, -0.35, crest],
          [x + 0.14, -0.36, crest],
          [x + 0.165, -0.38, 0.03],
        ],
        10,
        0.005,
      ),
      RUBBER,
    );
  }
}

function buildOuterGimbal(f: Forge): void {
  f.add(revolve(section(0.272, 0.308, 0.02, 0.005), 36), WHITE, BASIS.y);
  for (const s of SIDES) {
    f.add(drum(0.021, 0.042, 14), BRIGHT, place(s * 0.347, 0, 0, 'x'));
    f.add(box(0.014, 0.03, 0.042, 0.005), GRAPHITE, place(s * 0.308, 0, 0));
    f.add(drum(0.026, 0.022, 14), STEEL, place(0, 0, s * 0.29));
    f.add(drum(0.018, 0.01, 12), GRAPHITE, place(0, 0, s * 0.322));
    for (let k = 0; k < 6; k++)
      f.add(bolt(0.005, 0.004), BRIGHT, onFace(((k + 0.5) * TAU) / 6, 0.29, 0.02, s));
    // Heavy plates low, light trim weights high: the ring settles upright.
    for (const y of [-0.018, 0, 0.018])
      f.add(box(0.036, 0.008, 0.011, 0.003), GRAPHITE, radial(s * 135 * DEG, 0.318, y));
    f.add(box(0.005, 0.027, 0.0125), AMBER, radial(s * 135 * DEG, 0.318));
    f.add(box(0.022, 0.018, 0.008, 0.003), STEEL, radial(s * 45 * DEG, 0.315));
    f.add(ringCable(0.291, 0.023, 0.013, s * 0.12, s * 1.4, 12), RUBBER);
  }
}

function buildMiddleGimbal(f: Forge): void {
  f.add(revolve(section(0.222, 0.248, 0.015, 0.004), 32), STEEL, BASIS.y);
  for (const s of SIDES) {
    f.add(drum(0.012, 0.014, 10), BRIGHT, place(0, 0, s * 0.258));
    f.add(drum(0.019, 0.007, 12), GRAPHITE, place(0, 0, s * 0.248));
    f.add(drum(0.026, 0.015, 12, 0.004), GRAPHITE, place(s * 0.235, 0, 0, 'x'));
    for (let k = 0; k < 4; k++)
      f.add(bolt(0.004, 0.003), BRIGHT, onFace(((k + 0.25) * TAU) / 4, 0.235, 0.015, s));
  }
  for (const a of [45 * DEG, 135 * DEG, 225 * DEG, 315 * DEG]) {
    f.add(box(0.02, 0.013, 0.007), WHITE, radial(a, 0.251));
    f.add(box(0.003, 0.0145, 0.0075), AMBER, radial(a, 0.251));
  }
  f.add(ringCable(0.236, 0.018, 0.01, 0.12, 1.4, 10), RUBBER);
}

const POD_PROFILE: readonly Pair[] = [
  [0, -0.19],
  [0.04, -0.185],
  [0.078, -0.168],
  [0.108, -0.135],
  [0.125, -0.09],
  [0.13, -0.04],
  [0.13, 0.05],
  [0.122, 0.1],
  [0.1, 0.14],
  [0.065, 0.165],
  [0.03, 0.174],
  [0, 0.176],
];
const VISOR_PROFILE: readonly Pair[] = [
  [0.066, -0.178],
  [0.1, -0.15],
  [0.1215, -0.11],
  [0.1315, -0.06],
  [0.1335, -0.015],
];
const VISOR_HALF_ANGLE = 1.3;

/** Pressure shell, dark visor and frame band; long axis Y with the nose at -Y. */
function addPodShell(
  f: Forge,
  k: number,
  profile: readonly Pair[],
  segments: number,
  visorSegments: number,
): void {
  const scaled = (pairs: readonly Pair[]): Pair[] => pairs.map(([r, z]): Pair => [r * k, z * k]);
  f.add(revolve(scaled(profile), segments, true), WHITE, BASIS.y);
  f.add(
    revolve(scaled(VISOR_PROFILE), visorSegments, true, -VISOR_HALF_ANGLE, VISOR_HALF_ANGLE * 2),
    VISOR,
    BASIS.y,
  );
  f.add(
    revolve(
      scaled([
        [0.128, -0.015],
        [0.137, -0.012],
        [0.137, -0.004],
        [0.128, -0.001],
      ]),
      segments,
    ),
    GRAPHITE,
    BASIS.y,
  );
}

function buildCapsule(f: Forge): void {
  addPodShell(f, 1, POD_PROFILE, 20, 10);
  f.add(
    revolve(
      [
        [0.126, 0.057],
        [0.1325, 0.058],
        [0.1325, 0.062],
        [0.126, 0.063],
      ],
      20,
    ),
    GRAPHITE,
    BASIS.y,
  );
  const rim =
    (a: number) =>
    ([r, y]: Pair): Vec3 => [r * Math.sin(a), y, r * Math.cos(a)];
  const sill = [-0.65, 0, 0.65].map((a) => rim(a)([0.066, -0.178]));
  f.add(
    cable(
      [
        ...VISOR_PROFILE.map(rim(-VISOR_HALF_ANGLE)).reverse(),
        ...sill,
        ...VISOR_PROFILE.map(rim(VISOR_HALF_ANGLE)),
      ],
      24,
      0.003,
      4,
    ),
    GRAPHITE,
  );
  for (const s of SIDES) {
    f.add(drum(0.034, 0.017, 12, 0.005), GRAPHITE, place(s * 0.137, 0, 0, 'x'));
    f.add(drum(0.036, 0.002, 12), AMBER, place(s * 0.14, 0, 0, 'x'));
    f.add(drum(0.013, 0.034, 10), BRIGHT, place(s * 0.186, 0, 0, 'x'));
    f.add(
      cable(
        [
          [s * 0.06, 0.02, 0.112],
          [s * 0.06, 0.03, 0.13],
          [s * 0.06, 0.07, 0.128],
          [s * 0.06, 0.09, 0.105],
        ],
        8,
        0.003,
        4,
      ),
      BRIGHT,
    );
  }
  f.add(drum(0.042, 0.01, 14, 0.004), STEEL, place(0, 0.173, 0, 'y'));
  f.add(drum(0.018, 0.006, 8), GRAPHITE, place(0, 0.187, 0, 'y'));
  f.add(box(0.03, 0.065, 0.012, 0.004), GRAPHITE, place(0, 0.01, -0.134));
}

const CANOPY_FROM = 5 * DEG,
  CANOPY_SWEEP = 70 * DEG;

/** Canopy frame, pivoting about X. Parked, it stands behind the rings. */
function buildCanopy(f: Forge): void {
  const lead = CANOPY_FROM + CANOPY_SWEEP,
    centre = CANOPY_FROM + CANOPY_SWEEP / 2;
  const rib = (profile: Pair[]): THREE.BufferGeometry => revolve(profile, 20, false, 8 * DEG, 164 * DEG);
  for (const a of [CANOPY_FROM, lead]) f.add(rib(section(0.365, 0.385, 0.007, 0.003)), WHITE, tilt(a));
  f.add(rib(section(0.368, 0.382, 0.004)), STEEL, tilt(centre));
  for (const latitude of [45 * DEG, 90 * DEG, 135 * DEG]) {
    const r = 0.375 * Math.sin(latitude);
    f.add(
      revolve(section(r - 0.007, r + 0.007, 0.004), 5, false, CANOPY_FROM, CANOPY_SWEEP),
      STEEL,
      place(0.375 * Math.cos(latitude), 0, 0, 'x'),
    );
  }
  for (const s of SIDES) {
    f.add(drum(0.054, 0.009, 16, 0.003), WHITE, place(s * 0.372, 0, 0, 'x'));
    f.add(
      box(0.006, 0.036, 0.019, 0.003),
      GRAPHITE,
      tilt(centre + Math.PI).multiply(translate(s * 0.372, 0.088, 0)),
    );
    f.add(
      box(0.0065, 0.003, 0.0195),
      AMBER,
      tilt(centre + Math.PI).multiply(translate(s * 0.372, 0.075, 0)),
    );
  }
  for (const a of [65 * DEG, 90 * DEG, 115 * DEG])
    f.add(box(0.0012, 0.014, 0.003), AMBER, tilt(lead).multiply(around(a, 0.385, 0)));
}

/** Two opposed skins, so single-sided rendering still shows real thickness. */
function buildGlass(f: Forge): void {
  const skin = (r: number, from: number, to: number): THREE.BufferGeometry =>
    revolve(
      Array.from({ length: 15 }, (_, k): Pair => {
        const latitude = (from + ((to - from) * k) / 14) * DEG;
        return [r * Math.sin(latitude), r * Math.cos(latitude)];
      }),
      6,
      true,
      CANOPY_FROM,
      CANOPY_SWEEP,
    );
  f.add(skin(0.379, 166, 14), VISOR, BASIS.x);
  f.add(skin(0.371, 14, 166), VISOR, BASIS.x);
}

/** Rotating fork of a bank station; the origin is the pitch pivot. */
function buildYoke(f: Forge): void {
  f.add(gear(YOKE_TEETH, YOKE_PITCH, 0.005), STEEL, place(0, 0, -0.12));
  f.add(drum(0.048, 0.008, 12), WHITE, place(0, 0, -0.108));
  f.add(box(0.08, 0.014, 0.007), GRAPHITE, place(0, 0, -0.104));
  for (const s of SIDES) {
    f.add(box(0.007, 0.021, 0.06, 0.003, 0.3), WHITE, place(s * 0.079, 0, -0.045));
    f.add(drum(0.018, 0.006, 10), STEEL, place(s * 0.087, 0, 0, 'x'));
  }
  f.add(drum(0.011, 0.02, 8), GRAPHITE, place(0.079, 0.032, -0.07));
  f.add(
    cable(
      [
        [-0.079, 0.02, -0.09],
        [-0.085, 0.045, -0.05],
        [-0.087, 0.03, -0.01],
        [-0.087, 0.01, 0],
      ],
      8,
      0.0035,
      4,
    ),
    RUBBER,
  );
}

function buildBankCapsule(f: Forge): void {
  addPodShell(
    f,
    0.45,
    POD_PROFILE.filter((_, i) => i % 2 === 0 || i === POD_PROFILE.length - 1),
    14,
    6,
  );
  for (const s of SIDES) f.add(drum(0.014, 0.009, 8), GRAPHITE, place(s * 0.063, 0, 0, 'x'));
  f.add(drum(0.019, 0.005, 8), STEEL, place(0, 0.078, 0, 'y'));
  f.add(box(0.014, 0.03, 0.006), AMBER, place(0, 0.005, -0.057));
}

/** In-memory palette lookups: per-part PBR values with a single material. */
function paletteTexture(texel: (entry: Vec3) => Vec3, colorSpace: THREE.ColorSpace): THREE.DataTexture {
  const data = new Uint8Array(PALETTE.length * 4);
  PALETTE.forEach((entry, i) => data.set([...texel(entry), 255], i * 4));
  const texture = new THREE.DataTexture(data, PALETTE.length, 1);
  texture.colorSpace = colorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createTrainingRing(seed: number): TrainingRing {
  const random = seededRandom(seed);
  const map = paletteTexture(
    ([hex]) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255],
    THREE.SRGBColorSpace,
  );
  const pbr = paletteTexture(
    ([, roughness, metalness]) => [255, Math.round(roughness * 255), Math.round(metalness * 255)],
    THREE.NoColorSpace,
  );
  const solid = new THREE.MeshStandardMaterial({
    map,
    roughnessMap: pbr,
    metalnessMap: pbr,
    roughness: 1,
    metalness: 1,
    vertexColors: true,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xa9c4cf,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const lampMaterial = new THREE.MeshBasicMaterial();
  const group = new THREE.Group();
  group.name = 'training-ring';

  const owned: THREE.Mesh[] = [];
  const pools: THREE.InstancedMesh[] = [];
  const forge = (build: (f: Forge) => void, grounded = false): THREE.BufferGeometry => {
    const f = new Forge(random, grounded);
    build(f);
    return f.build();
  };
  const adopt = (object: THREE.Mesh, name: string, parent: THREE.Object3D): void => {
    object.name = name;
    object.castShadow = object.receiveShadow = object.material === solid;
    parent.add(object);
    owned.push(object);
  };
  const single = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    parent: THREE.Object3D,
  ): THREE.Mesh => {
    const object = new THREE.Mesh(geometry, material);
    adopt(object, name, parent);
    return object;
  };
  const pool = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
  ): THREE.InstancedMesh => {
    const object = new THREE.InstancedMesh(geometry, material, count);
    object.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    adopt(object, name, group);
    pools.push(object);
    return object;
  };

  single('service-frame', forge(buildFrame, true), solid, group);
  const outer = single('gimbal-outer', forge(buildOuterGimbal), solid, group);
  const middle = single('gimbal-middle', forge(buildMiddleGimbal), solid, outer);
  const pod = single('capsule', forge(buildCapsule), solid, middle);
  const canopy = single('safety-canopy', forge(buildCanopy), solid, group);
  single('canopy-glass', forge(buildGlass), glass, canopy);
  outer.position.set(0, PIVOT_Y, PIVOT_Z);
  canopy.position.copy(outer.position);
  const yokes = pool('bank-yokes', forge(buildYoke), solid, BANK_X.length);
  const pods = pool('bank-capsules', forge(buildBankCapsule), solid, BANK_X.length);
  const wheels = pool(
    'servo-gears',
    forge((f) => f.add(gear(WHEEL_TEETH, WHEEL_PITCH, 0.006), STEEL)),
    solid,
    4 + BANK_X.length,
  );
  const dome = forge((f) =>
    f.add(
      revolve(
        [
          [0.009, 0],
          [0.009, 0.005],
          [0.006, 0.011],
          [0, 0.013],
        ],
        8,
        true,
      ),
      WHITE,
    ),
  );
  const lamps = pool('visit-lamps', dome, lampMaterial, BANK_X.length + 4);

  // Seeded character, drawn once: direction, reach and turn-order jitter.
  const mainTurn = random() < 0.5 ? -1 : 1;
  const mainReach = 0.9 + 0.1 * random();
  const stations = BANK_X.map((x, i) => ({
    x,
    delay: i * BANK_STAGGER + (random() - 0.5) * BANK_JITTER,
    yaw: (random() < 0.5 ? -1 : 1) * (1 + 0.5 * random()),
    pitch: (random() < 0.5 ? -1 : 1) * (0.6 + 0.35 * random()),
  }));

  // Scratch objects reused by every tick.
  const matrix = new THREE.Matrix4(),
    pitchMatrix = new THREE.Matrix4(),
    lampColor = new THREE.Color();
  const serviceColor = new THREE.Color(0.62, 0.8, 0.88),
    busyColor = new THREE.Color(1, 0.5, 0.08);
  BANK_X.forEach((x, i) => lamps.setMatrixAt(i, matrix.makeTranslation(x + 0.1, BANK_Y - 0.07, 0.09)));
  SIDES.forEach((s, i) => {
    lamps.setMatrixAt(4 + i, matrix.makeTranslation(s * 0.431, PIVOT_Y, PIVOT_Z + 0.067));
    lamps.setMatrixAt(6 + i, matrix.makeTranslation(s * 0.1475, PIVOT_Y - 0.2555, 0.12));
  });
  const setLamp = (index: number, busy: number, level: number): void => {
    lampColor
      .copy(serviceColor)
      .lerp(busyColor, busy)
      .multiplyScalar(0.35 + 0.65 * level);
    lamps.setColorAt(index, lampColor);
  };

  let disposed = false;
  let clock = 0;
  let restingLevel = -1; // Activity of the still pose already uploaded, or -1 while moving.

  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    if (Number.isFinite(seconds)) clock = seconds;
    const level = unit(activity);
    const drive = reduced ? 0 : ease(level);
    if (drive === 0 && level === restingLevel) return;
    restingLevel = drive === 0 ? level : -1;

    const t = wrap(clock, MAIN_PERIOD);
    const shut = drive * track(CANOPY_TIMES, CANOPY_SHUT, t);
    const roll = drive * mainReach * track(MAIN_TIMES, OUTER_ANGLES, t);
    canopy.rotation.x = CANOPY_TRAVEL * shut;
    outer.rotation.x = roll;
    middle.rotation.z = drive * mainReach * mainTurn * track(MAIN_TIMES, MIDDLE_ANGLES, t);
    pod.rotation.x = drive * mainReach * track(MAIN_TIMES, POD_ANGLES, t);

    // Meshed pairs: the driven wheel counter-turns, offset by half a tooth.
    const halfTooth = Math.PI / WHEEL_TEETH;
    for (let k = 0; k < 4; k++) {
      const driven = k % 2;
      matrix.makeRotationX(driven ? halfTooth - roll : roll).multiply(BASIS.x);
      matrix.setPosition(k < 2 ? -WHEEL_X : WHEEL_X, PIVOT_Y, PIVOT_Z - 2 * WHEEL_PITCH * driven);
      wheels.setMatrixAt(k, matrix);
      setLamp(4 + k, shut, level);
    }
    for (let i = 0; i < stations.length; i++) {
      const station = stations[i];
      if (!station) continue;
      const local = wrap(clock - station.delay, BANK_PERIOD);
      const yaw = drive * station.yaw * track(YAW_TIMES, YAW_SHAPE, local);
      const pitch = drive * station.pitch * track(PITCH_TIMES, PITCH_SHAPE, local);
      yokes.setMatrixAt(i, matrix.makeRotationZ(yaw).setPosition(station.x, BANK_Y, BANK_Z));
      pods.setMatrixAt(i, matrix.multiply(pitchMatrix.makeRotationX(pitch)));
      matrix.makeRotationZ(halfTooth - (yaw * YOKE_TEETH) / WHEEL_TEETH);
      wheels.setMatrixAt(4 + i, matrix.setPosition(station.x, BANK_Y + WHEEL_PITCH + YOKE_PITCH, 0.08));
      setLamp(i, drive * track(BUSY_TIMES, BUSY_SHAPE, local), level);
    }
    yokes.instanceMatrix.needsUpdate =
      pods.instanceMatrix.needsUpdate =
      wheels.instanceMatrix.needsUpdate =
        true;
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  };

  tick(0, 0, false);
  lamps.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  for (const object of pools) {
    // Culling bounds are computed once, with room for parts turning in place.
    object.computeBoundingSphere();
    if (object.boundingSphere) object.boundingSphere.radius += 0.05;
  }

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const object of owned) object.geometry.dispose();
    for (const object of pools) object.dispose();
    for (const resource of [solid, glass, lampMaterial, map, pbr]) resource.dispose();
  };

  return { group, tick, dispose };
}
