/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/**
 * Deck crew: two tiny emergency responders working on an industrial causeway.
 *
 * LOCAL AXES (units are those of the parent group)
 *   +Y is up and y = 0 is the walking surface. The causeway runs along X, its
 *   centre line passes through the origin. Everything drawn stays inside
 *   x = [-.49, .49], z = [-.075, .075]. A standing worker is .114 high.
 *   Nothing but the workers and their equipment is drawn: no ground, no
 *   building, no light source.
 *
 * INTEGRATION
 *   const crew = deckCrew(colonySeed);
 *   causeway.add(crew.group);                          // place/scale the parent
 *   crew.tick(clockSeconds, alarm, prefersReduced);    // once per frame
 *   crew.dispose();                                    // on teardown
 *
 * STATUS INPUTS
 *   seconds  ABSOLUTE scene time in seconds (not a delta). Only differences
 *            matter, so any origin works. One frame never advances the crew by
 *            more than MAX_FRAME: a throttled tab resumes without teleporting.
 *            Backward jumps rebase the clock; non-finite values are ignored.
 *   alarm    0 = maintenance, 1 = full alert, clamped. The crew leaves its
 *            toolboxes at ENGAGE and only returns at RELEASE, so a noisy value
 *            does not make it dither. Above ENGAGE it also sets the running
 *            pace. A non-finite value keeps the last valid one.
 *   reduced  true = no animation: a still pose of the settled situation
 *            (kneeling at the toolbox, or signalling at the ends). It changes
 *            only when the situation itself changes.
 *
 * OWNERSHIP
 *   The crew owns its geometries, materials and instance buffers, all created
 *   here once and never shared between crews. dispose() frees exactly those,
 *   may be called repeatedly, and leaves the parent and any foreign child of
 *   `group` untouched. The renderer is never accessed.
 *
 * ACCESSIBILITY
 *   The crew is decorative and ignores raycasts. The host must expose the alarm
 *   as text. The torch is waved at about 1 Hz and never blinks.
 *
 * COST
 *   11 instanced draws. castShadow is left off because every caster would add
 *   one draw to each shadow pass.
 */
import * as THREE from 'three';

export interface DeckCrew {
  readonly group: THREE.Group;
  tick(seconds: number, alarm: number, reduced: boolean): void;
  dispose(): void;
}

const { clamp, lerp } = THREE.MathUtils;
const TAU = Math.PI * 2;

/** Standing height, helmet included. Body dimensions below are fractions of it. */
const HEIGHT = 0.114;

const THIGH = 0.235;
const SHIN = 0.235;
const UPPER_ARM = 0.18;
const FOREARM = 0.15;
const HIP_HALF = 0.05;
const SHOULDER_HALF = 0.1;
const SHOULDER_RISE = 0.285;
const NECK_RISE = 0.325;
/** Ankle above the sole, and sole pivots behind / ahead of the ankle. */
const ANKLE = 0.045;
const HEEL = 0.035;
const BALL = 0.09;
const LEG_REACH = (THIGH + SHIN) * 0.995;
const STANDING_HIP = 0.508;
const KNEELING_HIP = 0.285;

/** Simulation: fixed steps, rendered with interpolation. */
const STEP = 1 / 120;
const MAX_FRAME = 0.25;

/** Speeds and accelerations, in parent units. */
const WALK = 0.07;
const BRISK = 0.14;
const RUN = 0.215;
const FULL_RUN_GAIT = 0.2;
const ACCELERATION = 0.45;
const BRAKE_PROFILE = 0.5;
const BRAKE_LIMIT = 0.9;
const ARRIVAL = 1e-4;
const TURN_GAIN = 10;
const TURN_RATE = 7;
const PIVOT_CADENCE = 1.6;

const ENGAGE = 0.5;
const RELEASE = 0.3;

/** Instances per worker. */
const LIMBS = 10;
const BANDS = 6;
const SKIN = 3;

const WHITE = new THREE.Color(1, 1, 1);
const IDENTITY = new THREE.Matrix4();

/* ------------------------------------------------------------------ maths */

function smooth(from: number, to: number, value: number): number {
  return THREE.MathUtils.smoothstep(value, from, to);
}

function plateau(value: number, a: number, b: number, c: number, d: number): number {
  return smooth(a, b, value) * (1 - smooth(c, d, value));
}

function fraction(value: number): number {
  return value - Math.floor(value);
}

function wrapAngle(angle: number): number {
  return angle - TAU * Math.round(angle / TAU);
}

function approach(value: number, target: number, amount: number): number {
  return value < target ? Math.min(target, value + amount) : Math.max(target, value - amount);
}

function seededRandom(seed: number): () => number {
  let state = (Number.isFinite(seed) ? Math.floor(seed) : 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* --------------------------------------------------------------- geometry */

interface Section {
  readonly y: number;
  readonly rx: number;
  readonly rz: number;
  readonly cz?: number;
}

interface LoftOptions {
  readonly radial?: number;
  /** Superellipse exponent: 2 is round, 8 is a softly rounded rectangle. */
  readonly squareness?: number;
  readonly caps?: boolean;
  readonly place?: THREE.Matrix4;
}

interface ProfilePoint {
  readonly y: number;
  readonly z: number;
}

/** Accumulates vertex-coloured solids into a single indexed geometry. */
class GeometrySketch {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly point = new THREE.Vector3();

  /** Skins cross-sections ordered by increasing y. */
  loft(sections: readonly Section[], paint: THREE.Color, options: LoftOptions = {}): this {
    const { radial = 12, squareness = 2, caps = true, place = IDENTITY } = options;
    const base = this.positions.length / 3;
    for (const section of sections) this.ring(section, radial, squareness, paint, place);
    for (let i = 0; i < sections.length - 1; i += 1) {
      for (let j = 0; j < radial; j += 1) {
        const a = base + i * radial + j;
        const c = base + i * radial + ((j + 1) % radial);
        this.indices.push(a, a + radial, c, c, a + radial, c + radial);
      }
    }
    const first = sections[0];
    const last = sections[sections.length - 1];
    if (caps && first && last) {
      this.cap(first, radial, squareness, paint, place, false);
      this.cap(last, radial, squareness, paint, place, true);
    }
    return this;
  }

  /** Raised webbing following a YZ profile that runs up the front, over, and down the back. */
  strap(x: number, half: number, thickness: number, path: readonly ProfilePoint[], paint: THREE.Color): this {
    const base = this.positions.length / 3;
    path.forEach((here, i) => {
      const before = path[i - 1] ?? here;
      const after = path[i + 1] ?? here;
      const ty = after.y - before.y;
      const tz = after.z - before.z;
      const length = Math.hypot(ty, tz) || 1;
      const outY = here.y - (tz / length) * thickness;
      const outZ = here.z + (ty / length) * thickness;
      this.vertex(x + half, here.y, here.z, paint, IDENTITY);
      this.vertex(x + half, outY, outZ, paint, IDENTITY);
      this.vertex(x - half, outY, outZ, paint, IDENTITY);
      this.vertex(x - half, here.y, here.z, paint, IDENTITY);
    });
    for (let i = 0; i < path.length - 1; i += 1) {
      const a = base + i * 4;
      const b = a + 4;
      for (let side = 0; side < 3; side += 1) {
        this.indices.push(a + side, b + side, a + side + 1, a + side + 1, b + side, b + side + 1);
      }
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private ring(
    section: Section,
    radial: number,
    squareness: number,
    paint: THREE.Color,
    place: THREE.Matrix4,
  ): void {
    const exponent = 2 / squareness;
    for (let j = 0; j < radial; j += 1) {
      const angle = (j / radial) * TAU;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      this.vertex(
        section.rx * Math.sign(c) * Math.abs(c) ** exponent,
        section.y,
        (section.cz ?? 0) + section.rz * Math.sign(s) * Math.abs(s) ** exponent,
        paint,
        place,
      );
    }
  }

  /** Caps repeat their ring so that the rim keeps a crisp edge. */
  private cap(
    section: Section,
    radial: number,
    squareness: number,
    paint: THREE.Color,
    place: THREE.Matrix4,
    top: boolean,
  ): void {
    const centre = this.positions.length / 3;
    this.vertex(0, section.y, section.cz ?? 0, paint, place);
    this.ring(section, radial, squareness, paint, place);
    for (let j = 0; j < radial; j += 1) {
      const here = centre + 1 + j;
      const next = centre + 1 + ((j + 1) % radial);
      if (top) this.indices.push(centre, next, here);
      else this.indices.push(centre, here, next);
    }
  }

  private vertex(x: number, y: number, z: number, paint: THREE.Color, place: THREE.Matrix4): void {
    this.point.set(x, y, z).applyMatrix4(place);
    this.positions.push(this.point.x, this.point.y, this.point.z);
    this.colors.push(paint.r, paint.g, paint.b);
  }
}

/** Vest cross-sections in the torso frame (origin at the hips, +Z to the front). */
const TORSO_SQUARENESS = 2.6;
const TORSO: readonly Section[] = [
  { y: -0.045, rx: 0.078, rz: 0.056 },
  { y: 0, rx: 0.082, rz: 0.058 },
  { y: 0.06, rx: 0.078, rz: 0.055 },
  { y: 0.15, rx: 0.092, rz: 0.062 },
  { y: 0.23, rx: 0.1, rz: 0.064 },
  { y: 0.275, rx: 0.094, rz: 0.056 },
  { y: 0.3, rx: 0.06, rz: 0.042 },
  { y: 0.315, rx: 0.035, rz: 0.032 },
];

function torsoAt(y: number, margin: number): Section {
  let below = TORSO[0] ?? { y: 0, rx: 0, rz: 0 };
  for (const above of TORSO) {
    if (above.y >= y && above.y > below.y) {
      const t = clamp((y - below.y) / (above.y - below.y), 0, 1);
      return { y, rx: lerp(below.rx, above.rx, t) + margin, rz: lerp(below.rz, above.rz, t) + margin };
    }
    below = above;
  }
  return { y, rx: below.rx + margin, rz: below.rz + margin };
}

/** Tapered limb along +Y between two joints: y is relative to bone length, x/z to radius. */
function limbGeometry(): THREE.BufferGeometry {
  const profile: readonly (readonly [number, number])[] = [
    [-0.13, 0.3], [-0.09, 0.7], [-0.02, 0.96], [0.12, 1.04], [0.45, 0.94],
    [0.8, 0.8], [1, 0.74], [1.08, 0.52], [1.12, 0.22],
  ];
  return new GeometrySketch()
    .loft(profile.map(([y, r]) => ({ y, rx: r, rz: r })), WHITE)
    .build();
}

function vestGeometry(): THREE.BufferGeometry {
  return new GeometrySketch()
    .loft(TORSO, WHITE, { radial: 20, squareness: TORSO_SQUARENESS })
    .build();
}

/** Coloured belts with a pale reflective strip, plus two shoulder braces. */
function harnessGeometry(): THREE.BufferGeometry {
  const reflective = new THREE.Color(0xe6ecec);
  const edging = new THREE.Color(0x2b3fae);
  const sketch = new GeometrySketch();
  const belt = (y: number, half: number, margin: number, paint: THREE.Color): void => {
    sketch.loft(
      [
        torsoAt(y - half, 0),
        torsoAt(y - half + 0.002, margin),
        torsoAt(y + half - 0.002, margin),
        torsoAt(y + half, 0),
      ],
      paint,
      { radial: 20, squareness: TORSO_SQUARENESS, caps: false },
    );
  };
  for (const y of [0.05, 0.17]) {
    belt(y, 0.021, 0.004, edging);
    belt(y, 0.01, 0.007, reflective);
  }

  const braceX = 0.05;
  const front = [0.02, 0.08, 0.15, 0.21, 0.25, 0.28, 0.295, 0.304].map((y) => {
    const { rx, rz } = torsoAt(y, 0);
    const inside = Math.max(0, 1 - (braceX / rx) ** TORSO_SQUARENESS);
    return { y, z: rz * inside ** (1 / TORSO_SQUARENESS) };
  });
  const back = front.map(({ y, z }) => ({ y, z: -z })).reverse();
  const path = [...front, ...back];
  return sketch
    .strap(braceX, 0.01, 0.006, path, reflective)
    .strap(-braceX, 0.01, 0.006, path, reflective)
    .build();
}

/** Unit cuff around +Y, one radius wide and one unit tall. */
function bandGeometry(): THREE.BufferGeometry {
  return new GeometrySketch()
    .loft(
      [
        { y: -0.5, rx: 0.86, rz: 0.86 },
        { y: -0.4, rx: 1, rz: 1 },
        { y: 0.4, rx: 1, rz: 1 },
        { y: 0.5, rx: 0.86, rz: 0.86 },
      ],
      WHITE,
      { caps: false },
    )
    .build();
}

/** Hard hat with a ridge, neck guard and wrap visor. Origin at the base of the neck. */
function helmetGeometry(): THREE.BufferGeometry {
  const trim = new THREE.Color(0.32, 0.32, 0.34);
  const visor = new THREE.Color(0.03, 0.05, 0.07);
  const along = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  return new GeometrySketch()
    .loft(
      [
        { y: 0.083, rx: 0.068, rz: 0.076 },
        { y: 0.102, rx: 0.069, rz: 0.077 },
        { y: 0.125, rx: 0.062, rz: 0.069 },
        { y: 0.145, rx: 0.045, rz: 0.05 },
        { y: 0.157, rx: 0.022, rz: 0.026 },
        { y: 0.16, rx: 0.006, rz: 0.007 },
      ],
      WHITE,
      { radial: 18 },
    )
    .loft(
      [
        { y: 0.077, rx: 0.073, rz: 0.085, cz: 0.006 },
        { y: 0.081, rx: 0.077, rz: 0.09, cz: 0.006 },
        { y: 0.087, rx: 0.069, rz: 0.079, cz: 0.003 },
      ],
      WHITE,
      { radial: 18 },
    )
    // Ridge, lofted along Z: after the rotation its height is -cz.
    .loft(
      [
        { y: -0.055, rx: 0.007, rz: 0.012, cz: -0.122 },
        { y: -0.03, rx: 0.009, rz: 0.012, cz: -0.15 },
        { y: 0, rx: 0.01, rz: 0.012, cz: -0.155 },
        { y: 0.03, rx: 0.009, rz: 0.012, cz: -0.15 },
        { y: 0.055, rx: 0.007, rz: 0.012, cz: -0.122 },
      ],
      trim,
      { radial: 8, squareness: 4, place: along },
    )
    .loft(
      [
        { y: 0.03, rx: 0.044, rz: 0.012, cz: -0.052 },
        { y: 0.084, rx: 0.056, rz: 0.02, cz: -0.052 },
      ],
      WHITE,
      { squareness: 3 },
    )
    .loft(
      [
        { y: 0.05, rx: 0.044, rz: 0.026, cz: 0.04 },
        { y: 0.056, rx: 0.052, rz: 0.031, cz: 0.04 },
        { y: 0.079, rx: 0.056, rz: 0.034, cz: 0.04 },
      ],
      visor,
      { radial: 16, squareness: 2.4 },
    )
    .build();
}

/** Work boot. Origin at the ankle, sole at y = -ANKLE, toes towards +Z. */
function bootGeometry(): THREE.BufferGeometry {
  const leather = new THREE.Color(0x2a2623);
  const rubber = new THREE.Color(0x77736a);
  const along = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const slice = (z: number, bottom: number, top: number, half: number): Section => ({
    y: z,
    rx: half,
    rz: (top - bottom) / 2,
    cz: -(top + bottom) / 2,
  });
  // Beyond the pivots the sole curves up, so it never dips below ground while rolling.
  return new GeometrySketch()
    .loft(
      [
        slice(-0.043, -0.04, 0, 0.022),
        slice(-HEEL, -ANKLE, 0.005, 0.028),
        slice(0.02, -ANKLE, 0, 0.03),
        slice(0.06, -ANKLE, -0.014, 0.033),
        slice(BALL, -ANKLE, -0.019, 0.031),
        slice(0.105, -0.033, -0.022, 0.02),
      ],
      leather,
      { squareness: 3, place: along },
    )
    .loft(
      [
        slice(-0.043, -0.04, -0.03, 0.025),
        slice(-HEEL, -ANKLE, -0.032, 0.031),
        slice(0.06, -ANKLE, -0.033, 0.036),
        slice(BALL, -ANKLE, -0.033, 0.034),
        slice(0.105, -0.033, -0.026, 0.022),
      ],
      rubber,
      { squareness: 4, place: along },
    )
    .loft(
      [
        { y: -0.012, rx: 0.034, rz: 0.036 },
        { y: 0.045, rx: 0.038, rz: 0.04 },
        { y: 0.054, rx: 0.035, rz: 0.037 },
      ],
      leather,
    )
    .build();
}

/** Rescue pack with a rolled blanket and a stub antenna, in the torso frame. */
function packGeometry(): THREE.BufferGeometry {
  const canvas = new THREE.Color(0x39434d);
  const roll = new THREE.Color(0xb8452a);
  const pale = new THREE.Color(0xdde4e2);
  const steel = new THREE.Color(0x8c969c);
  const sideways = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(0, 0.078, -0.084);
  return new GeometrySketch()
    .loft(
      [
        { y: 0.09, rx: 0.049, rz: 0.021, cz: -0.079 },
        { y: 0.1, rx: 0.056, rz: 0.027, cz: -0.081 },
        { y: 0.235, rx: 0.053, rz: 0.025, cz: -0.079 },
        { y: 0.25, rx: 0.043, rz: 0.018, cz: -0.075 },
      ],
      canvas,
      { radial: 16, squareness: 5 },
    )
    .loft(
      [
        { y: -0.064, rx: 0.017, rz: 0.017 },
        { y: -0.058, rx: 0.021, rz: 0.021 },
        { y: 0.058, rx: 0.021, rz: 0.021 },
        { y: 0.064, rx: 0.017, rz: 0.017 },
      ],
      roll,
      { place: sideways },
    )
    .loft(
      [
        { y: 0.155, rx: 0.036, rz: 0.004, cz: -0.106 },
        { y: 0.185, rx: 0.036, rz: 0.004, cz: -0.106 },
      ],
      pale,
      { squareness: 6 },
    )
    .loft(
      [
        { y: 0.24, rx: 0.004, rz: 0.004 },
        { y: 0.32, rx: 0.0025, rz: 0.0025 },
      ],
      steel,
      { radial: 6, place: new THREE.Matrix4().makeTranslation(0.037, 0, -0.078) },
    )
    .build();
}

/** Open toolbox. Origin on the ground, length along X, lid hinged on the +Z side. */
function toolboxGeometry(): THREE.BufferGeometry {
  const enamel = new THREE.Color(0xa92a22);
  const inside = new THREE.Color(0x17191c);
  const steel = new THREE.Color(0xa3adb2);
  const grip = new THREE.Color(0xe0a21c);
  const lid = new THREE.Matrix4().makeRotationX(0.35).setPosition(0, 0.082, 0.042);
  const sketch = new GeometrySketch()
    .loft(
      [
        { y: 0, rx: 0.094, rz: 0.039 },
        { y: 0.008, rx: 0.1, rz: 0.045 },
        { y: 0.082, rx: 0.1, rz: 0.045 },
        { y: 0.088, rx: 0.096, rz: 0.041 },
      ],
      enamel,
      { radial: 16, squareness: 8 },
    )
    .loft(
      [
        { y: 0.086, rx: 0.089, rz: 0.034 },
        { y: 0.0895, rx: 0.089, rz: 0.034 },
      ],
      inside,
      { radial: 16, squareness: 8 },
    )
    .loft(
      [
        { y: 0, rx: 0.098, rz: 0.006 },
        { y: 0.068, rx: 0.098, rz: 0.006 },
        { y: 0.074, rx: 0.09, rz: 0.004 },
      ],
      enamel,
      { radial: 16, squareness: 8, place: lid },
    );
  for (const x of [-0.055, 0.055]) {
    sketch.loft(
      [
        { y: 0.052, rx: 0.011, rz: 0.004 },
        { y: 0.078, rx: 0.011, rz: 0.004 },
      ],
      steel,
      { radial: 8, squareness: 6, place: new THREE.Matrix4().makeTranslation(x, 0, -0.046) },
    );
  }
  const tools: readonly (readonly [number, number, number, THREE.Color])[] = [
    [-0.05, 0.008, 0.118, grip],
    [-0.012, -0.01, 0.109, steel],
    [0.036, 0.006, 0.113, grip],
  ];
  for (const [x, z, top, paint] of tools) {
    sketch.loft(
      [
        { y: 0.086, rx: 0.006, rz: 0.006 },
        { y: top - 0.004, rx: 0.008, rz: 0.008 },
        { y: top, rx: 0.005, rz: 0.005 },
      ],
      paint,
      { radial: 8, place: new THREE.Matrix4().makeTranslation(x, 0, z) },
    );
  }
  return sketch.build();
}

/** Service torch along +Y. Origin at the grip. */
function torchGeometry(): THREE.BufferGeometry {
  const rubber = new THREE.Color(0x202428);
  const collar = new THREE.Color(0xe8b21e);
  return new GeometrySketch()
    .loft(
      [
        { y: -0.045, rx: 0.01, rz: 0.01 },
        { y: -0.04, rx: 0.013, rz: 0.013 },
        { y: 0.042, rx: 0.012, rz: 0.012 },
      ],
      rubber,
      { radial: 10 },
    )
    .loft(
      [
        { y: 0.04, rx: 0.013, rz: 0.013 },
        { y: 0.054, rx: 0.021, rz: 0.021 },
        { y: 0.066, rx: 0.021, rz: 0.021 },
      ],
      collar,
      { radial: 10 },
    )
    .build();
}

function lensGeometry(): THREE.BufferGeometry {
  return new GeometrySketch()
    .loft(
      [
        { y: 0.064, rx: 0.018, rz: 0.018 },
        { y: 0.07, rx: 0.016, rz: 0.016 },
        { y: 0.074, rx: 0.008, rz: 0.008 },
      ],
      WHITE,
      { radial: 10 },
    )
    .build();
}

/* ----------------------------------------------------------------- roster */

interface CrewProfile {
  readonly lane: number;
  readonly station: number;
  readonly post: number;
  readonly stationYaw: number;
  readonly postYaw: number;
  readonly build: number;
  readonly pace: number;
  readonly period: number;
  readonly startClock: number;
  readonly waveRate: number;
  readonly vest: THREE.Color;
  readonly accent: THREE.Color;
  readonly helmet: THREE.Color;
  readonly trousers: THREE.Color;
  readonly sleeves: THREE.Color;
  readonly skin: THREE.Color;
  readonly gloves: THREE.Color;
}

const SKIN_TONES: readonly number[] = [0xf0c8a4, 0xd9a176, 0xb57a4e, 0x8a5836, 0x5b3a28];

/**
 * Worker 0 works on the -Z side and answers alarms at -X; worker 1 mirrors it.
 * They start past the centre line, so an alarm makes them cross in separate lanes.
 */
function recruit(slot: 0 | 1, random: () => number): CrewProfile {
  const outward = slot === 0 ? -1 : 1;
  const between = (low: number, high: number): number => lerp(low, high, random());
  const period = between(5.2, 6.8);
  const cloth = between(0.88, 1.12);
  return {
    lane: outward * 0.03,
    station: -outward * between(0.11, 0.13),
    post: outward * between(0.417, 0.433),
    stationYaw: slot === 0 ? Math.PI : 0,
    postYaw: (outward * Math.PI) / 2 + 0.35,
    build: between(0.96, 1.04),
    pace: between(0.96, 1.04),
    period,
    // One worker starts at the deck panel, the other reaching into the toolbox.
    startClock: period * ((slot === 0 ? 0.6 : 0.26) + between(-0.03, 0.03)),
    waveRate: between(5.5, 6.5),
    vest: new THREE.Color(slot === 0 ? 0xc6ff1a : 0xff6a13),
    accent: new THREE.Color(slot === 0 ? 0xff7a1c : 0xd8ff3a),
    helmet: new THREE.Color(slot === 0 ? 0xf4f0e2 : 0x2f7fd0),
    trousers: new THREE.Color(slot === 0 ? 0x2c3646 : 0x3b3f36).multiplyScalar(cloth),
    sleeves: new THREE.Color(slot === 0 ? 0x4c5c74 : 0x5a6052).multiplyScalar(cloth),
    skin: new THREE.Color(SKIN_TONES[Math.floor(random() * SKIN_TONES.length)] ?? 0xb57a4e),
    gloves: new THREE.Color(slot === 0 ? 0xd2932f : 0x50606c),
  };
}

/* ----------------------------------------------------------------- motion */

interface Motion {
  x: number;
  /** Signed speed along X. */
  v: number;
  yaw: number;
  /** Stride count; the left foot lands on whole values. */
  phase: number;
  clock: number;
  /** Linear 0..1 ramps, eased when posed. */
  kneel: number;
  signal: number;
  /** Stepping in place while turning. */
  pivot: number;
  /** Smoothed forward acceleration, -1..1. */
  drive: number;
}

function newMotion(): Motion {
  return { x: 0, v: 0, yaw: 0, phase: 0, clock: 0, kneel: 0, signal: 0, pivot: 0, drive: 0 };
}

function mixMotion(out: Motion, a: Motion, b: Motion, t: number): void {
  out.x = lerp(a.x, b.x, t);
  out.v = lerp(a.v, b.v, t);
  out.yaw = lerp(a.yaw, b.yaw, t);
  out.phase = lerp(a.phase, b.phase, t);
  out.clock = lerp(a.clock, b.clock, t);
  out.kneel = lerp(a.kneel, b.kneel, t);
  out.signal = lerp(a.signal, b.signal, t);
  out.pivot = lerp(a.pivot, b.pivot, t);
  out.drive = lerp(a.drive, b.drive, t);
}

function settle(motion: Motion, profile: CrewProfile, responding: boolean): void {
  motion.x = responding ? profile.post : profile.station;
  motion.v = 0;
  motion.yaw = responding ? profile.postYaw : profile.stationYaw;
  motion.phase = 0;
  motion.clock = profile.startClock;
  motion.kneel = responding ? 0 : 1;
  motion.signal = responding ? 1 : 0;
  motion.pivot = 0;
  motion.drive = 0;
}

/** Distance covered by one full cycle (two steps), as a fraction of height. */
function strideOf(speed: number): number {
  if (speed < WALK) return lerp(0.3, 0.68, speed / WALK);
  return lerp(0.68, 1.2, clamp((speed - WALK) / (FULL_RUN_GAIT - WALK), 0, 1));
}

function locomotionOf(speed: number): number {
  return smooth(0, 0.03, speed);
}

function travelYaw(direction: number): number {
  return direction < 0 ? -Math.PI / 2 : Math.PI / 2;
}

const DRIVE_BLEND = 1 - Math.exp(-10 * STEP);

/** Advances one worker by exactly STEP seconds. */
function advance(m: Motion, p: CrewProfile, responding: boolean, alarm: number): void {
  const goal = responding ? p.post : p.station;
  const gap = goal - m.x;
  const direction = Math.sign(gap);
  const arrived = gap === 0 && m.v === 0;
  const upright = 1 - smooth(0.15, 0.7, m.kneel);

  // Face the way we are moving; brake fully before turning back.
  let heading = responding ? p.postYaw : p.stationYaw;
  if (!arrived) heading = travelYaw(Math.abs(m.v) > 0.01 ? m.v : gap);
  const turn = wrapAngle(heading - m.yaw);
  const turnLimit = TURN_RATE * (0.2 + 0.8 * upright) * STEP;
  const turned = clamp(turn * TURN_GAIN * STEP, -turnLimit, turnLimit);
  m.yaw += turned;

  let wanted = 0;
  if (!arrived && m.v * direction >= 0) {
    const aligned = smooth(0.5, 0.95, Math.cos(travelYaw(direction) - m.yaw));
    const cruise = (responding ? lerp(BRISK, RUN, alarm) : WALK) * p.pace;
    const stopping = Math.sqrt(2 * BRAKE_PROFILE * Math.abs(gap));
    wanted = direction * Math.min(cruise * upright * aligned, stopping);
  }
  const before = m.v;
  const change = (Math.abs(wanted) < Math.abs(before) ? BRAKE_LIMIT : ACCELERATION) * STEP;
  m.v += clamp(wanted - before, -change, change);

  const forward = m.v === 0 ? direction : Math.sign(m.v);
  const push = clamp(((m.v - before) * forward) / (ACCELERATION * STEP), -1, 1);
  m.drive += (push - m.drive) * DRIVE_BLEND;

  const speed = Math.abs(m.v);
  const travel = m.v * STEP;
  if (direction !== 0 && travel * direction >= 0 && Math.abs(gap) <= Math.max(ARRIVAL, Math.abs(travel))) {
    m.x = goal;
    m.v = 0;
  } else {
    m.x += travel;
  }

  // Phase follows distance, which is what keeps the supporting foot planted.
  m.phase += (speed * STEP) / (strideOf(speed) * HEIGHT);
  m.phase += m.pivot * (1 - locomotionOf(speed)) * PIVOT_CADENCE * STEP;
  m.pivot = approach(m.pivot, Math.abs(turned) > 0.8 * STEP && upright > 0.5 ? 1 : 0, 8 * STEP);

  const facing = Math.abs(turn) < 0.5;
  const kneeling = !responding && arrived && facing;
  m.kneel = approach(m.kneel, kneeling ? 1 : 0, STEP / (kneeling ? 0.9 : 0.45));
  m.signal = approach(m.signal, responding && arrived ? 1 : 0, STEP / 0.5);
  m.clock += STEP;
}

/* ------------------------------------------------------------------- pose */

interface CrewParts {
  readonly limbs: THREE.InstancedMesh;
  readonly vests: THREE.InstancedMesh;
  readonly harnesses: THREE.InstancedMesh;
  readonly bands: THREE.InstancedMesh;
  readonly skin: THREE.InstancedMesh;
  readonly helmets: THREE.InstancedMesh;
  readonly boots: THREE.InstancedMesh;
  readonly packs: THREE.InstancedMesh;
  readonly torches: THREE.InstancedMesh;
  readonly lenses: THREE.InstancedMesh;
}

/** Working memory of one crew, allocated once so that a tick allocates nothing. */
class Scratch {
  readonly root = new THREE.Matrix4();
  readonly torso = new THREE.Matrix4();
  readonly head = new THREE.Matrix4();
  readonly local = new THREE.Matrix4();
  readonly world = new THREE.Matrix4();
  readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');
  readonly size = new THREE.Vector3(HEIGHT, HEIGHT, HEIGHT);
  readonly build = new THREE.Vector3(1, 1, 1);
  readonly pelvis = new THREE.Vector3();
  readonly leftAnkle = new THREE.Vector3();
  readonly rightAnkle = new THREE.Vector3();
  readonly from = new THREE.Vector3();
  readonly joint = new THREE.Vector3();
  readonly hand = new THREE.Vector3();
  readonly goal = new THREE.Vector3();
  readonly pole = new THREE.Vector3();
  readonly otherPole = new THREE.Vector3();
  readonly aim = new THREE.Vector3();
  readonly axis = new THREE.Vector3();
  readonly bend = new THREE.Vector3();
  readonly basisX = new THREE.Vector3();
  readonly basisY = new THREE.Vector3();
  readonly basisZ = new THREE.Vector3();
  readonly offset = new THREE.Vector3();
}

/**
 * Places one ankle in the worker frame and returns the foot pitch (toes up > 0).
 * Stance: the heel lands, the sole flattens, then the foot rolls over its ball.
 * The pitch pivots around whichever part of the sole touches the ground.
 */
function placeFoot(
  ankle: THREE.Vector3,
  side: number,
  phase: number,
  m: Motion,
  run: number,
  loco: number,
  kneel: number,
): number {
  const stride = strideOf(Math.abs(m.v));
  const duty = lerp(0.62, 0.34, run);
  const half = (stride * duty) / 2;
  const strike = lerp(0.34, 0.2, run);
  const pushOff = lerp(0.5, 0.62, run);
  const cycle = fraction(phase);
  let along: number;
  let lift = 0;
  let pitch: number;
  if (cycle < duty) {
    const s = cycle / duty;
    along = half - stride * cycle;
    pitch = strike * (1 - smooth(0, 0.2, s)) - pushOff * smooth(0.55, 1, s);
  } else {
    const u = (cycle - duty) / (1 - duty);
    const follow = -stride * (1 - duty) * 0.8;
    along = half * (6 * u * u - 4 * u * u * u - 1) + follow * u * (2 * u - 1) * (u - 1);
    lift = lerp(0.045, 0.19, run) * 6.75 * u * (1 - u) * (1 - u);
    const tuck = Math.sin(Math.PI * u);
    pitch = lerp(-pushOff, strike, smooth(0.1, 0.85, u)) - run * 0.45 * tuck * tuck;
  }

  // Standing still, the feet rest slightly staggered.
  along = (along - 0.03 * run) * loco + (1 - loco) * side * 0.018;
  lift *= Math.max(loco, m.pivot * 0.7);
  pitch *= loco;

  // Half-kneeling: left foot flat ahead, right foot behind on its toes.
  const shift = Math.sin(Math.PI * kneel);
  along = lerp(along, side > 0 ? 0.15 : -0.245, kneel);
  lift = lerp(lift, 0, kneel) + shift * (side > 0 ? 0.035 : 0.012);
  pitch = lerp(pitch, side > 0 ? 0 : -0.65, kneel);

  const c = Math.cos(pitch);
  const s = Math.sin(Math.abs(pitch));
  const x = side * lerp(0.052, 0.032, run * loco);
  if (pitch >= 0) ankle.set(x, lift + ANKLE * c + HEEL * s, along - HEEL + HEEL * c - ANKLE * s);
  else ankle.set(x, lift + ANKLE * c + BALL * s, along + BALL - BALL * c + ANKLE * s);
  return pitch;
}

/** Highest hip that still lets a leg reach its ankle. */
function hipCeiling(hipX: number, hipZ: number, ankle: THREE.Vector3): number {
  const dx = ankle.x - hipX;
  const dz = ankle.z - hipZ;
  return ankle.y + Math.sqrt(Math.max(0, LEG_REACH * LEG_REACH - dx * dx - dz * dz));
}

/** Two-bone solver: writes s.joint and pulls `target` within reach. */
function solveJoint(s: Scratch, target: THREE.Vector3, upper: number, lower: number): void {
  s.axis.subVectors(target, s.from);
  const distance = s.axis.length();
  if (distance > 1e-6) s.axis.divideScalar(distance);
  else s.axis.set(0, -1, 0);
  const reach = clamp(distance, Math.abs(upper - lower) + 0.002, (upper + lower) * 0.999);
  target.copy(s.from).addScaledVector(s.axis, reach);

  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const height = Math.sqrt(Math.max(0, upper * upper - along * along));
  s.bend.copy(s.pole).addScaledVector(s.axis, -s.pole.dot(s.axis));
  if (s.bend.lengthSq() < 1e-8) s.bend.set(s.axis.y, -s.axis.x, 0);
  if (s.bend.lengthSq() < 1e-8) s.bend.set(1, 0, 0);
  s.bend.normalize();
  s.joint.copy(s.from).addScaledVector(s.axis, along).addScaledVector(s.bend, height);
}

function put(s: Scratch, mesh: THREE.InstancedMesh, index: number, local: THREE.Matrix4): void {
  mesh.setMatrixAt(index, s.world.multiplyMatrices(s.root, local));
}

/** Orients an instance along a -> b: `start` and `span` are measured along that axis. */
function putAlong(
  s: Scratch,
  mesh: THREE.InstancedMesh,
  index: number,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  start: number,
  span: number,
): void {
  s.basisY.subVectors(b, a);
  if (s.basisY.lengthSq() < 1e-12) s.basisY.set(0, 1, 0);
  s.basisY.normalize();
  // World X crossed with the axis, unless the axis is nearly X itself.
  s.basisZ.set(0, -s.basisY.z, s.basisY.y);
  if (s.basisZ.lengthSq() < 0.02) s.basisZ.set(0, 0, 1).addScaledVector(s.basisY, -s.basisY.z);
  s.basisZ.normalize();
  s.basisX.crossVectors(s.basisY, s.basisZ);
  s.offset.copy(a).addScaledVector(s.basisY, start);
  s.basisX.multiplyScalar(radius);
  s.basisY.multiplyScalar(span);
  s.basisZ.multiplyScalar(radius);
  s.local.makeBasis(s.basisX, s.basisY, s.basisZ).setPosition(s.offset);
  put(s, mesh, index, s.local);
}

/**
 * Poses one worker. The worker frame uses fractions of HEIGHT, +Z forward and
 * +X to the worker's left; `root` maps it into the group.
 */
function poseWorker(s: Scratch, parts: CrewParts, slot: number, p: CrewProfile, m: Motion): void {
  const speed = Math.abs(m.v);
  const run = smooth(WALK, FULL_RUN_GAIT, speed);
  const loco = locomotionOf(speed);
  const kneel = smooth(0, 1, m.kneel);
  const signal = smooth(0, 1, m.signal);
  const duty = lerp(0.62, 0.34, run);
  const angle = TAU * fraction(m.phase);

  // Maintenance loop: work on the deck, reach into the toolbox, glance around.
  const task = fraction(m.clock / p.period);
  const box = plateau(task, 0.08, 0.2, 0.42, 0.54);
  const glance = plateau(task, 0.72, 0.78, 0.88, 0.95);
  const breath = Math.sin(m.clock * 1.9);
  const wave = 0.1 + 0.42 * Math.sin(m.clock * p.waveRate);

  s.root.makeRotationY(m.yaw).scale(s.size).setPosition(m.x, 0, p.lane);

  // Feet first: the pelvis is then lowered as far as the supporting legs require.
  const leftPitch = placeFoot(s.leftAnkle, 1, m.phase, m, run, loco, kneel);
  const rightPitch = placeFoot(s.rightAnkle, -1, m.phase + 0.5, m, run, loco, kneel);
  const sway = loco * lerp(0.014, 0.006, run) * Math.cos(angle - Math.PI * duty);
  const hipX = sway + signal * 0.012 * Math.sin(m.clock * 1.3);
  // Walking vaults over the supporting leg; running compresses onto it.
  const bob = loco * lerp(0.008, -0.018, run) * Math.cos(2 * angle - TAU * duty);
  let hipY = STANDING_HIP - 0.02 * loco - 0.02 * run + bob;
  hipY = lerp(hipY, KNEELING_HIP + 0.003 * (1 + breath), kneel);
  hipY = Math.min(
    hipY,
    hipCeiling(hipX + HIP_HALF, 0, s.leftAnkle),
    hipCeiling(hipX - HIP_HALF, 0, s.rightAnkle),
  );
  s.pelvis.set(hipX, hipY, 0);

  let lean = 0.05 * loco + 0.19 * run + 0.1 * m.drive;
  lean = lerp(lean, 0.62 + 0.012 * breath, kneel);
  lean = lerp(lean, 0.03 + 0.012 * breath, signal);
  let twist = loco * lerp(0.08, 0.17, run) * Math.cos(angle);
  twist = lerp(twist, -0.16 * box, kneel);
  twist = lerp(twist, -0.06 * wave, signal);
  const roll = kneel * (0.04 + 0.12 * box);
  s.euler.set(lean, twist, roll, 'YXZ');
  s.torso.makeRotationFromEuler(s.euler).setPosition(s.pelvis);

  s.build.set(p.build, 1, 1);
  s.local.copy(s.torso).scale(s.build);
  put(s, parts.vests, slot, s.local);
  put(s, parts.harnesses, slot, s.local);
  put(s, parts.packs, slot, s.local);

  // The head stabilises the gaze instead of inheriting the torso rotation.
  let nod = 0.04 * loco;
  nod = lerp(nod, 0.5 - 0.42 * glance, kneel);
  let look = 0;
  look = lerp(look, -0.5 * box + 0.6 * glance, kneel);
  look = lerp(look, 0.3 * Math.sin(m.clock * 0.9), signal);
  s.goal.set(0, NECK_RISE, 0).applyMatrix4(s.torso);
  s.euler.set(nod, look, 0, 'YXZ');
  s.head.makeRotationFromEuler(s.euler).setPosition(s.goal);
  put(s, parts.helmets, slot, s.head);
  s.local.makeScale(0.054, 0.066, 0.06).setPosition(0, 0.07, 0.004).premultiply(s.head);
  put(s, parts.skin, slot * SKIN, s.local);

  const limb = slot * LIMBS;
  const band = slot * BANDS;
  s.from.set(hipX - 0.035, hipY, 0);
  s.hand.set(hipX + 0.035, hipY, 0);
  putAlong(s, parts.limbs, limb + 8, s.from, s.hand, 0.056 * p.build, 0, 0.07);
  s.from.set(0, 0.29, 0).applyMatrix4(s.torso);
  s.hand.set(0, 0.04, 0).applyMatrix4(s.head);
  putAlong(s, parts.limbs, limb + 9, s.from, s.hand, 0.032, 0, s.from.distanceTo(s.hand));

  for (let which = 0; which < 2; which += 1) {
    const side = which === 0 ? 1 : -1;
    const ankle = which === 0 ? s.leftAnkle : s.rightAnkle;
    const pitch = which === 0 ? leftPitch : rightPitch;

    /* leg */
    s.from.set(hipX + side * HIP_HALF, hipY, 0);
    s.pole.set(side * 0.06, 0, 1);
    solveJoint(s, ankle, THIGH, SHIN);
    putAlong(s, parts.limbs, limb + which * 2, s.from, s.joint, 0.055 * p.build, 0, THIGH);
    putAlong(s, parts.limbs, limb + which * 2 + 1, s.joint, ankle, 0.043 * p.build, 0, SHIN);
    putAlong(s, parts.bands, band + which, s.joint, ankle, 0.044 * p.build, SHIN * 0.5, 0.032);
    s.local.makeRotationX(-pitch).setPosition(ankle);
    put(s, parts.boots, slot * 2 + which, s.local);

    /* arm: stride swing opposes the leg on the same side */
    const shoulderX = side * SHOULDER_HALF * p.build;
    s.from.set(shoulderX, SHOULDER_RISE, 0).applyMatrix4(s.torso);
    const swing = -side * lerp(0.34, 0.75, run) * loco * Math.cos(angle) - 0.08 * run;
    const flexed = swing + 0.22 + 0.1 * loco + 1.35 * run;
    s.hand
      .set(
        shoulderX + side * (0.12 * UPPER_ARM - 0.12 * run * FOREARM),
        SHOULDER_RISE - UPPER_ARM * Math.cos(swing) - FOREARM * Math.cos(flexed),
        UPPER_ARM * Math.sin(swing) + FOREARM * Math.sin(flexed),
      )
      .applyMatrix4(s.torso);
    s.pole.set(side * 0.35, -0.15, -1);

    if (kneel > 0) {
      if (which === 0) {
        s.goal.set(0.12, 0.34 + 0.006 * breath, 0.25);
      } else {
        // Small circular wrench strokes on the deck, slower rummaging in the box.
        const turnAngle = m.clock * 7.5;
        const stroke = 0.016 * (1 - box) * (1 - glance);
        s.goal.set(
          lerp(-0.03, -0.25, box) + stroke * Math.cos(turnAngle),
          lerp(0.215, 0.2, box) + box * 0.012 * Math.sin(m.clock * 4.2),
          lerp(0.25, 0.235, box) + stroke * Math.sin(turnAngle),
        );
      }
      s.hand.lerp(s.goal, kneel);
      s.pole.lerp(s.otherPole.set(side * 0.8, -0.2, -0.6), kneel);
    }
    if (signal > 0) {
      if (which === 0) {
        s.goal.set(0.322 * Math.sin(wave), 0.322 * Math.cos(wave), 0.03).add(s.from);
        s.otherPole.set(0.8, 0, -0.5);
      } else {
        s.goal.set(-0.05, -0.02 + 0.05 * Math.sin(m.clock * 2.1), 0.29).add(s.from);
        s.otherPole.set(-0.5, -0.8, 0);
      }
      s.hand.lerp(s.goal, signal);
      // The signaling hand must clear the shoulder as the forearm rises.
      // A straight interpolation crosses the IK pivot, flipping the elbow.
      if (which===0) s.hand.z+=.195*Math.sin(Math.PI*signal);
      s.pole.lerp(s.otherPole, signal);
    }
    solveJoint(s, s.hand, UPPER_ARM, FOREARM);
    putAlong(s, parts.limbs, limb + 4 + which * 2, s.from, s.joint, 0.036 * p.build, 0, UPPER_ARM);
    putAlong(s, parts.limbs, limb + 5 + which * 2, s.joint, s.hand, 0.031 * p.build, 0, FOREARM);
    putAlong(s, parts.bands, band + 2 + which, s.from, s.joint, 0.037 * p.build, UPPER_ARM * 0.55, 0.026);
    putAlong(s, parts.bands, band + 4 + which, s.joint, s.hand, 0.031 * p.build, FOREARM * 0.68, 0.022);
    putAlong(s, parts.skin, slot * SKIN + 1 + which, s.joint, s.hand, 0.028, FOREARM + 0.03, 0.036);

    /* torch in the left glove */
    if (which === 0) {
      s.axis.subVectors(s.hand, s.joint).normalize();
      s.hand.addScaledVector(s.axis, 0.03);
      s.aim.set(0, -0.15, 1);
      s.aim.lerp(s.goal.set(-0.6, -0.7, 0.25 + 0.08 * Math.sin(m.clock * 0.8)), kneel);
      s.aim.lerp(s.goal.set(Math.sin(wave), Math.cos(wave), 0.15), signal);
      s.goal.copy(s.hand).add(s.aim);
      putAlong(s, parts.torches, slot, s.hand, s.goal, 1, 0, 1);
      putAlong(s, parts.lenses, slot, s.hand, s.goal, 1, 0, 1);
    }
  }
}

/** Static colours. The right limbs are darker so that the stride reads at a few pixels. */
function paintWorker(parts: CrewParts, slot: number, p: CrewProfile): void {
  const shade = new THREE.Color();
  const limb = slot * LIMBS;
  for (let which = 0; which < 2; which += 1) {
    const depth = which === 0 ? 1 : 0.74;
    shade.copy(p.trousers).multiplyScalar(depth);
    parts.limbs.setColorAt(limb + which * 2, shade);
    parts.limbs.setColorAt(limb + which * 2 + 1, shade);
    shade.copy(p.sleeves).multiplyScalar(depth);
    parts.limbs.setColorAt(limb + 4 + which * 2, shade);
    parts.limbs.setColorAt(limb + 5 + which * 2, shade);
    parts.skin.setColorAt(slot * SKIN + 1 + which, p.gloves);
  }
  parts.limbs.setColorAt(limb + 8, p.trousers);
  parts.limbs.setColorAt(limb + 9, p.skin);
  parts.skin.setColorAt(slot * SKIN, p.skin);
  parts.vests.setColorAt(slot, p.vest);
  parts.helmets.setColorAt(slot, p.helmet);
  for (let i = 0; i < BANDS; i += 1) parts.bands.setColorAt(slot * BANDS + i, p.accent);
}

/* ------------------------------------------------------------------- crew */

function ignoreRaycast(): void {
  // Decorative: never intercepts picking meant for the scene behind it.
}

/** Creates one crew. See the header of this file for the full contract. */
export function deckCrew(seed: number): DeckCrew {
  const random = seededRandom(seed);
  const profileA = recruit(0, random);
  const profileB = recruit(1, random);

  const group = new THREE.Group();
  group.name = 'deck-crew';

  const fabric = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  const fluorescent = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    metalness: 0,
    emissive: 0x6a6410,
    emissiveIntensity: 0.25,
  });
  const reflective = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.25,
    emissive: 0x8fa3a0,
    emissiveIntensity: 0.14,
  });
  const skinMaterial = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.18 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xfff2cf,
    roughness: 0.2,
    metalness: 0,
    emissive: 0xffd98a,
    emissiveIntensity: 0.7,
  });
  const materials: readonly THREE.Material[] = [
    fabric, fluorescent, reflective, skinMaterial, painted, glass,
  ];

  const meshes: THREE.InstancedMesh[] = [];
  const add = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = `deck-crew:${name}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Fixed bounds of the whole causeway: Three would otherwise cache stale ones.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, HEIGHT / 2, 0), 0.52);
    mesh.raycast = ignoreRaycast;
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };

  const parts: CrewParts = {
    limbs: add('limbs', limbGeometry(), fabric, LIMBS * 2),
    vests: add('vests', vestGeometry(), fluorescent, 2),
    harnesses: add('harnesses', harnessGeometry(), reflective, 2),
    bands: add('bands', bandGeometry(), reflective, BANDS * 2),
    skin: add('skin', new THREE.SphereGeometry(1, 14, 10), skinMaterial, SKIN * 2),
    helmets: add('helmets', helmetGeometry(), painted, 2),
    boots: add('boots', bootGeometry(), fabric, 4),
    packs: add('packs', packGeometry(), painted, 2),
    torches: add('torches', torchGeometry(), painted, 2),
    lenses: add('lenses', lensGeometry(), glass, 2),
  };
  const moving: readonly THREE.InstancedMesh[] = [...meshes];
  const toolboxes = add('toolboxes', toolboxGeometry(), painted, 2);
  toolboxes.instanceMatrix.setUsage(THREE.StaticDrawUsage);

  const scratch = new Scratch();
  const placeToolbox = (slot: number, p: CrewProfile): void => {
    scratch.root.makeRotationY(p.stationYaw).scale(scratch.size).setPosition(p.station, 0, p.lane);
    scratch.local.makeTranslation(-0.28, 0, 0.22);
    put(scratch, toolboxes, slot, scratch.local);
  };
  placeToolbox(0, profileA);
  placeToolbox(1, profileB);
  paintWorker(parts, 0, profileA);
  paintWorker(parts, 1, profileB);

  const previousA = newMotion();
  const currentA = newMotion();
  const previousB = newMotion();
  const currentB = newMotion();
  const shown = newMotion();

  let disposed = false;
  let responding = false;
  let level = 0;
  let lamp = 0;
  let lastSeconds = Number.NaN;
  let accumulator = 0;
  /** Situation held by the reduced-motion pose, or null while animated. */
  let stillFor: boolean | null = null;

  const settleAll = (): void => {
    settle(previousA, profileA, responding);
    settle(currentA, profileA, responding);
    settle(previousB, profileB, responding);
    settle(currentB, profileB, responding);
    accumulator = 0;
    lamp = responding ? 1 : 0;
  };

  const show = (): void => {
    const blend = accumulator / STEP;
    mixMotion(shown, previousA, currentA, blend);
    poseWorker(scratch, parts, 0, profileA, shown);
    mixMotion(shown, previousB, currentB, blend);
    poseWorker(scratch, parts, 1, profileB, shown);
    for (let i = 0; i < moving.length; i += 1) {
      const mesh = moving[i];
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
    glass.emissiveIntensity = 0.7 + 1.1 * lamp;
  };

  settleAll();
  show();

  return {
    group,

    tick(seconds, alarm, reduced) {
      if (disposed) return;
      if (Number.isFinite(alarm)) level = clamp(alarm, 0, 1);
      responding = responding ? level > RELEASE : level >= ENGAGE;

      let elapsed = 0;
      if (Number.isFinite(seconds)) {
        if (Number.isFinite(lastSeconds)) elapsed = clamp(seconds - lastSeconds, 0, MAX_FRAME);
        lastSeconds = seconds;
      }

      if (reduced) {
        if (stillFor === responding) return;
        stillFor = responding;
        settleAll();
        show();
        return;
      }
      stillFor = null;

      // Nothing moves without time: a paused scene uploads nothing.
      if (elapsed === 0) return;
      accumulator += elapsed;
      while (accumulator >= STEP) {
        mixMotion(previousA, currentA, currentA, 0);
        mixMotion(previousB, currentB, currentB, 0);
        advance(currentA, profileA, responding, level);
        advance(currentB, profileB, responding, level);
        lamp = approach(lamp, level, 2 * STEP);
        accumulator -= STEP;
      }
      show();
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      for (const mesh of meshes) {
        group.remove(mesh);
        mesh.dispose();
        mesh.geometry.dispose();
      }
      for (const material of materials) material.dispose();
    },
  };
}
