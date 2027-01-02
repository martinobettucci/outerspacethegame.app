/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Probe dispatch annex: an open service ring around an articulated inspection pedestal. A small probe
 * stays clamped to the cradle while its antenna, wings and sensor head are exercised, then stowed.
 *
 * Axes (parent units): +Z up, ground z = 0, footprint X/Y in [-0.5, 0.5], height at most 1.05. The sensor
 * looks towards -Y at rest and the wings open along X. In a Y-up scene, rotate the parent -PI/2 about X.
 *
 * Rendering: one skinned mesh per surface, one shared skeleton. Each vertex follows exactly one joint, so
 * parts stay rigid. Metals need a scene environment map or generous lighting from the host.
 *
 * tick(seconds, activity, reduced):
 * - seconds: absolute elapsed time. The activity given covers the interval since the previous tick (since
 *   zero on the first one), so any frame partition gives the same pose. Non-finite values hold the clock.
 * - activity: 0..1 sets the programme speed. Below 0.01, or when not finite, the probe returns to park by
 *   the shorter way along the same interlocked path.
 * - reduced: shows a still pose, parked when idle and deployed when active, with immediate changes.
 *
 * Ownership: geometries, materials and skeleton belong to this module. dispose() frees them and detaches its
 * own children. The host owns the group's parent, the lights, the renderer and the clock.
 */
import {
  Bone,
  Box3,
  BufferAttribute,
  BufferGeometry,
  Euler,
  Group,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
} from 'three';
import type { Object3D } from 'three';

export interface ProbeDispatch {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Vec3 = readonly [number, number, number];
/** Radius and height of one point on a turned profile. */
type Ring = readonly [number, number];
/** Opening start and end, then closing start and end, in programme seconds. */
type Span = readonly [number, number, number, number];
type Stock = Record<'position' | 'normal' | 'color' | 'joint' | 'index', number[]>;
const SURFACES = ['hull', 'steel', 'graphite', 'amber', 'optic', 'lamp'] as const;
type Surface = (typeof SURFACES)[number];

const TAU = Math.PI * 2;
const NO_TURN: Vec3 = [0, 0, 0];
const CYCLE = 45.5;
const LIFT: Span = [3, 6.5, 39.5, 43];
const BOOM: Span = [6.5, 9, 37, 39.5];
const PETALS: Span = [8.6, 10.6, 35.4, 37.4];
const TURNTABLE: Span = [6.5, 10.6, 35.4, 39.5];
const WING_LEFT: Span = [10.6, 14.1, 31.9, 35.4];
const WING_RIGHT: Span = [11.1, 14.6, 31.4, 34.9];
const SENSOR: Span = [14.6, 17.4, 28.4, 31.2];
const SCAN_START = 17.6;
const SCAN_END = 28.2;
/** Everything is open and the head still faces forward: the reduced-motion pose. */
const INSPECTION = 17.5;
/** Seeded offset inside the parked hold, so neighbouring annexes are not in step. */
const MAX_REST = 2;
const MIN_RATE = 0.4;
const PARK_RATE = 2;
const ACTIVE_FLOOR = 0.01;
const FAN_SPEED = 2.4;
const LIFT_LOW = 0.31;
const SENSOR_LOW = 0.212;
const PETAL_COUNT = 6;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const modulo = (value: number, size: number): number => ((value % size) + size) % size;
const mix = (from: number, to: number, amount: number): number => from + (to - from) * amount;
/** Quintic ease: speed and acceleration are zero at both ends. */
const ease = (value: number): number => {
  const x = clamp01(value);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const opening = (time: number, span: Span): number =>
  ease((time - span[0]) / (span[1] - span[0])) - ease((time - span[2]) / (span[3] - span[2]));
const pick = <T>(items: readonly T[], index: number): T => {
  const item = items[index % items.length];
  if (item === undefined) throw new RangeError('Probe dispatch: empty construction list');
  return item;
};
const polar = (radius: number, angle: number, z: number): Vec3 => [
  radius * Math.cos(angle),
  radius * Math.sin(angle),
  z,
];

const createRandom = (seed: number): (() => number) => {
  let state = (Number.isFinite(seed) ? Math.floor(seed * 1_000_003) : 0) % 4_294_967_296 >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** Construction-time modeller. Parts are authored in their joint's frame; turns apply about X, then Y, then Z. */
const createFabricator = (random: () => number, bones: readonly Bone[]) => {
  const stock = (): Stock => ({ position: [], normal: [], color: [], joint: [], index: [] });
  const stocks: Record<Surface, Stock> = {
    hull: stock(),
    steel: stock(),
    graphite: stock(),
    amber: stock(),
    optic: stock(),
    lamp: stock(),
  };
  const frame = new Matrix4();
  let current = stocks.hull;
  let joint = 0;
  let tone = 1;

  const begin = (surface: Surface, bone: Bone, at: Vec3, turn: Quaternion): void => {
    current = stocks[surface];
    joint = Math.max(0, bones.indexOf(bone));
    tone = 0.9 + random() * 0.1;
    frame.compose(new Vector3(...at), turn, new Vector3(1, 1, 1));
  };
  const orient = (turn: Vec3): Quaternion => new Quaternion().setFromEuler(new Euler(...turn, 'ZYX'));

  /** The tint carries batch variation, edge wear and dust near the ground. */
  const vertex = (from: Vector3, normal: Vector3, wear: number): void => {
    const p = from.clone().applyMatrix4(frame);
    const n = normal.clone().transformDirection(frame);
    const clean = joint === 0 ? 0.74 + 0.26 * clamp01(p.z / 0.16) : 1;
    const value = 255 * tone * wear * clean;
    current.position.push(p.x, p.y, p.z);
    current.normal.push(n.x, n.y, n.z);
    current.color.push(value, value * 0.99, value * (0.9 + 0.08 * clean), 255);
    current.joint.push(joint, 0, 0, 0);
  };

  /** Counter-clockwise from outside, flat unless edge normals are given. Collapsed edges yield one triangle. */
  const patch = (
    a: Vector3,
    b: Vector3,
    c: Vector3,
    d: Vector3,
    wear: number,
    left?: Vector3,
    right?: Vector3,
  ): void => {
    const flat = c.clone().sub(a).cross(d.clone().sub(b)).normalize();
    const base = current.position.length / 3;
    vertex(a, left ?? flat, wear);
    vertex(b, right ?? flat, wear);
    vertex(c, right ?? flat, wear);
    vertex(d, left ?? flat, wear);
    if (!a.equals(b)) current.index.push(base, base + 1, base + 2);
    if (!c.equals(d)) current.index.push(base, base + 2, base + 3);
  };

  const sweep = (profile: readonly Ring[], segments: number, faceted: boolean): void => {
    const rim = (angle: number, r: number, z: number) => new Vector3(...polar(r, angle, z));
    for (let i = 1; i < profile.length; i += 1) {
      const [r0, z0] = pick(profile, i - 1);
      const [r1, z1] = pick(profile, i);
      const wear = Math.hypot(r1 - r0, z1 - z0) < 0.008 ? 1 : 0.9;
      for (let s = 0; s < segments; s += 1) {
        const from = (s / segments) * TAU;
        const to = ((s + 1) / segments) * TAU;
        const left = faceted ? undefined : rim(from, z1 - z0, r0 - r1).normalize();
        const right = faceted ? undefined : rim(to, z1 - z0, r0 - r1).normalize();
        patch(rim(from, r0, z0), rim(to, r0, z0), rim(to, r1, z1), rim(from, r1, z1), wear, left, right);
      }
    }
  };

  /** Solid of revolution about local Z. List outside walls upwards. */
  const turned = (
    surface: Surface,
    bone: Bone,
    at: Vec3,
    profile: readonly Ring[],
    segments: number,
    turn = NO_TURN,
    faceted = false,
  ): void => {
    begin(surface, bone, at, orient(turn));
    sweep(profile, segments, faceted);
  };
  const rod = (surface: Surface, bone: Bone, from: Vec3, to: Vec3, radius: number, segments = 8): void => {
    const axis = new Vector3(...to).sub(new Vector3(...from));
    const length = axis.length();
    begin(
      surface,
      bone,
      from,
      new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), axis.normalize()),
    );
    sweep(
      [
        [0, 0],
        [radius, 0],
        [radius, length],
        [0, length],
      ],
      segments,
      false,
    );
  };

  /** Centred box. Chamfers of 0.004 or more also cut the upright edges; taper scales the Y width at +X. */
  const box = (
    surface: Surface,
    bone: Bone,
    size: Vec3,
    at: Vec3,
    chamfer = 0,
    turn = NO_TURN,
    taper = 1,
  ): void => {
    const [w, d, h] = size;
    const bevel = Math.min(chamfer, w * 0.3, d * 0.3, h * 0.3);
    const cut = bevel >= 0.004 ? bevel : 0;
    begin(surface, bone, at, orient(turn));
    const level = (inset: number, z: number): Vector3[] => {
      const x = w / 2 - inset;
      const y = d / 2 - inset;
      const outline: readonly Ring[] =
        cut === 0
          ? [
              [x, -y],
              [x, y],
              [-x, y],
              [-x, -y],
            ]
          : [
              [x, cut - y],
              [x, y - cut],
              [x - cut, y],
              [cut - x, y],
              [-x, y - cut],
              [-x, cut - y],
              [cut - x, -y],
              [x - cut, -y],
            ];
      return outline.map(([px, py]) => new Vector3(px, py * mix(1, taper, px / w + 0.5), z));
    };
    const levels =
      bevel === 0
        ? [level(0, -h / 2), level(0, h / 2)]
        : [level(bevel, -h / 2), level(0, bevel - h / 2), level(0, h / 2 - bevel), level(bevel, h / 2)];
    for (let k = 1; k < levels.length; k += 1) {
      const lower = pick(levels, k - 1);
      const upper = pick(levels, k);
      const wear = bevel > 0 && k !== 2 ? 1 : 0.9;
      lower.forEach((corner, i) =>
        patch(corner, pick(lower, i + 1), pick(upper, i + 1), pick(upper, i), wear),
      );
    }
    const bottom = pick(levels, 0);
    const top = pick(levels, levels.length - 1);
    for (let i = 1; i < top.length - 1; i += 2) {
      patch(pick(top, 0), pick(top, i), pick(top, i + 1), pick(top, i + 2), 0.9);
      patch(pick(bottom, i + 2), pick(bottom, i + 1), pick(bottom, i), pick(bottom, 0), 0.9);
    }
  };

  const bolts = (bone: Bone, radius: number, count: number, z: number, size: number): void => {
    const profile: readonly Ring[] = [
      [size, 0],
      [size, size * 0.8],
      [size * 0.7, size * 1.1],
      [0, size * 1.1],
    ];
    for (let i = 0; i < count; i += 1) {
      turned(
        'steel',
        bone,
        polar(radius, ((i + 0.5) / count) * TAU, z),
        profile,
        6,
        [0, 0, random() * TAU],
        true,
      );
    }
  };
  return { stocks, box, turned, rod, bolts };
};
type Fabricator = ReturnType<typeof createFabricator>;

const createRig = (group: Group) => {
  const bones: Bone[] = [];
  const joint = (name: string, parent: Object3D, at: Vec3, yaw = 0): Bone => {
    const bone = new Bone();
    bone.name = `probe-dispatch:${name}`;
    bone.rotation.order = 'ZYX';
    bone.position.set(...at);
    bone.rotation.z = yaw;
    parent.add(bone);
    bones.push(bone);
    return bone;
  };
  const frame = joint('frame', group, [0, 0, 0]);
  const lift = joint('lift', frame, [0, 0, LIFT_LOW]);
  const turntable = joint('turntable', lift, [0, 0, 0.012]);
  const cradle = joint('cradle', turntable, [0, 0, 0.085]);
  const boom = joint('antenna-boom', cradle, [0, 0.105, 0.2]);
  const petals = Array.from({ length: PETAL_COUNT }, (_, i) => {
    const angle = (i / PETAL_COUNT) * TAU;
    return joint(`antenna-petal-${i}`, boom, polar(0.022, angle, 0.095), angle);
  });
  const wingRight = joint('wing-right', cradle, [0.092, 0, 0.045]);
  const wingRightTip = joint('wing-right-tip', wingRight, [0.152, 0, -0.006]);
  const wingLeft = joint('wing-left', cradle, [-0.092, 0, 0.045], Math.PI);
  const wingLeftTip = joint('wing-left-tip', wingLeft, [0.152, 0, -0.006]);
  const sensor = joint('sensor-slide', cradle, [0, -0.035, SENSOR_LOW]);
  const head = joint('sensor-head', sensor, [0, 0, 0]);
  const fan = joint('fan', frame, [0.42, -0.42, 0.218]);
  const wings = { wingRight, wingRightTip, wingLeft, wingLeftTip };
  return { bones, frame, lift, turntable, cradle, boom, petals, ...wings, sensor, head, fan };
};
type Rig = ReturnType<typeof createRig>;

const buildServiceRing = ({ box, turned, rod, bolts }: Fabricator, { frame }: Rig): void => {
  turned(
    'hull',
    frame,
    NO_TURN,
    [
      [0.398, 0.035],
      [0.449, 0.035],
      [0.455, 0.041],
      [0.455, 0.069],
      [0.449, 0.075],
      [0.398, 0.075],
      [0.392, 0.069],
      [0.392, 0.041],
      [0.398, 0.035],
    ],
    56,
  );
  bolts(frame, 0.427, 24, 0.075, 0.0045);
  for (const [r, z0, z1] of [
    [0.405, 0.074, 0.081],
    [0.2, 0.044, 0.058],
    [0.26, 0.044, 0.058],
    [0.32, 0.044, 0.058],
  ] as const) {
    turned(
      'steel',
      frame,
      NO_TURN,
      [
        [r + 0.006, z0],
        [r + 0.006, z1],
        [r, z1],
        [r, z0],
      ],
      48,
    );
  }
  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * TAU;
    box('amber', frame, [0.028, 0.006, 0.002], polar(0.44, angle, 0.0757), 0, [0, 0, angle + Math.PI / 2]);
  }
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * TAU;
    const strap = angle + Math.PI / 8;
    turned(
      'graphite',
      frame,
      polar(0.4235, angle, 0),
      [
        [0.03, 0],
        [0.03, 0.008],
        [0.024, 0.012],
        [0, 0.012],
      ],
      12,
    );
    rod('steel', frame, polar(0.4235, angle, 0.01), polar(0.4235, angle, 0.04), 0.011);
    box('graphite', frame, [0.071, 0.03, 0.046], polar(0.4235, strap, 0.055), 0.003, [0, 0, strap]);
  }
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * TAU;
    box('hull', frame, [0.3, 0.034, 0.028], polar(0.25, angle, 0.05), 0.004, [0, 0, angle]);
    box('steel', frame, [0.26, 0.018, 0.003], polar(0.255, angle, 0.0655), 0, [0, 0, angle]);
  }
  for (let i = 0; i < 36; i += 1) {
    const angle = ((i + 0.5) / 36) * TAU;
    box('steel', frame, [0.12, 0.004, 0.01], polar(0.26, angle, 0.05), 0, [0, 0, angle]);
  }
};

const buildCornerEquipment = ({ box, turned, rod }: Fabricator, { frame, fan }: Rig): void => {
  const across: Vec3 = [0, 0, -Math.PI / 4];
  // Power cabinet with a top-mounted cooling fan.
  box('graphite', frame, [0.13, 0.12, 0.02], [0.42, -0.42, 0.01], 0.003);
  box('hull', frame, [0.12, 0.11, 0.19], [0.42, -0.42, 0.115], 0.006);
  box('graphite', frame, [0.003, 0.08, 0.13], [0.4805, -0.42, 0.115]);
  for (let i = 0; i < 5; i += 1)
    box('graphite', frame, [0.08, 0.004, 0.006], [0.42, -0.476, 0.06 + i * 0.018]);
  for (let i = 0; i < 3; i += 1) box('lamp', frame, [0.01, 0.003, 0.004], [0.4 + i * 0.02, -0.476, 0.18]);
  box('amber', frame, [0.1, 0.002, 0.003], [0.42, -0.4755, 0.165]);
  turned(
    'graphite',
    frame,
    [0.42, -0.42, 0.209],
    [
      [0.044, 0],
      [0.044, 0.015],
      [0.036, 0.015],
      [0.036, 0.003],
      [0, 0.003],
    ],
    28,
  );
  turned(
    'steel',
    fan,
    [0, 0, -0.003],
    [
      [0.008, 0],
      [0.008, 0.007],
      [0.005, 0.009],
      [0, 0.009],
    ],
    12,
  );
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * TAU;
    box('steel', fan, [0.026, 0.012, 0.0015], polar(0.02, angle, 0), 0, [0.45, 0, angle]);
  }
  for (const o of [-0.012, 0.012])
    rod('graphite', frame, [0.37 + o, o - 0.37, 0.024], [0.08 + o, o - 0.08, 0.024], 0.007);

  // Purge gas bottles feeding the pedestal.
  box('graphite', frame, [0.13, 0.075, 0.02], [0.415, 0.415, 0.01], 0.003, across);
  box('steel', frame, [0.12, 0.008, 0.012], [0.415, 0.415, 0.12], 0, across);
  for (const [x, y] of [
    [0.385, 0.445],
    [0.445, 0.385],
  ] as const) {
    turned(
      'hull',
      frame,
      [x, y, 0],
      [
        [0.02, 0.018],
        [0.035, 0.036],
        [0.035, 0.2],
        [0.031, 0.222],
        [0.02, 0.238],
        [0.01, 0.243],
      ],
      22,
    );
    turned(
      'steel',
      frame,
      [x, y, 0.242],
      [
        [0.01, 0],
        [0.01, 0.018],
        [0.006, 0.022],
        [0, 0.022],
      ],
      10,
    );
    turned(
      'amber',
      frame,
      [x, y, 0.182],
      [
        [0.035, 0],
        [0.0357, 0.001],
        [0.0357, 0.006],
        [0.035, 0.007],
      ],
      22,
    );
  }
  rod('steel', frame, [0.385, 0.445, 0.254], [0.445, 0.385, 0.254], 0.004);
  rod('steel', frame, [0.4, 0.4, 0.024], [0.08, 0.08, 0.024], 0.005);

  // Optical calibration target facing the pedestal.
  turned(
    'graphite',
    frame,
    [-0.42, -0.42, 0],
    [
      [0.04, 0],
      [0.04, 0.012],
      [0.034, 0.018],
      [0.012, 0.03],
      [0, 0.03],
    ],
    20,
  );
  rod('steel', frame, [-0.42, -0.42, 0.028], [-0.42, -0.42, 0.33], 0.007, 10);
  box('hull', frame, [0.09, 0.008, 0.09], [-0.416, -0.416, 0.33], 0.002, across);
  for (const r of [0.034, 0.018]) {
    turned(
      'graphite',
      frame,
      [-0.4132, -0.4132, 0.33],
      [
        [r, 0],
        [r, 0.0015],
        [r - 0.006, 0.0015],
        [r - 0.006, 0],
      ],
      28,
      [-Math.PI / 2, 0, -Math.PI / 4],
    );
  }

  // Lattice mast carrying the inspection floodlight above the probe's reach.
  const posts = [
    [-0.382, 0.382],
    [-0.382, 0.438],
    [-0.438, 0.438],
    [-0.438, 0.382],
  ] as const;
  box('graphite', frame, [0.1, 0.1, 0.02], [-0.41, 0.41, 0.01], 0.003);
  posts.forEach(([x, y], i) => {
    const [nx, ny] = pick(posts, i + 1);
    rod('steel', frame, [x, y, 0.018], [x, y, 0.922], 0.006);
    for (let k = 0; k < 7; k += 1) {
      const z = 0.06 + k * 0.14;
      rod('steel', frame, [x, y, z], [nx, ny, z], 0.0035, 5);
      if (k < 6) rod('steel', frame, [x, y, z], [nx, ny, z + 0.14], 0.0025, 4);
    }
  });
  box('hull', frame, [0.044, 0.044, 0.07], [-0.41, 0.41, 0.41], 0.004);
  rod('graphite', frame, [-0.41, 0.41, 0.02], [-0.41, 0.41, 0.922], 0.006);
  box('hull', frame, [0.08, 0.08, 0.022], [-0.41, 0.41, 0.931], 0.004);
  rod('steel', frame, [-0.41, 0.41, 0.94], [-0.41, 0.41, 1.002], 0.006);
  turned(
    'lamp',
    frame,
    [-0.41, 0.41, 1],
    [
      [0.009, 0],
      [0.009, 0.014],
      [0.005, 0.02],
      [0, 0.021],
    ],
    12,
  );
  box('hull', frame, [0.4, 0.034, 0.026], [-0.276, 0.276, 0.953], 0.004, across, 0.6);
  rod('steel', frame, [-0.41, 0.41, 0.995], [-0.17, 0.17, 0.965], 0.0025, 6);
  box('graphite', frame, [0.07, 0.05, 0.018], [-0.142, 0.142, 0.931], 0.003, across);
  box('lamp', frame, [0.055, 0.036, 0.003], [-0.142, 0.142, 0.9208], 0, across);
};

const buildPedestal = (
  { box, turned, rod, bolts }: Fabricator,
  { frame, lift, turntable, cradle }: Rig,
): void => {
  turned(
    'hull',
    frame,
    NO_TURN,
    [
      [0.1, 0],
      [0.1, 0.02],
      [0.125, 0.02],
      [0.13, 0.025],
      [0.13, 0.05],
      [0.125, 0.055],
      [0.098, 0.055],
      [0.07, 0.085],
      [0.062, 0.1],
      [0.062, 0.24],
      [0.068, 0.246],
      [0.068, 0.268],
      [0.062, 0.274],
      [0, 0.274],
    ],
    40,
  );
  bolts(frame, 0.112, 12, 0.055, 0.005);
  turned(
    'graphite',
    frame,
    NO_TURN,
    [
      [0.056, 0.272],
      [0.056, 0.282],
      [0.05, 0.286],
      [0.04, 0.286],
    ],
    28,
  );
  turned(
    'amber',
    frame,
    NO_TURN,
    [
      [0.062, 0.222],
      [0.0628, 0.223],
      [0.0628, 0.228],
      [0.062, 0.229],
    ],
    40,
  );
  for (let i = 0; i < 3; i += 1) {
    const angle = ((i + 0.25) / 3) * TAU;
    rod('graphite', frame, polar(0.112, angle, 0.056), polar(0.087, angle, 0.138), 0.011, 10);
    rod('steel', frame, polar(0.087, angle, 0.138), polar(0.066, angle, 0.205), 0.007, 10);
    box('steel', frame, [0.02, 0.026, 0.022], polar(0.068, angle, 0.205), 0.003, [0, 0, angle]);
  }
  turned(
    'steel',
    lift,
    NO_TURN,
    [
      [0.04, -0.2],
      [0.04, -0.012],
    ],
    32,
  );
  turned(
    'hull',
    lift,
    NO_TURN,
    [
      [0.038, -0.018],
      [0.06, -0.016],
      [0.078, -0.006],
      [0.078, 0.006],
      [0.074, 0.01],
      [0, 0.01],
    ],
    36,
  );
  turned(
    'steel',
    turntable,
    NO_TURN,
    [
      [0.07, -0.003],
      [0.07, 0.007],
    ],
    36,
  );
  turned(
    'hull',
    turntable,
    NO_TURN,
    [
      [0.06, 0.006],
      [0.082, 0.006],
      [0.086, 0.01],
      [0.086, 0.022],
      [0.082, 0.026],
      [0, 0.026],
    ],
    36,
  );
  bolts(turntable, 0.074, 10, 0.026, 0.004);
  box('graphite', turntable, [0.24, 0.04, 0.018], [0, 0, 0.034], 0.004);
  box('graphite', turntable, [0.022, 0.034, 0.034], [0.13, 0, 0.085], 0.004);
  box('graphite', cradle, [0.17, 0.11, 0.014], [0, 0, 0.008], 0.003);
  for (const side of [-1, 1]) {
    box('hull', turntable, [0.014, 0.044, 0.076], [side * 0.113, 0, 0.065], 0.004);
    rod('steel', turntable, [side * 0.08, 0, 0.085], [side * 0.124, 0, 0.085], 0.011, 14);
    box('graphite', cradle, [0.022, 0.04, 0.026], [side * 0.09, 0, 0.002], 0.003);
    for (const end of [-1, 1]) {
      box('steel', cradle, [0.016, 0.03, 0.008], [side * 0.052, end * 0.062, 0.012], 0.0015);
      box('steel', cradle, [0.016, 0.012, 0.04], [side * 0.052, end * 0.067, 0.03], 0.002);
      box('amber', cradle, [0.0165, 0.0125, 0.003], [side * 0.052, end * 0.067, 0.044]);
    }
  }
};

const buildProbe = ({ box, turned, rod }: Fabricator, rig: Rig): void => {
  const { cradle, boom, petals, sensor, head } = rig;
  const camera = (bone: Bone, at: Vec3): void => {
    const forward: Vec3 = [Math.PI / 2, 0, 0];
    turned(
      'graphite',
      bone,
      at,
      [
        [0.0095, 0],
        [0.0095, 0.013],
        [0.0078, 0.014],
        [0.0072, 0.009],
      ],
      16,
      forward,
    );
    turned(
      'optic',
      bone,
      at,
      [
        [0.0076, 0.0095],
        [0.004, 0.0112],
        [0, 0.0118],
      ],
      16,
      forward,
    );
  };
  box('hull', cradle, [0.15, 0.12, 0.18], [0, 0, 0.11], 0.012);
  box('graphite', cradle, [0.11, 0.08, 0.004], [0, 0, 0.201]);
  box('graphite', cradle, [0.1, 0.004, 0.064], [0, -0.0605, 0.085], 0.001);
  for (let i = 0; i < 6; i += 1)
    box('steel', cradle, [0.09, 0.005, 0.003], [0, -0.0625, 0.062 + i * 0.0095], 0, [0.5, 0, 0]);
  box('amber', cradle, [0.1, 0.0015, 0.003], [0, -0.0605, 0.126]);
  box('graphite', cradle, [0.06, 0.004, 0.08], [0, 0.0605, 0.1], 0.001);
  for (const side of [-1, 1]) {
    camera(cradle, [side * 0.034, -0.059, 0.155]);
    camera(head, [side * 0.015, -0.0175, 0.023]);
    box('graphite', cradle, [0.004, 0.08, 0.11], [side * 0.0765, 0, 0.12]);
    box('hull', cradle, [0.006, 0.055, 0.02], [side * 0.014, 0.0825, 0.2], 0.0015);
    for (const end of [-1, 1]) {
      box('steel', cradle, [0.02, 0.018, 0.01], [side * 0.084, end * 0.035, 0.045], 0.0015);
      turned(
        'steel',
        cradle,
        [side * 0.057, end * 0.04, 0.199],
        [
          [0.004, 0],
          [0.008, 0.013],
          [0.003, 0.004],
          [0, 0.004],
        ],
        10,
      );
    }
  }
  rod('steel', cradle, [-0.02, 0.105, 0.2], [0.02, 0.105, 0.2], 0.0045, 10);
  rod('steel', boom, NO_TURN, [0, 0, 0.085], 0.0055, 10);
  turned(
    'graphite',
    boom,
    [0, 0, 0.018],
    [
      [0.0055, 0],
      [0.009, 0.003],
      [0.009, 0.042],
      [0.0055, 0.045],
    ],
    14,
  );
  turned(
    'hull',
    boom,
    [0, 0, 0.083],
    [
      [0.0055, 0],
      [0.02, 0.004],
      [0.022, 0.008],
      [0.022, 0.013],
      [0.018, 0.016],
      [0, 0.016],
    ],
    24,
  );
  rod('steel', boom, [0, 0, 0.098], [0, 0, 0.135], 0.0025, 6);
  turned(
    'graphite',
    boom,
    [0, 0, 0.133],
    [
      [0, 0],
      [0.009, 0.002],
      [0.009, 0.004],
      [0, 0.007],
    ],
    14,
  );
  for (const petal of petals) {
    box('hull', petal, [0.084, 0.019, 0.003], [0.045, 0, 0], 0.0008, NO_TURN, 2);
    box('graphite', petal, [0.066, 0.015, 0.001], [0.045, 0, 0.0018], 0, NO_TURN, 1.8);
    box('steel', petal, [0.078, 0.0025, 0.0025], [0.044, 0, 0.0028]);
  }
  turned(
    'hull',
    cradle,
    [0, -0.035, 0.2],
    [
      [0.024, 0],
      [0.024, 0.008],
      [0.02, 0.012],
      [0.009, 0.012],
    ],
    24,
  );
  rod('steel', sensor, [0, 0, -0.135], [0, 0, 0.002], 0.0095, 14);
  turned(
    'graphite',
    head,
    NO_TURN,
    [
      [0.01, 0.0005],
      [0.016, 0.0015],
      [0.016, 0.008],
      [0, 0.008],
    ],
    18,
  );
  box('hull', head, [0.062, 0.038, 0.032], [0, 0, 0.024], 0.005);
  box('graphite', head, [0.066, 0.034, 0.003], [0, 0, 0.0415], 0.0008);
  box('lamp', head, [0.006, 0.0015, 0.0025], [0, -0.0192, 0.0345]);
  for (let i = 0; i < 5; i += 1)
    box('steel', head, [0.002, 0.004, 0.022], [i * 0.008 - 0.016, 0.0205, 0.024]);

  // Solar cells face local +Z, which points up once a wing is open.
  for (const [bone, z] of [
    [rig.wingRight, 0],
    [rig.wingLeft, 0],
    [rig.wingRightTip, 0.006],
    [rig.wingLeftTip, 0.006],
  ] as const) {
    rod('steel', bone, [0, -0.05, 0], [0, 0.05, 0], 0.0035);
    box('graphite', bone, [0.142, 0.116, 0.006], [0.077, 0, z], 0.001);
    if (z > 0) box('amber', bone, [0.003, 0.1, 0.0065], [0.1485, 0, z]);
    for (const side of [-1, 1]) {
      box('hull', bone, [0.142, 0.005, 0.008], [0.077, side * 0.0585, z], 0.001);
      box('steel', bone, [0.114, 0.004, 0.0015], [0.077, side * 0.03, z - 0.0036]);
    }
    for (let i = 0; i < 12; i += 1) {
      const y = (Math.floor(i / 4) - 1) * 0.036;
      box('optic', bone, [0.031, 0.033, 0.0012], [0.077 + ((i % 4) - 1.5) * 0.034, y, z + 0.0034]);
    }
  }
};

const toGeometry = (stock: Stock): BufferGeometry => {
  const count = stock.position.length / 3;
  const weights = new Uint8Array(count * 4).map((_, i) => (i % 4 === 0 ? 255 : 0));
  const index = count > 65_535 ? new Uint32Array(stock.index) : new Uint16Array(stock.index);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(stock.position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(stock.normal), 3));
  geometry.setAttribute('color', new BufferAttribute(new Uint8Array(stock.color), 4, true));
  geometry.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(stock.joint), 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weights, 4, true));
  geometry.setIndex(new BufferAttribute(index, 1));
  return geometry;
};

const createMaterials = (): Record<Surface, MeshStandardMaterial> => {
  const finish = (
    color: number,
    metalness: number,
    roughness: number,
    emissive = 0,
  ): MeshStandardMaterial =>
    new MeshStandardMaterial({ color, metalness, roughness, emissive, vertexColors: true });
  return {
    hull: finish(0xe6e3da, 0.45, 0.46),
    steel: finish(0xa0a2a4, 0.9, 0.4),
    graphite: finish(0x2c2f33, 0.35, 0.68),
    amber: finish(0xe08a12, 0.15, 0.52),
    optic: finish(0x1a2a4c, 0.5, 0.2),
    lamp: finish(0x3a2408, 0, 0.45, 0xffb04a),
  };
};

export function createProbeDispatch(seed: number): ProbeDispatch {
  const random = createRandom(seed);
  const rest = random() * MAX_REST;
  const group = new Group();
  group.name = 'probe-dispatch';
  const rig = createRig(group);
  const fabricator = createFabricator(random, rig.bones);
  for (const build of [buildServiceRing, buildCornerEquipment, buildPedestal, buildProbe])
    build(fabricator, rig);

  const materials = createMaterials();
  // Vertices are already joint-local, hence identity inverse bind matrices.
  const skeleton = new Skeleton(
    rig.bones,
    rig.bones.map(() => new Matrix4()),
  );
  const meshes = SURFACES.map((surface) => {
    const mesh = new SkinnedMesh(toGeometry(fabricator.stocks[surface]), materials[surface]);
    mesh.name = `probe-dispatch:${surface}`;
    mesh.castShadow = mesh.receiveShadow = surface !== 'lamp';
    // Fixed bounds cover every pose, so culling never needs a CPU skinning pass.
    mesh.boundingBox = new Box3(new Vector3(-0.5, -0.5, 0), new Vector3(0.5, 0.5, 1.05));
    mesh.boundingSphere = new Sphere(new Vector3(0, 0, 0.525), 0.89);
    mesh.bind(skeleton, new Matrix4());
    group.add(mesh);
    return mesh;
  });
  let clock = 0;
  let phase = 0;
  let spin = 0;
  let disposed = false;

  const pose = (): void => {
    const time = (phase + rest) % CYCLE;
    const raised = opening(time, LIFT);
    const extended = opening(time, SENSOR);
    const right = 1 - opening(time, WING_RIGHT);
    const left = 1 - opening(time, WING_LEFT);
    const petalAngle = mix(-1.396, -0.384, opening(time, PETALS));
    rig.lift.position.z = LIFT_LOW + 0.1 * raised;
    rig.turntable.rotation.z = 0.45 * opening(time, TURNTABLE);
    rig.cradle.rotation.x = 0.14 * extended;
    rig.boom.rotation.x = mix(-Math.PI, -0.489, opening(time, BOOM));
    for (let i = 0; i < PETAL_COUNT; i += 1) {
      const petal = rig.petals[i];
      if (petal) petal.rotation.y = petalAngle;
    }
    // The 1:2 hinge ratio keeps each wing tip level with its root while it unfolds.
    rig.wingRight.rotation.y = (-Math.PI / 2) * right;
    rig.wingRightTip.rotation.y = Math.PI * right;
    rig.wingLeft.rotation.y = (-Math.PI / 2) * left;
    rig.wingLeftTip.rotation.y = Math.PI * left;
    rig.sensor.position.z = SENSOR_LOW + 0.11 * extended;
    rig.head.rotation.z = 1.4 * Math.sin(TAU * ease((time - SCAN_START) / (SCAN_END - SCAN_START)));
    rig.fan.rotation.z = spin;
    // Steady light that follows the lift; it never flashes.
    materials.lamp.emissiveIntensity = 0.35 + 1.4 * raised;
  };

  const advance = (elapsed: number, level: number): void => {
    let travel = 0;
    if (level >= ACTIVE_FLOOR) {
      travel = elapsed * mix(MIN_RATE, 1, level);
      phase = modulo(phase + travel, CYCLE);
    } else if (elapsed > 0 && phase > 0) {
      const forwards = phase > CYCLE / 2;
      travel = Math.min(elapsed * PARK_RATE, forwards ? CYCLE - phase : phase);
      phase = forwards ? modulo(phase + travel, CYCLE) : phase - travel;
    }
    spin = modulo(spin + travel * FAN_SPEED, TAU);
  };

  pose();
  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const now = Number.isFinite(seconds) ? Math.max(0, seconds) : clock;
      const level = Number.isFinite(activity) ? clamp01(activity) : 0;
      const elapsed = now - clock;
      clock = now;
      if (reduced) phase = level >= ACTIVE_FLOOR ? INSPECTION - rest : 0;
      else advance(elapsed, level);
      pose();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.remove(rig.frame, ...meshes);
      for (const mesh of meshes) mesh.geometry.dispose();
      for (const surface of SURFACES) materials[surface].dispose();
      skeleton.dispose();
    },
  };
}
