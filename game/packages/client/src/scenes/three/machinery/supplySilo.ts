/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Supply silo: an animated grain/water reserve annex for a settlement diorama.
 *
 * Axes      Local XY patch [-.5, .5]², +Z up, ground at z = 0, top below 1.05. The service faces
 *           (sight tube, pump jack, sample window) look towards -Y; the truck lane runs along +X.
 * Use       parent.add(silo.group); silo.tick(elapsedSeconds, activity, reducedMotion) each frame.
 *           Place, turn and scale the parent, or the group itself. An environment map is recommended.
 * Inputs    `seconds` is absolute elapsed time. `activity` (0..1) is operational activity ONLY: it sets
 *           the pump speed. Nothing here shows a stock: the sight tube is permanently flooded and its
 *           evenly spaced tracer beads show flow, never a level.
 * Rest      At activity 0 the crank finishes its turn, parks head-down and every part stops. With
 *           `reduced` the whole annex holds that pose and a steady lamp alone reflects activity.
 * Ownership Each silo owns every geometry, material and instance buffer it creates. dispose() frees
 *           them once and detaches its own meshes; the host removes `group` from its scene.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  Sphere,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';

export interface SupplySilo {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

/** Instance slots of the `supply-silo:links` mesh. Each is a cylinder spanning two moving points. */
export const SUPPLY_LINK = {
  pitmanNear: 0,
  pitmanFar: 1,
  bridle: 2,
  polishedRod: 3,
  carrier: 4,
  suctionArm: 5,
  dischargeArm: 6,
  suctionWeight: 7,
  dischargeWeight: 8,
  shutterArm: 9,
  shutter: 10,
} as const;

type Triple = readonly [number, number, number];

const TAU = Math.PI * 2;
const ORIGIN: Triple = [0, 0, 0];
// Turns that send a part's local +Z axis to the named world direction.
const UPRIGHT: Triple = [0, 0, 0];
const TO_RIGHT: Triple = [0, Math.PI / 2, 0];
const TO_FRONT: Triple = [Math.PI / 2, 0, 0];
const TO_BACK: Triple = [-Math.PI / 2, 0, 0];

const OFF_WHITE = 0xdcdad2;
const WARM_WHITE = 0xc4c2b8;
const STEEL = 0xa0a4a6;
const WORN = 0x7d7870;
const GRAPHITE = 0x2d3033;
const AMBER = 0xd58d1c;

const TANK = { x: -0.17, y: 0.15, radius: 0.25 } as const;
const SIGHT = { x: -0.17, y: -0.14, low: 0.435, high: 0.825 } as const;
const SAMPLER = { x: -0.36, y: -0.33, window: 0.15, hinge: 0.21, swing: 0.06 } as const;
const LAMP = { x: 0.43, y: 0.42 } as const;
const LADDER = { x: 0.155, y: 0.15, z: 0.93 } as const;

// Pump jack four-bar linkage, in the XZ plane at PUMP_Y.
const PUMP_Y = -0.31;
const PIVOT = { x: 0.17, z: 0.42 } as const;
const CRANK = { x: 0.02, z: 0.17 } as const;
const TAIL = 0.15;
const THROW = 0.045;
const PITMAN = 0.25;
const HEAD = 0.168;
const WELL_X = PIVOT.x + HEAD;
const CARRIER_Z = 0.26;
const ROD_LENGTH = 0.18;
const SUCTION_X = 0.44;
const LINE_Z = 0.075;
const CHECK = { y: -0.19, z: 0.09, side: 0.042, arm: 0.052, closed: -0.15, travel: 0.8, gain: 6 } as const;

const FULL_SPEED = 2.2; // crank rad/s at activity 1
const SPOOL = 0.8; // seconds, first-order response of the running motor
const PARK_RATE = 0.7; // 1/s, critically damped return to the park angle
const CYCLE = TAU * 4; // one water sample every four strokes
const CLOCK_PERIOD = 40; // seconds; every secondary oscillation fits it a whole number of times
const MAX_STEP = 3600;
const BEADS = 5;
const STANDBY_GLOW = 0.12;
const PARK_ANGLE = findParkAngle();

// Synchronous scratch shared by all silos, so that neither building nor ticking churns the heap.
const POINT = new Vector3();
const EDGE_A = new Vector3();
const EDGE_B = new Vector3();
const AXIS_Y = new Vector3(0, 1, 0);
const DIRECTION = new Vector3();
const SCALE = new Vector3();
const TURN = new Quaternion();
const EULER = new Euler();
const MATRIX = new Matrix4();
const TINT = new Color();

/** Beam tilt (positive head-up) that keeps a pin at offset (dx, dz) from the pivot `reach` from the tail. */
function solveBeam(dx: number, dz: number, reach: number): number {
  const span = Math.sqrt(dx * dx + dz * dz);
  const ratio = (reach * reach - TAIL * TAIL - span * span) / (2 * TAIL * span);
  return Math.atan2(dz, dx) + Math.acos(MathUtils.clamp(ratio, -1, 1));
}

/** Dead centre with the horsehead lowest: crank and pitman aligned, hence zero rod speed. */
function findParkAngle(): number {
  const tilt = solveBeam(CRANK.x - PIVOT.x, CRANK.z - PIVOT.z, PITMAN + THROW);
  return Math.atan2(PIVOT.z - TAIL * Math.sin(tilt) - CRANK.z, PIVOT.x - TAIL * Math.cos(tilt) - CRANK.x);
}

function createRandom(seed: number): () => number {
  let state = (Number.isFinite(seed) ? Math.trunc(seed) : 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Solid of revolution about +Z from [radius, height] pairs, listed upwards along the outside. */
function turned(
  profile: readonly (readonly [number, number])[],
  segments: number,
  smooth = false,
): BufferGeometry {
  const points: Vector2[] = [];
  profile.forEach(([radius, height], i) => {
    points.push(new Vector2(radius, height));
    // A doubled point gives each side its own normal: a crisp machined edge.
    if (!smooth && i > 0 && i < profile.length - 1) points.push(new Vector2(radius, height));
  });
  return new LatheGeometry(points, segments).rotateX(Math.PI / 2);
}

/** Merges rigidly placed primitives into one geometry with seeded wear baked in vertex colours. */
class SurfaceBuilder {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];
  private readonly random: () => number;
  private readonly datum: number;
  private readonly grain: number;

  /** `datum` is the world height of the local origin, so ground soiling stays near the ground. */
  constructor(random: () => number, datum = 0) {
    this.random = random;
    this.datum = datum;
    this.grain = Math.floor(random() * 0x7fffffff);
  }

  add(geometry: BufferGeometry, hex: number, at: Triple = ORIGIN, turn: Triple = UPRIGHT): void {
    const points = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const base = this.position.length / 3;
    const tone = 0.95 + this.random() * 0.07;
    TINT.set(hex);
    MATRIX.makeRotationFromEuler(EULER.set(turn[0], turn[1], turn[2])).setPosition(at[0], at[1], at[2]);
    for (let i = 0; i < points.count; i += 1) {
      POINT.fromBufferAttribute(points, i).applyMatrix4(MATRIX);
      const shade = tone * this.wear(POINT);
      this.position.push(POINT.x, POINT.y, POINT.z);
      this.color.push(TINT.r * shade, TINT.g * shade * 0.995, TINT.b * shade * 0.985);
      POINT.fromBufferAttribute(normals, i).transformDirection(MATRIX);
      this.normal.push(POINT.x, POINT.y, POINT.z);
    }
    const source = geometry.index;
    const count = source ? source.count : points.count;
    for (let i = 0; i < count; i += 3) {
      const a = base + (source ? source.getX(i) : i);
      const b = base + (source ? source.getX(i + 1) : i + 1);
      const c = base + (source ? source.getX(i + 2) : i + 2);
      if (this.hasArea(a, b, c)) this.index.push(a, b, c);
    }
    geometry.dispose();
  }

  /** Chamfered cylinder rising `height` from `at` along the turned +Z axis. */
  drum(
    at: Triple,
    radius: number,
    height: number,
    hex: number,
    turn: Triple = UPRIGHT,
    segments = 12,
  ): void {
    const cut = Math.min(0.003, radius * 0.2, height * 0.25);
    this.add(
      turned(
        [
          [0, 0],
          [radius - cut, 0],
          [radius, cut],
          [radius, height - cut],
          [radius - cut, height],
          [0, height],
        ],
        segments,
      ),
      hex,
      at,
      turn,
    );
  }

  /** Chamfered box centred on `at`. */
  box(at: Triple, [width, depth, height]: Triple, hex: number, turn: Triple = UPRIGHT): void {
    const bevel = Math.min(0.003, Math.min(width, depth, height) * 0.25);
    const x = width / 2 - bevel;
    const y = depth / 2 - bevel;
    const outline = new Shape();
    outline.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y);
    this.add(
      new ExtrudeGeometry(outline, {
        depth: height - bevel * 2,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 1,
      }).translate(0, 0, bevel - height / 2),
      hex,
      at,
      turn,
    );
  }

  /** Round bar between two points. */
  strut(from: Triple, to: Triple, radius: number, hex: number, segments = 6): void {
    DIRECTION.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const length = DIRECTION.length();
    const bar = new CylinderGeometry(radius, radius, length, segments);
    bar.applyQuaternion(TURN.setFromUnitVectors(AXIS_Y, DIRECTION.divideScalar(length)));
    this.add(bar, hex, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]);
  }

  ring(at: Triple, radius: number, thickness: number, hex: number): void {
    this.add(new TorusGeometry(radius, thickness, 6, 36), hex, at);
  }

  /** Smooth pipe through `path`; `corrugation` alternately swells its rings, as on a suction hose. */
  pipe(path: readonly Triple[], radius: number, hex: number, steps: number, corrugation = 0): void {
    const sides = 8;
    const curve = new CatmullRomCurve3(path.map(([x, y, z]) => new Vector3(x, y, z)));
    const tube = new TubeGeometry(curve, steps, radius, sides);
    if (corrugation > 0) {
      const points = tube.getAttribute('position');
      const normals = tube.getAttribute('normal');
      for (let i = 0; i < points.count; i += 1) {
        const swell = Math.floor(i / (sides + 1)) % 2 === 0 ? -corrugation : corrugation;
        POINT.fromBufferAttribute(points, i).addScaledVector(
          DIRECTION.fromBufferAttribute(normals, i),
          swell,
        );
        points.setXYZ(i, POINT.x, POINT.y, POINT.z);
      }
      tube.computeVertexNormals();
    }
    this.add(tube, hex);
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    geometry.setIndex(this.index);
    geometry.computeBoundingSphere();
    return geometry;
  }

  private wear(point: Vector3): number {
    let hash =
      this.grain ^
      Math.imul(Math.round(point.x * 512), 73856093) ^
      Math.imul(Math.round(point.y * 512), 19349663) ^
      Math.imul(Math.round(point.z * 512), 83492791);
    hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
    const grain = ((hash ^ (hash >>> 13)) >>> 0) / 4294967296;
    const soil = MathUtils.clamp(1 - (point.z + this.datum) / 0.3, 0, 1);
    return 1 - grain * 0.06 - soil * 0.2;
  }

  /** Rejects the slivers left by lathe poles and doubled profile points. */
  private hasArea(a: number, b: number, c: number): boolean {
    POINT.fromArray(this.position, a * 3);
    EDGE_A.fromArray(this.position, b * 3).sub(POINT);
    EDGE_B.fromArray(this.position, c * 3).sub(POINT);
    return EDGE_A.cross(EDGE_B).lengthSq() > 1e-18;
  }
}

interface Kit {
  readonly paint: SurfaceBuilder;
  readonly steel: SurfaceBuilder;
  readonly rubber: SurfaceBuilder;
  readonly glass: SurfaceBuilder;
}

function buildTank({ paint, steel, rubber, glass }: Kit): void {
  const { x, y, radius } = TANK;
  const shell: [number, number][] = [];
  for (let i = 0; i <= 6; i += 1) {
    const a = ((i / 6 - 1) * Math.PI) / 2;
    shell.push([radius * Math.cos(a), 0.4 + 0.1 * Math.sin(a)]);
  }
  for (let i = 0; i <= 6; i += 1) {
    const a = ((i / 6) * Math.PI) / 2;
    shell.push([radius * Math.cos(a), 0.84 + 0.09 * Math.sin(a)]);
  }
  paint.add(turned(shell, 48, true), OFF_WHITE, [x, y, 0]);
  for (const [z, half, hex] of [
    [0.4, 0.008, WARM_WHITE],
    [0.62, 0.006, WARM_WHITE],
    [0.715, 0.004, AMBER],
    [0.84, 0.008, WARM_WHITE],
  ] as const) {
    paint.add(
      turned(
        [
          [radius - 0.002, z - half - 0.003],
          [radius + 0.005, z - half],
          [radius + 0.005, z + half],
          [radius - 0.002, z + half + 0.003],
        ],
        48,
      ),
      hex,
      [x, y, 0],
    );
  }
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * TAU;
    if (Math.sin(a) < -0.9) continue; // leave the sight tube face clear
    paint.box([x + 0.251 * Math.cos(a), y + 0.251 * Math.sin(a), 0.51], [0.01, 0.012, 0.17], WARM_WHITE, [
      0,
      0,
      a,
    ]);
  }

  // Splayed legs, ring girder, cross bracing and anchored pads.
  const leg = (k: number, z: number): Triple => {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const r = 0.215 + (0.055 * (0.42 - z)) / 0.4;
    return [x + r * Math.cos(a), y + r * Math.sin(a), z];
  };
  paint.ring([x, y, 0.3], 0.2315, 0.011, WARM_WHITE);
  for (let k = 0; k < 4; k += 1) {
    const [fx, fy] = leg(k, 0.02);
    paint.strut(leg(k, 0.015), leg(k, 0.42), 0.017, OFF_WHITE, 10);
    steel.box([fx, fy, 0.01], [0.075, 0.075, 0.02], WORN);
    for (const s of [-1, 1])
      steel.strut(
        [fx + s * 0.027, fy - s * 0.027, 0.018],
        [fx + s * 0.027, fy - s * 0.027, 0.031],
        0.006,
        STEEL,
      );
    steel.strut(leg(k, 0.07), leg(k + 1, 0.28), 0.0045, STEEL);
    steel.strut(leg(k, 0.28), leg(k + 1, 0.07), 0.0045, STEEL);
  }

  // Manway, hand wheel, relief vent and guard rail.
  paint.drum([x, y, 0.9], 0.075, 0.045, WARM_WHITE, UPRIGHT, 24);
  steel.drum([x, y, 0.944], 0.06, 0.016, STEEL, UPRIGHT, 24);
  steel.strut([x, y, 0.955], [x, y, 0.985], 0.006, WORN);
  rubber.ring([x, y, 0.983], 0.028, 0.004, GRAPHITE);
  steel.drum([x - 0.11, y + 0.06, 0.9], 0.012, 0.09, STEEL);
  paint.drum([x - 0.11, y + 0.06, 0.985], 0.022, 0.018, AMBER);
  steel.ring([x, y, 1.02], 0.195, 0.0045, STEEL);
  steel.ring([x, y, 0.965], 0.195, 0.0035, STEEL);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU + 0.2;
    const px = x + 0.195 * Math.cos(a);
    const py = y + 0.195 * Math.sin(a);
    steel.strut([px, py, 0.885], [px, py, 1.02], 0.004, STEEL);
  }

  // Flooded sight tube: graduated plate, glands and guard rods. The graduation is purely mechanical.
  paint.box([SIGHT.x, -0.112, 0.63], [0.066, 0.008, 0.33], OFF_WHITE);
  for (let i = 0; i < 15; i += 1) {
    const width = i % 7 === 0 ? 0.018 : 0.01;
    rubber.box(
      [SIGHT.x + 0.032 - width / 2, -0.1165, 0.48 + (i * 0.3) / 14],
      [width, 0.003, 0.003],
      GRAPHITE,
    );
  }
  for (const z of [0.42, 0.8]) {
    steel.drum([SIGHT.x, SIGHT.y, z], 0.021, 0.04, STEEL);
    steel.strut([SIGHT.x, -0.09, z + 0.02], [SIGHT.x, SIGHT.y, z + 0.02], 0.01, WORN, 8);
  }
  for (const s of [-1, 1])
    steel.strut([SIGHT.x + s * 0.016, -0.149, 0.44], [SIGHT.x + s * 0.016, -0.149, 0.82], 0.0025, STEEL);
  glass.strut([SIGHT.x, SIGHT.y, 0.45], [SIGHT.x, SIGHT.y, 0.81], 0.012, OFF_WHITE, 16);

  // Fixed head bracket and rubber bumpers of the hanging ladder.
  for (const s of [-1, 1]) {
    steel.strut(
      [0.04, LADDER.y + s * 0.034, 0.86],
      [LADDER.x, LADDER.y + s * 0.034, LADDER.z],
      0.006,
      WORN,
    );
    rubber.strut(
      [0.07, LADDER.y + s * 0.026, 0.5],
      [0.142, LADDER.y + s * 0.026, 0.5],
      0.007,
      GRAPHITE,
      8,
    );
  }
  steel.strut(
    [LADDER.x, LADDER.y - 0.038, LADDER.z],
    [LADDER.x, LADDER.y + 0.038, LADDER.z],
    0.007,
    STEEL,
    8,
  );
}

function buildPump({ paint, steel, rubber }: Kit): void {
  for (const s of [-1, 1]) {
    const side = PUMP_Y + s * 0.055;
    paint.box([0.095, side, 0.015], [0.39, 0.022, 0.03], WARM_WHITE);
    for (const foot of [0.1, 0.24])
      paint.strut([foot, side, 0.028], [PIVOT.x, PUMP_Y + s * 0.032, PIVOT.z], 0.01, OFF_WHITE, 8);
    steel.drum([PIVOT.x, PUMP_Y + s * 0.032 - 0.01, PIVOT.z], 0.022, 0.02, WORN, TO_BACK);
    // Thin amber guard along the crank sweep, on the walkway side only.
    if (s < 0)
      for (const post of [-0.07, 0.11]) paint.strut([post, -0.395, 0], [post, -0.395, 0.13], 0.004, AMBER);
  }
  for (const z of [0.07, 0.127]) paint.strut([-0.07, -0.395, z], [0.11, -0.395, z], 0.004, AMBER);
  for (const tie of [-0.08, 0.1, 0.27]) paint.box([tie, PUMP_Y, 0.012], [0.02, 0.1, 0.02], WARM_WHITE);
  steel.drum([PIVOT.x, PUMP_Y - 0.046, PIVOT.z], 0.012, 0.092, STEEL, TO_BACK);
  rubber.box([CRANK.x, PUMP_Y, 0.045], [0.1, 0.06, 0.03], GRAPHITE);
  paint.box([CRANK.x, PUMP_Y, 0.135], [0.09, 0.05, 0.15], OFF_WHITE);
  rubber.box([-0.07, PUMP_Y, 0.035], [0.05, 0.06, 0.03], GRAPHITE);
  rubber.drum([-0.1, PUMP_Y, LINE_Z], 0.029, 0.062, GRAPHITE, TO_RIGHT, 16);
  steel.drum([-0.112, PUMP_Y, LINE_Z], 0.026, 0.014, WORN, TO_RIGHT, 16);
  for (let i = 0; i < 3; i += 1)
    rubber.drum([-0.088 + i * 0.014, PUMP_Y, LINE_Z], 0.033, 0.004, GRAPHITE, TO_RIGHT, 16);
}

function buildPlumbing({ paint, steel, rubber }: Kit): void {
  // Wellhead, then the intake (through the suction check) and the delivery line to the tank.
  steel.drum([WELL_X, PUMP_Y, 0], 0.042, 0.015, WORN, UPRIGHT, 16);
  paint.drum([WELL_X, PUMP_Y, 0.014], 0.025, 0.108, OFF_WHITE, UPRIGHT, 16);
  steel.drum([WELL_X, PUMP_Y, 0.12], 0.016, 0.03, STEEL);
  steel.drum([SUCTION_X, -0.09, 0], 0.028, 0.014, WORN);
  steel.pipe(
    [
      [SUCTION_X, -0.09, 0.012],
      [SUCTION_X, -0.09, 0.045],
      [SUCTION_X, -0.11, 0.072],
      [SUCTION_X, -0.15, LINE_Z],
      [SUCTION_X, -0.27, LINE_Z],
      [0.425, -0.302, LINE_Z],
      [0.39, PUMP_Y, LINE_Z],
      [WELL_X, PUMP_Y, LINE_Z],
    ],
    0.014,
    STEEL,
    28,
  );
  steel.pipe(
    [
      [WELL_X, PUMP_Y, LINE_Z],
      [WELL_X, -0.1, LINE_Z],
      [WELL_X, 0.09, LINE_Z],
      [0.322, 0.135, LINE_Z],
      [0.28, 0.15, LINE_Z],
      [0, 0.15, LINE_Z],
      [-0.13, 0.15, 0.08],
      [-0.168, 0.15, 0.11],
      [TANK.x, 0.15, 0.16],
      [TANK.x, 0.15, 0.32],
    ],
    0.014,
    STEEL,
    48,
  );
  steel.drum([WELL_X, 0.02, LINE_Z], 0.024, 0.016, WORN, TO_BACK);
  steel.drum([0.1, 0.15, LINE_Z], 0.024, 0.016, WORN, TO_RIGHT);
  steel.drum([TANK.x, 0.15, 0.24], 0.026, 0.016, WORN);
  for (const x of [WELL_X, SUCTION_X]) {
    steel.drum([x, -0.22, LINE_Z], 0.025, 0.06, WORN, TO_BACK);
    steel.drum([x, -0.23, LINE_Z], 0.033, 0.01, STEEL, TO_BACK);
    steel.drum([x, -0.16, LINE_Z], 0.033, 0.01, STEEL, TO_BACK);
    paint.drum([x, CHECK.y, 0.09], 0.016, 0.024, OFF_WHITE);
    steel.strut([x, CHECK.y, CHECK.z], [x + 0.046, CHECK.y, CHECK.z], 0.005, STEEL);
  }

  // Corrugated transfer hose from the tank nozzle to the cam-lock coupling on the lane side.
  const nozzle = (r: number): Triple => [TANK.x + r * 0.766, TANK.y + r * 0.643, 0.5];
  steel.strut(nozzle(0.235), nozzle(0.285), 0.025, WORN, 14);
  steel.strut(nozzle(0.258), nozzle(0.268), 0.035, STEEL, 14);
  rubber.pipe(
    [
      nozzle(0.24),
      nozzle(0.33),
      [0.155, 0.405, 0.465],
      [0.22, 0.42, 0.36],
      [0.245, 0.39, 0.24],
      [0.27, 0.345, 0.18],
      [0.32, 0.33, 0.175],
    ],
    0.0165,
    GRAPHITE,
    72,
    0.0022,
  );
  rubber.box([0.34, 0.33, 0.01], [0.1, 0.1, 0.02], GRAPHITE);
  paint.box([0.34, 0.33, 0.086], [0.085, 0.085, 0.135], OFF_WHITE);
  steel.drum([0.312, 0.33, 0.175], 0.023, 0.064, STEEL, TO_RIGHT);
  steel.drum([0.375, 0.33, 0.175], 0.034, 0.01, WORN, TO_RIGHT, 16);
  steel.drum([0.385, 0.33, 0.175], 0.027, 0.04, STEEL, TO_RIGHT, 16);
  paint.drum([0.396, 0.33, 0.175], 0.029, 0.007, AMBER, TO_RIGHT, 16);
  rubber.drum([0.425, 0.33, 0.175], 0.024, 0.015, GRAPHITE, TO_RIGHT, 16);
  for (const s of [-1, 1])
    steel.box([0.402, 0.33 + s * 0.033, 0.175], [0.042, 0.007, 0.011], WORN, [0, 0, s * 0.12]);
}

function buildSamplerAndLamp({ paint, steel, rubber, glass }: Kit, lens: SurfaceBuilder): void {
  const { x, y, window: z, hinge } = SAMPLER;
  rubber.box([x, y, 0.0125], [0.155, 0.115, 0.025], GRAPHITE);
  paint.box([x, y, 0.1375], [0.17, 0.13, 0.226], OFF_WHITE);
  paint.box([x, y, 0.256], [0.185, 0.145, 0.013], WARM_WHITE);
  for (let i = 0; i < 5; i += 1)
    rubber.box([x + 0.086, y, 0.08 + i * 0.02], [0.006, 0.08, 0.008], GRAPHITE, [0, 0.35, 0]);
  steel.add(
    turned(
      [
        [0.038, 0],
        [0.048, 0],
        [0.048, 0.018],
        [0.038, 0.018],
        [0.038, 0],
      ],
      24,
    ),
    STEEL,
    [x, -0.394, z],
    TO_FRONT,
  );
  paint.drum([x, -0.394, z], 0.0375, 0.004, OFF_WHITE, TO_FRONT, 24);
  glass.drum([x, -0.404, z], 0.0378, 0.005, OFF_WHITE, TO_FRONT, 24);
  steel.drum([x, -0.394, hinge], 0.008, 0.032, WORN, TO_FRONT);
  steel.pipe(
    [
      [-0.31, -0.3, 0.25],
      [-0.31, -0.3, 0.33],
      [-0.3, -0.2, 0.42],
      [-0.275, -0.06, 0.43],
    ],
    0.007,
    STEEL,
    20,
  );

  steel.drum([LAMP.x, LAMP.y, 0], 0.03, 0.02, WORN);
  paint.strut([LAMP.x, LAMP.y, 0.015], [LAMP.x, LAMP.y, 0.55], 0.008, OFF_WHITE, 10);
  for (const band of [0.3, 0.335]) paint.drum([LAMP.x, LAMP.y, band], 0.0095, 0.014, AMBER);
  rubber.drum([LAMP.x, LAMP.y, 0.54], 0.019, 0.017, GRAPHITE);
  lens.drum([LAMP.x, LAMP.y, 0.556], 0.014, 0.031, OFF_WHITE, UPRIGHT, 16);
  rubber.drum([LAMP.x, LAMP.y, 0.586], 0.022, 0.012, GRAPHITE);
  for (let i = 0; i < 4; i += 1) {
    const gx = LAMP.x + 0.0175 * Math.cos((i * Math.PI) / 2);
    const gy = LAMP.y + 0.0175 * Math.sin((i * Math.PI) / 2);
    steel.strut([gx, gy, 0.55], [gx, gy, 0.59], 0.0016, STEEL);
  }
}

/** Walking beam about its pivot: +X to the horsehead, tail pin at (-TAIL, 0, 0). */
function buildBeam(beam: SurfaceBuilder): void {
  beam.box([-0.02, 0, 0], [0.3, 0.02, 0.036], OFF_WHITE);
  for (const s of [-1, 1]) beam.box([-0.02, 0, s * 0.018], [0.3, 0.034, 0.006], WARM_WHITE);
  for (const x of [-0.1, -0.05, 0.05, 0.09]) beam.box([x, 0, 0], [0.006, 0.03, 0.032], WARM_WHITE);
  const radius = HEAD - 0.005;
  const outline = new Shape();
  outline.moveTo(0.118, -0.024).lineTo(radius * Math.cos(-0.42), radius * Math.sin(-0.42));
  outline.absarc(0, 0, radius, -0.42, 0.38, false).lineTo(0.118, 0.024);
  beam.add(
    new ExtrudeGeometry(outline, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 1,
      curveSegments: 14,
    }).translate(0, 0, -0.013),
    OFF_WHITE,
    ORIGIN,
    TO_FRONT,
  );
  for (const s of [-1, 1]) beam.box([0.137, s * 0.0155, 0], [0.01, 0.002, 0.08], AMBER);
  beam.drum([-TAIL, -0.058, 0], 0.008, 0.116, WARM_WHITE, TO_BACK);
}

/** Twin cranks about their shaft: wrist pins at (THROW, ±, 0), balance weights beyond them. */
function buildCrank(crank: SurfaceBuilder): void {
  crank.drum([0, -0.0435, 0], 0.014, 0.087, STEEL, TO_BACK);
  for (const s of [-1, 1]) {
    crank.box([0.0275, s * 0.036, 0], [0.095, 0.014, 0.03], WORN);
    crank.box([0.058, s * 0.036, 0], [0.036, 0.016, 0.062], GRAPHITE);
    crank.box([0.0755, s * 0.036, 0], [0.004, 0.0165, 0.05], AMBER);
    crank.drum([THROW, s * 0.043, 0], 0.007, 0.014, STEEL, s > 0 ? TO_BACK : TO_FRONT);
  }
}

/** Ladder and safety cage hanging from their head bar at the local origin. */
function buildCage(cage: SurfaceBuilder): void {
  const reach = Math.PI - Math.asin(0.52); // hoop ends land exactly on the two rails
  const centre = -0.05 * Math.cos(reach);
  for (const s of [-1, 1]) cage.strut([0, s * 0.026, -0.79], [0, s * 0.026, 0.04], 0.005, OFF_WHITE, 8);
  for (let i = 0; i < 22; i += 1)
    cage.strut([0, -0.026, -0.775 + i * 0.036], [0, 0.026, -0.775 + i * 0.036], 0.003, STEEL);
  for (let i = 0; i < 7; i += 1) {
    cage.add(
      new TorusGeometry(0.05, 0.0032, 5, 18, reach * 2),
      i % 6 === 0 ? AMBER : WARM_WHITE,
      [centre, 0, -0.01 - i * 0.088],
      [0, 0, -reach],
    );
  }
  for (let i = -2; i <= 2; i += 1) {
    const x = centre + 0.05 * Math.cos(i * 0.9);
    const y = 0.05 * Math.sin(i * 0.9);
    cage.strut([x, y, -0.54], [x, y, -0.01], 0.0028, WARM_WHITE);
  }
}

export function createSupplySilo(seed: number): SupplySilo {
  const random = createRandom(seed);
  const startPhase = random() * CYCLE;
  const group = new Group();
  group.name = 'supply-silo';

  const paint = new MeshStandardMaterial({ vertexColors: true, metalness: 0.28, roughness: 0.44 });
  const steel = new MeshStandardMaterial({ vertexColors: true, metalness: 0.78, roughness: 0.36 });
  const rubber = new MeshStandardMaterial({ vertexColors: true, metalness: 0.12, roughness: 0.82 });
  const glass = new MeshStandardMaterial({
    color: 0x8fbcc0,
    metalness: 0,
    roughness: 0.08,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const lens = new MeshStandardMaterial({
    color: 0x7a4310,
    emissive: 0xffa53a,
    emissiveIntensity: STANDBY_GLOW,
    roughness: 0.3,
  });
  const materials = [paint, steel, rubber, glass, lens];

  const parts: Mesh[] = [];
  const own = <T extends Mesh>(name: string, mesh: T, casts = false): T => {
    mesh.name = `supply-silo:${name}`;
    mesh.castShadow = casts;
    mesh.receiveShadow = mesh.material !== glass && mesh.material !== lens;
    parts.push(mesh);
    group.add(mesh);
    return mesh;
  };
  const fixed = (
    name: string,
    builder: SurfaceBuilder,
    material: MeshStandardMaterial,
    casts = false,
  ): void => {
    own(name, new Mesh(builder.build(), material), casts).matrixAutoUpdate = false;
  };
  const instanced = (
    name: string,
    builder: SurfaceBuilder,
    material: MeshStandardMaterial,
    count: number,
  ): InstancedMesh => {
    const mesh = own(name, new InstancedMesh(builder.build(), material, count));
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Fixed conservative envelope: instances move, so a lazily cached sphere would go stale.
    mesh.boundingSphere = new Sphere(new Vector3(0, 0, 0.5), 0.9);
    return mesh;
  };

  const kit: Kit = {
    paint: new SurfaceBuilder(random),
    steel: new SurfaceBuilder(random),
    rubber: new SurfaceBuilder(random),
    glass: new SurfaceBuilder(random),
  };
  const lensBuilder = new SurfaceBuilder(random);
  buildTank(kit);
  buildPump(kit);
  buildPlumbing(kit);
  buildSamplerAndLamp(kit, lensBuilder);
  fixed('painted', kit.paint, paint, true);
  fixed('steel', kit.steel, steel, true);
  fixed('graphite', kit.rubber, rubber);
  fixed('glass', kit.glass, glass);
  fixed('lane-lamp', lensBuilder, lens);

  const beamBuilder = new SurfaceBuilder(random, PIVOT.z);
  buildBeam(beamBuilder);
  const beam = own('beam', new Mesh(beamBuilder.build(), paint), true);
  beam.position.set(PIVOT.x, PUMP_Y, PIVOT.z);
  const crankBuilder = new SurfaceBuilder(random, CRANK.z);
  buildCrank(crankBuilder);
  const crank = own('crank', new Mesh(crankBuilder.build(), steel));
  crank.position.set(CRANK.x, PUMP_Y, CRANK.z);
  const cageBuilder = new SurfaceBuilder(random, LADDER.z);
  buildCage(cageBuilder);
  const cage = own('ladder-cage', new Mesh(cageBuilder.build(), paint), true);
  cage.position.set(LADDER.x, LADDER.y, LADDER.z);

  const linkBuilder = new SurfaceBuilder(random, 1);
  linkBuilder.add(new CylinderGeometry(1, 1, 1, 16), 0xffffff);
  const linkColors = [WORN, WORN, GRAPHITE, STEEL, WORN, STEEL, STEEL, AMBER, AMBER, WORN, STEEL];
  const links = instanced('links', linkBuilder, steel, linkColors.length);
  linkColors.forEach((hex, i) => links.setColorAt(i, TINT.set(hex)));
  const beadBuilder = new SurfaceBuilder(random, 1);
  beadBuilder.add(new SphereGeometry(0.006, 8, 6), AMBER);
  const beads = instanced('flow-beads', beadBuilder, paint, BEADS);

  const link = (
    slot: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    radius: number,
  ): void => {
    DIRECTION.set(bx - ax, by - ay, bz - az);
    const length = DIRECTION.length();
    TURN.setFromUnitVectors(AXIS_Y, DIRECTION.divideScalar(length));
    MATRIX.compose(
      POINT.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2),
      TURN,
      SCALE.set(radius, length, radius),
    );
    links.setMatrixAt(slot, MATRIX);
  };
  const check = (armSlot: number, weightSlot: number, pipeX: number, flow: number): void => {
    const lift = CHECK.closed + CHECK.travel * (1 - Math.exp(-CHECK.gain * Math.max(0, flow)));
    const x = pipeX + CHECK.side;
    const y = CHECK.y - CHECK.arm * Math.cos(lift);
    const z = CHECK.z + CHECK.arm * Math.sin(lift);
    link(armSlot, x, CHECK.y, CHECK.z, x, y, z, 0.0035);
    link(weightSlot, x - 0.006, y, z, x + 0.006, y, z, 0.012);
  };

  let disposed = false;
  let started = false;
  let last = Number.NaN;
  let phase = 0; // crank travel since park, modulo CYCLE while running
  let speed = 0; // crank rad/s
  let parked = true;
  let parkAt = -1; // phase of the chosen stop, or -1 while none is chosen
  let clock = random() * CLOCK_PERIOD;

  /** Closed-form motion: any subdivision of `dt` under a constant target yields the same state. */
  const advance = (dt: number, target: number): void => {
    clock = (clock + dt) % CLOCK_PERIOD;
    if (target > 0) {
      const cruise = target * FULL_SPEED;
      const decay = Math.exp(-dt / SPOOL);
      phase = (phase + cruise * dt + (speed - cruise) * SPOOL * (1 - decay)) % CYCLE;
      speed = cruise + (speed - cruise) * decay;
      parked = false;
      parkAt = -1;
    } else if (!parked) {
      // First dead centre far enough ahead that critical damping can never turn the crank backwards.
      if (parkAt < 0) parkAt = TAU * Math.ceil((phase + speed / PARK_RATE) / TAU);
      const gap = parkAt - phase;
      const slope = PARK_RATE * gap - speed;
      const decay = Math.exp(-PARK_RATE * dt);
      const left = (gap + slope * dt) * decay;
      speed = (speed + PARK_RATE * slope * dt) * decay;
      phase = parkAt - left;
      if (left < 1e-4 && speed < 1e-4) park(parkAt % CYCLE);
    }
  };
  const park = (at: number): void => {
    phase = at;
    speed = 0;
    parked = true;
    parkAt = -1;
  };

  const pose = (): void => {
    const angle = PARK_ANGLE + phase;
    const pinX = CRANK.x + THROW * Math.cos(angle);
    const pinZ = CRANK.z + THROW * Math.sin(angle);
    const dx = pinX - PIVOT.x;
    const dz = pinZ - PIVOT.z;
    const tilt = solveBeam(dx, dz, PITMAN);
    const ux = Math.cos(tilt);
    const uz = Math.sin(tilt);
    const tailX = PIVOT.x - TAIL * ux;
    const tailZ = PIVOT.z - TAIL * uz;
    crank.rotation.y = -angle;
    beam.rotation.y = -tilt;
    link(SUPPLY_LINK.pitmanNear, pinX, PUMP_Y - 0.05, pinZ, tailX, PUMP_Y - 0.05, tailZ, 0.005);
    link(SUPPLY_LINK.pitmanFar, pinX, PUMP_Y + 0.05, pinZ, tailX, PUMP_Y + 0.05, tailZ, 0.005);

    // The bridle unrolls from the horsehead arc, so the polished rod stays plumb.
    const carrier = CARRIER_Z + HEAD * tilt;
    link(SUPPLY_LINK.bridle, WELL_X, PUMP_Y, carrier, WELL_X, PUMP_Y, PIVOT.z, 0.0022);
    link(SUPPLY_LINK.polishedRod, WELL_X, PUMP_Y, carrier - ROD_LENGTH, WELL_X, PUMP_Y, carrier, 0.0045);
    link(SUPPLY_LINK.carrier, WELL_X, PUMP_Y, carrier - 0.006, WELL_X, PUMP_Y, carrier + 0.006, 0.011);

    // d(tilt)/dt of the linkage: the upstroke draws through one check, the downstroke delivers through the other.
    const tiltRate =
      (speed * THROW * (Math.sin(angle) * (dx + TAIL * ux) - Math.cos(angle) * (dz + TAIL * uz))) /
      (TAIL * (dz * ux - dx * uz));
    check(SUPPLY_LINK.suctionArm, SUPPLY_LINK.suctionWeight, SUCTION_X, tiltRate);
    check(SUPPLY_LINK.dischargeArm, SUPPLY_LINK.dischargeWeight, WELL_X, -tiltRate);

    // The sample cover swings aside for most of the third stroke of each cycle.
    const sampling = (phase % CYCLE) / TAU - 2;
    const open =
      1.75 * MathUtils.smoothstep(sampling, 0, 0.25) * (1 - MathUtils.smoothstep(sampling, 0.75, 1));
    const coverX = SAMPLER.x + SAMPLER.swing * Math.sin(open);
    const coverZ = SAMPLER.hinge - SAMPLER.swing * Math.cos(open);
    link(SUPPLY_LINK.shutterArm, SAMPLER.x, -0.4235, SAMPLER.hinge, coverX, -0.4235, coverZ, 0.004);
    link(SUPPLY_LINK.shutter, coverX, -0.416, coverZ, coverX, -0.421, coverZ, 0.042);
    links.instanceMatrix.needsUpdate = true;

    // Beads pulse up one pitch per stroke and wrap out of sight, inside the end glands.
    const pulse = (phase - Math.sin(phase)) / TAU;
    for (let i = 0; i < BEADS; i += 1) {
      const travel = ((i + pulse) / BEADS) % 1;
      beads.setMatrixAt(
        i,
        MATRIX.makeTranslation(SIGHT.x, SIGHT.y, MathUtils.lerp(SIGHT.low, SIGHT.high, travel)),
      );
    }
    beads.instanceMatrix.needsUpdate = true;

    const level = Math.min(1, speed / FULL_SPEED);
    const beat = (clock / CLOCK_PERIOD) * TAU;
    cage.rotation.x = level * (0.011 * Math.sin(beat * 9) + 0.004 * Math.sin(beat * 14));
    cage.rotation.y = level * 0.002 * Math.sin(beat * 11);
    lens.emissiveIntensity = STANDBY_GLOW + level * (0.55 + 0.2 * Math.sin(beat * 16));
  };
  pose();

  return {
    group,
    tick(seconds, activity, reduced) {
      if (disposed) return;
      const target = Number.isFinite(activity) ? MathUtils.clamp(activity, 0, 1) : 0;
      let dt = 0;
      if (Number.isFinite(seconds)) {
        // Rewinding holds the pose and adopts the new origin; long gaps are bounded.
        if (Number.isFinite(last)) dt = MathUtils.clamp(seconds - last, 0, MAX_STEP);
        last = seconds;
      }
      if (reduced) {
        started = true;
        park(0);
        pose();
        lens.emissiveIntensity = STANDBY_GLOW + target * 0.55;
        return;
      }
      if (!started) {
        // A station first seen at work is already in mid-stroke, out of step with its neighbours.
        started = true;
        if (target > 0) {
          phase = startPhase;
          speed = target * FULL_SPEED;
        }
      }
      advance(dt, target);
      pose();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const part of parts) {
        part.geometry.dispose();
        if (part instanceof InstancedMesh) part.dispose();
      }
      for (const material of materials) material.dispose();
      group.remove(...parts);
    },
  };
}
