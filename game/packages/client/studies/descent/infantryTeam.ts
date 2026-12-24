/** @spec docs/BACKLOG.md#O4-17 | docs/COMBAT.md §28 | docs/ANIMATION.md §14 | docs/DESIGN_SYSTEM_APP.md §14.77 | docs/MANUAL_PLAN.md §10.57 | docs/DAT.md §14.58 */
/**
 * infantryTeam: six articulated micro-soldiers crossing 3.2 units of ground.
 *
 * AXES (all lengths are local to the parent of `group`)
 *   +X  direction of travel, and the way a soldier faces at yaw 0
 *   +Y  up; the ground is the plane Y = 0
 *   +Z  a soldier's right-hand side; a positive yaw turns towards -Z (left)
 *   A standing soldier is 0.185 tall. The formation centre is at X = 0 for
 *   progress 0 and X = 3.2 for progress 1. Soldiers stay within 0.42 (X) and
 *   0.32 (Z) of that centre.
 *
 * INTEGRATION
 *   const team = infantryTeam(seed);
 *   parent.add(team.group);                        // place/rotate/scale freely
 *   team.tick(clockSeconds, progress, 'advance', prefersReducedMotion);
 *   parent.remove(team.group); team.dispose();
 *
 * INPUTS OF tick
 *   seconds   ABSOLUTE scene clock in seconds, not a frame delta. Only forward
 *             differences matter: the origin is free, a rewind is a zero step.
 *   progress  0..1, sole authority on where the formation is. For the nominal
 *             0.46 units/s, raise it by 0.46 / 3.2 per second.
 *   command   'advance' run, or stand ready while progress is not changing
 *             'hold'    kneel in all-round cover, leader raises a closed fist
 *             'assist'  tech kneels with the scanner, leader points ahead,
 *                       the others cover
 *             'secured' stand down, muzzles low, leader pats the air down
 *             Moving boots always win: if progress still changes under another
 *             command the team keeps running, and takes the pose once stopped.
 *   reduced   true gives one still pose per command: no gait, breathing or
 *             gestures. The formation still follows `progress`; a host wanting
 *             no travel at all should pass a stepped progress.
 *   Non-finite numbers and unknown commands keep the last valid value.
 *
 * BOOT CONTACTS
 *   Every footfall is planned once, as a position along the path. The gait is a
 *   function of distance only, so a planted boot stays put at any frame rate.
 *
 * OWNERSHIP
 *   The team owns its geometries, materials and instance buffers, all created
 *   here and freed by dispose(). It never touches the transform of `group`, its
 *   parent, the renderer, or children the host adds to `group`.
 *
 * ACCESSIBILITY
 *   Commands differ by silhouette, not only by colour. WebGL content is mute to
 *   assistive technology: the host must also expose the status as text.
 */
import * as THREE from 'three';

export type InfantryCommand = 'advance' | 'hold' | 'assist' | 'secured';

export interface InfantryTeam {
  readonly group: THREE.Group;
  tick(seconds: number, progress: number, command: InfantryCommand, reduced: boolean): void;
  dispose(): void;
}

/** Public dimensions, so a host can derive progress without magic numbers. */
export const INFANTRY_METRICS = Object.freeze({
  soldiers: 6,
  height: 0.185,
  travel: 3.2,
  speed: 0.46,
  halfLength: 0.42,
  halfWidth: 0.32,
});

const TRAVEL = INFANTRY_METRICS.travel;
const TEAM_SIZE = INFANTRY_METRICS.soldiers;

// --- Skeleton -------------------------------------------------------------

const THIGH = 0.0435;
const SHIN = 0.0425;
const LEG_REACH = (THIGH + SHIN) * 0.995;
const UPPER_ARM = 0.032;
const FOREARM = 0.031;
const HIP_HALF = 0.0105;
const SHOULDER_HALF = 0.0215;
const SHOULDER_Y = 0.038;
const WAIST_Y = 0.012;
const NECK_Y = 0.0475;
const HIP_STAND = 0.0935;
const HIP_RUN = 0.0865;
const HIP_KNEEL = 0.053;
const KNEE_DOWN_Y = 0.0095;

// Boot sole seen from the side, relative to the ankle. The boot mesh uses these
// same corners, which is what makes the contacts exact.
const ANKLE_Y = 0.009;
const HEEL_BACK = 0.0085;
const BALL = 0.014;
const TOE_TIP = 0.0205;
const TOE_SPRING = 0.0022;
const TOE_ROCK = Math.atan2(TOE_SPRING, TOE_TIP - BALL);
const TOE_ROLL = Math.hypot(TOE_SPRING, TOE_TIP - BALL);

// --- Gait, every value is a distance along the path unless noted ------------

const REST_X = 0.005;
const REST_Z = 0.0125;
const TRACK_Z = 0.007;
const LEAD = 0.036;
const TRAIL = 0.054;
const STRIKE_ROLL = 0.0135;
const HEEL_ROLL = 0.045;
const SWING_LIFT = 0.034;
const STRIKE_PITCH = -0.14; // radians, toe up
const PUSH_PITCH = 0.9; // radians, heel up
const KNEEL_PITCH = Math.PI / 3; // radians, rear foot on its toes
/** Distance over which running takes over from a standing or kneeling pose. */
const RUN_IN = 0.09;
/** Seconds without progress before the team considers itself stopped. */
const STOP_GRACE = 0.12;
const STOP_SETTLE = 0.42;

const SIGNAL_HOLD = 2.6;
const SIGNAL_FADE = 0.5;
/** A longer pause (hidden tab) counts as this many seconds. */
const MAX_GAP = 60;
/** Share of the scanner motion spent reaching for the holster. */
const SCAN_GRAB = 0.45;

const clamp01 = (value: number): number => (value <= 0 ? 0 : value >= 1 ? 1 : value);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (value: number): number => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

/** Height of the ankle when a boot pitched by `pitch` rests on the ground. */
function ankleClearance(pitch: number): number {
  const sin = Math.sin(pitch);
  const cos = Math.cos(pitch);
  if (pitch < 0) return ANKLE_Y * cos - HEEL_BACK * sin;
  if (pitch <= TOE_ROCK) return ANKLE_Y * cos + BALL * sin;
  return (ANKLE_Y - TOE_SPRING) * cos + TOE_TIP * sin;
}

/** Forward ankle motion as the boot rolls, without slip, from flat to `pitch`. */
function ankleRoll(pitch: number): number {
  const sin = Math.sin(pitch);
  const cos = Math.cos(pitch);
  if (pitch < 0) return HEEL_BACK * (cos - 1) + ANKLE_Y * sin;
  if (pitch <= TOE_ROCK) return BALL * (1 - cos) + ANKLE_Y * sin;
  return BALL + TOE_ROLL - TOE_TIP * cos + (ANKLE_Y - TOE_SPRING) * sin;
}

/** Rear ankle of a kneeling soldier, chosen so that the thigh is vertical. */
const KNEEL_REAR_X = -Math.sqrt(SHIN ** 2 - (ankleClearance(KNEEL_PITCH) - KNEE_DOWN_Y) ** 2);
const KNEEL_FRONT_X = 0.03;

/** mulberry32: small, fast and identical on every engine. */
function createRandom(seed: number): () => number {
  const safe = Number.isFinite(seed) ? seed : 0;
  const whole = Math.floor(safe);
  let state = (whole ^ Math.floor((safe - whole) * 4294967296)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function validCommand(value: unknown, fallback: InfantryCommand): InfantryCommand {
  switch (value) {
    case 'advance':
    case 'hold':
    case 'assist':
    case 'secured':
      return value;
    default:
      return fallback;
  }
}

// --- Footfall plan ----------------------------------------------------------

type FootIndex = 0 | 1; // 0 left (-Z), 1 right (+Z)

/** One footfall: where the boot lands and over which distance it carries. */
interface Plant {
  readonly x: number;
  readonly z: number;
  readonly on: number;
  readonly off: number;
  readonly strike: number;
  readonly push: number;
}

interface FootPose {
  x: number;
  z: number;
  /** Height added above ground clearance. */
  lift: number;
  pitch: number;
}

/**
 * Step j passes under the body at distance j * step, alternating feet. Both
 * ends of the plan are the standing pose, so runs start and finish at rest.
 */
function planFoot(foot: FootIndex, leadsOff: boolean, stepCount: number): readonly Plant[] {
  const side = foot === 0 ? -1 : 1;
  const restX = -side * REST_X;
  const restZ = side * REST_Z;
  const step = TRAVEL / stepCount;
  const plants: Plant[] = [
    {
      x: restX,
      z: restZ,
      on: -Infinity,
      off: leadsOff ? 0 : restX + TRAIL,
      strike: 0,
      push: leadsOff ? 0 : PUSH_PITCH,
    },
  ];
  for (let j = leadsOff ? 1 : 2; j < stepCount; j += 2) {
    const x = j * step;
    plants.push({
      x,
      z: side * TRACK_Z,
      on: x - LEAD,
      off: x + TRAIL,
      strike: STRIKE_PITCH,
      push: PUSH_PITCH,
    });
  }
  const takesLastStep = (stepCount % 2 === 1) === leadsOff;
  const finalX = TRAVEL + restX;
  plants.push({
    x: finalX,
    z: restZ,
    on: takesLastStep ? finalX - LEAD : TRAVEL,
    off: Infinity,
    strike: takesLastStep ? STRIKE_PITCH : 0,
    push: 0,
  });
  return plants;
}

/** Samples the plan at a distance. Pure, so frame timing cannot affect it. */
function sampleGait(plan: readonly Plant[], distance: number, out: FootPose): void {
  let index = 0;
  while (index + 1 < plan.length && distance >= (plan[index + 1]?.on ?? Infinity)) index += 1;
  const plant = plan[index];
  if (!plant) return;
  const next = plan[index + 1];

  if (!next || distance <= plant.off) {
    const landed = clamp01((distance - plant.on) / STRIKE_ROLL);
    const heel = clamp01(1 - (plant.off - distance) / HEEL_ROLL);
    const pitch = plant.strike * (1 - landed) + plant.push * heel * heel;
    out.x = plant.x + ankleRoll(pitch);
    out.z = plant.z;
    out.lift = 0;
    out.pitch = pitch;
    return;
  }

  const u = clamp01((distance - plant.off) / (next.on - plant.off));
  const eased = smooth(u);
  const span = clamp01((next.x - plant.x) / 0.28);
  // Peaks at one third of the swing, when the heel folds up behind the thigh,
  // and reaches the ground with no vertical speed.
  const arc = 6.75 * u * (1 - u) * (1 - u) * span;
  out.x = mix(plant.x + ankleRoll(plant.push), next.x + ankleRoll(next.strike), 0.6 * eased + 0.4 * u);
  out.z = mix(plant.z, next.z, eased);
  out.lift = SWING_LIFT * arc;
  out.pitch = mix(plant.push, next.strike, eased) + 0.45 * arc;
}

// --- Stances ------------------------------------------------------------------

type Role = 'leader' | 'tech' | 'point' | 'left' | 'right' | 'rear';

interface Post {
  readonly role: Role;
  readonly x: number;
  readonly z: number;
  readonly holdYaw: number;
  readonly assistYaw: number;
}

const POSTS: readonly Post[] = [
  { role: 'leader', x: 0.08, z: 0.07, holdYaw: -0.35, assistYaw: 0 },
  { role: 'tech', x: -0.05, z: -0.13, holdYaw: 0.5, assistYaw: 0.1 },
  { role: 'point', x: 0.3, z: 0.05, holdYaw: 0, assistYaw: -0.1 },
  { role: 'left', x: 0.17, z: -0.205, holdYaw: 1.15, assistYaw: 0.95 },
  { role: 'right', x: -0.16, z: 0.205, holdYaw: -1.15, assistYaw: -0.95 },
  { role: 'rear', x: -0.3, z: -0.04, holdYaw: 2.85, assistYaw: 2.85 },
];

/** Everything a command decides. Weights are 0..1, yaws are radians. */
interface Stance {
  kneel: number;
  kneelLeft: number;
  kneelRight: number;
  yaw: number;
  yawLeft: number;
  yawRight: number;
  liftLeft: number;
  liftRight: number;
  aim: number;
  low: number;
  scan: number;
  fist: number;
  point: number;
  pat: number;
  wave: number;
}

const createStance = (): Stance => ({
  kneel: 0,
  kneelLeft: 0,
  kneelRight: 0,
  yaw: 0,
  yawLeft: 0,
  yawRight: 0,
  liftLeft: 0,
  liftRight: 0,
  aim: 0,
  low: 0,
  scan: 0,
  fist: 0,
  point: 0,
  pat: 0,
  wave: 0,
});

interface Soldier {
  readonly post: Post;
  readonly slotX: number;
  readonly slotZ: number;
  readonly drift: number;
  readonly step: number;
  readonly firstSide: -1 | 1;
  readonly plans: readonly [readonly Plant[], readonly Plant[]];
  readonly delay: number;
  readonly tempo: number;
  readonly phase: number;
  readonly relaxedYaw: number;
  readonly packFit: THREE.Matrix4;
  readonly from: Stance;
  readonly target: Stance;
  readonly now: Stance;
}

function writeTarget(soldier: Soldier, command: InfantryCommand): void {
  const { target, post } = soldier;
  const leader = post.role === 'leader';
  const tech = post.role === 'tech';
  let kneel = 0;
  let yaw = 0;
  let aim = 0;
  let low = 0;
  if (command === 'hold') {
    kneel = 1;
    yaw = post.holdYaw;
    aim = leader ? 0 : 1;
    low = 1 - aim;
  } else if (command === 'assist') {
    kneel = tech || post.role === 'left' || post.role === 'right' ? 1 : 0;
    yaw = post.assistYaw;
    aim = leader || tech ? 0 : 1;
    low = 1 - aim;
  } else if (command === 'secured') {
    yaw = soldier.relaxedYaw;
    low = 1;
  }
  target.kneel = kneel;
  target.kneelLeft = kneel;
  target.kneelRight = kneel;
  target.yaw = yaw;
  target.yawLeft = yaw;
  target.yawRight = yaw;
  target.liftLeft = 0;
  target.liftRight = 0;
  target.aim = aim;
  target.low = low;
  target.scan = tech && command === 'assist' ? 1 : 0;
  target.fist = leader && command === 'hold' ? 1 : 0;
  target.point = leader && command === 'assist' ? 1 : 0;
  target.pat = leader && command === 'secured' ? 1 : 0;
  target.wave = leader && command === 'advance' ? 1 : 0;
}

/** The right boot moves first, so a stationary soldier never hops. */
const footWindow = (t: number, foot: FootIndex): number => smooth((t - (foot === 0 ? 0.25 : 0)) / 0.75);

const stepArc = (w: number, turn: number, kneel: number): number =>
  4 * w * (1 - w) * Math.min(0.01, 0.35 * (Math.abs(turn) * 0.013 + Math.abs(kneel) * 0.03));

/**
 * Evaluates the current stance from the age of the order rather than by
 * accumulating per-frame steps, so it is independent of the frame rate.
 */
function blendStance(soldier: Soldier, age: number, waveWindow: number, still: boolean): void {
  const { from, target, now } = soldier;
  const t = still ? 1 : clamp01((age - soldier.delay) / soldier.tempo);
  const k = smooth(t);
  const left = footWindow(t, 0);
  const right = footWindow(t, 1);
  const brief = still ? 1 : 1 - smooth((age - SIGNAL_HOLD) / SIGNAL_FADE);
  now.kneel = mix(from.kneel, target.kneel, k);
  now.kneelLeft = mix(from.kneelLeft, target.kneelLeft, left);
  now.kneelRight = mix(from.kneelRight, target.kneelRight, right);
  now.yaw = mix(from.yaw, target.yaw, k);
  now.yawLeft = mix(from.yawLeft, target.yawLeft, left);
  now.yawRight = mix(from.yawRight, target.yawRight, right);
  now.liftLeft =
    from.liftLeft * (1 - k) +
    stepArc(left, target.yawLeft - from.yawLeft, target.kneelLeft - from.kneelLeft);
  now.liftRight =
    from.liftRight * (1 - k) +
    stepArc(right, target.yawRight - from.yawRight, target.kneelRight - from.kneelRight);
  now.aim = mix(from.aim, target.aim, k);
  now.low = mix(from.low, target.low, k);
  now.scan = mix(from.scan, target.scan, k);
  now.fist = mix(from.fist, target.fist * brief, k);
  now.point = mix(from.point, target.point, k);
  now.pat = mix(from.pat, target.pat * brief, k);
  now.wave = still ? 0 : mix(from.wave, target.wave * waveWindow, k);
}

/** Each soldier drifts slightly in the file, with none at either end. */
const ownDistance = (soldier: Soldier, distance: number): number =>
  distance + soldier.drift * smooth(distance / 0.5) * smooth((TRAVEL - distance) / 0.5);

function createSoldier(post: Post, index: number, random: () => number): Soldier {
  const spread = (amount: number): number => (random() * 2 - 1) * amount;
  const stepCount = 20 + Math.floor(random() * 3);
  const firstSide: -1 | 1 = random() < 0.5 === (index % 2 === 0) ? -1 : 1;
  const leader = post.role === 'leader';
  const packFit = new THREE.Matrix4();
  // The leader's pack keeps its nominal size: an insignia tab is mounted on it.
  if (!leader) packFit.makeScale(1 + spread(0.05), 0.97 + spread(0.07), 0.98 + spread(0.08));
  return {
    post,
    slotX: post.x + spread(0.01),
    slotZ: post.z + spread(0.012),
    drift: spread(0.016),
    step: TRAVEL / stepCount,
    firstSide,
    plans: [planFoot(0, firstSide < 0, stepCount), planFoot(1, firstSide > 0, stepCount)],
    delay: leader ? 0 : 0.05 + random() * 0.3,
    tempo: 0.62 + random() * 0.22,
    phase: random() * Math.PI * 2,
    relaxedYaw: spread(0.4),
    packFit,
    from: createStance(),
    target: createStance(),
    now: createStance(),
  };
}

// --- Geometry -------------------------------------------------------------------

/** [position along the axis, half X, half Z, shift X, shift Z], thousandths. */
type Section = readonly [number, number, number, number?, number?];
type Triple = readonly [number, number, number];

interface Placement {
  readonly at?: Triple;
  readonly turn?: Triple;
  readonly sides?: number;
  /** 1 gives an ellipse, smaller values a chamfered box. */
  readonly square?: number;
  /** Relative brightness variation between facets. */
  readonly wear?: number;
}

type Loft = (color: THREE.Color, sections: readonly Section[], placement?: Placement) => void;

const MILLI = 0.001;
/** Lays the loft axis along +X; a section's half X then becomes its height. */
const ALONG_X: Triple = [0, 0, -Math.PI / 2];
const ALONG_Z: Triple = [Math.PI / 2, 0, 0];

const PLATE = new THREE.Color(0x454b3d);
const PLATE_WORN = new THREE.Color(0x5b604f);
const PLATE_DARK = new THREE.Color(0x2c3028);
const SUIT = new THREE.Color(0x23251f);
const WEBBING = new THREE.Color(0x4b4839);
const RUBBER = new THREE.Color(0x171815);
const GUNMETAL = new THREE.Color(0x282b2a);
const GLASS = new THREE.Color(0x0d1314);
const OCHRE = new THREE.Color(0xa87530);
const WHITE = new THREE.Color(0xffffff);

/**
 * Builds one flat-shaded part from lofted plates. Sections are listed with an
 * ascending axis position, which keeps every facet facing outwards.
 */
function sculpt(random: () => number, compose: (loft: Loft) => void): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const edgeA = new THREE.Vector3();
  const edgeB = new THREE.Vector3();

  const triangle = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    color: THREE.Color,
    shade: number,
  ): void => {
    edgeA.subVectors(b, a);
    edgeB.subVectors(c, a);
    edgeA.cross(edgeB);
    if (edgeA.length() < 1e-12) return;
    edgeA.normalize();
    for (const vertex of [a, b, c]) {
      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(edgeA.x, edgeA.y, edgeA.z);
      colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
  };

  const loft: Loft = (color, sections, placement = {}) => {
    const { at = [0, 0, 0], turn = [0, 0, 0], sides = 8, square = 0.55, wear = 0.12 } = placement;
    const place = new THREE.Matrix4().compose(
      new THREE.Vector3(at[0], at[1], at[2]).multiplyScalar(MILLI),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2])),
      new THREE.Vector3(MILLI, MILLI, MILLI),
    );
    // Makes the outermost facets sit exactly at the requested half widths.
    const fit = 1 / Math.cos(Math.PI / sides) ** square;
    const rings = sections.map(([along, halfX, halfZ, shiftX = 0, shiftZ = 0]) =>
      Array.from({ length: sides }, (_, j) => {
        const angle = ((j + 0.5) / sides) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return new THREE.Vector3(
          shiftX + halfX * fit * Math.sign(cos) * Math.abs(cos) ** square,
          along,
          shiftZ + halfZ * fit * Math.sign(sin) * Math.abs(sin) ** square,
        ).applyMatrix4(place);
      }),
    );
    const shade = (): number => 1 + (random() - 0.5) * wear;

    for (let r = 0; r + 1 < rings.length; r += 1) {
      const lower = rings[r];
      const upper = rings[r + 1];
      if (!lower || !upper) continue;
      for (let j = 0; j < sides; j += 1) {
        const a = lower[j];
        const b = lower[(j + 1) % sides];
        const c = upper[j];
        const d = upper[(j + 1) % sides];
        if (!a || !b || !c || !d) continue;
        const tone = shade();
        triangle(a, c, b, color, tone);
        triangle(b, c, d, color, tone);
      }
    }

    const cap = (ring: readonly THREE.Vector3[] | undefined, top: boolean): void => {
      if (!ring) return;
      const centre = new THREE.Vector3();
      for (const point of ring) centre.add(point);
      centre.multiplyScalar(1 / ring.length);
      const tone = shade();
      for (let j = 0; j < ring.length; j += 1) {
        const a = ring[j];
        const b = ring[(j + 1) % ring.length];
        if (!a || !b) continue;
        if (top) triangle(centre, b, a, color, tone);
        else triangle(centre, a, b, color, tone);
      }
    };
    cap(rings[0], false);
    cap(rings[rings.length - 1], true);
  };

  compose(loft);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

const SIDES_OF_BODY = [-1, 1] as const;

/** Origin: midpoint of the hip joints. */
function shapePelvis(loft: Loft): void {
  loft(SUIT, [
    [-8, 9, 13],
    [2, 11, 17],
    [13, 10, 15],
  ]);
  loft(WEBBING, [
    [8, 12, 17.5],
    [13, 12, 17.5],
  ]);
  loft(
    PLATE,
    [
      [-7, 2, 4],
      [6, 3, 8],
    ],
    { at: [9, -1, 0] },
  );
  loft(
    WEBBING,
    [
      [-6, 3.5, 7],
      [5, 4, 8],
    ],
    { at: [-12, 6, 0] },
  );
  for (const side of SIDES_OF_BODY) {
    loft(
      WEBBING,
      [
        [-7, 5, 2.6],
        [5, 5.6, 3.2],
      ],
      { at: [-2, 3, side * 17.5] },
    );
  }
}

/** Origin: waist joint. Shoulders at Y 38, neck at Y 47.5. */
function shapeTorso(loft: Loft): void {
  loft(SUIT, [
    [-3, 10, 14.5],
    [10, 10.5, 15],
  ]);
  loft(PLATE, [
    [7, 12, 16.5],
    [20, 15, 20],
    [33, 14, 20],
    [41, 9, 13],
  ]);
  loft(PLATE_DARK, [
    [39, 9, 10.5],
    [47, 6.5, 7.5],
  ]);
  loft(
    PLATE_WORN,
    [
      [17, 2, 9],
      [26, 4, 13],
      [34, 2.6, 10.5],
    ],
    { at: [12.5, 0, 0] },
  );
  for (const z of [-8, 0, 8]) {
    loft(
      WEBBING,
      [
        [-5, 3, 3],
        [5, 3.4, 3.3],
      ],
      { at: [13, 9, z] },
    );
  }
  for (const side of SIDES_OF_BODY) {
    loft(
      PLATE_WORN,
      [
        [-10, 8, 3.5],
        [-1, 10, 6],
        [4, 8, 5],
        [6, 4, 2.5],
      ],
      {
        at: [0, 39, side * 23],
      },
    );
  }
}

/** Origin: waist joint, sits behind the torso. */
function shapePack(loft: Loft): void {
  loft(
    WEBBING,
    [
      [6, 7, 13],
      [12, 9, 15],
      [34, 9, 15],
      [42, 6, 12],
    ],
    { at: [-21, 0, 0] },
  );
  loft(
    PLATE,
    [
      [-10, 1.5, 9],
      [10, 1.5, 9],
    ],
    { at: [-30, 22, 0] },
  );
  loft(
    PLATE_DARK,
    [
      [-13, 4, 4],
      [13, 4, 4],
    ],
    { at: [-21, 45, 0], turn: ALONG_Z, square: 1 },
  );
  loft(
    RUBBER,
    [
      [0, 0.9, 0.9],
      [15, 0.6, 0.6],
    ],
    { at: [-26, 42, 10], sides: 6, square: 1 },
  );
  for (const side of SIDES_OF_BODY) {
    loft(
      PLATE_DARK,
      [
        [-7, 4, 3.4],
        [8, 4, 3.4],
      ],
      { at: [-21, 15, side * 16.5], square: 0.9 },
    );
  }
}

/** Origin: neck joint. The crown is at Y 32. */
function shapeHelmet(loft: Loft): void {
  loft(
    SUIT,
    [
      [-2, 5.5, 5.5],
      [7, 5.5, 5.5],
    ],
    { square: 1 },
  );
  loft(
    PLATE,
    [
      [6, 9, 9, -1],
      [11, 12, 11, -0.5],
      [20, 13, 11.8, -0.8],
      [27, 10.5, 9.8, -1.2],
      [31, 6, 5.8, -1.5],
      [32, 2.5, 2.5, -1.5],
    ],
    { sides: 12, square: 0.8 },
  );
  loft(
    PLATE_DARK,
    [
      [-3, 3.5, 5],
      [5, 4.5, 6.5],
    ],
    { at: [8.5, 7, 0] },
  );
  loft(
    PLATE_WORN,
    [
      [-1.5, 4.5, 10],
      [2, 4, 9.5],
    ],
    { at: [9.5, 20, 0] },
  );
  loft(
    PLATE_DARK,
    [
      [-3, 2.5, 7],
      [6, 3, 8.5],
    ],
    { at: [-10, 7, 0] },
  );
  // One side-mounted sensor keeps the outline asymmetric.
  loft(
    PLATE_DARK,
    [
      [-2.5, 4, 1.8],
      [2.5, 3.4, 1.5],
    ],
    { at: [1, 23, 11] },
  );
  for (const side of SIDES_OF_BODY) {
    loft(
      PLATE_DARK,
      [
        [-1.6, 4, 4],
        [1.6, 3.4, 3.4],
      ],
      {
        at: [-1, 13, side * 11.4],
        turn: ALONG_Z,
        square: 0.9,
      },
    );
  }
}

function shapeVisor(loft: Loft): void {
  loft(
    GLASS,
    [
      [-3.2, 6.8, 9.6],
      [3, 6.6, 9.8],
    ],
    { at: [6.5, 15.5, 0], square: 0.8, wear: 0 },
  );
}

/** Origin: shoulder. Hangs along -Y; +X is the outside of the elbow. */
function shapeUpperArm(loft: Loft): void {
  loft(
    SUIT,
    [
      [-33, 5, 5],
      [-16, 5.5, 5.5],
      [0, 6, 6],
      [3, 4, 4],
    ],
    { square: 0.8 },
  );
  loft(PLATE, [
    [-25, 6.2, 6.2],
    [-12, 6.8, 6.8],
  ]);
  loft(
    PLATE_WORN,
    [
      [-5, 3.6, 4.4],
      [4, 3.8, 5],
    ],
    { at: [3, -31, 0] },
  );
}

/** Origin: elbow. The hand centre is at Y -31. */
function shapeForearm(loft: Loft): void {
  loft(
    SUIT,
    [
      [-26, 4, 4],
      [-2, 5, 5],
      [2, 4, 4],
    ],
    { square: 0.8 },
  );
  loft(PLATE, [
    [-22, 4.8, 5],
    [-7, 6.2, 6.2],
  ]);
  loft(RUBBER, [
    [-36, 3, 3.8],
    [-31, 4.4, 4.8],
    [-25, 4, 4.2],
  ]);
}

/** Origin: hip. Hangs along -Y; +X is the front of the leg. */
function shapeThigh(loft: Loft): void {
  loft(
    SUIT,
    [
      [-44, 6.2, 6.5],
      [-20, 8.2, 8.2],
      [-4, 9, 8.8],
      [3, 7, 7],
    ],
    { square: 0.8 },
  );
  loft(
    PLATE,
    [
      [-36, 4, 6],
      [-20, 5, 7.5],
      [-8, 4.5, 7],
    ],
    { at: [4.5, 0, 0] },
  );
}

/** Origin: knee. Hangs along -Y; +X is the front of the leg. */
function shapeShin(loft: Loft): void {
  loft(
    SUIT,
    [
      [-42, 4.5, 4.5],
      [-24, 5.5, 5.5],
      [-10, 6.8, 6.5],
      [0, 6, 6],
      [3, 4, 4],
    ],
    {
      square: 0.8,
    },
  );
  loft(
    PLATE,
    [
      [-39, 3.6, 5],
      [-22, 4.4, 5.6],
      [-8, 4.8, 6.2],
    ],
    { at: [3, 0, 0] },
  );
  loft(
    PLATE_WORN,
    [
      [-6, 3.5, 5.5],
      [0, 4.6, 6.2],
      [6, 3, 4.8],
    ],
    { at: [3.6, 0, 0] },
  );
}

/** Origin: ankle. The sole follows the contact profile declared above. */
function shapeBoot(loft: Loft): void {
  const sole = ANKLE_Y / MILLI;
  const tip = (ANKLE_Y - TOE_SPRING) / MILLI;
  loft(
    RUBBER,
    [
      [-HEEL_BACK / MILLI, 1.5, 5, sole - 1.5],
      [BALL / MILLI, 1.25, 5.5, sole - 1.25],
      [TOE_TIP / MILLI, 0.8, 3.5, tip - 0.8],
    ],
    { turn: ALONG_X },
  );
  loft(
    PLATE_DARK,
    [
      [-7.5, 3, 4.5, 4.2],
      [0, 4.6, 5, 2.4],
      [8, 3.4, 5, 3.8],
      [16, 1.8, 4, 5.4],
    ],
    { turn: ALONG_X },
  );
  loft(SUIT, [
    [-4, 5.2, 5],
    [6, 5.4, 5.2],
  ]);
}

/** Origin: top of the pistol grip. +X is the muzzle. */
function shapeRifle(loft: Loft): void {
  const along = { turn: ALONG_X } as const;
  loft(
    GUNMETAL,
    [
      [-6, 4.2, 2.4],
      [16, 4, 2.4],
    ],
    along,
  );
  loft(
    RUBBER,
    [
      [-20, 4.6, 2, 1],
      [-17, 4.2, 2, 1],
      [-6, 2.4, 2],
    ],
    along,
  );
  loft(
    PLATE,
    [
      [15, 3.4, 2.7],
      [36, 2.8, 2.3],
    ],
    along,
  );
  loft(
    GUNMETAL,
    [
      [35, 1.2, 1.2],
      [52, 1.2, 1.2],
    ],
    { turn: ALONG_X, sides: 6, square: 1 },
  );
  loft(
    GUNMETAL,
    [
      [50, 1.8, 1.8],
      [56, 1.7, 1.7],
    ],
    { turn: ALONG_X, square: 1 },
  );
  loft(
    GUNMETAL,
    [
      [1, 1.9, 1.8],
      [11, 1.9, 1.8],
    ],
    { at: [0, 6, 0], turn: ALONG_X },
  );
  loft(
    PLATE_DARK,
    [
      [-9, 2.2, 1.5],
      [0, 2.4, 1.6],
    ],
    { at: [9, -4, 0], turn: [0, 0, 0.15] },
  );
  loft(
    RUBBER,
    [
      [-8, 1.8, 1.5],
      [0, 2, 1.6],
    ],
    { at: [-1, -3, 0] },
  );
}

/** Origin: centre of the hand holding it. */
function shapeScanner(loft: Loft): void {
  loft(RUBBER, [
    [-7, 1.8, 1.8],
    [3, 1.8, 1.8],
  ]);
  loft(
    PLATE_WORN,
    [
      [-3.5, 2.8, 6],
      [4, 2.4, 5.4],
    ],
    { at: [1, 6, 0] },
  );
  loft(
    GLASS,
    [
      [-2.4, 0.6, 4.4],
      [2.6, 0.6, 4],
    ],
    { at: [-1.8, 6.4, 0], wear: 0 },
  );
  for (const side of SIDES_OF_BODY) {
    loft(
      GUNMETAL,
      [
        [0, 0.9, 0.9],
        [7, 0.7, 0.7],
      ],
      {
        at: [1.5, 9, side * 4],
        sides: 6,
        square: 1,
      },
    );
  }
}

/** Thin along X, 10 tall, 6 wide; each instance stretches it to fit. */
function shapeInsignia(loft: Loft): void {
  loft(
    OCHRE,
    [
      [-5, 1, 3],
      [-1.5, 1, 3],
      [2, 1, 3],
      [5, 1, 3],
    ],
    { wear: 0.5 },
  );
}

function shapeLamp(loft: Loft): void {
  loft(
    WHITE,
    [
      [-1.1, 0.9, 1.6],
      [1.1, 0.9, 1.6],
    ],
    { wear: 0 },
  );
}

function mount(at: Triple, turn: Triple, scale: Triple): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(at[0], at[1], at[2]).multiplyScalar(MILLI),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2])),
    new THREE.Vector3(scale[0], scale[1], scale[2]),
  );
}

// --- Team -------------------------------------------------------------------------

/**
 * Creates the team. `seed` fixes footfalls, reaction times, tints and wear; the
 * same seed always gives the same team.
 *
 * The leader's only distinguishing geometry is the mesh named
 * `infantry:insignia`; a host may set its `visible` to false for a plain squad.
 */
export function infantryTeam(seed: number, deck?: (travel: number) => number): InfantryTeam {
  const random = createRandom(seed);
  const soldiers = POSTS.map((post, index) => createSoldier(post, index, random));

  const group = new THREE.Group();
  group.name = 'infantry';
  // Carries the travel, so the host keeps full control of `group`.
  const formation = new THREE.Group();
  formation.name = 'infantry:formation';
  group.add(formation);

  const ceramic = new THREE.MeshStandardMaterial({
    name: 'infantry:ceramic',
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.04,
  });
  const metal = new THREE.MeshStandardMaterial({
    name: 'infantry:metal',
    vertexColors: true,
    roughness: 0.56,
    metalness: 0.35,
  });
  const glass = new THREE.MeshStandardMaterial({
    name: 'infantry:glass',
    vertexColors: true,
    roughness: 0.26,
    metalness: 0.2,
  });
  const ochre = new THREE.MeshStandardMaterial({
    name: 'infantry:ochre',
    vertexColors: true,
    roughness: 0.92,
    metalness: 0,
  });
  const lampGlow = new THREE.MeshStandardMaterial({
    name: 'infantry:lamp',
    color: 0x0b3238,
    emissive: 0x3fc4d4,
    emissiveIntensity: 1.2,
    roughness: 0.5,
    metalness: 0,
  });
  const materials: readonly THREE.Material[] = [ceramic, metal, glass, ochre, lampGlow];
  const geometries: THREE.BufferGeometry[] = [];
  const meshes: THREE.InstancedMesh[] = [];

  const tints = soldiers.map(() => {
    const value = 0.94 + random() * 0.12;
    const warmth = (random() - 0.5) * 0.05;
    return new THREE.Color(value * (1 + warmth), value, value * (1 - warmth));
  });

  const addPart = (
    name: string,
    shape: (loft: Loft) => void,
    material: THREE.Material,
    count: number,
    castShadow = false,
  ): THREE.InstancedMesh => {
    const geometry = sculpt(random, shape);
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = `infantry:${name}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = material !== lampGlow;
    // Three computes this once and never refreshes it, so give it bounds that
    // hold for every pose of the formation.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.095, 0), 0.62);
    if (material === ceramic || material === metal) {
      for (let i = 0; i < count; i += 1) {
        const tint = tints[count === TEAM_SIZE * 2 ? i >> 1 : i];
        if (tint) mesh.setColorAt(i, tint);
      }
    }
    geometries.push(geometry);
    meshes.push(mesh);
    formation.add(mesh);
    return mesh;
  };

  // 14 draws, plus 3 casters in a single-light shadow pass: 17 in total.
  const pelvisMesh = addPart('pelvis', shapePelvis, ceramic, TEAM_SIZE);
  const torsoMesh = addPart('torso', shapeTorso, ceramic, TEAM_SIZE, true);
  const packMesh = addPart('pack', shapePack, ceramic, TEAM_SIZE);
  const helmetMesh = addPart('helmet', shapeHelmet, ceramic, TEAM_SIZE);
  const upperArmMesh = addPart('upper-arm', shapeUpperArm, ceramic, TEAM_SIZE * 2);
  const forearmMesh = addPart('forearm', shapeForearm, ceramic, TEAM_SIZE * 2);
  const thighMesh = addPart('thigh', shapeThigh, ceramic, TEAM_SIZE * 2, true);
  const shinMesh = addPart('shin', shapeShin, ceramic, TEAM_SIZE * 2, true);
  const bootMesh = addPart('boot', shapeBoot, ceramic, TEAM_SIZE * 2);
  const rifleMesh = addPart('rifle', shapeRifle, metal, TEAM_SIZE);
  const scannerMesh = addPart('scanner', shapeScanner, metal, 1);
  const visorMesh = addPart('visor', shapeVisor, glass, TEAM_SIZE);
  const insigniaMesh = addPart('insignia', shapeInsignia, ochre, 4);
  const lampMesh = addPart('lamp', shapeLamp, lampGlow, 2);

  const shoulderMarkLeft = mount([0, 36, -28], [0, Math.PI / 2, 0], [1, 0.75, 1.7]);
  const shoulderMarkRight = mount([0, 36, 28], [0, Math.PI / 2, 0], [1, 0.75, 1.7]);
  const packMark = mount([-31.8, 27, 0], [0, 0, 0], [1, 0.7, 2.2]);
  const browMark = mount([10.5, 25.2, 0], [0, 0, 0.39], [1, 0.45, 1.5]);
  const lampMount = mount([11.8, 23, 6], [0, 0, 0], [1, 1, 1]);
  /** The holstered scanner hangs head down. */
  const holsterTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0.2));

  // Scratch objects, reused by every tick.
  const unit = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();
  const matrix = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const pelvisFrame = new THREE.Matrix4();
  const torsoFrame = new THREE.Matrix4();
  const headFrame = new THREE.Matrix4();
  const rifleFrame = new THREE.Matrix4();
  const pelvisTurn = new THREE.Quaternion();
  const torsoTurn = new THREE.Quaternion();
  const anyTurn = new THREE.Quaternion();
  const holsterWorld = new THREE.Quaternion();
  const scannerTurn = new THREE.Quaternion();
  const pelvis = new THREE.Vector3();
  const joint = new THREE.Vector3();
  const riflePosition = new THREE.Vector3();
  const rootPoint = new THREE.Vector3();
  const handRight = new THREE.Vector3();
  const handLeft = new THREE.Vector3();
  const signalPoint = new THREE.Vector3();
  const holster = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const limbAxis = new THREE.Vector3();
  const limbBend = new THREE.Vector3();
  const limbJoint = new THREE.Vector3();
  const basisX = new THREE.Vector3();
  const basisY = new THREE.Vector3();
  const basisZ = new THREE.Vector3();
  const ankles: readonly [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
  const bootYaws: [number, number] = [0, 0];
  const gait: FootPose = { x: 0, z: 0, lift: 0, pitch: 0 };

  const state = {
    disposed: false,
    started: false,
    hasClock: false,
    wasReduced: false,
    lastSeconds: 0,
    /** Monotonic time built from forward clock differences. */
    clock: 0,
    orderedAt: 0,
    orderedFrom: 0,
    distance: 0,
    /** Path distance at which standing boots are planted. */
    anchor: 0,
    running: 0,
    stillFor: 0,
    command: 'advance' as InfantryCommand,
  };

  /** Rotation is yaw, then forward lean, then roll towards +Z. */
  const setFrame = (
    out: THREE.Matrix4,
    turn: THREE.Quaternion,
    position: THREE.Vector3,
    yaw: number,
    lean: number,
    roll: number,
  ): void => {
    euler.set(roll, yaw, -lean, 'YZX');
    turn.setFromEuler(euler);
    out.compose(position, turn, unit);
  };

  /** Analytic two-bone solve; the joint bends towards `towards`. */
  const solveLimb = (
    root: THREE.Vector3,
    end: THREE.Vector3,
    towards: THREE.Vector3,
    upperLength: number,
    lowerLength: number,
    upperMesh: THREE.InstancedMesh,
    lowerMesh: THREE.InstancedMesh,
    instance: number,
  ): void => {
    limbAxis.subVectors(end, root);
    const raw = limbAxis.length();
    if (raw > 1e-6) limbAxis.multiplyScalar(1 / raw);
    else limbAxis.set(0, -1, 0);
    const shortest = Math.abs(upperLength - lowerLength) + 1e-4;
    const span = Math.min((upperLength + lowerLength) * 0.9995, Math.max(shortest, raw));
    limbBend.copy(towards).addScaledVector(limbAxis, -towards.dot(limbAxis));
    if (limbBend.lengthSq() < 1e-8) {
      limbBend.set(0, 1, 0).addScaledVector(limbAxis, -limbAxis.y);
      if (limbBend.lengthSq() < 1e-8) limbBend.set(1, 0, 0);
    }
    limbBend.normalize();

    const a = (upperLength ** 2 + span ** 2 - lowerLength ** 2) / (2 * span);
    const b = span - a;
    const h = Math.sqrt(Math.max(0, upperLength ** 2 - a ** 2));

    basisY
      .set(0, 0, 0)
      .addScaledVector(limbAxis, -a / upperLength)
      .addScaledVector(limbBend, -h / upperLength);
    basisX
      .set(0, 0, 0)
      .addScaledVector(limbBend, a / upperLength)
      .addScaledVector(limbAxis, -h / upperLength);
    basisZ.crossVectors(basisX, basisY);
    matrix.makeBasis(basisX, basisY, basisZ).setPosition(root);
    upperMesh.setMatrixAt(instance, matrix);

    limbJoint.copy(root).addScaledVector(limbAxis, a).addScaledVector(limbBend, h);
    basisY
      .set(0, 0, 0)
      .addScaledVector(limbAxis, -b / lowerLength)
      .addScaledVector(limbBend, h / lowerLength);
    basisX
      .set(0, 0, 0)
      .addScaledVector(limbBend, b / lowerLength)
      .addScaledVector(limbAxis, h / lowerLength);
    basisZ.crossVectors(basisX, basisY);
    matrix.makeBasis(basisX, basisY, basisZ).setPosition(limbJoint);
    lowerMesh.setMatrixAt(instance, matrix);
  };

  /** Blends the planned footfall with the standing or kneeling placement. */
  const placeBoot = (
    soldier: Soldier,
    index: number,
    foot: FootIndex,
    path: number,
    rest: number,
  ): void => {
    const stance = soldier.now;
    const left = foot === 0;
    const kneel = left ? stance.kneelLeft : stance.kneelRight;
    const restYaw = left ? stance.yawLeft : stance.yawRight;
    const restLift = left ? stance.liftLeft : stance.liftRight;
    const localX = left ? mix(REST_X, KNEEL_FRONT_X, kneel) : mix(-REST_X, KNEEL_REAR_X, kneel);
    const localZ = left ? -REST_Z : mix(REST_Z, 0.0115, kneel);
    const restPitch = left ? 0 : KNEEL_PITCH * kneel;
    const cos = Math.cos(restYaw);
    const sin = Math.sin(restYaw);
    const restX = rest + localX * cos + localZ * sin;
    const restZ = localZ * cos - localX * sin;

    sampleGait(soldier.plans[foot], path, gait);
    const w = footWindow(state.running, foot);
    const correction = 4 * w * (1 - w) * Math.min(0.012, 0.4 * Math.hypot(gait.x - restX, gait.z - restZ));
    const pitch = mix(restPitch, gait.pitch, w);
    const ankle = ankles[foot];
    ankle.set(
      soldier.slotX - state.distance + mix(restX, gait.x, w),
      ankleClearance(pitch) + mix(restLift, gait.lift, w) + correction,
      soldier.slotZ + mix(restZ, gait.z, w),
    );
    // Touch the actual ramp, including a step straddling its lower lip.
    let slope = 0;
    if (deck) {
      const x = state.distance + ankle.x;
      slope = Math.atan((deck(x - 0.008) - deck(x + 0.008)) / 0.016);
      ankle.y += deck(x) + ankleClearance(pitch) * (1 / Math.cos(slope) - 1);
    }
    bootYaws[foot] = restYaw * (1 - w);
    setFrame(matrix, anyTurn, ankle, bootYaws[foot], pitch + slope, 0);
    bootMesh.setMatrixAt(index * 2 + foot, matrix);
  };

  /** How far the pelvis must sink for this leg to reach its boot. */
  const pelvisExcess = (foot: FootIndex): number => {
    const ankle = ankles[foot];
    joint.set(0, 0, foot === 0 ? -HIP_HALF : HIP_HALF).applyMatrix4(pelvisFrame);
    const flat = (joint.x - ankle.x) ** 2 + (joint.z - ankle.z) ** 2;
    return joint.y - ankle.y - Math.sqrt(Math.max(0, LEG_REACH ** 2 - flat));
  };

  const poseLeg = (index: number, foot: FootIndex, bodyYaw: number): void => {
    const heading = (bodyYaw + bootYaws[foot]) / 2;
    rootPoint.set(0, 0, foot === 0 ? -HIP_HALF : HIP_HALF).applyMatrix4(pelvisFrame);
    pole.set(Math.cos(heading), 0, -Math.sin(heading));
    solveLimb(rootPoint, ankles[foot], pole, THIGH, SHIN, thighMesh, shinMesh, index * 2 + foot);
  };

  const poseSoldier = (soldier: Soldier, index: number, still: boolean): void => {
    const stance = soldier.now;
    const time = still ? 0 : state.clock;
    const idle = still ? 0 : 1;
    const moving = smooth(state.running);
    const path = ownDistance(soldier, state.distance);
    const rest = ownDistance(soldier, state.anchor);
    const run = moving * smooth(Math.min(path, TRAVEL - path) / 0.14);
    const settled = 1 - run;
    const cycle = (Math.PI * path) / soldier.step;
    // +1 when the right leg is forward, -1 when the left one is.
    const stride = Math.sin(cycle) * soldier.firstSide * run;
    const aim = stance.aim * settled;
    const low = stance.low * settled;
    const scan = stance.scan * (1 - moving);
    const bodyYaw = stance.yaw * (1 - moving);
    const sway = idle * low * (1 - stance.kneel) * Math.sin(time * 0.7 + soldier.phase);
    const breath = idle * Math.sin(time * 1.9 + soldier.phase);

    placeBoot(soldier, index, 0, path, rest);
    placeBoot(soldier, index, 1, path, rest);

    // Pelvis: lowest at mid-stance, highest in flight.
    const hipRest = mix(HIP_STAND, HIP_KNEEL, stance.kneel) - 0.004 * aim * (1 - stance.kneel);
    const hipRun = HIP_RUN - 0.003 * Math.cos(cycle * 2);
    const lean =
      mix(0.03 + 0.07 * stance.kneel + 0.07 * aim - 0.02 * low + 0.12 * scan, 0.21, run) + 0.006 * breath;
    const roll = 0.04 * Math.cos(cycle) * soldier.firstSide * run + 0.02 * sway;
    pelvis.set(
      soldier.slotX + path - state.distance,
      mix(hipRest, hipRun, run) + (deck ? deck(soldier.slotX + path) : 0),
      soldier.slotZ + 0.0015 * sway,
    );
    setFrame(pelvisFrame, pelvisTurn, pelvis, bodyYaw + 0.11 * stride, lean * 0.3, roll);
    const excess = Math.max(0, pelvisExcess(0), pelvisExcess(1));
    if (excess > 0) {
      pelvis.y -= excess;
      pelvisFrame.setPosition(pelvis);
    }
    pelvisMesh.setMatrixAt(index, pelvisFrame);
    poseLeg(index, 0, bodyYaw);
    poseLeg(index, 1, bodyYaw);

    // Torso: counter-rotates in the run, turns side-on behind an aimed rifle.
    const sweep = idle * aim * 0.14 * Math.sin(time * 0.55 + soldier.phase);
    const blade = 0.22 * aim;
    joint.set(0, WAIST_Y, 0).applyMatrix4(pelvisFrame);
    setFrame(torsoFrame, torsoTurn, joint, bodyYaw + sweep - blade - 0.1 * stride, lean, -roll * 0.5);
    torsoMesh.setMatrixAt(index, torsoFrame);
    matrix.multiplyMatrices(torsoFrame, soldier.packFit);
    packMesh.setMatrixAt(index, matrix);

    const glance =
      idle *
      (0.32 * Math.sin(time * 0.41 + soldier.phase) + 0.14 * Math.sin(time * 0.97 + soldier.phase * 2)) *
      (1 - 0.8 * aim) *
      (1 - 0.7 * run) *
      (1 - 0.8 * scan);
    joint.set(0.002, NECK_Y, 0).applyMatrix4(torsoFrame);
    setFrame(headFrame, anyTurn, joint, bodyYaw + sweep + glance, lean * 0.3 + 0.3 * scan, 0);
    helmetMesh.setMatrixAt(index, headFrame);
    visorMesh.setMatrixAt(index, headFrame);

    // Rifle: across the chest, shouldered or muzzle low, always near the body.
    const port = 1 - aim - low;
    riflePosition.set(
      0.02 * port + 0.028 * aim + 0.019 * low,
      0.012 * port +
        0.035 * aim +
        (0.01 + 0.004 * stance.kneel) * low +
        0.0013 * run * Math.sin(cycle * 2),
      0.013 * port + 0.013 * aim + 0.012 * low,
    );
    const rifleYaw = 1.05 * port + blade + 0.87 * low;
    // The lean is cancelled while aiming, which keeps the muzzle level.
    const riflePitch = 0.49 * port + lean * aim + mix(-0.66, -0.05, stance.kneel) * low;
    setFrame(local, anyTurn, riflePosition, rifleYaw, -riflePitch, 0);
    rifleFrame.multiplyMatrices(torsoFrame, local);
    rifleMesh.setMatrixAt(index, rifleFrame);

    handRight.set(-0.001, -0.006, 0).applyMatrix4(rifleFrame);
    rootPoint.set(0, SHOULDER_Y, SHOULDER_HALF).applyMatrix4(torsoFrame);
    pole.set(-0.3, -1, 0.5).transformDirection(torsoFrame);
    solveLimb(rootPoint, handRight, pole, UPPER_ARM, FOREARM, upperArmMesh, forearmMesh, index * 2 + 1);

    // Left hand: on the handguard unless signalling or using the scanner.
    handLeft.set(0.022, -0.003, 0).applyMatrix4(rifleFrame);
    const signal = stance.fist + stance.point + stance.pat + stance.wave;
    if (signal > 1e-6) {
      const beat = 0.5 - 0.5 * Math.cos(((state.distance - state.orderedFrom) / 0.22) * Math.PI * 2);
      signalPoint
        .set(
          0.004 * stance.fist +
            0.056 * stance.point +
            0.036 * stance.pat +
            mix(0.01, 0.052, beat) * stance.wave,
          0.09 * stance.fist +
            (0.044 + 0.004 * idle * Math.sin(time * 2)) * stance.point +
            (0.022 + 0.007 * idle * Math.sin(time * 5)) * stance.pat +
            mix(0.084, 0.052, beat) * stance.wave,
          -0.034 * stance.fist -
            0.026 * stance.point -
            0.036 * stance.pat -
            mix(0.034, 0.028, beat) * stance.wave,
        )
        .multiplyScalar(1 / signal)
        .applyMatrix4(torsoFrame);
      handLeft.lerp(signalPoint, Math.min(1, signal));
    }

    if (soldier.post.role === 'tech') {
      // Reach for the holster first, then raise the scanner with the hand.
      const draw = smooth((scan - SCAN_GRAB) / (1 - SCAN_GRAB));
      holster.set(0.003, 0.006, -0.0235).applyMatrix4(pelvisFrame);
      if (scan < SCAN_GRAB) {
        handLeft.lerp(holster, smooth(scan / SCAN_GRAB));
      } else {
        signalPoint
          .set(0.036, 0.024, -0.004 + 0.006 * idle * Math.sin(time * 1.1 + soldier.phase))
          .applyMatrix4(torsoFrame);
        handLeft.lerpVectors(holster, signalPoint, draw);
      }
      holsterWorld.multiplyQuaternions(pelvisTurn, holsterTurn);
      scannerTurn.slerpQuaternions(holsterWorld, torsoTurn, draw);
      matrix.compose(scan < SCAN_GRAB ? holster : handLeft, scannerTurn, unit);
      scannerMesh.setMatrixAt(0, matrix);
      matrix.multiplyMatrices(headFrame, lampMount);
      lampMesh.setMatrixAt(1, matrix);
    }

    const raised = Math.min(1, stance.fist + stance.wave);
    rootPoint.set(0, SHOULDER_Y, -SHOULDER_HALF).applyMatrix4(torsoFrame);
    pole
      .set(mix(-0.35, 0.1, raised), mix(-1, -0.35, raised), mix(-0.6, -1, raised))
      .transformDirection(torsoFrame);
    solveLimb(rootPoint, handLeft, pole, UPPER_ARM, FOREARM, upperArmMesh, forearmMesh, index * 2);

    if (soldier.post.role === 'leader') {
      matrix.multiplyMatrices(torsoFrame, shoulderMarkLeft);
      insigniaMesh.setMatrixAt(0, matrix);
      matrix.multiplyMatrices(torsoFrame, shoulderMarkRight);
      insigniaMesh.setMatrixAt(1, matrix);
      matrix.multiplyMatrices(torsoFrame, packMark);
      insigniaMesh.setMatrixAt(2, matrix);
      matrix.multiplyMatrices(headFrame, browMark);
      insigniaMesh.setMatrixAt(3, matrix);
      matrix.multiplyMatrices(headFrame, lampMount);
      lampMesh.setMatrixAt(0, matrix);
    }
  };

  const render = (still: boolean): void => {
    const age = state.clock - state.orderedAt;
    const since = state.distance - state.orderedFrom;
    const waveWindow = smooth(since / 0.06) * (1 - smooth((since - 0.44) / 0.14));
    for (let i = 0; i < soldiers.length; i += 1) {
      const soldier = soldiers[i];
      if (!soldier) continue;
      blendStance(soldier, age, waveWindow, still);
      poseSoldier(soldier, i, still);
    }
    formation.position.x = state.distance;
    for (let i = 0; i < meshes.length; i += 1) {
      const mesh = meshes[i];
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
  };

  /** Starts a transition from whatever is currently shown. */
  const beginOrder = (): void => {
    state.orderedAt = state.clock;
    state.orderedFrom = state.distance;
    for (let i = 0; i < soldiers.length; i += 1) {
      const soldier = soldiers[i];
      if (!soldier) continue;
      Object.assign(soldier.from, soldier.now);
      writeTarget(soldier, state.command);
    }
  };

  /** Adopts the current command at once, without a transition. */
  const snapToOrder = (still: boolean): void => {
    const midway = state.distance > 0 && state.distance < TRAVEL;
    state.orderedAt = state.clock;
    state.orderedFrom = state.distance;
    state.anchor = state.distance;
    state.running = !still && midway && state.command === 'advance' ? 1 : 0;
    state.stillFor = 0;
    for (let i = 0; i < soldiers.length; i += 1) {
      const soldier = soldiers[i];
      if (!soldier) continue;
      writeTarget(soldier, state.command);
      Object.assign(soldier.from, soldier.target);
      soldier.from.wave = 0;
    }
  };

  /**
   * Running builds up with distance and dies down with time at rest. Standing
   * boots stay at `anchor` in the meantime instead of sliding with the body.
   */
  const updateRunning = (moved: number, elapsed: number): void => {
    if (moved > 0) {
      state.stillFor = 0;
      state.running = Math.min(1, state.running + moved / RUN_IN);
    } else {
      const before = Math.max(0, state.stillFor - STOP_GRACE);
      state.stillFor += elapsed;
      const settling = Math.max(0, state.stillFor - STOP_GRACE) - before;
      state.running = Math.max(0, state.running - settling / STOP_SETTLE);
      const gap = state.distance - state.anchor;
      state.anchor += Math.sign(gap) * Math.min(Math.abs(gap), 0.4 * elapsed);
    }
    if (state.running >= 1) state.anchor = state.distance;
  };

  // Valid matrices before the first tick, in case the host renders early.
  snapToOrder(true);
  render(true);

  return {
    group,

    tick(seconds, progress, command, reduced) {
      if (state.disposed) return;
      const still = reduced === true;
      const nextCommand = validCommand(command, state.command);
      const nextDistance = Number.isFinite(progress) ? clamp01(progress) * TRAVEL : state.distance;
      const changed = nextCommand !== state.command;
      const moved = Math.abs(nextDistance - state.distance);

      let elapsed = 0;
      if (Number.isFinite(seconds)) {
        if (state.hasClock) elapsed = Math.min(MAX_GAP, Math.max(0, seconds - state.lastSeconds));
        state.lastSeconds = seconds;
        state.hasClock = true;
      }
      state.clock += elapsed;

      // A still pose that has not changed needs no work and no buffer upload.
      if (still && state.wasReduced && !changed && moved === 0) return;

      state.command = nextCommand;
      state.distance = nextDistance;
      if (still || !state.started) {
        snapToOrder(still);
      } else {
        if (changed || state.wasReduced) beginOrder();
        updateRunning(moved, elapsed);
        state.orderedFrom = Math.min(state.orderedFrom, state.distance);
      }
      state.started = true;
      state.wasReduced = still;
      render(still);
    },

    dispose() {
      if (state.disposed) return;
      state.disposed = true;
      group.remove(formation);
      for (const mesh of meshes) mesh.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
    },
  };
}
