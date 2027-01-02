/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import * as THREE from 'three';

/**
 * Tiny patrol fleets in low orbit around a planet viewed face on from +Z.
 *
 * All lengths below are fractions of the planet radius. On a 200 px planet,
 * 0.01 radius is one screen pixel.
 */
export interface OrbitalTraffic {
  /** Add beside the planet, centred on it, and not under its spinning mesh. */
  root: THREE.Group;
  /**
   * @param seconds Absolute scene time. Going backwards re-seeks the fleets.
   * @param activity 0 (dormant, nothing drawn) to 1 (full traffic).
   * @param reduced True to hold every craft and lamp still.
   */
  tick: (seconds: number, activity: number, reduced: boolean) => void;
  /** Releases GPU resources and detaches the root. Safe to call twice. */
  dispose: () => void;
}

interface LanePlan {
  /** Orbit radius. */
  readonly altitude: number;
  /** Tilt of the track on screen, in radians. */
  readonly roll: number;
  /** Tilt towards the viewer, in radians. Opens the track into an ellipse. */
  readonly lean: number;
  /** Lead craft angle at rest. Zero is the point closest to the viewer. */
  readonly rest: number;
  /** Angular speed at full activity, in radians per second. */
  readonly rate: number;
  readonly heading: 1 | -1;
}

interface Lane {
  readonly plan: LanePlan;
  readonly rest: number;
  readonly normal: THREE.Vector3;
  readonly front: THREE.Vector3;
  readonly side: THREE.Vector3;
}

interface Craft {
  readonly lane: Lane;
  /** Angular distance behind the lead craft. */
  readonly trail: number;
  readonly cosOffset: number;
  readonly sinOffset: number;
  readonly length: number;
  /** Lowest activity at which this craft flies. */
  readonly joinsAt: number;
  readonly lampPeriod: number;
  readonly lampPhase: number;
  /** 0 absent, 1 fully arrived. The only mutable field. */
  presence: number;
}

type Bit = 0 | 1;
type Corner = readonly [x: Bit, y: Bit, z: Bit];
type Point = readonly [x: number, y: number, z: number];

interface Section {
  readonly z: number;
  readonly halfWidth: number;
  readonly bottom: number;
  readonly top: number;
}

interface MeshData {
  readonly positions: number[];
  readonly colors: number[];
}

const TAU = Math.PI * 2;

const LANES: readonly LanePlan[] = [
  { altitude: 1.02, roll: 0.25, lean: 0.28, rest: -0.5, rate: 0.085, heading: 1 },
  { altitude: 1.041, roll: -0.6, lean: -0.22, rest: 0.4, rate: 0.07, heading: 1 },
  { altitude: 1.062, roll: 1.1, lean: 0.16, rest: 2.4, rate: 0.058, heading: -1 },
];

const MIN_CRAFT = 6;
const MIN_FULL_CREW = 12;
const MAX_CRAFT = 16;

const MIN_LENGTH = 0.028;
const MAX_LENGTH = 0.046;

/** Spacing exceeds the longest craft even after jitter, so hulls never touch. */
const TRAIL_SPACING = 0.07;
const TRAIL_JITTER = 0.008;
const LATERAL_SPACING = 0.026;
const LATERAL_JITTER = 0.006;

/** Share of full speed kept as activity approaches zero. */
const IDLE_SPEED = 0.3;
/** Time constant, in seconds, of the speed response to activity. */
const SPEED_RESPONSE = 1.6;
/** Seconds a craft takes to grow in or shrink out when the crew changes. */
const ARRIVAL_TIME = 1.2;

const LAMP_MIN_PERIOD = 8;
const LAMP_MAX_PERIOD = 13;
/** Part of the wave kept dark, which makes the lamps intermittent. */
const LAMP_DARK_SHARE = 0.35;
const LAMP_STEADY_LEVEL = 0.6;

const SILVER = 0xc9ced3;
const BRONZE = 0x8a6240;
const UMBER = 0x5c402b;
const SILVER_TINT = 0xffffff;
const BROWN_TINT = 0xd9b592;
const PORT_RED = 0xff5a4a;
const STARBOARD_GREEN = 0x58f0a0;

/** Cube faces, counter-clockwise from outside. */
const FACES: readonly (readonly [Corner, Corner, Corner, Corner])[] = [
  [
    [0, 0, 1],
    [1, 0, 1],
    [1, 1, 1],
    [0, 1, 1],
  ],
  [
    [1, 0, 0],
    [0, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
  ],
  [
    [1, 0, 0],
    [1, 1, 0],
    [1, 1, 1],
    [1, 0, 1],
  ],
  [
    [0, 0, 0],
    [0, 0, 1],
    [0, 1, 1],
    [0, 1, 0],
  ],
  [
    [0, 1, 0],
    [0, 1, 1],
    [1, 1, 1],
    [1, 1, 0],
  ],
  [
    [0, 0, 0],
    [1, 0, 0],
    [1, 0, 1],
    [0, 0, 1],
  ],
];

/** Also maps NaN to 0. */
const clamp01 = (value: number): number => (value > 0 ? Math.min(value, 1) : 0);

const smooth = (value: number): number => value * value * (3 - 2 * value);

/** Folds the fractional part in, so seeds such as 0.1 and 0.2 differ. */
const seedKey = (seed: number): number => {
  const whole = Math.floor(seed);
  return whole ^ Math.floor((seed - whole) * 4294967296);
};

/** Stateless hash to [0, 1). Each trait reads its own channel. */
const sample = (key: number, channel: number): number => {
  let hash = Math.imul(key ^ Math.imul(channel + 1, 0x9e3779b1), 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
};

const jitter = (key: number, channel: number, amplitude: number): number =>
  (sample(key, channel) * 2 - 1) * amplitude;

const createLane = (plan: LanePlan, index: number, key: number): Lane => {
  const channel = 1 + index * 3;
  const roll = plan.roll + jitter(key, channel, 0.12);
  const lean = plan.lean + jitter(key, channel + 1, 0.05);
  const normal = new THREE.Vector3(
    -Math.sin(roll) * Math.cos(lean),
    Math.cos(roll) * Math.cos(lean),
    Math.sin(lean),
  );
  // The viewer direction projected onto the orbit plane.
  const front = new THREE.Vector3(0, 0, 1).addScaledVector(normal, -normal.z).normalize();
  const side = new THREE.Vector3().crossVectors(normal, front);
  return { plan, rest: plan.rest + jitter(key, channel + 2, 0.3), normal, front, side };
};

const createCraft = (lane: Lane, rank: number, index: number, total: number, key: number): Craft => {
  const channel = 100 + index * 8;
  const wing = rank === 0 ? 0 : rank % 2 === 1 ? 1 : -1;
  const offset = wing * LATERAL_SPACING + jitter(key, channel + 1, LATERAL_JITTER);
  return {
    lane,
    trail: rank * TRAIL_SPACING + jitter(key, channel, TRAIL_JITTER),
    cosOffset: Math.cos(offset),
    sinOffset: Math.sin(offset),
    length: MIN_LENGTH + (MAX_LENGTH - MIN_LENGTH) * sample(key, channel + 2),
    joinsAt: index < MIN_CRAFT ? 0 : (index - MIN_CRAFT + 1) / (total - MIN_CRAFT),
    lampPeriod: LAMP_MIN_PERIOD + (LAMP_MAX_PERIOD - LAMP_MIN_PERIOD) * sample(key, channel + 3),
    lampPhase: sample(key, channel + 4) * TAU,
    presence: 0,
  };
};

/** Deals craft to the lanes in turn, so even the smallest crew uses all three. */
const createCrew = (key: number): Craft[] => {
  const lanes = LANES.map((plan, index) => createLane(plan, index, key));
  const total = MIN_FULL_CREW + Math.floor(sample(key, 0) * (MAX_CRAFT - MIN_FULL_CREW + 1));
  const crew: Craft[] = [];
  for (let rank = 0; crew.length < total; rank += 1) {
    for (const lane of lanes) {
      if (crew.length === total) break;
      crew.push(createCraft(lane, rank, crew.length, total, key));
    }
  }
  return crew;
};

const addBlock = (data: MeshData, hex: number, locate: (x: Bit, y: Bit, z: Bit) => Point): void => {
  const color = new THREE.Color(hex);
  for (const [a, b, c, d] of FACES) {
    for (const corner of [a, b, c, a, c, d]) {
      data.positions.push(...locate(...corner));
      data.colors.push(color.r, color.g, color.b);
    }
  }
};

const addLoft = (data: MeshData, hex: number, aft: Section, fore: Section): void => {
  addBlock(data, hex, (x, y, z) => {
    const section = z === 1 ? fore : aft;
    return [
      x === 1 ? section.halfWidth : -section.halfWidth,
      y === 1 ? section.top : section.bottom,
      section.z,
    ];
  });
};

const addWing = (data: MeshData, hex: number, side: 1 | -1): void => {
  addBlock(data, hex, (x, y, z) => {
    const tip = (x === 1) === (side === 1);
    const halfThickness = tip ? 0.012 : 0.028;
    const leading = tip ? -0.16 : 0.14;
    const trailing = tip ? -0.4 : -0.36;
    return [
      side * (tip ? 0.3 : 0.06),
      y === 1 ? halfThickness : -halfThickness,
      z === 1 ? leading : trailing,
    ];
  });
};

const addLamp = (data: MeshData, hex: number, side: 1 | -1): void => {
  const half = 0.07;
  addBlock(data, hex, (x, y, z) => [
    side * 0.3 + (x === 1 ? half : -half),
    0.02 + (y === 1 ? half : -half),
    -0.28 + (z === 1 ? half : -half),
  ]);
};

const toGeometry = (data: MeshData): THREE.BufferGeometry => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
  // Vertices are not shared, so this yields crisp facet normals.
  geometry.computeVertexNormals();
  return geometry;
};

/** One unit long. Nose on +Z, dorsal side on +Y, port side on +X. */
const createHullGeometry = (): THREE.BufferGeometry => {
  const data: MeshData = { positions: [], colors: [] };
  const stern: Section = { z: -0.5, halfWidth: 0.07, bottom: -0.06, top: 0.06 };
  const waist: Section = { z: -0.05, halfWidth: 0.1, bottom: -0.085, top: 0.085 };
  const nose: Section = { z: 0.5, halfWidth: 0.022, bottom: -0.02, top: 0.02 };
  addLoft(data, SILVER, stern, waist);
  addLoft(data, SILVER, waist, nose);
  addLoft(
    data,
    UMBER,
    { z: -0.46, halfWidth: 0.025, bottom: 0.04, top: 0.13 },
    { z: -0.02, halfWidth: 0.018, bottom: 0.04, top: 0.095 },
  );
  addWing(data, BRONZE, 1);
  addWing(data, BRONZE, -1);
  return toGeometry(data);
};

/** Both wingtip lamps in one geometry, so a pair cannot fall out of step. */
const createLampGeometry = (): THREE.BufferGeometry => {
  const data: MeshData = { positions: [], colors: [] };
  addLamp(data, PORT_RED, 1);
  addLamp(data, STARBOARD_GREEN, -1);
  return toGeometry(data);
};

/** A slow swell with a dark rest. The fastest rise takes over two seconds. */
const lampLevel = (craft: Craft, seconds: number): number => {
  const wave = 0.5 - 0.5 * Math.cos((TAU * seconds) / craft.lampPeriod + craft.lampPhase);
  return smooth(clamp01((wave - LAMP_DARK_SHARE) / (1 - LAMP_DARK_SHARE)));
};

/** Lets clicks reach the planet behind these decorative specks. */
const ignoreRaycast = (): void => undefined;

/**
 * Creates the traffic. Nothing is visible until the first tick with a positive
 * activity.
 *
 * @param radius Planet radius in world units.
 * @param seed Same seed, same fleets.
 */
export function orbitalTraffic(radius: number, seed: number): OrbitalTraffic {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`orbitalTraffic: radius must be positive and finite, got ${radius}`);
  }

  const key = seedKey(seed);
  const crew = createCrew(key);

  const hullGeometry = createHullGeometry();
  const hullMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.25,
    roughness: 0.55,
    // Keeps silhouettes readable over the night side.
    emissive: 0x14110e,
  });
  const lampGeometry = createLampGeometry();
  // With additive blending, a black lamp is an invisible lamp.
  const lampMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const hulls = new THREE.InstancedMesh(hullGeometry, hullMaterial, crew.length);
  const lamps = new THREE.InstancedMesh(lampGeometry, lampMaterial, crew.length);
  const matrices = hulls.instanceMatrix;
  matrices.setUsage(THREE.DynamicDrawUsage);
  // Lamps are modelled in hull space, so one matrix buffer serves both meshes.
  lamps.instanceMatrix = matrices;
  const lampLevels = new THREE.InstancedBufferAttribute(new Float32Array(crew.length * 3), 3);
  lampLevels.setUsage(THREE.DynamicDrawUsage);
  lamps.instanceColor = lampLevels;

  const tint = new THREE.Color();
  for (let index = 0; index < crew.length; index += 1) {
    const brown = sample(key, 100 + index * 8 + 5) < 0.4;
    hulls.setColorAt(index, tint.setHex(brown ? BROWN_TINT : SILVER_TINT));
  }

  const root = new THREE.Group();
  root.name = 'orbital-traffic';
  root.visible = false;
  hulls.name = 'orbital-traffic-hulls';
  lamps.name = 'orbital-traffic-lamps';
  for (const mesh of [hulls, lamps]) {
    mesh.count = 0;
    // Automatic instance bounds go stale once the craft move.
    mesh.frustumCulled = false;
    mesh.raycast = ignoreRaycast;
    root.add(mesh);
  }

  // Scratch objects, reused every frame.
  const port = new THREE.Vector3();
  const up = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const position = new THREE.Vector3();
  const matrix = new THREE.Matrix4();

  let clock: number | null = null;
  /** Activity as felt by the engines, easing towards the requested value. */
  let level = 0;
  /** Seconds of flight at full speed accumulated so far. */
  let travel = 0;
  let disposed = false;

  const writeCraft = (craft: Craft, index: number): void => {
    const { plan, rest, normal, front, side } = craft.lane;
    const angle = rest + plan.heading * (plan.rate * travel - craft.trail);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Wingmen fly a parallel circle, so altitude and heading stay exact.
    up.set(0, 0, 0)
      .addScaledVector(front, craft.cosOffset * cos)
      .addScaledVector(side, craft.cosOffset * sin)
      .addScaledVector(normal, craft.sinOffset);
    forward
      .set(0, 0, 0)
      .addScaledVector(front, -sin * plan.heading)
      .addScaledVector(side, cos * plan.heading);
    port.crossVectors(up, forward);
    position.copy(up).multiplyScalar(plan.altitude * radius);

    const size = craft.length * radius * smooth(craft.presence);
    matrix.makeBasis(port.multiplyScalar(size), up.multiplyScalar(size), forward.multiplyScalar(size));
    matrix.setPosition(position);
    hulls.setMatrixAt(index, matrix);
  };

  const sleep = (): void => {
    level = 0;
    for (let index = 0; index < crew.length; index += 1) {
      const craft = crew[index];
      if (craft) craft.presence = 0;
    }
    hulls.count = 0;
    lamps.count = 0;
    root.visible = false;
  };

  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;

    const target = clamp01(activity);
    const now = Number.isFinite(seconds) ? seconds : (clock ?? 0);
    const seeking = clock === null || now < clock;
    const elapsed = clock === null || seeking ? 0 : now - clock;
    clock = now;

    if (target === 0) {
      sleep();
      return;
    }

    if (reduced) {
      level = target;
    } else if (seeking) {
      level = target;
      travel = now * (IDLE_SPEED + (1 - IDLE_SPEED) * level);
    } else {
      // Exact integral of the eased speed, so frame rate does not alter the path.
      const gap = level - target;
      const decay = Math.exp(-elapsed / SPEED_RESPONSE);
      const felt = target * elapsed + gap * SPEED_RESPONSE * (1 - decay);
      travel += IDLE_SPEED * elapsed + (1 - IDLE_SPEED) * felt;
      level = target + gap * decay;
    }

    const snap = seeking || reduced;
    const step = elapsed / ARRIVAL_TIME;
    let present = 0;
    for (let index = 0; index < crew.length; index += 1) {
      const craft = crew[index];
      if (!craft) break;
      const wanted = target >= craft.joinsAt;
      if (snap) craft.presence = wanted ? 1 : 0;
      else if (wanted) craft.presence = Math.min(1, craft.presence + step);
      else craft.presence = Math.max(0, craft.presence - step);

      // joinsAt never decreases along the crew, so absentees are always last.
      if (craft.presence === 0) continue;
      writeCraft(craft, index);
      const glow = (reduced ? LAMP_STEADY_LEVEL : lampLevel(craft, now)) * smooth(craft.presence);
      lampLevels.setXYZ(index, glow, glow, glow);
      present = index + 1;
    }

    hulls.count = present;
    lamps.count = present;
    matrices.needsUpdate = true;
    lampLevels.needsUpdate = true;
    root.visible = true;
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    sleep();
    root.removeFromParent();
    root.clear();
    hulls.dispose();
    lamps.dispose();
    hullGeometry.dispose();
    lampGeometry.dispose();
    hullMaterial.dispose();
    lampMaterial.dispose();
  };

  return { root, tick, dispose };
}
