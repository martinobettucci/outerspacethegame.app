/** @spec docs/BACKLOG.md#O1-42 | docs/OVERHAUL.md §O1.42 | docs/ANIMATION.md §8 | docs/ASSET_PIPELINE.md §10.9 | docs/DESIGN_SYSTEM_APP.md §14.65 | docs/DAT.md §14.43 | docs/MANUAL_PLAN.md §10.43 */
/**
 * Ground handler: an animated warehouse loading station, delivered as one self-contained Group.
 *
 * AXES  Local to `group`, which the host scales and places. Patch [-0.5, 0.5] on X and Y, ground z = 0, top < 1.05.
 *   +X from the shuttle towards the landing (fork direction), +Y along the track from pick-up to delivery, +Z up.
 * CYCLE  The hinged ramp presents a strapped pallet. The forklift, on a rail-borne trolley, slides its forks in,
 *   lifts, backs out, crosses, raises and sets the load on the high deck. The pallet rolls behind a shutter, rides
 *   down inside the closed gallery and returns on the ramp: one pallet, one continuous path, nothing pops in or out.
 * INPUTS  tick(seconds, activity, reduced), once per rendered frame:
 *   seconds   absolute elapsed time. Only differences count, at most MAX_STEP each; rewinds and non-finite add none.
 *   activity  0..1 (clamped, non-finite = 0): work rate, and rest between cycles. At 0 the machine finishes the
 *             cycle under way, then stays parked at the pick-up.
 *   reduced   true holds the machine where it is, without sway or lamp pulse; work later resumes without catch-up.
 * OWNERSHIP  dispose() frees, once, every resource created here and detaches the group; objects added by the host are
 *   left alone. The host owns lights, shadows and the environment map, without which the metals look dark.
 */
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  Vector2,
  Vector3,
} from 'three';

export interface GroundHandler {
  readonly group: Group;
  tick(seconds: number, activity: number, reduced: boolean): void;
  dispose(): void;
}

type Vec = readonly [x: number, y: number, z: number];
type Block = readonly [x: number, y: number, z: number, sizeX: number, sizeY: number, sizeZ: number];
type Surface =
  | 'shell'
  | 'shade'
  | 'steel'
  | 'worn'
  | 'graphite'
  | 'rubber'
  | 'amber'
  | 'cargo'
  | 'glass'
  | 'lamp';
type Track = readonly (readonly [time: number, value: number])[];

const SIDES = [-1, 1] as const;
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

/** Base colour (sRGB), roughness, metalness. All bodies share one material, so one body is one draw call. */
const SURFACES: Readonly<Record<Surface, readonly [hex: number, roughness: number, metalness: number]>> = {
  shell: [0xdedfda, 0.4, 0.42],
  shade: [0xb4b8b6, 0.46, 0.5],
  steel: [0xa3a6a7, 0.32, 0.92],
  worn: [0x77726a, 0.58, 0.82],
  graphite: [0x2d3135, 0.56, 0.45],
  rubber: [0x17181a, 0.92, 0],
  amber: [0xd98a1c, 0.48, 0.22],
  cargo: [0x8f8b7d, 0.62, 0.3],
  glass: [0x0e1a22, 0.12, 0.6],
  lamp: [0xffc06a, 0.35, 0],
};
const SURFACE_NAMES = Object.keys(SURFACES) as Surface[];

// ---- Layout
const [PICK_Y, DROP_Y] = [-0.27, 0.25];
const [LOW_Z, HIGH_Z] = [0.15, 0.5];
const [REAR_RAIL, FRONT_RAIL, RAIL_TOP] = [-0.385, -0.045, 0.03];
const [HEEL_IN, HEEL_OUT] = [-0.104, 0.096]; // World x of the fork heel: truck back on its trolley, out at the landing.
const LOAD_OFFSET = 0.087; // Pallet centre ahead of the fork heel.
const [DECK_X, GALLERY_X] = [HEEL_OUT + LOAD_OFFSET, 0.385];
const [FORK_ENTRY, FORK_SEAT] = [0.014, 0.02]; // Blade above the pallet underside: free in the pocket, then bearing.
const FORK_HOME = LOW_Z + FORK_ENTRY;
const [PIVOT_X, PIVOT_Z, TRUCK_FLOOR] = [-0.09, 0.028, 0.1]; // The truck rocks about its front axle.
const HINGE_X = 0.272;
const [DECK_ROLLERS, ROLLER_PITCH, WHEEL_RADIUS] = [8, 0.0215, 0.024];
/** Four exact turns per transfer, so a roller bank can be rewound unseen between two pallets. */
const ROLLER_RADIUS = (GALLERY_X - DECK_X) / (8 * Math.PI);

// ---- Choreography: seconds at full rate; every move starts and ends at rest
const CYCLE = 31.6;
const [GRIP_FROM, CROSSING_END, APPROACH_END, GRIP_TO, SHUT_IN] = [2.8, 11.4, 17.8, 19.4, 24.3];
const TRUCK_X: Track = [
  [0.6, HEEL_IN],
  [2.6, HEEL_OUT],
  [4.2, HEEL_OUT],
  [7.2, HEEL_IN],
  [14.6, HEEL_IN],
  [APPROACH_END, HEEL_OUT],
  [19.6, HEEL_OUT],
  [21.2, HEEL_IN],
];
const TROLLEY_Y: Track = [
  [7.4, PICK_Y],
  [CROSSING_END, DROP_Y],
  [21.3, DROP_Y],
  [23.9, PICK_Y],
];
const FORK_Z: Track = [
  [GRIP_FROM, FORK_HOME],
  [4, LOW_Z + 0.055],
  [10.6, LOW_Z + 0.055],
  [14.4, HIGH_Z + 0.05],
  [18, HIGH_Z + 0.05],
  [GRIP_TO, HIGH_Z + FORK_ENTRY],
  [21.4, HIGH_Z + FORK_ENTRY],
  [24.2, FORK_HOME],
];
const RAMP_ANGLE: Track = [
  [7.8, 0],
  [9.2, Math.PI / 2],
  [27.6, Math.PI / 2],
  [29, 0],
];
const SHUTTER_Z: Track = [
  [20.8, HIGH_Z],
  [21.6, HIGH_Z + 0.19],
  [23.7, HIGH_Z + 0.19],
  [SHUT_IN, HIGH_Z],
];
const CARGO_X: Track = [
  [21.7, DECK_X],
  [23.5, GALLERY_X],
  [29.1, GALLERY_X],
  [30.9, DECK_X],
];
const CARGO_Y: Track = [
  [25.9, DROP_Y],
  [27.6, PICK_Y],
];
const CARGO_Z: Track = [
  [SHUT_IN, HIGH_Z],
  [25.9, LOW_Z],
];
const [MAX_STEP, MIN_RATE, HOMING_RATE, RATE_SLEW, LONGEST_REST] = [0.25, 0.55, 0.85, 0.5, 9];
const [LAMP_STANDBY, LAMP_WORKING, LAMP_PERIOD] = [0.35, 1.2, 2.4];

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const smoother = (value: number): number => {
  const t = clamp(value, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

function sample(track: Track, time: number): number {
  let fromTime = 0;
  let fromValue = track[0]?.[1] ?? 0;
  for (let i = 0; i < track.length; i += 1) {
    const key = track[i];
    if (key === undefined) break;
    if (time < key[0])
      return fromValue + (key[1] - fromValue) * smoother((time - fromTime) / (key[0] - fromTime));
    fromTime = key[0];
    fromValue = key[1];
  }
  return fromValue;
}

/** Central difference: depends on the instant only, never on the frame rate. */
const acceleration = (track: Track, time: number): number =>
  (sample(track, time + 0.1) - 2 * sample(track, time) + sample(track, time - 0.1)) / 0.01;

/** Damped rocking of a heavy load after a stop. */
const settle = (age: number): number =>
  age <= 0 ? 0 : 0.006 * Math.exp(-3.2 * age) * Math.sin(8.5 * age);

function seededRandom(seed: number): () => number {
  let state = Number.isFinite(seed) ? Math.trunc(seed) >>> 0 : 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Merges simple solids into one geometry, coloured per solid with a slight seeded tone. Build-time only. */
function createKit(random: () => number) {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tint = new Color();
  const turn = new Quaternion();
  const point = new Vector3();

  const add = (surface: Surface, x: number, y: number, z: number, solid: BufferGeometry): void => {
    const [position, normal, index] = [
      solid.getAttribute('position'),
      solid.getAttribute('normal'),
      solid.getIndex(),
    ];
    const first = positions.length / 3;
    tint.setHex(SURFACES[surface][0]).multiplyScalar(1 + (random() - 0.5) * 0.1);
    for (let i = 0; i < position.count; i += 1) {
      const grime = position.getZ(i) < 0 ? 0.92 : 1;
      point.fromBufferAttribute(position, i).applyQuaternion(turn);
      positions.push(point.x + x, point.y + y, point.z + z);
      point.fromBufferAttribute(normal, i).applyQuaternion(turn);
      normals.push(point.x, point.y, point.z);
      colors.push(tint.r * grime, tint.g * grime, tint.b * grime);
      uvs.push((SURFACE_NAMES.indexOf(surface) + 0.5) / SURFACE_NAMES.length, 0.5);
    }
    const count = index === null ? position.count : index.count;
    for (let i = 0; i < count; i += 1) indices.push(first + (index === null ? i : index.getX(i)));
    solid.dispose();
  };
  /** Thin parts are plain; others get chamfered top and bottom rims, scaled to their size, to catch the light. */
  const box = (surface: Surface, ...[x, y, z, sx, sy, sz]: Block): void => {
    const thinnest = Math.min(sx, sy, sz);
    if (thinnest < 0.0065) return add(surface, x, y, z, new BoxGeometry(sx, sy, sz));
    const cut = clamp(thinnest * 0.12, 0.0012, 0.006);
    const [u, v] = [sx / 2, sy / 2];
    const outline = new Shape([
      new Vector2(-u, -v),
      new Vector2(u, -v),
      new Vector2(u, v),
      new Vector2(-u, v),
    ]);
    const bevel = {
      depth: sz - 2 * cut,
      bevelThickness: cut,
      bevelSize: cut,
      bevelOffset: -cut,
      bevelSegments: 1,
    };
    return add(surface, x, y, z, new ExtrudeGeometry(outline, bevel).translate(0, 0, cut - sz / 2));
  };
  const cylinder = (
    surface: Surface,
    at: Vec,
    radius: number,
    length: number,
    axis: 'y' | 'z',
    sides: number,
  ): void => {
    const solid = new CylinderGeometry(radius, radius, length, sides);
    if (axis === 'z') solid.rotateX(Math.PI / 2);
    add(surface, ...at, solid);
  };
  const beam = (surface: Surface, from: Vec, to: Vec, width: number): void => {
    const run = new Vector3(...to).sub(new Vector3(...from));
    const middle = new Vector3(...from).addScaledVector(run, 0.5);
    const inYZ = Math.abs(run.x) < 1e-6;
    const [sx, sy] = inYZ ? [width, run.length()] : [run.length(), width];
    turn.setFromUnitVectors(inYZ ? Y_AXIS : X_AXIS, run.normalize());
    box(surface, middle.x, middle.y, middle.z, sx, sy, width);
    turn.identity();
  };
  const boxes = (surface: Surface, ...blocks: readonly Block[]): void => {
    for (const block of blocks) box(surface, ...block);
  };
  /** Mirrors each block across the plane y = `about`; its own y is the distance to that plane. */
  const pairs = (surface: Surface, about: number, ...blocks: readonly Block[]): void => {
    for (const [x, y, z, ...size] of blocks)
      for (const s of SIDES) box(surface, x, about + s * y, z, ...size);
  };
  const row = (surface: Surface, count: number, [x, y, z, ...size]: Block, [dx, dy, dz]: Vec): void => {
    for (let i = 0; i < count; i += 1) box(surface, x + i * dx, y + i * dy, z + i * dz, ...size);
  };
  const build = (): BufferGeometry => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    return geometry;
  };
  return { random, boxes, pairs, row, cylinder, beam, build };
}
type Kit = ReturnType<typeof createKit>;

// ---- Fixed structure
function buildTrack({ boxes, pairs, row }: Kit): void {
  for (const x of [REAR_RAIL, FRONT_RAIL]) {
    boxes('worn', [x, 0, 0.01, 0.03, 0.97, 0.004], [x, 0, 0.017, 0.006, 0.97, 0.01]);
    boxes('steel', [x, 0, 0.026, 0.0125, 0.97, 0.008]);
    pairs('graphite', 0, [x, 0.476, 0.047, 0.026, 0.02, 0.066]);
    pairs('amber', 0, [x, 0.4645, 0.066, 0.02, 0.003, 0.01]);
    for (const s of SIDES)
      row('steel', 13, [x + s * 0.0155, -0.456, 0.0118, 0.009, 0.012, 0.006], [0, 0.076, 0]);
  }
  row('graphite', 13, [-0.215, -0.456, 0.004, 0.43, 0.026, 0.008], [0, 0.076, 0]);
  boxes('graphite', [-0.215, 0, 0.012, 0.022, 0.95, 0.008]);
}

/** Hollow gallery and lift tower around the two mouths, with their roofs. */
function buildEnclosure({ boxes, pairs, row, cylinder }: Kit): void {
  boxes(
    'shell',
    [0.489, -0.0115, 0.1875, 0.012, 0.747, 0.375],
    [0.489, 0.25, 0.6325, 0.012, 0.224, 0.515],
    [0.385, -0.379, 0.1875, 0.196, 0.012, 0.375],
    [0.385, 0.356, 0.445, 0.196, 0.012, 0.89],
    [0.385, 0.144, 0.6175, 0.196, 0.012, 0.545],
    [0.385, -0.1175, 0.36, 0.196, 0.511, 0.03],
    [0.3835, 0.25, 0.9, 0.227, 0.236, 0.02],
    [0.281, -0.1235, 0.074, 0.012, 0.523, 0.148],
    [0.281, -0.1235, 0.355, 0.012, 0.523, 0.04],
    [0.281, -0.37, 0.2415, 0.012, 0.03, 0.187],
    [0.281, -0.0235, 0.2415, 0.012, 0.323, 0.187],
    [0.281, 0.25, 0.249, 0.012, 0.224, 0.498],
    [0.281, 0.1515, 0.5965, 0.012, 0.027, 0.197],
    [0.281, 0.3485, 0.5965, 0.012, 0.027, 0.197],
    [0.281, 0.25, 0.7925, 0.012, 0.224, 0.195],
    [0.39, -0.265, 0.408, 0.11, 0.13, 0.066],
  );
  boxes(
    'graphite',
    [0.481, -0.0115, 0.17, 0.003, 0.72, 0.33],
    [0.481, 0.25, 0.6, 0.003, 0.19, 0.5],
    [0.268, DROP_Y, 0.712, 0.02, 0.19, 0.014],
    [0.385, 0.25, 0.922, 0.13, 0.15, 0.026],
  );
  boxes('shade', [0.27, DROP_Y, 0.805, 0.012, 0.19, 0.07], [0.39, -0.031, 0.4, 0.055, 0.338, 0.05]);
  pairs(
    'amber',
    DROP_Y,
    [0.2735, 0.09, 0.5965, 0.003, 0.006, 0.19],
    [0.383, 0.108, 0.966, 0.21, 0.005, 0.005],
  );
  pairs('amber', PICK_Y, [0.2735, 0.1, 0.2415, 0.003, 0.006, 0.18]);
  row('graphite', 4, [0.2635, DROP_Y, 0.782, 0.003, 0.15, 0.006], [0, 0, 0.015]);
  row('graphite', 7, [0.385, -0.3875, 0.1, 0.14, 0.005, 0.012], [0, 0, 0.025]);
  row('shade', 4, [0.4965, 0.25, 0.45, 0.003, 0.2, 0.01], [0, 0, 0.12]);
  row('shade', 7, [0.4965, -0.34, 0.19, 0.003, 0.012, 0.33], [0, 0.1, 0]);
  // Gallery roof: guard rails, air handler with its fan, duct collars, and the ladder to the tower.
  for (const x of [0.284, 0.486]) row('steel', 5, [x, -0.374, 0.41, 0.005, 0.005, 0.07], [0, 0.125, 0]);
  boxes('amber', [0.284, -0.124, 0.445, 0.006, 0.505, 0.006]);
  boxes(
    'steel',
    [0.486, -0.124, 0.445, 0.006, 0.505, 0.006],
    [0.385, -0.374, 0.445, 0.2, 0.006, 0.006],
    [0.284, -0.124, 0.411, 0.004, 0.5, 0.004],
    [0.486, -0.124, 0.411, 0.004, 0.5, 0.004],
    [0.39, -0.265, 0.4505, 0.08, 0.006, 0.003],
    [0.39, -0.265, 0.4505, 0.006, 0.08, 0.003],
    [0.307, 0.131, 0.6525, 0.005, 0.006, 0.555],
    [0.343, 0.131, 0.6525, 0.005, 0.006, 0.555],
  );
  cylinder('graphite', [0.39, -0.265, 0.445], 0.042, 0.01, 'z', 20);
  row('steel', 3, [0.39, -0.14, 0.4, 0.06, 0.01, 0.055], [0, 0.11, 0]);
  row('steel', 17, [0.325, 0.131, 0.391, 0.034, 0.004, 0.004], [0, 0, 0.0326]);
  // Tower head: winch of the enclosed lift, guard rail and beacon.
  pairs('shade', 0.25, [0.385, 0.062, 0.955, 0.06, 0.01, 0.06]);
  cylinder('steel', [0.385, 0.25, 0.962], 0.024, 0.112, 'y', 16);
  pairs(
    'steel',
    0.25,
    [0.279, 0.108, 0.938, 0.005, 0.005, 0.058],
    [0.487, 0.108, 0.938, 0.005, 0.005, 0.058],
  );
  boxes('steel', [0.279, 0.25, 0.966, 0.005, 0.22, 0.005], [0.487, 0.25, 0.966, 0.005, 0.22, 0.005]);
  cylinder('shade', [0.462, 0.335, 0.96], 0.004, 0.1, 'z', 8);
  cylinder('lamp', [0.462, 0.335, 1.015], 0.008, 0.014, 'z', 10);
}

/** High deck, ramp rests, and two service tiers joined by a stair and a ladder. */
function buildTiers({ boxes, pairs, row, cylinder, beam }: Kit): void {
  pairs(
    'shell',
    DROP_Y,
    [0.186, 0.076, 0.488, 0.178, 0.012, 0.02],
    [0.186, 0.1, 0.477, 0.178, 0.014, 0.016],
    [0.112, 0.1, 0.24, 0.016, 0.016, 0.46],
  );
  pairs('worn', DROP_Y, [0.186, 0.1, 0.49, 0.178, 0.034, 0.01], [0.112, 0.1, 0.006, 0.036, 0.036, 0.012]);
  pairs('amber', DROP_Y, [0.186, 0.114, 0.574, 0.178, 0.006, 0.006]);
  pairs('steel', DROP_Y, [0.186, 0.114, 0.537, 0.178, 0.004, 0.004]);
  pairs('shell', PICK_Y, [0.115, 0.066, 0.06, 0.014, 0.014, 0.12]);
  pairs('rubber', PICK_Y, [0.115, 0.066, 0.124, 0.02, 0.02, 0.008]);
  for (const s of SIDES) {
    row('steel', 3, [0.104, DROP_Y + s * 0.114, 0.533, 0.005, 0.005, 0.08], [0.08, 0, 0]);
    beam('shade', [0.118, DROP_Y + s * 0.1, 0.34], [0.27, DROP_Y + s * 0.1, 0.465], 0.01);
    beam('steel', [0.112, DROP_Y - s * 0.09, 0.06], [0.112, DROP_Y + s * 0.09, 0.44], 0.007);
    cylinder('steel', [HINGE_X, PICK_Y + s * 0.094, LOW_Z], 0.008, 0.009, 'y', 12);
    beam('shade', [0.235 + s * 0.031, -0.105, 0.156], [0.235 + s * 0.031, -0.026, 0.284], 0.007);
  }
  for (const [y, top] of [
    [-0.1, 0.15],
    [0.04, 0.3],
  ] as const) {
    boxes('shade', [0.186, y, top - 0.007, 0.176, 0.138, 0.014]);
    boxes('amber', [0.0975, y, top - 0.007, 0.002, 0.134, 0.006]);
    pairs('graphite', y, [0.108, 0.06, (top - 0.014) / 2, 0.012, 0.012, top - 0.014]);
    row('worn', 6, [0.113, y, top + 0.001, 0.004, 0.13, 0.003], [0.029, 0, 0]);
  }
  row('steel', 4, [0.235, -0.09, 0.177, 0.06, 0.02, 0.005], [0, 0.02, 0.03]);
  boxes('steel', [0.182, 0.121, 0.41, 0.005, 0.006, 0.22], [0.218, 0.121, 0.41, 0.005, 0.006, 0.22]);
  row('steel', 8, [0.2, 0.121, 0.314, 0.034, 0.004, 0.004], [0, 0, 0.0275]);
  row('steel', 3, [0.104, -0.02, 0.335, 0.005, 0.005, 0.07], [0, 0.06, 0]);
  boxes('amber', [0.104, 0.04, 0.37, 0.006, 0.126, 0.006], [0.0985, DROP_Y, 0.49, 0.003, 0.136, 0.005]);
  // Deck end beam and valve block, control cabinet with its display and vents.
  boxes('graphite', [0.101, DROP_Y, 0.476, 0.008, 0.2, 0.014], [0.15, -0.075, 0.179, 0.05, 0.05, 0.054]);
  boxes('shell', [0.23, 0.05, 0.356, 0.07, 0.07, 0.108]);
  boxes('glass', [0.194, 0.05, 0.378, 0.003, 0.05, 0.03]);
  boxes('lamp', [0.15, -0.075, 0.2075, 0.018, 0.018, 0.005], [0.194, 0.05, 0.352, 0.003, 0.03, 0.004]);
  row('graphite', 3, [0.194, 0.05, 0.322, 0.003, 0.046, 0.004], [0, 0, 0.009]);
}

/** North: hydraulic power unit. South: accumulator bottles. */
function buildUtilities({ boxes, row, cylinder }: Kit): void {
  boxes('graphite', [0.4, 0.425, 0.006, 0.17, 0.1, 0.012], [0.395, -0.44, 0.006, 0.19, 0.06, 0.012]);
  boxes('shell', [0.4, 0.425, 0.112, 0.16, 0.09, 0.2]);
  cylinder('graphite', [0.4, 0.425, 0.216], 0.034, 0.012, 'z', 20);
  row('graphite', 5, [0.4, 0.471, 0.06, 0.11, 0.004, 0.011], [0, 0, 0.022]);
  for (const x of [0.283, 0.301]) cylinder('steel', [x, 0.392, 0.24], 0.0055, 0.4, 'z', 10);
  for (const x of [0.33, 0.395, 0.46]) {
    cylinder('shade', [x, -0.44, 0.112], 0.025, 0.2, 'z', 16);
    cylinder('steel', [x, -0.44, 0.222], 0.009, 0.024, 'z', 10);
  }
  boxes('amber', [0.395, -0.4665, 0.16, 0.18, 0.003, 0.008]);
}

// ---- Moving bodies
/** World x and z, y centred on the trolley. */
function buildTrolley({ boxes, pairs, row }: Kit): void {
  boxes('graphite', [-0.2025, 0, 0.085, 0.545, 0.2, 0.012], [-0.215, 0, 0.064, 0.13, 0.1, 0.03]);
  pairs('shell', 0, [-0.2025, 0.112, 0.07, 0.545, 0.024, 0.044]);
  pairs('steel', 0, [-0.2025, 0.07, 0.0955, 0.53, 0.01, 0.009]);
  pairs('amber', 0, [-0.2025, 0.1245, 0.082, 0.5, 0.002, 0.005]);
  pairs(
    'lamp',
    0,
    [-0.466, 0.112, 0.094, 0.008, 0.012, 0.004],
    [0.061, 0.112, 0.094, 0.008, 0.012, 0.004],
  );
  for (const x of [REAR_RAIL - 0.014, REAR_RAIL + 0.014, FRONT_RAIL - 0.014, FRONT_RAIL + 0.014]) {
    pairs('worn', 0, [x, 0.072, 0.058, 0.005, 0.026, 0.036]);
  }
  row('worn', 10, [-0.44, 0, 0.0915, 0.006, 0.11, 0.002], [0.053, 0, 0]);
}

/** Origin at the fork heel, on the trolley floor. The machine is driverless: a sensor core fills the cage. */
function buildTruck({ boxes, pairs, row, cylinder, beam }: Kit): void {
  boxes('shell', [-0.315, 0, 0.105, 0.085, 0.15, 0.11]);
  boxes('shade', [-0.215, 0, 0.1, 0.12, 0.12, 0.07]);
  boxes(
    'graphite',
    [-0.18, 0, 0.045, 0.25, 0.112, 0.04],
    [-0.33, 0, 0.035, 0.05, 0.1, 0.03],
    [-0.18, 0, 0.165, 0.06, 0.07, 0.06],
    [-0.034, 0, 0.024, 0.026, 0.134, 0.016],
    [-0.05, 0, 0.2, 0.008, 0.134, 0.014],
    [-0.05, 0, 0.36, 0.008, 0.134, 0.016],
  );
  boxes('amber', [-0.3575, 0, 0.082, 0.003, 0.12, 0.006]);
  boxes('glass', [-0.148, 0, 0.18, 0.006, 0.055, 0.022]);
  row('shell', 6, [-0.26, 0, 0.303, 0.008, 0.128, 0.006], [0.031, 0, 0]);
  cylinder('graphite', [-0.18, 0, 0.315], 0.018, 0.018, 'z', 16);
  cylinder('lamp', [-0.18, 0, 0.327], 0.012, 0.006, 'z', 12);
  pairs('lamp', 0, [-0.359, 0.055, 0.13, 0.004, 0.014, 0.008], [-0.092, 0.05, 0.29, 0.01, 0.014, 0.006]);
  pairs(
    'shell',
    0,
    [-0.09, 0.07, 0.066, 0.075, 0.026, 0.01],
    [-0.19, 0.066, 0.045, 0.11, 0.02, 0.05],
    [-0.18, 0.064, 0.303, 0.17, 0.01, 0.01],
  );
  pairs(
    'worn',
    0,
    [-0.034, 0.069, 0.21, 0.028, 0.004, 0.39],
    [-0.046, 0.064, 0.21, 0.004, 0.01, 0.39],
    [-0.022, 0.064, 0.21, 0.004, 0.01, 0.39],
  ); // Outer mast channels.
  for (const s of SIDES) {
    row('graphite', 5, [-0.25, s * 0.061, 0.105, 0.009, 0.003, 0.035], [0.018, 0, 0]);
    beam('shell', [-0.085, s * 0.064, 0.07], [-0.105, s * 0.064, 0.3], 0.009);
    beam('shell', [-0.29, s * 0.064, 0.155], [-0.255, s * 0.064, 0.3], 0.009);
    beam('steel', [-0.05, s * 0.068, 0.25], [-0.1, s * 0.068, 0.12], 0.007);
    cylinder('graphite', [-0.054, s * 0.04, 0.17], 0.007, 0.29, 'z', 12);
  }
}

function buildInnerMast({ boxes, pairs, cylinder }: Kit): void {
  boxes('steel', [-0.038, 0, 0.398, 0.04, 0.116, 0.014]);
  boxes('graphite', [-0.036, 0, 0.05, 0.01, 0.1, 0.014], [-0.036, 0, 0.22, 0.008, 0.1, 0.012]);
  pairs('steel', 0, [-0.032, 0.054, 0.22, 0.018, 0.008, 0.37]);
  pairs('worn', 0, [-0.0165, 0.025, 0.22, 0.003, 0.006, 0.32]);
  for (const s of SIDES) cylinder('steel', [-0.054, s * 0.04, 0.215], 0.0042, 0.35, 'z', 10);
  for (const s of SIDES) cylinder('graphite', [-0.026, s * 0.025, 0.38], 0.01, 0.008, 'y', 14);
}

/** Origin at the heel, z at the blade centre. */
function buildForks({ boxes, pairs, row }: Kit): void {
  pairs('worn', 0, [0.065, 0.036, 0, 0.15, 0.022, 0.008], [-0.006, 0.036, 0.034, 0.008, 0.022, 0.076]);
  pairs('steel', 0, [0.144, 0.036, -0.0015, 0.016, 0.016, 0.004]);
  boxes('graphite', [-0.011, 0, 0.024, 0.006, 0.118, 0.014], [-0.011, 0, 0.064, 0.006, 0.118, 0.014]);
  boxes('amber', [-0.0075, 0, 0.064, 0.002, 0.044, 0.005]);
  row('steel', 5, [-0.008, -0.05, 0.1, 0.004, 0.004, 0.064], [0, 0.025, 0]);
  boxes('steel', [-0.008, 0, 0.132, 0.006, 0.112, 0.006]);
}

/** Origin at the centre of the underside. Fork pockets stay open between z = 0.004 and 0.024. */
function buildCargo({ boxes, pairs, row, random }: Kit): void {
  row('worn', 3, [-0.068, 0, 0.002, 0.022, 0.146, 0.004], [0.068, 0, 0]);
  row('graphite', 3, [0, -0.066, 0.014, 0.163, 0.014, 0.02], [0, 0.066, 0]);
  row('worn', 6, [-0.07, 0, 0.0265, 0.023, 0.148, 0.005], [0.028, 0, 0]);
  boxes('cargo', [0, 0, 0.092, 0.15, 0.134, 0.122]);
  boxes('shell', [0, 0, 0.152, 0.142, 0.126, 0.008]);
  boxes('graphite', [0, (random() - 0.5) * 0.05, 0.0935, 0.16, 0.008, 0.128]);
  for (const s of SIDES) {
    const strap = s * (0.03 + random() * 0.012);
    boxes('amber', [strap, 0, 0.094, 0.008, 0.141, 0.13]);
    pairs('steel', 0, [strap, 0.072, 0.085 + random() * 0.04, 0.013, 0.005, 0.015]);
    pairs('graphite', 0, [s * 0.073, 0.065, 0.092, 0.012, 0.012, 0.124]);
    pairs(
      'shade',
      0,
      [s * 0.016, 0.0675, 0.09, 0.006, 0.004, 0.1],
      [s * 0.056, 0.0675, 0.09, 0.006, 0.004, 0.1],
    );
  }
}

/** Origin on the hinge line, plate towards -X, roller crowns at z = 0. */
function buildRamp({ boxes, pairs, row, cylinder }: Kit): void {
  pairs('shell', 0, [-0.09, 0.076, -0.012, 0.172, 0.012, 0.02]);
  for (const s of SIDES) cylinder('steel', [0, s * 0.083, 0], 0.007, 0.01, 'y', 12);
  row('graphite', 3, [-0.02, 0, -0.0185, 0.014, 0.142, 0.004], [-0.07, 0, 0]);
  boxes('shade', [-0.09, 0, -0.0205, 0.17, 0.142, 0.003]);
  boxes('amber', [-0.135, 0, -0.0225, 0.008, 0.13, 0.002], [-0.1755, 0, -0.008, 0.003, 0.14, 0.008]);
}

/** Origin at the bottom edge. */
function buildShutter({ boxes, row }: Kit): void {
  row('shade', 8, [0, 0, 0.012, 0.007, 0.185, 0.0235], [0, 0, 0.0243]);
  boxes('amber', [0, 0, 0.0025, 0.0076, 0.185, 0.005]);
}

/** Rolls about Y, with its flange towards +Y. */
function buildWheel({ pairs, boxes, cylinder }: Kit): void {
  cylinder('steel', [0, 0, 0], WHEEL_RADIUS, 0.012, 'y', 24);
  cylinder('worn', [0, 0.0085, 0], WHEEL_RADIUS + 0.003, 0.003, 'y', 24);
  cylinder('graphite', [0, 0, 0], 0.011, 0.022, 'y', 12);
  pairs(
    'graphite',
    0,
    [0, 0.006, 0.0165, 0.005, 0.0095, 0.005],
    [0, 0.006, -0.0165, 0.005, 0.0095, 0.005],
  );
  boxes('graphite', [0.0165, 0, 0, 0.005, 0.0215, 0.005], [-0.0165, 0, 0, 0.005, 0.0215, 0.005]);
}

function buildRoller({ boxes, cylinder }: Kit): void {
  cylinder('steel', [0, 0, 0], ROLLER_RADIUS, 0.138, 'y', 14);
  boxes('worn', [0, 0, ROLLER_RADIUS - 0.0005, 0.002, 0.12, 0.001]);
}

/** One texel per surface. */
function createPalette(texel: (surface: Surface) => Vec): DataTexture {
  const data = new Uint8Array(
    SURFACE_NAMES.flatMap((name) => [...texel(name), 1].map((v) => Math.round(v * 255))),
  );
  const texture = new DataTexture(data, SURFACE_NAMES.length, 1);
  texture.needsUpdate = true;
  return texture;
}

/** Same seed, same model: the seed drives paint tones and how the cargo is strapped. */
export function createGroundHandler(seed: number): GroundHandler {
  const random = seededRandom(seed);
  const finish = createPalette((surface) => [1, SURFACES[surface][1], SURFACES[surface][2]]);
  const glow = createPalette((surface) => (surface === 'lamp' ? [1, 1, 1] : [0, 0, 0]));
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
    roughnessMap: finish,
    metalnessMap: finish,
    emissive: 0xff9a2e,
    emissiveMap: glow,
    emissiveIntensity: LAMP_STANDBY,
  });
  const owned: { dispose(): void }[] = [finish, glow, material];
  const author = (...parts: readonly ((kit: Kit) => void)[]): BufferGeometry => {
    const kit = createKit(random);
    for (const part of parts) part(kit);
    const geometry = kit.build();
    owned.push(geometry);
    return geometry;
  };
  const body = (name: string, ...parts: readonly ((kit: Kit) => void)[]): Mesh => {
    const mesh = new Mesh(author(...parts), material);
    mesh.name = name;
    return mesh;
  };
  const pool = (name: string, part: (kit: Kit) => void, count: number): InstancedMesh => {
    const mesh = new InstancedMesh(author(part), material, count);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false; // Instances travel: a cached bound would go stale.
    owned.push(mesh);
    return mesh;
  };

  const group = new Group();
  group.name = 'ground-handler';
  const landing = body('landing', buildTrack, buildEnclosure, buildTiers, buildUtilities);
  const trolley = body('trolley', buildTrolley);
  const truck = body('truck', buildTruck);
  const innerMast = body('inner-mast', buildInnerMast);
  const forks = body('forks', buildForks);
  const cargo = body('cargo', buildCargo);
  const ramp = body('ramp', buildRamp);
  const shutter = body('shutter', buildShutter);
  const turned = (axis: Vector3, angle: number): Quaternion =>
    new Quaternion().setFromAxisAngle(axis, angle);
  const wheels = SIDES.flatMap((s) => [
    // `base` turns each flange towards the inside of its pair of rails.
    { x: REAR_RAIL, y: s * 0.072, radius: 0.022, onTruck: false, base: turned(Z_AXIS, -Math.PI / 2) },
    { x: FRONT_RAIL, y: s * 0.072, radius: 0.022, onTruck: false, base: turned(Z_AXIS, Math.PI / 2) },
    { x: PIVOT_X, y: s * 0.07, radius: PIVOT_Z, onTruck: true, base: turned(X_AXIS, s > 0 ? Math.PI : 0) },
    { x: -0.29, y: s * 0.07, radius: 0.024, onTruck: true, base: turned(X_AXIS, s > 0 ? Math.PI : 0) },
  ]);
  const wheelPool = pool('wheels', buildWheel, wheels.length);
  const rollerPool = pool('rollers', buildRoller, DECK_ROLLERS * 2);
  truck.geometry.translate(-PIVOT_X, 0, -PIVOT_Z);
  truck.position.z = TRUCK_FLOOR + PIVOT_Z;
  innerMast.position.x = -PIVOT_X;
  forks.position.x = -PIVOT_X;
  ramp.position.set(HINGE_X, PICK_Y, LOW_Z);
  shutter.position.set(0.2925, DROP_Y, HIGH_Z);
  truck.add(innerMast, forks);
  trolley.add(truck);
  group.add(landing, trolley, ramp, shutter, cargo, wheelPool, rollerPool);
  group.traverse((node) => {
    node.castShadow = true;
    node.receiveShadow = true;
  });

  // Scratch objects: nothing below allocates per frame.
  const matrix = new Matrix4();
  const place = new Vector3();
  const scale = new Vector3();
  const spin = new Quaternion();

  const poseRotors = (time: number, truckX: number, trolleyY: number, angle: number): void => {
    for (let i = 0; i < wheels.length; i += 1) {
      const wheel = wheels[i];
      if (wheel === undefined) break;
      // Rolling without slipping: the angle follows the distance covered.
      if (wheel.onTruck) spin.setFromAxisAngle(Y_AXIS, truckX / wheel.radius);
      else spin.setFromAxisAngle(X_AXIS, -trolleyY / wheel.radius);
      place.set(wheel.x, wheel.y + trolleyY, wheel.radius + (wheel.onTruck ? TRUCK_FLOOR : RAIL_TOP));
      if (wheel.onTruck) place.x += truckX;
      scale.setScalar(wheel.radius / WHEEL_RADIUS);
      wheelPool.setMatrixAt(i, matrix.compose(place, spin.multiply(wheel.base), scale));
    }
    // The high bank drives the pallet in, the ramp bank drives it out; each idles during the other's turn.
    const moved = (sample(CARGO_X, time) - DECK_X) / ROLLER_RADIUS;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    scale.setScalar(1);
    for (let i = 0; i < DECK_ROLLERS; i += 1) {
      place.set(0.113 + i * ROLLER_PITCH, DROP_Y, HIGH_Z - ROLLER_RADIUS);
      spin.setFromAxisAngle(Y_AXIS, time < SHUT_IN ? moved : 0);
      rollerPool.setMatrixAt(i, matrix.compose(place, spin, scale));
      const along = -0.014 - i * ROLLER_PITCH;
      place.set(
        HINGE_X + along * cos - ROLLER_RADIUS * sin,
        PICK_Y,
        LOW_Z - along * sin - ROLLER_RADIUS * cos,
      );
      spin.setFromAxisAngle(Y_AXIS, angle + (time < SHUT_IN ? 0 : moved));
      rollerPool.setMatrixAt(DECK_ROLLERS + i, matrix.compose(place, spin, scale));
    }
    wheelPool.instanceMatrix.needsUpdate = true;
    rollerPool.instanceMatrix.needsUpdate = true;
  };

  /** The whole pose is a function of the cycle time, so the frame rate cannot bend the motion. */
  const pose = (time: number, still: boolean): void => {
    const truckX = sample(TRUCK_X, time);
    const trolleyY = sample(TROLLEY_Y, time);
    const forkZ = sample(FORK_Z, time);
    const gripped = time >= GRIP_FROM && time < GRIP_TO;
    // The load leaves its shelf only once the blades bear on it, and weighs on the truck from then on.
    const shelf = time < 4.1 ? LOW_Z : time > 17.9 ? HIGH_Z : 0;
    const hung = forkZ - FORK_SEAT;
    const weight = gripped ? smoother((hung - shelf) / 0.012) : 0;
    let pitch = 0.007 * weight;
    let roll = 0;
    if (!still) {
      pitch +=
        weight * settle(time - APPROACH_END) - acceleration(TRUCK_X, time) * (0.035 + 0.065 * weight);
      roll = weight * settle(time - CROSSING_END) + acceleration(TROLLEY_Y, time) * (0.02 + 0.06 * weight);
    }
    trolley.position.y = trolleyY;
    truck.position.x = truckX + PIVOT_X;
    truck.rotation.set(roll, pitch, 0);
    innerMast.position.z = (forkZ - FORK_HOME) / 2 - PIVOT_Z;
    forks.position.z = forkZ - TRUCK_FLOOR - PIVOT_Z;
    ramp.rotation.y = sample(RAMP_ANGLE, time);
    shutter.position.z = sample(SHUTTER_Z, time);

    cargo.quaternion.identity();
    if (gripped) {
      cargo.position.set(truckX + LOAD_OFFSET, trolleyY, Math.max(shelf, hung));
      place
        .set(LOAD_OFFSET - PIVOT_X, 0, cargo.position.z - truck.position.z)
        .applyQuaternion(truck.quaternion);
      place.add(truck.position);
      place.y += trolleyY;
      cargo.position.lerp(place, weight);
      cargo.quaternion.slerp(truck.quaternion, weight);
    } else {
      const conveyed = time < GRIP_FROM ? CYCLE : time; // Until picked up, it waits where the last cycle left it.
      cargo.position.set(sample(CARGO_X, conveyed), sample(CARGO_Y, conveyed), sample(CARGO_Z, conveyed));
    }
    poseRotors(time, truckX, trolleyY, ramp.rotation.y);
  };

  let clock = 0; // Position in the cycle; exactly 0 means parked.
  let rate = MIN_RATE;
  let rest = 0; // Seconds left before the next cycle; negative carries over a frame's surplus.
  let lampClock = 0;
  let lastSeconds = Number.NaN;
  let shownClock = 0;
  let shownStill = true;
  let disposed = false;

  const advance = (step: number, demand: number): void => {
    const target = demand > 0 ? MIN_RATE + (1 - MIN_RATE) * demand : HOMING_RATE;
    const pause = (1 - demand) * LONGEST_REST;
    let left = step;
    if (clock === 0) {
      rate = target;
      rest = demand > 0 ? Math.min(rest, pause) : 0;
      if (demand === 0) return;
      if (left < rest) {
        rest -= left;
        return;
      }
      left -= rest;
      rest = 0;
    }
    const before = rate;
    rate += clamp(target - rate, -RATE_SLEW * step, RATE_SLEW * step);
    clock += (left * (before + rate)) / 2;
    if (clock < CYCLE) return;
    rest = demand > 0 ? pause - (clock - CYCLE) / rate : 0;
    clock = 0;
  };

  const tick = (seconds: number, activity: number, reduced: boolean): void => {
    if (disposed) return;
    let step = 0;
    if (Number.isFinite(seconds)) {
      if (Number.isFinite(lastSeconds)) step = clamp(seconds - lastSeconds, 0, MAX_STEP);
      lastSeconds = seconds;
    }
    const demand = Number.isFinite(activity) ? clamp(activity, 0, 1) : 0;
    if (!reduced) advance(step, demand);

    const working = demand > 0 || clock > 0;
    if (!working) lampClock = 0;
    else if (!reduced) lampClock = (lampClock + step) % LAMP_PERIOD;
    const pulse = working && !reduced ? 0.45 * Math.sin((lampClock / LAMP_PERIOD) * Math.PI * 2) : 0;
    material.emissiveIntensity = (working ? LAMP_WORKING : LAMP_STANDBY) + pulse;

    if (clock === shownClock && reduced === shownStill) return;
    shownClock = clock;
    shownStill = reduced;
    pose(clock, reduced);
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    group.removeFromParent();
    for (const resource of owned) resource.dispose();
  };

  pose(0, true);
  return { group, tick, dispose };
}
