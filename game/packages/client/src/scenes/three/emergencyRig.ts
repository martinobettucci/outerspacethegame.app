/** @spec docs/BACKLOG.md#O1-34 | docs/ANIMATION.md §1–3/5.3 | docs/DESIGN_SYSTEM_APP.md §14.48 | docs/MANUAL_PLAN.md §10.26 */
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  EdgesGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OctahedronGeometry,
  Quaternion,
  Sphere,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Material } from 'three';

/**
 * Emergency marker for a destructible building: crews, workshop trucks, hoist,
 * welding, extinguisher robot and hazard perimeter.
 *
 * Origin: tile centre on a Y-up surface. Everything stays inside |x|,|z| <= .47
 * and y <= .55, and outside the building volume (|x|,|z| < .33).
 * See Recovery.md for the layout and the performance budget.
 */
export type EmergencyStage = 'fire' | 'ruin' | 'repair' | 'idle';

export interface EmergencyRig {
  readonly root: Group;
  /** Poses the rig as a pure function of its arguments and the seed. */
  readonly tick: (
    seconds: number,
    intensity: number,
    stage: EmergencyStage,
    reduced: boolean,
  ) => void;
  /** Releases GPU resources and detaches the root. Safe to call repeatedly. */
  readonly dispose: () => void;
}

// ---------------------------------------------------------------------------
// Layout. Each crew works in a lane between the building wall and the tile edge.
// ---------------------------------------------------------------------------

const WALL = 0.33;
/** Distance from the wall to the centreline shared by trucks and robot. */
const LANE = 0.085;
const TRUCK_CENTRE = -0.34;
const PERIMETER = 0.45;

const PIVOT_ALONG = 0.01;
const PIVOT_HEIGHT = 0.1;
const BOOM_REACH = 0.352;
const BOOM_WORK_ANGLE = 0.84;
const BOOM_STOWED_ANGLE = 0.16;
const BOOM_STOWED_STRETCH = 0.5;

const SHOULDER_HEIGHT = 0.06;
const ARM_REACH = 0.062;
/** Keeps boot soles above ground while a worker leans. */
const SOLE_LIFT = 0.0006;

const SPARKS_PER_TEAM = 28;
const SPARK_GRAVITY = 0.9;
const SPARK_FLOOR = 0.004;
const NOMINAL_WELD_HEIGHT = 0.096;
const WELD_CORE_RADIUS = 0.0065;

const DROPLETS = 40;
const JET_ARC = 0.02;
const TURRET_OFFSET = 0.022;
const TURRET_HEIGHT = 0.07;
const NOZZLE_REACH = 0.055;

const PAINT = {
  suit: 0x35d6e6,
  suitDark: 0x147a8a,
  truck: 0x2a8fa3,
  glass: 0x0b2a33,
  dark: 0x1c2b33,
  steel: 0x7f97a3,
  white: 0xe6f7fa,
  amber: 0xe39a32,
  hazard: 0xe8702a,
  lamp: 0xd08a2e,
  arc: 0xdff6ff,
  sparkHot: 0xffe2a6,
  sparkCool: 0xf0a040,
  foam: 0xc8f2fb,
  hologram: 0x4fe3ff,
} as const;

const X_AXIS = new Vector3(1, 0, 0);
const TILE_SPHERE = new Sphere(new Vector3(0, 0.275, 0), 0.73);

type Axis = 'x' | 'y' | 'z';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const unit = (value: number): number =>
  Number.isNaN(value) ? 0 : Math.min(1, Math.max(0, value));

const fract = (value: number): number => value - Math.floor(value);

/** Mulberry32: compact, reproducible, and independent of Math.random. */
function createRandom(seed: number): () => number {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** The marker must never steal a click aimed at the building or the tile. */
const ignoreRay = (): void => undefined;

/** Merges primitives into one non-indexed geometry with vertex colours. */
class PaintedGeometry {
  /** Transform applied to every part added from now on. */
  readonly frame = new Matrix4();

  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colors: number[] = [];

  box(
    sx: number, sy: number, sz: number,
    x: number, y: number, z: number,
    paint: number,
  ): this {
    return this.add(
      new BoxGeometry(sx, sy, sz),
      new Matrix4().makeTranslation(x, y, z),
      paint,
    );
  }

  tube(
    top: number, bottom: number, length: number, segments: number,
    x: number, y: number, z: number,
    axis: Axis,
    paint: number,
  ): this {
    const local = new Matrix4();
    if (axis === 'x') local.makeRotationZ(-Math.PI / 2);
    if (axis === 'z') local.makeRotationX(Math.PI / 2);
    local.setPosition(x, y, z);
    return this.add(new CylinderGeometry(top, bottom, length, segments), local, paint);
  }

  /** A rectangular bar running between two points. */
  beam(from: Vector3, to: Vector3, height: number, depth: number, paint: number): this {
    const direction = new Vector3().subVectors(to, from);
    const length = direction.length();
    const local = new Matrix4().compose(
      new Vector3().addVectors(from, to).multiplyScalar(0.5),
      new Quaternion().setFromUnitVectors(X_AXIS, direction.normalize()),
      new Vector3(1, 1, 1),
    );
    return this.add(new BoxGeometry(length, height, depth), local, paint);
  }

  /** Takes ownership of `source`, which is disposed once copied. */
  add(source: BufferGeometry, local: Matrix4, paint: number): this {
    const flat = source.index === null ? source : source.toNonIndexed();
    const position = flat.getAttribute('position');
    const normal = flat.getAttribute('normal');
    const transform = new Matrix4().multiplyMatrices(this.frame, local);
    const normalTransform = new Matrix3().getNormalMatrix(transform);
    const color = new Color(paint);
    const vector = new Vector3();
    for (let index = 0; index < position.count; index += 1) {
      vector.fromBufferAttribute(position, index).applyMatrix4(transform);
      this.positions.push(vector.x, vector.y, vector.z);
      vector.fromBufferAttribute(normal, index).applyMatrix3(normalTransform).normalize();
      this.normals.push(vector.x, vector.y, vector.z);
      this.colors.push(color.r, color.g, color.b);
    }
    if (flat !== source) flat.dispose();
    source.dispose();
    return this;
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// ---------------------------------------------------------------------------
// Teams
// ---------------------------------------------------------------------------

interface Team {
  /**
   * Local frame: +x runs from the corner toward the middle of the side, y is up,
   * z = 0 is the truck centreline.
   */
  readonly matrix: Matrix4;
  /** Sign of local z that points at the building. */
  readonly wall: 1 | -1;
  readonly slot: 0 | 1;
  readonly boomPhase: number;
  readonly swayPhase: number;
  /** Torch tip in team space, refreshed with the welder's pose. */
  readonly weld: Vector3;
}

interface Worker {
  readonly index: number;
  readonly team: Team;
  readonly role: 'welder' | 'signaller';
  readonly along: number;
  readonly lateral: number;
  readonly facing: number;
  readonly phase: number;
}

interface Spark {
  readonly index: number;
  readonly order: number;
  readonly team: Team;
  readonly forward: number;
  readonly lift: number;
  readonly outward: number;
  readonly rate: number;
  readonly offset: number;
}

interface Droplet {
  readonly index: number;
  readonly spreadAlong: number;
  readonly spreadUp: number;
  readonly rate: number;
  readonly offset: number;
}

/** Corners (-x,+z) and (+x,-z): both face a camera placed toward (+x,+y,+z). */
function createTeams(random: () => number): readonly [Team, Team] {
  const create = (slot: 0 | 1): Team => {
    const matrix = slot === 0
      ? new Matrix4().makeTranslation(TRUCK_CENTRE, 0, WALL + LANE)
      : new Matrix4()
          .makeRotationY(-Math.PI / 2)
          .setPosition(WALL + LANE, 0, TRUCK_CENTRE);
    return {
      matrix,
      wall: slot === 0 ? -1 : 1,
      slot,
      boomPhase: random() * Math.PI * 2,
      swayPhase: random() * Math.PI * 2,
      weld: new Vector3(),
    };
  };
  return [create(0), create(1)];
}

function createWorkers(teams: readonly Team[], random: () => number): Worker[] {
  return teams.flatMap((team): Worker[] => {
    const jitter = (): number => (random() - 0.5) * 0.012;
    const first = team.slot * 2;
    return [
      {
        index: first,
        team,
        role: 'welder',
        along: 0.36 + jitter(),
        lateral: team.wall * (LANE - 0.065),
        facing: (-team.wall * Math.PI) / 2,
        phase: random() * Math.PI * 2,
      },
      {
        index: first + 1,
        team,
        role: 'signaller',
        along: 0.135 + jitter(),
        lateral: team.wall * (LANE - 0.075),
        facing: 0,
        phase: random() * Math.PI * 2,
      },
    ];
  });
}

const fallTime = (lift: number, height: number): number =>
  (lift + Math.sqrt(lift * lift + 2 * SPARK_GRAVITY * Math.max(0, height - SPARK_FLOOR))) /
  SPARK_GRAVITY;

function createSparks(teams: readonly Team[], random: () => number): Spark[] {
  const sparks: Spark[] = [];
  for (let order = 0; order < SPARKS_PER_TEAM; order += 1) {
    for (const team of teams) {
      const lift = 0.04 + random() * 0.16;
      sparks.push({
        index: teams.length + sparks.length,
        order,
        team,
        forward: 0.16 + random() * 0.18,
        lift,
        outward: 0.01 + random() * 0.06,
        // Fixed per spark: a rate that varied with the torch height would make
        // the phase jump when multiplied by a large absolute time.
        rate: 1 / fallTime(lift, NOMINAL_WELD_HEIGHT),
        offset: random(),
      });
    }
  }
  return sparks;
}

function createDroplets(random: () => number): Droplet[] {
  return Array.from({ length: DROPLETS }, (_, index) => ({
    index,
    spreadAlong: (random() - 0.5) * 0.06,
    spreadUp: (random() - 0.5) * 0.06,
    rate: 0.8 + random() * 0.4,
    offset: random(),
  }));
}

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------

function buildTrucks(teams: readonly Team[]): BufferGeometry {
  const model = new PaintedGeometry();
  for (const team of teams) {
    model.frame.copy(team.matrix);
    model
      .box(0.196, 0.014, 0.05, 0, 0.026, 0, PAINT.dark)
      // Cab
      .box(0.056, 0.05, 0.066, 0.07, 0.058, 0, PAINT.truck)
      .box(0.004, 0.022, 0.056, 0.0985, 0.066, 0, PAINT.glass)
      .box(0.03, 0.018, 0.0675, 0.074, 0.067, 0, PAINT.glass)
      .box(0.0565, 0.005, 0.0668, 0.07, 0.045, 0, PAINT.white)
      // Workshop body with roller shutters and roof rack
      .box(0.084, 0.052, 0.068, -0.055, 0.059, 0, PAINT.suitDark)
      .box(0.06, 0.003, 0.0695, -0.055, 0.048, 0, PAINT.steel)
      .box(0.06, 0.003, 0.0695, -0.055, 0.058, 0, PAINT.steel)
      .box(0.06, 0.003, 0.0695, -0.055, 0.068, 0, PAINT.steel)
      .box(0.07, 0.004, 0.05, -0.055, 0.087, 0, PAINT.steel)
      // Hoist turntable, post and outriggers
      .tube(0.016, 0.018, 0.012, 10, PIVOT_ALONG, 0.039, 0, 'y', PAINT.steel)
      .box(0.014, 0.06, 0.014, PIVOT_ALONG, 0.07, 0, PAINT.amber)
      .box(0.01, 0.006, 0.08, PIVOT_ALONG, 0.024, 0, PAINT.steel)
      .box(0.012, 0.026, 0.005, PIVOT_ALONG, 0.013, 0.0385, PAINT.amber)
      .box(0.012, 0.026, 0.005, PIVOT_ALONG, 0.013, -0.0385, PAINT.amber)
      // Work-light mast
      .box(0.005, 0.08, 0.005, -0.088, 0.127, 0, PAINT.steel)
      .box(0.006, 0.006, 0.044, -0.088, 0.168, 0, PAINT.dark);
    for (const x of [-0.062, 0.062]) {
      for (const z of [-0.034, 0.034]) {
        model
          .tube(0.019, 0.019, 0.014, 10, x, 0.019, z, 'z', PAINT.dark)
          .tube(0.008, 0.008, 0.0155, 6, x, 0.019, z, 'z', PAINT.white);
      }
    }
  }
  return model.build();
}

function buildLamps(teams: readonly Team[]): BufferGeometry {
  const model = new PaintedGeometry();
  for (const team of teams) {
    model.frame.copy(team.matrix);
    model
      .box(0.006, 0.012, 0.016, -0.0845, 0.168, 0.013, PAINT.lamp)
      .box(0.006, 0.012, 0.016, -0.0845, 0.168, -0.013, PAINT.lamp)
      .box(0.01, 0.006, 0.044, 0.066, 0.086, 0, PAINT.lamp)
      .box(0.003, 0.007, 0.012, 0.1, 0.044, 0.022, PAINT.lamp)
      .box(0.003, 0.007, 0.012, 0.1, 0.044, -0.022, PAINT.lamp);
  }
  return model.build();
}

/** Projection outline: truck bodies plus a bracket at each tile corner. */
function buildOutline(teams: readonly Team[]): BufferGeometry {
  const points: number[] = [];
  const vector = new Vector3();
  const addBox = (
    team: Team,
    sx: number, sy: number, sz: number,
    x: number, y: number,
  ): void => {
    const box = new BoxGeometry(sx, sy, sz);
    const edges = new EdgesGeometry(box);
    const transform = new Matrix4()
      .makeTranslation(x, y, 0)
      .premultiply(team.matrix);
    const position = edges.getAttribute('position');
    for (let index = 0; index < position.count; index += 1) {
      vector.fromBufferAttribute(position, index).applyMatrix4(transform);
      points.push(vector.x, vector.y, vector.z);
    }
    edges.dispose();
    box.dispose();
  };
  for (const team of teams) {
    addBox(team, 0.06, 0.054, 0.07, 0.07, 0.058);
    addBox(team, 0.088, 0.056, 0.072, -0.055, 0.059);
  }
  const outer = 0.462;
  const inner = 0.36;
  const y = 0.003;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      points.push(sx * outer, y, sz * outer, sx * inner, y, sz * outer);
      points.push(sx * outer, y, sz * outer, sx * outer, y, sz * inner);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Feet at the origin, facing +x. */
function buildWorker(): BufferGeometry {
  const model = new PaintedGeometry();
  for (const z of [-0.008, 0.008]) {
    model
      .box(0.02, 0.008, 0.012, 0.002, 0.004, z, PAINT.dark)
      .box(0.012, 0.028, 0.011, 0, 0.022, z, PAINT.suit);
  }
  return model
    .box(0.018, 0.006, 0.028, 0, 0.037, 0, PAINT.dark)
    .box(0.018, 0.026, 0.028, 0, 0.052, 0, PAINT.suit)
    .box(0.0195, 0.004, 0.0295, 0, 0.05, 0, PAINT.white)
    .box(0.01, 0.024, 0.02, -0.014, 0.053, 0, PAINT.suitDark)
    .add(
      new IcosahedronGeometry(0.0105, 1),
      new Matrix4().makeTranslation(0, 0.0755, 0),
      PAINT.suit,
    )
    .box(0.006, 0.008, 0.014, 0.0085, 0.0765, 0, PAINT.glass)
    .box(0.012, 0.003, 0.004, 0, 0.087, 0, PAINT.white)
    .build();
}

/** Both arms and a hand tool; origin between the shoulders, reaching +x. */
function buildArms(): BufferGeometry {
  const model = new PaintedGeometry();
  for (const side of [-1, 1]) {
    model
      .beam(
        new Vector3(0, 0, side * 0.017),
        new Vector3(0.04, 0, side * 0.006),
        0.008, 0.008, PAINT.suit,
      )
      .box(0.007, 0.007, 0.007, 0.041, 0, side * 0.006, PAINT.dark);
  }
  return model
    .tube(0.0025, 0.0025, 0.022, 6, 0.047, 0, 0, 'x', PAINT.steel)
    .box(0.004, 0.004, 0.004, 0.06, 0, 0, PAINT.amber)
    .build();
}

/** Pivot at the origin, telescoping toward +x. */
function buildBoom(): BufferGeometry {
  const model = new PaintedGeometry()
    .box(0.2, 0.014, 0.012, 0.1, 0, 0, PAINT.amber)
    .box(0.17, 0.009, 0.008, 0.275, 0, 0, PAINT.white)
    .box(0.02, 0.018, 0.018, -0.01, 0, 0, PAINT.dark)
    .tube(0.008, 0.008, 0.012, 8, BOOM_REACH, 0, 0, 'z', PAINT.steel);
  for (const x of [0.05, 0.1, 0.15]) {
    model.box(0.012, 0.0145, 0.0125, x, 0, 0, PAINT.dark);
  }
  return model.build();
}

/** Cable, hook and slung beam, hanging from the origin. */
function buildHook(): BufferGeometry {
  const eye = new Vector3(0, -0.143, 0);
  return new PaintedGeometry()
    .box(0.0022, 0.115, 0.0022, 0, -0.0575, 0, PAINT.white)
    .box(0.012, 0.014, 0.01, 0, -0.12, 0, PAINT.amber)
    .add(
      new TorusGeometry(0.008, 0.002, 5, 10, 4.4),
      new Matrix4().makeRotationZ(Math.PI).setPosition(0, -0.135, 0),
      PAINT.steel,
    )
    .beam(eye, new Vector3(-0.024, -0.16, 0), 0.0018, 0.0018, PAINT.white)
    .beam(eye, new Vector3(0.024, -0.16, 0), 0.0018, 0.0018, PAINT.white)
    .box(0.06, 0.01, 0.012, 0, -0.165, 0, PAINT.steel)
    .build();
}

/** Tracked chassis, ground at the origin, facing +x. */
function buildRobot(): BufferGeometry {
  const model = new PaintedGeometry()
    .box(0.07, 0.022, 0.04, 0, 0.034, 0, PAINT.suit)
    .tube(0.013, 0.013, 0.046, 10, -0.01, 0.055, 0, 'x', PAINT.hazard)
    .box(0.006, 0.0275, 0.0275, -0.01, 0.055, 0, PAINT.white)
    .tube(0.008, 0.01, 0.02, 8, TURRET_OFFSET, 0.055, 0, 'y', PAINT.steel)
    .box(0.006, 0.006, 0.024, 0.036, 0.04, 0, PAINT.amber);
  for (const z of [-0.024, 0.024]) {
    model.box(0.072, 0.022, 0.014, 0, 0.013, z, PAINT.dark);
    for (const x of [-0.036, 0.036]) {
      model.tube(0.011, 0.011, 0.014, 8, x, 0.013, z, 'z', PAINT.dark);
    }
  }
  return model.build();
}

function buildTurret(): BufferGeometry {
  return new PaintedGeometry()
    .box(0.016, 0.014, 0.018, 0, 0, 0, PAINT.suitDark)
    .tube(0.005, 0.006, 0.044, 8, 0.024, 0, 0, 'x', PAINT.steel)
    .tube(0.008, 0.005, 0.01, 8, 0.049, 0, 0, 'x', PAINT.white)
    .build();
}

/** Static cones joined by striped tape around the two worked sides. */
function buildHazard(): BufferGeometry {
  const model = new PaintedGeometry();
  const spans = 4;
  const stripes = 6;
  const start = -0.16;
  const step = (PERIMETER - start) / spans;
  const sides: readonly ((along: number, y: number) => Vector3)[] = [
    (along, y) => new Vector3(along, y, PERIMETER),
    (along, y) => new Vector3(PERIMETER, y, along),
  ];

  const addCone = ({ x, z }: Vector3): void => {
    model
      .box(0.032, 0.004, 0.032, x, 0.002, z, PAINT.dark)
      .tube(0.003, 0.011, 0.05, 8, x, 0.029, z, 'y', PAINT.hazard)
      .tube(0.0065, 0.0081, 0.01, 8, x, 0.031, z, 'y', PAINT.white);
  };
  const tapeHeight = (t: number): number => 0.05 - 0.006 * 4 * t * (1 - t);

  sides.forEach((place, side) => {
    // Both sides meet at the front corner, whose cone is added only once.
    const cones = side === 0 ? spans + 1 : spans;
    for (let cone = 0; cone < cones; cone += 1) addCone(place(start + cone * step, 0));
    for (let span = 0; span < spans; span += 1) {
      for (let stripe = 0; stripe < stripes; stripe += 1) {
        const from = stripe / stripes;
        const to = (stripe + 1) / stripes;
        model.beam(
          place(start + (span + from) * step, tapeHeight(from)),
          place(start + (span + to) * step, tapeHeight(to)),
          0.007, 0.0016,
          // Light/dark alternation stays readable without colour vision.
          stripe % 2 === 0 ? PAINT.amber : PAINT.dark,
        );
      }
    }
  });
  return model.build();
}

// ---------------------------------------------------------------------------
// Rig
// ---------------------------------------------------------------------------

export function emergencyRig(seed: number): EmergencyRig {
  const random = createRandom(seed);
  const teams = createTeams(random);
  const workers = createWorkers(teams, random);
  const sparks = createSparks(teams, random);
  const droplets = createDroplets(random);
  /** +1: robot serves the +z side; -1: it serves the +x side. */
  const robotSide = random() < 0.5 ? 1 : -1;
  const robotHeading = -robotSide;
  const patrolPhase = random() * Math.PI * 2;
  const sweepPhase = random() * Math.PI * 2;

  // Fixed and instanced meshes use separate materials so that the renderer does
  // not re-resolve a shader variant each time it alternates between them.
  const paintOptions = { vertexColors: true, emissive: 0x0a3a44, emissiveIntensity: 0.6 };
  const fixedPaint = new MeshLambertMaterial(paintOptions);
  const instancedPaint = new MeshLambertMaterial(paintOptions);
  const lampPaint = new MeshBasicMaterial({ vertexColors: true });
  const sparkPaint = new MeshBasicMaterial();
  const foamPaint = new MeshBasicMaterial({
    color: PAINT.foam,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const outlinePaint = new LineBasicMaterial({
    color: PAINT.hologram,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const materials: readonly Material[] = [
    fixedPaint, instancedPaint, lampPaint, sparkPaint, foamPaint, outlinePaint,
  ];

  const geometries: BufferGeometry[] = [];
  const instancedMeshes: InstancedMesh[] = [];

  const fixed = (name: string, geometry: BufferGeometry, material: Material): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.raycast = ignoreRay;
    geometries.push(geometry);
    return mesh;
  };
  const instanced = (
    name: string,
    geometry: BufferGeometry,
    material: Material,
    count: number,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.name = name;
    mesh.raycast = ignoreRay;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // Instances move every frame; a fixed tile-sized sphere keeps culling valid
    // without recomputing bounds.
    mesh.boundingSphere = TILE_SPHERE.clone();
    geometries.push(geometry);
    instancedMeshes.push(mesh);
    return mesh;
  };

  const trucks = fixed('emergency-trucks', buildTrucks(teams), fixedPaint);
  const lamps = fixed('emergency-lamps', buildLamps(teams), lampPaint);
  const outlineGeometry = buildOutline(teams);
  geometries.push(outlineGeometry);
  const outline = new LineSegments(outlineGeometry, outlinePaint);
  outline.name = 'emergency-outline';
  outline.raycast = ignoreRay;

  const crew = instanced('emergency-crew', buildWorker(), instancedPaint, workers.length);
  const arms = instanced('emergency-arms', buildArms(), instancedPaint, workers.length);
  const boom = instanced('emergency-boom', buildBoom(), instancedPaint, teams.length);
  const hook = instanced('emergency-hook', buildHook(), instancedPaint, teams.length);

  // The first two instances are the steady arc cores, the others are sparks.
  const weld = instanced(
    'emergency-weld',
    new OctahedronGeometry(1, 0),
    sparkPaint,
    teams.length + sparks.length,
  );
  const instanceColor = new Color();
  for (const team of teams) weld.setColorAt(team.slot, instanceColor.set(PAINT.arc));
  for (const spark of sparks) {
    weld.setColorAt(
      spark.index,
      instanceColor.set(spark.order % 3 === 0 ? PAINT.sparkHot : PAINT.sparkCool),
    );
  }

  const robot = fixed('emergency-robot', buildRobot(), fixedPaint);
  robot.rotation.y = robotHeading > 0 ? 0 : Math.PI;
  const turret = fixed('emergency-turret', buildTurret(), fixedPaint);
  turret.rotation.order = 'YZX';
  const foam = instanced(
    'emergency-foam',
    new IcosahedronGeometry(1, 0),
    foamPaint,
    droplets.length,
  );
  const fireLane = new Group();
  fireLane.name = 'emergency-fire-lane';
  fireLane.rotation.y = robotSide > 0 ? 0 : Math.PI / 2;
  fireLane.add(robot, turret, foam);

  const hazard = fixed('emergency-hazard', buildHazard(), fixedPaint);

  const root = new Group();
  root.name = 'emergency-rig';
  root.visible = false;
  root.add(trucks, lamps, outline, crew, arms, boom, hook, weld, fireLane, hazard);

  // Scratch objects: tick() allocates nothing.
  const euler = new Euler();
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  const velocity = new Vector3();
  const local = new Matrix4();
  const armLocal = new Matrix4();
  const world = new Matrix4();
  const pivot = new Vector3();
  const target = new Vector3();
  const aim = new Vector3();
  const nozzle = new Vector3();

  const pose = (
    out: Matrix4,
    x: number, y: number, z: number,
    yaw: number, pitch: number,
    stretch = 1,
  ): Matrix4 =>
    out.compose(
      position.set(x, y, z),
      rotation.setFromEuler(euler.set(0, yaw, pitch, 'YZX')),
      scale.set(stretch, 1, 1),
    );

  const poseCrew = (time: number, level: number, stage: EmergencyStage): void => {
    for (const worker of workers) {
      const { team, role } = worker;
      const slow = Math.sin(time * 0.5 + worker.phase) * level;
      const brisk = Math.sin(time * 1.1 + worker.phase) * level;
      let turn = 0;
      let armYaw = 0;
      let armPitch: number;
      if (stage === 'ruin') {
        // Survey: slow look around, tool lowered or held out as a scanner.
        turn = 0.45 * slow;
        armPitch = role === 'welder' ? -1 : -0.2;
      } else if (stage === 'repair') {
        armPitch = role === 'welder' ? 0.61 : 0.9 + 0.35 * brisk;
        if (role === 'welder') armYaw = 0.18 * slow;
      } else {
        armPitch = role === 'welder' ? 0.55 + 0.1 * brisk : 0.7 + 0.3 * brisk;
      }

      pose(
        local,
        worker.along, SOLE_LIFT, worker.lateral,
        worker.facing + turn, 0.02 * slow,
      );
      crew.setMatrixAt(worker.index, world.multiplyMatrices(team.matrix, local));

      pose(armLocal, 0, SHOULDER_HEIGHT, 0, armYaw, armPitch);
      armLocal.premultiply(local);
      if (role === 'welder') team.weld.set(ARM_REACH, 0, 0).applyMatrix4(armLocal);
      arms.setMatrixAt(worker.index, world.multiplyMatrices(team.matrix, armLocal));
    }
    crew.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
  };

  const poseHoist = (time: number, level: number, working: boolean): void => {
    for (const team of teams) {
      const angle = working
        ? BOOM_WORK_ANGLE + 0.07 * level * Math.sin(time * 0.45 + team.boomPhase)
        : BOOM_STOWED_ANGLE;
      pose(
        local,
        PIVOT_ALONG, PIVOT_HEIGHT, 0,
        0, angle,
        working ? 1 : BOOM_STOWED_STRETCH,
      );
      boom.setMatrixAt(team.slot, world.multiplyMatrices(team.matrix, local));
      if (working) {
        // The cable hangs from the boom head and stays near plumb as it tilts.
        pose(
          local,
          PIVOT_ALONG + BOOM_REACH * Math.cos(angle),
          PIVOT_HEIGHT + BOOM_REACH * Math.sin(angle),
          0,
          0,
          0.05 * level * Math.sin(time * 0.9 + team.swayPhase),
        );
        hook.setMatrixAt(team.slot, world.multiplyMatrices(team.matrix, local));
      }
    }
    boom.instanceMatrix.needsUpdate = true;
    if (working) hook.instanceMatrix.needsUpdate = true;
  };

  /** Must run after poseCrew(), which places the torch tips. */
  const poseWeld = (time: number, level: number): void => {
    weld.visible = level > 0;
    if (!weld.visible) return;
    const active = Math.ceil(level * SPARKS_PER_TEAM);
    weld.count = teams.length * (1 + active);

    // The core depends on intensity only, never on time: no arc flicker.
    const core = WELD_CORE_RADIUS * unit(level / 0.15);
    for (const team of teams) {
      local.makeScale(core, core, core).setPosition(team.weld);
      weld.setMatrixAt(team.slot, world.multiplyMatrices(team.matrix, local));
    }
    for (const spark of sparks) {
      if (spark.order >= active) continue;
      const { team } = spark;
      const progress = fract(time * spark.rate + spark.offset);
      const age = progress * fallTime(spark.lift, team.weld.y);
      velocity.set(
        spark.forward,
        spark.lift - SPARK_GRAVITY * age,
        -team.wall * spark.outward,
      );
      position.set(
        team.weld.x + velocity.x * age,
        team.weld.y + spark.lift * age - 0.5 * SPARK_GRAVITY * age * age,
        team.weld.z + velocity.z * age,
      );
      const size =
        Math.min(1, progress / 0.1) *
        Math.min(1, 3 * (1 - progress)) *
        unit(level * SPARKS_PER_TEAM - spark.order);
      rotation.setFromUnitVectors(X_AXIS, velocity.normalize());
      scale.set(0.007 * size, 0.0018 * size, 0.0018 * size);
      local.compose(position, rotation, scale);
      weld.setMatrixAt(spark.index, world.multiplyMatrices(team.matrix, local));
    }
    weld.instanceMatrix.needsUpdate = true;
  };

  const poseRobot = (time: number, level: number): void => {
    const along = robotSide * (0.225 + 0.07 * level * Math.sin(time * 0.35 + patrolPhase));
    robot.position.set(along, 0, WALL + LANE);
    pivot.set(along + robotHeading * TURRET_OFFSET, TURRET_HEIGHT, WALL + LANE);
    target.set(
      pivot.x + robotHeading * 0.15 + 0.05 * level * Math.sin(time * 0.6 + sweepPhase),
      0.36 + 0.05 * level * Math.sin(time * 0.4 + patrolPhase),
      WALL + 0.012,
    );
    aim.subVectors(target, pivot);
    aim.y += 4 * JET_ARC;
    aim.normalize();
    turret.position.copy(pivot);
    turret.rotation.set(0, Math.atan2(-aim.z, aim.x), Math.asin(aim.y));

    foam.visible = level > 0;
    if (!foam.visible) return;
    nozzle.copy(pivot).addScaledVector(aim, NOZZLE_REACH);
    foam.count = Math.ceil(level * DROPLETS);
    for (const droplet of droplets) {
      if (droplet.index >= foam.count) break;
      const progress = fract(time * droplet.rate + droplet.offset);
      position.lerpVectors(nozzle, target, progress);
      position.x += droplet.spreadAlong * progress;
      position.y +=
        droplet.spreadUp * progress + 4 * JET_ARC * progress * (1 - progress);
      const radius =
        (0.003 + 0.006 * progress) *
        Math.min(1, progress / 0.08) *
        Math.min(1, (1 - progress) / 0.15) *
        unit(level * DROPLETS - droplet.index);
      local.makeScale(radius, radius, radius).setPosition(position);
      foam.setMatrixAt(droplet.index, local);
    }
    foam.instanceMatrix.needsUpdate = true;
  };

  let disposed = false;
  let lastStage: EmergencyStage = 'idle';
  let lastLevel = -1;
  let lastTime = 0;

  const tick: EmergencyRig['tick'] = (seconds, intensity, stage, reduced) => {
    if (disposed) return;
    root.visible = stage !== 'idle';
    if (stage === 'idle') return;

    const level = stage === 'ruin' ? 0 : unit(intensity);
    const time = reduced || stage === 'ruin' || !Number.isFinite(seconds) ? 0 : seconds;
    // An unchanged pose costs no matrix work and no upload (reduced motion, pause).
    if (stage === lastStage && level === lastLevel && time === lastTime) return;
    lastStage = stage;
    lastLevel = level;
    lastTime = time;

    const repairing = stage === 'repair';
    hook.visible = repairing;
    weld.visible = repairing;
    fireLane.visible = stage === 'fire';
    hazard.visible = stage === 'ruin';
    // Leave only the cordon behind once the shift has stopped.
    trucks.visible = lamps.visible = crew.visible = arms.visible = boom.visible = !hazard.visible;

    poseCrew(time, level, stage);
    poseHoist(time, level, repairing);
    if (repairing) poseWeld(time, level);
    if (stage === 'fire') poseRobot(time, level);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.visible = false;
    root.removeFromParent();
    for (const mesh of instancedMeshes) mesh.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    fireLane.clear();
    root.clear();
  };

  return { root, tick, dispose };
}
