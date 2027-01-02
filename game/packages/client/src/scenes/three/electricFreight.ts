/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/**
 * Electric freight: two cargo trams and an emergency utility rover shuttling
 * along a slender causeway.
 *
 * AXES (local to the returned group, which this module never moves)
 *   +Y is up and y = 0 is the running surface. The causeway runs along X, from
 *   -1.85 to 1.85, and is at most 0.119 wide on either side of z = 0. The road
 *   itself is not drawn here. A vehicle's own forward axis is +X, its right +Z.
 *
 * TRAFFIC
 *   One-way circuit, keeping right: out towards +X on z = +0.052, back towards
 *   -X on z = -0.052, with a real left-hand U-turn at each end. Curvature is
 *   continuous through the U-turn, so yaw rate never jumps. Everybody shares the
 *   circuit and nobody overtakes: a minimum spacing along the path is enough to
 *   rule out any contact, including across lanes at the ends (see MIN_GAP).
 *
 * INPUTS: tick(seconds, demand, reduced)
 *   seconds  Time elapsed since the previous call (a frame delta, NOT a clock).
 *            Invalid or negative values count as 0; long stalls are truncated.
 *   demand   0..1. At 0 vehicles clear the turns, then park on a straight.
 *            Above that, cruising speed grows with demand. Invalid means 0.
 *   reduced  true shows a motionless composition that depends only on the seed;
 *            only the lamps tell parked from in service, without animation.
 *            Going back to false departs from that composition, at rest.
 *
 * OWNERSHIP
 *   The group, its meshes, geometries, materials and instance buffers belong to
 *   the returned object. The caller owns the parent, lights, renderer and any
 *   child it adds to the group. dispose() is idempotent, frees and detaches only
 *   what was created here, and turns tick() into a no-op.
 *
 * COST: 9 instanced draw calls, no texture. Meshes do not cast shadows by
 *   default, because each caster would add a draw call per shadow map.
 */
import * as THREE from 'three';

export interface ElectricFreight {
  readonly group: THREE.Group;
  tick(seconds: number, demand: number, reduced: boolean): void;
  dispose(): void;
}

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Envelope and circuit
// ---------------------------------------------------------------------------

const ROAD_END = 1.85;
const LANE = 0.052;
const HALF_LENGTH = 0.08;
const HALF_WIDTH = 0.0325;
const END_MARGIN = 0.008;

const TURN_CELLS = 512;

/** Heading along a U-turn, 0 to PI, with zero curvature at both ends. */
function turnHeading(u: number): number {
  return Math.PI * u - Math.sin(TAU * u) / 2;
}

/**
 * Integrates the U-turn once, scaled so it lands exactly on the opposite lane,
 * and measures how far a vehicle's footprint reaches beyond the end of the lane.
 */
function buildTurn() {
  const forward = new Float64Array(TURN_CELLS + 1);
  const lateral = new Float64Array(TURN_CELLS + 1);
  const cell = 1 / TURN_CELLS;
  let x = 0;
  let z = 0;
  for (let i = 0; i < TURN_CELLS; i += 1) {
    const start = turnHeading(i * cell);
    const middle = turnHeading((i + 0.5) * cell);
    const end = turnHeading((i + 1) * cell);
    x += (cell / 6) * (Math.cos(start) + 4 * Math.cos(middle) + Math.cos(end));
    z += (cell / 6) * (Math.sin(start) + 4 * Math.sin(middle) + Math.sin(end));
    forward[i + 1] = x;
    lateral[i + 1] = z;
  }
  const length = (2 * LANE) / z;
  let reach = 0;
  for (let i = 0; i <= TURN_CELLS; i += 1) {
    const heading = turnHeading(i * cell);
    const ahead = (forward[i] ?? 0) * length;
    forward[i] = ahead;
    lateral[i] = (lateral[i] ?? 0) * length;
    reach = Math.max(
      reach,
      ahead + HALF_LENGTH * Math.abs(Math.cos(heading)) + HALF_WIDTH * Math.sin(heading),
    );
  }
  return { forward, lateral, length, reach };
}

const TURN = buildTurn();
const HALF_STRAIGHT = ROAD_END - END_MARGIN - TURN.reach;
const STRAIGHT = HALF_STRAIGHT * 2;
const HALF_CIRCUIT = STRAIGHT + TURN.length;
const CIRCUIT = HALF_CIRCUIT * 2;

/**
 * Centre-to-centre spacing along the path. One whole turn plus one vehicle
 * length means that while a vehicle is swinging round, its neighbours are on a
 * straight and entirely behind the area it sweeps.
 */
const MIN_GAP = TURN.length + HALF_LENGTH * 2 + 0.05;
const SOFT_GAP = 0.03;

interface PathSample {
  x: number;
  z: number;
  yaw: number;
  /** d(yaw)/ds, positive to the left. */
  curvature: number;
  /** d(curvature)/ds. */
  curvatureSlope: number;
}

function wrap(distance: number): number {
  return ((distance % CIRCUIT) + CIRCUIT) % CIRCUIT;
}

/** `distance` must lie in [0, CIRCUIT). */
function samplePath(distance: number, out: PathSample): void {
  const returning = distance >= HALF_CIRCUIT;
  const side = returning ? -1 : 1;
  const local = returning ? distance - HALF_CIRCUIT : distance;
  const baseYaw = returning ? Math.PI : 0;
  if (local < STRAIGHT) {
    out.x = side * (local - HALF_STRAIGHT);
    out.z = side * LANE;
    out.yaw = baseYaw;
    out.curvature = 0;
    out.curvatureSlope = 0;
    return;
  }
  const u = Math.min(1, (local - STRAIGHT) / TURN.length);
  const index = Math.min(TURN_CELLS - 1, Math.floor(u * TURN_CELLS));
  const blend = u * TURN_CELLS - index;
  const x0 = TURN.forward[index] ?? 0;
  const x1 = TURN.forward[index + 1] ?? x0;
  const z0 = TURN.lateral[index] ?? 0;
  const z1 = TURN.lateral[index + 1] ?? z0;
  out.x = side * (HALF_STRAIGHT + x0 + (x1 - x0) * blend);
  out.z = side * (LANE - (z0 + (z1 - z0) * blend));
  out.yaw = baseYaw + turnHeading(u);
  out.curvature = (Math.PI * (1 - Math.cos(TAU * u))) / TURN.length;
  out.curvatureSlope = (Math.PI * TAU * Math.sin(TAU * u)) / (TURN.length * TURN.length);
}

// ---------------------------------------------------------------------------
// Driving
// ---------------------------------------------------------------------------

const STEP = 1 / 120;
/** Longest stall caught up in one call: bounds the work to 30 steps. */
const MAX_CATCH_UP = 0.25;

const PARKING_DEMAND = 0.02;
const IDLE_CRUISE = 0.35;
const TURN_SPEED = 0.055;
const MAX_ACCELERATION = 0.05;
const MAX_BRAKING = 0.09;
/** Braking used to plan ahead, deliberately gentler than MAX_BRAKING. */
const PLANNED_BRAKING = 0.045;
const HEADWAY = 1.5;
const RESPONSE = 0.36;
const TRACTION_BLEND = 1 - Math.exp(-STEP / 0.1);
const REST_SPEED = 0.0004;

/** Parking stays this far from a turn, so vehicles always rest square on. */
const PARKING_PAD = 0.1;
/** First bay after a turn: leaves room for both others to queue out of it. */
const FIRST_BAY = PARKING_PAD + 2 * (MIN_GAP + SOFT_GAP);
const LAST_BAY = STRAIGHT - PARKING_PAD;

const VEHICLE_COUNT = 3;
const TRAM_COUNT = 2;
const ROVER = 2;
const FAIR_GAP = CIRCUIT / VEHICLE_COUNT;

/** Highest speed that still settles to `exitSpeed` with `distance` to go. */
function approachSpeed(distance: number, exitSpeed: number): number {
  const lag = PLANNED_BRAKING * HEADWAY;
  const energy = lag * lag + exitSpeed * exitSpeed + 2 * PLANNED_BRAKING * distance;
  return Math.max(0, Math.sqrt(Math.max(0, energy)) - lag);
}

/** Distance to a legal resting place, given the position on the half circuit. */
function distanceToBay(local: number, speed: number): number {
  const stop = local + (speed * speed) / (2 * PLANNED_BRAKING) + speed * HEADWAY;
  if (stop > LAST_BAY) return HALF_CIRCUIT + FIRST_BAY - local;
  return Math.max(stop, FIRST_BAY) - local;
}

// ---------------------------------------------------------------------------
// Running gear and suspension
// ---------------------------------------------------------------------------

const AXLE = 0.0475;
const WHEEL_OFFSET = 0.0225;
const WHEEL_RADIUS = 0.0085;
const FORE_AFT = [1, -1] as const;
const RIGHT_LEFT = [1, -1] as const;
const WHEELS_PER_VEHICLE = FORE_AFT.length * RIGHT_LEFT.length;

/** Height the sprung body pitches and rolls about. */
const PIVOT = 0.02;
const SPRING_RATE = 9;
const SPRING_DAMPING = 0.35;
const PITCH_GAIN = 0.15;
const ROLL_GAIN = 0.2;
const HEAVE_LIMIT = 0.0014;
const PITCH_LIMIT = 0.022;
const ROLL_LIMIT = 0.024;
/** Road texture fades in up to this speed, so parked bodies sit level. */
const ROAD_SPEED = 0.08;

interface Spring {
  value: number;
  previous: number;
  velocity: number;
}

function createSpring(): Spring {
  return { value: 0, previous: 0, velocity: 0 };
}

function resetSpring(spring: Spring): void {
  spring.value = 0;
  spring.previous = 0;
  spring.velocity = 0;
}

function advanceSpring(spring: Spring, target: number, limit: number): void {
  spring.previous = spring.value;
  const pull = SPRING_RATE * SPRING_RATE * (target - spring.value);
  const drag = 2 * SPRING_DAMPING * SPRING_RATE * spring.velocity;
  spring.velocity += (pull - drag) * STEP;
  const next = spring.value + spring.velocity * STEP;
  spring.value = clamp(next, -limit, limit);
  if (spring.value !== next) spring.velocity = 0;
}

function springAt(spring: Spring, rest: number): number {
  return spring.value - (spring.value - spring.previous) * rest;
}

interface Vehicle {
  readonly cruise: number;
  /** Where it stands at start-up and under reduced motion. */
  readonly berth: number;
  position: number;
  /** Distance covered by the last step, for render interpolation. */
  travel: number;
  speed: number;
  acceleration: number;
  holding: boolean;
  holdDistance: number;
  readonly heave: Spring;
  readonly pitch: Spring;
  readonly roll: Spring;
  readonly wheelAngle: Float64Array;
  readonly wheelTravel: Float64Array;
  headLevel: number;
  tailLevel: number;
}

// ---------------------------------------------------------------------------
// Lamps
// ---------------------------------------------------------------------------

const HEADLIGHT = [1, 0.98, 0.94] as const;
const TAIL_LAMP = [1, 0.17, 0.035] as const;
const BEACON = [1, 0.5, 0.06] as const;
const HEAD_RUNNING = 1;
const HEAD_PARKED = 0.35;
const TAIL_BRAKING = 1;
const TAIL_RUNNING = 0.5;
const TAIL_PARKED = 0.3;
const BEACON_STEADY = 0.7;
const BEACON_PARKED = 0.25;
/** Slow swell, far below the 3 Hz flash threshold for photosensitivity. */
const BEACON_HERTZ = 0.8;
const LAMP_BLEND = 1 - Math.exp(-STEP / 0.12);
const LAMPS_PER_VEHICLE = 4;
const BEACON_SLOT = VEHICLE_COUNT * LAMPS_PER_VEHICLE;

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function clamp(value: number, low: number, high: number): number {
  return value < low ? low : value > high ? high : value;
}

function at<T>(list: ArrayLike<T>, index: number): T {
  const item = list[index];
  if (item === undefined) throw new RangeError(`electricFreight: no item at ${index}`);
  return item;
}

/** Mulberry32 over every bit of the seed, so fractional seeds differ too. */
function createRandom(seed: number): () => number {
  const words = new Uint32Array(new Float64Array([Number.isFinite(seed) ? seed + 0 : 0]).buffer);
  let state = (Math.imul(at(words, 0), 0x9e3779b1) ^ Math.imul(at(words, 1), 0x85ebca6b)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Solid modelling: closed, flat-shaded prisms with bevelled sides
// ---------------------------------------------------------------------------

type Point2 = readonly [number, number];
type Point3 = readonly [number, number, number];

interface Extrusion {
  readonly color: number;
  /** Half thickness at the bottom of the profile. */
  readonly half: number;
  /** Half thickness at the top; defaults to `half`. */
  readonly halfTop?: number;
  readonly bevel?: number;
  /** Centre of the extrusion along its axis. */
  readonly offset?: number;
  /** Extrusion axis. Along x, the profile's first coordinate is -Z. */
  readonly along?: 'x' | 'z';
}

function polygon(sides: number, radius: number, cx = 0, cy = 0, phase = 0): Point2[] {
  return Array.from({ length: sides }, (_, i): Point2 => {
    const angle = phase + (i * TAU) / sides;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  });
}

class SolidBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];

  /** `profile` is convex and counter-clockwise with x to the right, y up. */
  prism(profile: readonly Point2[], extrusion: Extrusion): this {
    const { half, halfTop = half, bevel = 0, offset = 0, along = 'z' } = extrusion;
    const color = new THREE.Color(extrusion.color);
    const xs = profile.map((point) => point[0]);
    const ys = profile.map((point) => point[1]);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const bottom = Math.min(...ys);
    const top = Math.max(...ys);
    const cx = (left + right) / 2;
    const cy = (bottom + top) / 2;
    const shrink = 1 - (2 * bevel) / Math.min(right - left, top - bottom);
    const count = profile.length;

    const corner = (index: number, side: 1 | -1, outer: boolean): Point3 => {
      const [px, py] = at(profile, index % count);
      const x = outer ? cx + (px - cx) * shrink : px;
      const y = outer ? cy + (py - cy) * shrink : py;
      const width = half + ((halfTop - half) * (y - bottom)) / (top - bottom);
      const z = offset + side * (outer ? width : width - bevel);
      return along === 'z' ? [x, y, z] : [z, y, -x];
    };

    for (let i = 1; i < count - 1; i += 1) {
      this.triangle(corner(0, 1, true), corner(i, 1, true), corner(i + 1, 1, true), color);
      this.triangle(corner(0, -1, true), corner(i + 1, -1, true), corner(i, -1, true), color);
    }
    for (let i = 0; i < count; i += 1) {
      const j = i + 1;
      this.quad(
        corner(i, 1, false),
        corner(i, -1, false),
        corner(j, -1, false),
        corner(j, 1, false),
        color,
      );
      if (bevel > 0) {
        this.quad(
          corner(i, 1, false),
          corner(j, 1, false),
          corner(j, 1, true),
          corner(i, 1, true),
          color,
        );
        this.quad(
          corner(j, -1, false),
          corner(i, -1, false),
          corner(i, -1, true),
          corner(j, -1, true),
          color,
        );
      }
    }
    return this;
  }

  box(x0: number, x1: number, y0: number, y1: number, extrusion: Extrusion): this {
    return this.prism(
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ],
      extrusion,
    );
  }

  /** `lift` is added to every height, to author bodies in ground coordinates. */
  build(name: string, lift = 0): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.name = name;
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.translate(0, lift, 0);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private quad(a: Point3, b: Point3, c: Point3, d: Point3, color: THREE.Color): void {
    this.triangle(a, b, c, color);
    this.triangle(a, c, d, color);
  }

  private triangle(a: Point3, b: Point3, c: Point3, color: THREE.Color): void {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length === 0) return;
    this.positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i += 1) {
      this.normals.push(nx / length, ny / length, nz / length);
      this.colors.push(color.r, color.g, color.b);
    }
  }
}

// ---------------------------------------------------------------------------
// Models, authored in ground coordinates, facing +X
// ---------------------------------------------------------------------------

/** Underside of the bodies: clears the wheels at full suspension travel. */
const FLOOR = 0.0205;
const DECK = 0.0265;

const BARE = 0xffffff;
const SHADED = 0xb4b4b4;
const STEEL = 0x59615f;
const GRAPHITE = 0x24292b;
const RUBBER = 0x15171a;
const IVORY = 0xe8dfc8;
const AMBER = 0xd98a1f;
const CORAL = 0xd9482b;

const TRAM_LIVERIES = [0xc9602a, 0x2b7c82, 0xd0a030, 0x93382f, 0x5f7f4d, 0x3d5f94] as const;
const CARGO_PAINTS = [0xd8cfb6, 0xa8452f, 0x4d6f86, 0xc08d2c, 0x6d7a58, 0x8d8f8c] as const;
const ROVER_PAINT = 0xeae3d0;

function buildTramPaint(): THREE.BufferGeometry {
  const builder = new SolidBuilder()
    // Raked cab.
    .prism(
      [
        [0.033, FLOOR],
        [0.0775, FLOOR],
        [0.0785, 0.03],
        [0.068, 0.052],
        [0.06, 0.0585],
        [0.033, 0.0585],
      ],
      { half: 0.0315, halfTop: 0.027, bevel: 0.002, color: BARE },
    )
    // Tail cowl.
    .prism(
      [
        [-0.078, FLOOR],
        [-0.066, FLOOR],
        [-0.066, 0.04],
        [-0.073, 0.04],
        [-0.078, 0.033],
      ],
      { half: 0.0315, halfTop: 0.029, bevel: 0.0015, color: BARE },
    );
  for (const side of RIGHT_LEFT) {
    builder.box(-0.0655, 0.0329, FLOOR, 0.027, {
      half: 0.0025,
      offset: side * 0.029,
      color: SHADED,
    });
  }
  return builder.build('tram-paint', -PIVOT);
}

/** Battery pack and bumpers shared by both chassis. */
function addUndercarriage(builder: SolidBuilder, rearInner: number): SolidBuilder {
  return builder
    .box(-0.016, 0.016, 0.0075, FLOOR + 0.0001, { half: 0.024, bevel: 0.002, color: GRAPHITE })
    .box(0.077, 0.0795, 0.011, 0.0225, { half: 0.024, bevel: 0.0008, color: IVORY })
    .box(-0.0795, rearInner, 0.011, 0.0225, { half: 0.024, bevel: 0.0008, color: AMBER });
}

function buildTramTrim(): THREE.BufferGeometry {
  return (
    addUndercarriage(new SolidBuilder(), -0.077)
      .box(-0.0655, 0.0329, FLOOR, DECK, { half: 0.0265, color: STEEL })
      // Pale roof cap: keeps the cab legible when a tram is a few pixels long.
      .box(0.036, 0.06, 0.0575, 0.0625, { half: 0.021, bevel: 0.0015, color: IVORY })
      // Cooling louvre wrapped round the back of the cab.
      .box(0.035, 0.039, 0.026, 0.04, { half: 0.0313, halfTop: 0.0297, color: GRAPHITE })
      .build('tram-trim', -PIVOT)
  );
}

function buildRoverPaint(): THREE.BufferGeometry {
  return (
    new SolidBuilder()
      // Low hull with a sloping bonnet.
      .prism(
        [
          [-0.076, FLOOR],
          [0.0765, FLOOR],
          [0.078, 0.027],
          [0.074, 0.036],
          [0.04, 0.0385],
          [-0.076, 0.0385],
        ],
        { half: 0.0315, halfTop: 0.03, bevel: 0.0015, color: BARE },
      )
      // Crew cabin.
      .prism(
        [
          [-0.002, 0.0375],
          [0.042, 0.0375],
          [0.028, 0.0575],
          [0.022, 0.0615],
          [-0.002, 0.0615],
        ],
        { half: 0.0285, halfTop: 0.025, bevel: 0.002, color: BARE },
      )
      // Equipment body.
      .prism(
        [
          [-0.072, 0.0375],
          [-0.006, 0.0375],
          [-0.006, 0.054],
          [-0.069, 0.054],
          [-0.072, 0.05],
        ],
        { half: 0.0275, halfTop: 0.0265, bevel: 0.0015, color: SHADED },
      )
      .build('rover-paint', -PIVOT)
  );
}

function buildRoverTrim(): THREE.BufferGeometry {
  return (
    addUndercarriage(new SolidBuilder(), -0.0755)
      // Rescue band.
      .box(-0.07, 0.036, 0.029, 0.0325, { half: 0.0313, color: CORAL })
      // Locker doors.
      .box(-0.064, -0.04, 0.041, 0.0505, { half: 0.0279, color: STEEL })
      .box(-0.036, -0.012, 0.041, 0.0505, { half: 0.0279, color: STEEL })
      // Stowed recovery boom and its cable reel.
      .prism(polygon(10, 0.0035, -0.012, 0.0572), {
        along: 'x',
        half: 0.033,
        offset: -0.033,
        bevel: 0.0008,
        color: AMBER,
      })
      .prism(polygon(12, 0.0055, -0.052, 0.0585), {
        half: 0.008,
        offset: -0.012,
        bevel: 0.001,
        color: GRAPHITE,
      })
      .build('rover-trim', -PIVOT)
  );
}

/** One container; its origin is the centre of its base. */
function buildCargo(): THREE.BufferGeometry {
  return new SolidBuilder()
    .prism(
      [
        [-0.0145, 0],
        [0.0145, 0],
        [0.0145, 0.028],
        [0.0105, 0.036],
        [-0.0105, 0.036],
        [-0.0145, 0.028],
      ],
      { half: 0.026, halfTop: 0.0245, bevel: 0.0015, color: BARE },
    )
    .box(-0.004, 0.004, 0.002, 0.0372, { half: 0.0268, color: SHADED })
    .box(-0.007, 0.007, 0.0355, 0.039, { half: 0.012, bevel: 0.001, color: SHADED })
    .build('cargo');
}

/** Steered axle; its origin is on the ground under the kingpin. */
function buildBogie(): THREE.BufferGeometry {
  return new SolidBuilder()
    .box(-0.003, 0.003, 0.006, 0.011, { half: 0.0188, color: STEEL })
    .box(-0.0065, 0.0065, 0.0095, 0.0125, { half: 0.011, bevel: 0.0008, color: GRAPHITE })
    .box(-0.004, 0.004, 0.0124, FLOOR, { half: 0.004, color: STEEL })
    .build('bogie');
}

/** Wheel centred on its hub, axle along Z. The pale bar makes rolling legible. */
function buildWheel(): THREE.BufferGeometry {
  return new SolidBuilder()
    .prism(polygon(14, WHEEL_RADIUS), { half: 0.0035, bevel: 0.0012, color: RUBBER })
    .prism(polygon(8, 0.0048), { half: 0.0037, color: STEEL })
    .box(-0.0044, 0.0044, -0.0011, 0.0011, { half: 0.0039, color: IVORY })
    .build('wheel');
}

function buildPane(): THREE.BufferGeometry {
  return new SolidBuilder().box(-0.5, 0.5, -0.5, 0.5, { half: 0.5, color: BARE }).build('glass');
}

function buildLens(): THREE.BufferGeometry {
  return new SolidBuilder()
    .prism(polygon(8, 0.5 / Math.cos(Math.PI / 8), 0, 0, Math.PI / 8), {
      along: 'x',
      half: 0.5,
      bevel: 0.18,
      color: BARE,
    })
    .build('lens');
}

interface Placement {
  readonly x: number;
  /** Height above the ground when the suspension is at rest. */
  readonly y: number;
  readonly z?: number;
  readonly size?: Point3;
  readonly tiltX?: number;
  readonly tiltZ?: number;
}

/** Placement on a sprung body, relative to the suspension pivot. */
function placementMatrix(placement: Placement): THREE.Matrix4 {
  const { x, y, z = 0, size = [1, 1, 1], tiltX = 0, tiltZ = 0 } = placement;
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y - PIVOT, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, 0, tiltZ)),
    new THREE.Vector3(...size),
  );
}

const CARGO_POSITIONS = [-0.049, -0.016, 0.017] as const;

function glazing(vehicle: number): Placement[] {
  const rover = vehicle === ROVER;
  const windscreen: Placement = rover
    ? { x: 0.0349, y: 0.0474, size: [0.0016, 0.016, 0.042], tiltZ: Math.atan2(0.014, 0.02) }
    : { x: 0.0731, y: 0.0409, size: [0.0016, 0.015, 0.046], tiltZ: Math.atan2(0.0105, 0.022) };
  const lean = rover ? Math.atan2(0.0035, 0.024) : Math.atan2(0.0045, 0.038);
  const sides = RIGHT_LEFT.map(
    (side): Placement =>
      rover
        ? { x: 0.014, y: 0.049, z: side * 0.0267, size: [0.02, 0.01, 0.0014], tiltX: -side * lean }
        : { x: 0.05, y: 0.045, z: side * 0.0285, size: [0.018, 0.011, 0.0014], tiltX: -side * lean },
  );
  return [windscreen, ...sides];
}

/** Order matters: two headlights, then two tail lamps. */
function lampPlacements(vehicle: number): Placement[] {
  const rover = vehicle === ROVER;
  return [
    ...RIGHT_LEFT.map(
      (side): Placement => ({
        x: rover ? 0.0778 : 0.0783,
        y: rover ? 0.0258 : 0.0256,
        z: side * 0.021,
        size: [0.0022, 0.006, 0.011],
      }),
    ),
    ...RIGHT_LEFT.map(
      (side): Placement => ({
        x: rover ? -0.0763 : -0.0783,
        y: 0.0265,
        z: side * 0.0225,
        size: [0.0022, 0.005, 0.01],
      }),
    ),
  ];
}

/** Seeded starting bays: two vehicles on one lane, the third on the other. */
function chooseBerths(random: () => number): number[] {
  const span = LAST_BAY - FIRST_BAY;
  const pairLane = random() < 0.5 ? 0 : HALF_CIRCUIT;
  const singleLane = HALF_CIRCUIT - pairLane;
  const bays = [
    pairLane + FIRST_BAY + random() * span * 0.25,
    pairLane + LAST_BAY - random() * span * 0.25,
    singleLane + FIRST_BAY + random() * span,
  ].sort((a, b) => a - b);
  // Rotating keeps vehicle i + 1 directly ahead of vehicle i on the circuit.
  const rotation = Math.floor(random() * VEHICLE_COUNT);
  return bays.map((_, vehicle) => at(bays, (vehicle + rotation) % VEHICLE_COUNT));
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

interface Mount {
  readonly mesh: THREE.InstancedMesh;
  readonly slot: number;
  readonly body: THREE.Matrix4;
  readonly local: THREE.Matrix4;
}

export function electricFreight(seed: number): ElectricFreight {
  const random = createRandom(seed);

  const vehicles = chooseBerths(random).map(
    (berth, index): Vehicle => ({
      cruise: index === ROVER ? 0.185 : 0.165 + random() * 0.012,
      berth,
      position: berth,
      travel: 0,
      speed: 0,
      acceleration: 0,
      holding: false,
      holdDistance: 0,
      heave: createSpring(),
      pitch: createSpring(),
      roll: createSpring(),
      wheelAngle: new Float64Array(WHEELS_PER_VEHICLE),
      wheelTravel: new Float64Array(WHEELS_PER_VEHICLE),
      headLevel: HEAD_PARKED,
      tailLevel: TAIL_PARKED,
    }),
  );
  const rover = at(vehicles, ROVER);

  // Whole numbers of waves per lap keep the road texture seamless.
  const longWave = (TAU * (37 + Math.floor(random() * 9))) / CIRCUIT;
  const shortWave = (TAU * (67 + Math.floor(random() * 13))) / CIRCUIT;
  const longPhase = random() * TAU;
  const shortPhase = random() * TAU;
  const roadHeight = (distance: number): number =>
    0.0004 * Math.sin(distance * longWave + longPhase) +
    0.0002 * Math.sin(distance * shortWave + shortPhase);

  // --- Resources, all created here and only here ---------------------------

  const paint = new THREE.MeshStandardMaterial({
    name: 'electric-freight:paint',
    vertexColors: true,
    metalness: 0.25,
    roughness: 0.48,
  });
  const trim = new THREE.MeshStandardMaterial({
    name: 'electric-freight:trim',
    vertexColors: true,
    metalness: 0.4,
    roughness: 0.6,
  });
  const glass = new THREE.MeshStandardMaterial({
    name: 'electric-freight:glass',
    color: 0x0d1a20,
    emissive: 0x16323a,
    emissiveIntensity: 0.4,
    metalness: 0.1,
    roughness: 0.14,
  });
  // Lamps are the light source itself: unlit, and capped at 1 so they never
  // reach into HDR range. Per-instance colour carries their brightness.
  const lampMaterial = new THREE.MeshBasicMaterial({
    name: 'electric-freight:lamps',
    toneMapped: false,
  });
  const materials: readonly THREE.Material[] = [paint, trim, glass, lampMaterial];

  const group = new THREE.Group();
  group.name = 'electric-freight';
  const meshes: THREE.InstancedMesh[] = [];

  const addMesh = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    count: number,
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = `electric-freight:${name}`;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    // Instances roam: a fixed bound over the causeway keeps culling correct.
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.035, 0), 1.9);
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };

  const tint = (mesh: THREE.InstancedMesh): THREE.InstancedBufferAttribute => {
    const colors = new THREE.InstancedBufferAttribute(new Float32Array(mesh.count * 3), 3);
    mesh.instanceColor = colors;
    return colors;
  };

  const tramPaint = addMesh('tram-paint', buildTramPaint(), paint, TRAM_COUNT);
  const roverPaint = addMesh('rover-paint', buildRoverPaint(), paint, 1);
  const cargoCount = TRAM_COUNT * CARGO_POSITIONS.length;
  const cargo = addMesh('cargo', buildCargo(), paint, cargoCount);
  const tramTrim = addMesh('tram-trim', buildTramTrim(), trim, TRAM_COUNT);
  const roverTrim = addMesh('rover-trim', buildRoverTrim(), trim, 1);
  const bogies = addMesh('bogies', buildBogie(), trim, VEHICLE_COUNT * FORE_AFT.length);
  const wheels = addMesh('wheels', buildWheel(), trim, VEHICLE_COUNT * WHEELS_PER_VEHICLE);
  const panes = addMesh('glass', buildPane(), glass, VEHICLE_COUNT * 3);
  const lamps = addMesh('lamps', buildLens(), lampMaterial, BEACON_SLOT + 1);

  const color = new THREE.Color();
  const tramColors = tint(tramPaint);
  const firstLivery = Math.floor(random() * TRAM_LIVERIES.length);
  const liveryShift = 1 + Math.floor(random() * (TRAM_LIVERIES.length - 1));
  for (let i = 0; i < TRAM_COUNT; i += 1) {
    const livery = at(TRAM_LIVERIES, (firstLivery + i * liveryShift) % TRAM_LIVERIES.length);
    color.setHex(livery);
    tramColors.setXYZ(i, color.r, color.g, color.b);
  }
  color.setHex(ROVER_PAINT);
  tint(roverPaint).setXYZ(0, color.r, color.g, color.b);
  const cargoColors = tint(cargo);
  for (let i = 0; i < cargoCount; i += 1) {
    color.setHex(at(CARGO_PAINTS, Math.floor(random() * CARGO_PAINTS.length)));
    color.multiplyScalar(0.88 + random() * 0.12);
    cargoColors.setXYZ(i, color.r, color.g, color.b);
  }
  const lampColors = tint(lamps);
  lampColors.setUsage(THREE.DynamicDrawUsage);

  // --- Everything riding on a sprung body ----------------------------------

  const bodies = vehicles.map(() => new THREE.Matrix4());
  const mounts: Mount[] = [];
  const mount = (
    mesh: THREE.InstancedMesh,
    slot: number,
    vehicle: number,
    local: THREE.Matrix4,
  ): void => {
    mounts.push({ mesh, slot, body: at(bodies, vehicle), local });
  };
  for (let vehicle = 0; vehicle < VEHICLE_COUNT; vehicle += 1) {
    if (vehicle === ROVER) {
      mount(roverPaint, 0, vehicle, new THREE.Matrix4());
      mount(roverTrim, 0, vehicle, new THREE.Matrix4());
    } else {
      mount(tramPaint, vehicle, vehicle, new THREE.Matrix4());
      mount(tramTrim, vehicle, vehicle, new THREE.Matrix4());
      CARGO_POSITIONS.forEach((x, i) => {
        const slot = vehicle * CARGO_POSITIONS.length + i;
        mount(cargo, slot, vehicle, placementMatrix({ x, y: DECK }));
      });
    }
    glazing(vehicle).forEach((placement, i) => {
      mount(panes, vehicle * 3 + i, vehicle, placementMatrix(placement));
    });
    lampPlacements(vehicle).forEach((placement, i) => {
      mount(lamps, vehicle * LAMPS_PER_VEHICLE + i, vehicle, placementMatrix(placement));
    });
  }
  mount(
    lamps,
    BEACON_SLOT,
    ROVER,
    placementMatrix({ x: 0.01, y: 0.0635, size: [0.01, 0.004, 0.022] }),
  );

  // --- Mutable state and scratch objects, reused by every call --------------

  const path: PathSample = { x: 0, z: 0, yaw: 0, curvature: 0, curvatureSlope: 0 };
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YZX');
  const unit = new THREE.Vector3(1, 1, 1);
  const matrix = new THREE.Matrix4();

  let accumulator = 0;
  let beaconPhase = 0;
  let beaconLevel = BEACON_PARKED;
  /** Which motionless composition the buffers hold, if any. */
  let still: 'none' | 'parked' | 'ready' = 'none';
  let disposed = false;

  function drive(vehicle: Vehicle, leader: Vehicle, demand: number): void {
    const parking = demand <= PARKING_DEMAND;
    const gap = wrap(leader.position - vehicle.position);
    const local = vehicle.position % HALF_CIRCUIT;

    let target = vehicle.cruise * (IDLE_CRUISE + (1 - IDLE_CRUISE) * demand);
    if (parking) {
      if (!vehicle.holding) {
        vehicle.holding = true;
        vehicle.holdDistance = distanceToBay(local, vehicle.speed);
      }
      target = Math.min(target, approachSpeed(vehicle.holdDistance, 0));
    } else {
      vehicle.holding = false;
      // Whoever closes on the vehicle ahead eases off, spreading the traffic.
      target *= clamp(gap / FAIR_GAP, 0.6, 1);
    }
    const turnLimit =
      local >= STRAIGHT
        ? TURN_SPEED
        : approachSpeed(STRAIGHT - local + TURN_SPEED * HEADWAY, TURN_SPEED);
    target = Math.min(target, turnLimit, approachSpeed(gap - MIN_GAP - SOFT_GAP, leader.speed));

    const command = clamp(
      (target - vehicle.speed) / RESPONSE,
      -MAX_BRAKING,
      MAX_ACCELERATION,
    );
    vehicle.acceleration += (command - vehicle.acceleration) * TRACTION_BLEND;
    vehicle.speed += vehicle.acceleration * STEP;
    if (vehicle.speed <= 0 || (target < REST_SPEED && vehicle.speed < REST_SPEED)) {
      vehicle.speed = 0;
      vehicle.acceleration = 0;
    }

    // Leaders only move forward, so this makes MIN_GAP an invariant.
    const room = Math.max(0, gap - MIN_GAP);
    vehicle.travel = Math.min(vehicle.speed * STEP, room);
    vehicle.speed = Math.min(vehicle.speed, room / STEP);
    vehicle.position = wrap(vehicle.position + vehicle.travel);
    vehicle.holdDistance -= vehicle.travel;
  }

  function settleRunningGear(vehicle: Vehicle, demand: number): void {
    samplePath(vehicle.position, path);

    for (let axle = 0; axle < FORE_AFT.length; axle += 1) {
      const lever = at(FORE_AFT, axle) * AXLE;
      const slope = path.curvature * lever;
      const pace = Math.sqrt(1 + slope * slope);
      // Yaw of the steered axle per unit of travel: outer wheels cover more.
      const swing = path.curvature + (path.curvatureSlope * lever) / (1 + slope * slope);
      for (let side = 0; side < RIGHT_LEFT.length; side += 1) {
        const wheel = axle * RIGHT_LEFT.length + side;
        const reach = at(RIGHT_LEFT, side) * WHEEL_OFFSET;
        const turned = (vehicle.travel * (pace + reach * swing)) / WHEEL_RADIUS;
        vehicle.wheelTravel[wheel] = turned;
        vehicle.wheelAngle[wheel] = (at(vehicle.wheelAngle, wheel) + turned) % TAU;
      }
    }

    const texture = Math.min(1, vehicle.speed / ROAD_SPEED);
    const front = roadHeight(vehicle.position + AXLE) * texture;
    const rear = roadHeight(vehicle.position - AXLE) * texture;
    const sideways = vehicle.speed * vehicle.speed * path.curvature;
    advanceSpring(vehicle.heave, (front + rear) / 2, HEAVE_LIMIT);
    advanceSpring(
      vehicle.pitch,
      vehicle.acceleration * PITCH_GAIN + (front - rear) / (2 * AXLE),
      PITCH_LIMIT,
    );
    advanceSpring(vehicle.roll, sideways * ROLL_GAIN, ROLL_LIMIT);

    const running = demand > PARKING_DEMAND || vehicle.speed > 0;
    const braking = vehicle.acceleration < -0.012;
    const head = running ? HEAD_RUNNING : HEAD_PARKED;
    const tail = braking ? TAIL_BRAKING : running ? TAIL_RUNNING : TAIL_PARKED;
    vehicle.headLevel += (head - vehicle.headLevel) * LAMP_BLEND;
    vehicle.tailLevel += (tail - vehicle.tailLevel) * LAMP_BLEND;
  }

  function advance(demand: number): void {
    for (let i = 0; i < VEHICLE_COUNT; i += 1) {
      const vehicle = at(vehicles, i);
      drive(vehicle, at(vehicles, (i + 1) % VEHICLE_COUNT), demand);
      settleRunningGear(vehicle, demand);
    }
    beaconPhase = (beaconPhase + STEP * BEACON_HERTZ) % 1;
    const running = demand > PARKING_DEMAND || rover.speed > 0;
    const swell = 0.45 + 0.55 * (0.5 - 0.5 * Math.cos(TAU * beaconPhase));
    beaconLevel += ((running ? swell : BEACON_PARKED) - beaconLevel) * LAMP_BLEND;
  }

  function placeAtBerths(active: boolean): void {
    accumulator = 0;
    beaconPhase = 0;
    beaconLevel = active ? BEACON_STEADY : BEACON_PARKED;
    for (const vehicle of vehicles) {
      vehicle.position = vehicle.berth;
      vehicle.travel = 0;
      vehicle.speed = 0;
      vehicle.acceleration = 0;
      vehicle.holding = false;
      vehicle.holdDistance = 0;
      resetSpring(vehicle.heave);
      resetSpring(vehicle.pitch);
      resetSpring(vehicle.roll);
      vehicle.wheelAngle.fill(0);
      vehicle.wheelTravel.fill(0);
      vehicle.headLevel = active ? HEAD_RUNNING : HEAD_PARKED;
      vehicle.tailLevel = active ? TAIL_RUNNING : TAIL_PARKED;
    }
  }

  function setLamp(
    slot: number,
    hue: readonly [number, number, number],
    level: number,
  ): void {
    lampColors.setXYZ(slot, hue[0] * level, hue[1] * level, hue[2] * level);
  }

  /** `rest` is the fraction of a step still to come, in (0, 1]; 0 is exact. */
  function writeInstances(rest: number): void {
    for (let i = 0; i < VEHICLE_COUNT; i += 1) {
      const vehicle = at(vehicles, i);
      samplePath(wrap(vehicle.position - vehicle.travel * rest), path);

      euler.set(springAt(vehicle.roll, rest), path.yaw, springAt(vehicle.pitch, rest));
      quaternion.setFromEuler(euler);
      position.set(path.x, PIVOT + springAt(vehicle.heave, rest), path.z);
      at(bodies, i).compose(position, quaternion, unit);

      for (let axle = 0; axle < FORE_AFT.length; axle += 1) {
        const lever = at(FORE_AFT, axle) * AXLE;
        const yaw = path.yaw + Math.atan(path.curvature * lever);
        const x = path.x + Math.cos(path.yaw) * lever;
        const z = path.z - Math.sin(path.yaw) * lever;
        euler.set(0, yaw, 0);
        quaternion.setFromEuler(euler);
        position.set(x, 0, z);
        matrix.compose(position, quaternion, unit);
        bogies.setMatrixAt(i * FORE_AFT.length + axle, matrix);

        for (let side = 0; side < RIGHT_LEFT.length; side += 1) {
          const wheel = axle * RIGHT_LEFT.length + side;
          const reach = at(RIGHT_LEFT, side) * WHEEL_OFFSET;
          const angle = at(vehicle.wheelAngle, wheel) - at(vehicle.wheelTravel, wheel) * rest;
          euler.set(0, yaw, -angle);
          quaternion.setFromEuler(euler);
          position.set(x + Math.sin(yaw) * reach, WHEEL_RADIUS, z + Math.cos(yaw) * reach);
          matrix.compose(position, quaternion, unit);
          wheels.setMatrixAt(i * WHEELS_PER_VEHICLE + wheel, matrix);
        }
      }

      const firstLamp = i * LAMPS_PER_VEHICLE;
      setLamp(firstLamp, HEADLIGHT, vehicle.headLevel);
      setLamp(firstLamp + 1, HEADLIGHT, vehicle.headLevel);
      setLamp(firstLamp + 2, TAIL_LAMP, vehicle.tailLevel);
      setLamp(firstLamp + 3, TAIL_LAMP, vehicle.tailLevel);
    }
    setLamp(BEACON_SLOT, BEACON, beaconLevel);

    for (const { mesh, slot, body, local } of mounts) {
      matrix.multiplyMatrices(body, local);
      mesh.setMatrixAt(slot, matrix);
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
    lampColors.needsUpdate = true;
  }

  function showStill(active: boolean): void {
    const wanted = active ? 'ready' : 'parked';
    if (still === wanted) return;
    placeAtBerths(active);
    writeInstances(0);
    still = wanted;
  }

  showStill(false);

  return {
    group,
    tick(seconds, demand, reduced) {
      if (disposed) return;
      const load = Number.isFinite(demand) ? clamp(demand, 0, 1) : 0;
      if (reduced) {
        showStill(load > PARKING_DEMAND);
        return;
      }
      still = 'none';
      accumulator += Number.isFinite(seconds) ? clamp(seconds, 0, MAX_CATCH_UP) : 0;
      while (accumulator >= STEP) {
        advance(load);
        accumulator -= STEP;
      }
      writeInstances(1 - accumulator / STEP);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const mesh of meshes) {
        group.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
      }
      for (const material of materials) material.dispose();
    },
  };
}
