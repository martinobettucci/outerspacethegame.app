/** @spec docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
/**
 * Micro air-freight: courier shuttles that approach, land on, and leave a spaceport.
 *
 * Every frame is a pure function of (seed, seconds, intensity, reduced), so seeking to any
 * time, in any order, always gives the same picture. The spaceport itself is not drawn here.
 *
 * Units: 1 in x and z is one building tile, y is up, the origin is the spaceport.
 * See Sky.md for the timetable and the traffic rules.
 */
import {
  AdditiveBlending,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  DataTexture,
  DynamicDrawUsage,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  LinearFilter,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  Sphere,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { Material, Texture } from 'three';

export interface AirCargo {
  /** Add this to the spaceport. Its `visible` flag is driven by `tick`. */
  readonly root: Group;
  /** Draws the traffic at an absolute time. `intensity` is clamped to 0..1. */
  readonly tick: (seconds: number, intensity: number, reduced: boolean) => void;
  /** Frees all GPU resources and detaches `root`. Safe to call more than once. */
  readonly dispose: () => void;
}

// ---------------------------------------------------------------------------
// Timetable and flight envelope
// ---------------------------------------------------------------------------

const DEGREE = Math.PI / 180;
const TAU = Math.PI * 2;

export const AIR_CARGO = {
  padHeight: 0.38,
  columnTop: 1.35,
  laneRadius: 2.9,
  fadeRadius: 2.2,
  minAzimuth: 7 * DEGREE,
  maxAzimuth: 20 * DEGREE,
  courierLength: 0.2,
  /** Life of one sortie, in seconds. */
  span: 25,
  /** Seconds between successive sorties using the single pad. */
  headway: 11,
  /** Moments within a sortie, in seconds since it appeared. */
  overhead: 8.6,
  touchdown: 11.4,
  liftoff: 14,
  clear: 16.4,
  maxLive: 3,
  densityLevels: 8,
  drawCallBudget: 9,
} as const;

const {
  padHeight: PAD,
  columnTop: TOP,
  laneRadius: LANE,
  fadeRadius: FADE_FROM,
  span: SPAN,
  headway: HEADWAY,
  overhead: OVERHEAD,
  touchdown: TOUCHDOWN,
  liftoff: LIFTOFF,
  clear: CLEAR,
  maxLive: MAX_LIVE,
  densityLevels: LEVELS,
} = AIR_CARGO;

/** Seconds over which each speed change is spread. */
const BRAKE = 3;
const FLARE = 1.8;
const SPOOL = 1.5;
const ACCELERATE = 2;
const LEVEL_IN = 3.2;
const LEVEL_OUT = 1;

/** Cruise speeds, solved so that each leg covers its distance in its allotted time. */
const APPROACH_SPEED = LANE / (OVERHEAD - BRAKE / 2);
const DEPARTURE_SPEED = LANE / (SPAN - CLEAR - ACCELERATE / 2);
const SINK_SPEED = (TOP - PAD) / (TOUCHDOWN - OVERHEAD - FLARE / 2);
const CLIMB_SPEED = (TOP - PAD) / (CLEAR - LIFTOFF - SPOOL / 2);

/** Conservative box around everything this module can ever draw, contact shadow included. */
export function airCargoEnvelope(): Box3 {
  return new Box3(new Vector3(-0.3, PAD - 0.01, -1.15), new Vector3(3.05, 2.35, 1.15));
}

// ---------------------------------------------------------------------------
// Deterministic maths
// ---------------------------------------------------------------------------

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const finiteOr = (value: number, fallback: number): number =>
  Number.isFinite(value) ? value : fallback;
const mix = (from: number, to: number, t: number): number => from + (to - from) * t;
const modulo = (value: number, size: number): number => ((value % size) + size) % size;

const smooth = (value: number): number => {
  const x = clamp01(value);
  return x * x * (3 - 2 * x);
};

const smoother = (value: number): number => {
  const x = clamp01(value);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** A unit pulse on 0..1 that starts and ends with zero slope. */
const bell = (value: number): number => {
  const x = clamp01(value);
  return 16 * x * x * (1 - x) * (1 - x);
};

/**
 * Distance covered after `t` seconds when speed rises from 0 to 1 along a smoothstep lasting
 * `duration` seconds, then holds. Building every leg from it keeps speed and acceleration
 * continuous where legs meet.
 */
const rampDistance = (t: number, duration: number): number => {
  if (t <= 0) return 0;
  if (t >= duration) return t - duration / 2;
  const x = t / duration;
  return duration * x * x * x * (1 - x / 2);
};

const seedBits = (seed: number): number => {
  const safe = finiteOr(seed, 0);
  const whole = Math.trunc(safe);
  return (whole | 0) ^ Math.trunc((safe - whole) * 0x7fffffff);
};

const hash01 = (seed: number, index: number, channel: number): number => {
  let h = seedBits(seed) ^ Math.imul(index, 0x9e3779b1) ^ Math.imul(channel, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  return ((h ^ (h >>> 15)) >>> 0) / 0x100000000;
};

// ---------------------------------------------------------------------------
// Schedule
// ---------------------------------------------------------------------------

export interface SortiePlan {
  readonly index: number;
  /** Bearing of the arrival lane as seen from the pad, in radians from +x towards +z. */
  readonly arrival: number;
  /** Bearing of the departure lane, always on the other side of +x. */
  readonly departure: number;
  /** Yaw made during the descent so the courier is parked facing its way out. */
  readonly turn: number;
  /** Order in which sorties join as intensity rises: 0 flies first, 7 last. */
  readonly rank: number;
  readonly phase: number;
}

/** Bit-reversed order, so that partial traffic stays evenly spaced. */
const RANKS = [0, 4, 2, 6, 1, 5, 3, 7] as const;

/** Absolute time at which sortie `index` appears at the end of its arrival lane. */
export function sortieStart(seed: number, index: number): number {
  return hash01(seed, 0, 1) * HEADWAY + index * HEADWAY;
}

export function planSortie(seed: number, index: number): SortiePlan {
  // One side for all arrivals of a port: successive couriers never swap lanes.
  const side = hash01(seed, 0, 2) < 0.5 ? -1 : 1;
  const bearing = (channel: number): number =>
    mix(AIR_CARGO.minAzimuth, AIR_CARGO.maxAzimuth, hash01(seed, index, channel));
  const arrival = -side * bearing(3);
  const departure = side * bearing(4);
  const shift = Math.floor(hash01(seed, 0, 5) * LEVELS);
  return {
    index,
    arrival,
    departure,
    turn: departure - arrival - side * Math.PI,
    rank: RANKS[modulo(index + shift, LEVELS)] ?? 0,
    phase: hash01(seed, index, 6) * TAU,
  };
}

/**
 * Opacity of sorties of a given rank. Each rank fades in over a narrow 0.025 window placed
 * so that every multiple of 5% gives fully present or fully absent couriers.
 */
export function sortiePresence(rank: number, intensity: number): number {
  return smooth((clamp01(finiteOr(intensity, 0)) - rank / LEVELS) / 0.025);
}

// ---------------------------------------------------------------------------
// Flight
// ---------------------------------------------------------------------------

export interface FlightPose {
  /** Point under the hull where the extended landing gear touches the ground. */
  x: number;
  y: number;
  z: number;
  /** Bearing of the nose, in radians from +x towards +z. */
  heading: number;
  pitch: number;
  roll: number;
  /** Vertical hull offset added to `y`. */
  bob: number;
  /** Part of `bob` absorbed by the gear struts, so that the feet stay planted. */
  strut: number;
  /** 0 stowed, 1 locked down. */
  gear: number;
  /** 0 nozzles down, 1 nozzles aft. */
  tilt: number;
  alpha: number;
  preheat: number;
  jet: number;
  beacon: number;
}

export function createPose(): FlightPose {
  return {
    x: 0,
    y: PAD,
    z: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    bob: 0,
    strut: 0,
    gear: 1,
    tilt: 0,
    alpha: 0,
    preheat: 0,
    jet: 0,
    beacon: 0,
  };
}

const BEACON_PERIOD = 1.6;

/** Writes the pose `elapsed` seconds into a sortie to `out`, and returns it. */
export function sampleFlight(plan: SortiePlan, elapsed: number, out: FlightPose): FlightPose {
  const t = Math.min(SPAN, Math.max(0, elapsed));
  const inbound = Math.max(0, OVERHEAD - t);
  const outbound = Math.max(0, t - CLEAR);

  let radius = 0;
  let bearing = 0;
  if (inbound > 0) {
    radius = APPROACH_SPEED * rampDistance(inbound, BRAKE);
    bearing = plan.arrival;
    out.y = TOP + SINK_SPEED * (inbound - rampDistance(inbound, LEVEL_IN));
  } else if (outbound > 0) {
    radius = DEPARTURE_SPEED * rampDistance(outbound, ACCELERATE);
    bearing = plan.departure;
    out.y = TOP + CLIMB_SPEED * (outbound - rampDistance(outbound, LEVEL_OUT));
  } else if (t < TOUCHDOWN) {
    out.y = PAD + SINK_SPEED * rampDistance(TOUCHDOWN - t, FLARE);
  } else {
    out.y = PAD + CLIMB_SPEED * rampDistance(t - LIFTOFF, SPOOL);
  }
  out.x = radius * Math.cos(bearing);
  out.z = radius * Math.sin(bearing);

  const turned = smoother((t - OVERHEAD - 0.1) / (TOUCHDOWN - OVERHEAD - 0.4));
  out.heading = plan.arrival + Math.PI + plan.turn * turned;
  // Nose up while braking, nose down while accelerating away.
  out.pitch = 0.2 * bell(inbound / BRAKE) - 0.16 * bell(outbound / ACCELERATE);

  const inLane = smooth(radius / 0.5);
  out.roll = 0.05 * inLane * Math.sin(TAU * 0.22 * t + plan.phase);
  out.bob = 0.012 * inLane * Math.sin(TAU * 0.35 * t + plan.phase);
  out.strut = 0;
  if (t > TOUCHDOWN && t < LIFTOFF) {
    const parked = t - TOUCHDOWN;
    const x = parked / 0.22;
    const settle = -0.004 * x * x * Math.exp(2 * (1 - x));
    const idle = 0.0025 * smooth(parked / 0.6) * Math.sin(TAU * 0.8 * parked);
    out.bob = (settle + idle) * (1 - smooth((t - LIFTOFF + 0.6) / 0.6));
    out.strut = out.bob;
  }

  out.gear =
    t < LIFTOFF ? 1 - smooth((inbound - 2.4) / 2) : 1 - smooth((t - LIFTOFF - 0.5) / 1.4);
  out.tilt = smooth((inbound - 0.2) / 2.8) + smooth(outbound / 1.6);
  out.alpha = 1 - smoother((radius - FADE_FROM) / (LANE - FADE_FROM));
  out.preheat = smooth((t - LIFTOFF + 1.4) / 1.2) * (1 - smooth((t - LIFTOFF) / 0.5));
  out.jet = smooth((t - LIFTOFF) / 0.4) * (1 - smooth((t - CLEAR + 0.5) / 0.5));
  out.beacon = (TAU * t) / BEACON_PERIOD + plan.phase;
  return out;
}

// ---------------------------------------------------------------------------
// Surface finishes: small data textures, so one material covers every part
// ---------------------------------------------------------------------------

type Rgba = readonly [number, number, number, number];
type Rgb = readonly [number, number, number];

interface Finish {
  readonly colour: number;
  readonly roughness: number;
  readonly metalness: number;
  readonly glow: number;
}

const finish = (colour: number, roughness: number, metalness: number, glow = 0): Finish => ({
  colour,
  roughness,
  metalness,
  glow,
});

// Metalness stays below 1 so that bare metal still reads in scenes with no environment map.
const FINISHES = {
  aluminium: finish(0xc9ced2, 0.38, 0.72),
  titanium: finish(0x9a9fa3, 0.46, 0.7),
  steel: finish(0x70777d, 0.5, 0.72),
  scorched: finish(0x8a6f62, 0.42, 0.75),
  shadowed: finish(0x2b2f33, 0.7, 0.4),
  glass: finish(0x16242c, 0.12, 0.3, 0x5a4320),
  portLight: finish(0xff3b30, 1, 0),
  starboardLight: finish(0x2cff7a, 1, 0),
  tailLight: finish(0xffffff, 1, 0),
} as const;

type FinishName = keyof typeof FINISHES;
const FINISH_NAMES = Object.keys(FINISHES) as FinishName[];

const finishColumn = (name: FinishName): number =>
  (FINISH_NAMES.indexOf(name) + 0.5) / FINISH_NAMES.length;

function dataTexture(
  width: number,
  height: number,
  texel: (x: number, y: number) => Rgba,
): DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) data.set(texel(x, y), (y * width + x) * 4);
  }
  const texture = new DataTexture(data, width, height);
  texture.needsUpdate = true;
  return texture;
}

const hexTexel = (hex: number): Rgba => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255, 255];

function finishTexture(pick: (entry: Finish) => Rgba, isColour: boolean): DataTexture {
  const texture = dataTexture(FINISH_NAMES.length, 1, (x) =>
    pick(FINISHES[FINISH_NAMES[x] ?? 'steel']),
  );
  if (isColour) texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Column 0 is the soft outer sheath, column 1 the bright core; both fade out towards v = 0. */
function lightTexture(): DataTexture {
  const rows = 32;
  const texture = dataTexture(2, rows, (x, y) => {
    const along = y / (rows - 1);
    const value = Math.round(255 * along * along * (x === 0 ? 0.45 : 1));
    return [value, value, value, 255];
  });
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  return texture;
}

const LIGHT_SHEATH = 0.25;
const LIGHT_CORE = 0.75;

function contactShadowTexture(): DataTexture {
  const size = 32;
  const texture = dataTexture(size, size, (x, y) => {
    const distance = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
    return [255, 255, 255, Math.round(255 * (1 - smooth(distance / 0.94)))];
  });
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  return texture;
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

/** Merges primitives into one buffer, pointing each at a column of a lookup texture. */
class PartBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];

  /** Leaving `v` out keeps the primitive's own v, which light gradients rely on. */
  add(geometry: BufferGeometry, u: number, v?: number): this {
    const source = geometry.index === null ? geometry : geometry.toNonIndexed();
    const position = source.getAttribute('position');
    const normal = source.getAttribute('normal');
    const uv = v === undefined ? source.getAttribute('uv') : undefined;
    for (let i = 0; i < position.count; i += 1) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.uvs.push(u, uv === undefined ? (v ?? 0.5) : uv.getY(i));
    }
    return this;
  }

  metal(geometry: BufferGeometry, name: FinishName): this {
    return this.add(geometry, finishColumn(name), 0.5);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    return geometry;
  }
}

interface Section {
  readonly x: number;
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly centre: number;
}

const section = (x: number, halfWidth: number, halfHeight: number, centre = 0.05): Section => ({
  x,
  halfWidth,
  halfHeight,
  centre,
});

const LOFT_SIDES = 12;

function sectionPoint(ring: Section, side: number): Vector3 {
  const angle = (TAU * (side + 0.5)) / LOFT_SIDES;
  // Superellipse: flat machined flanks with rounded shoulders.
  const square = (value: number): number => Math.sign(value) * Math.abs(value) ** 0.7;
  return new Vector3(
    ring.x,
    ring.centre + ring.halfHeight * square(Math.sin(angle)),
    ring.halfWidth * square(Math.cos(angle)),
  );
}

/** Flat-shaded skin between two rings, with `aft.x < fore.x`. */
function loft(aft: Section, fore: Section, capAft = true, capFore = true): BufferGeometry {
  const points: number[] = [];
  const triangle = (a: Vector3, b: Vector3, c: Vector3): void => {
    points.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const aftCentre = new Vector3(aft.x, aft.centre, 0);
  const foreCentre = new Vector3(fore.x, fore.centre, 0);
  for (let side = 0; side < LOFT_SIDES; side += 1) {
    const a = sectionPoint(aft, side);
    const b = sectionPoint(aft, side + 1);
    const c = sectionPoint(fore, side + 1);
    const d = sectionPoint(fore, side);
    triangle(a, c, b);
    triangle(a, d, c);
    if (capAft) triangle(aftCentre, a, b);
    if (capFore) triangle(foreCentre, c, d);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Reshapes a unit box, leaving flat facets. `place` must not mirror the box. */
function shapedBox(place: (point: Vector3) => void): BufferGeometry {
  const geometry = new BoxGeometry(1, 1, 1).toNonIndexed();
  const position = geometry.getAttribute('position');
  const point = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i);
    place(point);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const box = (
  sizeX: number,
  sizeY: number,
  sizeZ: number,
  x: number,
  y: number,
  z: number,
): BufferGeometry => new BoxGeometry(sizeX, sizeY, sizeZ).translate(x, y, z);

const wing = (side: number): BufferGeometry =>
  shapedBox((p) => {
    const t = 0.5 + side * p.z;
    p.set(
      mix(-0.015, -0.02, t) + p.x * mix(0.062, 0.03, t),
      mix(0.054, 0.052, t) + p.y * mix(0.007, 0.0045, t),
      side * mix(0.02, 0.072, t),
    );
  });

const tailFin = (side: number): BufferGeometry =>
  shapedBox((p) => {
    const t = 0.5 + p.y;
    p.set(
      mix(-0.068, -0.087, t) + p.x * mix(0.036, 0.016, t),
      mix(0.06, 0.098, t),
      side * mix(0.011, 0.028, t) + p.z * mix(0.005, 0.0025, t),
    );
  });

const SIDES = [-1, 1] as const;

/** Hull coordinates: nose towards +x, starboard towards +z, y = 0 at the gear contact. */
const NACELLE = { x: -0.02, y: 0.052, z: 0.084 } as const;
const NOZZLE_DROP = 0.026;
const LEG_LENGTH = 0.032;
const HINGES = [
  { x: 0.055, z: 0 },
  { x: -0.045, z: -0.02 },
  { x: -0.045, z: 0.02 },
] as const;
const BEACON_MOUNT = { x: 0, y: 0.0835 } as const;

function hullGeometry(): BufferGeometry {
  const part = new PartBuilder();

  const rings: readonly Section[] = [
    section(-0.092, 0.016, 0.013),
    section(-0.08, 0.023, 0.018),
    section(-0.05, 0.028, 0.022),
    section(-0.018, 0.029, 0.022),
    section(0.018, 0.029, 0.022),
    section(0.055, 0.026, 0.019),
    section(0.082, 0.018, 0.012),
    section(0.1, 0.006, 0.005, 0.046),
  ];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    const aft = rings[i];
    const fore = rings[i + 1];
    if (aft === undefined || fore === undefined) continue;
    const skin = i % 2 === 0 ? 'titanium' : 'aluminium';
    part.metal(loft(aft, fore, i === 0, i + 2 === rings.length), skin);
  }
  // Raised bulkhead frames between skin panels.
  for (const x of [-0.05, -0.018, 0.018]) {
    part.metal(
      loft(section(x - 0.0014, 0.0302, 0.0232), section(x + 0.0014, 0.0302, 0.0232)),
      'steel',
    );
  }

  // Cockpit canopy, with a centre post.
  const canopy = section(0.066, 0.013, 0.008, 0.061);
  part.metal(loft(section(0.048, 0.015, 0.01, 0.066), canopy), 'glass');
  part.metal(loft(canopy, section(0.082, 0.008, 0.004, 0.054)), 'glass');
  part.metal(box(0.003, 0.021, 0.031, 0.048, 0.066, 0), 'steel');

  // Belly freight container, with ribs and corner locks.
  part.metal(box(0.084, 0.018, 0.048, -0.006, 0.029, 0), 'steel');
  for (let rib = 0; rib < 6; rib += 1) {
    part.metal(box(0.003, 0.0165, 0.0505, -0.041 + rib * 0.014, 0.0295, 0), 'titanium');
  }
  for (const side of SIDES) {
    for (const x of [-0.046, 0.034]) {
      part.metal(box(0.006, 0.006, 0.006, x, 0.036, side * 0.024), 'shadowed');
    }
  }

  // Loading ramp and its frame.
  part.metal(box(0.01, 0.024, 0.026, -0.095, 0.049, 0), 'shadowed');
  part.metal(box(0.006, 0.003, 0.032, -0.093, 0.0625, 0), 'aluminium');

  // Dorsal spine, radiator louvres, sensor mast and beacon pedestal.
  part.metal(box(0.074, 0.005, 0.009, -0.014, 0.0735, 0), 'titanium');
  for (const side of SIDES) {
    for (let slat = 0; slat < 5; slat += 1) {
      part.metal(
        box(0.0028, 0.003, 0.011, -0.047 + slat * 0.0055, 0.0715, side * 0.0115),
        'shadowed',
      );
    }
  }
  part.metal(new CylinderGeometry(0.0006, 0.001, 0.02, 5).translate(0.034, 0.08, 0), 'steel');
  part.metal(new SphereGeometry(0.0022, 8, 6).translate(0.034, 0.0905, 0), 'aluminium');
  part.metal(
    new CylinderGeometry(0.0038, 0.005, 0.006, 10).translate(BEACON_MOUNT.x, 0.0775, 0),
    'shadowed',
  );

  for (const side of SIDES) {
    part.metal(wing(side), 'aluminium');
    part.metal(tailFin(side), 'aluminium');
    // Fuel line along the flank, clamps, wing-root fairing and attitude thrusters.
    part.metal(
      new CylinderGeometry(0.0024, 0.0024, 0.072, 7)
        .rotateZ(Math.PI / 2)
        .translate(-0.018, 0.0625, side * 0.0275),
      'scorched',
    );
    for (const x of [-0.045, -0.018, 0.009]) {
      part.metal(box(0.0035, 0.0066, 0.0066, x, 0.0625, side * 0.0275), 'steel');
    }
    part.metal(box(0.05, 0.011, 0.008, -0.015, 0.053, side * 0.0285), 'titanium');
    part.metal(box(0.008, 0.005, 0.005, 0.07, 0.05, side * 0.0215), 'shadowed');
  }
  return part.build();
}

/** Origin on the tilt axis, exhaust towards -y. */
function nacelleGeometry(): BufferGeometry {
  // Profiles are (radius, y) pairs; running them bottom to top faces the skin outwards.
  const turned = (...profile: readonly (readonly [number, number])[]): BufferGeometry =>
    new LatheGeometry(
      profile.map(([radius, y]) => new Vector2(radius, y)),
      14,
    );
  const drum = (radius: number, height: number, y: number): BufferGeometry =>
    new CylinderGeometry(radius, radius, height, 14).translate(0, y, 0);
  return new PartBuilder()
    .metal(turned([0, -0.018], [0.0075, -0.018], [0.0095, -NOZZLE_DROP]), 'shadowed')
    .metal(turned([0.0095, -NOZZLE_DROP], [0.0108, -NOZZLE_DROP], [0.0125, -0.014]), 'scorched')
    .metal(
      turned([0.0125, -0.014], [0.0138, -0.004], [0.0135, 0.012], [0.0115, 0.024]),
      'aluminium',
    )
    .metal(turned([0.0115, 0.024], [0.0095, 0.024], [0.0085, 0.014]), 'steel')
    .metal(turned([0.0085, 0.014], [0.004, 0.0145], [0, 0.021]), 'shadowed')
    .metal(drum(0.0145, 0.003, 0.004), 'steel')
    .metal(drum(0.0142, 0.002, -0.0095), 'titanium')
    .metal(new CylinderGeometry(0.005, 0.005, 0.031, 10).rotateX(Math.PI / 2), 'steel')
    .build();
}

/** Origin on the hinge; the sole of the foot is exactly LEG_LENGTH below it. */
function gearGeometry(): BufferGeometry {
  return new PartBuilder()
    .metal(new CylinderGeometry(0.0034, 0.0034, 0.013, 8).translate(0, -0.0065, 0), 'titanium')
    .metal(new CylinderGeometry(0.002, 0.002, 0.028, 8).translate(0, -0.014, 0), 'aluminium')
    .metal(box(0.007, 0.002, 0.003, -0.003, -0.012, 0), 'steel')
    .metal(
      new CylinderGeometry(0.0055, 0.0075, 0.004, 10).translate(0, 0.002 - LEG_LENGTH, 0),
      'steel',
    )
    .build();
}

function navigationLightGeometry(): BufferGeometry {
  const lamp = (x: number, y: number, z: number): BufferGeometry =>
    new OctahedronGeometry(0.0032).translate(x, y, z);
  return new PartBuilder()
    .metal(lamp(-0.004, 0.057, -0.067), 'portLight')
    .metal(lamp(-0.004, 0.057, 0.067), 'starboardLight')
    .metal(lamp(-0.093, 0.0665, 0), 'tailLight')
    .build();
}

/** Unit-length plume from y = 0 down to y = -1. */
function jetGeometry(): BufferGeometry {
  const cone = (top: number, bottom: number): BufferGeometry =>
    new CylinderGeometry(top, bottom, 1, 12, 4, true).translate(0, -0.5, 0);
  return new PartBuilder()
    .add(cone(0.0092, 0.0035), LIGHT_SHEATH)
    .add(cone(0.005, 0.0012), LIGHT_CORE)
    .build();
}

/** Hot nozzle rim, visible from above, with a short skirt of glowing air. */
function preheatGeometry(): BufferGeometry {
  const reach = 0.016;
  const throat = new CircleGeometry(0.0092, 14).rotateX(Math.PI / 2).translate(0, -0.0008, 0);
  const rim = new TorusGeometry(0.0118, 0.0013, 6, 16).rotateX(Math.PI / 2).translate(0, 0.002, 0);
  const skirt = new CylinderGeometry(0.0095, 0.0125, reach, 14, 3, true).translate(0, -reach / 2, 0);
  return new PartBuilder()
    .add(throat, LIGHT_CORE, 0.95)
    .add(rim, LIGHT_CORE, 0.9)
    .add(skirt, LIGHT_SHEATH)
    .build();
}

function beaconGeometry(): BufferGeometry {
  const reach = 0.042;
  const part = new PartBuilder().add(new SphereGeometry(0.0042, 10, 8), LIGHT_CORE, 0.95);
  for (const side of SIDES) {
    part.add(
      new CylinderGeometry(0.0018, 0.009, reach, 10, 4, true)
        .translate(0, -reach / 2, 0)
        .rotateZ((side * Math.PI) / 2)
        .scale(1, 0.5, 1),
      LIGHT_SHEATH,
    );
  }
  return part.build();
}

// ---------------------------------------------------------------------------
// Instancing
// ---------------------------------------------------------------------------

const WHITE: Rgb = [1, 1, 1];
const CYAN: Rgb = [0.1, 0.84, 1];
const AMBER: Rgb = [1, 0.58, 0.14];
const BLACK: Rgb = [0, 0, 0];

/**
 * One draw call. Three's per-instance colour has no alpha, so the standard `color` attribute
 * is supplied per instance with four components instead: stock materials then fade each
 * instance separately, with no shader changes.
 */
class InstanceBatch {
  readonly mesh: InstancedMesh;
  private readonly tint: InstancedBufferAttribute;
  private used = 0;

  constructor(name: string, geometry: BufferGeometry, material: Material, perCourier: number) {
    const capacity = perCourier * MAX_LIVE;
    this.tint = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.tint.setUsage(DynamicDrawUsage);
    geometry.setAttribute('color', this.tint);

    this.mesh = new InstancedMesh(geometry, material, capacity);
    this.mesh.name = name;
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.matrixAutoUpdate = false;
    // Shared fixed bounds: right for culling at any time, never recomputed, and they give all
    // batches the same sort depth, so transparent batches draw in creation order.
    const envelope = airCargoEnvelope();
    this.mesh.boundingBox = envelope;
    this.mesh.boundingSphere = envelope.getBoundingSphere(new Sphere());
    // Scenery must never intercept a click meant for a building.
    this.mesh.raycast = () => {};
    this.end();
  }

  begin(): void {
    this.used = 0;
  }

  push(matrix: Matrix4, colour: Rgb, alpha: number): void {
    this.mesh.setMatrixAt(this.used, matrix);
    this.tint.setXYZW(this.used, colour[0], colour[1], colour[2], alpha);
    this.used += 1;
  }

  end(): void {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    if (this.used === 0) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.tint.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

// ---------------------------------------------------------------------------
// System
// ---------------------------------------------------------------------------

const INVISIBLE = 0.002;
const JET_LENGTH = 0.11;
const SHADOW_CEILING = 0.7;
/** Reduced motion shows a settled courier, before it starts to preheat. */
const STILL_MOMENT = TOUCHDOWN + 1.1;

export function airCargo(seed: number): AirCargo {
  const palette = finishTexture((entry) => hexTexel(entry.colour), true);
  const glow = finishTexture((entry) => hexTexel(entry.glow), true);
  // Three reads roughness from green and metalness from blue.
  const surface = finishTexture(
    (entry) => [0, Math.round(entry.roughness * 255), Math.round(entry.metalness * 255), 255],
    false,
  );
  const gradient = lightTexture();
  const softDisc = contactShadowTexture();
  const textures: readonly Texture[] = [palette, glow, surface, gradient, softDisc];

  const metal = new MeshStandardMaterial({
    name: 'air-cargo-metal',
    map: palette,
    roughness: 1,
    metalness: 1,
    roughnessMap: surface,
    metalnessMap: surface,
    emissive: 0xffffff,
    emissiveMap: glow,
    vertexColors: true,
    transparent: true,
  });
  const lamp = new MeshBasicMaterial({
    name: 'air-cargo-lamp',
    map: palette,
    vertexColors: true,
    transparent: true,
    toneMapped: false,
  });
  const light = new MeshBasicMaterial({
    name: 'air-cargo-light',
    map: gradient,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    fog: false,
  });
  const shade = new MeshBasicMaterial({
    name: 'air-cargo-shade',
    map: softDisc,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const materials: readonly Material[] = [metal, lamp, light, shade];

  // Creation order is drawing order: shadow, solid parts, then additive light.
  const shadows = new InstanceBatch(
    'air-cargo-shadow',
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    shade,
    1,
  );
  const hulls = new InstanceBatch('air-cargo-hull', hullGeometry(), metal, 1);
  const nacelles = new InstanceBatch('air-cargo-nacelle', nacelleGeometry(), metal, SIDES.length);
  const legs = new InstanceBatch('air-cargo-gear', gearGeometry(), metal, HINGES.length);
  const lamps = new InstanceBatch('air-cargo-lamp', navigationLightGeometry(), lamp, 1);
  const preheats = new InstanceBatch('air-cargo-preheat', preheatGeometry(), light, SIDES.length);
  const jets = new InstanceBatch('air-cargo-jet', jetGeometry(), light, SIDES.length);
  const beacons = new InstanceBatch('air-cargo-beacon', beaconGeometry(), light, 1);
  const batches = [shadows, hulls, nacelles, legs, lamps, preheats, jets, beacons] as const;

  const root = new Group();
  root.name = 'air-cargo';
  root.visible = false;
  for (const batch of batches) root.add(batch.mesh);

  const pose = createPose();
  const body = new Matrix4();
  const local = new Matrix4();
  const world = new Matrix4();
  const plume = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const unit = new Vector3(1, 1, 1);
  const euler = new Euler();
  const rotation = new Quaternion();

  const drawShadow = (alpha: number): void => {
    const height = pose.y - PAD;
    if (height >= SHADOW_CEILING) return;
    const strength = (1 - height / SHADOW_CEILING) ** 2;
    const spread = 1 + height;
    local.makeRotationY(-pose.heading).setPosition(pose.x, PAD + 0.004, pose.z);
    local.scale(scale.set(0.25 * spread, 1, 0.22 * spread));
    shadows.push(local, BLACK, 0.45 * strength * alpha);
  };

  const drawEngines = (elapsed: number, alpha: number): void => {
    const nozzleHeight = pose.y + pose.bob + NACELLE.y - NOZZLE_DROP - PAD;
    const flutter = 1 + 0.05 * Math.sin(TAU * 2.3 * elapsed);
    // Never longer than the room left under the nozzle, so plumes do not pierce the pad.
    const length = Math.min(JET_LENGTH * pose.jet * flutter, nozzleHeight * 0.92);
    for (const side of SIDES) {
      local
        .makeRotationZ((-pose.tilt * Math.PI) / 2)
        .setPosition(NACELLE.x, NACELLE.y, side * NACELLE.z);
      world.multiplyMatrices(body, local);
      nacelles.push(world, WHITE, alpha);
      if (pose.preheat > INVISIBLE) {
        local.makeTranslation(0, -NOZZLE_DROP, 0);
        plume.multiplyMatrices(world, local);
        preheats.push(plume, WHITE, alpha * pose.preheat);
      }
      if (pose.jet > INVISIBLE) {
        const width = 0.6 + 0.4 * pose.jet;
        local.makeScale(width, length, width).setPosition(0, -NOZZLE_DROP, 0);
        plume.multiplyMatrices(world, local);
        jets.push(plume, CYAN, alpha * pose.jet);
      }
    }
  };

  const drawGear = (alpha: number): void => {
    if (pose.gear <= INVISIBLE) return;
    const girth = mix(0.15, 1, pose.gear);
    const reach = girth * (1 + pose.strut / LEG_LENGTH);
    for (const hinge of HINGES) {
      // Folds aft into the belly.
      local
        .makeRotationZ((-(1 - pose.gear) * Math.PI) / 2)
        .setPosition(hinge.x, LEG_LENGTH, hinge.z);
      local.scale(scale.set(girth, reach, girth));
      world.multiplyMatrices(body, local);
      legs.push(world, WHITE, alpha);
    }
  };

  const drawCourier = (plan: SortiePlan, elapsed: number, presence: number): void => {
    sampleFlight(plan, elapsed, pose);
    const alpha = pose.alpha * presence;
    if (alpha <= INVISIBLE) return;

    rotation.setFromEuler(euler.set(pose.roll, -pose.heading, pose.pitch, 'YZX'));
    body.compose(position.set(pose.x, pose.y + pose.bob, pose.z), rotation, unit);

    drawShadow(alpha);
    hulls.push(body, WHITE, alpha);
    lamps.push(body, WHITE, alpha);
    drawEngines(elapsed, alpha);
    drawGear(alpha);

    local.makeRotationY(pose.beacon).setPosition(BEACON_MOUNT.x, BEACON_MOUNT.y, 0);
    world.multiplyMatrices(body, local);
    beacons.push(world, AMBER, alpha);
  };

  const firstStart = sortieStart(seed, 0);
  const stillPlan = planSortie(seed, 0);
  // Live sorties are consecutive, so indexing by remainder never makes two of them collide.
  const plans: SortiePlan[] = Array.from({ length: MAX_LIVE }, () => stillPlan);

  const planFor = (index: number): SortiePlan => {
    const slot = modulo(index, MAX_LIVE);
    const cached = plans[slot];
    if (cached !== undefined && cached.index === index) return cached;
    const plan = planSortie(seed, index);
    plans[slot] = plan;
    return plan;
  };

  const drawTraffic = (seconds: number, intensity: number): void => {
    const clock = seconds - firstStart;
    const newest = Math.floor(clock / HEADWAY);
    for (let age = 0; age < MAX_LIVE; age += 1) {
      const index = newest - age;
      const elapsed = clock - index * HEADWAY;
      if (elapsed >= SPAN) break;
      const plan = planFor(index);
      drawCourier(plan, elapsed, sortiePresence(plan.rank, intensity));
    }
  };

  let disposed = false;
  let stillIntensity: number | undefined;

  const tick = (seconds: number, intensity: number, reduced: boolean): void => {
    if (disposed) return;
    const level = clamp01(finiteOr(intensity, 0));
    root.visible = level > 0;
    if (reduced && stillIntensity === level) return;
    stillIntensity = reduced ? level : undefined;

    for (const batch of batches) batch.begin();
    if (level > 0) {
      if (reduced) drawCourier(stillPlan, STILL_MOMENT, sortiePresence(0, level));
      else drawTraffic(finiteOr(seconds, 0), level);
    }
    for (const batch of batches) batch.end();
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.visible = false;
    root.removeFromParent();
    root.clear();
    for (const batch of batches) batch.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) texture.dispose();
  };

  return { root, tick, dispose };
}
